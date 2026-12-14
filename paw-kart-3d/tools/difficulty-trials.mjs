// Full speed races on the starter model. Keep a fixed reference pilot and
// the same initial grid at every level so the comparison isolates driving.
import assert from "node:assert/strict";
import { DIFFICULTIES, TRACKS, Race, clamp, cornerPush } from "../dist/race.js";

const dt = 1 / 60;
function pilot(race) {
  if (race.phase === "countdown") return {start:race.countdown < .16};
  const p = race.player;
  if (p.finish !== null) return {};
  const curve = race.track.curvature(p.distance + 4);
  let steer = clamp(-cornerPush(curve,p.speed,p.drifting) / (7.8*p.character.grip) - p.lane*.18,-1,1);
  if (Math.abs(curve) > .012) steer = -Math.sign(curve);
  if (p.nitroCharges && p.boost < .22 && !p.nitroNext && Math.abs(race.track.curvature(p.distance + 25)) < .012)
    race.pressNitro();
  return {steer:Math.abs(steer)<.15 ? 0 : steer, assist:true, autoDrift:true};
}

const rows = DIFFICULTIES.map(difficulty=>({difficulty, count:0, bestRival:0, field:0, drifts:0, nitro:0, rings:0, walls:0}));
for (let track = 0; track < TRACKS.length; track++) for (const seed of [137,3071]) {
  let grid;
  for (const row of rows) {
    const race = new Race({track, difficulty:row.difficulty, rules:"speed", seed:seed+track*17, sameKart:true});
    const start = race.racers.map(r=>[r.name,r.gridSlot,r.kart]);
    grid ??= start;
    assert.deepEqual(start,grid);
    assert(race.racers.every(r=>r.kart==="classic"));
    while (race.phase !== "finished" && race.time < 180) {
      race.finishWait = 0;
      race.step(dt, pilot(race));
    }
    const opponents = race.racers.slice(1);
    assert(race.racers.every(r=>r.finish && r.lapTimes.length===3));
    row.count++;
    row.bestRival += Math.min(...opponents.map(r=>r.finish));
    for (const r of opponents) {
      row.field += r.finish;
      row.drifts += r.drifts;
      row.nitro += r.nitroUsed;
      row.rings += r.springBoosts;
      row.walls += r.walls;
    }
  }
}
for (const row of rows) {
  row.bestRival = +(row.bestRival / row.count).toFixed(3);
  for (const k of ["field","drifts","nitro","rings","walls"]) row[k] = +(row[k] / (row.count*7)).toFixed(3);
}
console.table(rows);
