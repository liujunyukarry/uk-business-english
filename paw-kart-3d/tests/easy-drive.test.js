import test from "node:test";
import assert from "node:assert/strict";
import { Race } from "../dist/race.js";
import { EasyDrive } from "../dist/easy-drive.js";

function ready(options) {
  const race = new Race({ seed: 42, ...options });
  while (race.phase === "countdown") race.step(1 / 60);
  return race;
}

test("easy driving respects reveals, consumes both identical slots separately and leaves steering alone", () => {
  const race = ready(), p = race.player, drive = new EasyDrive();
  p.item = p.item2 = "banana";
  p.roulette = 1;
  for (const time of [0, 2]) {
    race.time = time;
    drive.step(race);
    assert.equal(p.itemsUsed, 0);
  }
  p.roulette = 0;
  for (const [time, count] of [[3,0], [4,1], [4.5,1], [5,1], [6,2], [8,2]]) {
    race.time = time;
    drive.step(race);
    assert.equal(p.itemsUsed, count);
  }
  assert.equal(p.item, null);
  assert.equal(race.hazards.length, 2);
  assert.equal(p.steer, 0);
  assert.equal(p.startBoosted, "");
});

test("a special waits for a valid target and cannot fire twice or while recovering", () => {
  const race = ready({ character: "nova" }), p = race.player, drive = new EasyDrive();
  p.special = 100;
  for (const rival of race.racers.slice(1)) rival.distance = p.distance - 10;
  drive.step(race);
  assert.equal(p.special, 100);
  race.racers[1].distance = p.distance + 25;
  p.rescue = 1;
  race.time++;
  drive.step(race);
  assert.equal(p.specialsUsed, 0);
  p.rescue = 0;
  for (let t = 2; t < 6; t++) {
    race.time = t;
    drive.step(race);
  }
  assert.equal(p.specialsUsed, 1);
  assert.equal(p.special, 0);
  assert.equal(race.meteors.length, 1);
});

test("nitro waits for a straight, takes a real charge and never toggles a pending burn", () => {
  const race = ready({ rules: "speed" }), p = race.player, drive = new EasyDrive();
  p.speed = 30;
  p.nitroCharges = 2;
  race.track.curvature = () => .03;
  drive.step(race);
  assert.equal(p.nitroUsed, 0);
  race.track.curvature = () => 0;
  for (const t of [1, 2, 3]) {
    race.time = t;
    drive.step(race);
  }
  assert.equal(p.nitroUsed, 1);
  assert.equal(p.nitroNext, false);
  assert.equal(p.nitroCharges, 1);
  p.nitroBurn = p.boost = 0;
  p.finish = 3;
  race.time++;
  drive.step(race);
  assert.equal(p.nitroCharges, 1);
});

test("the same cue holds through the turn, releases at the inside rail and rests before repeating", () => {
  const race = ready(), p = race.player, drive = new EasyDrive();
  Object.assign(p, { lane: 0, distance: 30, speed: 32 });
  race.track.curvature = () => .02;
  assert.equal(drive.cue(race, 0), "left");
  race.track.curvature = () => .008;
  assert.equal(drive.cue(race, -1), "left");
  p.lane = 1 - race.track.width / 2;
  assert.equal(drive.cue(race, -1), "release");
  p.lane = 0;
  race.track.curvature = () => .02;
  assert.equal(drive.cue(race, 0), "");
  race.time++;
  race.track.curvature = () => -.02;
  assert.equal(drive.cue(race, 0), "right");
  p.flight = {};
  assert.equal(drive.cue(race, -1), "");
});

test("a first race can be finished by following only the left and right prompts", () => {
  const race = new Race({ track: 0, seed: 42 }), p = race.player, drive = new EasyDrive();
  let steer = 0;
  for (let tick = 0; tick < 60 * 150 && p.finish === null; tick++) {
    if (tick % 15 === 0) {
      const cue = drive.cue(race, steer);
      steer = cue === "left" ? -1 : cue === "right" ? 1 : 0;
    }
    race.step(1 / 60, { steer, autoDrift: true, throttle: true, assist: true });
    drive.step(race);
  }
  assert.ok(p.finish > 0);
  assert.ok(p.drifts > 0 && p.itemsUsed > 0 && p.specialsUsed > 0);
});

test("the last bend of the previous lap never tells a new player to turn on the grid", () => {
  for (const distance of [-14, -9.5, -5]) {
    const race = ready({ track: 0, difficulty: "easy" }), drive = new EasyDrive();
    const p = race.player;
    p.distance = p.previous = distance;
    while (p.distance < 0 || p.speed < 20) {
      assert.equal(drive.cue(race, 0), "intro");
      race.step(1 / 60, { throttle: true, assist: true });
      assert.ok(race.time < 2);
    }
    while (p.distance < 50) {
      assert.notEqual(drive.cue(race, 0), "right");
      race.step(1 / 60, { throttle: true, assist: true });
      assert.ok(race.time < 5);
    }
    p.distance = 80;
    assert.equal(drive.cue(race, 0), "left");
  }
});
