import test from "node:test";
import assert from "node:assert/strict";
import { Race, KARTS, CHARACTERS, DIFFICULTIES, Track, TRACKS, START_GRID, straightSpec, NITRO_RULES } from "../dist/race.js";

test("one-make grids use the player's exact edition across classes, without a level penalty or a new random launch", () => {
  for (const difficulty of DIFFICULTIES) for (const rules of ["speed","item"]) {
    const opts = { kart:"steam4", seed:17, difficulty, rules };
    const mixed = new Race(opts), race = new Race({ ...opts, sameKart:true, opponentKarts:Array(7).fill("classic") });
    for(const r of race.racers) {
      assert.equal(r.kart, "steam4");
      const normal = mixed.racers[r.id], driver = CHARACTERS.find(c=>c.id===r.character.id);
      assert.equal(r.aiLaunchAt, normal.aiLaunchAt);
      assert.equal(r.gridSlot, normal.gridSlot);
      assert.equal(r.character.speed, driver.speed * KARTS.steam4.speed);
      assert.equal(r.boostScale, KARTS.steam4.boost);
      assert.equal(r.chargeScale, KARTS.steam4.charge);
    }
    assert(mixed.racers.some(r=>r.kart!=="steam4"));
  }
  const trial = new Race({format:"trial",sameKart:true});
  assert.equal(trial.sameKart,false);
  assert.equal(trial.player.distance,0);
});

test("starting places are separate from driver IDs and every kart can draw every place", () => {
  const bags = CHARACTERS.map(()=>new Set());
  for(let seed=1;seed<=96;seed++){
    const race = new Race({seed});
    assert.equal(new Set(race.racers.map(r=>r.gridSlot)).size,8);
    for(const r of race.racers){
      assert.deepEqual([r.previous,r.previousLane],START_GRID[r.gridSlot]);
      bags[r.id].add(r.gridSlot);
      for(const o of race.racers) if(r!==o) assert(Math.hypot(r.lane-o.lane,r.distance-o.distance)>=4);
    }
  }
  assert(bags.every(b=>b.size===8));
});

test("the fitted garage speed and 0–100 figures match an actual standing start",()=>{
  const speeds=CHARACTERS.map(c=>c.speed);
  assert(Math.max(...speeds)/Math.min(...speeds) < 1.008);
  for(const driver of CHARACTERS) for(const k of Object.values(KARTS)){
    const spec = straightSpec(driver,k);
    const race=new Race({seed:9,kart:k.id,character:driver.id,format:"trial"}), p=race.player;
    race.track.curvature=()=>0;
    race.springs=[]; race.pads=[]; race.phase="racing";
    let t=0;
    while(race.time<8) {
      race.step(1/60);
      if(!t && p.speed*3.6>=100) t=race.time;
    }
    assert(Math.abs(t-spec.sprint)<1/60+1e-7);
    assert(Math.abs(p.speed*3.6-spec.top)<.002);
    assert.equal(p.character.grip,spec.grip);
  }
});

function straight() {
  const race=new Race({seed:6,rules:"speed",sameKart:true,kart:"jet4"});
  race.phase="racing";
  race.track.curvature=()=>0;
  race.springs=[]; race.pads=[];
  race.aiControls=()=>({});
  for(const [i,r] of race.racers.entries()){
    r.nitroCharges=2;
    r.distance = r.previous = i*80;
    r.lane = r.previousLane = 0;
    r.speed=30;
  }
  return race;
}
test("chaining is cancellable, costs one actual bottle per ignition, carries across pads and works for every slot",()=>{
  const r=straight(), p=r.player;
  for(const car of r.racers){
    assert(r.pressNitro(car));
    assert.equal(car.nitroUsed,1);
    const speed=car.speed;
    assert(r.pressNitro(car));
    assert(car.nitroNext);
    assert.equal(car.nitroCharges,1);
    assert.equal(car.speed,speed);
  }
  assert(r.pressNitro(p)); assert(!p.nitroNext);
  const burn=NITRO_RULES.boost*p.boostScale;
  for(let i=0;i<Math.floor(burn*60);i++)r.step(1/60);
  for(const car of r.racers) {
    assert.equal(car.nitroUsed,1);
    r.startBoost(car,1.4,"pad",5);
    assert.equal(car.boostKind,"nitro");
    assert.equal(car.boostCount,1);
  }
  r.step(1/60);
  assert.equal(p.boostKind,"pad");
  assert.equal(p.nitroCharges,1);
  for(const car of r.racers.slice(1)){
    assert.equal(car.nitroCharges,0);
    assert.equal(car.nitroUsed,2);
    assert.equal(car.nitroBurn,burn);
    assert.equal(car.boostCount,2);
    assert.equal(car.boostKind,"nitro");
    assert(!car.nitroNext && !r.pressNitro(car));
  }
});

test("a rescue or finish clears a queued press without spending it, and a tap plus pad never double kicks",()=>{
  const r=straight(),p=r.player;
  r.pressNitro(p);r.pressNitro(p);
  assert.equal(p.speed,30+NITRO_RULES.kick);
  r.startBoost(p,.6,"pad",5);
  assert.equal(p.speed,30+NITRO_RULES.kick);
  p.rescue=.2;
  r.step(1/60);
  assert(!p.nitroNext && p.nitroCharges===1);
  p.rescue=0; r.pressNitro(p);p.distance=r.track.length*r.laps-.2;r.step(1/60);
  assert(p.finish && !p.nitroNext && p.nitroCharges===1);
});

test("crossfall is continuous through lap zero, slopes towards the apex and never tilts the starting grid",()=>{
  for(let i=0;i<TRACKS.length;i++) {
    const track=new Track(i);
    let last=0,max=0,total=0;
    for(let d=0;d<track.length;d+=.5) {
      const left=track.sample(d,-5), right=track.sample(d,5);
      const grade=(right.p.y-left.p.y)/10;
      max=Math.max(max,Math.abs(grade));
      total+=grade*track.curvature(d);
      assert(Math.abs(grade+Math.tan(left.roll))<1e-6);
      assert(Math.abs(grade-last)<.006);
      if(d<19 || d>track.length-19)assert(Math.abs(grade)<1e-6);
      last=grade;
    }
    assert(max>.018 && max<.093 && total>0,track.config.name);
    assert(track.sample(-1,6).p.distanceTo(track.sample(track.length-1,6).p)<1e-7);
  }
});

test("a straight projectile has a fixed closing speed, is dodged by steering and warns both human and AI",()=>{
  const game=new Race({rules:"item"});
  game.phase="racing";
  const [a,b]=game.racers;
  Object.assign(a,{distance:3,speed:37,item:"shield",lane:2});
  Object.assign(b,{distance:3,speed:37,item:"shield",lane:-5});
  const fx={id:12,kind:"fire",target:null,owner:4,lane:2,distance:game.track.length-29,life:2};
  game.projectiles.push(fx);
  assert.equal(game.threat(a).kind,"fire");
  assert.equal(game.threat(a).action,"use");
  assert.equal(game.threat(b),null);
  const first=game.threat(a).eta;
  a.lane=4;b.lane=2;
  assert.equal(game.threat(a),null);
  assert.equal(game.threat(b).eta,first);
  b.guard=1;
  assert.equal(game.threat(b),null);
  b.guard=0;fx.life=.05;
  assert.equal(game.threat(b),null);
});

test("a boost never brakes a special, and the comparison freezes at the finish line",()=>{
  const race=new Race({seed:11,rules:"item",track:1});
  race.phase="racing";
  for(const r of race.racers){
    r.speed=60;
    race.startBoost(r,1.8,"pad",4);
    assert.equal(r.speed,60);
    assert.equal(r.peakSpeed,60);
    r.finish=12;
    const limit=race.track.width/2+1.15;
    Object.assign(r,{lane:limit,lateral:5,wallCooldown:0});
    race.constrain(r);
    assert.equal(r.walls,0);
    r.speed=62;
  }
  race.player.finish=null;
  race.step(1/60);
  assert(race.player.peakSpeed>60);
  for(const r of race.racers.slice(1))assert.equal(r.peakSpeed,60);
});

test("an opponent crossing the line stops affecting overtaking and cannot ram another kart",()=>{
  const race=new Race({seed:12,rules:"item",difficulty:"master"});
  const [a,b]=race.racers;
  race.phase="racing";
  for(const r of race.racers.slice(2))r.distance=-130;
  Object.assign(a,{distance:1,lane:0,speed:36,passSide:0});
  Object.assign(b,{finish:3,distance:3,lane:0,speed:32,charge:2,chargeTarget:0});
  race.aiControls(a,0,1/60);
  assert.equal(a.passSide,0);
  race.step(1/60);
  assert.equal(a.stun,0);
  assert(!race.events.some(e=>e.type==="hit"&&e.racer===0));
});

test("AI uses the same attack decision against a person or another bot and retries a declined shot", () => {
  for (const difficulty of DIFFICULTIES) for (const item of ["shell","bolt"]) {
    for (const targetId of [0,2,7]) {
      const race = new Race({ difficulty, seed: 70 });
      race.phase = "racing";
      const shooter = race.racers[1], other = race.racers[targetId];
      for (const r of race.racers) r.distance = -120;
      Object.assign(shooter,{ item, aiItem:0, aiTimer:20, distance:100, lane:0 });
      Object.assign(other,{ distance:125, lane:0, guard:2 });
      race.rng = () => 0;
      const decide = () => race.aiControls(shooter,0,1/60);
      decide();
      assert.equal(shooter.itemsUsed,0, "wait for visible protection");
      assert(shooter.aiItem > 0);
      shooter.aiItem = other.guard = 0;
      race.rng = () => .999;
      decide();
      assert.equal(shooter.itemsUsed,0, "missed decision");
      assert(shooter.aiItem > 0);
      shooter.aiItem = 0;
      race.rng = () => 0;
      decide();
      assert.equal(shooter.itemsUsed,1, "a missed opportunity does not lock the slot");
      if (item === "shell") assert.equal(race.projectiles[0].target,targetId);
      else assert.equal(other.hits,1);
    }
  }
});

test("a targeted master needs a real available special and reaction time to defend", () => {
  const race = new Race({difficulty:"master",seed:17});
  race.phase = "racing";
  const bot = race.racers.find(r => r.character.id === "white");
  race.meteors = [{id:9, t:1.2, target:bot.id}];
  bot.special = 99;
  assert.equal(race.defend(bot), false);
  bot.special = 100;
  assert.equal(race.threat(bot).action, "special");
  assert(race.defend(bot));
  race.time = .42;
  race.defend(bot);
  assert.equal(bot.guard, 0);
  assert.equal(bot.special,100);
  race.time = .44;
  race.defend(bot);
  assert(bot.guard > 0);
  assert.equal(bot.specialsUsed,1);
  assert.equal(bot.special,0);
  assert.equal(race.defend(bot),false);
});
