import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { launch, openRace, serve } from "./browser.js";

let server, browser;
before(async () => {
  server = await serve();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  server?.close();
});

async function finish(t, trial) {
  const r = await openRace(browser, server.url, {
    width: 375, height: 667,
    init: trial
      ? () => localStorage.setItem("paw-kart-v1", JSON.stringify({ muted:true, reduced:true, format:"trial", rules:"speed" }))
      : () => localStorage.setItem("paw-kart-v1", JSON.stringify({ muted:true, reduced:true, rules:"item" })),
  });
  t.after(() => r.ctx.close());
  const { page } = r;
  await page.waitForFunction(() => window.__pk.race.phase === "racing");
  // Only shorten the route. Cross the line via the normal fixed steps,
  // recorder, result callbacks and save path.
  const laps = await page.evaluate(() => window.__pk.race.laps);
  for (let lap = 1; lap <= laps; lap++) {
    await page.evaluate(lap => {
      const race = window.__pk.race, end = race.track.length * lap;
      for (const [i,p] of race.racers.entries()) {
        p.distance = p.previous = end - (lap === race.laps ? 75 : 8) - i * 7;
        p.speed = 36;
        p.aiItem = p.aiSpecial = 100;
        p.invincible = 5;
      }
    }, lap);
    await page.waitForFunction(n => window.__pk.race.player.lapTimes.length === n, lap);
  }
  await page.waitForSelector("#open-reel", {timeout: 90000});
  assert.equal(await page.evaluate(() => window.__pk.race.trial), trial);
  return r;
}

const result = page => page.evaluate(() => JSON.stringify([
  window.__pk.race.time, window.__pk.race.phase, window.__pk.race.racers.map(r =>
    [r.distance, r.lane, r.finish, r.lapTimes, r.special, r.itemsUsed, r.boostCount, r.kart]),
  localStorage.getItem("paw-kart-v1"),
]));

test("replay in an item race respects rival choice, rotation, scrubbing and the result boundary", {timeout: 200000}, async t => {
  const {page, errors} = await finish(t, false);
  const before = await result(page);
  await page.tap("#view-compare");
  await page.selectOption("#recap-rival", "5");
  await page.tap("#open-reel");
  await page.waitForSelector("#reel-view[open]");
  assert.equal(await page.inputValue("#reel-driver"), "5");
  assert.equal(await page.getAttribute("#reel-play", "aria-pressed"), "false");
  assert.equal(await page.locator("#reel-driver option").count(), 7);
  await page.tap("#reel-them");
  await page.waitForFunction(() => window.__pk.cars.filter(k => k.visible).length <= 2);
  assert.equal(await page.getAttribute("#reel-them", "aria-pressed"), "true");
  await page.selectOption("#reel-driver", "1");
  await page.tap("#reel-rate");
  assert.equal(await page.innerText("#reel-rate"), "0.5×");
  for (const [width, height] of [[320,480],[480,320],[844,390],[390,844]]) {
    await page.setViewportSize({width,height});
    const errors = await page.evaluate(async () => {
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      // The five jump controls belong to the other view (jumps.test.js).
      // Everything else must be on screen here.
      const items = [...document.querySelectorAll("#reel-view button, #reel-seek, #reel-menu")]
        .filter(node => !/^reel-(all|jumps|prev|hold|next)$/.test(node.id) || node.getClientRects().length);
      return items.filter(node => {
        const b = node.getBoundingClientRect();
        return b.width < 43.99 || b.height < 43.99 || b.y < 0 || b.x < 0 || b.bottom > innerHeight + .01 ||
          b.right > innerWidth + .01 || node.scrollWidth > node.clientWidth + 1 ||
          !node.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2));
      }).map(node => node.id);
    });
    assert.deepEqual(errors, [], width+"×"+height);
  }
  await page.tap("#reel-play");
  await page.waitForFunction(() => document.querySelector("#reel-seek").valueAsNumber > 0);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  assert.equal(await page.getAttribute("#reel-play", "aria-pressed"), "false");
  await page.focus("#reel-seek");
  await page.keyboard.press("End");
  await page.waitForFunction(() => document.querySelector("#reel-play b").textContent === "重播");
  await page.tap("#reel-play");
  await page.waitForFunction(() => document.querySelector("#reel-play b").textContent === "暂停");
  await page.tap("#reel-close");
  assert.equal(await page.inputValue("#recap-rival"), "1");
  assert.equal(await result(page), before);
  await page.tap("#open-reel");
  await page.keyboard.press("Escape");
  await page.waitForSelector("#reel-view", {state:"hidden"});
  assert.equal(await result(page), before);
  await page.tap("#next-race");
  await page.waitForFunction(() => window.__pk.mode === "race" && !document.body.classList.contains("viewing-reel"));
  assert.equal(await page.evaluate(() => window.__pk.race.player.finish), null);
  assert.deepEqual(errors, []);
});

test("solo review uses the recorded trial, offers fastest lap and cannot write a new result", {timeout: 160000}, async t => {
  const {page, errors} = await finish(t, true);
  const before = await result(page);
  await page.tap("#open-reel");
  await page.waitForSelector("#reel-view[open].solo");
  assert.equal(await page.isVisible("#reel-driver"), false);
  assert.equal(await page.isVisible("#reel-them"), false);
  assert.equal(await page.innerText("#reel-key"), "最快圈");
  await page.tap("#reel-key");
  await page.tap("#reel-close");
  assert.equal(await result(page), before);
  await page.tap("#back-home");
  await page.waitForFunction(() => window.__pk.mode === "home" && !window.__pk.race);
  assert.deepEqual(errors, []);
});

test("the phone stays awake while a race or a replay is moving, and only then", {timeout: 200000}, async t => {
  const {page, errors} = await finish(t, false);
  await page.evaluate(() => {
    window.__wake = [];
    Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request: async kind => {
      __wake.push(kind);
      return { release: async () => { __wake.push("off"); } };
    } } });
  });
  const wake = () => page.evaluate(async () => {
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    return window.__wake.join(" ");
  });
  assert.equal(await wake(), "", "the result screen may dim");
  await page.tap("#open-reel");
  await page.waitForSelector("#reel-view[open]");
  assert.equal(await wake(), "", "nor a replay that stands still");
  await page.tap("#reel-play");
  assert.equal(await wake(), "screen");
  await page.tap("#reel-play");
  assert.equal(await wake(), "screen off");
  await page.tap("#reel-close");
  await page.tap("#next-race");
  await page.waitForFunction(() => window.__pk.mode === "race");
  assert.equal(await wake(), "screen off screen");
  await page.tap("#pause");
  await page.waitForFunction(() => window.__pk.mode === "paused");
  assert.equal(await wake(), "screen off screen off");
  assert.deepEqual(errors, []);
});
