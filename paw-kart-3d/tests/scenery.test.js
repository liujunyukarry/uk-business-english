import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../dist/vendor/three.module.js";
import { Track, TRACKS, seeded } from "../dist/race.js";
import { roadTone } from "../dist/landscape.js";
import { mountainRanges } from "../dist/vista.js";
import { overRoad } from "../dist/fx.js";
import { FOLIAGE, KERB_BLOCKS, groundReader, guardRail, kerbs, planting } from "../dist/roadside.js";
import * as verdure from "../dist/verdure.js";
import { AIR, weather } from "../dist/air.js";
import { crowd } from "../dist/crowd.js";
import { manta, reefFish, turtle, whale } from "../dist/sealife.js";

const courses = TRACKS.map((_, i) => new Track(i));
const triangles = geo => (geo.index?.count ?? geo.attributes.position.count) / 3;
function sound(geo, name, budget) {
  assert.ok(triangles(geo) <= budget, `${name}: ${triangles(geo)} triangles, budget ${budget}`);
  for (const key of ["position", "normal"]) for (const v of geo.attributes[key].array) assert.ok(Number.isFinite(v), name + " " + key);
  const n = geo.attributes.normal, limit = geo.attributes.position.count;
  for (let i = 0; i < n.count; i++) assert.ok(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) > .3, name + " has a normal at every point");
  if (geo.index) for (const i of geo.index.array) assert.ok(i < limit, name + " index");
}

test("shared plants and rocks stay light, finite and tinted at every vertex", () => {
  const budgets = { crown: 540, clump: 170, puff: 150, boulder: 80, mound: 210, pudding: 760, tuft: 40, fir: 300, blossom: 110, spray: 60, cane: 220 };
  for (const [name, budget] of Object.entries(budgets)) for (let i = 0; i < 3; i++) {
    const geo = name === "blossom" ? verdure.blossom(i ? 3 : 1) : verdure[name](i);
    sound(geo, name + i, budget);
    assert.equal(geo.userData.tone.length, geo.attributes.position.array.length, name + " tint");
    assert.ok(geo.userData.tone.every(v => v >= 0 && v < 2.6), name + " tint range");
    assert.ok(geo.userData.shared, name + " is never freed with a race");
    assert.equal(name === "blossom" ? verdure.blossom(i ? 3 : 1) : verdure[name](i), geo, name + " is built once");
  }
});

test("the reef's animals are single light skins, and the crowd is one draw", () => {
  for (const [make, name, budget] of [[manta, "manta", 1500], [whale, "whale", 3000], [turtle, "turtle", 1400]]) {
    const mesh = make(false);
    assert.ok(mesh.isMesh && mesh.children.length === 0, name);
    sound(mesh.geometry, name, budget);
    assert.equal(make(true).geometry, mesh.geometry, name + " shares its skin with the compatibility renderer");
  }
  for (let i = 0; i < 3; i++) sound(reefFish(i), "fish" + i, 420);
  const seats = Array.from({ length: 60 }, (_, i) => ({ x: i % 4, y: 0, z: i, shirt: 0x4f8fe0, kind: i % 7, up: i % 3, sign: i % 9 ? 0 : 0xe85d5d, phase: i / 60 }));
  const fans = crowd(seats);
  assert.ok(fans.isMesh && !Array.isArray(fans.material));
  sound(fans.geometry, "crowd", 60 * 330);
});

test("mountains close round every course without coming near a road", () => {
  const sky = [[-6, "#ffffff"], [0, "#ffeedd"], [7, "#aabbcc"], [24, "#5588ff"], [70, "#2244dd"]];
  for (const [i, track] of courses.entries()) {
    if (track.config.theme === 8) continue;
    const mesh = mountainRanges(track, { ranges: [0x5aa57a, 0x79b889, 0x4a9480], sun: { dir: [-.5, .7, .5], colour: 0xfff0d0 }, sky }, seeded(177 + i * 137));
    assert.equal(mesh.name, "Distant ridges");
    assert.ok(triangles(mesh.geometry) <= 12000 && mesh.geometry.attributes.position.array.every(Number.isFinite), "one bounded draw");
    const p = mesh.geometry.attributes.position, road = track.points.filter((_, j) => j % 12 === 0), step = 7;
    for (let k = 0; k < p.count; k += step) for (const q of road) assert.ok(Math.hypot(p.getX(k) - q.x, p.getZ(k) - q.z) > 40, track.config.name + " has open ground before the hills");
    for (const c of mesh.geometry.attributes.color.array) assert.ok(c >= 0 && c < 2);
  }
});

test("road wear is gentle and meets itself at the finish line", () => {
  for (const track of courses) {
    const light = roadTone(track), at = (d, x) => { const out = []; light(d, x, out); assert.equal(out.length, 3); return out; };
    for (const x of [-1, 0, 1]) {
      const first = at(0, x), last = at(track.length, x);
      for (let c = 0; c < 3; c++) assert.ok(Math.abs(first[c] - last[c]) < .02, track.config.name);
      for (let i = 0; i < 400; i++) for (const v of at(i / 400 * track.length, x)) assert.ok(v > .8 && v < 1.18, track.config.name + " " + v);
    }
  }
});

test("the guard rail follows the shoulder and never leans over the road", () => {
  for (const index of [0, 11, 23, 45]) {
    const track = courses[index], decor = new T.Group(), half = track.width / 2, v = new T.Vector3();
    guardRail({ track, decor, mat: () => new T.MeshStandardMaterial(), rail: 0xffffff, stripe: 0xff0000 });
    assert.equal(decor.children.length, 92);
    for (const piece of decor.children) {
      const p = piece.geometry.attributes.position;
      for (let i = 0; i < p.count; i += 5) {
        v.fromBufferAttribute(p, i).add(piece.position);
        let near = Infinity; for (let j = 0; j < 1200; j += 2) { const q = track.points[j]; near = Math.min(near, Math.hypot(v.x - q.x, v.z - q.z)); }
        assert.ok(near > half + 1.7, track.config.name + " rail at " + near.toFixed(2));
      }
    }
  }
});

test("scenery stands on the ground that is drawn, on the verge and beyond it", () => {
  for (const index of [0, 17, 31]) {
    const track = courses[index], half = track.width / 2, cells = 80, step = 9, x0 = -360, z0 = -360, y = new Float32Array((cells + 1) ** 2);
    for (let j = 0; j <= cells; j++) for (let i = 0; i <= cells; i++) y[j * (cells + 1) + i] = -2 + .01 * (x0 + i * step) - .02 * (z0 + j * step);
    const height = groundReader(track, { x0, z0, step, cells, y });
    for (let d = 20; d < track.length; d += 97) for (const lane of [-half - 6, 0, half + 9]) {
      const s = track.sample(d, lane);
      // (Inside a hairpin, and where two stretches run side by side, more than
      // one piece of road is equally near and any of them may answer.)
      if (Math.abs(track.curvature(d)) * Math.abs(lane) > .4) continue;
      const others = track.points.some((p, i) => { const gap = Math.abs(i / 1200 * track.length - d); return Math.min(gap, track.length - gap) > 60 && Math.hypot(p.x - s.p.x, p.z - s.p.z) < half + 30; });
      if (!others) assert.ok(Math.abs(height(s.p.x, s.p.z) - (s.p.y - .03)) < .35, track.config.name + " verge " + d + " " + lane);
    }
    const far = [track.points[0].x + 0, 340];
    assert.ok(Math.abs(height(far[0], far[1]) - (-2 + .01 * far[0] - .02 * far[1])) < 1e-3 || courses[index].points.some(p => Math.hypot(p.x - far[0], p.z - far[1]) < half + 13), "terrain grid is read exactly");
  }
});

test("drifting petals and sparks step aside for reduced motion, snow and sand stay", () => {
  assert.equal(AIR.length, 11);
  for (const kind of AIR.filter(Boolean)) {
    const air = weather(kind), camera = { position: new T.Vector3(3, 2, 1) };
    assert.ok(air.mesh.isPoints && air.mesh.geometry.attributes.seed.count <= 900, kind + " is one bounded draw");
    air.update(camera, 1.5, 800);
    assert.equal(air.mesh.visible, true, kind);
    air.update(camera, 2, 800, true);
    assert.equal(air.mesh.visible, kind === "snow" || kind === "sand", kind + " with reduced motion");
  }
});

// The nearest point of the course, measured sideways from its middle.
function sideways(track, p, from) {
  const at = track.sample(0);
  let d = from;
  for (let i = 0; i < 4; i++) { track.sampleInto(d, 0, at); d += (p.x - at.p.x) * at.t.x + (p.z - at.p.z) * at.t.z; }
  track.sampleInto(d, 0, at);
  return (p.x - at.p.x) * at.right.x + (p.z - at.p.z) * at.right.z;
}

test("kerbs run on without a gap or an overlap, outside the lanes", () => {
  for (const id of [0, 7, 19, 46]) {
    const track = new Track(id), half = track.width / 2, decor = new T.Group(), v = new T.Vector3(), seams = new Map();
    kerbs({ track, decor, mat: c => new T.MeshStandardMaterial({ color: c }), colours: [0xff0000, 0xffffff] });
    let count = 0;
    for (const band of decor.children) {
      const { position, normal } = band.geometry.attributes;
      assert.equal(band.geometry.userData.tone.length, position.count * 3);
      for (let i = 0; i < position.count; i++, count++) {
        v.fromBufferAttribute(position, i).add(band.position);
        // Every ring but the first and last of a block is met once per face;
        // where two blocks join, both must put their corner in one place.
        const key = v.toArray().map(x => Math.round(x * 200)).join();
        seams.set(key, (seams.get(key) || 0) + 1);
        assert(normal.getY(i) > 0, "every face can be seen from above");
      }
    }
    assert.equal(count, 2 * KERB_BLOCKS * 3 * 3 * 2);
    const outline = 4 * 2 * KERB_BLOCKS * 2; // corners of the profile, sides, rings a lap
    assert(seams.size <= outline * 1.02, `${seams.size} separate corners, ${outline} in one unbroken band`);
    for (let k = 0; k < 40; k++) {
      const block = Math.floor(k * KERB_BLOCKS / 40), side = k % 2 ? 1 : -1, edge = track.sample(block / KERB_BLOCKS * track.length, side * (half + .02)).p;
      assert([-1, 0, 1].some(a => [-1, 0, 1].some(b => [-1, 0, 1].some(c => seams.has([edge.x, edge.y, edge.z].map((x, i) => Math.round(x * 200) + [a, b, c][i]).join())))), "the kerb starts at the edge of the tarmac");
    }
  }
});

test("roadside plants keep their whole width off the guard rail", () => {
  const shape = (g, geo, material, p, size, turn) => { const m = new T.Mesh(geo, material); m.position.set(...p); m.scale.set(...size); m.rotation.y = turn; g.add(m); return m; };
  for (const id of [0, 1, 4, 5, 13, 24, 28]) {
    const track = new Track(id), half = track.width / 2, decor = new T.Group(), v = new T.Vector3(), rng = seeded(5120 + id); let nearest = Infinity;
    const clearOf = (x, z) => Math.sqrt(Math.min(...track.points.map(p => (p.x - x) ** 2 + (p.z - z) ** 2)));
    planting({ track, decor, mat: (c, roughness) => { assert.equal(roughness, FOLIAGE); return new T.MeshStandardMaterial({ color: c, roughness }); }, shape, clearOf, space: () => true, shores: [], rng, stand() {} });
    assert(decor.children.length > 60, "the verge is planted");
    decor.updateMatrixWorld(true);
    for (const plant of decor.children) plant.traverse(m => {
      if (!m.isMesh) return;
      const { position } = m.geometry.attributes;
      for (let i = 0; i < position.count; i++) nearest = Math.min(nearest, clearOf(v.fromBufferAttribute(position, i).applyMatrix4(m.matrixWorld).x, v.z) - half);
    });
    // The rail stands 2.0 to 2.32 m outside the tarmac.
    assert(nearest > 2.3, `${track.config.name}: a plant ${nearest.toFixed(2)} m from the road`);
  }
});

test("the chase camera stays over the road round the outside of every bend", () => {
  const angle = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), scratch = new Track(0).sample(0);
  for (let id = 0; id < TRACKS.length; id++) {
    const track = new Track(id), half = track.width / 2, edge = half - 1.2, a = track.sample(0), b = track.sample(0);
    for (const lane of [-edge, 0, edge]) {
      let heading = track.sample(0, lane).yaw, last = null, step = null;
      for (let n = 0; n < track.length / .75; n++) {
        const d = n * .75; // 45 m/s at sixty steps a second, as camStep eases it
        track.sampleInto(d, lane, a); track.sampleInto(d + 14, 0, b);
        const lead = Math.max(-.5, Math.min(.5, angle(a.yaw, b.yaw))) * .7;
        heading += angle(heading, a.yaw + lead) * (1 - Math.exp(-.1));
        const eye = a.p.clone().add(new T.Vector3(-Math.sin(heading) * 10, 5.3, -Math.cos(heading) * 10)), free = eye.clone();
        const shift = overRoad(track, d - 10, eye, heading, scratch);
        assert(Math.abs(sideways(track, eye, d - 10)) < half + 1, `${track.config.name} at ${d} m: the rail is 2 m out`);
        assert.equal(eye.y, free.y);
        if (Math.abs(sideways(track, free, d - 10)) < half - 1.35) assert.equal(shift, 0, "nothing moves over the lanes");
        if (n > 60 && last !== null) {
          if (step !== null) assert(Math.abs(shift - last - step) < .2, `${track.config.name} at ${d} m: the camera must not jerk`);
          step = shift - last;
        }
        last = shift;
      }
    }
  }
  // It lets go while the camera circles the kart.
  const track = new Track(0), eye = track.sample(100, 14).p, before = eye.clone();
  assert.equal(overRoad(track, 100, eye, 0, scratch, 0), 0);
  assert.deepEqual(eye.toArray(), before.toArray());
});
