import test from "node:test";
import assert from "node:assert/strict";
import { launch, openRace, serve } from "./browser.js";

test("the spring prompt replaces the drift lesson, pause freezes flight and a clean landing plays once", { timeout: 180000 }, async t => {
  const server = await serve(), browser = await launch();
  t.after(async () => { await browser.close(); server.close(); });
  const { page, errors } = await openRace(browser, server.url, { width: 320, height: 568 });
  await page.waitForFunction(() => window.__pk.race.phase === "racing", null, {timeout: 60000});
  await page.evaluate(() => {
    const { race, audio } = window.__pk, plate = race.springs[0];
    // Line up on the meadow entry, then allow the normal accumulator, audio,
    // HUD, camera and render loop to run without injecting any events.
    for (const o of race.racers.slice(1)) { o.rescue = 90; o.distance = -220; }
    for (const box of race.boxes) box.cooldown = 90;
    // Approach from the inside, allowing for the outside push through the bend.
    const lane = plate.lane - 1.8;
    Object.assign(race.player, {
      lane, previousLane: lane, distance: plate.distance - 62, speed: 32,
      steer: 0, lateral: 0, item: "boost", item2: "banana", roulette: 0, roulette2: 0,
    });
    window.cues = [];
    window.cueFrames = [];
    const cue = audio.cue.bind(audio);
    audio.cue = (type, e) => {
      if (["spring","ring","landing"].includes(type)) {
        window.cues.push(type);
        queueMicrotask(() => {
          window.cueFrames.push(document.querySelector("#drift-label.spring")?.textContent ?? "");
        });
      }
      cue(type, e);
    };
  });
  await page.waitForFunction(() => document.querySelector("#drift-label.spring")?.textContent.includes("弹板"));
  const layout = await page.evaluate(() => {
    const box = selector => document.querySelector(selector).getBoundingClientRect();
    const swap = box("#swap-button");
    return {
      top: swap.top, map: box("#mapbox").bottom, bottom: swap.bottom, item: box("#item-button").top,
      right: swap.left > innerWidth * .67, oneLine: box(".lap").height < 30,
      hidden: box("#turn-coach").width === 0, bar: box("#drift-fill").width,
    };
  });
  assert(layout.top > layout.map && layout.item > layout.bottom, JSON.stringify(layout));
  assert(layout.right && layout.oneLine && layout.hidden && layout.bar === 0);
  await page.waitForFunction(() => {
    if (window.__pk.race.player.lift < 1) return false;
    document.querySelector("#pause").click();
    return true;
  });
  await page.waitForSelector("#resume");
  const atPause = await page.evaluate(() => window.__pk.race.player.lift);
  await page.waitForTimeout(360);
  assert.equal(await page.evaluate(() => window.__pk.race.player.lift), atPause);
  await page.tap("#resume");
  await page.waitForFunction(() => window.cues.includes("landing"), null, { timeout: 30000 });
  const outcome = await page.evaluate(() => {
    const p = window.__pk.race.player;
    return [window.cues, p.springBoosts, p.flight, p.lift, p.item, p.item2];
  });
  assert.deepEqual(outcome, [["spring", "ring", "landing"], 1, null, 0, "boost", "banana"]);
  const frames = await page.evaluate(() => window.cueFrames);
  assert.match(frames[0], /金环|微调/);
  assert.match(frames[1], /穿环成功/);
  assert.equal(frames[2], "");
  assert.equal(await page.evaluate(() => window.__pk.diag.errors), 0);
  assert.deepEqual(errors, []);
});

test("the drift lesson leaves the racing line clear once learned, with readable charging cues on short screens", { timeout: 180000 }, async t => {
  const server = await serve(), browser = await launch();
  t.after(async () => { await browser.close(); server.close(); });
  for (const [width, height] of [[320,568], [568,320]]) {
    const {page, ctx, errors} = await openRace(browser, server.url, {width, height});
    try {
      await page.evaluate(() => {
        // Keep a single driving situation stable while the real HUD refreshes.
        const {race, save} = window.__pk;
        save.autoDrift = true;
        save.learnedDrift = false;
        race.phase = "racing";
        race.step = () => {};
        race.track.curvature = () => 0;
        Object.assign(race.player, {distance:175, speed:32, boost:1.2, boostKind:"item"});
      });
      await page.waitForFunction(() => document.querySelector("#drift-label").textContent.includes("入弯"));
      await page.evaluate(() => { window.__pk.race.track.curvature = () => .021; });
      await page.waitForSelector("#turn-coach:not(.hidden)");
      assert.equal(await page.isVisible("#drift-label"), false);
      await page.evaluate(() => {
        const {race, save} = window.__pk;
        save.learnedDrift = true;
        Object.assign(race.player, {drifting:true, drift:1.2, driftBend:1, driftDirection:-1});
      });
      await page.waitForFunction(() => document.querySelector("#drift-label").textContent.includes("松开方向"));
      const layout = await page.evaluate(() => {
        const rect = sel => document.querySelector(sel).getBoundingClientRect();
        const label = rect("#drift-label");
        const covers = ["#speed", "#status-effect", "#drift-button", "#item-button", "#special-button"].filter(sel => {
          const b = rect(sel);
          return b.left < label.right && b.right > label.left && b.bottom > label.top && b.top < label.bottom;
        });
        return { covers, size:parseFloat(getComputedStyle(document.querySelector("#drift-label")).fontSize) };
      });
      assert.deepEqual(layout.covers, []);
      assert(layout.size >= 11);
      assert.equal(await page.isVisible("#turn-coach"), false);
      await page.evaluate(() => { Object.assign(window.__pk.race.player, {drifting:false, drift:0}); });
      await page.waitForSelector("#drift-label", {state:"hidden"});
      assert.equal(await page.isVisible("#drift-fill"), false);
      assert.equal(await page.evaluate(() => window.__pk.diag.errors), 0);
      assert.deepEqual(errors, []);
    } finally {
      await ctx.close();
    }
  }
});
