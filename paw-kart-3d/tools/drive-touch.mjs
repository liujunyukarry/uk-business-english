// Run a fresh career race by steering with browser touch events. Read the
// road to choose inputs, leaving race position, clock and AI under game control.
import assert from "node:assert/strict";
import { launch, openRace, serve } from "../tests/e2e/browser.js";

const server = await serve();
const browser = await launch();
try {
  const { page, finger, errors } = await openRace(browser, server.url, {
    width: 390, height: 844, start: false,
  });
  await page.tap("#start");
  let steering = 0, releaseUntil = 0;
  for (let i = 0; i < 2000; i++) {
    const state = await page.evaluate(() => {
      const { race, mode } = window.__pk, p = race.player;
      return {
        phase: race.phase, mode, time: race.time, finished: p.finish !== null,
        lane: p.lane, bend: race.track.curvature(p.distance + 8),
        drift: p.drifting && p.drift > 0.66,
        item: !!p.item && !p.roulette, special: p.special >= 100 && !race.specialWasted(),
      };
    });
    if (state.mode === "result") break;
    if (state.finished) {
      if (steering) await finger.up(1);
      // A close finish can switch to results while Chrome is dispatching
      // the next tap. Let the rest of the field cross normally.
      await page.waitForFunction(() => window.__pk.mode === "result", null, { timeout: 90000 });
      break;
    } else if (state.phase === "racing") {
      if (state.drift) releaseUntil = state.time + 0.42;
      let direction = 0;
      if (state.time >= releaseUntil) {
        if (Math.abs(state.bend) > 0.008) direction = -Math.sign(state.bend);
        else if (Math.abs(state.lane) > 1.8) direction = -Math.sign(state.lane);
      }
      if (direction !== steering) {
        if (steering) await finger.up(1);
        if (direction) await finger.down(1, { x: direction < 0 ? 60 : 330, y: 744 });
        steering = direction;
      }
      if (state.item) { await finger.down(2, "#item-button"); await finger.up(2); }
      if (state.special) { await finger.down(3, "#special-button"); await finger.up(3); }
    }
    await page.waitForTimeout(100);
  }
  await page.waitForFunction(() => {
    const row = document.querySelector(".result-table tr:last-child");
    return row && Number(getComputedStyle(row).opacity) > 0.99;
  }, null, { timeout: 15000 });
  const summary = await page.evaluate(() => {
    const { save, race } = window.__pk;
    return {
      build: document.documentElement.dataset.build, races: save.races,
      stars: save.trackLicense, drifts: race.player.drifts, learned: save.learnedDrift,
      used: race.player.specialsUsed, seconds: race.player.finish,
    };
  });
  assert.deepEqual(errors, []);
  assert.equal(summary.races, 1);
  assert.equal(summary.stars, 2);
  assert(summary.drifts > 0 && summary.learned);
  assert(summary.seconds > 0);
  if (process.env.QA_SCREENSHOT) await page.screenshot({ path: process.env.QA_SCREENSHOT });
  console.log(await page.locator("#dialog-content").innerText(), summary);
} finally {
  await browser.close();
  server.close();
}
