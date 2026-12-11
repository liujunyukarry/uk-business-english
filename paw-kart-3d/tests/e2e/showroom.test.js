import assert from "node:assert/strict";
import test from "node:test";
import { launch, openRace, serve } from "./browser.js";
import { CHARACTERS } from "../../dist/race.js";

test("touch showroom: tap deploys, drag rotates, driver changes preserve the roster and bound the cache", { timeout: 210000 }, async t => {
  const server = await serve(), browser = await launch();
  t.after(async () => { await browser.close(); server.close(); });
  const { page, finger, errors } = await openRace(browser, server.url, {
    width: 390, height: 844, start: false,
    init: () => localStorage.setItem("paw-kart-v1", JSON.stringify({ races: 14, trackLicense: 5, reduced: true })),
  });
  await page.touchscreen.tap(192, 410);
  await page.waitForFunction(() => [...window.__pk.kartCache.values()][0].userData.vis.preview > 0);
  await finger.down(1, { x: 148, y: 408 });
  await finger.move(1, { x: 246, y: 405 });
  await finger.up(1);
  await page.waitForFunction(() => [...window.__pk.kartCache.values()][0].rotation.y > .3);
  await page.tap("#open-garage");
  assert.deepEqual(await page.locator("[data-character] b").allTextContents(), CHARACTERS.map(c => c.name));
  await page.evaluate(() => Promise.all([...document.querySelectorAll("#characters img")].map(img => img.decode())));
  const checks = await page.evaluate(() => {
    const cards = [...document.querySelectorAll("[data-character]")], checks = [];
    for (const model of ["classic", "steam"]) {
      document.querySelector('[data-tab="karts"]').click();
      document.querySelector('[data-kart="' + model + '"]').click();
      document.querySelector('[data-tab="characters"]').click();
      for (const card of cards) {
        card.click();
        const { kartCache, save } = window.__pk;
        const current = kartCache.get("hero-" + save.character + "@" + save.kart);
        checks.push(current?.userData.kind === card.dataset.character && current?.userData.boots.length === 2
          && save.kart === model && kartCache.size <= 12);
      }
    }
    return checks;
  });
  assert.equal(checks.length, 16);
  assert(checks.every(Boolean));
  await page.tap("#picker-done");
  await page.waitForFunction(() => window.__pk.kartCache.get("hero-milo@steam").userData.vis.preview > 0);
  assert.deepEqual(errors, []);
});
