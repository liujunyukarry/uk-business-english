// node tools/field-trials.mjs speed classic,steam4
// Every driver takes every starting slot once per track and kart. "trial"
// removes traffic, items and slipstream altogether. Use DIST to compare an
// archived build with the same seeds, starting times and measurement code.
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const [mode="speed",models=mode==="trial"?"classic,jet4,steam4":"classic,steam4",repeats="1"]=process.argv.slice(2);
const baseSeed=Number(process.env.SEED || "770");
assert(Number.isSafeInteger(baseSeed), "Expected a whole number seed");
assert(/^[1-9][0-9]*$/.test(repeats), "Expected a positive number of trials");
const src=process.env.DIST ? pathToFileURL(resolve(process.env.DIST,"race.js")) : new URL("../dist/race.js",import.meta.url);
const {CHARACTERS:drivers,KARTS,TRACKS,Race,fittedDriver}=await import(src);
assert(["trial","speed","item","rush"].includes(mode));
const solo=mode==="trial", dt=1/60, field=drivers.length;
const total=()=>drivers.map(({id})=>({id,count:0,seconds:0,wins:0,podium:0,rank:0}));
const overall=total();
const report=(model,rows)=>{
  const times=rows.map(x=>x.seconds/x.count);
  const spread=100*(Math.max(...times)/Math.min(...times)-1);
  console.log(mode,model,rows[0].count*(solo?field:1),"races","spread",spread.toFixed(3)+"%");
  console.table(rows.map((x,i)=>({
    id:x.id,n:x.count,mean:+times[i].toFixed(3),
    ...(!solo?{rank:+(x.rank/x.count).toFixed(3),wins:x.wins,
      winPct:+(100*x.wins/x.count).toFixed(2),podiumPct:+(100*x.podium/x.count).toFixed(2)}:{})
  })));
};
for(const kart of models.split(",")) {
  const k=KARTS[kart], rows=total();
  assert(k, "Unknown kart "+kart);
  for(let track=0;track<TRACKS.length;track++) {
    for(let round=0;round<field*Number(repeats);round++) {
      const r=new Race({track,kart,character:drivers[solo?round%field:0].id,
        difficulty:"master",format:solo?"trial":mode==="rush"?"rush":"single",
        rules:mode==="item"?"item":"speed",seed:baseSeed+track*17+133*(solo?Math.floor(round/field):round),
        sameKart:true,opponentKarts:Array(field-1).fill(kart)});
      if(!solo) for(const car of r.racers) {
        const d=drivers[((car.gridSlot??car.id)+round)%field];
        assert.equal(car.kart,kart);
        car.character=fittedDriver?fittedDriver(d,k):{...d,speed:d.speed*k.speed,accel:d.accel*k.accel,grip:d.grip*k.grip};
        car.name=d.name;
        if(car.id)car.aiLaunchAt=.15;
      }
      const p=r.player;
      while(r.phase!=="finished" && r.time<180) {
        const control=r.phase==="countdown"? {start:r.countdown<.16} :
          p.finish===null ? r.aiControls(p,r.track.curvature(p.distance),dt) : {};
        // The real finish screen opens after a timeout. Wait for the last
        // finisher in the lab, preserving every driver's actual finish time.
        r.finishWait=0;
        r.step(dt,control);
      }
      for(const car of r.racers) {
        assert(car.finish && car.lapTimes.length===r.laps, kart+" on "+track);
        const i=drivers.findIndex(d=>d.id===car.character.id), rank=r.rank(car);
        for(const row of [rows[i],overall[i]]) {
          row.count++;row.seconds+=car.finish;row.wins+=Number(rank===1);
          row.podium+=Number(rank<=3);row.rank+=rank;
        }
      }
    }
  }
  if(!solo) assert.equal(rows.reduce((n,x)=>n+x.wins,0),rows[0].count);
  report(kart,rows);
}
if(models.includes(","))report("all",overall);
