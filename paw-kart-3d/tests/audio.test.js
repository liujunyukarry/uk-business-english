import assert from "node:assert/strict";
import test from "node:test";
import { KartAudio, ENGINES, engineGear, engineHz } from "../dist/audio.js";
import { SERIES } from "../dist/garage.js";
import { PitScore } from "../dist/score.js";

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

test("drift releases distinguish a short countersteer and three tiers across the garage", () => {
  for (const motor of Object.values(ENGINES)) {
    const audio = new KartAudio(), heard = [];
    audio.ctx = { currentTime: 1 };
    audio.motor = motor;
    audio.score = { effect(name, gain, rate) { heard.push({name, gain, rate}); return true; } };
    audio.gear = 1;
    audio.cue("drift", { mini:true, level:1, cut:true });
    audio.cue("drift", { level:1 });
    audio.cue("drift", { level:2 });
    audio.cue("drift", { level:3 });
    audio.gear = 4;
    audio.cue("drift", { level:3 });
    audio.cue("driftLevel", { level:3 });
    assert.deepEqual(heard.map(s => s.name), ["cut","mini","release","release2","release3","release3","drift3"]);
    const releases = heard.slice(1,6);
    assert(releases.every(c => c.rate > .8 && c.rate < 1.2));
    assert(releases[4].rate > releases[3].rate);
    assert.equal(heard.at(-1).rate, 1, "the charge tone must not follow the gearbox");
  }
});

test("charge chimes preserve the ignition envelope and a restart clears overlap state", () => {
  const audio = new KartAudio(), heard = [];
  audio.ctx = {currentTime: 0};
  audio.score = {play() {}, effect(name, gain) { heard.push([name, gain]); return true; }};
  audio.musicLevel = .37;
  audio.cue("nitro");
  const end = audio.duckUntil;
  audio.ctx.currentTime += .01;
  audio.cue("nitroReady");
  audio.cue("driftLevel",{level:1});
  audio.cue("drift",{level:1});
  const during = heard.at(-1)[1];
  assert.equal(audio.duckUntil, end);
  assert(audio.accentUntil < end);
  audio.startRace(0);
  assert(audio.duckUntil < audio.ctx.currentTime && audio.accentUntil < audio.ctx.currentTime);
  audio.cue("drift",{level:1});
  assert(heard.at(-1)[1] > during);
  assert.equal(audio.musicLevel, .37);
});

test("a missing kit still gives all four releases separate pressure tails and a cut cue", () => {
  const audio = new KartAudio(), air = [], notes = [];
  audio.ctx = {currentTime: 0};
  audio.score = {effect: () => false};
  audio.tone = (...args) => notes.push(args);
  audio.noise = duration => air.push(duration);
  for (let tier = 0; tier <= 3; tier++)
    audio.cue("drift", {mini:!tier, level:tier || 1, cut:!tier});
  assert.equal(air.length, 4);
  assert(air.every((length, i) => i === 0 || length > air[i - 1]));
  assert.equal(notes.length, 4 + 3 + 2);
});

// Capture start arguments without a speaker or a different MP3 decoder per OS.
function recordingScore() {
  const calls = [];
  const context = {
    currentTime: 5,
    createGain() {
      return {gain:{setValueAtTime(){}, linearRampToValueAtTime(){}}, connect(){}};
    },
    createBufferSource() {
      return {
        playbackRate: {value:1}, connect(){},
        start(time, offset, duration) { calls.push({time, offset, duration, rate:this.playbackRate.value}); },
      };
    },
  };
  const score = new PitScore(context, null, null);
  score.kit = {duration:17.07};
  return {score,calls};
}

test("all eleven arrangements transpose the charge and tank motif independently of the engine", () => {
  const {score,calls} = recordingScore();
  const roots = {meadow:60,candy:65,starlight:57,snow:63,desert:62,harbour:58,grove:62,citadel:60,orbit:60,mine:62,reef:60};
  for (const [name, root] of Object.entries(roots)) {
    score.name = name;
    for (const cue of ["drift1", "drift2", "drift3", "ring", "nitroReady"]) {
      assert(score.effect(cue, .5));
      assert.equal(calls.at(-1).rate, 2 ** ((root - 62) / 12));
    }
    assert(score.effect("release3", .5, 1.13));
    assert.equal(calls.at(-1).rate, 1.13);
  }
});

test("sample offsets and lap seams compensate full MP3 frames only when retained by the decoder", () => {
  const {score,calls} = recordingScore();
  for (const padded of [false,true]) {
    for (const hz of [44100,48000]) {
      const resampled = seconds => ({duration: Math.floor(seconds * hz) / hz});
      score.kit = resampled(padded ? 17.136 : 17.07);
      assert(score.effect("cut"));
      assert.equal(calls.at(-1).offset, 16.89 + (padded ? 1105 / 32000 : 0));
      assert.equal(calls.at(-1).duration, .18);
      score.name = "orbit";
      const bar = 240 / 142;
      for (let lap = 1; lap <= 3; lap++) {
        score.lap = lap;
        score.section(resampled(padded ? 3579264 / 44100 : bar * 48), 0);
        const {source} = score.active;
        assert.equal(source.loopStart, (padded ? 1105 / 44100 : 0) + bar * (lap - 1) * 16);
        assert.equal(calls.at(-1).offset, source.loopStart);
        assert(Math.abs(source.loopEnd - source.loopStart - bar * 16) < .00005);
      }
    }
  }
  score.kit = {duration:15.44};
  assert(!score.effect("mini"), "old banks must use the synthesis fallback");
  assert(score.effect("release"));
});

test("a tour uses the real theme without refitting the engine or consuming a race cue", () => {
  for (const [i, song] of ["meadow", "candy", "starlight", "snow", "desert", "harbour", "grove", "citadel", "orbit", "mine", "reef"].entries()) {
    const audio = new KartAudio();
    audio.series = "jet";
    audio.raceLap = 3;
    audio.lastNitro = 5;
    audio.courseMusic(i);
    assert.equal(audio.wanted, song);
    assert.equal(audio.raceLap, 1);
    assert.equal(audio.tempo, 1);
    assert.equal(audio.series, "jet");
    assert.equal(audio.lastNitro, 5);
    audio.menu();
    assert.equal(audio.wanted, "menu");
  }
});
