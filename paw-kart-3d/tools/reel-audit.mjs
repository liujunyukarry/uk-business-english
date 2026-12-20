// Re-run the published two-thumb drives through the actual physics and
// recording path. Run after changes to the tape or to the challenge rules.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Race, TRACKS } from "../dist/race.js";
import { CHALLENGE_RACE } from "../dist/trial.js";
import { RaceTape, duelWindow } from "../dist/race-tape.js";

const ms = t => Math.floor(t * 1000 + 1e-7);
let samples = 0, rivals = 0, passes = 0, closest = 0;
const tracks = process.argv.length > 2 ? process.argv.slice(2).map(Number) : TRACKS.map((_, i) => i);

for (const track of tracks) {
  const ref = JSON.parse(readFileSync(new URL("../docs/qa-2.19/replays/" + track + ".json", import.meta.url)));
  const race = new Race({ ...CHALLENGE_RACE, track }), tape = new RaceTape(race);
  let cursor = 0, steer = 0, drift = false;
  const pose = {};
  while (race.player.finish === null && race.time < 180) {
    let nitro = false;
    if (race.phase === "countdown") {
      // The demonstration holds drift just before GO, at the same point
      // on every course. Its public playback clock starts at GO.
      drift = race.countdown < .146;
    } else if (ref.keys[cursor] && ms(race.time) >= ref.keys[cursor][0]) {
      [, steer, drift, nitro] = ref.keys[cursor++];
    }
    if (nitro) assert.ok(race.pressNitro(), ref.name + " at " + race.time);
    race.step(1/60, { throttle: true, assist: true, autoDrift: true, steer,
      drift: !!drift, start: !!(steer || drift || nitro) });
    tape.capture(race);
    if (tape.end !== race.time || race.phase === "countdown") continue;
    // The last sample can be a partial interval. Check all cars there too.
    for (const r of race.racers) {
      tape.pose(race.time, r.id, pose);
      for (const key of ["distance", "lane", "speed", "lift", "steer"]) {
        assert.equal(pose[key], Math.fround(r[key]), ref.name + " " + key);
      }
      assert.equal(pose.drifting, !!r.drifting);
      assert.equal(pose.boost > 0, r.boost > 0);
      samples++;
    }
  }
  assert.deepEqual(race.player.lapTimes.map(ms), ref.laps, ref.name);
  for (let id = 1; id < race.racers.length; id++) {
    const { pair, start, end, mark } = duelWindow(tape, race, id);
    assert.ok(pair && mark && start <= mark.at && mark.at <= end);
    assert.equal(end, Math.min(race.player.finish, race.racers[id].finish ?? Infinity));
    rivals++;
    if (mark.passed) {
      const gap = t => tape.pose(t, 0).distance - tape.pose(t, id).distance;
      assert.equal(Math.sign(gap(mark.at)), mark.passed);
      assert.ok(gap(mark.at - 1/15) * mark.passed < .001);
      passes++;
    } else closest++;
  }
  console.log(track, ref.name, race.player.lapTimes.map(ms).join("/"), tape.count);
}
console.log("PASS", { tracks: tracks.length, samples, rivals, passes, closest });
