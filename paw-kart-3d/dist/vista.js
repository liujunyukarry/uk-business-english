// Everything beyond the trackside plots: painted cloudscapes, mountain
// ranges, and the shared shapes for hills and foliage. All of it is built
// once per course; the sky is one texture and the ranges are one draw.
import * as T from "./vendor/three.module.js";

const TAU = 2 * Math.PI;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mixed = (a, b, k) => new T.Color(a).lerp(new T.Color(b), k);
const css = (colour, alpha = 1) => {
  const hex = new T.Color(colour).getHexString();
  return alpha >= 1 ? "#" + hex : "#" + hex + Math.round(clamp(alpha) * 255).toString(16).padStart(2, "0");
};
// Repeatable noise. `period` wraps the first axis, so a full turn of the
// horizon meets itself without a seam.
export function noiseField(random) {
  const grid = Float32Array.from({ length: 4096 }, () => random());
  const at = (x, y) => grid[(((x * 73) ^ (y * 151)) + x * 19 + 40960) & 4095];
  return (x, y, period = 4096) => {
    const xi = Math.floor(x), yi = Math.floor(y), u = x - xi, v = y - yi;
    const a = ((xi % period) + period) % period, b = (a + 1) % period, yy = ((yi % 512) + 512) % 512;
    const s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v);
    const top = at(a, yy) + (at(b, yy) - at(a, yy)) * s, low = at(a, yy + 1) + (at(b, yy + 1) - at(a, yy + 1)) * s;
    return (top + (low - top) * t) * 2 - 1;
  };
}

// ---------------------------------------------------------------------------
// Clouds. Each one is painted on its own small canvas from a few dozen shaded
// puffs, lit from the side the sun is really on, then laid into the sky.
// ---------------------------------------------------------------------------
function cumulus(w, h, sun, tones, random) {
  const c = document.createElement("canvas"), pad = h * .3;
  c.width = Math.ceil(w + pad * 2); c.height = Math.ceil(h * 1.3);
  const ctx = c.getContext("2d"), cx = c.width / 2, base = h * 1.13, puffs = [];
  const puff = (x, y, r) => puffs.push([cx + x, Math.min(y, base - r * .42), r]);
  // Two to four towers: a big core each, lobes round its shoulders, and
  // small curls only where the outline meets the sky.
  const n = 2 + Math.floor(random() * 3), tallest = Math.floor(random() * n);
  for (let i = 0; i < n; i++) {
    const k = i === tallest ? 1 : .46 + random() * .4, at = ((i + .5) / n * 1.3 - .65 + (random() - .5) * .2) * w * .5;
    const R = h * k * (.36 + random() * .08), y = base - h * k + R;
    puff(at, y, R);
    puff(at + R * (random() - .5) * .8, y + R * .9, R * 1.12);
    for (let j = 0; j < 7; j++) {
      const a = Math.PI * (-1.12 + 1.24 * (j + random() * .8) / 7), r = R * (.36 + random() * .3);
      puff(at + Math.cos(a) * R * .92, y + Math.sin(a) * R * .74, r);
      if (w > 200 || j % 2) puff(at + Math.cos(a + .2) * R * 1.26, y + Math.sin(a + .2) * R * 1.02, r * (.3 + random() * .3));
    }
  }
  // The shared foot, thinning out to both ends.
  // (Close enough together that no puff ever hangs on its own.)
  const row = Math.max(9, Math.round(w / h * 5));
  for (let i = 0; i < row; i++) {
    const t = ((i + .3 + random() * .4) / row) * 2 - 1, fade = 1 - t * t;
    puff(t * w * .43, base, h * (.12 + .17 * fade * (.65 + random() * .5)));
  }
  const lx = clamp(sun.side, -1, 1), ly = -.62 - .3 * sun.high;
  const coat = (colour, clear, shift, scale, core) => {
    for (const [x, y, r] of puffs) {
      const X = x + lx * shift * r, Y = y + ly * shift * r, q = r * scale, g = ctx.createRadialGradient(X, Y, q * core, X, Y, q);
      g.addColorStop(0, colour); g.addColorStop(1, clear);
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X, Y, q, 0, TAU); ctx.fill();
    }
  };
  coat(tones.shade, tones.clear, 0, 1, .9);
  ctx.globalCompositeOperation = "source-atop";
  coat(tones.body, tones.bodyClear, .24, .9, .42);
  coat(tones.light, tones.none, .44, .66, .1);
  // The whole cloud is a solid too: a shaded foot and a lit shoulder.
  let g = ctx.createLinearGradient(0, base - h * .55, 0, base);
  g.addColorStop(0, tones.footClear); g.addColorStop(1, tones.foot);
  ctx.fillStyle = g; ctx.fillRect(0, 0, c.width, c.height);
  g = ctx.createRadialGradient(cx + lx * w * .42, base - h * .92, h * .05, cx + lx * w * .3, base - h * .7, w * .55);
  g.addColorStop(0, tones.glow); g.addColorStop(1, tones.none);
  ctx.fillStyle = g; ctx.fillRect(0, 0, c.width, c.height);
  // A torn, faded underside instead of a ruled line.
  ctx.globalCompositeOperation = "destination-out";
  g = ctx.createLinearGradient(0, base - h * .26, 0, base + h * .02);
  g.addColorStop(0, "#0000"); g.addColorStop(.6, "#00000078"); g.addColorStop(1, "#000");
  ctx.fillStyle = g; ctx.fillRect(0, base - h * .26, c.width, c.height);
  for (let i = 0; i < 12; i++) {
    const x = random() * c.width, rx = w * (.05 + random() * .1), ry = h * (.04 + random() * .06), y = base - h * (.02 + random() * .16);
    g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, "#000000c0"); g.addColorStop(1, "#0000");
    ctx.save(); ctx.translate(x, y); ctx.scale(rx, ry); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill(); ctx.restore();
  }
  return { canvas: c, ox: cx, oy: base };
}
const coats = (L, S, F, glow, strength) => {
  const B = L.clone().lerp(S, .42);
  return { light: css(L), none: css(L, 0), body: css(B), bodyClear: css(B, 0), shade: css(S), clear: css(S, 0), foot: css(F, .5), footClear: css(F, 0), glow: css(glow, strength) };
};
// A flat strip of the same clouds, for the paddock's painted backdrop.
export function cloudStrip(ctx, w, h, light, shade, air, random) {
  ctx.clearRect(0, 0, w, h);
  const L = new T.Color(light), S = new T.Color(shade), A = new T.Color(air);
  for (const [n, low, spread, size, tall, haze] of [[15, .93, .14, 90, .26, .5], [11, .66, .2, 170, .31, .2], [7, .38, .16, 250, .34, 0]]) for (let i = 0; i < n; i++) {
    const cw = size * (.8 + random() * .6), ch = cw * (tall + random() * .1), lit = L.clone().lerp(A, haze), dim = S.clone().lerp(A, haze * .9);
    const c = cumulus(cw, ch, { side: -.7, high: .6 }, coats(lit, dim, dim.clone().lerp(A, .4), lit, .3), random);
    ctx.drawImage(c.canvas, (i + random()) / n * w - c.ox, h * (low - random() * spread) - c.oy);
  }
}
// Combed ice cloud, high up: a sheaf of long tapering strokes.
function cirrus(ctx, x, y, w, colour, alpha, random) {
  const slope = (random() - .5) * .22;
  for (let i = 0; i < 26; i++) {
    const L = w * (.25 + random() * .5), X = x + (random() - .5) * w, Y = y + (random() - .5) * w * .16 + (X - x) * slope;
    ctx.save(); ctx.translate(X, Y); ctx.rotate(slope + (random() - .5) * .12); ctx.scale(L, w * (.006 + random() * .013));
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, css(colour, alpha * (.35 + random() * .65))); g.addColorStop(1, css(colour, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, TAU); ctx.fill(); ctx.restore();
  }
}
// [large, middle, far bank, streaks, opacity]
const COVER = {
  noon: [9, 11, 22, 5, 1], sunset: [9, 11, 20, 8, 1], night: [6, 7, 12, 5, .74], snow: [6, 8, 16, 7, 1],
  desert: [3, 6, 10, 9, .96], harbour: [8, 12, 22, 7, 1], grove: [6, 10, 20, 6, .9], citadel: [7, 11, 20, 9, 1], mine: [2, 5, 9, 10, .8],
};
export function cloudscape(ctx, W, skyY, atmosphere, random) {
  const [light, shade] = atmosphere.cloud, { sun, sky } = atmosphere;
  if (!light) return;
  const [large, middle, far, streaks, opacity] = COVER[atmosphere.name] || COVER.noon;
  const night = atmosphere.name === "night", horizon = sky[1][1], warmth = new T.Color(sun.colour);
  // Where the sun hangs in the wrapped picture (the dome's own u axis).
  const turn = Math.atan2(sun.dir[2], -sun.dir[0]) / TAU, sunX = ((turn % 1) + 1) % 1 * W;
  const high = clamp(sun.dir[1] / Math.hypot(...sun.dir)), sunY = skyY(Math.asin(high) * 180 / Math.PI);
  const wrap = (draw, x, half) => { for (const o of [0, W, -W]) if (x + o + half > 0 && x + o - half < W) draw(x + o); };
  const angle = x => { const d = ((x - sunX) / W + 1.5) % 1 - .5; return d; };
  if (!night) {
    // Air lit up round the sun, wide and low along the horizon beneath it.
    for (const [y, rx, ry, a] of [[sunY, W * .13, 330, .5], [skyY(3), W * .2, 190, .42]]) wrap(x => {
      ctx.save(); ctx.translate(x, y); ctx.scale(rx, ry);
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
      g.addColorStop(0, css(warmth, a * .8)); g.addColorStop(.4, css(warmth, a * .3)); g.addColorStop(1, css(warmth, 0));
      ctx.fillStyle = g; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
    }, sunX, rx);
  }
  for (let i = 0; i < streaks; i++) {
    const x = (i + random()) / streaks * W, y = skyY(24 + random() * 24), w = 240 + random() * 420, seed = random;
    if (x - w > 0 && x + w < W) cirrus(ctx, x, y, w, mixed(light, shade, .2), (night ? .1 : .2) * opacity, seed);
  }
  const tone = (haze, near) => {
    const L = mixed(light, warmth, night ? 0 : .06 + .24 * near).lerp(new T.Color(horizon), haze);
    const S = mixed(shade, horizon, haze * .92);
    return coats(L, S, S.clone().lerp(new T.Color(sky[2][1]), .42), L.clone().lerp(warmth, .3), night ? .16 : .16 + .5 * near);
  };
  const place = (n, low, spread, size, grow, tall, haze, a) => {
    for (let i = 0; i < n; i++) {
      const x = (i + .12 + random() * .76) / n * W, w = size + random() * grow, h = w * (tall + random() * .12), y = skyY(low + random() * spread);
      const d = angle(x), near = clamp(1 - Math.abs(d) * 4.4);
      // The sun is drawn in front of the sky, so nothing may stand before it.
      if (atmosphere.disc && Math.abs(d) * W < w * .5 + 60 && y - h < sunY + 60 && y > sunY - 60) continue;
      const c = cumulus(w, h, { side: -Math.sin(d * TAU), high }, tone(haze, near), random);
      ctx.globalAlpha = opacity * a;
      wrap(X => ctx.drawImage(c.canvas, X - c.ox, y - c.oy), x, c.canvas.width);
    }
    ctx.globalAlpha = 1;
  };
  place(far, 2, 6, 90, 130, .24, .52, .9);
  place(middle, 9, 9, 150, 170, .3, .24, .95);
  place(large, 18, 13, 270, 230, .32, .06, 1);
}

// ---------------------------------------------------------------------------
// Mountains. Three ranges, each a strip of folded ground with its spurs
// pushed in and out, lit by the course's own sun and sunk into its haze.
// ---------------------------------------------------------------------------
const TERRAIN = [
  { h: 100, f: 9, sharp: .5, fold: 34, wood: [0x2f9a55, .55], tops: [0xbfe58a, .6], far: { sharp: 1, rise: 1.06, slope: 1.6, jag: .25, snow: [.56, 0xffffff] }, tones: [0x4fae5c, 0x68bd78, 0x5f9fb0] },  // meadow: woods, pasture, then the alps
  { h: 82, f: 9, sharp: .0, fold: 24, cream: 0xfff6ea, clear: .62, tones: [0xb87fd2, 0xcf8ecb, 0xe7a2bd] },                                 // candy: whipped peaks
  { h: 58, f: 10, sharp: .5, fold: 20 },
  { h: 160, f: 10, sharp: 1, fold: 46, crag: 1, snow: [.2, 0xfafdff], clear: .58, slope: 1.55, jag: .24, cool: .24 },
  { h: 92, f: 11, mesa: 1, fold: 16, crag: 1, strata: [0xf6c07c, 0xa84d2c], clear: .72, warm: [0xffa070, .5] },
  { h: 52, f: 10, sharp: .2, fold: 24 },
  { h: 132, f: 21, karst: 1, fold: 16, wood: [0x3f8a62, .5] },
  { h: 94, f: 11, sharp: .7, fold: 34, slope: 2 },
  null,
  { h: 134, f: 12, mesa: 1, fold: 22, crag: 1, strata: [0xf6b880, 0x6d3140] },
  { h: 116, f: 10, sharp: .5, fold: 34 },
];
export function mountainRanges(track, atmosphere, random) {
  const { theme } = track.config, form = TERRAIN[theme], { ranges, sun, sky } = atmosphere, noise = noiseField(random);
  const mid = track.points.reduce((s, p) => s.add(p), new T.Vector3()).divideScalar(track.points.length);
  // The widest courses push the whole ring out, so its foot never crowds a road.
  const ring = Math.max(322, 142 + track.points.reduce((far, p) => Math.max(far, Math.hypot(p.x - mid.x, p.z - mid.z)), 0));
  const horizon = new T.Color(sky[1][1]), air = new T.Color(sky[2][1]), light = new T.Vector3(...sun.dir).normalize();
  const night = theme === 2, sunlight = new T.Color(sun.colour).multiplyScalar(night ? .3 : .84);
  // Shade takes the colour of the open sky, never plain grey.
  const shade = new T.Color(sky[3][1]).lerp(new T.Color(0xffffff), night ? .2 : form.cool || .52);
  // On snow that blue is bright: the shaded side glows rather than greys.
  if (form.cool) shade.multiplyScalar(1.12 / Math.max(shade.r, shade.g, shade.b));
  // Red rock throws its own warmth back into its shade.
  if (form.warm) shade.lerp(new T.Color(form.warm[0]), form.warm[1]);
  // A weak light from the side keeps the planes of a cliff apart in its own shade.
  const fill = new T.Vector3(-light.z - light.x * .5, .35, light.x - light.z * .5).normalize();
  const xyz = [], rgb = [], index = [], COUNT = 264;
  const ROWS = form.mesa ? [0, .3, .5, .56, .7, .84, .9, 1] : [0, .2, .4, .56, .7, .82, .92, 1], n = ROWS.length;
  const grid = new Array(n * (COUNT + 1)), a = new T.Vector3(), b = new T.Vector3(), N = new T.Vector3(), col = new T.Color(), tint = new T.Color(), sum = new T.Color();
  for (let layer = 0; layer < 3; layer++) {
    const R = ring + layer * 62, depth = 78, p = random() * 40, base = new T.Color((form.tones || ranges)[layer]), fog = .05 + .2 * layer;
    const { sharp, rise: lift = 1, snow, slope = 3, jag = .13 } = layer === 2 && form.far ? form.far : form;
    for (let i = 0; i <= COUNT; i++) {
      const u = (i % COUNT) / COUNT, at = TAU * u, wave = (f, seed) => noise(u * f, seed + p, f), ridge = (f, seed) => 1 - Math.abs(wave(f, seed));
      let c;
      if (form.mesa) {
        const w = wave(form.f, 3) * .72 + wave(form.f * 3, 9) * .28;
        c = .24 + .46 * smooth(-.1, .02, w) + .26 * smooth(.2, .28, w) + .025 * wave(50, 5);
      } else if (form.karst) {
        const w = .5 + .5 * wave(form.f, 3), v = .5 + .5 * wave(form.f * 2, 11);
        c = .15 + smooth(.36, .7, w) * (.34 + .56 * v) + .04 * wave(66, 4);
      } else {
        const broad = .5 + .5 * wave(form.f, 2);
        c = .2 + .42 * broad + sharp * (.46 * ridge(form.f * 2, 7) ** slope * (.5 + .6 * broad) + jag * ridge(form.f * 5, 13) ** 2)
          + (1 - sharp) * .24 * wave(form.f * 2, 21) + .018 * wave(96, 31);
      }
      const h = Math.max(.12, c) * form.h * lift * (.72 + layer * .37);
      for (let k = 0; k < n; k++) {
        // Spurs run down from the crest and open towards the foot.
        const v = ROWS[k], bend = Math.sin(v * Math.PI) * .8 + .2, f = form.f * 3;
        const spur = (noise(u * f + v * .4, 40 + layer * 9 + v * 1.1, f) * .6 + noise(u * f * 3 + v * .6, 70 + layer * 9 + v * 2.2, f * 3) * .4) * form.fold * bend;
        const wall = form.mesa ? [0, .5, .62, .84, .88, .93, .985, 1][k] : form.karst ? Math.pow(v, .42) : Math.pow(v, .9);
        const rise = form.mesa ? v : form.karst ? Math.sin(v * Math.PI / 2) : Math.pow(v, 1.15);
        const r = R - depth * (1 - wall) + spur, y = k ? h * rise + (k < n - 1 ? noise(u * 80, v * 9 + 90 + layer, 80) * h * .04 : 0) : -46;
        grid[i * n + k] = { x: mid.x + r * Math.cos(at), y, z: mid.z + r * Math.sin(at), high: y / form.h / lift, u, n: new T.Vector3() };
      }
    }
    const paint = (v, up, high, u, normal) => {
      const grain = noise(u * 110, high * 15 + layer * 30, 110);
      col.copy(base);
      if (form.wood) col.lerp(tint.set(form.wood[0]), form.wood[1] * (1 - smooth(.3, .62, high + grain * .16)));
      if (form.tops) col.lerp(tint.set(form.tops[0]), form.tops[1] * smooth(.42, .8, high + grain * .2) * smooth(.25, .75, up));
      if (form.strata) {
        const band = .5 + .5 * Math.sin(high * 44 + noise(u * 12, 5, 12) * 1.4);
        if (up > .7) col.lerp(tint.set(form.strata[0]), .5); else if (band > .6) col.lerp(tint.set(form.strata[0]), .34); else if (band < .3) col.lerp(tint.set(form.strata[1]), .34);
      }
      if (snow) col.lerp(tint.set(snow[1]), smooth(snow[0], snow[0] + .14, high + grain * .12 + (up - .42) * .55));
      if (form.cream) col.lerp(tint.set(form.cream), .9 * smooth(.47, .52, high + .07 * Math.sin(u * TAU * 47) + grain * .06));
      const lit = clamp(normal.dot(light) * 1.12);
      sum.copy(shade).multiplyScalar(.64 + .28 * up + (form.crag ? .3 * (clamp(normal.dot(fill)) - .4) : 0)).add(tint.copy(sunlight).multiplyScalar(lit));
      col.multiply(sum).multiplyScalar(1 + grain * .05);
      // Mist pools at the foot and thickens from range to range.
      col.lerp(tint.copy(horizon).lerp(air, .35 + .5 * smooth(.1, .9, high)), clamp(fog + (.28 + .1 * layer) * (1 - smooth(-.02, .36, high))) * (form.clear ?? 1));
      xyz.push(v.x, v.y, v.z); rgb.push(col.r, col.g, col.b);
    };
    const facet = (A, B, C) => N.crossVectors(a.subVectors(B, A), b.subVectors(C, A));
    if (form.crag) {
      // Cut stone: every plane is flat, and one ledge keeps one colour.
      for (let i = 0; i < COUNT; i++) for (let k = 0; k < n - 1; k++) {
        const q = [grid[i * n + k], grid[i * n + k + 1], grid[(i + 1) * n + k], grid[(i + 1) * n + k + 1]], high = (q[0].high + q[1].high + q[2].high + q[3].high) / 4;
        for (const tri of (i + k) % 2 ? [[0, 1, 2], [2, 1, 3]] : [[0, 1, 3], [0, 3, 2]]) {
          const [A, B, C] = tri.map(j => q[j]); facet(A, B, C).normalize();
          if (form.mesa) { const M = N.clone(); facet(q[0], q[1], q[3]).normalize().add(M).normalize(); }
          for (const v of [A, B, C]) { index.push(xyz.length / 3); paint(v, Math.abs(N.y), high, q[0].u, N); }
        }
      }
    } else {
      for (let i = 0; i < COUNT; i++) for (let k = 0; k < n - 1; k++) {
        const A = grid[i * n + k], B = grid[i * n + k + 1], C = grid[(i + 1) * n + k], D = grid[(i + 1) * n + k + 1];
        facet(A, B, C); for (const v of [A, B, C]) v.n.add(N); facet(C, B, D); for (const v of [C, B, D]) v.n.add(N);
      }
      const at = xyz.length / 3;
      for (let k = 0; k < n; k++) { const s = grid[k].n.clone().add(grid[COUNT * n + k].n); grid[k].n.copy(s); grid[COUNT * n + k].n.copy(s); }
      for (const v of grid) { v.n.normalize(); paint(v, Math.abs(v.n.y), v.high, v.u, v.n); }
      for (let i = 0; i < COUNT; i++) for (let k = 0; k < n - 1; k++) { const q = at + i * n + k; index.push(q, q + 1, q + n, q + n, q + 1, q + n + 1); }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(xyz, 3)); geo.setAttribute("color", new T.Float32BufferAttribute(rgb, 3)); geo.setIndex(index);
  const mesh = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, fog: false, side: T.DoubleSide }));
  mesh.name = "Distant ridges";
  return mesh;
}

// One baked veil of stardust or refracted light. The noise tiles at every
// octave so a full turn has no seam. No animated noise or extra race pass.
export function skyVeil(ctx, width, top, bottom, variant, reef = false) {
  // Power-of-two periods keep the per-pixel wrapping in this loop cheap.
  const field = new Float32Array(128 * 128);
  let state = 1327 + variant;
  for (let i = 0; i < field.length; i++) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    field[i] = state / 2147483648 - 1;
  }
  function noise(x, y, period) {
    const a = Math.floor(x), b = Math.floor(y);
    const u = smooth(0, 1, x - a), v = smooth(0, 1, y - b);
    const left = a & (period - 1), right = (a + 1) & (period - 1);
    const i = (b & 127) << 7, j = ((b + 1) & 127) << 7;
    return (field[i + left] * (1-u) + field[i + right] * u) * (1-v)
      + (field[j + left] * (1-u) + field[j + right] * u) * v;
  }
  const sheet = document.createElement("canvas");
  const W = sheet.width = Math.min(1024, ctx.canvas.width >> 1), H = sheet.height = Math.round(W / 7);
  const ink = sheet.getContext("2d"), image = ink.createImageData(W, H), data = image.data;
  for (let i = 0; i < W; i++) {
    const turn = i / W, x = turn * 16, phase = turn * TAU + variant;
    const band = .58 + .17 * Math.sin(phase * 3) + .08 * Math.sin(phase * 7);
    for (let j = 0; j < H; j++) {
      const t = j / H, y = t * (reef ? 5 : 2.4);
      const warp = noise(x, y, 16), r = x * 2 + warp * .56, s = y * 2 + .53 * noise(x, y + 12, 16);
      const curl = noise(r, s, 32) + .43 * noise(2*r, 2*s, 64) + .18 * noise(4*r, 4*s, 128);
      const k = (j*W+i) * 4;
      const fade = smooth(0, .18, t) * (1-smooth(.79, 1, t));
      if (reef) {
        // Two scales of broken, gently focused wave fronts.
        const focus = Math.abs(curl + .6 * warp);
        data[k] = 147; data[k+1] = 248; data[k+2] = 244;
        data[k+3] = fade * (variant === 4 ? 34 : 62) * (1-smooth(.015,.3,focus) + .22 * (1+warp));
      } else {
        const fine = noise(r * 8, s * 8, 128) + .45 * noise(r * 16, s * 16, 128);
        const dist = (t-band) * 5 + warp * .7 + curl * .31 + fine * .08;
        const dust = 1-smooth(.02, 1.28, Math.abs(dist));
        const gas = smooth(-.83, 1, curl + .26 * warp + .48 * fine);
        const light = dust * (.4 + gas) * (1-.81 * (1-smooth(.02,.32,Math.abs(dist-.18))));
        const warm = smooth(-.95,.92, .67 * Math.sin(phase*5) + warp*.74 + dist*.44);
        data[k] = 68 + 167 * warm + gas * 20;
        data[k+1] = 140 - 71 * warm + gas * 55;
        data[k+2] = 255 - warm * 38;
        data[k+3] = fade * (10 + 116 * light) * (.4 + .6 * gas);
      }
    }
  }
  ink.putImageData(image, 0, 0);
  ctx.drawImage(sheet, 0, top, width, bottom-top);
  if (reef) return;
  // Small clusters follow the dust rather than filling the whole sky.
  ctx.save();
  const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < 1600; i++) {
    const u = random(), phase = u * TAU + variant;
    const y = .58 + .17 * Math.sin(phase*3) + .08 * Math.sin(phase*7) + (random()+random()-1)*.23;
    const radius = .45 + random()**5 * 1.75;
    ctx.fillStyle = i%3 ? "#ceebff" : "#ffe6d1";
    ctx.globalAlpha = .28 + random() * .66;
    ctx.fillRect(u*width, top+y*(bottom-top), radius, radius);
  }
  ctx.restore();
}

// Looking down from a banked turn in orbit, the sky continues below the
// track. The haze is thin at the limb, with wider cloud banks nearer us.
export function orbitalHorizon(ctx, width, skyY, variant, random) {
  const rim = ["#8de6ff", "#deedff", "#ffc2b9", "#7ff5ff", "#ffb683"][variant];
  const sea = ["#315daf", "#36538c", "#6b428f", "#106999", "#823158"][variant];
  const top = skyY(2.5), bottom = skyY(-28);
  const air = ctx.createLinearGradient(0, top, 0, bottom);
  for (const [at, color] of [[0, rim+"00"], [.1, rim+"74"], [.12, rim+"c9"], [.14, rim+"a6"],
    [.28, sea], [.62, "#1e2554"], [1, "#10132e"]]) air.addColorStop(at, color);
  ctx.fillStyle = air;
  ctx.fillRect(0, top, width, bottom-top);
  const canvas = document.createElement("canvas");
  const w = canvas.width = 1024, h = canvas.height = 96;
  const c = canvas.getContext("2d"), pixels = c.createImageData(w,h), a = pixels.data;
  const field = noiseField(random);
  for (let i=0; i<w; i++) {
    const x = i*16/w, front = Math.sin(x*TAU/8+variant) * .37;
    for (let j=0; j<h; j++) {
      const t = j/h, k = (j*w+i)*4;
      const z = Math.log(1+12*t)*2.4 + front;
      const curl = field(x,z,16), y = z + .58*curl;
      const layer = field(x*2,y*2,32) + .51*field(x*4,y*4,64) + .3*field(x*8,y*8,128);
      a[k] = 208; a[k+1] = 221; a[k+2] = 255;
      a[k+3] = 116 * smooth(.08,.19,t) * (1-smooth(.25,.92,t)) * smooth(-.3,1.24,layer+curl*.42);
    }
  }
  c.putImageData(pixels,0,0);
  ctx.drawImage(canvas,0,top,width,bottom-top);
}
