// The running surface. Every theme has a material of its own (fresh asphalt,
// cut stone, cast panels) under one shared edge language, so the player can
// always read the available width before a corner.
import * as T from "./vendor/three.module.js";

const PANELS = new Set([2, 5, 8, 9, 10]), STONE = new Set([4, 6, 7]);
const TINT = ["#ffeab6", "#ffddeb", "#8deaff", "#c0efff", "#ffe1a3", "#ffcb63", "#bbefb6", "#ffcb86", "#86f6ff", "#ffb760", "#9ff4ed"];
const shift = (hex, light, warm = 0) => {
  const c = new T.Color(hex), k = 1 + light;
  return "#" + c.setRGB(Math.min(1, c.r * (k + warm)), Math.min(1, c.g * k), Math.min(1, c.b * (k - warm))).getHexString();
};
// (Spelled out: Safari on iOS 15 has no roundRect.)
function slab(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
// One 8 m length of road, drawn so that its top meets its bottom.
export function pavement(ctx, w, h, theme, base, rng) {
  const u = w / 512, tint = TINT[theme], fill = (color, x, y, sx, sy) => { ctx.fillStyle = color; ctx.fillRect(x, y, sx, sy); };
  fill(base, 0, 0, w, h);
  // Broad worn patches instead of specks: the grain is a layer of its own.
  for (let i = 0; i < 34; i++) {
    const x = rng() * w, y = rng() * h, r = (30 + rng() * 74) * u, tone = i % 2 ? "255,246,232" : "14,16,40";
    for (const oy of [-h, 0, h]) {
      const g = ctx.createRadialGradient(x, y + oy, 0, x, y + oy, r);
      g.addColorStop(0, "rgba(" + tone + "," + (i % 2 ? .04 : .042) + ")"); g.addColorStop(1, "rgba(" + tone + ",0)");
      fill(g, x - r, y + oy - r, r * 2, r * 2);
    }
  }
  if (STONE.has(theme)) {
    // Courses of cut slabs. No two neighbours share a width or a colour, and
    // the courses are long and uneven: at racing speed an even row of joints
    // would strobe, or seem to roll backwards.
    const gap = 1.5 * u, courses = [.215, .29, .185, .31];
    let y = 0;
    for (const part of courses) {
      const dy = part * h;
      let x = -rng() * 60 * u;
      while (x < w) {
        const sx = (42 + rng() * 34) * u, tone = (rng() - .5) * .2, r = 6 * u;
        slab(ctx, x + gap, y + gap, sx - gap * 2, dy - gap * 2, r);
        ctx.fillStyle = shift(base, tone, (rng() - .5) * .05); ctx.fill();
        ctx.save(); ctx.clip();
        fill("rgba(255,250,232,.16)", x, y + gap, sx, 1.8 * u); fill("rgba(255,250,232,.08)", x + gap, y, 1.6 * u, dy);
        fill("rgba(22,16,40,.17)", x, y + dy - gap - 2 * u, sx, 2 * u); fill("rgba(22,16,40,.1)", x + sx - gap - 1.8 * u, y, 1.8 * u, dy);
        ctx.restore();
        ctx.lineWidth = gap; ctx.strokeStyle = "rgba(30,24,44,.24)"; slab(ctx, x + gap * .5, y + gap * .5, sx - gap, dy - gap, r); ctx.stroke();
        x += sx;
      }
      y += dy;
    }
  } else if (PANELS.has(theme)) {
    for (const y of [0, h / 2]) for (const [x0, x1] of [[.08, .5], [.5, .92]]) {
      const x = x0 * w, sx = (x1 - x0) * w;
      slab(ctx, x + 2 * u, y + 2 * u, sx - 4 * u, h / 2 - 4 * u, 7 * u);
      ctx.fillStyle = "rgba(255,250,240," + (.018 + rng() * .05) + ")"; ctx.fill();
      ctx.lineWidth = 1.6 * u; ctx.strokeStyle = "rgba(14,16,38,.24)"; ctx.stroke();
      fill("rgba(255,248,230,.12)", x + 8 * u, y + 4 * u, sx - 16 * u, 1.3 * u);
      for (const bx of [x + 11 * u, x + sx - 11 * u]) for (const by of [y + 12 * u, y + h / 2 - 12 * u]) {
        ctx.fillStyle = "rgba(12,14,34,.34)"; ctx.beginPath(); ctx.arc(bx, by, 2.5 * u, 0, 7); ctx.fill();
        ctx.fillStyle = "rgba(255,246,226,.3)"; ctx.beginPath(); ctx.arc(bx - .7 * u, by - .8 * u, 1 * u, 0, 7); ctx.fill();
      }
    }
  }
  // Rubber laid down either side of the crown.
  for (const x of [.32, .68]) {
    const g = ctx.createLinearGradient((x - .1) * w, 0, (x + .1) * w, 0);
    g.addColorStop(0, "rgba(16,12,34,0)"); g.addColorStop(.5, "rgba(16,12,34,.1)"); g.addColorStop(1, "rgba(16,12,34,0)");
    fill(g, (x - .1) * w, 0, .2 * w, h);
  }
  const width = w * .13;
  for (const side of [-1, 1]) {
    ctx.save();
    if (side === 1) { ctx.translate(w, 0); ctx.scale(-1, 1); }
    const shadow = ctx.createLinearGradient(0, 0, width, 0);
    shadow.addColorStop(0, "rgba(14,18,40,.34)"); shadow.addColorStop(.42, "rgba(14,18,40,.13)"); shadow.addColorStop(1, "rgba(14,18,40,0)");
    fill(shadow, 0, 0, width, h);
    fill("rgba(245,249,255,.5)", w * .016, 0, 1.7 * u, h);
    fill("rgba(19,24,46,.3)", w * .055, 0, 2 * u, h);
    if (PANELS.has(theme)) {
      const s = h / 256;
      fill("rgba(5,10,35,.26)", w * .067, 0, w * .032, h);
      for (const y of [12, 32, 52]) { ctx.save(); ctx.transform(1, .5, 0, 1, w * .068, y * s); fill(tint, 0, 0, w * .029, 9 * s); ctx.restore(); }
      fill(tint, w * .071, 110 * s, 2 * u, 94 * s);
    } else {
      fill(tint, w * .024, 0, 3 * u, h * .28);
      fill("rgba(240,239,222,.7)", w * .071, h * .125, 3 * u, h * .04);
    }
    ctx.restore();
  }
}
// Fine mineral grain for the metres right in front of the kart. It averages
// to mid grey, so further away the mip levels leave the road untouched.
export function roadGrain(ctx, w, h, rng) {
  const image = ctx.createImageData(w, h), data = image.data, cell = 4, n = w / cell, coarse = Float32Array.from({ length: n * n }, () => rng());
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const fx = x / cell, fy = y / cell, x0 = Math.floor(fx), y0 = Math.floor(fy), a = fx - x0, b = fy - y0, at = (i, j) => coarse[(j % n) * n + i % n];
    const soft = (at(x0, y0) * (1 - a) + at(x0 + 1, y0) * a) * (1 - b) + (at(x0, y0 + 1) * (1 - a) + at(x0 + 1, y0 + 1) * a) * b;
    const v = rng(), fleck = v > .985 ? .34 : v < .02 ? -.3 : 0, tone = 127.5 + 255 * ((soft - .5) * .5 + (rng() - .5) * .42 + fleck);
    const o = (y * w + x) * 4; data[o] = data[o + 1] = data[o + 2] = Math.max(0, Math.min(255, tone)); data[o + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
}
const TAU = Math.PI * 2, clamp = x => Math.max(0, Math.min(1, x));
// Sun-bleached and shaded lengths, and rubber on the inside of every bend.
// Whole waves per lap, so the line at lap zero does not show.
export function roadTone(track) {
  const L = track.length, seed = track.index * 1.7;
  return (d, x, out) => {
    const a = TAU * d / L, bend = clamp((Math.abs(track.curvature(d)) - .006) / .03), inside = clamp(.5 + .5 * x * Math.sign(track.curvature(d)));
    const wave = .5 * Math.sin(a * 11 + seed) + .32 * Math.sin(a * 27 + seed * 2.3 + x) + .18 * Math.sin(a * 61 - x * 1.4 + seed);
    const k = 1.02 + .055 * wave + .035 * (1 - x * x) - .13 * bend * inside, warm = .018 * Math.sin(a * 7 + seed);
    out.push(k * (1 + warm), k, k * (1 - warm));
  };
}
