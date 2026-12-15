import test from "node:test";
import assert from "node:assert/strict";
import { Race, KARTS, CHARACTERS, DIFFICULTIES, DRAFT, TRACKS } from "../dist/race.js";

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
    // Match the actual input paths. A touch arrives between steps. The
    // rival makes its decision inside step(), as part of aiControls.
    let controls, tick;
    function buttons(race, car) {
      if (tick === 200) {
        race.startBoost(car, 1.3, "pad", 6);
        race.gain(car, 30);
        race.gainNitro(car, 42);
      }
      if (tick !== 340 && tick !== 370) return;
      if (rules === "speed") {
        if (tick === 340) race.gainNitro(car, 240);
        assert(race.pressNitro(car), label);
      } else {
        car.item = tick === 340 ? "boost" : "shield";
        assert(race.useItem(car), label);
      }
    }
    aiRace.aiControls = car => {
      if (car === rival) buttons(aiRace, car);
      return controls;
    };
    for (const [race, car] of [[aiRace, rival], [userRace, user]]) {
      race.phase = "racing";
      race.pads = []; race.boxes = []; race.coins = [];
      car.lane = car.previousLane = 0;
      car.distance = car.previous = 80;
      for (const other of race.racers) if (other !== car) { other.rescue = 1000; other.distance = -400; }
    }
    for (tick = 0; tick < 840; tick++) {
      // Change the gap to the inactive player in the AI race. This used to change the AI's top speed.
      aiRace.player.distance = rival.distance + (tick % 160 < 80 ? 250 : -250);
      const bend = userRace.track.curvature(user.distance);
      controls = { steer: tick < 80 ? 0 : -Math.sign(bend) * 0.8, drift: tick % 160 >= 28 && tick % 160 < 139,
        throttle: tick % 210 < 202, brake: false, assist: true };
      buttons(userRace, user);
      aiRace.step(1 / 60, {});
      userRace.step(1 / 60, controls);
      for (const key of ["speed","distance","lane","steer","lateral","boost","drift","drifts","coins","special","nitro","nitroCharges","walls",
        "nitroUsed","nitroNext","nitroBurn","itemsUsed","shield","peakSpeed","lift","braking"]) {
        if (rival[key] !== user[key] || !Number.isFinite(Number(user[key])))
          assert.fail(label + " frame " + tick + " " + key + " " + rival[key] + " / " + user[key]);
      }
    }
    pairs++;
  }
  assert.equal(pairs, builds.length * DIFFICULTIES.length * 2);
  console.log("Matched %d pairs for %d physics steps", pairs, pairs*840);
});

// Keep two active lanes. The rest of the field cannot collide, draft or
// influence item / ability decisions while under rescue.
function duel() {
  const race = new Race({track:33, seed:46, rules:"item", sameKart:true, character:"gold"});
  race.phase = "racing";
  race.boxes = []; race.coins = []; race.pads = []; race.springs = [];
  race.aiControls = () => ({});
  for (const car of race.racers.slice(2)) car.rescue = 1000;
  for (const car of race.racers.slice(0, 2)) {
    car.speed = 32;
    car.distance = 0;
    car.lane = 0;
  }
  return race;
}

test("the same press has the same duration on a human input edge and in a rival's decision", () => {
  const dt = 1 / 60;
  for (const action of ["star", "rocket", "special"]) {
    const race = duel();
    const player = race.player;
    // Separate copies remove even wall/vehicle and slipstream interactions.
    const twin = duel();
    for (const [r, car] of [[race, player], [twin, twin.racers[1]]]) {
      r.racers[1-car.id].rescue = 1000;
      car.character = player.character;
      car.item = action === "special" ? null : action;
      car.special = 100;
    }
    const press = (r, car) => action === "special" ? r.useSpecial(car) : r.useItem(car);
    const rival = twin.racers[1];
    assert(press(race, player));
    let first = true;
    twin.aiControls = car => {
      if (first && car === rival) {
        assert(press(twin, car));
        first = false;
      }
      return {};
    };
    for (let i = 0; i < 360; i++) {
      race.step(dt);
      twin.step(dt);
      for (const k of ["boost", "rocket", "star", "guard", "dashTimer", "special", "speed", "distance"])
        assert.equal(player[k], rival[k], action + " " + k + " at tick " + i);
    }
  }
});

test("draft eligibility uses both positions before movement, in either slot order", () => {
  for (const follower of [0, 1]) for (const [gap, eligible] of [[DRAFT.max-.1, true], [DRAFT.min-.1, false]]) {
    const race = duel();
    race.racers[1-follower].distance = gap;
    race.step(1/60);
    assert.equal(race.racers[follower].draft, eligible ? 1/60 : 0);
  }
});

test("both item draws see the completed pass at the same box row", () => {
  const race = duel(), seen = [];
  const [player, other] = race.racers;
  player.lane = -2; other.lane = 2;
  other.distance = -.1;
  other.speed = 50;
  for (const r of [player, other]) {
    race.boxes.push({id:r.id, distance:.4, lane:r.lane, cooldown:0, taken:new Float32Array(8)});
  }
  race.giveItem = r => { seen[r.id] = race.rank(r); };
  race.step(1/60);
  assert(other.distance > player.distance);
  assert.deepEqual(seen, [2, 1]);
});

test("a photo finish within a tick announces the same order as the result screen", () => {
  for (const winner of [0, 1]) {
    const race = duel();
    for (const car of race.racers.slice(0, 2)) {
      car.distance = race.track.length * race.laps - (car.id === winner ? .08 : .32);
      car.lane = car.id ? 2 : -2;
    }
    race.step(1/60);
    const finish = race.events.filter(e => e.type === "finish");
    assert.deepEqual(race.finishes, [winner, 1-winner]);
    assert.deepEqual(finish.map(e => [e.racer, e.rank]), [[winner, 1], [1-winner, 2]]);
    for (const e of finish) assert.equal(e.rank, race.rank(race.racers[e.racer]));
  }
});

// Let the normal motion finish a few centimetres before the line and
// separate a pair of touching karts in the longitudinal direction.
test("a rear bump that crosses the line records each lap once, including a shared finish tick", () => {
  const dt = 1/60;
  for (const id of [0, 1]) for (const lap of [1, 2, 3]) {
    const race = duel(), driver = race.racers[id], behind = race.racers[1-id];
    const line = race.track.length * lap;
    race.time = 43;
    for (const r of [driver, behind]) r.lapTimes = [17, 36].slice(0, lap-1);
    driver.distance = line - .62;
    behind.distance = driver.distance - 1.85;
    if (lap === 3) {
      // A car in the other lane crosses earlier under its own power.
      Object.assign(race.racers[2], {
        rescue: 0, speed: 32, distance: line - .19, lane: -4.5, lapTimes: [17, 36],
      });
    }
    race.step(dt);
    assert(driver.distance > line);
    assert.equal(driver.lapTimes.length, lap);
    assert.equal(driver.lapTimes.at(-1), race.time);
    if (lap < 3) {
      const splits = race.events.filter(e => e.type === "lap" && e.racer === id);
      assert.deepEqual(splits.map(e => e.lap), [lap+1]);
    } else {
      assert.equal(driver.finish, race.time);
      assert(race.racers[2].finish < driver.finish);
      assert.deepEqual(race.finishes, [2, id]);
      assert.deepEqual(race.events.filter(e => e.type === "finish").map(e => [e.racer, e.rank]), [[2,1], [id,2]]);
    }
    race.step(dt);
    assert.equal(driver.lapTimes.length, lap);
    assert(!race.events.some(e => e.racer === id && (e.type === "lap" || e.type === "finish")));
  }
});

test("being pushed back over a split cannot award the same lap twice", () => {
  for (const id of [0, 1]) for (const lap of [1, 2]) {
    const race = duel(), r = race.racers[id], line = race.track.length * lap;
    race.time = 43;
    for (const car of race.racers.slice(0, 2)) car.lapTimes = [17].slice(0, lap-1);
    r.distance = line - .51;
    race.racers[1-id].distance = r.distance + 1.85;
    race.step(1/60);
    assert(r.distance < line);
    assert(race.events.some(e => e.racer === id && e.type === "lap" && e.lap === lap+1));
    const splits = [...r.lapTimes];
    assert.equal(splits.length, lap);
    race.step(1/60);
    assert(r.distance > line);
    assert.deepEqual(r.lapTimes, splits);
    assert(!race.events.some(e => e.racer === id && e.type === "lap"));
  }
});

// Replay a real CPU driver's steering, throttle, drift and nitro presses
// through the player controls on the same course. Exclude traffic but leave
// the countdown, pads, spring plates, landings and lap crossings untouched.
test("a real rival's commands reproduce the same drive from launch to finish", () => {
  const courses = process.env.PAW_FULL_GRID === "1" ? TRACKS.map((_, i) => i) : [33];
  const karts = Object.keys(KARTS), dt = 1/60;
  let steps = 0, pads = 0, rings = 0, bottles = 0, runs = 0;
  for (const track of courses) for (const format of ["single", "rush"]) {
    const driver = (track + Math.floor(track/8)) % CHARACTERS.length;
    const character = CHARACTERS[driver].id;
    const kart = karts[(track*7 + (format === "rush" ? 11 : 0)) % karts.length];
    const options = {track, format, rules:"speed", seed:9087+track, kart, difficulty:"master", sameKart:true};
    const cpu = new Race({...options, character:CHARACTERS[(driver+1) % CHARACTERS.length].id});
    const human = new Race({...options, character});
    const rival = cpu.racers.find(p => p.character.id === character);
    const player = human.player, label = [track, format, character, kart].join("/");
    assert(rival.id !== 0);
    assert.equal(rival.kart, player.kart);
    player.distance = player.previous = rival.distance;
    player.lane = player.previousLane = rival.lane;
    rival.aiLaunchAt = .15;
    for (const race of [cpu, human]) for (const car of race.racers)
      if (car !== rival && car !== player) car.rescue = 1000;
    let controls, pressed;
    const think = cpu.aiControls.bind(cpu), press = cpu.pressNitro.bind(cpu);
    cpu.aiControls = (...args) => (controls = think(...args));
    cpu.pressNitro = car => {
      pressed = true;
      return press(car);
    };
    for (let tick = 0; rival.finish === null && tick < 10800; tick++) {
      controls = null;
      pressed = false;
      const launch = cpu.phase === "countdown" && cpu.countdown - dt <= rival.aiLaunchAt;
      cpu.step(dt);
      if (pressed) assert(human.pressNitro(), label);
      human.step(dt, controls || {start:launch});
      for (const event of human.events) if (event.type === "pad") pads++;
      for (const key of ["speed","distance","lane","steer","lateral","drift","boost","nitro",
        "nitroCharges","nitroNext","nitroBurn","walls","lift","springBoosts","finish"]) {
        if (player[key] !== rival[key]) assert.fail(label + " step " + tick + " " + key + " " + player[key] + " / " + rival[key]);
      }
      steps++;
    }
    assert(player.finish !== null, label);
    assert.deepEqual(player.lapTimes, rival.lapTimes, label);
    assert.equal(player.lapTimes.length, human.laps);
    assert.equal(player.nitroUsed, rival.nitroUsed);
    rings += player.springBoosts;
    bottles += player.nitroUsed;
    runs++;
  }
  assert(pads && rings && bottles);
  console.log("Matched %d complete drives for %d steps including %d pads, %d rings and %d nitros", runs, steps, pads, rings, bottles);
});

test("the brake control and a manual throttle lift slow the same kart by exactly the same amount", () => {
  const race = () => {
    const sim = new Race({ track:33, rules:"speed", format:"trial", seed:7 });
    sim.phase = "racing";
    sim.player.speed = 34;
    sim.pads = [];
    return sim;
  };
  const automatic = race(), manual = race();
  for (let n = 0; n < 56; n++) {
    const brake = n > 5 && n < 21;
    automatic.step(1/60, { throttle:true, brake });
    manual.step(1/60, { throttle:!brake });
    for (const p of [automatic.player,manual.player]) assert.equal(p.braking,brake);
    assert.equal(automatic.player.distance, manual.player.distance);
    assert.equal(automatic.player.speed, manual.player.speed);
    if (n === 20) assert(automatic.player.speed < 20);
  }
  assert(automatic.player.speed > 24);
});
