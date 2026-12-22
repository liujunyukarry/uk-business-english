import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../dist/vendor/three.module.js";
import { Track, TRACKS, seeded } from "../dist/race.js";
import { roadTone } from "../dist/landscape.js";
import { mountainRanges } from "../dist/vista.js";
import { groundReader, guardRail } from "../dist/roadside.js";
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
