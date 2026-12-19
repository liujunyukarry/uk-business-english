// A car's origin alone misses the driver's head and the tyres below it.
// Keep two reusable projections, in fractions of the viewport, so a change
// of FOV, aspect ratio or camera roll does not need a new set of thresholds.
import { Vector3 } from "./vendor/three.module.js";

export class KartView {
  point = new Vector3();
  read(camera, kart) {
    const scale = kart.scale.y, v = this.point.copy(kart.position);
    this.distance = v.distanceTo(camera.position);
    v.y += .96 * scale;
    v.applyMatrix4(camera.matrixWorldInverse);
    this.depth = -v.z;
    if (this.depth <= .01) return this;
    const lens = camera.projectionMatrix.elements, size = scale / this.depth;
    v.applyMatrix4(camera.projectionMatrix);
    this.x = (1 + v.x) * .5;
    this.y = (1 - v.y) * .5;
    // Include the rear wing and the shoulders of a driver leaning in a turn.
    this.halfW = .77 * size * lens[0];
    this.halfH = .70 * size * lens[5];
    return this;
  }
}

function ramp(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// gap is measured along the circuit, positive behind, including at lap seams.
// Only foreground traffic gets the lower-screen treatment. A driver racing
// shoulder to shoulder, even on the inside of a sharp bend, stays readable.
export function rivalOpacity(player, other, gap, racing) {
  const lens = ramp(2.2, 4.8, other.distance);
  if (other.depth <= .01 || player.depth <= .01) return lens;
  const nearer = player.depth - other.depth;
  if (nearer < .35) return lens;
  const dx = Math.abs(player.x - other.x) / (player.halfW + other.halfW),
    dy = Math.abs(player.y - other.y) / (player.halfH + other.halfH),
    overlap = (1 - ramp(.12, .91, Math.hypot(dx, dy))) * ramp(.35, 2.6, nearer);
  if (!racing) return Math.min(lens, 1 - .55 * overlap);
  const behind = ramp(1.25, 4.35, gap) * ramp(.8, 3.65, nearer),
    bottom = ramp(.65, .865, other.y + other.halfH),
    large = ramp(.061, .112, other.halfH),
    cover = Math.max(.93 * overlap, bottom * (.38 + .62 * large));
  return Math.min(lens, 1 - behind * cover);
}

export function easeOpacity(current, target, dt) {
  if (dt <= 0) return current;
  const rate = target < current ? 18 : 13;
  const next = target + (current - target) * Math.exp(-rate * dt);
  return Math.abs(next - target) < .003 ? target : next;
}

// The compatibility renderer cannot dissolve a mesh. Use separate thresholds
// so a driver holding a steady distance cannot blink on alternating frames.
export function masked(wasMasked, opacity) {
  return opacity < (wasMasked ? .56 : .4);
}

export const RADAR_RANGE = 25;

// Keep the side per racer, not per distance slot. Two drivers can change order
// while one is directly in our slipstream. Reuse the three slots every frame.
export class RearRadar {
  rows = [];
  states = new WeakMap();

  update(race, step) {
    const p = race.player, rows = this.rows;
    rows.length = 0;
    if (p.finish !== null || race.phase !== "racing") return rows;
    for (const o of race.racers) {
      if (o === p || o.finish !== null || o.rescue > 0) continue;
      const g = race.gap(p.distance, o.distance);
      if (g <= 1 || g >= RADAR_RANGE) continue;
      let signal = this.states.get(o);
      if (!signal) {
        signal = { o, left: o.lane < p.lane, closing: false };
        this.states.set(o, signal);
      }
      const delta = o.lane - p.lane;
      const centred = Math.abs(delta) < (signal.side === "tail" ? .78 : .55);
      if (!centred) signal.left = delta < 0;
      signal.side = centred ? "tail" : signal.left ? "left" : "right";
      signal.g = g;
      // Advance along the course accounts for inside vs outside cornering.
      // Warn if the rival is gaining quickly and will reach our rear bumper
      // in about a second. A steady neighbour shouldn't flash a warning.
      const gain = ((o.distance - o.previous) - (p.distance - p.previous)) / step;
      signal.closing = gain < 100 && (signal.closing
        ? gain > 2 && g < 3 + gain * 1.35
        : gain > 3.5 && g < 2.4 + gain * 1.05);
      let i = rows.length;
      while (i && rows[i - 1].g > g) i--;
      if (i >= 3) continue;
      for (let j = Math.min(2, rows.length); j > i; j--) rows[j] = rows[j - 1];
      rows[i] = signal;
    }
    return rows;
  }
}
