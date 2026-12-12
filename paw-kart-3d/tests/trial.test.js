import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Race, Track, TRACKS, CUT, NITRO_RULES } from "../dist/race.js";
import { TrialRecorder, TRIAL_TARGETS, readGhost, ghostKey, medalFor, deltaLabel } from "../dist/trial.js";

test("all 48 demonstrations are continuous, beat their track's gold and can be sampled across lap boundaries", () => {
  assert.equal(TRIAL_TARGETS.length, TRACKS.length);
  const keys = new Set();
  for (let i = 0; i < TRACKS.length; i++) {
    const track = new Track(i);
    const raw = readFileSync(new URL("../dist/assets/lines/" + track.config.id + ".json", import.meta.url), "utf8");
    const time = JSON.parse(raw).time;
    const trace = readGhost(raw, track, time);
    assert(trace);
    keys.add(ghostKey(track));
    assert.equal(medalFor(i,time), 0);
    const [a,b,c] = TRIAL_TARGETS[i];
    assert(a < b && b < c);
    for (const [j,x] of [a,b,c,c+1].entries()) assert.equal(medalFor(i,x), j < 3 ? j : -1);
    assert.equal(medalFor(i,null),-1);
    assert.equal(trace.crossing(0),0);
    assert.equal(trace.crossing(Infinity),time);
    for (const [j,t] of trace.laps.entries()) {
      const d = track.length * (j+1);
      assert(Math.abs(trace.crossing(d)-t)<.025);
      assert(Math.abs(trace.pose(t).d-d)<.7);
    }
    for (let t=.1; t<time; t+=.065) {
      const p=trace.pose(t);
      assert(p.lift>=0 && p.lift<=2.16);
      assert(Math.abs(p.lane)<track.width/2+1.2);
      assert(Math.abs(trace.crossing(p.d)-t)<.11);
    }
  }
  assert.equal(keys.size,TRACKS.length);
});

test("one standing start, no draft, no opponents, no finish wait and a round trip of the actual three-lap trial", () => {
  const r = new Race({format:"trial",track:45,seed:22}), recorder = new TrialRecorder();
  assert.equal(r.rules,"speed");
  assert.equal(r.racers.length,1);
  assert.equal(r.player.distance,0);
  assert.equal(r.boxes.length + r.coins.length, 0);
  while (r.phase !== "finished" && r.time < 200) {
    r.step(1/60,{throttle:r.time>1});
    recorder.capture(r);
  }
  const p=r.player;
  assert.equal(p.lapTimes.length,3);
  assert.equal(p.finish,p.lapTimes[2]);
  assert(r.time-p.finish<.017);
  assert.equal(p.drafts,0);
  const raw=recorder.pack(r);
  const trace=readGhost(raw,r.track,p.finish);
  assert(trace && raw.length<10000);
  assert.equal(trace.pose(.8).d,0);
  assert(trace.crossing(1)>1);
  assert.deepEqual(trace.laps,p.lapTimes);
  assert.equal(readGhost(raw,new Track(0),p.finish),null);
  assert.equal(readGhost(raw,r.track,p.finish-.01),null);
  assert.equal(readGhost(raw.slice(0,-1),r.track,p.finish),null);
  const obj=JSON.parse(raw);
  obj.path="!";
  assert.equal(readGhost(JSON.stringify(obj),r.track,p.finish),null);
  assert.equal(deltaLabel(-.23),"−0.230");
  assert.equal(deltaLabel(0),"±0.000");
  assert.equal(deltaLabel(1.2),"+1.200");
});

test("very long or interrupted runs cannot allocate unbounded storage or overwrite a ghost with a partial trace", () => {
  const r = new Race({format:"trial"}), rec = new TrialRecorder();
  assert.equal(rec.pack(r), null);
  r.time=305;
  rec.capture(r);
  assert.equal(rec.data,null);
  r.player.finish=306;
  assert.equal(rec.pack(r),null);
});

test("two-lap rush gives everyone exactly one initial tank and the same 6 s refill independent of chassis", () => {
  const r = new Race({format:"rush",difficulty:"master",seed:11});
  assert.equal(r.rules,"speed");
  assert.equal(r.laps,2);
  assert.equal(r.racers.length,8);
  assert(r.racers.every(p=>p.nitroCharges===1));
  r.phase="racing";
  r.aiControls=()=>({throttle:false});
  for (const p of r.racers) assert(r.useNitro(p));
  for (let i=0;i<359;i++) r.step(1/60,{throttle:false});
  assert(r.racers.every(p=>p.nitroCharges===0));
  r.step(1/60,{throttle:false});
  assert(r.racers.every(p=>p.nitroCharges===1 && p.nitro<1e-6));
  for (let i=0;i<750;i++) r.step(1/60,{throttle:false});
  assert(r.racers.every(p=>p.nitroCharges===NITRO_RULES.max && p.nitro===0));
  const other=new Race({rules:"speed",format:"cup"});
  other.phase="racing";
  for(let i=0;i<361;i++) other.step(1/60,{throttle:false});
  assert.equal(other.player.nitro,0);
});

test("countersteer rewards the same earned bend for humans and bots, but no straight, gifted or interrupted slide", () => {
  const race=new Race({rules:"speed",difficulty:"master",seed:33});
  for(const p of race.racers) {
    Object.assign(p,{speed:31,steer:-1,lateral:-5,drifting:true,driftDirection:-1});
    for(let i=0;i<22;i++) race.playerDrift(p,-1,true,.016,true,{},1/60);
    assert(race.canCut(p));
    const before=p.nitro;
    race.playerDrift(p,1,false,.01,true,{},1/60);
    assert.equal(p.cuts,1);
    assert.equal(p.drifting,false);
    assert.equal(p.boost,CUT.mini*p.boostScale);
    assert(Math.abs(p.nitro-before-CUT.reserve*p.chargeScale)<1e-7);
    assert(Math.abs(p.lateral)<3);
    assert.equal(p.turnTime,0);
  }
  for (const extra of [{giftedDrift:true},{wallCooldown:.2},{stun:.2},{turnTime:0},{speed:14},{lane:10}]) {
    Object.assign(race.player,{giftedDrift:false,wallCooldown:0,stun:0,drift:.44,drifting:true,turnTime:.5,speed:29,lane:0},extra);
    assert.equal(race.canCut(race.player),false);
  }
});
test("defence signals ignore protected and expired hazards, respect roulettes and actually require two presses", () => {
  const r=new Race(),p=r.player;
  r.phase="racing";
  Object.assign(p,{item:"banana",item2:"shield",roulette2:.3,speed:33,distance:6});
  r.projectiles.push({id:5,owner:1,target:0,distance:r.track.length-21,life:6});
  assert.equal(r.threat().action,"");
  p.roulette2=0;
  assert.equal(r.threat().action,"swap");
  assert.equal(r.threat().kind,"shell");
  assert.equal(p.shield,0);
  r.meteors.push({id:6,owner:2,target:0,t:.5});
  assert.equal(r.threat().kind,"meteor");
  assert(r.swapItems());
  assert.equal(r.threat().action,"use");
  assert.equal(p.itemsUsed,0);
  assert(r.useItem());
  assert.equal(r.threat(),null);
  assert.equal(p.item,"banana");
  assert.equal(r.hit(p,2),false);
  assert.equal(p.shield,0);
  r.meteors=[];
  r.projectiles[0].life=.05;
  assert.equal(r.threat(),null);
});
test("a master driver sees the same cues, must react, swap and spend a real item to defend", () => {
  const r=new Race({difficulty:"master"}),bot=r.racers[1];
  r.phase="racing";
  r.meteors=[{id:4,t:.89,target:bot.id}];
  Object.assign(bot,{item:"boost",item2:"shield"});
  assert(r.defend(bot));
  assert.equal(bot.item,"boost");
  r.time=.42;
  r.defend(bot);
  assert.equal(bot.shield,0);
  assert.equal(bot.item,"boost");
  r.time=.44;
  r.defend(bot);
  assert.equal(bot.item,"shield");
  assert.equal(bot.shield,0);
  r.time=.69;
  r.defend(bot);
  assert.equal(bot.shield,6);
  assert.equal(bot.itemsUsed,1);
  assert.equal(bot.item,"boost");
  assert.equal(bot.item2,null);
});
