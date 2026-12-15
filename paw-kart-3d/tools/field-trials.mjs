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
// Optional read-only audit. Sample charge lockouts at 10 Hz and record the
// exact field position of each successful special. The check below compares
// the counters with the unmodified race record before reporting results.
const audit = process.env.PAW_SKILLS === "1";
if (audit) assert(mode === "item", "Skills are available in item races only");
function skillReport() {
  return drivers.map(({id}) => ({
    id, races:0, uses:0, fromLead:0, ready:0, blocked:0, leadBlocked:0,
    fullAtFinish:0, lap3Lead:0, retained:0,
  }));
}
const summary = skillReport();
function watchSkills(race) {
  const records = race.racers.map(car => summary.find(x => x.id === car.character.id));
  const before = records.map(x => x.uses);
  const finalLead = new Set();
  const fire = race.useSpecial;
  race.useSpecial = function(car = this.player) {
    const lead = this.rank(car) === 1, row = records[car.id];
    const used = fire.call(this,car);
    if (used) { row.uses++; if (lead) row.fromLead++; }
    return used;
  };
  let clock = 0;
  return {
    sample() {
      if(race.phase !== "racing")return;
      if((clock++ % 6) !== 0)return;
      for (const car of race.racers) {
        if (car.finish!==null || car.special<100 || car.rescue>0) continue;
        const row = records[car.id];
        row.ready++;
        if(race.specialWasted(car)) {
          row.blocked++;
          if(race.rank(car)===1)row.leadBlocked++;
        }
      }
    },
    line() {
      if (finalLead.size) return;
      const leader=race.racers.find(car=>car.lapTimes.length===2);
      if(leader) {
        const first = race.racers.filter(c=>c.lapTimes.length>=2).sort((a,b)=>a.lapTimes[1]-b.lapTimes[1])[0];
        finalLead.add(first.id);
      }
    },
    finish(car, rank) {
      const row=records[car.id];
      assert.equal(row.uses-before[car.id],car.specialsUsed);
      row.races++;
      if (car.special>=100) row.fullAtFinish++;
      if (finalLead.has(car.id)) { row.lap3Lead++; if (rank===1) row.retained++; }
    },
  };
}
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
      const p=r.player, usage=audit?watchSkills(r):null;
      while(r.phase!=="finished" && r.time<180) {
        usage?.sample();
        const control=r.phase==="countdown"? {start:r.countdown<.16} :
          p.finish===null ? r.aiControls(p,r.track.curvature(p.distance),dt) : {};
        // The real finish screen opens after a timeout. Wait for the last
        // finisher in the lab, preserving every driver's actual finish time.
        r.finishWait=0;
        r.step(dt,control);
        usage?.line();
      }
      for(const car of r.racers) {
        assert(car.finish && car.lapTimes.length===r.laps, kart+" on "+track);
        const i=drivers.findIndex(d=>d.id===car.character.id), rank=r.rank(car);
        usage?.finish(car, rank);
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

if (audit) {
  assert.equal(summary.reduce((sum, x) => sum + x.lap3Lead, 0), overall[0].count);
  console.log("Skill audit", JSON.stringify(summary));
  console.table(summary.map(x => ({
    driver:x.id, starts:x.races, uses:x.uses, fromLead:x.fromLead,
    fullAtFinish:x.fullAtFinish, waitSeconds:+(x.ready/10/x.races).toFixed(2),
    blockedSeconds:+(x.blocked/10/x.races).toFixed(2),
    blockedInLeadSeconds:+(x.leadBlocked/10/x.races).toFixed(2),
    leadingIntoFinalLap:x.lap3Lead, heldToFinish:x.retained,
  })));
}
