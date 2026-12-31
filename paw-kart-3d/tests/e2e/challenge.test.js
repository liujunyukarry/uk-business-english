import assert from "node:assert/strict";
import { test } from "node:test";
import { launch, openRace, serve } from "./browser.js";

const store = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("paw-kart-v1")));
const entry = (page) =>
  page.evaluate(() => {
    const { race } = window.__pk;
    return [
      race.track.index,
      race.difficulty,
      race.rules,
      race.sameKart,
      race.racers.map((r) => [r.character.id, r.kart, r.gridSlot]),
    ];
  });
async function preview(t, track) {
  const server = await serve(),
    browser = await launch();
  t.after(async () => {
    await browser.close();
    server.close();
  });
  const url = new URL(server.url);
  url.searchParams.set("challenge", track);
  return openRace(browser, url.href, {
    width: 320,
    height: 480,
    start: false,
    init: () => {
      if (!localStorage.getItem("paw-kart-v1"))
        localStorage.setItem(
          "paw-kart-v1",
          JSON.stringify({
            races: 35,
            trackLicense: 1,
            openGarage: false,
            muted: true,
            character: "white",
            kart: "jet4",
            difficulty: "easy",
            format: "cup",
            rules: "item",
            track: 1,
            records: { "speed-0-normal": 123 },
            checkpoints: { saved: { round: 1, scores: [15, 8, 7, 6, 5, 4, 3, 2] } },
          }),
        );
    },
  });
}

test(
  "a link previews locked tracks but never skips the license or starts a race on its own",
  { timeout: 180000 },
  async (t) => {
    const { page, errors } = await preview(t, 29);
    const before = await store(page);
    assert.equal(await page.innerText("#challenge-name"), "月蚀引力井");
    assert.equal(await page.locator("#challenge-track option").count(), 48);
    assert.match(await page.innerText("#challenge-note"), /5 星执照/);
    await page.tap("#challenge-start");
    assert.equal(await page.innerText("#challenge-start"), "开始挑战");
    assert.equal(await page.evaluate(() => window.__pk.mode), "home");
    await page.tap("#close-challenge");
    assert.deepEqual(await store(page), before);
    await page.tap("#garage-menu");
    await page.tap("#help");
    await page.tap('[data-lesson="1"]');
    await page.tap("#challenge-school");
    assert.equal(await page.inputValue("#challenge-track"), String(before.track));
    await page.keyboard.press("Escape");
    assert.deepEqual(await store(page), before);
    assert.deepEqual(errors, []);
  },
);

test(
  "a fixed-grid challenge has its own record, repeatable field and three splits without disturbing a saved cup",
  { timeout: 240000 },
  async (t) => {
    const { page, errors } = await preview(t, 33);
    const before = await store(page);
    assert.equal(await page.innerText("#challenge-target"), "00:53.389");
    await page.tap("#challenge-start");
    await page.waitForSelector("#hud");
    const field = await entry(page);
    assert.deepEqual(field.slice(0, 4), [33, "master", "speed", true]);
    assert.deepEqual(field[4][0], ["gold", "classic", 0]);
    assert(field[4].every((r) => r[1] === "classic"));
    assert.deepEqual(await page.locator("#cup-progress bdi").allInnerTexts(), ["同场挑战", "大师 · 同款"]);
    await page.tap("#pause");
    await page.tap("#restart");
    assert.deepEqual(await entry(page), field);
    await page.waitForFunction(() => window.__pk.race.phase === "racing");
    // Isolate the results UI. Place the driver just before the third line
    // after two splits, leaving the final crossing to the normal simulation.
    const id = await page.evaluate(() => {
      const r = window.__pk.race,
        p = r.player;
      p.lapTimes = [18.1261, 35.7829];
      r.time = 54;
      p.distance = p.previous = r.track.length * r.laps - 0.2;
      p.speed = 35;
      return r.track.config.id;
    });
    await page.waitForSelector("#recap-splits");
    assert.equal(await page.getAttribute("#view-splits", "aria-pressed"), "true");
    const gaps = await page.locator("#recap-splits tbody td:last-child").allInnerTexts();
    assert.deepEqual(gaps.slice(0, 2), ["−0.100", "+0.100"]);
    assert.match(gaps[3], /^\+0\.6/);
    await page.tap("#view-compare");
    assert.equal(await page.isVisible("#recap-splits"), false);
    await page.tap("#view-board");
    assert.equal(await page.locator("#recap-board tr").count(), 8);
    const saved = await store(page);
    const key = "challenge-7-" + id;
    assert(saved.records[key] > 54);
    assert.equal(saved.races, 36);
    assert.equal(saved.trackLicense, 2);
    assert.equal(saved.records["speed-0-normal"], 123);
    await page.tap("#next-race");
    assert.deepEqual(await entry(page), field);
    await page.tap("#pause");
    await page.tap("#home");
    await page.waitForSelector("#start");
    const after = await store(page);
    for (const k of [
      "character",
      "kart",
      "sameKart",
      "rules",
      "difficulty",
      "format",
      "cup",
      "track",
      "checkpoints",
    ])
      assert.deepEqual(after[k], before[k], k);
    assert.equal(after.races, 36);
    await page.reload();
    await page.waitForSelector("#challenge-best");
    assert.match(await page.innerText("#challenge-best"), /^00:54\./);
    assert.equal(await page.evaluate(() => window.__pk.mode), "home");
    assert.deepEqual(errors, []);
  },
);
