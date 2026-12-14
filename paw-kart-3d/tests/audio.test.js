import assert from "node:assert/strict";
import test from "node:test";
import { KartAudio, ENGINES, engineGear, engineHz } from "../dist/audio.js";
import { SERIES } from "../dist/garage.js";

test("a side rub cannot stack identical impacts or suppress the ring and a later hard hit", () => {
  const audio = new KartAudio(), played = [];
  audio.ctx = { currentTime: 1 };
  audio.score = { effect: name => { played.push(name); return true; } };
  for (let i = 0; i < 15; i++) audio.cue("bump", { strength: .3 });
  audio.cue("ring");
  audio.ctx.currentTime += .1;
  audio.cue("bump", { strength: .26 });
  audio.cue("bump", { strength: .9 });
  audio.ctx.currentTime += .23;
  audio.cue("bump", { strength: .3 });
  assert.deepEqual(played, ["bump", "ring", "bump", "bump"]);
});

test("the launch and its first plume play one engine attack, without muting the latch or the next pad", () => {
  const audio = new KartAudio(), played = [];
  audio.ctx = {currentTime: 0};
  audio.motor = ENGINES.jet;
  audio.score = {effect(name,level,rate) { played.push([name,rate]); return true; }};
  audio.cue("go");
  audio.cue("rocketStart");
  audio.cue("transform");
  audio.ctx.currentTime = .03;
  audio.cue("boost");
  audio.cue("nitro");
  audio.ctx.currentTime = .43;
  audio.cue("boost");
  const rate = Math.sqrt(ENGINES.jet.pitch);
  assert.deepEqual(played, [["go",1],["boost",rate],["transform",1],["nitro",rate],["boost",rate]]);
});

test("all eight series have a bounded motor signature and gear changes resist speed jitter", () => {
  assert.deepEqual(Object.keys(ENGINES).sort(), SERIES.map(s => s.id).sort());
  const notes = new Set();
  for (const motor of Object.values(ENGINES)) {
    let gear = 0, prev = 0;
    for (let speed = 0; speed <= 65; speed += .25) {
      gear = engineGear(speed,gear);
      const pitch = engineHz(motor,speed,gear);
      assert(gear >= 0 && gear <= 4);
      assert(pitch > 25 && pitch < 210);
      if (motor.turbine) assert(pitch > prev, "no artificial shift on a turbine");
      prev = pitch;
    }
    notes.add(engineHz(motor,35,3));
  }
  assert.equal(notes.size,SERIES.length);
  for (const gear of [1,2,3,4]) {
    const threshold = 11*gear;
    assert.equal(engineGear(threshold+.2,gear-1),gear-1);
    assert.equal(engineGear(threshold+.8,gear-1),gear);
    assert.equal(engineGear(threshold-.8,gear),gear);
    assert.equal(engineGear(threshold-1.5,gear),gear-1);
  }
  assert.equal(engineGear(0,4),0);
  assert.equal(engineGear(58,0),4);
});

test("a garage audition reuses its waveform, disconnects both voices and leaves the equipped motor alone", () => {
  const audio = new KartAudio();
  let created = 0, closed = 0;
  const freq = {setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}};
  audio.ctx = {
    currentTime:1,
    createGain(){return { gain:freq, connect(){}, disconnect(){closed++} }},
    createOscillator(){return { setPeriodicWave(){}, frequency:freq, connect(){}, start(){}, stop(){this.onended()}, disconnect(){closed++} }},
    createPeriodicWave(){created++;return {}},
  };
  audio.engines = [0,1].map(() => audio.ctx.createOscillator());
  audio.waveBank = new Map();
  audio.score = { effect: () => true };
  audio.fitMotor("rally");
  audio.cue("previewJet",{series:"jet"});
  audio.cue("previewJet",{series:"jet"});
  assert.equal(created,4);
  assert.equal(closed,8);
  assert.equal(audio.motor,ENGINES.rally);
  audio.muted = true;
  audio.cue("previewJet",{series:"phantom"});
  assert.equal(created,4);
});
