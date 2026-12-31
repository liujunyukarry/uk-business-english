import assert from "node:assert/strict";
import test from "node:test";
import { launch, openRace, serve } from "./browser.js";

async function visit(t, init) {
  const server = await serve();
  t.after(() => server.close());
  const browser = await launch();
  t.after(() => browser.close());
  return openRace(browser, server.url, { width: 360, height: 720, init, slow: true, start: false });
}

test("a locked ticket offers a playable step, preserving race settings and cup progress", {timeout: 180000}, async t => {
  const {page, errors} = await visit(t, () => localStorage.setItem("paw-kart-v1", JSON.stringify({
    track: 45, openGarage: false, trackLicense: 1, rules: "speed", difficulty: "master", sameKart: true,
    checkpoints: { saved: {round: 1} },
  })));
  await page.tap("#garage-menu");
  const change = page.locator("#license-route");
  assert(await page.isDisabled("#start"));
  assert.match(await change.innerText(), /1 星.*星环出发港/);
  await change.tap();
  assert.equal(await page.innerText("#ticket-name"), "星环出发港");
  assert(await page.isEnabled("#start"));
  assert(await change.isHidden());
  const state = () => page.evaluate(() => [__pk.mode, __pk.save.format, __pk.save.rules, __pk.save.difficulty,
    __pk.save.sameKart, __pk.save.trackLicense, __pk.save.checkpoints.saved.round]);
  assert.deepEqual(await state(), ["home", "single", "speed", "master", true, 1, 1]);
  await page.tap("#open-course");
  await page.selectOption("#format", "cup");
  await page.tap('[data-division="3"]');
  await page.tap('[data-cup="15"]');
  await page.tap("#picker-done");
  await page.setViewportSize({width: 568, height: 320});
  assert(await page.isDisabled("#start"));
  assert.match(await change.innerText(), /1 星.*初航/);
  await change.tap();
  assert.deepEqual(await state(), ["home", "cup", "speed", "master", true, 1, 1]);
  assert.match(await page.innerText("#ticket-name"), /初航/);
  assert(await page.isEnabled("#start"));
  assert.deepEqual(errors, []);
});

test("a stationary pedal stays down while captured and a swallowed lift still clears it", {timeout: 180000}, async t => {
  const {page, finger, input, errors} = await visit(t, () => localStorage.setItem("paw-kart-v1",
    JSON.stringify({autoGas: false, muted: true})));
  await page.tap("#start");
  await page.waitForFunction(() => window.__pk.race?.phase === "racing");
  await finger.down(1, "#accelerate");
  await page.waitForTimeout(4700);
  assert.equal((await input()).throttle, true);
  await finger.up(1);
  assert.equal((await input()).throttle, false);
  await finger.down(2, "#accelerate");
  assert.equal((await input()).throttle, true);
  await page.evaluate(() => window.__dropEnds = true);
  await finger.up(2);
  await page.evaluate(() => window.__dropEnds = false);
  await page.waitForFunction(() => !window.__pk.getInput().throttle, null, { timeout: 12000 });
  assert.deepEqual(errors, []);
});

test("changing the available map height preserves the shape of turns and markers", {timeout: 180000}, async t => {
  const {page, errors} = await visit(t);
  await page.tap("#start");
  await page.waitForFunction(() => window.__pk.race?.phase === "racing");
  for (const height of [844, 568, 720]) {
    await page.setViewportSize({width: 360, height});
    await page.waitForFunction(() => {
      const c = document.querySelector("#minimap");
      const {a, d} = c.getContext("2d").getTransform();
      return c.height === Math.round(c.getBoundingClientRect().height) && a > 0 && a !== 1 && a === d;
    }, null, {timeout: 10000});
  }
  assert.deepEqual(errors, []);
});
