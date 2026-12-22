// Find faces of different colours that lie (almost) in the same plane. From
// afar the depth buffer cannot tell them apart, and they flicker through each
// other. The whole scenery of every course is searched, not a few pictures.
// (With the nearest plane at half a metre, a 24-bit buffer separates 6 mm up to
// about 160 m away, where the haze begins.)
//   node tools/flush-audit.mjs [course,course,...]
import { launch, serve } from "../tests/e2e/browser.js";
import { TRACKS } from "../dist/race.js";

const GAP = .006, AREA = .1; // metres apart, square metres of the smaller face
const list = process.argv[2] ? process.argv[2].split(",").map(Number) : TRACKS.map((_, i) => i);
const server = await serve(), browser = await launch();
let failures = 0, faces = 0;
try {
  const page = await browser.newPage();
  await page.route(server.url, r => r.fulfill({ contentType: "text/html", body: "<!doctype html>" }));
  await page.goto(server.url);
  await page.evaluate(async ({ GAP, AREA }) => {
    const T = await import("./vendor/three.module.js"), { createWorld } = await import("./art.js"), { Track } = await import("./race.js");
    const cell = .02, turn = 60, samples = [[1/3,1/3,1/3], [.6,.2,.2], [.2,.6,.2], [.2,.2,.6], [.45,.45,.1], [.1,.45,.45], [.45,.1,.45]];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const within = (p, { v, n }) => v.every((a, i) => {
      const b = v[(i + 1) % 3], e = b.map((x, k) => x - a[k]), q = p.map((x, k) => x - a[k]);
      return dot([e[1] * q[2] - e[2] * q[1], e[2] * q[0] - e[0] * q[2], e[0] * q[1] - e[1] * q[0]], n) > 1e-4;
    });
    window.search = index => {
      const track = new Track(index), { group } = createWorld(track), edge = track.width / 2 + 2, meshes = [], tris = [], bins = new Map();
      const [a, b, c, n, e] = Array.from({ length: 5 }, () => new T.Vector3()), tint = new T.Color();
      const key = (n, d) => n.map(v => Math.round(v * turn)).join() + "," + d;
      const lane = p => { let best = Infinity; for (const q of track.points) best = Math.min(best, Math.hypot(p[0] - q.x, p[2] - q.z)); return best; };
      group.updateMatrixWorld(true);
      group.traverse(mesh => {
        const m = mesh.material, g = mesh.geometry, pos = g?.attributes.position;
        if (!mesh.isMesh || mesh.isInstancedMesh || !pos || Array.isArray(m) || m.transparent || m.side === T.BackSide) return;
        meshes.push(mesh);
        const shade = m.vertexColors && g.attributes.color, at = i => g.index ? g.index.getX(i) : i;
        for (let k = 0, end = g.index?.count ?? pos.count; k < end; k += 3) {
          [a, b, c].forEach((v, j) => v.fromBufferAttribute(pos, at(k + j)).applyMatrix4(mesh.matrixWorld));
          const area = n.subVectors(b, a).cross(e.subVectors(c, a)).length() / 2;
          if (area < AREA) continue;
          n.multiplyScalar(.5 / area);
          if (n.y < -.5) continue; // seen only from below the ground
          tint.setRGB(1, 1, 1);
          if (shade) tint.setRGB(shade.getX(at(k)), shade.getY(at(k)), shade.getZ(at(k)));
          if (m.color) tint.multiply(m.color);
          const face = { v: [a.toArray(), b.toArray(), c.toArray()], n: n.toArray(), d: n.dot(a), area, tint: tint.toArray(), hex: tint.getHexString(), map: m.map };
          const slot = key(face.n, Math.round(face.d / cell));
          bins.set(slot, [...(bins.get(slot) || []), face]);
          tris.push(face);
        }
      });
      const ray = new T.Raycaster(), open = (p, n) => {
        // Leaving the spot through a back face means that it sits inside something.
        const sides = meshes.map(m => m.material.side);
        for (const m of meshes) m.material.side = T.DoubleSide;
        ray.set(a.fromArray(p).addScaledVector(b.fromArray(n), GAP + .004), b);
        ray.far = 3;
        const hit = ray.intersectObjects(meshes, false)[0];
        meshes.forEach((m, i) => { m.material.side = sides[i]; });
        return !hit || c.copy(hit.face.normal).transformDirection(hit.object.matrixWorld).dot(b) < 0;
      };
      const found = new Map();
      for (const p of tris) for (const step of [0, 1]) for (const q of bins.get(key(p.n, Math.round(p.d / cell) + step)) || []) {
        if (p === q || (p.map === q.map && p.tint.reduce((s, v, i) => s + Math.abs(v - q.tint[i]), 0) < .03) || dot(p.n, q.n) < .99995) continue;
        for (const [one, other] of [[p, q], [q, p]]) {
          const spot = samples.map(w => [0, 1, 2].map(i => w.reduce((s, k, j) => s + k * one.v[j][i], 0))).find(s => Math.abs(dot(s, other.n) - other.d) <= GAP && within(s, other));
          if (!spot) continue;
          const id = [one.hex, other.hex].sort().join(" ");
          // Lines painted on the road are meant to lie on it.
          if (!found.has(id) && !(one.n[1] > .9 && lane(spot) < edge) && open(spot, one.n)) found.set(id, [id, Math.round((dot(spot, other.n) - other.d) * 1e4) / 10, +Math.min(p.area, q.area).toFixed(2), spot.map(v => +v.toFixed(1))]);
          break;
        }
      }
      return { faces: tris.length, found: [...found.values()] };
    };
  }, { GAP, AREA });
  for (const i of list) {
    const r = await page.evaluate(i => window.search(i), i);
    faces += r.faces;
    failures += r.found.length;
    console.log(i, TRACKS[i].name, r.faces, r.found.length, JSON.stringify(r.found));
  }
  console.log("Compared", faces, "faces; flush pairs in view:", failures);
} finally {
  await browser.close();
  server.close();
}
process.exitCode = failures ? 1 : 0;
