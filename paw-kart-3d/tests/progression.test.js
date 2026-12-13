import assert from "node:assert/strict";
import test from "node:test";
import { KARTS, GARAGE_TIERS, garageLegacy, racesLeft, newlyEarned } from "../dist/garage.js";
import { Race } from "../dist/race.js";

test("one or two new models per finish; each family starts at the base, with no gap through finish 20",()=>{
  const save = {races:0,legacySeries:garageLegacy(null)};
  const owned = () => Object.values(KARTS).filter(k=>!racesLeft(k,save));
  assert.deepEqual(owned().map(k=>k.id),["classic"]);
  for (let n=1;n<=20;n++) {
    const before = owned();
    save.races++;
    const rewards = newlyEarned(save);
    assert(rewards.length>=1 && rewards.length<=2);
    assert.deepEqual(owned().filter(k=>!before.includes(k)),rewards);
    for (const k of rewards) assert(k.edition===1 || before.some(p=>p.series===k.series && p.edition===k.edition-1));
    assert.equal(garageLegacy(save),0);
  }
  assert.equal(owned().length,32);
  save.races++;
  assert.deepEqual(newlyEarned(save),[]);
});

test("pre-2.18 cars stay owned, migration never expands after a reload, open garages stay open",()=>{
  for (let races=0;races<=20;races++) {
    const save = {races,legacySeries:garageLegacy({races})};
    for(const k of Object.values(KARTS)) {
      const old = GARAGE_TIERS.find(t=>t.series===k.series).races<=races;
      assert.equal(!racesLeft(k,save),old,k.name);
      assert.equal(racesLeft(k,{...save,openGarage:true}),0);
    }
    save.races++;
    assert.equal(garageLegacy(save),save.legacySeries);
    assert(newlyEarned(save).every(k=>k.races===races+1));
  }
});

test("every edition increases actual speed, acceleration, boost seconds and charge at equal input",()=>{
  for (const s of GARAGE_TIERS) {
    let last;
    for (const k of Object.values(KARTS).filter(k=>k.series===s.series)) {
      const race = new Race({kart:k.id,format:"trial",seed:317});
      const p = race.player;
      race.phase="racing";
      race.track.curvature=()=>0;
      race.pads=[];
      for(let tick=0;tick<360;tick++){
        race.step(1/60,{throttle:true});
        if (tick===30) p.sampleSpeed=p.speed;
      }
      race.gainNitro(p,40);
      race.startBoost(p,2,"nitro",0);
      const sample = [p.sampleSpeed,p.speed,p.boost,p.nitro,p.character.grip];
      if(last) sample.forEach((v,i)=>assert(v>last[i],k.id+" on metric "+i));
      last=sample;
    }
  }
});

test("difficulty chooses real editions, old cup rosters survive revised draw weights",()=>{
  const grid = ["classic4","classic3","puff4","puff3","puff","classic2","classic"];
  for(const [difficulty,limit] of [["easy",2],["normal",3],["hard",4],["master",4]]){
    for(let seed=1;seed<20;seed++){
      const race = new Race({seed,difficulty});
      for(const r of race.racers.slice(1)) assert(KARTS[r.kart].edition<=limit);
    }
    assert.deepEqual(new Race({difficulty,opponentKarts:grid}).racers.slice(1).map(r=>r.kart),grid);
  }
});
