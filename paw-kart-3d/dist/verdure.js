// Shapes for the ground between the barrier and the mountains: foliage,
// rolling mounds, tufts and boulders. Every geometry is shared, low in
// triangles, and carries its own light-to-shade tint for the static batch.
import * as T from "./vendor/three.module.js";
import { noiseField } from "./vista.js?v=ad3bf9af";

const TAU = 2 * Math.PI, shapes = new Map();
const lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const draw = seed => { let s = seed; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; };
// Tints multiply the material's colour: cool and deep below, sunny on top.
const shade = (geo, low, high, bias = p => (p.y + 1) / 2) => {
  const pos = geo.attributes.position, tone = new Float32Array(pos.count * 3), p = new T.Vector3();
  for (let i = 0; i < pos.count; i++) { const k = clamp(bias(p.fromBufferAttribute(pos, i), i)); for (let c = 0; c < 3; c++) tone[i * 3 + c] = lerp(low[c], high[c], k); }
  geo.userData.tone = tone; geo.userData.shared = true;
  return geo;
};
const once = (key, make) => { if (!shapes.has(key)) shapes.set(key, make()); return shapes.get(key); };
// Sphere, pushed out into rounded lobes. Its seam and poles share normals.
function lobed(seed, across, down, lobes, depth) {
  const geo = new T.SphereGeometry(1, across, down), pos = geo.attributes.position, noise = noiseField(draw(seed)), p = new T.Vector3(), centres = [], random = draw(seed + 7);
  for (let i = 0; i < lobes; i++) { const y = 1 - 1.7 * (i + .5) / lobes, r = Math.sqrt(1 - y * y), a = i * 2.39996 + random() * .5; centres.push(new T.Vector3(r * Math.cos(a), y, r * Math.sin(a))); }
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).normalize();
    let near = 0; for (const c of centres) near = Math.max(near, p.dot(c));
    const r = 1 + depth * (near * near * 1.5 - 1.05) + depth * .3 * noise(p.x * 2 + 9, p.y * 2 + p.z * 2 + 9);
    pos.setXYZ(i, p.x * r, p.y * r, p.z * r);
  }
  geo.computeVertexNormals();
  return weld(geo);
}
function weld(geo) {
  const pos = geo.attributes.position, n = geo.attributes.normal, seen = new Map(), p = new T.Vector3();
  for (let i = 0; i < pos.count; i++) { const k = [pos.getX(i), pos.getY(i), pos.getZ(i)].map(v => Math.round(v * 500)).join(); if (!seen.has(k)) seen.set(k, []); seen.get(k).push(i); }
  for (const same of seen.values()) if (same.length > 1) { p.set(0, 0, 0); for (const i of same) p.add(new T.Vector3().fromBufferAttribute(n, i)); p.normalize(); for (const i of same) n.setXYZ(i, p.x, p.y, p.z); }
  return geo;
}
// A whole tree crown: a few big boughs, broken up by small sprays of leaves
// so that its outline is never a smooth ball.
export const crown = (i = 0) => once("crown" + i % 3, () => {
  const geo = lobed(203 + 29 * (i % 3), 20, 14, 7, .36), pos = geo.attributes.position, p = new T.Vector3(), leaves = [], random = draw(61 + i);
  for (let k = 0; k < 46; k++) { const y = 1 - 1.86 * (k + .5) / 46, r = Math.sqrt(Math.max(0, 1 - y * y)), a = k * 2.39996 + random() * .4; leaves.push(new T.Vector3(r * Math.cos(a), y, r * Math.sin(a))); }
  const bulge = new Float32Array(pos.count);
  for (let j = 0; j < pos.count; j++) { p.fromBufferAttribute(pos, j); const n = p.length(); p.divideScalar(n); let near = -1; for (const l of leaves) near = Math.max(near, p.dot(l)); const out = Math.pow(clamp((near - .86) / .14), 1.4); bulge[j] = out; pos.setXYZ(j, p.x * n * (.955 + .1 * out), p.y * n * (.955 + .1 * out), p.z * n * (.955 + .1 * out)); }
  geo.computeVertexNormals(); weld(geo);
  return shade(geo, [.5, .64, .8], [1.24, 1.16, .88], (q, j) => .5 + .44 * q.y + .2 * (bulge[j] - .5));
});
export const clump = (i = 0) => once("clump" + i % 3, () => shade(lobed(31 + 17 * (i % 3), 11, 8, 11, .3), [.55, .7, .82], [1.22, 1.14, .9]));
// Soft and pale all over: cloud banks, cotton candy, snowed-over bushes.
export const puff = (i = 0) => once("puff" + i % 3, () => shade(lobed(91 + 13 * (i % 3), 11, 7, 8, .3), [.7, .74, .88], [1.06, 1.05, 1.02]));
// A cut boulder: broad planes, a sunlit top.
export const boulder = (i = 0) => once("boulder" + i % 4, () => {
  const random = draw(500 + i % 4 * 71); let geo = new T.IcosahedronGeometry(1, 1); const pos = geo.attributes.position, p = new T.Vector3();
  const cuts = Array.from({ length: 7 }, (_, k) => { const a = k * 2.4 + random(), y = k === 0 ? 1 : random() * 1.3 - .45, r = Math.sqrt(Math.max(0, 1 - y * y)); return [new T.Vector3(r * Math.cos(a), y, r * Math.sin(a)).normalize(), .62 + random() * .26]; });
  for (let j = 0; j < pos.count; j++) { p.fromBufferAttribute(pos, j).normalize(); let r = 1.02; for (const [n, d] of cuts) { const s = p.dot(n); if (s > .05) r = Math.min(r, d / s); } pos.setXYZ(j, p.x * r, p.y * r, p.z * r); }
  geo.computeVertexNormals();
  const n = geo.attributes.normal; return shade(geo, [.66, .7, .82], [1.16, 1.1, 1], (q, j) => .22 + .5 * n.getY(j) + .24 * q.y + .2);
});
// A grassy rise: uneven crest, wide skirt, no hard edge where it meets the field.
function rise(i, rings, seg) {
  const noise = noiseField(draw(900 + i % 3 * 37)), pos = [0, 1, 0], index = [];
  for (let r = 1; r <= rings; r++) for (let s = 0; s < seg; s++) {
    const k = r / rings, a = TAU * s / seg, w = 1 + .2 * noise(s / seg * 5, 3, 5) + .09 * noise(s / seg * 11, 8, 11);
    pos.push(k * w * Math.cos(a), Math.pow(1 - k * k, 1.15) * (1 + .22 * noise(Math.cos(a) * k * 1.6 + 7, Math.sin(a) * k * 1.6 + 7)) - (r === rings ? .06 : 0), k * w * Math.sin(a));
  }
  const at = (r, s) => r ? 1 + (r - 1) * seg + s % seg : 0;
  for (let s = 0; s < seg; s++) index.push(0, at(1, s + 1), at(1, s));
  for (let r = 1; r < rings; r++) for (let s = 0; s < seg; s++) index.push(at(r, s), at(r, s + 1), at(r + 1, s), at(r, s + 1), at(r + 1, s + 1), at(r + 1, s));
  const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); geo.setIndex(index); geo.computeVertexNormals();
  return shade(geo, [.86, .92, .9], [1.17, 1.12, .92], p => p.y * .92 + .14 * noise(p.x * 5 + 20, p.z * 5 + 20));
}
export const mound = (i = 0) => once("mound" + i % 3, () => rise(i, 6, 18));
// The same rise as a pudding: cream runs down from the top in drips.
export const pudding = (i = 0) => once("pudding" + i % 3, () => {
  const geo = rise(i, 13, 30), pos = geo.attributes.position, tone = geo.userData.tone, sponge = new T.Color([0xf49fa2, 0xf6bd86, 0xd3a0e0][i % 3]), cream = new T.Color(0xfff4e4), c = new T.Color();
  for (let j = 0; j < pos.count; j++) {
    const a = Math.atan2(pos.getZ(j), pos.getX(j)), edge = .6 + .1 * Math.sin(a * 5 + i) + .08 * Math.sin(a * 9 + i * 2), k = clamp((pos.getY(j) - edge) / .05 + .5), light = .8 + .2 * tone[j * 3 + 1];
    c.copy(sponge).lerp(cream, k); tone[j * 3] = c.r * light; tone[j * 3 + 1] = c.g * light; tone[j * 3 + 2] = c.b * light;
  }
  return geo;
});
// Blades that lean out from one root. Double-sided by construction.
export const tuft = (i = 0, blades = 6) => once("tuft" + i % 3 + ":" + blades, () => {
  const random = draw(1300 + i % 3 * 19), pos = [], index = [];
  for (let b = 0; b < blades; b++) {
    const a = TAU * (b + random() * .7) / blades, lean = .22 + random() * .4, h = .62 + random() * .38, w = .07 + random() * .035, x = Math.cos(a), z = Math.sin(a), r = random() * .16;
    const o = pos.length / 3; // a folded spear: two faces seen from either side
    pos.push(x * r - z * w, 0, z * r + x * w, x * r + z * w, 0, z * r - x * w, x * (r + lean * .34) - z * w * .7, h * .56, z * (r + lean * .34) + x * w * .7, x * (r + lean * .34) + z * w * .7, h * .56, z * (r + lean * .34) - x * w * .7, x * (r + lean), h, z * (r + lean));
    for (const f of [[0, 1, 2], [2, 1, 3], [2, 3, 4]]) { index.push(o + f[0], o + f[1], o + f[2], o + f[0], o + f[2], o + f[1]); }
  }
  const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); geo.setIndex(index);
  const up = new Float32Array(pos.length); for (let k = 1; k < up.length; k += 3) up[k] = 1; geo.setAttribute("normal", new T.BufferAttribute(up, 3));
  return shade(geo, [.62, .72, .7], [1.24, 1.16, .86], p => p.y);
});
// A conifer in one skirted piece, its hems hanging in points.
export const fir = (i = 0) => once("fir" + i % 2, () => {
  const seg = 9, pos = [], index = [], tone = [], tiers = [[.0, .42, 1, .5], [.26, .62, .8, .36], [.5, .82, .58, .22], [.7, 1, .38, 0]], random = draw(77 + i);
  for (const [foot, top, wide, neck] of tiers) {
    const o = pos.length / 3;
    for (let s = 0; s < seg * 2; s++) { const a = Math.PI * s / seg + foot * 3, tip = s % 2 === 0, r = wide * (tip ? 1 : .74) * (.93 + random() * .12); pos.push(r * Math.cos(a), foot - (tip ? .045 : -.012), r * Math.sin(a)); tone.push(tip ? 1.1 : .74); }
    for (let s = 0; s < seg * 2; s++) { const a = Math.PI * s / seg + foot * 3; pos.push(neck * .5 * Math.cos(a), top, neck * .5 * Math.sin(a)); tone.push(.66 + .3 * top); }
    const n = seg * 2; for (let s = 0; s < n; s++) { const t = (s + 1) % n; index.push(o + s, o + n + s, o + t); if (neck) index.push(o + t, o + n + s, o + n + t); }
  }
  const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); geo.setIndex(index); geo.computeVertexNormals();
  geo.userData.tone = Float32Array.from({ length: pos.length }, (_, k) => tone[Math.floor(k / 3)] * [.96, 1, .98][k % 3]); geo.userData.shared = true;
  return geo;
});
// One or three open flowers on stems. The heart of each is tinted warm, so
// that any petal colour gets a golden centre.
export const blossom = (heads = 3) => once("blossom" + heads, () => {
  const pos = [], normal = [], tone = [], index = [], random = draw(2201 + heads), both = (a, b, c) => index.push(a, b, c, a, c, b);
  for (let f = 0; f < heads; f++) {
    const a = f * 2.2, x = heads > 1 ? Math.cos(a) * .27 : 0, z = heads > 1 ? Math.sin(a) * .27 : 0, h = heads > 1 ? .62 + f * .17 : .1, r = .25 + random() * .06, tilt = .5;
    let o = pos.length / 3;
    if (heads > 1) { pos.push(x * .3 - .025, 0, z * .3, x * .3 + .025, 0, z * .3, x, h, z); for (let k = 0; k < 3; k++) { normal.push(0, 1, 0); tone.push(.24, .5, .2); } both(o, o + 1, o + 2); o += 3; }
    pos.push(x, h + .02, z); normal.push(0, 1, 0); tone.push(1, .62, .1);
    for (let p = 0; p < 5; p++) for (const [da, k, rise] of [[-.57, .7, .05], [-.27, .97, .1], [.27, .97, .1], [.57, .7, .05]]) {
      const b = p * TAU / 5 + da + f, lx = Math.cos(b) * r * k, lz = Math.sin(b) * r * k;
      pos.push(x + lx, h + rise + lx * tilt * .5, z + lz); normal.push(lx * .8, 1, lz * .8); const t = k > .9 ? 1.12 : .86; tone.push(t, t, t);
      if (da === .57) for (let k = 0; k < 3; k++) both(o, o + 2 + p * 4 + k, o + 1 + p * 4 + k);
    }
  }
  const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); geo.setAttribute("normal", new T.Float32BufferAttribute(normal, 3)); geo.setIndex(index);
  geo.userData.tone = Float32Array.from(tone); geo.userData.shared = true;
  return geo;
});
// Bamboo foliage: long leaves in a drooping fan, all from one node.
export const spray = (i = 0) => once("spray" + i % 3, () => {
  const random = draw(3301 + i % 3 * 23), pos = [], normal = [], tone = [], index = [], LEAVES = 7;
  for (let l = 0; l < LEAVES; l++) {
    const a = TAU * (l + random() * .6) / LEAVES, long = .72 + random() * .38, wide = .1 + random() * .035, lift = .3 + random() * .34, fall = .75 + random() * .5, x = Math.cos(a), z = Math.sin(a), o = pos.length / 3;
    for (const [u, w] of [[.04, .3], [.45, 1], [1, .03]]) for (const e of [-1, 1]) {
      pos.push(x * u * long - z * e * w * wide, lift * u - fall * u * u, z * u * long + x * e * w * wide); normal.push(x * .35, 1, z * .35);
      const t = .72 + .5 * u; tone.push(t * (1 + .12 * u), t, t * .82);
    }
    for (let k = 0; k < 2; k++) { const q = o + k * 2; index.push(q, q + 2, q + 1, q + 1, q + 2, q + 3, q, q + 1, q + 2, q + 1, q + 3, q + 2); }
  }
  const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); geo.setAttribute("normal", new T.Float32BufferAttribute(normal, 3)); geo.setIndex(index);
  geo.userData.tone = Float32Array.from(tone); geo.userData.shared = true;
  return geo;
});
// A jointed cane, five sections long, narrowing towards the tip.
export const cane = () => once("cane", () => {
  const JOINTS = 5, SIDES = 6, pos = [], tone = [], index = [], rows = [];
  for (let j = 0; j <= JOINTS; j++) { const y = j / JOINTS, r = 1 - .5 * y; if (j) rows.push([y - .012, r, .92]); rows.push([y, r * 1.17, 1.5]); if (j < JOINTS) rows.push([y + .012, r, .82]); }
  for (const [y, r, k] of rows) for (let s = 0; s < SIDES; s++) { const a = TAU * s / SIDES; pos.push(Math.cos(a) * r, y, Math.sin(a) * r); tone.push(k * 1.04, k, k * .92); }
  for (let i = 0; i < rows.length - 1; i++) for (let s = 0; s < SIDES; s++) { const a = i * SIDES + s, b = i * SIDES + (s + 1) % SIDES; index.push(a, a + SIDES, b, b, a + SIDES, b + SIDES); }
  const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); geo.setIndex(index); geo.computeVertexNormals();
  geo.userData.tone = Float32Array.from(tone); geo.userData.shared = true;
  return geo;
});
