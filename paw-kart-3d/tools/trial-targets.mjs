// Recalibrate after physics/route changes. All three racing lines use an
// unmodified starter kart, a normal throttle and the real three-lap trial.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { TrialRecorder, readGhost, TRIAL_TARGETS, medalFor } from "../dist/trial.js";
import { Race, TRACKS } from "../dist/race.js";

const dir = new URL("../dist/assets/lines/", import.meta.url);
const verify = process.argv.includes("--check");
if (!verify) mkdirSync(dir, { recursive: true });
function run(track, line) {
  const recorder = new TrialRecorder();
  const race = new Race({ track, format: "trial", difficulty: "master", seed: line === 3 ? 265 : 770 });
  const p = race.player;
  while (race.phase !== "finished" && race.time < 240) {
    let input = { start: race.countdown < .16 };
    if (race.phase === "racing" && line > 0) {
      if (line === 1) {
        const curve = race.track.curvature(p.distance + 6);
        const steer = Math.abs(curve) > .009 ? -Math.sign(curve) : Math.abs(p.lane) > 2 ? -Math.sign(p.lane) : 0;
        input = { assist: true, autoDrift: true, steer };
        if (p.nitroCharges && p.boost < .15 && Math.abs(curve) < .009) race.useNitro();
      } else input = race.aiControls(p, race.track.curvature(p.distance), 1 / 60);
    }
    race.step(1 / 60, input);
    recorder.capture(race);
  }
  if (!p.finish) throw new Error("Unfinished trial on " + track);
  const raw = recorder.pack(race);
  if (!readGhost(raw, race.track, p.finish)) throw new Error("Invalid demo " + track);
  return { time: p.finish, raw };
}
for (const [id, track] of TRACKS.entries()) {
  const idle = run(id, 0).time;
  const fastest = [1,2,3].map(line => run(id,line)).sort((a,b) => a.time - b.time)[0];
  const path = new URL(track.id + ".json", dir);
  const best = fastest.time;
  if (verify) {
    // Published targets may stay unchanged across a handling update. The
    // replay must still be attainable with this build and keep its medal.
    assert.equal(readFileSync(path, "utf8").trim() === fastest.raw, true, "Stale recording: " + track.id);
    assert.equal(medalFor(id,best), 0, "Starter kart no longer reaches gold: " + track.id);
    assert(idle > TRIAL_TARGETS[id][2], "Hands-off podium: " + track.id);
    continue;
  }
  writeFileSync(path, fastest.raw + "\n");
  // Keep the gold reachable on a phone while requiring active driving.
  const gold = Math.ceil(best * 1.065);
  const bronze = Math.floor(idle * .965);
  const silver = Math.round(gold + .48 * (bronze - gold));
  if (gold >= silver || silver >= bronze) throw new Error("Review course " + id);
  console.log("  [" + [gold, silver, bronze].join(", ") + "], // " + track.name);
}
if (verify) console.log("Reproduced", TRACKS.length, "starter-kart gold recordings.");
