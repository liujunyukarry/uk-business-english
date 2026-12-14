// Render the sound handbook's eight six-second clips with the game mixer.
// Run from the game directory with Chromium and ffmpeg installed.
//   node tools/engine-samples.mjs docs/qa-2.19/engines.mp3
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
import { launch, serve } from "../tests/e2e/browser.js";
import { SERIES } from "../dist/garage.js";

const output = process.argv[2] ?? "engines.mp3";
const server = await serve();
const browser = await launch();
try {
  const page = await browser.newPage();
  await page.route(server.url, (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html>" }));
  await page.goto(server.url);
  await page.evaluate(async () => {
    const { KartAudio } = await import("./audio.js");
    const bytes = await (await fetch("./assets/audio/pit-kit.mp3")).arrayBuffer();
    const rate = 44100;
    const kit = await new OfflineAudioContext(1, 1, rate).decodeAudioData(bytes);

    window.recordMotor = async (name) => {
      const context = new OfflineAudioContext(1, 6 * rate, rate);
      let now = 0,
        seed = 19307;
      // Keep the noise bed and every control change identical between cars.
      Math.random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
      window.AudioContext = function () {
        return context;
      };
      Object.defineProperty(context, "currentTime", { get: () => now });
      context.resume = async () => {};
      const audio = new KartAudio();
      audio.unlock();
      audio.score.kit = kit;
      audio.fitMotor(name);
      for (let i = 0; i < 360; i++) {
        now = i / 60;
        if (i === 8) audio.cue("transform");
        if (i === 18) audio.cue("previewJet", { series: name });
        if (i === 246) audio.cue("nitro");
        const t = Math.max(0, now - 1.6),
          boost = now > 4.1;
        const speed = boost ? 49 - 7 * Math.exp(-3.4 * (now - 4.1)) : 35 * (1 - Math.exp(-1.6 * t));
        audio.update(speed, t > 0 && now < 5.65, { boost });
      }
      const samples = (await context.startRendering()).getChannelData(0);
      let peak = 0;
      for (let i = 0; i < samples.length; i++) {
        // Uniform gain, no per-model normalization. Fade the final 200 ms.
        samples[i] *= 2 * Math.min(1, (samples.length - 1 - i) / (0.2 * rate - 1));
        peak = Math.max(peak, Math.abs(samples[i]));
      }
      const data = new Uint8Array(samples.buffer);
      let encoded = "";
      for (let i = 0; i < data.length; i += 16384)
        encoded += String.fromCharCode(...data.subarray(i, i + 16384));
      return { pcm: btoa(encoded), peak };
    };
  });
  const parts = [];
  for (const { id } of SERIES) {
    const clip = await page.evaluate((name) => window.recordMotor(name), id);
    assert(clip.peak > 0 && clip.peak < 1, id + " has a silent or clipped sample");
    parts.push(Buffer.from(clip.pcm, "base64"));
    console.log(id, parts.length * 6 - 6, "s", clip.peak.toFixed(4));
  }
  const result = spawnSync(
    "ffmpeg",
    [
      "-nostdin",
      "-y",
      "-v",
      "error",
      "-f",
      "f32le",
      "-ac",
      "1",
      "-ar",
      "44100",
      "-i",
      "-",
      "-c:a",
      "libmp3lame",
      "-b:a",
      "96k",
      "-map_metadata",
      "-1",
      output,
    ],
    { input: Buffer.concat(parts) },
  );
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stderr.toString());
} finally {
  await browser.close();
  server.close();
}
