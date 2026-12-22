// Jump-by-jump review. Each fact comes from the physics step that decided it,
// so the review, the results screen and the race can never disagree.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Race, SPRING, clamp, springHeight } from "../dist/race.js";
import { RaceTape } from "../dist/race-tape.js";
import { airPose, explainJump, explainSkips, hoopLine } from "../dist/jumps.js";
import { frameJump, hoopMarks } from "../dist/reel-camera.js";
import { CHALLENGE_RACE } from "../dist/trial.js";
import { PerspectiveCamera } from "../dist/vendor/three.module.js";

const step = 1 / 60;

// One player on the road, driven by the ordinary steps and recorder.
function drive({ track = 0, speed = 36, laps } = {}) {
  const race = new Race({ track, rules: "speed", seed: 4 });
  if (laps) race.laps = laps;
  race.phase = "racing";
  for (const other of race.racers.slice(1)) other.rescue = 1e4;
  const p = race.player, tape = new RaceTape(race);
  race.time = 5; // a flight needs its run-up on the tape
  const run = (n, act) => {
    for (let i = 0; i < n && p.finish === null; i++) {
      race.step(step, act?.(p, i) || { throttle: true, assist: true });
      tape.capture(race);
    }
  };
  const place = (plate, { lane = plate.lane, back = 30, lap = 0, at = speed } = {}) => {
    const distance = lap * race.track.length + plate.distance - back;
    Object.assign(p, { distance, previous: distance, lane, previousLane: lane, speed: at, lateral: 0, steer: 0, rebound: 0,
      boost: 0, stun: 0, rescue: 0, invincible: 0, drifting: false });
  };
  const until = (what, act, max = 200) => { for (let i = 0; i < max && !what(p); i++) run(1, act); };
  return { race, p, tape, run, place, until, plate: race.springs[0] };
}
const only = tape => {
  const clips = tape.jumpClips();
  assert.equal(clips.length, 1);
  return [clips[0], explainJump(clips[0])];
};
// Hold the kart on a straight line to `lane` while it is in the air.
const slide = lane => p => { if (p.flight) { p.lane = lane; p.lateral = 0; } };

test("the published two-thumb drive makes five of its six jumps, and every one lands cleanly", () => {
  const ref = JSON.parse(readFileSync(new URL("../docs/qa-2.19/replays/33.json", import.meta.url)));
  const race = new Race({ ...CHALLENGE_RACE, track: 33 }), tape = new RaceTape(race), p = race.player;
  let cursor = 0, steer = 0, drift = false;
  const seen = { spring: [], ring: [], landing: [], rescue: [] };
  while (p.finish === null) {
    let nitro = false;
    if (race.phase === "countdown") drift = race.countdown < .146;
    else if (ref.keys[cursor] && Math.floor(race.time * 1000 + 1e-7) >= ref.keys[cursor][0]) [, steer, drift, nitro] = ref.keys[cursor++];
    if (nitro) race.pressNitro();
    race.step(step, { throttle: true, assist: true, autoDrift: true, steer, drift: !!drift, start: !!(steer || drift || nitro) });
    tape.capture(race);
    for (const e of race.events) if (e.racer === 0) seen[e.type]?.push({ time: race.time, clean: e.clean });
  }
  assert.equal(Math.floor(p.finish * 1000 + 1e-7), 53389);
  const clips = tape.jumpClips();
  assert.deepEqual([tape.log.chances, clips.length, clips.filter(c => c.scored).length, clips.filter(c => c.clean).length], [6, 5, 5, 5]);
  assert.deepEqual([p.springs, p.rings, p.springBoosts], [5, 5, 5]);
  assert.deepEqual(tape.log.skips.map(s => [s.lap, s.why]), [[3, "wide"]]);
  assert.match(explainSkips(tape.log.skips), /第 3 圈偏右 3\.0 m，没压上板/);
  clips.forEach((c, i) => {
    // The step that raised the event ends within one tick of the crossing.
    for (const [at, event] of [[c.time, seen.spring[i]], [c.gate.time, seen.ring[i]], [c.landing.time, seen.landing[i]]])
      assert(at <= event.time + 1e-9 && at > event.time - step - 1e-9);
    assert.equal(c.key, c.gate.time);
    assert(c.start < c.time && c.stop > c.end);
    // The 15 Hz picture and the judged crossing are the same place.
    assert(Math.abs(tape.pose(c.gate.time, 0).lane - c.gate.lane) < .03);
    assert(Math.abs(springHeight(c.gate.time - c.time) - c.gate.height) < 1e-6);
  });
});

test("misses to both sides name the side the driver sees, how far, and which way to steer", () => {
  for (const [error, own, other] of [[-3, "左", "右"], [3, "右", "左"]]) {
    const { tape, run, place, plate } = drive();
    place(plate, { back: 3 });
    run(100, slide(plate.target + error));
    const [c, said] = only(tape);
    assert(!c.scored && !c.clean);
    assert(Math.abs(said.dx - error) < .06);
    assert.equal(said.side, Math.sign(error));
    assert.match(said.title, new RegExp("^偏" + own + " (2\\.9|3\\.[01]) m"));
    assert.match(said.detail, new RegExp("向" + other + "带 0\\.[78] m"));
    assert.equal(said.tone, "bad");
  }
});

test("a wide correction, a slow board and a hoop never reached are told apart", () => {
  // Hard course: the board sits well outside the hoop.
  const over = drive({ track: 45 });
  over.place(over.plate);
  const away = Math.sign(over.plate.target - over.plate.lane);
  over.run(130, slide(over.plate.target + away * 2.4));
  assert.match(explainJump(over.tape.jumpClips()[0]).detail, /修正过头/);

  const slow = drive();
  slow.run(60, p => { p.speed = 0; });
  slow.place(slow.plate, { back: .4 });
  slow.until(p => p.flight, p => { p.speed = 19.2; });
  slow.run(70, p => { p.speed = 19.2; p.lane = slow.plate.target; });
  const [low, said] = only(slow.tape);
  assert(low.gate.height <= SPRING.clear && !low.scored);
  assert.match(said.title, /太低/);
  assert.match(said.detail, /(69|7[01]) km\/h/);

  const short = drive();
  short.run(60, p => { p.speed = 0; });
  short.place(short.plate, { back: 1 });
  short.until(p => p.flight);
  short.run(70, p => { p.speed = 8; });
  const [none, why] = only(short.tape);
  assert.equal(none.gate, null);
  assert.match(why.title, /没飞到金环/);
});

test("a hoop followed by a rail, a hit, grass or a reset each keeps its own reason and freeze", () => {
  for (const fault of ["wall", "stun", "edge", "rescue"]) {
    const { race, p, tape, run, place, until, plate } = drive();
    place(plate);
    until(() => p.rings === 1, slide(plate.target));
    const edge = race.track.width / 2;
    if (fault === "wall") { p.lane = edge + 1.2; p.lateral = 9; }
    if (fault === "stun") assert(race.hit(p, 1));
    if (fault === "rescue") p.lane = Infinity;
    run(80, q => { if (fault === "edge" && q.flight) { q.lane = -edge - .5; q.lateral = 0; } });
    const [c, said] = only(tape);
    assert(c.scored && !c.clean, fault);
    assert.deepEqual([p.springs, p.rings, p.springBoosts], [1, 1, 0], fault);
    if (fault !== "rescue") assert.equal(c.fault, fault);
    assert.match(said.title, { wall: /碰栏/, stun: /失控/, edge: /路面外/, rescue: /复位/ }[fault]);
    if (fault === "wall") assert.match(said.detail, /右侧护栏/);
    assert(c.key > c.gate.time && c.key <= c.stop, fault);
  }
});

test("a reset before the hoop and a finish in the air do not claim a hoop or a landing", () => {
  const lost = drive();
  lost.place(lost.plate);
  lost.until(p => p.flight);
  lost.run(5);
  lost.p.lane = Infinity;
  lost.run(90);
  const [c, said] = only(lost.tape);
  assert(!c.scored && !c.landing && c.rescue);
  assert.match(said.detail, /起跳后没有收住方向/);

  const line = drive({ laps: 1 });
  line.place(line.plate);
  line.until(p => p.flight);
  line.p.distance = line.race.track.length - 6;
  line.run(30);
  assert(line.p.finish !== null);
  const [air, end] = only(line.tape);
  assert(air.crossed && !air.landing);
  assert.match(end.title, /冲线时还在空中/);
  assert.equal(air.stop, line.p.finish);
  // Whatever the car does on its own after the flag is not the player's jump.
  const before = JSON.stringify(line.tape.jumpClips().length);
  for (let i = 0; i < 900; i++) { line.race.step(step); line.tape.capture(line.race); }
  assert.equal(JSON.stringify(line.tape.jumpClips().length), before);
});

test("chances not taken are counted with a reason and never become a clip", () => {
  const cases = [["wide", p => ({ lane: p.lane + 4 * (p.lane < 0 ? 1 : -1) })], ["slow", () => ({ at: 9 })], ["busy", () => ({})]];
  for (const [why, how] of cases) {
    const { race, p, tape, run, place, plate } = drive();
    place(plate, { back: 6, ...how({ lane: plate.lane }) });
    run(70, q => { if (why === "slow") q.speed = 9; if (why === "busy") q.charge = 1; });
    assert.equal(tape.log.chances, 1, why);
    assert.equal(tape.log.skips[0].why, why);
    assert.deepEqual([tape.jumpClips().length, p.springs], [0, 0], why);
    assert(explainSkips(tape.log.skips).length > 6);
    assert.equal(race.player.rings, 0);
  }
});

test("the next lap adds a chance, and clips pushed off a three-minute tape are dropped whole", () => {
  const { race, p, tape, run, place, plate } = drive();
  place(plate);
  run(120, slide(plate.target));
  assert.equal(tape.jumpClips().length, 1);
  p.speed = 0;
  p.distance = p.previous = plate.distance + 90;
  // Three and a half minutes later the first flight has left the ring buffer.
  run(60 * 200, q => { q.speed = 0; return { throttle: false, assist: true }; });
  assert(tape.start > 15);
  place(plate, { lap: 1 });
  p.lapTimes.push(race.time);
  run(120, slide(plate.target));
  const clips = tape.jumpClips();
  assert.equal(p.springs, 2);
  assert.equal(clips.length, 1);
  assert.equal(clips[0].lap, 2);
  assert(clips[0].start >= tape.start);
  assert.equal(tape.log.jumps.length, 2);
  assert(tape.data.byteLength + tape.times.byteLength < 1.35 * 1024 * 1024);
});

test("between samples the kart follows the judged parabola and stays on the road outside it", () => {
  const { tape, run, place, plate } = drive();
  place(plate);
  run(130, slide(plate.target));
  const [c] = only(tape), pose = {};
  let last = -1;
  for (let t = c.time - .1; t < c.end + .1; t += 1 / 240) {
    airPose(c, t, tape.pose(t, 0, pose));
    if (t < c.time || t >= c.end) assert.equal(pose.lift, 0);
    else {
      assert(Math.abs(pose.lift - springHeight(t - c.time)) < 1e-9);
      if (t < c.time + SPRING.travel / 2) assert(pose.lift >= last);
      last = pose.lift;
    }
  }
});

test("the freeze frame keeps the kart, the whole hoop and the error inside the clear strip", () => {
  const camera = new PerspectiveCamera(60, 1, .1, 600);
  for (const [width, height, top, bottom] of [[320,480,151,347],[375,667,146,530],[390,844,146,690],[480,320,57,258],[844,390,57,328],[932,430,57,366]])
    for (const track of [0, 11, 33, 45, 46, 47]) {
      const race = new Race({ track }), half = race.track.width / 2;
      for (const plate of race.springs) for (const error of [-4, -1.5, 0, 1.5, 4]) {
        const lane = clamp(plate.target + error, -half, half);
        const jump = { plate, distance: plate.distance, gate: { lane, height: 2 } };
        const kart = { distance: plate.distance + SPRING.gate, lane, lift: 2, jump: 0, rescue: 0 };
        frameJump(camera, race.track, kart, jump, { width, height, top, bottom });
        const marks = hoopMarks(camera, race.track, jump, { width, height });
        const label = JSON.stringify({ width, height, track, error });
        for (const p of [...marks.rim, marks.centre, marks.hit])
          assert(p.x > 4 && p.x < width - 4 && p.y > top && p.y < bottom, label);
        const dx = marks.hit.x - marks.centre.x;
        if (Math.abs(lane - plate.target) > 1) assert.equal(Math.sign(dx), Math.sign(lane - plate.target), "left stays left: " + label);
        // The judged radius is drawn to scale around the same centre.
        const inside = Math.hypot(lane - plate.target, 2 - SPRING.aim) <= plate.radius;
        const reach = Math.max(...marks.rim.map(p => Math.abs(p.x - marks.centre.x)));
        if (Math.abs(Math.abs(lane - plate.target) - plate.radius) > .2) assert.equal(Math.abs(dx) < reach, inside, label);
      }
    }
});

test("the hoop's light only speaks to a driver heading for it", () => {
  const { race, plate } = drive(), kart = { lane: plate.lane, lateral: 0, speed: 40, flight: null };
  assert.equal(hoopLine(plate, kart, 50), 1);
  assert.equal(hoopLine(plate, kart, 120), 0);
  assert.equal(hoopLine(plate, kart, -1), 0);
  assert.equal(hoopLine(plate, { ...kart, lane: -plate.lane }, 50), 0);
  assert.equal(hoopLine(plate, { ...kart, flight: {}, lane: plate.target + 3 }, 10), -1);
  assert.equal(hoopLine(plate, { ...kart, flight: {}, lane: plate.target + 3, lateral: -9 }, 14), 1);
  assert.equal(race.player.springs, 0);
});
