// Bar lengths match the recorded arrangements. Race masters contain the
// sixteen-bar head followed by an eight-bar final-lap variation.
const TEMPO = { menu:100, meadow:146, candy:126, starlight:128, snow:136, desert:130, harbour:116, grove:110, citadel:152, orbit:142, mine:148, reef:124 };
const KIT = {
  tap: [0.000, 0.2],
  tick: [0.200, 0.29],
  go: [0.490, 0.78],
  driftStart: [1.270, 0.32],
  drift1: [1.590, 0.43],
  drift2: [2.020, 0.43],
  drift3: [2.450, 0.43],
  release: [2.880, 0.45],
  nitroReady: [3.330, 0.48],
  nitro: [3.810, 1.15],
  boost: [4.960, 0.67],
  transform: [5.630, 0.48],
  coin: [6.110, 0.34],
  pass: [6.450, 0.28],
  bump: [6.730, 0.35],
  wall: [7.080, 0.53],
  pickup: [7.610, 0.68],
  lastLap: [8.290, 1.7],
  finish: [9.990, 1.7],
  podium: [11.690, 1.7],
};

async function recording(context, name, signal) {
  const url = new URL('./assets/audio/' + name + '.mp3', import.meta.url);
  url.search = new URL(import.meta.url).search;
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error('Audio ' + response.status);
  return context.decodeAudioData(await response.arrayBuffer());
}

export class PitScore {
  constructor(context, music, effects) {
    this.context = context;
    this.music = music;
    this.effects = effects;
    this.name = '';
    this.active = null;
    this.kit = null;
    this.loadingKit = false;
    this.final = false;
  }
  loadKit() {
    if (this.kit || this.loadingKit) return;
    this.loadingKit = true;
    recording(this.context, 'pit-kit')
      .then(buffer => { this.kit = buffer; })
      .catch(() => {})
      .finally(() => { this.loadingKit = false; });
  }
  fade(part, at) {
    if (!part) return;
    const gain = part.gain.gain;
    if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(at);
    else {
      gain.cancelScheduledValues(at);
      gain.setValueAtTime(gain.value, at);
    }
    gain.linearRampToValueAtTime(0, at + .075);
    part.source.stop(at + .08);
  }
  stop() {
    this.request?.abort();
    this.request = null;
    this.name = '';
    this.fade(this.active, this.context.currentTime);
    // A final-lap section may already be scheduled on the next downbeat.
    this.fade(this.outgoing, this.context.currentTime);
    this.active = this.outgoing = null;
    this.final = false;
  }
  async play(name) {
    this.stop();
    this.name = name;
    this.loadKit();
    const request = new AbortController();
    this.request = request;
    try {
      const buffer = await recording(this.context, name, request.signal);
      if (this.request !== request) return;
      this.section(buffer, this.context.currentTime + .025, this.final);
    } catch {
      // Audio is optional. The local Web Audio arrangement covers a failed download.
    }
  }
  section(buffer, at, final) {
    const ctx = this.context, bar = 240 / TEMPO[this.name];
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = final ? 16 * bar : 0;
    source.loopEnd = Math.min(buffer.duration, (final ? 24 : 16) * bar);
    source.connect(gain);
    gain.connect(this.music);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(1, at + .045);
    const part = { source, gain, at, bar };
    source.onended = () => {
      source.disconnect();
      gain.disconnect();
      if (this.outgoing === part) this.outgoing = null;
    };
    source.start(at, source.loopStart);
    this.active = part;
  }
  finalLap() {
    if (this.final || this.name === 'menu') return;
    this.final = true;
    const part = this.active;
    if (!part) return;
    const next = part.at + Math.max(1, Math.ceil((this.context.currentTime + .05 - part.at) / part.bar)) * part.bar;
    this.fade(part, next);
    this.outgoing = part;
    this.section(part.source.buffer, next, true);
  }
  effect(name, level = 1) {
    if (!this.kit || !KIT[name]) return false;
    const src = this.context.createBufferSource(), gain = this.context.createGain();
    const [start, length] = KIT[name];
    src.buffer = this.kit;
    gain.gain.value = level;
    src.connect(gain);
    gain.connect(this.effects);
    src.onended = () => { src.disconnect(); gain.disconnect(); };
    src.start(this.context.currentTime, start, length);
    return true;
  }
}
