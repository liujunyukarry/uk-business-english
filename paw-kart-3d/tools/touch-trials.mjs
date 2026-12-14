// Check what is achievable with two digital contacts, the starter kart
// and the normal player assists. This is a deterministic control test,
// not a model of a human's perception, reaction time or win probability.
import assert from "node:assert/strict";
import { Race, cornerPush } from "../dist/race.js";

const settings = { track: 33, rules: "speed", sameKart: true, character: "gold", kart: "classic", difficulty: "master" };
const interval = 24; // 400 ms at 60 Hz. Keep a direction until the next decision.

// A fixed steering policy, independent of the other karts and starting slot.
// Read the geometry of the upcoming bend, not the computer drivers' inputs.
function line(race) {
  const p = race.player;
  const here = race.track.curvature(p.distance);
  const ahead = race.track.curvature(p.distance + 6);
  const turn = -Math.sign(ahead);
  const near = (feature, range) => {
    const gap = race.gap(feature.distance, p.distance);
    return gap > 0 && gap < range;
  };
  const pad = race.pads.find(a => near(a, 41));
  const spring = race.springs.find(a => near(a, 60));
  const target = p.flight ? p.flight.target ?? p.lane : spring?.lane ?? pad?.lane ?? turn * 5.5;
  const gap = target - p.lane - p.lateral * .19;
  const error = gap * 2.9 - cornerPush(here, p.speed, p.drifting);
  const follow = [Math.abs(error) < 2.8 ? 0 : Math.sign(error), false];
  if (spring || p.flight) return follow;
  if (!p.drifting) {
    if (Math.abs(ahead) > .006 && p.speed > 18 && Math.abs(here) > .003 &&
        p.lane * turn < 6.8 && !(pad && turn * gap < -.5)) return [turn, true];
  } else {
    const inside = p.lane * p.driftDirection;
    if (p.drift >= .44 && race.canCut(p) && (inside > 4 || Math.abs(ahead) < .006 || pad))
      return [-p.driftDirection, false];
    if (Math.abs(here) > .004 && -Math.sign(here) === p.driftDirection && inside < 6.9)
      return [inside > 4.9 ? 0 : p.driftDirection, true];
  }
  return follow;
}

function run(opts, mode, tape) {
  const race = new Race(opts), p = race.player;
  const history = [];
  let steer = 0, drift = false, cursor = 0;
  for (let tick = 0; p.finish === null && tick < 7200; tick++) {
    let nitro = false;
    if (tape) {
      if (tape[cursor]?.[0] === tick) [, steer, drift, nitro] = tape[cursor++];
    } else if (race.phase === "countdown") {
      drift = mode !== "passive" && race.countdown < .146;
    } else if (tick % interval === 0) {
      [steer, drift] = mode === "route" ? line(race) : [0, false];
      nitro = mode !== "passive" && p.nitroCharges > 0 && !p.nitroNext &&
        p.boost < .18 && !p.flight && !(steer && drift);
    }
    assert(Number(!!steer) + Number(drift) + Number(nitro) <= 2);
    if (nitro) assert(race.pressNitro());
    const prev = history.at(-1);
    if (!prev || steer !== prev[1] || drift !== prev[2] || nitro) history.push([tick, steer, drift, nitro]);
    race.step(1 / 60, { throttle: true, assist: true, autoDrift: true, steer, drift, start: !!(steer || drift || nitro) });
    race.events.length = 0;
  }
  assert(p.finish !== null, "The player must cross the finish line");
  assert(race.racers.every(r => r.kart === opts.kart));
  if (tape) assert.equal(cursor, tape.length);
  return {
    summary: [opts.seed, p.gridSlot, race.rank(p), +p.finish.toFixed(3), p.nitroUsed, p.drifts, p.cuts, p.springBoosts, p.walls, history.length],
    field: race.standings().map(r => [r.character.id, r.kart, r.gridSlot, r.finish ?? null, r.nitroUsed, r.cuts, r.springBoosts]),
    laps: p.lapTimes, history,
  };
}

// Use the first seed encountered for each slot, before observing any times.
const seeds = new Map();
for (let seed = 1; seed < 200 && seeds.size < 8; seed++) {
  const slot = new Race({ ...settings, seed, format: "rush" }).player.gridSlot;
  if (!seeds.has(slot)) seeds.set(slot, seed);
}
assert.equal(seeds.size, 8);
const json = process.argv.includes("--json"), results = [];
if (!json) console.log("format seed starting-slot pilot rank seconds nitros drifts countersteers rings walls changes");
for (const format of ["rush", "single"]) {
  for (const [slot, seed] of seeds) {
    const opts = { ...settings, seed, format };
    const row = { opts, interval };
    for (const mode of ["passive", "boost", "route"]) {
      const result = run(opts, mode);
      assert.equal(result.summary[1], slot);
      // Replay depends only on button presses, with no track lookahead.
      assert.deepEqual(run(opts, mode, result.history), result);
      row[mode] = result;
      if (!json) console.log(format, seed, slot, mode, ...result.summary.slice(2));
    }
    results.push(row);
  }
}
if (json) console.log(JSON.stringify(results));
