// One download per theme. The menu loops 24 bars and each race lap
// has its own 16-bar arrangement, all at the same tempo within a theme.
const TEMPO = { menu:100, meadow:146, candy:126, starlight:128, snow:136, desert:130, harbour:116, grove:110, citadel:152, orbit:142, mine:148, reef:124 };
// The ring, three charge tiers and tank signal share a D/A motif.
// Transpose the motif to the tonic of each arrangement in render-score.py.
const CUE_SHIFT = { meadow:-2, candy:3, starlight:-5, snow:1, desert:0, harbour:-4, grove:0, citadel:-2, orbit:-2, mine:0, reef:-2 };
const MELODIC = new Set(["ring", "drift1", "drift2", "drift3", "nitroReady"]);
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
  spring: [13.390, 0.54],
  ring: [13.930, 0.53],
  landing: [14.460, 0.37],
  springJet: [14.830, 0.61],
  mini: [15.440, 0.23],
  release2: [15.670, 0.53],
  release3: [16.200, 0.69],
  cut: [16.890, 0.18],
};

const KIT_SECONDS = Math.max(...Object.values(KIT).map(([start, length]) => start + length));

// libmp3lame stores a 576-sample lead, plus 529 for decoding. Some
// decoders honour the gapless tag, others return all 1152-sample frames.
// Detect the latter on the ORIGINAL sample grid, even after resampling.
// Two samples of tolerance cover integer rounding at both rates.
function decodedLead(buffer, seconds, hz) {
  const samples = buffer.duration * hz;
  const extra = samples - seconds * hz;
  const whole = Math.round(samples / 1152) * 1152;
  return extra >= 1105 - 2 && extra < 1105 + 1152 + 2 && Math.abs(whole - samples) < 2
    ? 1105 / hz : 0;
}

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
    this.lap = 1;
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
    // The next section may already be scheduled on the next downbeat.
    this.fade(this.outgoing, this.context.currentTime);
    this.active = this.outgoing = null;
    this.lap = 1;
  }
  async play(name, lap = 1) {
    this.stop();
    this.name = name;
    this.lap = name === "menu" ? 1 : lap;
    this.loadKit();
    const request = new AbortController();
    this.request = request;
    try {
      const buffer = await recording(this.context, name, request.signal);
      if (this.request !== request) return;
      this.section(buffer, this.context.currentTime + .025);
    } catch {
      // Audio is optional. The local Web Audio arrangement covers a failed download.
    }
  }
  section(buffer, at) {
    const ctx = this.context, bar = 240 / TEMPO[this.name];
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    source.buffer = buffer;
    source.loop = true;
    const startBar = (this.lap - 1) * 16;
    const menu = this.name === "menu";
    const lead = decodedLead(buffer, (menu ? 24 : 48) * bar, 44100);
    source.loopStart = lead + startBar * bar;
    source.loopEnd = Math.min(buffer.duration, lead + (menu ? 24 : startBar + 16) * bar);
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
  setLap(lap) {
    if (!this.name || this.name === "menu" || lap <= this.lap || lap > 3) return;
    this.lap = lap; // Keep the requested section even if decoding is still in flight.
    const part = this.active;
    if (!part) return;
    const now = this.context.currentTime;
    if (this.outgoing && now < part.at) {
      // A second change before the downbeat replaces the queued part.
      part.source.stop(now);
      this.section(part.source.buffer, part.at);
      return;
    }
    const next = part.at + Math.max(1, Math.ceil((now + .05 - part.at) / part.bar)) * part.bar;
    this.fade(part, next);
    this.outgoing = part;
    this.section(part.source.buffer, next);
  }
  effect(name, level = 1, rate = 1) {
    if (!this.kit || !KIT[name]) return false;
    const [start, length] = KIT[name];
    // An older cached bank can be missing the last slots. Let the live
    // synthesiser take over instead of starting a silent source past its end.
    if (start + length > this.kit.duration + .001) return false;
    const src = this.context.createBufferSource(), gain = this.context.createGain();
    src.buffer = this.kit;
    // The duration in start() uses source seconds. A change of key or
    // engine pitch must not bleed into the following sound.
    src.playbackRate.value = MELODIC.has(name) ? 2 ** ((CUE_SHIFT[this.name] ?? 0) / 12) : rate;
    gain.gain.value = level;
    src.connect(gain);
    gain.connect(this.effects);
    src.onended = () => { src.disconnect(); gain.disconnect(); };
    src.start(this.context.currentTime, decodedLead(this.kit, KIT_SECONDS, 32000) + start, length);
    return true;
  }
}
