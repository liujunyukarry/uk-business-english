import assert from "node:assert/strict";
import test from "node:test";
import { Race, Track } from "../dist/race.js";
import { RaceTape, bestRecordedLap, duelWindow } from "../dist/race-tape.js";
import { frameRun } from "../dist/reel-camera.js";
import { PerspectiveCamera } from "../dist/vendor/three.module.js";

test("capture, inspection and reverse seeking leave a live field and its next item draws intact", () => {
  const opts = { seed: 702, difficulty: "master", track: 45, rules: "item" };
  const live = new Race(opts), control = new Race(opts), tape = new RaceTape(live);
  const sample = {};
  for (let frame = 0; frame < 1700; frame++) {
    const input = { steer: frame % 320 < 160 ? 1 : -1, throttle: true, assist: true, autoDrift: true };
    live.step(1 / 60, input);
    control.step(1 / 60, input);
    tape.capture(live);
    if (frame % 59 === 0) {
      for (const r of live.racers) {
        tape.pose(live.time, r.id, sample);
        tape.pose(live.time * .4, r.id, sample);
        tape.pose(tape.start, r.id, sample);
        assert.ok(Number.isFinite(sample.boostCount));
      }
    }
  }
  assert.ok(tape.data.every(Number.isFinite));
  assert.ok(tape.data.byteLength + tape.times.byteLength < 1.35 * 1024 * 1024);
  assert.deepEqual(live.racers, control.racers);
  assert.deepEqual(live.events, control.events);
  assert.equal(live.rng(), control.rng());
});

test("sparse samples keep real driver states, interpolate in time and stop at the exact first finish", () => {
  const race = new Race(), p = race.player, q = race.racers[1];
  const tape = new RaceTape(race);
  Object.assign(p, { distance: 22, lane: 2, speed: 40, boostKind: "nitro", boost: 2, lift: 1,
    flight: { elapsed: .2 }, drifting: true, driftDirection: -1, braking: true });
  Object.assign(q, { distance: 21, lane: 1, speed: 38, shield: 2, shieldHits: 2 });
  race.time = 1;
  tape.capture(race);
  p.distance += 4;
  p.speed = 44;
  p.flight = null;
  p.lift = 0;
  p.boost = p.braking = 0;
  q.distance += 4;
  race.time = 1.1;
  tape.capture(race);
  const pose = tape.pose(1, 0);
  assert.deepEqual([pose.boostKind, pose.flight.elapsed, pose.driftDirection, pose.braking], ["nitro", Math.fround(.2), -1, true]);
  assert.equal(tape.pose(1, 1).shieldHits, 2);
  assert.equal(tape.pose(1.1, 0, pose).flight, null);
  assert.equal(pose.boostKind, "");
  assert.ok(Math.abs(tape.pose(1.05, 0).distance - 24) < 1e-6);
  assert.ok(Math.abs(tape.pose(1.05, 0).speed - 42) < 1e-6);
  race.time = 1.117;
  p.finish = 1.111;
  q.finish = 1.1095;
  tape.capture(race);
  race.time = 5;
  tape.capture(race);
  assert.equal(tape.end, 1.117);
  assert.equal(duelWindow(tape, race, 1).end, 1.1095);
  q.finish = null;
  assert.equal(duelWindow(tape, race, 1).end, p.finish);
  assert.equal(duelWindow(tape, race, null).pair, false);
});

test("past laps never alias the nearby car and a one-frame tie is not an overtake", () => {
  const race = new Race(), tape = new RaceTape(race);
  const set = (time, metres) => {
    race.time = time;
    race.player.distance = race.track.length + time;
    race.racers[1].distance = race.player.distance - metres;
    tape.capture(race);
  };
  set(2, -4);
  set(2.1, .2);
  set(2.2, -.3);
  set(2.3, -5);
  assert.equal(tape.highlight(1, 2.3).passed, 0);
  set(3, .1);
  set(3.1, 2);
  set(4, -.1);
  set(4.1, 1.5);
  assert.deepEqual(tape.highlight(1, 5), { at: 3, passed: 1 });
  set(5, -3);
  set(6, -race.track.length + 3);
  assert.deepEqual(tape.highlight(1, 6), { at: 5, passed: -1 });
  assert.ok(tape.pose(6, 1).distance - tape.pose(6, 0).distance > race.track.length - 4);
});

test("a long stationary race uses bounded memory and cannot replay a post-finish AI pass", () => {
  const race = new Race(), tape = new RaceTape(race), buffer = tape.data;
  for (let i = 1; i <= 3600; i++) {
    race.time = i / 15;
    race.player.distance = i;
    tape.capture(race);
  }
  assert.equal(tape.data, buffer);
  assert.equal(tape.end, 240);
  assert.equal(tape.start, 60);
  assert.equal(tape.pose(-10, 0).distance, 900);
  assert.equal(tape.pose(301, 0).distance, 3600);
  assert.ok(Math.abs(tape.pose(119.3, 0).distance - 119.3 * 15) < .001);
  race.racers[1].finish = 55;
  race.player.finish = 239.99;
  const span = duelWindow(tape, race, 1);
  assert.equal(span.pair, false);
  assert.equal(span.end, race.player.finish);
});

test("camera keeps a selected driver clear of both touch panels in portrait and landscape", () => {
  const camera = new PerspectiveCamera(62, 1, .1, 600);
  for (const [width, height, top, bottom] of [[320,480,126,345],[390,844,166,675],[480,320,58,255],[844,390,58,307]]) {
    for (const index of [33, 45, 46, 47]) {
      const track = new Track(index);
      for (let distance = 0; distance < track.length; distance += 32) {
        for (const side of [-1,1]) {
          const p = { lane: side * 4, distance, lift: 0, jump: 0, rescue: 0 };
          const q = { ...p, lane: -p.lane, distance: distance + side * 4 };
          frameRun(camera, track, p, q, { width, height, top, bottom });
          for (const rise of [.1, 1, 2.7]) {
            const centre = track.sample(distance, p.lane).p;
            centre.y += rise;
            centre.project(camera);
            const y = (1 - centre.y) * height / 2;
            assert.ok(Math.abs(centre.x) < .89 && y >= top && y < bottom,
              JSON.stringify({ width, height, index, distance, side, y, x: centre.x }));
          }
        }
      }
    }
  }
});

test("the starting pose includes boosts awarded when the countdown reaches zero", () => {
  const race = new Race(), tape = new RaceTape(race);
  while (race.phase === "countdown") {
    race.step(1 / 60, { start: race.countdown < .04 });
    tape.capture(race);
  }
  assert.equal(tape.count, 1);
  assert.equal(race.player.startBoosted, "perfect");
  for (const p of race.racers) assert.equal(tape.pose(0, p.id).speed, p.speed);
  assert.equal(tape.pose(0, 0).boostKind, "start");
});

test("the lap shortcut never links to a truncated lap", () => {
  assert.equal(bestRecordedLap([40, 100, 300], 0, 300), 0);
  assert.equal(bestRecordedLap([40, 100, 300], 40, 300), 40);
  assert.equal(bestRecordedLap([40, 100, 300], 120, 300), null);
  assert.equal(bestRecordedLap([42, 80, 121], 0, 119), 42);
});
