// Capture the completed physics step. Never resimulate it, advance a random
// stream, touch the race objects or persist a second copy of a player's run.
// Eight drivers, at most 180 s, about 1.34 MiB including timestamps.
import { JumpLog } from "./jumps.js?v=52371539";
const RATE = 15, CAPACITY = 180 * RATE + 1, STRIDE = 16;
const KIND = ["", "start", "drift1", "drift2", "drift3", "pad", "spring", "draft", "item", "nitro", "rocket"];
const bound = (x, a, b) => Math.max(a, Math.min(b, x));

export class RaceTape {
  constructor(race) {
    this.width = race.racers.length * STRIDE;
    this.data = new Float32Array(CAPACITY * this.width);
    this.times = new Float64Array(CAPACITY);
    this.count = 0;
    this.end = -1;
    this.sealed = false;
    this.log = new JumpLog(race);
    this.capture(race);
  }
  get first() { return Math.max(0, this.count - CAPACITY); }
  get start() { return this.time(this.first); }
  time(index) { return this.times[index % CAPACITY]; }
  offset(index, id) { return index % CAPACITY * this.width + id * STRIDE; }

  capture(race) {
    if (this.sealed) return;
    // Every step, ahead of the 15 Hz gate below: a hoop is crossed in one.
    this.log.observe(race);
    const done = race.player.finish !== null, time = race.time;
    if (done) this.sealed = true;
    // The countdown and the launch share t=0. Replace the grid pose with
    // the actual start impulses, without adding a duplicate sample.
    if (time === 0 && this.end === 0 && race.phase === "racing") this.count = 0;
    else if (time <= this.end || (!done && time - this.end < 1 / RATE - 1e-7)) return;
    const slot = this.count++ % CAPACITY, data = this.data;
    this.times[slot] = this.end = time;
    for (let j = 0; j < race.racers.length; j++) {
      const r = race.racers[j], o = slot * this.width + r.id * STRIDE;
      data[o] = r.distance;
      data[o + 1] = r.lane;
      data[o + 2] = r.speed;
      data[o + 3] = r.steer;
      data[o + 4] = r.lateral;
      data[o + 5] = r.lift;
      data[o + 6] = r.flight ? r.flight.elapsed : -1;
      data[o + 7] = r.jump;
      data[o + 8] = r.rescue;
      data[o + 9] = r.stun;
      data[o + 10] = r.drift;
      data[o + 11] = r.touchdown;
      data[o + 12] = r.guard;
      data[o + 13] = r.boostCount || 0;
      data[o + 14] = r.boost > 0 ? Math.max(1, KIND.indexOf(r.boostKind)) : 0;
      data[o + 15] = (r.drifting ? 1 : 0) | (r.driftDirection < 0 ? 2 : 0) |
        (r.braking ? 4 : 0) | (r.star > 0 ? 8 : 0) | (r.shield > 0 ? 16 : 0) |
        (r.small > 0 ? 32 : 0) | (r.charge > 0 ? 64 : 0) | (r.invincible > 0 ? 128 : 0) |
        (r.rocket > 0 ? 256 : 0) | (r.shieldHits > 1 ? 512 : 0);
    }
  }

  // Find the samples bracketing the requested time. The last interval can be
  // shorter than 1/15 s because the actual finish doesn't fall on a sample.
  pose(time, id, out = {}) {
    let lo = this.first, hi = this.count - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >>> 1;
      if (this.time(mid) <= time) lo = mid;
      else hi = mid;
    }
    const span = this.time(hi) - this.time(lo);
    const a = this.offset(lo, id), b = this.offset(hi, id), d = this.data;
    const f = span === 0 ? 0 : bound((time - this.time(lo)) / span, 0, 1);
    // A reset to the centre of the road must not look like a sudden dash.
    const jump = Math.abs(d[b] - d[a]) > 9 || Math.abs(d[b+1] - d[a+1]) > 3;
    const k = f < .5 ? a : b, blend = jump ? (k === b ? 1 : 0) : f;
    const mix = n => d[a+n] + (d[b+n] - d[a+n]) * blend;
    const timer = n => d[b+n] - d[a+n] > .2 ? d[k+n] : mix(n);
    const flags = d[k+15];
    out.id = id;
    out.distance = mix(0);
    out.lane = mix(1);
    out.speed = mix(2);
    out.steer = mix(3);
    out.lateral = mix(4);
    out.lift = mix(5);
    if (d[k+6] >= 0) {
      out.flight ??= {};
      out.flight.elapsed = d[a+6] < 0 || d[b+6] < 0 ? d[k+6] : mix(6);
    } else out.flight = null;
    out.jump = timer(7);
    out.rescue = timer(8);
    out.stun = timer(9);
    out.drift = d[k+10];
    out.touchdown = timer(11);
    out.guard = timer(12);
    out.boostCount = d[k+13];
    out.boost = d[k+14] ? 1 : 0;
    out.boostKind = KIND[d[k+14]] || "";
    out.drifting = !!(flags & 1);
    out.driftDirection = out.drifting ? (flags & 2 ? -1 : 1) : 0;
    out.braking = !!(flags & 4);
    out.star = flags & 8 ? 1 : 0;
    out.shield = flags & 16 ? 1 : 0;
    out.small = flags & 32 ? 1 : 0;
    out.charge = flags & 64 ? 1 : 0;
    out.invincible = flags & 128 ? 1 : 0;
    out.rocket = flags & 256 ? 1 : 0;
    out.shieldHits = flags & 512 ? 2 : 1;
    out.finish = null;
    return out;
  }

  // The player's flights that this tape still holds from run-up to landing.
  jumpClips() { return this.log.clips(this.start, this.end); }

  // Signed *total* metres, not the wrapped collision gap. Ignore grid order
  // during launch and bumper-to-bumper oscillations; confirm a pass only
  // when both sides have held at least one metre of advantage.
  highlight(id, end) {
    let lead = 0, last = null, crossing = null, closest = null, margin = Infinity;
    for (let i = this.first; i < this.count; i++) {
      const at = this.time(i);
      if (at > end) break;
      if (at < 2) continue;
      const gap = this.data[this.offset(i, 0)] - this.data[this.offset(i, id)];
      if (at >= Math.max(2, this.start + (end - this.start) * .35) && Math.abs(gap) < margin) {
        margin = Math.abs(gap);
        closest = at;
      }
      const sign = Math.sign(gap);
      if (lead && sign && sign !== lead) crossing ??= at;
      if (sign === lead) crossing = null;
      if (Math.abs(gap) < 1) continue;
      if (lead && sign !== lead) last = { at: crossing ?? at, passed: sign };
      lead = sign;
      crossing = null;
    }
    return last || (closest === null ? null : { at: closest, passed: 0 });
  }
}

// A long session might have lost the first half of its quickest lap.
// Offer only a complete lap, otherwise let the viewer restart the clip.
export function bestRecordedLap(times, start, end) {
  let best = Infinity, at = null;
  for (let i = 0; i < times.length; i++) {
    const from = times[i - 1] || 0;
    if (from >= start && times[i] <= end && times[i] - from < best) {
      best = times[i] - from;
      at = from;
    }
  }
  return at;
}

export function duelWindow(tape, race, rival) {
  const finish = Math.min(tape.end, race.player.finish ?? tape.end);
  // Stop at the first finisher. Post-finish AI drives must never look like
  // real passes. A late player may have only a solo segment left in memory.
  const other = rival == null ? null : race.racers[rival];
  const end = Math.min(finish, other?.finish ?? finish);
  const pair = !!other && end > tape.start + .2;
  return {
    start: tape.start, end: pair ? end : finish, pair,
    mark: pair ? tape.highlight(rival, end) : null,
  };
}
