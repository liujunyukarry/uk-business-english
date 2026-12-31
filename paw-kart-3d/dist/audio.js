// Original sampled score and mechanical cues. The procedural arrangement
// remains available when an audio file cannot be fetched or decoded.
import { PitScore } from "./score.js?v=94be3f5e";

const midi = (n) => 440 * 2 ** ((n - 69) / 12);
const SCALES = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], hijaz: [0, 1, 4, 5, 7, 8, 10] };

// Motifs: [step, degree above the chord root, length in 16th steps].
const MOTIF = {
  climb: [[0, 4, 2], [2, 2, 2], [4, 7, 3], [7, 6, 1], [8, 4, 2], [10, 2, 2], [12, 0, 4]],
  answer: [[0, 2, 3], [3, 4, 1], [4, 5, 2], [6, 4, 2], [8, 2, 4], [12, 1, 2], [14, 0, 2]],
  soar: [[0, 7, 3], [3, 6, 1], [4, 4, 2], [6, 2, 2], [8, 4, 3], [11, 5, 1], [12, 4, 4]],
  bounce: [[0, 0, 1], [2, 2, 1], [3, 4, 2], [6, 2, 1], [8, 7, 2], [10, 4, 1], [11, 5, 1], [12, 4, 2], [14, 2, 2]],
  hop: [[0, 4, 1], [1, 5, 1], [2, 4, 2], [4, 2, 2], [6, 0, 2], [8, 2, 1], [9, 4, 1], [10, 7, 4], [14, 6, 2]],
  glide: [[0, 4, 6], [6, 5, 2], [8, 4, 4], [12, 2, 4]],
  stars: [[0, 7, 2], [2, 4, 2], [4, 2, 2], [6, 4, 2], [8, 9, 4], [12, 7, 2], [14, 4, 2]],
  cadence: [[0, 4, 4], [4, 2, 4], [8, 0, 8]],
  calm: [[0, 2, 4], [4, 4, 4], [8, 5, 2], [10, 4, 2], [12, 2, 4]],
};

const SONGS = {
  // Flower Valley: sunny C major, bright and bouncy.
  meadow: {
    bpm: 152,
    root: 60,
    scale: "major",
    bars: [0, 4, 5, 3, 0, 4, 5, 3, 3, 4, 2, 5, 1, 4, 0, 0],
    melody: ["climb", "answer", "climb", "cadence", "climb", "answer", "soar", "cadence", "soar", "answer", "soar", "answer", "climb", "answer", "climb", "cadence"],
    kick: [0, 8, 10],
    snare: [4, 12],
    bass: [0, 0, 7, 0, 4, 0, 7, 4],
    stabs: [2, 6, 10, 14],
    lead: "square",
    arp: false,
  },
  // Candy Coast: F major, faster, playful.
  candy: {
    bpm: 160,
    root: 65,
    scale: "major",
    bars: [0, 5, 1, 4, 0, 5, 1, 4, 3, 0, 1, 4, 3, 4, 0, 0],
    melody: ["bounce", "hop", "bounce", "cadence", "bounce", "hop", "bounce", "cadence", "hop", "bounce", "hop", "answer", "bounce", "hop", "bounce", "cadence"],
    kick: [0, 6, 8, 14],
    snare: [4, 12],
    bass: [0, 7, 0, 7, 4, 7, 2, 4],
    stabs: [2, 6, 10, 14],
    lead: "triangle",
    arp: false,
  },
  // Stardust Way: A minor, synth arpeggios under a gliding lead.
  starlight: {
    bpm: 140,
    root: 57,
    scale: "minor",
    bars: [0, 5, 2, 6, 0, 5, 2, 6, 3, 0, 6, 4, 3, 5, 6, 6],
    melody: ["glide", "stars", "glide", "cadence", "glide", "stars", "soar", "cadence", "stars", "glide", "stars", "soar", "glide", "stars", "soar", "cadence"],
    kick: [0, 8],
    snare: [4, 12],
    bass: [0, 0, 0, 7, 0, 0, 4, 7],
    stabs: null, // pads instead
    lead: "sawtooth",
    arp: true,
  },
  // Snowflake Run / Crystal Canyon: E♭ major, sparkling arpeggios, quick.
  snow: {
    bpm: 156,
    root: 63,
    scale: "major",
    bars: [0, 3, 4, 0, 5, 3, 1, 4, 3, 4, 2, 5, 3, 4, 0, 0],
    melody: ["soar", "stars", "climb", "cadence", "soar", "stars", "glide", "cadence", "stars", "soar", "stars", "answer", "soar", "stars", "climb", "cadence"],
    kick: [0, 8, 11],
    snare: [4, 12],
    bass: [0, 7, 0, 4, 0, 7, 4, 7],
    stabs: [2, 6, 10, 14],
    lead: "triangle",
    arp: true,
  },
  // Golden Oasis / Red Rock Canyon: D with a desert flavour (the scale with
  // the minor second and major third), driving drums.
  desert: {
    bpm: 148,
    root: 62,
    scale: "hijaz",
    bars: [0, 1, 0, 6, 0, 1, 4, 0, 3, 1, 0, 6, 3, 4, 1, 0],
    melody: ["hop", "answer", "hop", "cadence", "hop", "answer", "bounce", "cadence", "answer", "hop", "answer", "soar", "hop", "answer", "bounce", "cadence"],
    kick: [0, 3, 8, 11],
    snare: [4, 12],
    bass: [0, 0, 1, 0, 0, 7, 1, 0],
    stabs: [2, 6, 10, 14],
    lead: "square",
    arp: false,
  },
  harbour: { bpm: 146, root: 58, scale: "minor", bars: [0,3,5,4,0,5,3,4],
    melody: ["bounce","answer","glide","cadence"], kick:[0,6,8,11],snare:[4,12],bass:[0,0,7,4,0,7,4,2],stabs:[2,7,10,15],lead:"square",arp:false },
  grove: { bpm: 138, root: 62, scale: "major", bars: [0,4,2,5,3,0,4,0],
    melody:["calm","climb","stars","cadence"],kick:[0,8],snare:[4,12],bass:[0,4,null,2,0,4,7,null],stabs:null,lead:"sine",arp:true },
  citadel: { bpm: 154, root: 65, scale: "minor", bars: [0,3,4,0,5,3,4,0],
    melody:["hop","climb","answer","cadence"],kick:[0,3,8,10],snare:[4,12],bass:[0,7,2,0,4,0,7,4],stabs:[2,6,11,14],lead:"triangle",arp:false },
  orbit: { bpm:142, root:60, scale:"major", bars:[3,4,5,0,3,1,4,4],
    melody:["soar","stars","climb","glide","soar","glide","answer","cadence"],kick:[0,4,8,12],snare:[4,12],bass:[0,7,4,7,0,7,4,7],stabs:[2,10],lead:"triangle",arp:true },
  mine: { bpm:148, root:62, scale:"minor", bars:[0,0,3,4,0,2,3,4],
    melody:["hop","bounce","answer","cadence","hop","climb","answer","cadence"],kick:[0,6,8,11],snare:[4,12],bass:[0,null,7,null,4,null,7,4],stabs:[2,6,10,14],lead:"square",arp:false },
  reef: { bpm:124, root:60, scale:"major", bars:[0,5,1,4,2,5,1,4],
    melody:["glide","calm","glide","answer","climb","calm","stars","cadence"],kick:[0,6,8,14],snare:[4,12],bass:[0,null,null,4,4,null,null,7],stabs:[0,3,7,10,14],lead:"sine",arp:false },
  // Garage theme: relaxed D major.
  menu: {
    bpm: 108,
    root: 62,
    scale: "major",
    bars: [0, 3, 5, 4, 0, 3, 1, 4],
    melody: ["calm", "glide", "calm", "cadence", "calm", "glide", "calm", "cadence"],
    kick: [0, 10],
    snare: [8],
    bass: [0, null, 4, null, 0, null, 7, null],
    stabs: null,
    lead: "triangle",
    arp: false,
    soft: true,
  },
};
// Songs by theme (race.js THEMES).
const TRACK_SONGS = ["meadow", "candy", "starlight", "snow", "desert", "harbour", "grove", "citadel", "orbit", "mine", "reef"];

// Two phase-continuous voices per vehicle. The first carries the firing
// order, the second the transmission or impeller. Keep some harmonics in
// the small-speaker range even on low, slow-revving engines.
export const ENGINES = {
  classic: { pitch:1,    order:1.5,  level:1,    cutoff:1,    main:[1,.42,.24,.30,.09,.14,.05], aux:[.65,.22,.31,.08] },
  puff:    { pitch:.92,  order:2,    level:.9,   cutoff:.8,   main:[1,.22,.39,.04,.11],        aux:[1,.15,.08,.03] },
  rally:   { pitch:.82,  order:.75,  level:1.09, cutoff:1.2,  main:[1,.2,.8,.19,.5,.13,.34,.2,.18], aux:[1,.11,.73,.34,.22,.37,.07] },
  thunder: { pitch:1.22, order:2,    level:.93,  cutoff:1.07, main:[1,.61,.21,.55,.18,.3,.08], aux:[1,.26,.08,.19] },
  jet:     { pitch:1.12, order:3.02, level:.77,  cutoff:1.16, main:[1,.5,.28,.08],              aux:[1,.11,.06], turbine:true },
  enduro:  { pitch:.88,  order:1.25, level:1,    cutoff:.9,   main:[1,.6,.35,.27,.13,.05],     aux:[1,.18,.5,.04,.19] },
  phantom: { pitch:1.32, order:2.01, level:.72,  cutoff:.75,  main:[1,.14,.22,.04],             aux:[1,.06,.025], turbine:true },
  steam:   { pitch:.76,  order:.51,  level:1.1,  cutoff:.82,  main:[1,.7,.57,.12,.41,.17,.12], aux:[1,.42,.86,.75,.24,.42,.07,.35] },
};

// A shift needs a positive change in speed to reverse. Without a gap, a
// gentle bend near 33 m/s could switch the same two notes every frame.
export function engineGear(speed, previous) {
  let gear = previous;
  while (gear < 4 && speed >= 11 * (gear + 1) + .7) gear++;
  while (gear > 0 && speed < 11 * gear - 1.35) gear--;
  return gear;
}

export function engineHz(motor, speed, gear) {
  const v = Math.max(0, Math.min(66, speed));
  if (motor.turbine) return motor.pitch * (43 + 1.48 * v);
  const load = Math.min(1.36, Math.max(0, (v - gear * 11) / 11));
  return motor.pitch * (43 + gear * 10 + load * 35);
}

const CUE_LEVELS = {
  transform: .32, boost: .60, driftStart: .54, driftLevel: .68, nitroReady: .71,
  spring: .58, ring: .58, landing: .54, coin: .51, nitro: .74, tap: .58,
};

function sampleName(type, event) {
  if (type === "driftLevel") return "drift" + event.level;
  if (type === "rocketStart") return "boost";
  if (type !== "drift") return type;
  // A quick countersteer also reports level 1. The mini flag has priority.
  if (event.mini) return "mini";
  if (event.level === 3) return "release3";
  if (event.level === 2) return "release2";
  return "release";
}

// One stable motor in the near field, even in an eight-car pack. Use the
// same signed loop gap as collisions, so the sound crosses the finish
// without a jump. The derivative of range also accounts for lateral motion.
export function nearbyMotor(race, previous, out = {}) {
  if (!race || race.trial || race.time < .8) return null;
  const me = race.player;
  if (me.finish != null || me.rescue > 0) return null;
  let best = Infinity, kart = null;
  for (const other of race.racers) {
    if (other === me || other.finish != null || other.rescue > 0) continue;
    const z = race.gap(other.distance, me.distance);
    if (Math.abs(z) >= 15) continue;
    const x = other.lane - me.lane, y = other.lift - me.lift;
    const r2 = z*z + x*x + y*y;
    // Prefer the current car until another gets appreciably closer.
    const rank = r2 * (other === previous ? .72 : 1);
    if (r2 >= 225 || rank >= best) continue;
    best = rank;
    kart = other;
    out.x = x;
    out.z = z;
    out.range = Math.sqrt(r2 + 2.25);
  }
  if (!kart) return null;
  const radial = (out.z*(kart.speed-me.speed) + out.x*(kart.lateral-me.lateral)) / out.range;
  const closing = Math.min(42, Math.max(-42, -radial));
  out.kart = kart;
  out.pan = .88 * out.x / out.range;
  out.ratio = 343 / (343 - closing);
  const near = Math.max(0, 1 - out.range / 15);
  const moving = Math.min(1, kart.speed / 14);
  const launch = Math.min(1, (race.time - .8) / .85);
  out.gain = launch * moving * near * near * (.008 + Math.min(.012, Math.abs(closing) * .00067));
  return out;
}

export class KartAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.volume = 0.45;
    this.song = null;
    this.songName = "";
    this.resetCues();
    this.raceLap = 1;
    this.tempo = 1;
    this.step = 0;
    this.nextStep = 0;
    this.wanted = ""; // song to start once audio is unlocked
  }
  resetCues() {
    this.lastBump = this.lastIgnition = this.lastNitro = -1;
    this.duckUntil = this.accentUntil = -1;
  }
  motorWaves(motor) {
    if (!this.waveBank.has(motor)) {
      const wave = harmonics => {
        const sines = Float32Array.from([0, ...harmonics]);
        return this.ctx.createPeriodicWave(new Float32Array(sines.length), sines);
      };
      this.waveBank.set(motor,[wave(motor.main), wave(motor.aux)]);
    }
    return this.waveBank.get(motor);
  }
  fitMotor(series) {
    const motor = ENGINES[series] || ENGINES.classic;
    this.gear = 0;
    if (!this.engines || this.motor === motor) return;
    const waves = this.motorWaves(motor);
    this.engines.forEach((voice,i) => voice.setPeriodicWave(waves[i]));
    this.motor = motor;
  }
  // The displayed kart may be an unowned preview. Use the same timbre
  // without changing the racing engine, or leaving nodes running on exit.
  revPreview(series, at) {
    const motor = ENGINES[series] || ENGINES.classic;
    this.motorWaves(motor).forEach((wave,i) => {
      const voice = this.ctx.createOscillator(), gain = this.ctx.createGain();
      const base = motor.pitch * (i ? motor.order : 1);
      voice.setPeriodicWave(wave);
      voice.frequency.setValueAtTime(52 * base, at);
      voice.frequency.exponentialRampToValueAtTime(117 * base, at + (motor.turbine ? .48 : .26));
      voice.frequency.exponentialRampToValueAtTime(65 * base, at + .89);
      gain.gain.setValueAtTime(0, at);
      const peak = (i ? .078 : .103) * motor.level;
      gain.gain.linearRampToValueAtTime(peak, at + .105);
      gain.gain.linearRampToValueAtTime(peak * .74, at + .51);
      gain.gain.exponentialRampToValueAtTime(.0001, at + 1.15);
      voice.connect(gain);
      gain.connect(this.sfx);
      voice.onended = () => { voice.disconnect(); gain.disconnect(); };
      voice.start(at);
      voice.stop(at + 1.17);
    });
  }
  unlock() {
    if (!this.ctx) {
      const A = window.AudioContext || window.webkitAudioContext;
      if (!A) return;
      // A browser can refuse new contexts after interruption or memory pressure.
      try { this.ctx = new A(); } catch { return; }
      const c = this.ctx;
      this.master = c.createGain();
      // A gentle limiter keeps stacked cues from clipping on phone speakers.
      this.limiter = c.createDynamicsCompressor();
      this.limiter.threshold.value = -10;
      this.limiter.ratio.value = 6;
      this.master.connect(this.limiter);
      this.limiter.connect(c.destination);
      this.music = c.createGain();
      this.music.gain.value = 0.42;
      this.music.connect(this.master);
      this.sfx = c.createGain();
      this.sfx.connect(this.master);
      this.score = new PitScore(c, this.music, this.sfx);
      // Keep the two engine oscillators for the whole session.
      this.engineFilter = c.createBiquadFilter();
      this.engineFilter.type = "lowpass";
      this.engineFilter.frequency.value = 500;
      this.engineGain = c.createGain();
      this.engineGain.gain.value = 0;
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.sfx);
      this.waveBank = new Map();
      this.engines = [0,1].map(i => {
        const o = c.createOscillator();
        o.detune.value = i ? -4 : 3;
        o.connect(this.engineFilter);
        o.start();
        return o;
      });
      this.fitMotor(this.series);
      // Drift skid: looped noise through a band-pass, faded in while drifting.
      this.skidFilter = c.createBiquadFilter();
      this.skidFilter.type = "bandpass";
      this.skidFilter.Q.value = 1.4;
      this.skidFilter.frequency.value = 1300;
      this.skidGain = c.createGain();
      this.skidGain.gain.value = 0;
      this.skid = c.createBufferSource();
      this.skid.buffer = this.noiseBuffer();
      this.skid.loop = true;
      this.skid.connect(this.skidFilter);
      this.skidFilter.connect(this.skidGain);
      this.skidGain.connect(this.sfx);
      this.skid.start();
      // Wind (v2.7): the same noise, slowed and band-passed low, that rises
      // with speed and rushes in a boost.
      this.windFilter = c.createBiquadFilter();
      this.windFilter.type = "bandpass";
      this.windFilter.Q.value = 0.5;
      this.windFilter.frequency.value = 500;
      this.windGain = c.createGain();
      this.windGain.gain.value = 0;
      this.wind = c.createBufferSource();
      this.wind.buffer = this.noiseBuffer();
      this.wind.loop = true;
      this.wind.playbackRate.value = 0.7;
      this.wind.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.sfx);
      this.wind.start();
    }
    this.ctx.resume().catch(() => {});
    this.mix();
    if (this.wanted && (this.songName !== this.wanted || (!this.muted && this.score.name !== this.wanted))) this.play(this.wanted);
  }
  mix() {
    if (this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.05);
  }
  noiseBuffer() {
    if (!this._noise) {
      const c = this.ctx;
      this._noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const d = this._noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return this._noise;
  }
  // --- Primitive voices ------------------------------------------------------
  tone(f = 600, d = 0.12, type = "sine", v = 0.08, end = 0, at = 0, bus = null) {
    if (!this.ctx || this.muted) return;
    const t = at || this.ctx.currentTime,
      o = this.ctx.createOscillator(),
      g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (end) o.frequency.exponentialRampToValueAtTime(Math.max(20, end), t + d);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g);
    g.connect(bus || this.sfx);
    o.start(t);
    o.stop(t + d + 0.03);
    o.onended = () => {
      o.disconnect();
      g.disconnect();
    };
  }
  // Filtered white noise: whooshes, thuds, snares and hats.
  noise(duration, from, to, volume, q = 0.8, at = 0, type = "bandpass", bus = null) {
    if (!this.ctx || this.muted) return;
    const c = this.ctx,
      t = at || c.currentTime,
      src = c.createBufferSource(),
      filter = c.createBiquadFilter(),
      g = c.createGain();
    src.buffer = this.noiseBuffer();
    filter.type = type;
    filter.Q.value = q;
    filter.frequency.setValueAtTime(from, t);
    if (to !== from) filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), t + duration);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(volume, t + Math.min(0.03, duration / 4));
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(bus || this.sfx);
    src.start(t, Math.random() * 0.5);
    src.stop(t + duration + 0.05);
    src.onended = () => {
      src.disconnect();
      filter.disconnect();
      g.disconnect();
    };
  }
  // Several detuned oscillators through one low-pass: chord stabs and pads.
  chord(notes, at, d, type, v, cutoff, attack = 0.008) {
    if (!this.ctx || this.muted) return;
    const c = this.ctx,
      filter = c.createBiquadFilter(),
      g = c.createGain(),
      oscs = [];
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(v, at + attack);
    g.gain.setTargetAtTime(0, at + Math.max(attack, d * 0.6), d * 0.25);
    filter.connect(g);
    g.connect(this.music);
    for (const n of notes)
      for (const det of [-6, 6]) {
        const o = c.createOscillator();
        o.type = type;
        o.frequency.value = midi(n);
        o.detune.value = det;
        o.connect(filter);
        o.start(at);
        o.stop(at + d + 0.4);
        oscs.push(o);
      }
    oscs[0].onended = () => {
      oscs.forEach((o) => o.disconnect());
      filter.disconnect();
      g.disconnect();
    };
  }
  // Lead voice with a little vibrato.
  lead(note, at, d, type, v) {
    if (!this.ctx || this.muted) return;
    const c = this.ctx,
      o = c.createOscillator(),
      g = c.createGain(),
      f = c.createBiquadFilter(),
      lfo = c.createOscillator(),
      depth = c.createGain();
    o.type = type;
    o.frequency.value = midi(note);
    lfo.frequency.value = 5.5;
    depth.gain.value = d > 0.25 ? 9 : 0;
    lfo.connect(depth);
    depth.connect(o.detune);
    f.type = "lowpass";
    f.frequency.value = type === "sawtooth" ? 2600 : 3800;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(v, at + 0.012);
    g.gain.setTargetAtTime(v * 0.7, at + 0.05, 0.08);
    g.gain.setTargetAtTime(0, at + d * 0.92, 0.03);
    o.connect(f);
    f.connect(g);
    g.connect(this.music);
    o.start(at);
    lfo.start(at);
    o.stop(at + d + 0.2);
    lfo.stop(at + d + 0.2);
    o.onended = () => {
      [o, f, g, lfo, depth].forEach((n) => n.disconnect());
    };
  }
  // --- Music -----------------------------------------------------------------
  menu() {
    this.play("menu");
  }
  startRace(trackIndex, series = "classic") {
    this.series = series;
    this.resetCues();
    this.fitMotor(series);
    this.courseMusic(trackIndex);
  }
  // An optional tour can audition the score without starting a motor,
  // changing the selected engine or resetting race cues.
  courseMusic(themeIndex) {
    this.raceLap = 1;
    this.play(TRACK_SONGS[themeIndex] || "meadow");
  }
  play(name) {
    this.wanted = name;
    this.after = null;
    if (name === "menu") this.raceLap = 1;
    this.tempo = this.raceLap === 3 ? 1.12 : this.raceLap === 2 ? 1.05 : 1;
    if (!this.ctx) return;
    this.song = SONGS[name];
    this.songName = name;
    if (!this.muted) this.score.play(name, this.raceLap);
    else this.score.stop();
    this.step = 0;
    // Allow the recorded pickup to arrive before the fallback plays its first note.
    this.nextStep = this.ctx.currentTime + 1.25;
  }
  stopMusic() {
    this.score?.stop();
    this.song = null;
    this.songName = "";
    this.wanted = "";
  }
  secondLap() {
    this.raceLap = 2;
    this.tempo = 1.05;
    this.score?.setLap(2);
  }
  finalLap() {
    this.raceLap = 3;
    this.tempo = 1.12;
    this.score?.setLap(3);
    if (!this.muted && !this.score?.effect("lastLap", .62)) this.fanfare([72, 76, 79, 84], 0.09, 0.11);
  }
  finish(rank) {
    this.stopMusic();
    // Back to the garage theme under the results, after the fanfare.
    if (this.ctx) this.after = { name: "menu", at: this.ctx.currentTime + 3 };
    if (!this.muted && this.score?.effect(rank <= 3 ? "podium" : "finish", .75)) return;
    if (rank <= 3) this.fanfare([67, 72, 76, 79, 84, 79, 84, 88], 0.12, 0.12, true);
    else this.fanfare([67, 72, 74, 76, 72], 0.15, 0.1, true);
    // The grandstand cheers a podium finish (v2.7): two swells of noise.
    if (rank <= 3 && this.ctx && !this.muted) {
      const t = this.ctx.currentTime;
      this.noise(1.7, 1100, 1900, 0.07, 0.7, t + 0.05, "bandpass");
      this.noise(1.3, 2600, 3400, 0.035, 0.9, t + 0.25, "bandpass");
    }
  }
  fanfare(notes, gap, v, chordEnd = false) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + 0.03;
    notes.forEach((n, i) => {
      this.lead(n, t + i * gap, i === notes.length - 1 ? 0.7 : gap * 1.6, "square", v);
      this.tone(midi(n - 12), gap * 1.4, "triangle", v * 0.6, 0, t + i * gap, this.music);
    });
    if (chordEnd) {
      const end = notes[notes.length - 1];
      this.chord([end - 12, end - 8, end - 5], t + (notes.length - 1) * gap, 1.2, "sawtooth", 0.06, 2400);
    }
  }
  noteOf(degree, octave = 0) {
    const s = SCALES[this.song.scale],
      o = Math.floor(degree / 7),
      i = ((degree % 7) + 7) % 7;
    return this.song.root + 12 * (o + octave) + s[i];
  }
  // Schedule one 16th step of the current song at time `at`.
  playStep(at, len) {
    const s = this.song,
      bar = Math.floor(this.step / 16) % s.bars.length,
      step = this.step % 16,
      root = s.bars[bar],
      soft = s.soft ? 0.6 : 1;
    // Drums.
    if (s.kick.includes(step)) this.tone(150, 0.22, "sine", 0.55 * soft, 42, at, this.music);
    if (s.snare.includes(step)) {
      this.noise(0.14, 1900, 1500, 0.22 * soft, 0.7, at, "bandpass", this.music);
      this.tone(210, 0.07, "triangle", 0.12 * soft, 150, at, this.music);
    }
    if (step % 2 === 0 && !s.soft) this.noise(0.035, 8000, 8000, step % 4 === 2 ? 0.07 : 0.035, 0.6, at, "highpass", this.music);
    if (step === 14 && bar % 2 === 1 && !s.soft) this.noise(0.16, 7000, 7000, 0.05, 0.6, at, "highpass", this.music);
    // Bass on 8ths.
    if (step % 2 === 0) {
      const b = s.bass[step / 2];
      if (b !== null && b !== undefined) this.tone(midi(this.noteOf(root + b, -2)), len * 1.7, "square", 0.075 * soft, 0, at, this.music);
    }
    // Harmony: offbeat stabs, or a pad held over the bar.
    const triad = [0, 2, 4].map((d) => this.noteOf(root + d, -1));
    if (s.stabs?.includes(step)) this.chord(triad, at, len * 1.2, "sawtooth", 0.035, 2200);
    if (!s.stabs && step === 0) this.chord(triad, at, len * 15, "triangle", s.soft ? 0.05 : 0.04, 1400, 0.25);
    if (s.arp && step % 1 === 0) {
      const arp = [0, 2, 4, 7][step % 4];
      this.tone(midi(this.noteOf(root + arp, 1)), len * 0.9, "triangle", 0.03, 0, at, this.music);
    }
    // Lead melody.
    const motif = MOTIF[s.melody[bar % s.melody.length]];
    for (const [st, deg, l] of motif)
      if (st === step) this.lead(this.noteOf(root + deg, s.scale === "minor" ? 1 : 0), at, l * len, s.lead, (s.soft ? 0.05 : 0.065) * (s.lead === "sawtooth" ? 0.8 : 1));
  }
  // --- Effects ----------------------------------------------------------------
  cue(type, e = {}) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    // Several physics ticks can land on one audio timestamp. Avoid a
    // stack of identical thumps from a single side rub in a crowded pack.
    if (type === "bump") {
      const separation = (e.strength ?? .3) > .65 ? .085 : .22;
      if (now - this.lastBump < separation) return;
      this.lastBump = now;
    }
    // Brief charge accents should not repeatedly pull the whole band down.
    // A simultaneous chime cannot shorten the launch/ignition envelope.
    if (type === "nitro") {
      this.lastNitro = now;
      this.duckUntil = now + .27;
    } else if (type === "go" || type === "rocketStart") {
      this.duckUntil = Math.max(this.duckUntil, now + .24);
    } else if (type === "driftLevel" || type === "nitroReady") {
      this.accentUntil = now + .13;
    }
    const sample = sampleName(type, e);
    // The launch event and the first drawing of the plume can arrive on
    // the same audio tick. Play the engine attack once and keep the separate
    // gear latch, GO signal and nitro controls audible.
    if (sample === "boost") {
      if (now - this.lastIgnition < .08) return;
      this.lastIgnition = now;
    }
    let strength = CUE_LEVELS[type] ?? .78;
    if (type === "drift") strength = now - this.lastNitro < .26 ? .48 : .72;
    if (type === "bump" || type === "wall") strength = .36 + .47 * (e.impact ?? e.strength ?? .4);
    if (type === "previewJet") {
      this.revPreview(e.series, now);
      // Quieter than a race launch. Leave the garage music at its own level.
      if (!this.score.effect("nitro", .225, (ENGINES[e.series] || ENGINES.classic).pitch)) {
        this.noise(.68, 480, 2500, .11, .6);
        this.tone(128, .28, "sine", .087, 62);
      }
      return;
    }
    if (type === "nitroQueue") {
      // Coupler: two small metal catches rising into lock, one softer
      // release and a short air bleed on cancel. No new music duck.
      const armed = e.armed;
      if (!this.score.effect("tap",armed ? .58 : .39)) this.noise(.045,2800,850,.08,1.1);
      if (armed) {
        this.noise(.065,410,1450,.16,2.1,now+.032);
        this.noise(.055,3100,1850,.084,2.6,now+.087);
        this.tone(606,.117,"sine",.055,844,now+.088);
      } else this.noise(.20,3300,460,.087,.8,now+.018);
      return;
    }
    if (type === "warning") {
      // Two descending, rounded notes leave the drift tier chimes distinct.
      this.tone(814, .09, "triangle", .085, 735);
      this.tone(620, .15, "sine", .115, 520, now + .105);
      return;
    }
    if (type === "drift" && e.cut && !this.score.effect("cut", .62)) {
      this.tone(445, .08, "triangle", .057, 720);
      this.tone(886, .12, "sine", .046, 1110, now + .045);
    }
    if (type === "landing" && e.clean) this.score.effect("springJet", .54);
    // Mechanical cues follow the fitted engine. The musical tier chimes
    // follow the score even if a gear change happens at the same instant.
    const pitch = this.motor?.pitch ?? 1;
    const rate = type === "drift" ? pitch ** .38 * (.96 + (this.gear ?? 0) * .022)
      : sample === "nitro" || sample === "boost" ? Math.sqrt(pitch) : 1;
    if (type !== "finish" && this.score.effect(sample, strength, rate)) return;
    switch (type) {
      case "spring":
        this.tone(160, .28, "triangle", .13, 540);
        this.noise(.27, 400, 2200, .1);
        return;
      case "ring":
        this.tone(1175, .14, "sine", .07);
        this.tone(1760, .21, "sine", .055, 0, now + .056);
        return;
      case "landing":
        this.tone(165, .14, "sine", .17, 68);
        if (e.clean) this.noise(.46, 500, 2100, .13);
        return;
      case "boost":
        this.noise(0.6, 500, 3000, 0.24, 0.7);
        this.tone(95, 0.35, "sine", 0.14, 48);
        this.tone(330, 0.3, "sawtooth", 0.035, 990);
        return;
      case "pop":
        this.noise(0.22, 1400, 220, 0.18, 0.9);
        this.tone(220, 0.16, "triangle", 0.08, 90);
        return;
      case "zap":
        this.noise(0.4, 4200, 700, 0.14, 0.6);
        this.tone(1400, 0.3, "sawtooth", 0.035, 180);
        return;
      case "score":
        this.tone(784, 0.12, "triangle", 0.1);
        this.tone(1175, 0.18, "triangle", 0.08, 0, now + 0.08);
        return;
      case "pass":
        this.tone(988, 0.08, "square", 0.05);
        this.tone(1319, 0.14, "square", 0.05, 0, now + 0.07);
        return;
      case "bump": {
        // Kart on kart: a rubbery thump, louder for a harder hit, and a
        // little "boing" as they spring apart.
        const k = 0.6 + (e.strength ?? 0.3) * 0.8;
        this.noise(0.14, 900, 180, 0.16 * k, 1.2);
        this.tone(150, 0.12, "sine", 0.1 * k, 60);
        this.tone(330, 0.07, "sine", 0.04 * k, 560, now + 0.05);
        this.tone(560, 0.1, "sine", 0.03 * k, 300, now + 0.12);
        return;
      }
      case "wall": {
        // Off the rail: a crunch and a thud scaled by how square the hit was,
        // a metallic ring for a hard one, then the bounce.
        const k = 0.55 + (e.impact ?? 0.3) * 0.9;
        this.noise(0.22, 900, 120, 0.22 * k, 1);
        this.tone(110, 0.18, "sine", 0.14 * k, 45);
        if ((e.impact ?? 0) > 0.35) this.tone(1850, 0.35, "triangle", 0.025 * k, 1240, now + 0.01);
        this.tone(240, 0.08, "sine", 0.05 * k, 520, now + 0.06);
        this.tone(520, 0.12, "sine", 0.04 * k, 260, now + 0.14);
        return;
      }
      case "wallFar":
        this.noise(0.16, 700, 140, 0.07, 1);
        this.tone(120, 0.12, "sine", 0.04, 55);
        return;
      case "guardBlock":
        // 必杀无敌: a crystal "ting" as the attack glances off.
        this.tone(1568, 0.25, "sine", 0.07, 2093);
        this.tone(2637, 0.35, "triangle", 0.035, 0, now + 0.05);
        this.noise(0.25, 7000, 9500, 0.05, 0.6, now + 0.02, "highpass");
        return;
      case "transform":
        // The kart unfolding for a boost: servo whirr and two clacks.
        this.tone(180, 0.22, "sawtooth", 0.025, 620);
        this.noise(0.05, 5200, 3000, 0.08, 1.4, now + 0.1, "highpass");
        this.noise(0.05, 4200, 2400, 0.07, 1.4, now + 0.2, "highpass");
        this.tone(95, 0.12, "square", 0.03, 70, now + 0.2);
        return;
      case "coin":
        this.tone(988, 0.08, "square", 0.045);
        this.tone(1319, 0.16, "square", 0.04, 0, now + 0.06);
        return;
      case "hit":
        // Spin-out: a falling warble.
        for (let i = 0; i < 4; i++) this.tone(520 - i * 90, 0.12, "triangle", 0.08, 300 - i * 60, now + i * 0.09);
        this.noise(0.3, 1200, 300, 0.12, 0.8);
        return;
      case "block":
        this.tone(660, 0.3, "sine", 0.1, 1320);
        this.tone(990, 0.3, "sine", 0.05, 1980, now + 0.04);
        return;
      case "tick":
        this.tone(660, 0.14, "square", 0.07);
        return;
      case "go":
        this.tone(1320, 0.5, "square", 0.08);
        this.tone(660, 0.5, "square", 0.05);
        return;
      case "driftStart":
        // Hop "hup" plus a short tyre chirp.
        this.tone(260, 0.07, "sine", 0.08, 520);
        this.noise(0.12, 2200, 1300, 0.08, 1.2);
        return;
      case "driftLevel": {
        const f = [0, 880, 1175, 1568][e.level] || 880;
        this.tone(f, 0.12, "triangle", 0.09);
        this.tone(f * 1.5, 0.18, "sine", 0.05, 0, now + 0.05);
        return;
      }
      case "drift": {
        // Keep each tier identifiable if no kit can be downloaded.
        const tier = e.mini ? 0 : (e.level || 1);
        this.noise(.15 + tier * .12, 1350, 530, strength * (.12 + tier * .05), .72);
        this.tone(157 * rate, .09, "sine", .09 * strength, 96 * rate);
        if (tier) this.tone(108 * rate, .14 + tier * .1, "triangle", .07 * strength, (164 + 37 * tier) * rate, now + .035);
        return;
      }
      case "rocketStart":
        this.noise(0.8, 400, 3600, 0.26, 0.6);
        this.tone(220, 0.5, "sawtooth", 0.05, 880);
        return;
      case "startEarly":
        this.tone(180, 0.35, "sawtooth", 0.05, 70);
        return;
      case "pickup":
        this.noise(0.16, 3200, 1800, 0.1, 1.2); // the box shattering
        // Item roulette: quick ticks, then a bright "ding" as it lands.
        for (let i = 0; i < 6; i++) this.tone(1200 + (i % 2) * 300, 0.04, "square", 0.03, 0, now + i * 0.1);
        this.tone(1568, 0.2, "triangle", 0.08, 0, now + 0.7);
        return;
      case "item": {
        const item = e.item;
        if (item === "rocket") {
          this.noise(1.2, 300, 2400, 0.3, 0.5);
          this.tone(110, 0.8, "sawtooth", 0.07, 330);
        } else if (item === "star") {
          for (let i = 0; i < 6; i++) this.tone(1047 * 2 ** (i / 6), 0.1, "triangle", 0.06, 0, now + i * 0.05);
        } else if (item === "banana") this.tone(330, 0.15, "sine", 0.1, 160);
        else if (item === "shield") this.tone(440, 0.35, "sine", 0.09, 880);
        else if (item === "shell") this.noise(0.3, 900, 2600, 0.14, 0.9);
        else this.tone(330, 0.25, "triangle", 0.1, 800);
        return;
      }
      case "special": {
        // Cut-in sting: a rising arpeggio plus a whoosh, then the move's own
        // sound.
        [72, 76, 79, 84].forEach((n, i) => this.lead(n, now + i * 0.05, 0.16, "square", 0.06));
        this.noise(0.5, 600, 3200, 0.18, 0.7);
        if (e.kind === "mario") for (let i = 0; i < 3; i++) this.noise(0.25, 2400, 600, 0.12, 0.8, now + 0.25 + i * 0.08);
        if (e.kind === "nova") this.tone(1760, 0.6, "sine", 0.05, 220, now + 0.2);
        if (e.kind === "bunny") this.tone(300, 0.35, "sine", 0.1, 900, now + 0.15);
        if (e.kind === "bear") this.tone(90, 0.5, "sawtooth", 0.08, 60, now + 0.15);
        if (e.kind === "milo") this.tone(520, 0.4, "sine", 0.08, 1040, now + 0.15);
        return;
      }
      case "specialFar":
        this.tone(880, 0.12, "triangle", 0.05);
        this.tone(1175, 0.16, "triangle", 0.04, 0, now + 0.08);
        return;
      case "specialReady":
        [76, 83, 88].forEach((n, i) => this.tone(midi(n), 0.14, "triangle", 0.07, 0, now + i * 0.07));
        return;
      case "nitro":
        // Speed race nitro: a deep ignition thump and a long rising jet.
        this.noise(1.1, 300, 4200, 0.3, 0.55);
        this.tone(85, 0.45, "sine", 0.18, 40);
        this.tone(440, 0.9, "sawtooth", 0.035, 1760, now + 0.05);
        return;
      case "nitroReady":
        // A charge clicks into place: two bright notes and a shimmer.
        this.tone(1047, 0.09, "square", 0.045);
        this.tone(1568, 0.16, "square", 0.045, 0, now + 0.07);
        this.noise(0.25, 6000, 9000, 0.04, 0.6, now + 0.07, "highpass");
        return;
      case "draft":
        // Slipstream: a soft rush of wind as you are pulled past.
        this.noise(0.55, 900, 2600, 0.14, 0.8);
        this.tone(660, 0.3, "triangle", 0.035, 990);
        return;
      case "deny":
        this.tone(260, 0.09, "square", 0.04, 200);
        this.tone(200, 0.12, "square", 0.04, 160, now + 0.09);
        return;
      case "meteor":
        this.noise(0.6, 1800, 120, 0.3, 0.7);
        this.tone(120, 0.5, "sine", 0.18, 40);
        return;
      case "boxBreak":
        this.noise(0.18, 3000, 1500, 0.1, 1.2);
        return;
      case "dash":
        this.noise(0.35, 700, 2800, 0.16, 0.7);
        return;
      case "finish":
        return; // see finish(rank)
      case "lap":
        if (e.lap !== 3) this.fanfare([72, 76, 79], 0.08, 0.07);
        return;
      case "pad":
        return; // the boost cue covers it
      case "rescue":
        this.tone(400, 0.3, "sine", 0.06, 800);
        return;
      case "tap":
        this.tone(760, 0.06, "sine", 0.05);
        return;
      default:
        return;
    }
  }
  // Fixed-size crossfade. Switching rivals never retunes an audible
  // oscillator mid-cycle and moving around the grid never adds more nodes.
  traffic(race, karts, t) {
    const last = this.neighbour;
    const close = nearbyMotor(race, last, this.proximity ??= {});
    if (!close) {
      if (last) this.voices[this.channel].gain.gain.setTargetAtTime(0, t, .038);
      this.neighbour = null;
      return;
    }
    if (!this.voices) {
      const c = this.ctx;
      this.channel = 0;
      this.voices = [0,1].map(() => {
        const tone = c.createOscillator(), gain = c.createGain(), pan = c.createStereoPanner?.();
        gain.gain.value = 0;
        tone.connect(gain);
        gain.connect(pan || this.sfx);
        pan?.connect(this.sfx);
        tone.start();
        return {tone, gain, pan};
      });
    }
    const kart = close.kart;
    if (last !== kart) {
      this.voices[this.channel].gain.gain.setTargetAtTime(0, t, .032);
      this.channel ^= 1;
      this.neighbour = kart;
    }
    const v = this.voices[this.channel], motor = ENGINES[karts[kart.kart]?.series] || ENGINES.classic;
    v.gear = engineGear(kart.speed, last === kart ? v.gear : 0);
    const jet = !kart.braking && (kart.boost > 0 || kart.rocket > 0 || kart.star > 0);
    const hz = (engineHz(motor, kart.speed, v.gear) + (jet ? 11 : 0)) * close.ratio;
    if (last !== kart) {
      v.tone.setPeriodicWave(this.motorWaves(motor)[0]);
      v.tone.frequency.setValueAtTime(hz, t);
      v.pan?.pan.setValueAtTime(close.pan, t);
    } else {
      v.tone.frequency.setTargetAtTime(hz, t, .037);
      v.pan?.pan.setTargetAtTime(close.pan, t, .046);
    }
    v.gain.gain.setTargetAtTime(close.gain * motor.level * (jet ? 1.12 : 1), t, .049);
  }
  // Per frame: engine pitch, skid, and the music scheduler.
  update(speed, active, state = {}) {
    if (!this.ctx) return;
    const c = this.ctx,
      t = c.currentTime,
      boost = !!state.boost,
      air = Math.min(1, (state.lift || 0) / 2),
      level = state.drift ?? -1,
      motor = this.motor,
      gear = engineGear(speed, this.gear),
      f = engineHz(motor, speed, gear) + air * 15 + (boost ? 11 : 0) + (level >= 0 ? 4 : 0);
    this.traffic(active && !state.paused && !this.muted ? state.race : null, state.karts, t);
    this.gear = gear;
    this.engines[0].frequency.setTargetAtTime(f, t, .085);
    this.engines[1].frequency.setTargetAtTime(f * motor.order, t, motor.turbine ? .18 : .10);
    this.engineFilter.frequency.setTargetAtTime((380 + speed * 22 + (boost ? 900 : 0)) * motor.cutoff, t, .12);
    this.engineGain.gain.setTargetAtTime(active ? motor.level * (boost ? .052 : .034) * (1 - .42 * air) : 0, t, .15);
    this.skidGain.gain.setTargetAtTime(active && level >= 0 ? 0.035 + level * 0.008 : 0, t, 0.05);
    this.skidFilter.frequency.setTargetAtTime(1100 + Math.max(0, level) * 350, t, 0.08);
    const wind = Math.min(1, speed / 46);
    this.windGain.gain.setTargetAtTime(active ? wind * wind * 0.02 + air * .037 + (boost ? 0.018 : 0) : 0, t, 0.2);
    this.windFilter.frequency.setTargetAtTime(480 + wind * 900 + air * 1020 + (boost ? 700 : 0), t, 0.2);
    const bed = this.score.active ? .89 : .42;
    const focus = state.paused ? .32 : t < this.duckUntil ? .80 : t < this.accentUntil ? .86 : 1;
    this.music.gain.setTargetAtTime(bed * (this.musicLevel ?? 1) * focus, t, focus < 1 ? .035 : .14);
    if (!this.song && this.after && t > this.after.at) this.play(this.after.name);
    if (!this.song || this.muted || this.score.active) return;
    const len = 60 / (this.song.bpm * this.tempo) / 4;
    if (this.nextStep < t - 0.3) this.nextStep = t + 0.05; // resumed after a stall
    while (this.nextStep < t + 0.18) {
      this.playStep(this.nextStep, len);
      this.nextStep += len;
      this.step++;
    }
  }
}
