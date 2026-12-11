import assert from "node:assert/strict";
import test from "node:test";
import { launch, openRace, serve } from "./browser.js";

test("mobile sound unlock, recorded score, last-lap downbeat and music-only volume", { timeout: 180000 }, async t => {
  const server = await serve(), browser = await launch();
  t.after(async () => { await browser.close(); server.close(); });
  const {page, errors} = await openRace(browser, server.url, {width:390, height:844, start:false});
  const clips = [];
  page.on("response", response => { if (new URL(response.url()).pathname.endsWith(".mp3")) clips.push(response.url()); });
  assert.equal(await page.getAttribute("#sound","aria-label"), "开启声音");
  await page.tap("#sound");
  await page.waitForFunction(() => window.__pk.audio.score?.active && window.__pk.audio.score.kit, null, {timeout:45000});
  assert.equal(await page.getAttribute("#sound","aria-label"), "关闭声音");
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
  const section = await page.evaluate(() => {
    const {audio} = window.__pk, score = audio.score, first = score.active;
    audio.finalLap();
    const last = score.active;
    return {beat:(last.at-first.at)/first.bar, from:last.source.loopStart/first.bar, to:last.source.loopEnd/first.bar,
      sameBuffer:first.source.buffer===last.source.buffer, direct:score.effect("nitro"), muted:audio.muted};
  });
  assert(Math.abs(section.beat - Math.round(section.beat)) < .001);
  assert(Math.abs(section.from-16)<.001 && Math.abs(section.to-24)<.01);
  assert(section.sameBuffer && section.direct && !section.muted);
  assert.deepEqual(errors, []);
});

test("a missing music asset leaves the garage, synthesised music and race operational", {timeout:120000}, async t => {
  const server=await serve(), browser=await launch();
  t.after(async () => { await browser.close(); server.close(); });
  const {page, errors}=await openRace(browser, server.url, {start:false});
  await page.route("**/assets/audio/*.mp3*", route => route.abort());
  await page.tap("#sound");
  await page.waitForFunction(()=>window.__pk.audio.step>1);
  assert.equal(await page.evaluate(()=>window.__pk.audio.score.active), null);
  await page.tap("#start");
  await page.waitForFunction(()=>window.__pk.race?.phase==="racing");
  assert.deepEqual(errors, []);
});
