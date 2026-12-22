// Animals of the reef, each modelled as one continuous skin. They swim in
// the vertex shader, so a whole animal is one draw and nothing is uploaded
// per frame. The compatibility renderer shows the same animals gliding.
import * as T from "./vendor/three.module.js";

const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const swimTime = { value: 0 };

// Collects patches of a surface: a grid of points with a colour each.
class Skin {
  constructor() { this.pos = []; this.rgb = []; this.index = []; this.ink = new T.Color(); }
  grid(nu, nv, at, colour, flip = false) {
    const base = this.pos.length / 3;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const p = at(i / nu, j / nv); this.pos.push(...p); this.ink.set(colour(i / nu, j / nv, p)); this.rgb.push(this.ink.r, this.ink.g, this.ink.b);
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = base + i * (nv + 1) + j, b = a + nv + 1; this.index.push(...(flip ? [a, a + 1, b, a + 1, b + 1, b] : [a, b, a + 1, a + 1, b, b + 1]));
    }
    return this;
  }
  // Rings along z: [z, centre y, half width, up, down].
  loft(rings, seg, colour, fine = 3) {
    const at = Skin.along(rings);
    return this.grid((rings.length - 1) * fine, seg, (u, v) => { const [z, y, w, up, down] = at(u), a = v * TAU, s = Math.cos(a); return [Math.sin(a) * Math.max(.004, w), y + s * Math.max(.004, s > 0 ? up : down), z]; }, colour, true);
  }
  static along(rings) {
    return u => { const q = u * (rings.length - 1), i = Math.min(rings.length - 2, Math.floor(q)), k = q - i, a = rings[Math.max(0, i - 1)], b = rings[i], c = rings[i + 1], d = rings[Math.min(rings.length - 1, i + 2)];
      return b.map((_, j) => .5 * (2 * b[j] + (c[j] - a[j]) * k + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * k * k + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * k * k * k)); };
  }
  blob([x, y, z], [sx, sy, sz], colour, n = 8) { return this.grid(n, n + 2, (u, v) => { const b = u * Math.PI, a = v * TAU; return [x + sx * Math.sin(b) * Math.sin(a), y + sy * Math.cos(b), z + sz * Math.sin(b) * Math.cos(a)]; }, () => colour); }
  geometry() {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(this.pos, 3)); g.setAttribute("color", new T.Float32BufferAttribute(this.rgb, 3)); g.setIndex(this.index); g.computeVertexNormals();
    // Seams of closed patches share their normals.
    const p = g.attributes.position, n = g.attributes.normal, seen = new Map(), v = new T.Vector3(), w = new T.Vector3();
    for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(q => Math.round(q * 200)).join(); (seen.get(k) || seen.set(k, []).get(k)).push(i); }
    for (const same of seen.values()) if (same.length > 1) { v.set(0, 0, 0); for (const i of same) v.add(w.fromBufferAttribute(n, i)); if (v.lengthSq() > .04) { v.normalize(); for (const i of same) n.setXYZ(i, v.x, v.y, v.z); } }
    g.userData.shared = true;
    return g;
  }
}
const kept = new Map(), once = (key, make) => { if (!kept.has(key)) kept.set(key, make()); return kept.get(key); };
const swimmer = (key, begin, normal) => once("skin" + key, () => {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, side: T.DoubleSide, emissive: 0x1c5a70, emissiveIntensity: .3 });
  if (!begin) return m;
  m.onBeforeCompile = shader => {
    shader.uniforms.swim = swimTime;
    shader.vertexShader = "uniform float swim;\n" + shader.vertexShader
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n\tfloat beat = swim + modelMatrix[3].x * .13 + modelMatrix[3].z * .07;\n" + normal)
      .replace("#include <begin_vertex>", "#include <begin_vertex>\n" + begin);
  };
  m.customProgramCacheKey = () => "swim-" + key;
  return m;
});

// ---------------------------------------------------------------------------
// Manta: a single wing from tip to tip, thick at the shoulders, with the two
// curled head fins, pale shoulder bars and a spotted white belly.
// ---------------------------------------------------------------------------
const SPAN = 6.9;
const mantaShape = () => once("manta", () => {
  const skin = new Skin(), lead = q => 2.95 - 2.5 * Math.pow(q, 1.7) - 1.75 * Math.pow(q, 5), trail = q => -2.95 + 3.5 * Math.pow(q, .92) - 2.2 * Math.pow(q, 2.3);
  // Stations bunch up towards the tips, so that they end in a point.
  const across = u => { const s = u * 2 - 1; return mix(s, Math.sin(s * Math.PI / 2), .72); };
  const side = top => (u, v) => {
    const s = across(u), q = Math.abs(s), z = mix(lead(q), trail(q), v), thick = 1.12 * Math.pow(1 - Math.pow(q, 1.15), 1.25) * Math.pow(Math.sin(Math.PI * Math.pow(clamp(v, .0001, .9999), .62)), .8);
    return [s * SPAN, thick * (top ? .72 : -.5) - .16 * q * q, z];
  };
  const back = new T.Color(0x2d5284), deep = new T.Color(0x16294f), bar = new T.Color(0xbfe0e6), white = new T.Color(0xeafaf5), out = new T.Color();
  skin.grid(26, 9, side(true), (u, v) => { const q = Math.abs(across(u)); out.copy(back).lerp(deep, smooth(.35, 1, q) * .75 + .25 * smooth(.6, 1, v)); return out.lerp(bar, .8 * smooth(.2, .07, Math.abs(v - .27 - q * .42)) * smooth(.03, .13, q) * smooth(.56, .34, q)); });
  skin.grid(26, 6, side(false), (u, v, p) => { const q = Math.abs(across(u)), spots = Math.sin(p[0] * 3.1 + 1) * Math.sin(p[2] * 3.7) > .78 && v > .5 ? .6 : 0; return out.copy(white).lerp(deep, Math.max(.8 * smooth(.62, .98, q), .55 * smooth(.86, 1, v), spots)); }, true);
  for (const s of [-1, 1]) {
    // Head fins: flat scoops that roll inwards at the front.
    skin.grid(6, 8, (u, v) => { const a = v * TAU, w = .34 * Math.sin(Math.PI * Math.min(1, .3 + u * .7)) + .02; return [s * (.98 - .5 * u * u + Math.sin(a) * .09), .05 - .45 * u * u + Math.cos(a) * w, 2.35 + 1.75 * u]; }, (u) => u > .72 ? 0x16294f : 0x2d5284, s > 0);
    skin.blob([s * 1.16, .16, 2.35], [.13, .15, .17], 0x0c1630, 5);
    skin.blob([s * 1.22, .22, 2.42], [.045, .05, .055], 0xffffff, 3);
    for (let k = 0; k < 5; k++) skin.grid(1, 1, (u, v) => [s * (.36 + .72 * u - k * .03), -.555 + .03 * u, 1.62 - k * .36 - .1 * v - .12 * u], () => 0x54738f, s < 0);
  }
  skin.blob([0, -.06, 2.86], [.78, .17, .13], 0x101c3a, 6);
  skin.grid(9, 6, (u, v) => { const a = v * TAU, r = .15 * (1 - u) + .018; return [Math.sin(a) * r, .1 - .5 * u * u + Math.cos(a) * r, -2.8 - 5.4 * u]; }, () => 0x1b3059, true);
  skin.grid(3, 4, (u, v) => [0, .3 + .5 * u * (1 - v * .4), -2.35 - .75 * u - .5 * v], () => 0x16294f);
  return skin.geometry();
});
export function manta(compatibility) {
  const mesh = new T.Mesh(mantaShape(), compatibility ? swimmer("still") : swimmer("manta",
    `	float reach = abs( position.x ) / ${SPAN.toFixed(1)};
	transformed.y += 2.15 * pow( reach, 1.7 ) * sin( beat * 1.55 - 1.25 * reach ) + .35 * reach;
	transformed.x *= 1. - .1 * reach * abs( sin( beat * 1.55 - 1.25 * reach ) );
	transformed.y += position.z < -2.7 ? .3 * sin( beat * 1.55 + position.z * .5 ) * ( -2.7 - position.z ) * .3 : 0.;`,
    `	float wing = abs( position.x ) / ${SPAN.toFixed(1)}, phase = beat * 1.55 - 1.25 * wing;
	objectNormal = normalize( objectNormal - vec3( sign( position.x ) * objectNormal.y * .31 * ( 1.7 * pow( wing, .7 ) * sin( phase ) - 1.25 * pow( wing, 1.7 ) * cos( phase ) ), 0., 0. ) );`));
  mesh.castShadow = true;
  return mesh;
}

// ---------------------------------------------------------------------------
// Whale: rounded head, pleated throat, long flippers and a notched fluke.
// The stroke travels down the body and is widest at the tail.
// ---------------------------------------------------------------------------
const whaleShape = () => once("whale", () => {
  const skin = new Skin(), top = new T.Color(0x2a527c), low = new T.Color(0xd9efe9), groove = new T.Color(0x86a9b5), out = new T.Color();
  const rings = [[10.8, .2, .12, .12, .12], [10.2, .22, 1.3, .8, .95], [8.6, .25, 2.55, 1.6, 2.1], [6, .3, 3.2, 2.35, 3.05], [2.6, .3, 3.4, 2.8, 3.25], [-1, .3, 3.05, 2.7, 2.8], [-4.6, .4, 2.2, 2.1, 1.95], [-8, .5, 1.2, 1.35, 1.15], [-10.6, .55, .55, .75, .65], [-12, .55, .4, .22, .22]];
  skin.loft(rings, 24, (u, v, p) => {
    const c = Math.cos(v * TAU), belly = smooth(.12, -.28, c + .16 * smooth(4, 10, p[2]) * -1 - .3 * smooth(-3, -9, p[2])), pleat = p[2] > -2 && p[2] < 9.4 && c < -.12 && Math.round(v * 24) % 2 ? .75 : 0;
    return out.copy(top).lerp(low, belly).lerp(groove, belly * pleat * .55).multiplyScalar(c > .8 ? 1.12 : 1);
  });
  for (const s of [-1, 1]) {
    skin.grid(9, 8, (u, v) => { const a = v * TAU, w = 1.15 * Math.pow(Math.sin(Math.PI * clamp(.2 + u * .8, 0, .995)), .6); return [s * (2.6 + 5.4 * u), -1.4 - 1.7 * u * u + Math.cos(a) * .16, 3.2 - 3.4 * u * u + Math.sin(a) * w]; }, (u, v) => Math.cos(v * TAU) > 0 ? 0x2a527c : u > .8 ? 0x9dc3cc : 0xc9e4e2, s < 0);
    skin.grid(9, 8, (u, v) => { const a = v * TAU, w = 1.35 * Math.pow(1 - u, .55) * (.55 + .45 * Math.sin(Math.PI * Math.min(1, u + .35))) + .05; return [s * 4.7 * u, .56 + Math.cos(a) * .16 * (1.05 - u), -12 - 1.0 * u * u + .95 * Math.sin(u * 2.6) * .4 + Math.sin(a) * w - .5 * (1 - u)]; }, (u, v) => Math.cos(v * TAU) > -.2 ? 0x234668 : 0xb5d5d6, s < 0);
    // The mouth line runs back from the snout and turns up under the eye.
    const jaw = Skin.along(rings);
    skin.grid(12, 1, (u, v) => { const [z, y, w, , down] = jaw((.12 + u * 2.05) / (rings.length - 1)), a = Math.PI / 2 + .1 + .22 * Math.sin(u * 2.4) - .3 * u * u * u + (v - .5) * (.05 + .05 * (1 - u)); return [s * (Math.sin(a) * w + .035), y + Math.cos(a) * down, z + .02]; }, () => 0x14284a, s < 0);
    skin.blob([s * 3.02, -.02, 7.1], [.13, .2, .24], 0x0d1a33, 6); skin.blob([s * 3.12, .06, 7.2], [.05, .07, .08], 0xffffff, 5);
    for (let k = 0; k < 6; k++) skin.blob([s * (1.7 + .16 * k), 1.75 - .1 * k, 7.4 - k * 1.05], [.2, .12, .26], 0xa8c9cf, 4);
  }
  skin.grid(4, 6, (u, v) => { const a = v * TAU, w = .8 * (1 - u) + .04; return [Math.cos(a) * .12, 2.7 + .9 * u, -4.2 - 1.1 * u + Math.sin(a) * w]; }, () => 0x234668, true);
  return skin.geometry();
});
export function whale(compatibility) {
  const mesh = new T.Mesh(whaleShape(), compatibility ? swimmer("still") : swimmer("whale",
    `	float aft = clamp( ( 6. - position.z ) / 18., 0., 1.2 );
	transformed.y += 2.9 * aft * aft * aft * sin( beat * .95 - aft * 1.7 ) - .35 * sin( beat * .95 ) * ( 1. - aft );
	transformed.y += abs( position.x ) > 3.3 && position.z > -4. ? .3 * ( abs( position.x ) - 3.3 ) * sin( beat * .7 + 1. ) : 0.;`,
    `	float stern = clamp( ( 6. - position.z ) / 18., 0., 1.2 );
	objectNormal = normalize( objectNormal + vec3( 0., 0., objectNormal.y * .16 * ( 3. * stern * stern * sin( beat * .95 - stern * 1.7 ) - 1.7 * stern * stern * stern * cos( beat * .95 - stern * 1.7 ) ) ) );`));
  mesh.castShadow = true;
  return mesh;
}

// ---------------------------------------------------------------------------
// Turtle: a patterned shell, and flippers that row.
// ---------------------------------------------------------------------------
const turtleShape = () => once("turtle", () => {
  const skin = new Skin(), shell = [0x6d7d3d, 0x8d9a4b, 0x5a6b39], hide = 0x5f9b78, pale = 0xf0e6b6;
  skin.grid(8, 18, (u, v) => { const b = u * Math.PI / 2, a = v * TAU, r = Math.sin(b); return [1.32 * r * Math.sin(a), .78 * Math.cos(b), 1.62 * r * Math.cos(a) - .08 * r]; }, (u, v) => u > .93 ? 0xc9b661 : Math.round(v * 18) % 3 === 0 || Math.round(u * 8) % 3 === 0 ? 0xb4b45f : shell[(Math.floor(v * 6) + Math.floor(u * 3)) % 3]);
  skin.grid(4, 18, (u, v) => { const b = u * Math.PI / 2, a = v * TAU, r = Math.sin(b); return [1.3 * r * Math.sin(a), -.34 * Math.cos(b), 1.58 * r * Math.cos(a) - .08 * r]; }, () => pale, true);
  skin.blob([0, .1, 2.05], [.42, .4, .55], hide, 8);
  for (const s of [-1, 1]) {
    skin.blob([s * .33, .2, 2.32], [.1, .12, .1], 0x14203a, 6); skin.blob([s * .39, .25, 2.36], [.035, .04, .035], 0xffffff, 4);
    skin.grid(7, 8, (u, v) => { const a = v * TAU, w = .5 * Math.pow(Math.sin(Math.PI * clamp(.24 + u * .76, 0, .99)), .7); return [s * (.95 + 1.9 * u), -.02 - .1 * u + Math.cos(a) * .08, 1.05 + .35 * u - 1.35 * u * u + Math.sin(a) * w]; }, (u, v) => Math.cos(v * TAU) > 0 ? hide : 0xb8d3a4, s < 0);
    skin.grid(5, 8, (u, v) => { const a = v * TAU, w = .3 * Math.sin(Math.PI * clamp(.25 + u * .75, 0, .98)); return [s * (.7 + .85 * u), -.08 + Math.cos(a) * .06, -1.25 - .6 * u + Math.sin(a) * w]; }, () => hide, s < 0);
  }
  return skin.geometry();
});
export function turtle(compatibility) {
  const mesh = new T.Mesh(turtleShape(), compatibility ? swimmer("still") : swimmer("turtle",
    `	float oar = max( 0., abs( position.x ) - 1.05 );
	transformed.y += ( position.z > -.9 ? 1. : -.5 ) * oar * .85 * sin( beat * 2.1 - oar * .6 );
	transformed.z += position.z > -.9 ? oar * .4 * cos( beat * 2.1 ) : 0.;`, ""));
  mesh.castShadow = true;
  return mesh;
}

// ---------------------------------------------------------------------------
// Reef fish, for the static batch: absolute colours in the shape's own tint.
// ---------------------------------------------------------------------------
export const reefFish = kind => once("fish" + kind, () => {
  const [body, band, fin] = [[0xff8a3d, 0xfffbe9, 0xffa94d], [0xffd23f, 0x2b3a67, 0xffe680], [0x3fa7f0, 0xffe25a, 0x7cd0ff]][kind], skin = new Skin();
  const stripe = z => kind === 0 ? Math.abs(z - .42) < .12 || Math.abs(z + .12) < .13 || Math.abs(z + .62) < .08 : kind === 1 ? Math.abs(z - .5) < .08 || Math.abs(z + .2) < .1 : z < -.55;
  skin.loft([[1, 0, .02, .02, .02], [.82, 0, .19, .24, .22], [.42, 0, .31, .5, .46], [-.1, 0, .29, .54, .5], [-.55, 0, .15, .28, .26], [-.86, 0, .06, .13, .13]], 10, (u, v, p) => stripe(p[2]) ? band : body, 2);
  skin.grid(2, 4, (u, v) => [0, (v - .5) * (.2 + 1.0 * u), -.8 - .55 * u - .16 * Math.abs(v - .5) * 2 * u], () => fin).grid(2, 4, (u, v) => [0, (v - .5) * (.2 + 1.0 * u), -.8 - .55 * u - .16 * Math.abs(v - .5) * 2 * u], () => fin, true);
  for (const flip of [false, true]) skin.grid(4, 1, (u, v) => [0, .46 + v * .3 * Math.sin(Math.PI * Math.min(1, u + .15)) - .5 * (u - .4) * (u - .4) * (1 - v), .34 - .8 * u - v * .12], () => fin, flip);
  for (const s of [-1, 1]) { skin.blob([s * .2, .12, .62], [.075, .11, .1], 0xffffff, 4); skin.blob([s * .245, .12, .65], [.045, .07, .06], 0x131a30, 3); }
  const g = skin.geometry(); g.userData.tone = Float32Array.from(g.attributes.color.array); g.deleteAttribute("color");
  return g;
});
