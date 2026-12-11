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
  for (const difficulty of DIFFICULTIES) for (const rules of ["item","speed"]) {
    const options = { seed: 23, track: 32, difficulty, rules };
    const aiRace = new Race(options), rival = aiRace.racers[6];
    const userRace = new Race({ ...options, character: rival.character.id, kart: rival.kart }), user = userRace.player;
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
      aiRace.step(1 / 60, {});
      userRace.step(1 / 60, controls);
      for (const key of ["speed","distance","lane","steer","lateral","boost","drift","drifts","coins","special","nitro","nitroCharges","walls"]) {
        assert.equal(rival[key], user[key], difficulty + "/" + rules + " frame " + tick + " " + key);
      }
    }
  }
});
