import assert from "node:assert/strict";
import test from "node:test";
import { launch, openRace, serve } from "./browser.js";

test("mobile sound unlock, recorded score, all three lap sections and music-only volume", { timeout: 180000 }, async t => {
  const server = await serve(), browser = await launch();
  t.after(async () => { await browser.close(); server.close(); });
  const {page, errors} = await openRace(browser, server.url, {width:390, height:844, start:false});
  const clips = [];
  page.on("response", response => { if (new URL(response.url()).pathname.endsWith(".mp3")) clips.push(response.url()); });
  await page.tap("#garage-menu");
  assert.equal(await page.getAttribute("#sound","aria-label"), "开启声音");
  await page.tap("#sound");
  await page.waitForFunction(() => window.__pk.audio.score?.active && window.__pk.audio.score.kit, null, {timeout:45000});
  assert.equal(await page.getAttribute("#sound","aria-label"), "关闭声音");
  const menuBars = await page.evaluate(() => {
    const part = window.__pk.audio.score.active;
    return (part.source.loopEnd - part.source.loopStart) / part.bar;
  });
  assert(Math.abs(menuBars - 24) < .01);
  assert(clips.every(url => /\/(menu|pit-kit)\.mp3\?v=/.test(url)));
  await page.tap("#settings");
  await page.locator("#music-level").fill("0");
  await page.tap("#done-settings");
  assert.equal(await page.evaluate(() => window.__pk.audio.musicLevel), 0);
  assert.equal(await page.evaluate(() => window.__pk.audio.muted), false);
  await page.tap("#sound");
  assert.equal(await page.evaluate(() => window.__pk.audio.muted), true);
  await page.tap("#sound");
  await page.tap("#start");
  await page.waitForFunction(() => window.__pk.audio.score.active && window.__pk.audio.songName==="meadow");
  const sections = await page.evaluate(async () => {
    const { audio } = window.__pk, score = audio.score, first = score.active;
    const samples = ["nitro", "spring", "ring", "landing", "springJet", "mini", "release", "release2", "release3", "cut"];
    const played = score.kit.duration >= 17.069 && samples.every(name => score.effect(name, .01));
    const describe = part => ({
      beat: (part.at - first.at) / first.bar,
      start: (part.source.loopStart - first.source.loopStart) / first.bar,
      end: (part.source.loopEnd - first.source.loopStart) / first.bar,
      shared: first.source.buffer === part.source.buffer,
    });
    audio.secondLap();
    const second = describe(score.active);
    while (audio.ctx.currentTime < score.active.at + .12) await new Promise(r => setTimeout(r, 25));
    audio.finalLap();
    return { parts: [describe(first), second, describe(score.active)], played, muted: audio.muted };
  });
  for (const [i, part] of sections.parts.entries()) {
    assert(Math.abs(part.beat - Math.round(part.beat)) < .001);
    assert(Math.abs(part.start - 16*i) < .001 && Math.abs(part.end - 16*(i+1)) < .01);
    assert(part.shared);
  }
  assert(sections.parts[2].beat > sections.parts[1].beat);
  assert(sections.played && !sections.muted);
  assert.equal(clips.filter(url => url.includes("/meadow.mp3")).length, 1);
  // Starting muted in a new race must not play the previous final lap or
  // restart on the first lap when the user enables sound on lap two.
  await page.evaluate(() => {
    const { audio } = window.__pk;
    audio.muted = true;
    audio.startRace(0);
    audio.secondLap();
    audio.muted = false;
    audio.unlock();
  });
  await page.waitForFunction(() => window.__pk.audio.score.active);
  assert.equal(await page.evaluate(() => window.__pk.audio.score.lap), 2);
  assert.deepEqual(errors, []);
});

test("a missing music asset leaves the garage, synthesised music and race operational", {timeout:120000}, async t => {
  const server=await serve(), browser=await launch();
  t.after(async () => { await browser.close(); server.close(); });
  const {page, errors}=await openRace(browser, server.url, {start:false});
  await page.route("**/assets/audio/*.mp3*", route => route.abort());
  await page.tap("#garage-menu");
  await page.tap("#sound");
  await page.waitForFunction(()=>window.__pk.audio.step>1);
  assert.equal(await page.evaluate(()=>window.__pk.audio.score.active), null);
  await page.evaluate(() => {
    for (let tier = 0; tier <= 3; tier++)
      window.__pk.audio.cue("drift", { cut: true, mini: !tier, level: tier || 1 });
  });
  await page.tap("#start");
  await page.waitForFunction(()=>window.__pk.race?.phase==="racing");
  assert.deepEqual(errors, []);
});
