// The jump review in the real page: real steps, recorder, results and touches.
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

// Line the kart up in front of the first board on some laps and let the page
// race it. `error` moves the kart in the air: metres to the driver's right.
async function race(t, errors, { reduced = true, trial = false } = {}) {
  const r = await openRace(browser, server.url, {
    width: 375, height: 667,
    init: trial
      ? () => localStorage.setItem("paw-kart-v1", JSON.stringify({ muted:true, reduced:true, format:"trial", rules:"speed" }))
      : reduced
        ? () => localStorage.setItem("paw-kart-v1", JSON.stringify({ muted:true, reduced:true, rules:"speed" }))
        : () => localStorage.setItem("paw-kart-v1", JSON.stringify({ muted:true, rules:"speed" })),
  });
  t.after(() => r.ctx.close());
  const { page } = r;
  await page.waitForFunction(() => window.__pk.race.phase === "racing");
  await page.evaluate(errors => {
    const { race } = window.__pk, p = race.player, plate = race.springs[0], step = race.step.bind(race);
    let lap = 0, stage = "set";
    for (const o of race.racers.slice(1)) o.aiItem = o.aiSpecial = 1e4;
    // Placed between two steps, exactly as a driver would have arrived there.
    race.step = (dt, input) => {
      const L = race.track.length;
      if (p.finish === null && stage === "set") {
        const skip = errors[lap] === null, d = lap * L + (errors[lap] === undefined ? L - 40 : plate.distance - 38);
        const lane = skip || errors[lap] === undefined ? -plate.lane : plate.lane;
        for (const o of race.racers.slice(1)) o.distance = o.previous = d - 60 - o.id * 9;
        Object.assign(p, { distance:d, previous:d, lane, previousLane:lane, speed:36, lateral:0, steer:0, boost:0, rescue:0, stun:0 });
        stage = errors[lap] === undefined ? "line" : "jump";
      }
      if (stage === "jump" && p.flight) { p.lane = plate.target + errors[lap]; p.lateral = 0; }
      step(dt, input);
      if (stage === "jump" && p.distance > lap * L + plate.distance + 75) {
        p.distance = p.previous = (lap + 1) * L - 12;
        stage = "line";
      }
      if (stage === "line" && p.lapTimes.length > lap) { lap++; stage = "set"; }
    };
  }, errors);
  await page.waitForSelector("#open-reel", { timeout: 120000 });
  return r;
}
const saved = page => page.evaluate(() => JSON.stringify([
  localStorage.getItem("paw-kart-v1"), window.__pk.race.time, window.__pk.race.racers.map(r => [r.distance, r.finish, r.springs, r.springBoosts]),
]));
const text = (page, id) => page.innerText("#reel-" + id);
const at = page => page.$eval("#reel-seek", s => s.valueAsNumber);
// The slider follows the next painted frame.
const arrive = (page, t) => page.waitForFunction(t => Math.abs(document.querySelector("#reel-seek").valueAsNumber - t) < .002, t);

test("the review opens on the first miss, pages through every flight and hands the full replay back", { timeout: 260000 }, async t => {
  const { page, errors } = await race(t, [0, 3.2, 0]);
  assert.match(await page.innerText(".spring-score"), /起跳 3 \/ \d 次 · 穿环短喷 2 次/);
  const before = await saved(page);
  await page.tap("#open-reel");
  await page.waitForSelector("#reel-view[open]");
  // A state worth keeping: another rival, their view, half speed, mid-race.
  await page.selectOption("#reel-driver", "3");
  await page.tap("#reel-them");
  await page.tap("#reel-rate");
  await page.$eval("#reel-seek", s => { s.value = s.min * .4 + s.max * .6; s.dispatchEvent(new Event("input")); });
  const kept = await at(page);

  await page.tap("#reel-jumps");
  await page.waitForSelector("#reel-view.jumping[data-tone=bad]");
  assert.equal(await text(page, "count"), "第 2 / 3 跳");
  assert.match(await text(page, "verdict"), /^偏右 3\.\d m/);
  assert.match(await text(page, "advice"), /向左/);
  assert.equal(await page.isVisible("#reel-driver"), false);
  // Less motion: it waits on the hoop instead of running.
  assert.equal(await page.getAttribute("#reel-play", "aria-pressed"), "false");
  const frozen = await at(page);
  await page.waitForSelector("#reel-aim.on.hit");
  const marks = await page.evaluate(() => {
    const x = id => document.getElementById(id).getBoundingClientRect();
    return { cross:x("reel-cross").x, spot:x("reel-spot").x, hoops:window.__pk.cars.filter(k => k.visible).length };
  });
  assert(marks.spot > marks.cross + 40, "a miss to the right is drawn to the right");
  assert.equal(marks.hoops, 1);

  // Drag back before the hoop: the crossing has not happened yet.
  await page.$eval("#reel-seek", s => { s.value = s.valueAsNumber - .2; s.dispatchEvent(new Event("input")); });
  await page.waitForSelector("#reel-aim.on:not(.hit)");
  await page.focus("#reel-seek");
  const low = await at(page);
  await page.keyboard.press("ArrowRight");
  await arrive(page, low + 1 / 30); // one key press is a couple of frames
  await page.tap("#reel-hold");
  await arrive(page, frozen);

  await page.tap("#reel-next");
  assert.equal(await text(page, "count"), "第 3 / 3 跳");
  assert.equal(await page.getAttribute("#reel-view", "data-tone"), "good");
  assert.equal(await page.isDisabled("#reel-next"), true);
  await page.tap("#reel-prev");
  await page.tap("#reel-prev");
  assert.equal(await text(page, "count"), "第 1 / 3 跳");
  assert.equal(await page.isDisabled("#reel-prev"), true);

  for (const [width, height] of [[320,480],[375,667],[393,852],[480,320],[568,320],[640,360],[844,390],[932,430],[820,1180]]) {
    await page.setViewportSize({ width, height });
    const wrong = await page.evaluate(async () => {
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const out = [], box = q => document.querySelector(q).getBoundingClientRect();
      for (const node of document.querySelectorAll("#reel-view :is(button,#reel-seek,.reel-jump,#reel-verdict,#reel-advice,#reel-count)")) {
        const b = node.getBoundingClientRect();
        if (!b.width) continue;
        const control = node.matches("button,input");
        if (control && (b.width < 43.99 || b.height < 43.99 || !node.contains(document.elementFromPoint(b.x + b.width/2, b.y + b.height/2)))) out.push(node.id + " target");
        if (b.x < 0 || b.y < 0 || b.right > innerWidth + .01 || b.bottom > innerHeight + .01 || node.scrollWidth > node.clientWidth + 1) out.push((node.id || node.className) + " clipped");
      }
      const road = box(".reel-deck").top - box(".reel-top").bottom;
      if (road < innerHeight * .4) out.push("road " + road);
      return out;
    });
    assert.deepEqual(wrong, [], width + "×" + height);
  }
  await page.setViewportSize({ width: 375, height: 667 });

  await page.tap("#reel-play");
  await page.waitForFunction(from => document.querySelector("#reel-seek").valueAsNumber > from, await at(page));
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  assert.equal(await page.getAttribute("#reel-play", "aria-pressed"), "false");

  await page.tap("#reel-all");
  await page.waitForSelector("#reel-view:not(.jumping)");
  assert.equal(await page.inputValue("#reel-driver"), "3");
  assert.equal(await page.getAttribute("#reel-them", "aria-pressed"), "true");
  assert.equal(await text(page, "rate"), "0.5×");
  await arrive(page, kept);
  assert.equal(await saved(page), before);

  // Leaving from inside a jump goes straight to the results, once.
  await page.tap("#reel-jumps");
  await page.keyboard.press("Escape");
  await page.waitForSelector("#reel-view", { state: "hidden" });
  assert.equal(await saved(page), before);
  await page.tap("#open-reel");
  await page.waitForSelector("#reel-view[open]:not(.jumping)");
  assert.equal(await page.isVisible("#reel-jumps"), true);
  await page.tap("#reel-close");
  await page.tap("#next-race");
  await page.waitForFunction(() => window.__pk.mode === "race" && window.__pk.race.player.finish === null);
  assert.deepEqual(errors, []);
});

test("one flight cannot be paged, plays at half speed, and works in a solo trial", { timeout: 200000 }, async t => {
  const { page, errors } = await race(t, [null, 0, null], { reduced: false });
  await page.tap("#open-reel");
  await page.tap("#reel-jumps");
  await page.waitForSelector("#reel-view.jumping[data-tone=good]");
  assert.equal(await text(page, "count"), "第 1 / 1 跳");
  assert.match(await text(page, "note"), /第 1 圈.*没压上板/s);
  assert.deepEqual([await page.isDisabled("#reel-prev"), await page.isDisabled("#reel-next")], [true, true]);
  assert.equal(await page.getAttribute("#reel-play", "aria-pressed"), "true");
  const pace = await page.evaluate(async () => {
    const s = document.querySelector("#reel-seek"), from = s.valueAsNumber, t = performance.now();
    await new Promise(r => setTimeout(r, 900));
    return (s.valueAsNumber - from) / ((performance.now() - t) / 1000);
  });
  assert(pace > .2 && pace < .75, "half speed: " + pace);
  await page.waitForFunction(() => document.querySelector("#reel-play b").textContent === "重播");
  assert.deepEqual(errors, []);
});

test("no flight, no button; a solo trial can be reviewed too", { timeout: 200000 }, async t => {
  const none = await race(t, [null, null, null]);
  await none.page.tap("#open-reel");
  await none.page.waitForSelector("#reel-view[open]");
  assert.equal(await none.page.isVisible("#reel-jumps"), false);
  assert.deepEqual(none.errors, []);
  const solo = await race(t, [0, null, null], { trial: true });
  await solo.page.tap("#open-reel");
  await solo.page.tap("#reel-jumps");
  await solo.page.waitForSelector("#reel-view.jumping.solo[data-tone=good]");
  await solo.page.tap("#reel-all");
  await solo.page.waitForSelector("#reel-view.solo:not(.jumping)");
  assert.equal(await solo.page.isVisible("#reel-key"), true);
  assert.deepEqual(solo.errors, []);
});
