import assert from "node:assert/strict";
import test from "node:test";
import { launch, openRace, serve } from "./browser.js";

test("the drift cue names the controls still holding the slide, in either release order", {timeout:180000}, async t => {
  const server = await serve();
  t.after(() => server.close());
  const browser = await launch();
  t.after(() => browser.close());
  const { page, finger, errors } = await openRace(browser, server.url, {width:412, height:820});
  // Pin the charge between thresholds. Real touches, layout, hit testing,
  // input sampling and the HUD keep running during both release sequences.
  await page.evaluate(() => {
    const {race,save} = window.__pk;
    Object.assign(save, {autoDrift:true, learnedDrift:true, slideSteer:false});
    race.phase = "racing";
    race.step = () => {};
    Object.assign(race.player, {distance:175, speed:32, drifting:true, driftDirection:1, driftBend:1, drift:.8});
  });
  const cue = (text, tier) => page.waitForFunction(([label, stage]) =>
    document.querySelector("#drift-label").innerText === label &&
    document.querySelector("#drift-button small").innerText === stage, [text, tier]);
  await finger.down(1, {x:319,y:420});
  await finger.down(2, "#drift-button");
  await cue("同时松开 · 蓝焰加速", "一阶");
  await finger.up(2);
  await cue("松开方向 · 蓝焰加速", "一阶");
  await page.evaluate(() => { window.__pk.race.player.drift = 1.6; });
  await finger.down(3, "#drift-button");
  await cue("同时松开 · 橙焰加速", "二阶");
  await finger.up(1);
  await cue("松开漂移 · 橙焰加速", "二阶");
  await finger.up(3);
  await page.evaluate(() => Object.assign(window.__pk.race.player, {drifting:false, drift:0}));
  await page.waitForFunction(() => document.querySelector("#drift-button small").innerText === "漂移");
  assert.deepEqual(errors, []);
});

test("a stationary steering thumb survives a long bend, then a missed lift cannot steer on its own", {timeout:180000}, async t => {
  const server = await serve();
  t.after(() => server.close());
  const browser = await launch();
  t.after(() => browser.close());
  const { page, finger, input, errors } = await openRace(browser, server.url, {width:430, height:932});
  await page.waitForFunction(() => window.__pk.race.phase === "racing");
  await finger.down(1, {x:390, y:700});
  assert.equal((await input()).steer, 1);
  await page.waitForTimeout(4700);
  assert.equal((await input()).steer, 1, "a real thumb remains held without a move");
  await page.evaluate(() => { window.__dropEnds = true; });
  await finger.up(1);
  await page.evaluate(() => { window.__dropEnds = false; });
  await page.waitForFunction(() => window.__pk.getInput().steer === 0, null, {timeout:4500});
  assert.deepEqual(errors, []);
});
