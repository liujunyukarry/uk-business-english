// What ties the scenery to the ground: a rounded guard rail with the
// course's stripe, planting along the verge, and soft contact shade under
// everything that stands on it (the real shadow map only reaches 35 m).
import * as T from "./vendor/three.module.js";
import { blossom, boulder, clump, fir, mound, puff, tuft } from "./verdure.js?v=cece38c6";

const TAU = Math.PI * 2, clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// Kerbs: one unbroken band along either edge, banked with the road and
// bevelled towards it. (Laid as separate boxes, the blocks drew apart round
// the outside of every bend and ran into each other round the inside.)
export const KERB_BLOCKS = 260;
export function kerbs({ track, decor, mat, colours, lit }) {
  const half = track.width / 2, STEPS = 2, PIECE = 5, L = track.length / KERB_BLOCKS / STEPS, white = mat(0xffffff), paint = colours.map(c => new T.Color(c));
  // [x, y] across the kerb, x running away from the road.
  const profile = [[.02, 0], [.2, .17], [.97, .2], [1.07, -.04]], gains = [.94, 1, .72], a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  for (const side of [-1, 1]) for (let from = 0; from < KERB_BLOCKS; from += PIECE) for (const glows of lit ? [false, true] : [false]) {
    const pos = [], normal = [], tone = [], index = [], mid = track.sample((from + PIECE / 2) * STEPS * L, side * (half + .5)).p;
    for (let block = from; block < Math.min(KERB_BLOCKS, from + PIECE); block++) {
      if (lit && !!(block % 2) !== glows) continue;
      const rings = Array.from({ length: STEPS + 1 }, (_, i) => track.sample((block * STEPS + i) * L, side * half));
      for (let f = 0; f < 3; f++) {
        const [x0, y0] = profile[f], [x1, y1] = profile[f + 1], n = Math.hypot(x1 - x0, y1 - y0), base = pos.length / 3;
        for (let i = 0; i <= STEPS; i++) for (const [x, y] of [profile[f], profile[f + 1]]) {
          const { p } = track.sample((block * STEPS + i) * L, side * (half + x)), { right } = rings[i];
          pos.push(p.x - mid.x, p.y + y - mid.y, p.z - mid.z);
          normal.push(right.x * side * (y0 - y1) / n, (x1 - x0) / n, right.z * side * (y0 - y1) / n);
          const colour = paint[block % 2];
          tone.push(colour.r * gains[f], colour.g * gains[f], colour.b * gains[f]);
        }
        a.fromArray(pos, base * 3); b.fromArray(pos, base * 3 + 3).sub(a); c.fromArray(pos, base * 3 + 6).sub(a);
        const flip = b.cross(c).dot(a.fromArray(normal, base * 3)) < 0;
        for (let i = 0; i < STEPS; i++) { const q = base + i * 2; index.push(...(flip ? [q, q + 2, q + 1, q + 1, q + 2, q + 3] : [q, q + 1, q + 2, q + 1, q + 3, q + 2])); }
      }
    }
    if (!pos.length) continue;
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
    geo.setIndex(index);
    geo.userData.tone = tone;
    const band = new T.Mesh(geo, glows ? lit : white);
    band.position.copy(mid);
    band.receiveShadow = true;
    decor.add(band);
  }
}
// ---------------------------------------------------------------------------
// Guard rail: one rolled profile swept along the shoulder, in pieces short
// enough to be culled with the rest of the scenery.
// ---------------------------------------------------------------------------
export function guardRail({ track, decor, mat, rail, stripe }) {
  const half = track.width / 2, body = new T.Color(rail), band = new T.Color(stripe), white = mat(0xffffff);
  // [x, y] pairs across the profile; x runs away from the road.
  const faces = [
    [[-.13, .46], [-.2, .58], body, .78], [[-.2, .58], [-.2, .75], band, 1], [[-.2, .75], [-.14, .91], body, 1],
    [[-.14, .91], [.09, .95], body, 1.16], [[.09, .95], [.12, .48], body, .68],
  ];
  const PIECES = 46, STEPS = 6, a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  for (const side of [-1, 1]) for (let piece = 0; piece < PIECES; piece++) {
    const rings = [];
    for (let i = 0; i <= STEPS; i++) rings.push(track.sample((piece + i / STEPS) / PIECES * track.length, side * (half + 2.2)));
    const mid = rings[STEPS / 2].p.clone(), pos = [], normal = [], tone = [], index = [];
    for (const [from, to, colour, gain] of faces) {
      const base = pos.length / 3, ex = to[0] - from[0], ey = to[1] - from[1], n = Math.hypot(ex, ey);
      for (const { p, right } of rings) for (const [x, y] of [from, to]) {
        pos.push(p.x + right.x * side * x - mid.x, p.y + y - mid.y, p.z + right.z * side * x - mid.z);
        normal.push(right.x * side * -ey / n, ex / n, right.z * side * -ey / n);
        tone.push(colour.r * gain, colour.g * gain, colour.b * gain);
      }
      a.fromArray(pos, base * 3); b.fromArray(pos, base * 3 + 3).sub(a); c.fromArray(pos, base * 3 + 6).sub(a);
      const flip = b.cross(c).dot(a.fromArray(normal, base * 3)) < 0;
      for (let i = 0; i < STEPS; i++) { const q = base + i * 2; index.push(...(flip ? [q, q + 2, q + 1, q + 1, q + 2, q + 3] : [q, q + 1, q + 2, q + 1, q + 3, q + 2])); }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); geo.setAttribute("normal", new T.Float32BufferAttribute(normal, 3)); geo.setIndex(index);
    geo.userData.tone = Float32Array.from(tone);
    const mesh = new T.Mesh(geo, white);
    mesh.position.copy(mid); mesh.castShadow = true;
    decor.add(mesh);
  }
}

// ---------------------------------------------------------------------------
// Ground height, from the same surfaces that are drawn: the verge follows
// the road, and beyond it the terrain grid is read triangle by triangle.
// ---------------------------------------------------------------------------
export function groundReader(track, terrain) {
  const half = track.width / 2, points = track.points, n = points.length - 1;
  return (x, z) => {
    let best = Infinity, at = 0;
    const near = i => { const p = points[(i + n) % n], d = (x - p.x) ** 2 + (z - p.z) ** 2; if (d < best) { best = d; at = (i + n) % n; } };
    for (let i = 0; i < n; i += 12) near(i);
    for (let i = at - 11, end = at + 11; i <= end; i++) near(i);
    const { p, right } = track.sample(at / n * track.length), lane = (x - p.x) * right.x + (z - p.z) * right.z;
    if (!terrain || Math.abs(lane) < half + 12) return track.sample(at / n * track.length, clamp(lane, -half - 12, half + 12)).p.y - .03;
    const { x0, z0, step, cells, y } = terrain, fx = clamp((x - x0) / step, 0, cells - .001), fz = clamp((z - z0) / step, 0, cells - .001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, h = (a, b) => y[(j + b) * (cells + 1) + i + a];
    return u + v <= 1 ? h(0, 0) + (h(1, 0) - h(0, 0)) * u + (h(0, 1) - h(0, 0)) * v : h(1, 1) + (h(0, 1) - h(1, 1)) * (1 - u) + (h(1, 0) - h(1, 1)) * (1 - v);
  };
}

// ---------------------------------------------------------------------------
// Contact shade. Round pools for trees and bushes, softened squares for
// buildings, all in one draw.
// ---------------------------------------------------------------------------
let shadeMap = null;
function shadeTexture() {
  if (shadeMap) return shadeMap;
  const size = 64, canvas = document.createElement("canvas"), ctx = canvas.getContext("2d"), image = ctx.createImageData(size * 2, size);
  canvas.width = size * 2; canvas.height = size;
  for (let y = 0; y < size; y++) for (let x = 0; x < size * 2; x++) {
    const u = (x % size + .5) / size * 2 - 1, v = (y + .5) / size * 2 - 1, box = x >= size;
    const r = box ? Math.pow(Math.pow(Math.abs(u), 5) + Math.pow(Math.abs(v), 5), .2) : Math.hypot(u, v), k = box ? clamp((1 - r) / .36, 0, 1) : clamp(1 - r, 0, 1);
    const o = (y * size * 2 + x) * 4; image.data[o] = image.data[o + 1] = image.data[o + 2] = 255; image.data[o + 3] = Math.round(255 * (box ? k * k * (3 - 2 * k) : Math.pow(k, 1.3)));
  }
  ctx.putImageData(image, 0, 0);
  shadeMap = new T.CanvasTexture(canvas); shadeMap.userData.shared = true;
  return shadeMap;
}
export function contactShade(marks, height, colour, opacity) {
  const pos = [], uv = [], index = [], GRID = 2;
  for (const { x, z, sx, sz, yaw, square } of marks) {
    const base = pos.length / 3, cos = Math.cos(yaw), sin = Math.sin(yaw);
    for (let j = 0; j <= GRID; j++) for (let i = 0; i <= GRID; i++) {
      const u = i / GRID, v = j / GRID, lx = (u * 2 - 1) * sx, lz = (v * 2 - 1) * sz, wx = x + lx * cos + lz * sin, wz = z - lx * sin + lz * cos;
      pos.push(wx, height(wx, wz) + .06, wz); uv.push((square ? .5 : 0) + .004 + u * .492, v);
    }
    for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) { const q = base + j * (GRID + 1) + i; index.push(q, q + GRID + 1, q + 1, q + 1, q + GRID + 1, q + GRID + 2); }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); geo.setIndex(index);
  const mesh = new T.Mesh(geo, new T.MeshBasicMaterial({ map: shadeTexture(), color: colour, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  mesh.name = "Contact shade"; mesh.renderOrder = -1;
  return mesh;
}

// ---------------------------------------------------------------------------
// Planting. Small, low and outside the rail; thickest right beside it, where
// it streams past the camera.
// ---------------------------------------------------------------------------
// Their own roughness keeps these plants in batches of their own: they cast no
// shadow, and the "smooth" graphics setting can leave them out.
export const FOLIAGE = .93;
const PLANTS = {
  0: { grass: [0x79bd4a, 0x5ba548, 0x98cc58], bloom: [0xffffff, 0xffd23f, 0xff6f86, 0xb893ff, 0xff9d45], bush: [0x4fa650, 0x74bb48], rock: 0xbdb6a4, count: 230 },
  1: { bush: [0xffb3d3, 0xffe0a0, 0xb0ead9, 0xd2bdff], sweets: [0xff7fae, 0xffc64f, 0x6fd6c2, 0xa98bff, 0xff9a6b], count: 150 },
  3: { drift: 0xf6fafe, young: [0x35795d, 0x2b6b56], rock: 0x93a5bd, count: 120 },
  4: { grass: [0xc2b45c, 0xa9a653], rock: 0xd0925e, cactus: 0x5f9a58, bloom: [0xff7a92, 0xffc13d], count: 130 },
  5: { grass: [0x8fae62, 0x7ba25a], bush: [0x5e9f58, 0x79ad57], rock: 0x9ba6a4, count: 90 },
  6: { grass: [0x7dbb4d, 0x5ea752, 0xa5cd63], bloom: [0xffffff, 0xffb9cf, 0xffe08a], bush: [0x4d9a55, 0x76b451], rock: 0xa9ab98, count: 220 },
  7: { grass: [0xb9a45a, 0xa0a058], bloom: [0xffd76a, 0xff8f5e, 0xffffff], bush: [0xcf7a3e, 0xa8a04c, 0xd9a33f], rock: 0xb8a088, count: 130 },
};
const girth = geo => geo.userData.girth ||= Math.max(...Array.from({ length: geo.attributes.position.count }, (_, i) => Math.hypot(geo.attributes.position.getX(i), geo.attributes.position.getZ(i))));
export function planting({ track, decor, mat, shape, clearOf, space, shores, rng, stand }) {
  const { theme } = track.config, kit = PLANTS[theme], half = track.width / 2;
  if (!kit) return;
  const pick = list => list[Math.floor(rng() * list.length)], leaf = c => mat(c, FOLIAGE);
  for (let i = 0; i < kit.count; i++) {
    const side = i % 2 ? 1 : -1, near = rng(), at = (i + rng() * .8) / kit.count * track.length, roll = rng(), feet = [];
    if (shores.includes(side)) continue;
    let reach = 0; // how far the plant spreads to either side of its middle
    const g = new T.Group(), stands = (radius, share) => feet.push([radius, share]), place = (geo, colour, p, size, turn = rng() * 6) => {
      const m = shape(g, geo, leaf(colour), p, size, turn);
      m.castShadow = false;
      reach = Math.max(reach, Math.abs(p[0]) + girth(geo) * Math.max(size[0], size[2]));
      return m;
    };
    if (kit.drift) {
      if (roll < .55) place(mound(i), kit.drift, [0, -.05, 0], [1.6 + rng() * 1.5, .55 + rng() * .5, 1.9 + rng() * 2]);
      else if (roll < .8) { const h = 2 + rng() * 1.4; place(fir(i), pick(kit.young), [0, .1, 0], [h * .42, h, h * .42]); place(fir(i), 0xf7fbff, [0, .2, 0], [h * .33, h * .97, h * .33]); stands(h * .5, .8); }
      else { const r = .5 + rng() * .6; place(boulder(i), kit.rock, [0, r * .3, 0], [r * 1.3, r, r]); place(mound(i), 0xffffff, [0, r * .72, 0], [r * .95, r * .6, r * .8]); stands(r * 1.6, .7); }
    } else if (kit.sweets && roll < .5) {
      // Sugared gumdrops, in twos and threes.
      for (let k = 0; k < 2 + Math.floor(rng() * 2); k++) { const r = .42 + rng() * .34; place(mound(k), pick(kit.sweets), [(k - 1) * .95, -.02, (rng() - .5) * 1.4], [r, r * 1.5, r]); }
      stands(1.2, .55);
    } else if (kit.cactus && roll < .2) {
      const r = .5 + rng() * .35; place(clump(i), kit.cactus, [0, r * .7, 0], [r, r * .95, r]); place(blossom(1), pick(kit.bloom), [0, r * 1.45, 0], [r * 1.3, r, r * 1.3]); stands(r * 1.5, .7);
    } else if (kit.bush && roll < (kit.sweets ? 1 : .26)) {
      const r = .75 + rng() * .5, colour = pick(kit.bush), form = kit.sweets ? puff : clump;
      place(form(i), colour, [0, r * .55, 0], [r * 1.25, r, r * 1.1]); place(form(i + 1), colour, [r * .85, r * .35, r * .5], [r * .8, r * .66, r * .75]); stands(r * 1.9, .75);
    } else if (roll > .88) {
      const r = .4 + rng() * .6; place(boulder(i), kit.rock, [0, r * .32, 0], [r * 1.35, r, r * 1.1]); if (kit.grass) place(tuft(i), pick(kit.grass), [r * 1.1, 0, .2], [.8, .7, .8]); stands(r * 1.7, .7);
    } else {
      const bed = Math.min(3, 1 + Math.floor((1 - near) * 3)), colour = kit.bloom && pick(kit.bloom);
      for (let k = 0; k < bed; k++) place(tuft(i + k), pick(kit.grass), [(rng() - .5) * 1.3, 0, (k - 1) * .95], [.85 + rng() * .4, .5 + rng() * .45, .85 + rng() * .4]);
      if (colour && roll > .42) for (let k = 0; k < bed; k++) place(blossom(3), colour, [(rng() - .5) * 1.4, 0, (k - 1) * .9 + rng() * .4], [.95, .8 + rng() * .35, .95]);
    }
    // Beside the rail, not in it, whatever its size; and off the next stretch
    // of road where the course doubles back.
    const s = track.sample(at, side * (half + 2.5 + reach + near * near * 7.6));
    if (clearOf(s.p.x, s.p.z) < half + 2.45 + reach || !space(s.p, Math.max(.4, reach - .6))) continue;
    g.position.copy(s.p); g.position.y -= .06; g.rotation.set(-Math.asin(s.t.y), s.yaw, s.roll, "YXZ");
    for (const [radius, share] of feet) stand(s.p, radius, share);
    decor.add(g);
  }
}
