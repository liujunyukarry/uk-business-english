import test from "node:test";
import assert from "node:assert/strict";
import { KartAudio, nearbyMotor, engineGear, engineHz, ENGINES } from "../dist/audio.js";
import { Race, KARTS } from "../dist/race.js";

function field() {
  const r=new Race({track:34,seed:42});
  r.time=4;
  Object.assign(r.player,{distance:10,lane:0,speed:29});
  for(const other of r.racers.slice(1)) other.distance=90;
  return r;
}
test("the audible car pans across the track and Doppler changes sign at the pass, even at the lap seam",()=>{
  const r=field(), other=r.racers[1];
  Object.assign(other,{speed:45,distance:r.track.length+5,lane:-2});
  const behind=nearbyMotor(r);
  assert.equal(behind.kart,other);
  assert.ok(behind.pan<0 && behind.ratio>1 && behind.gain>0);
  other.distance=r.track.length+10;
  const side=nearbyMotor(r);
  assert.equal(side.ratio,1);
  assert.ok(side.pan<behind.pan);
  Object.assign(other,{distance:15,lane:2});
  const ahead=nearbyMotor(r);
  assert.ok(ahead.ratio<1 && ahead.pan>0);
  assert.ok(Math.abs(ahead.pan+behind.pan)<1e-8);
  other.distance=25;
  assert.equal(nearbyMotor(r),null);
});

test("nearby engine is stable in a pack and silent in time trial, rescue, countdown and after the finish",()=>{
  const r=field(), a=r.racers[1], b=r.racers[2];
  Object.assign(a,{distance:15,lane:0,speed:35});
  Object.assign(b,{distance:14.9,lane:0,speed:35});
  assert.equal(nearbyMotor(r,a).kart,a);
  b.distance=13;
  assert.equal(nearbyMotor(r,a).kart,b);
  b.rescue=.1;
  assert.equal(nearbyMotor(r,b).kart,a);
  a.finish=4;
  assert.equal(nearbyMotor(r),null);
  a.finish=null;
  for (const props of [{trial:true},{time:0}]) assert.equal(nearbyMotor({...r,...props}),null);
  r.player.finish=4;
  assert.equal(nearbyMotor(r),null);
});

test("traffic mixes at most two voices using equipped engines and clears both on pause",()=>{
  const r=field(), audio=new KartAudio();
  const param=()=>({value:0, setTargetAtTime(v){this.value=v}, setValueAtTime(v){this.value=v}});
  let sources=0;
  audio.ctx={currentTime:1, createPeriodicWave:()=>({}),
    createGain:()=>({gain:param(),connect(){}}),createStereoPanner:()=>({pan:param(),connect(){}}),
    createOscillator:()=>({frequency:param(),connect(){},setPeriodicWave(){},start(){sources++}})};
  audio.waveBank=new Map();
  for(let i=0;i<80;i++){
    const k=r.racers[1+i%2];
    Object.assign(k,{speed:29,distance:10,lane:1,kart:i%2?"jet4":"rally"});
    r.racers[2-i%2].distance=50;
    audio.traffic(r,KARTS,i*.1);
    const v=audio.voices[audio.channel];
    assert.equal(v.tone.frequency.value,engineHz(ENGINES[KARTS[k.kart].series],29,engineGear(29,0)));
    assert.ok(v.pan.pan.value>0 && v.gain.gain.value>0 && v.gain.gain.value<.025);
  }
  audio.traffic(null,KARTS,9);
  assert.equal(sources,2);
  assert.ok(audio.voices.every(v=>v.gain.gain.value===0));
});
