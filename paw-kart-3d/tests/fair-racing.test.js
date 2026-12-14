import test from "node:test";
import assert from "node:assert/strict";
import { Race, KARTS, CHARACTERS, DIFFICULTIES } from "../dist/race.js";

test("the model on each grid slot supplies its actual driver and kart stats", () => {
  const seen = new Set();
  for (const difficulty of DIFFICULTIES) for (let seed = 1; seed <= 36; seed++) {
    const race = new Race({ seed, difficulty });
    for (const r of race.racers) {
      const body = KARTS[r.kart], driver = CHARACTERS.find(c => c.id === r.character.id);
      for (const key of ["speed","accel","grip"]) assert.equal(r.character[key], driver[key] * body[key]);
      assert.equal(r.boostScale, body.boost);
      assert.equal(r.chargeScale, body.charge);
      seen.add(r.kart);
    }
  }
  assert.equal(seen.size, Object.keys(KARTS).length);
});

test("a rival and a player driving the same build with identical controls stay identical every tick", () => {
  // Keep the default run small. Before publishing, exercise every real
  // driver/body pair as a bot and again as the human on all four levels.
  const builds = process.env.PAW_FULL_GRID === "1"
    ? CHARACTERS.flatMap((driver,i) => Object.keys(KARTS).map(kart => ({
      driver: driver.id, character: CHARACTERS[(i+1) % CHARACTERS.length].id, kart, sameKart:true
    }))) : [null];
  let pairs = 0;
  for (const difficulty of DIFFICULTIES) for (const rules of ["item","speed"]) for (const build of builds) {
    const options = { seed: 23, track: 32, difficulty, rules, ...build };
    const aiRace = new Race(options);
    const rival = build ? aiRace.racers.find(r=>r.character.id===build.driver) : aiRace.racers[6];
    assert(rival.id !== 0);
    if (build) assert.equal(rival.kart,build.kart);
    const userRace = new Race({ ...options, character: rival.character.id, kart: rival.kart }), user = userRace.player;
    const label = [difficulty,rules,rival.character.id,rival.kart].join("/");
    let controls;
    aiRace.aiControls = () => controls;
    for (const [race, car] of [[aiRace, rival], [userRace, user]]) {
      race.phase = "racing";
      race.pads = []; race.boxes = []; race.coins = [];
      car.lane = car.previousLane = 0;
      car.distance = car.previous = 80;
      for (const other of race.racers) if (other !== car) { other.rescue = 1000; other.distance = -400; }
    }
    for (let tick = 0; tick < 840; tick++) {
      // Change the gap to the inactive player in the AI race. This used to change the AI's top speed.
      aiRace.player.distance = rival.distance + (tick % 160 < 80 ? 250 : -250);
      const bend = userRace.track.curvature(user.distance);
      controls = { steer: tick < 80 ? 0 : -Math.sign(bend) * 0.8, drift: tick % 160 >= 28 && tick % 160 < 139,
        throttle: tick % 210 < 202, brake: false, assist: true };
      if (tick === 200) for (const [race,car] of [[aiRace,rival],[userRace,user]]) {
        race.startBoost(car, 1.3, "pad", 6);
        race.gain(car, 30);
        race.gainNitro(car, 42);
      }
      if (tick === 340 || tick === 370) for (const [race,car] of [[aiRace,rival],[userRace,user]]) {
        if (rules === "speed") {
          if (tick === 340) race.gainNitro(car, 240);
          assert(race.pressNitro(car), label);
        } else {
          car.item = tick === 340 ? "boost" : "shield";
          assert(race.useItem(car), label);
        }
      }
      aiRace.step(1 / 60, {});
      userRace.step(1 / 60, controls);
      for (const key of ["speed","distance","lane","steer","lateral","boost","drift","drifts","coins","special","nitro","nitroCharges","walls",
        "nitroUsed","nitroNext","nitroBurn","itemsUsed","shield","peakSpeed","lift"]) {
        if (rival[key] !== user[key] || !Number.isFinite(Number(user[key])))
          assert.fail(label + " frame " + tick + " " + key + " " + rival[key] + " / " + user[key]);
      }
    }
    pairs++;
  }
  assert.equal(pairs, builds.length * DIFFICULTIES.length * 2);
  console.log("Matched %d pairs for %d physics steps", pairs, pairs*840);
});
