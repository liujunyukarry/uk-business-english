// Check what is achievable with two touch contacts, the starter kart and
// the normal player assists. This is a deterministic control test,
// not a model of a human's perception, reaction time or win probability.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { recordDrive } from "./handbook-run.mjs";
import { Race, Track, TRACKS, THEMES, themeOf, trackStars, cornerPush } from "../dist/race.js";
import { SLIDE_RANGES, SLIDE_DRIFT, slideValue } from "../dist/input.js";

const settings = { track: 33, rules: "speed", sameKart: true, character: "gold", kart: "classic", difficulty: "master" };
const interval = 24; // 400 ms at 60 Hz. Keep a direction until the next decision.

// One integer CSS pixel per sample. A slide pilot cannot ask for a more
// precise steering signal than a real finger moving on this pad.
function pad(reach) {
  const positions = new Map([[0, 0]]);
  for (let x = 5; x <= reach; x++) {
    const axis = slideValue(80, 80 + x, 375, reach);
    positions.set(axis, x);
    positions.set(-axis, -x);
  }
  return {
    positions,
    nearest(target) {
      let best = 0;
      for (const axis of positions.keys())
        if (Math.abs(axis - target) < Math.abs(best - target)) best = axis;
      return best;
    },
  };
}

// A fixed steering policy, independent of the other karts and starting slot.
// Read the geometry of the upcoming bend, not the computer drivers' inputs.
function line(race, wheel) {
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
  const tap = Math.abs(error) < 2.8 ? 0 : Math.sign(error);
  const follow = [wheel ? wheel.nearest(error / (7.8 * p.character.grip)) : tap, false];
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

function run(opts, mode, tape, { measureRival = false, recorder, wheel } = {}) {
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
      [steer, drift] = mode === "route" ? line(race, wheel) : [0, false];
      nitro = mode !== "passive" && p.nitroCharges > 0 && !p.nitroNext &&
        p.boost < .18 && !p.flight && !(steer && drift);
    }
    assert(Number(!!steer) + Number(drift) + Number(nitro) <= 2);
    if (nitro) {
      assert(race.pressNitro());
      recorder?.events(race); // a tap fires before step() starts a new event list
    }
    const prev = history.at(-1);
    if (!prev || steer !== prev[1] || drift !== prev[2] || nitro) history.push([tick, steer, drift, nitro]);
    const autoDrift = !wheel || !steer || Math.abs(steer) >= SLIDE_DRIFT || p.drifting;
    race.step(1 / 60, { throttle: true, assist: true, autoDrift, steer, drift, start: !!(steer || drift || nitro) });
    recorder?.step(race, steer, drift, nitro);
    race.events.length = 0;
  }
  assert(p.finish !== null, "The player must cross the finish line");
  assert(race.racers.every(r => r.kart === opts.kart));
  if (tape) assert.equal(cursor, tape.length);
  // If the reference pilot wins, keep the clock running for the first
  // rival. No further button presses or changes to any car's time.
  if (measureRival) {
    while (race.time < 180 && race.racers.every(r => r === p || r.finish === null)) {
      race.finishWait = 0;
      race.step(1 / 60);
    }
  }
  return {
    summary: [opts.seed, p.gridSlot, race.rank(p), +p.finish.toFixed(3), p.nitroUsed, p.drifts, p.cuts, p.springBoosts, p.walls, history.length],
    field: race.standings().map(r => [r.character.id, r.kart, r.gridSlot, r.finish ?? null, r.nitroUsed, r.cuts, r.springBoosts]),
    laps: p.lapTimes, history,
    ...(recorder && { replay: recorder.finish(race) }),
  };
}

// Use the first seed encountered for each slot, before observing any times.
const seeds = new Map();
for (let seed = 1; seed < 200 && seeds.size < 8; seed++) {
  const slot = new Race({ ...settings, seed, format: "rush" }).player.gridSlot;
  if (!seeds.has(slot)) seeds.set(slot, seed);
}
assert.equal(seeds.size, 8);
// --courses uses this exact line on every track. One row per grid slot,
// including losses. Report separate times so a faster course need not be
// mistaken for an easier race.
function allCourses() {
  // Match the official results panel. It counts only completed milliseconds.
  const clock = t => (Math.floor(t * 1000) / 1000).toFixed(3);
  console.log("赛道编号,主题,赛道,星级,种子,发车格,名次,玩家席秒,最快对手秒,氮气,漂移,反打,穿环,碰栏");
  for (let track = 0; track < TRACKS.length; track++) {
    const info = [track, THEMES[themeOf(track)].name, TRACKS[track].name, trackStars(new Track(track))];
    for (const [slot, seed] of seeds) {
      const opts = { ...settings, format: "single", track, seed };
      const {summary, field} = run(opts, "route", null, { measureRival: true });
      const self = field.find(r => r[2] === slot);
      const other = field.find(r => r[2] !== slot);
      assert.equal(self[0], opts.character);
      assert(Number.isFinite(self[3]));
      assert.equal(summary[1], slot);
      assert(Number.isFinite(other[3]));
      console.log([...info, ...summary.slice(0,3), clock(self[3]), clock(other[3]), ...summary.slice(4,9)].join(","));
    }
  }
}

// --slide compares the same racing line and 400 ms decision interval on
// all 48 courses, seed 7 by default or all eight grid positions with
// --grid. --json includes physical finger offsets for browser replay. The
// existing digital runs remain the handbook reference for every scheme.
if (process.argv.includes("--slide")) {
  const json = process.argv.includes("--json"), results = [];
  const starts = process.argv.includes("--grid") ? seeds : [[0,7]];
  if (!json) console.log("赛道编号,赛道,种子,发车格,行程像素,名次,用时秒,氮气,漂移,反打,穿环,碰栏,部分转向次数");
  for (let track = 0; track < TRACKS.length; track++) for (const [slot, seed] of starts) {
    const opts = { ...settings, format: "single", track, seed };
    for (const reach of [0, ...SLIDE_RANGES]) {
      const wheel = reach ? pad(reach) : null;
      const route = run(opts, "route", null, { wheel });
      const partial = route.history.filter(([,s]) => s && Math.abs(s) < 1).length;
      assert.equal(route.summary[1], slot);
      if (wheel) {
        route.offsets = route.history.map(([,s]) => wheel.positions.get(s));
        assert(route.offsets.every(x => Number.isInteger(x) && Math.abs(x) <= reach));
      }
      if (json) results.push({ opts, reach, interval, route });
      else {
        const clock = (Math.floor(route.laps.at(-1) * 1000) / 1000).toFixed(3);
        console.log([track, TRACKS[track].name, seed, slot, reach,
          route.summary[2], clock, ...route.summary.slice(4,9), partial].join(","));
      }
    }
  }
  if (json) console.log(JSON.stringify(results));
} else if (process.argv.includes("--replays")) {
  // Exactly one unselected attempt per course. The same run on track 33
  // can be reproduced via --json (single, seed 7) in the browser.
  const seed = 7;
  assert.equal(seeds.get(0), seed);
  const runs = TRACKS.map((_, track) => {
    const opts = { ...settings, format: "single", track, seed };
    return run(opts, "route", null, { measureRival: true, recorder: recordDrive() }).replay;
  });
  const out = process.argv[process.argv.indexOf("--replays") + 1];
  if (out) {
    mkdirSync(out, { recursive: true });
    runs.forEach((r, i) => writeFileSync(join(out, i + ".json"), JSON.stringify(r) + "\n"));
  } else {
    console.log(JSON.stringify(runs));
  }
} else if (process.argv.includes("--courses")) {
  allCourses();
} else {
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
}
