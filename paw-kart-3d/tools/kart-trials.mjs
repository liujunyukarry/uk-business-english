// Reproducible cross-track benchmark. All entrants use the same driver,
// start timing, steering policy, physics, seed and three-lap trial rules.
import assert from "node:assert/strict";
import { KARTS, Race, SERIES, TRACKS } from "../dist/race.js";

function time(kart,track) {
  const race = new Race({ kart, track, character:"gold", format:"trial", difficulty:"master", seed:770 });
  const p = race.player;
  while (race.phase !== "finished" && race.time < 240) {
    const controls = race.phase === "countdown" ? { start: race.countdown < .16 } :
      race.aiControls(p,race.track.curvature(p.distance),1/60);
    race.step(1/60,controls);
  }
  assert(p.finish && p.lapTimes.length === 3, kart+" on "+track);
  return p.finish;
}
const csv = process.argv.includes("--csv");
if (csv) console.log("车系,赛道,基础型秒,运动型秒,竞赛型秒,旗舰型秒,旗舰型较基础型节省秒");
for (const family of SERIES) {
  const models = Object.values(KARTS).filter(k => k.series === family.id);
  const runs = models.map(k => TRACKS.map((_,i) => time(k.id,i)));
  const means = runs.map(r => r.reduce((s,t) => s+t,0)/r.length);
  const wins = runs[3].filter((t,i) => t < runs[0][i]).length;
  if (csv) {
    for (const [i,track] of TRACKS.entries()) {
      const row = runs.map(r => r[i]);
      console.log([family.name,track.name,...row.map(t => t.toFixed(3)),(row[0]-row[3]).toFixed(3)].join(","));
    }
  } else console.log(family.name, ...means.map(t => t.toFixed(3)), (100*(1-means[3]/means[0])).toFixed(2)+"%", wins+"/"+TRACKS.length);
  assert(means.every((t,i) => !i || t < means[i-1]),family.name+" average time regressed");
}
