import test from "node:test";
import assert from "node:assert/strict";
import { Race, TRACKS, SPRING, springHeight, springViewHeight, trackStars, clamp } from "../dist/race.js";

const step = 1 / 60;

test("spring camera keeps the apex but eases on and off the ground at mobile frame rates", () => {
  const view = t => springViewHeight(springHeight(t));
  assert.equal(view(0), 0);
  assert.equal(view(SPRING.travel / 2), SPRING.peak);
  assert.equal(view(SPRING.travel), 0);
  for (const hz of [30,60,90,120]) {
    const dt = 1 / hz;
    assert(view(dt) < springHeight(dt) * .28);
    for (let t = dt; t < SPRING.travel / 2; t += dt) {
      assert(view(t) >= view(t - dt) && view(t) <= springHeight(t));
      assert(Math.abs(view(t) - view(SPRING.travel - t)) < 1e-9);
    }
  }
});

function approach(race, plate, speed = 36, r = race.player) {
  race.phase = "racing";
  for (const other of race.racers) if (other !== r) other.rescue = 60;
  Object.assign(r, {
    distance: plate.distance - 2, previous: plate.distance - 2, lane: plate.lane, previousLane: plate.lane,
    speed, boost: speed > 40 ? 1 : 0,
  });
  return r;
}

function run(race, ticks = 70, steer = () => 0) {
  const p = race.player, events = [];
  for (let i = 0; i < ticks; i++) {
    race.step(step, { steer: steer(p), assist: true });
    for (const e of race.events) if (e.racer === 0) events.push(e);
  }
  return events;
}

test("a spring flight has finite takeoff, peak and touchdown, including fractional frames", () => {
  assert.equal(springHeight(-.1), 0);
  assert.equal(springHeight(SPRING.travel / 2), SPRING.peak);
  assert.equal(springHeight(SPRING.travel + .01), 0);
  const race = new Race(), plate = race.springs[0], p = approach(race, plate);
  p.previous = plate.distance - .6;
  p.distance = plate.distance + .2;
  race.stepSprings(p, step);
  assert(Math.abs(p.flight.elapsed - step / 4) < 1e-10);
});

test("every track has a bypass and a drivable landing at three speeds, including boosted entries", () => {
  let count = 0;
  for (const track of TRACKS.keys()) {
    const route = new Race({ track }), stars = trackStars(route.track);
    assert(route.springs.length >= 1 && route.springs.length <= 2);
    for (const plate of route.springs) {
      count++;
      assert(plate.distance > 60 && plate.distance + 58 < route.track.length);
      assert(Math.abs(plate.lane) + plate.half < route.track.width / 2);
      assert(Math.abs(plate.lane) - plate.half >= 1);
      assert(stars !== 5 || Math.abs(plate.lane - plate.target) > plate.radius);
      for (const speed of [28, 36, 50]) {
        const race = new Race({ track, rules: "speed", seed: 5 });
        const p = approach(race, plate, speed);
        const label = [track, plate.distance, speed].join("/");
        const events = run(race, 69, r => r.flight ? clamp((plate.target - r.lane) * .64, -1, 1) : 0);
        const hits = events.filter(e => ["spring", "ring", "landing"].includes(e.type));
        assert.deepEqual(hits.map(e => e.type), ["spring", "ring", "landing"], label);
        assert(hits[2].clean, label);
        assert.deepEqual([p.flight, p.lift, p.walls, p.springBoosts], [null, 0, 0, 1], label);
        // A spring route must not strand a racer above a row of item boxes.
        assert(!route.boxes.some(b => b.distance > plate.distance && b.distance < plate.distance + 44), label);
      }
    }
  }
  assert.equal(count, 63);
});

test("going around, crawling, or already flying cannot trigger an unearned spring", () => {
  for (const override of [{lane: -4}, {speed: 6}, {jump: 1}, {rocket: 1}, {charge: 1}, {stun: .4}]) {
    const race = new Race(), p = approach(race, race.springs[0]);
    Object.assign(p, override);
    run(race, 28);
    assert.equal(p.springs, 0, JSON.stringify(override));
    assert.equal(p.springBoosts, 0);
  }
});

test("a miss, a collision or a rescue cancels the landing bonus; the next lap can launch again", () => {
  for (const failure of ["miss", "rail", "hit", "rescue"]) {
    const race = new Race(), plate = race.springs[0], p = approach(race, plate);
    run(race, 12);
    assert(p.flight);
    if (failure === "miss") p.lane = -3;
    if (failure === "rescue") p.lane = Infinity;
    run(race, 24);
    if (failure === "hit") assert(race.hit(p, 1));
    if (failure === "rail") { p.lane = race.track.width / 2 + 1.2; p.lateral = 9; }
    run(race, 40);
    assert.equal(p.springBoosts, 0, failure);
    assert.equal(p.flight, null);
    assert.equal(p.lift, 0);
    if (failure === "miss") {
      assert.equal(p.rings, 0);
      approach(race, plate);
      p.distance += race.track.length;
      run(race);
      assert.equal(p.springs, 2);
      assert.equal(p.springBoosts, 1);
    }
  }
});

test("air clears ground hazards, landing restores contact, and drifting cannot charge in the air", () => {
  const race = new Race(), p = approach(race, race.springs[0]);
  run(race, 20);
  assert(p.lift > SPRING.clear);
  function hazard() {
    race.hazards.push({ owner: 1, distance: p.distance, lane: p.lane, life: 2 });
  }
  hazard();
  race.projectiles.push({ owner: 2, distance: p.distance - .2, lane: p.lane, life: .12, target: null, kind: "fire" });
  for (let i = 0; i < 10; i++) race.step(step, { steer: .8, drift: true });
  assert.equal(p.hits, 0);
  assert.equal(p.drifting, false);
  run(race, 40);
  assert.equal(p.lift, 0);
  hazard();
  race.step(step);
  assert.equal(p.hits, 1);
});

test("the same driver, kart and steering produce identical flight and boost for a master bot and a human", () => {
  const options = { track: 45, rules: "speed", difficulty: "master", seed: 62 };
  const cpu = new Race(options), rival = cpu.racers[3], plate = cpu.springs[0];
  const human = new Race({ ...options, character: rival.character.id, kart: rival.kart });
  const player = approach(human, plate, 36);
  approach(cpu, plate, 36, rival);
  for (let i = 0; i < 95; i++) {
    const input = { steer: player.flight ? clamp((plate.target - player.lane) * .64, -1, 1) : 0 };
    cpu.aiControls = () => input;
    human.step(step, input);
    cpu.step(step);
    for (const key of ["lane", "distance", "lift", "speed", "boost", "springBoosts", "rings"])
      assert.equal(rival[key], player[key], key + " on tick " + i);
  }
  assert.equal(player.springBoosts, 1);
});

test("landing mid-mushroom does not label a longer boost as a short ring shot", () => {
  const race = new Race(), p = approach(race, race.springs[0]);
  p.item = "boost";
  assert(race.useItem());
  const count = p.boostCount;
  // Inspect the landing itself. A separate pad beyond it takes over the
  // timer a few ticks later, only when it actually extends the boost.
  for (let i = 0; i < 70 && !p.springBoosts; i++) run(race, 1);
  assert.equal(p.springBoosts, 1);
  assert.equal(p.boostCount, count + 1, "the landing still ignites");
  assert(p.boost > SPRING.boost * p.boostScale);
  assert.equal(p.boostKind, "item");
  assert(p.speed <= 58);
  const remaining = p.boost;
  race.startBoost(p, remaining + .1, "pad");
  assert.equal(p.boostKind, "pad");
  assert(p.boost > remaining);
});

test("a mushroom during landing boost keeps its full duration and cannot exceed the normal speed cap", () => {
  const race = new Race(), p = approach(race, race.springs[0]);
  run(race);
  assert.equal(p.boostKind, "spring");
  assert(p.boost > 0);
  p.item = "boost";
  assert(race.useItem());
  assert.equal(p.boost, 2.5);
  assert.equal(p.boostKind, "item");
  assert(p.speed <= 58);
  run(race, 161);
  assert.equal(p.boost, 0);
});
