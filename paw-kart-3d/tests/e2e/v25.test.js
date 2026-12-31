// v2.5 in the real page: the start boost from a tap on the screen as the
// countdown runs out (KartRider style), and the kart bodies (车型) in the
// garage and on the track.
import test, { after, before } from "node:test";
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

test("driving school uses the press edge, resets on interruption and never edits a race or save", { timeout: 120000 }, async t => {
  const { page, ctx, errors } = await openRace(browser, server.url, { width:375, height:667, start:false });
  t.after(() => ctx.close());
  const saved = () => page.evaluate(() => ({
    mode: window.__pk.mode, active: !!window.__pk.race,
    storage: localStorage.getItem("paw-kart-v1"),
    prefs: JSON.stringify(window.__pk.save),
  }));
  const before = await saved();
  assert.equal(before.mode, "home");
  await page.tap("#garage-menu");
  await page.tap("#help");
  await page.waitForSelector("#drill-tap");
  // Drive the clock of this practice round, leaving RAF and pointer dispatch
  // on the real browser. Event timestamps outside its origin use that clock.
  await page.evaluate(() => {
    window.lessonClock = performance.now() + 600000;
    Object.defineProperty(performance, "now", { configurable:true, value:() => window.lessonClock });
  });
  const advance = ms => page.evaluate(dt => { window.lessonClock += dt; }, ms);
  const button = page.locator("#drill-tap");
  await button.tap();
  await button.tap();
  assert.match(await page.innerText("#drill-call"), /按早了/);
  await button.tap();
  await advance(3050);
  await page.waitForSelector('#exercise[data-timing="perfect"]');
  await button.tap();
  assert.equal(await page.innerText("#drill-call"), "完美起步！");
  assert.match(await page.innerText("#drill-result"), /提前 0.150 秒/);
  assert.equal(await button.innerText(), "再练一次");
  await button.press("Space");
  await advance(3430);
  await button.press("Space");
  assert.match(await page.innerText("#drill-result"), /晚了 0.230 秒/);
  assert.equal(await page.innerText("#drill-call"), "起步加速！");
  await button.tap();
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await advance(4500);
  await page.waitForSelector('#exercise[data-timing="idle"]');
  assert.match(await page.innerText("#drill-call"), /暂停/);
  await button.tap();
  await page.tap('[data-lesson="3"]');
  assert.match(await page.innerText("#lesson-panel"), /双槽换位/);
  await page.setViewportSize({width:568, height:320});
  await page.tap('[data-lesson="0"]');
  assert.equal(await button.innerText(), "开始练习");
  await button.tap();
  await advance(3570);
  await page.waitForFunction(() => document.querySelector("#drill-call").textContent === "错过起步");
  await page.evaluate(() => { delete performance.now; });
  await page.tap("#got-it");
  await page.waitForSelector("#dialog[open]", {state:"hidden"});
  assert.deepEqual(await saved(), before);
  await page.tap("#settings");
  await page.waitForSelector("#done-settings");
  assert.equal(await page.locator("#dialog.school").count(), 0);
  assert.deepEqual(errors, []);
});

// The test browser draws a frame only every few hundred ms, far coarser than
// the start window, so race time is held still (steps run with dt = 0: input
// is still read) while the finger lands, then let go.
async function frozenAt(page, countdown) {
  await page.evaluate((countdown) => {
    const race = window.__pk.race,
      step = race.step.bind(race);
    window.__freeze = true;
    race.countdown = countdown;
    race.step = (dt, input) => step(window.__freeze ? 0 : dt, input);
  }, countdown);
  await page.waitForTimeout(200); // a frame or two at the held time
}
const unfreeze = (page) => page.evaluate(() => (window.__freeze = false));

test("the gantry, numeric countdown and launch meter agree even after rotation", { timeout: 120000 }, async t => {
  const { page, ctx, errors } = await openRace(browser, server.url, {width:375, height:667});
  t.after(() => ctx.close());
  await frozenAt(page, 2.75);
  const signals = async (remaining, active, timing) => {
    await page.evaluate(t => { window.__pk.race.countdown = t; }, remaining);
    await page.waitForFunction(([count, state]) => {
      const hint = document.querySelector("#start-hint");
      return +document.querySelector("#countdown").textContent === count &&
        (state ? hint.offsetWidth > 0 && hint.dataset.timing === state : !hint.offsetWidth);
    }, [Math.ceil(remaining), timing]);
    const frame = await page.evaluate(() => {
      const gate = window.__pk.world.group.getObjectByName("Timing gate");
      const rect = sel => document.querySelector(sel).getBoundingClientRect();
      const n = rect("#countdown"), m = rect("#start-hint");
      return {
        bulbs: [1,2,3].map(i => gate.getObjectByName("Signal " + i).material.color.getHexString()),
        covered: m.width > 0 && (n.right > m.left || m.right > innerWidth || m.bottom > innerHeight),
        mini: getComputedStyle(document.querySelector("#mapbox")).opacity,
        line: rect("#launch-cursor").x, meter: rect("#start-hint i").toJSON(),
      };
    });
    assert.equal(frame.bulbs.filter(c => c === "ff5040").length, active);
    assert.equal(frame.covered, false);
    assert.equal(frame.mini, "0");
    if (timing) {
      assert(frame.line >= frame.meter.left - 3 && frame.line <= frame.meter.right);
      assert.equal(frame.line > frame.meter.left + frame.meter.width * 5/6 - 3, timing === "perfect");
    }
  };
  await signals(2.75, 1, null);
  await signals(1.45, 2, "wait");
  await page.setViewportSize({width: 844, height: 390});
  // A true rotation pauses the race. The resumption countdown is
  // independent of the held race clock and must not take a launch input.
  await page.waitForSelector("#resume");
  assert.equal(await page.locator("#start-hint").isVisible(), false);
  await page.tap("#resume");
  await signals(.62, 3, "ready");
  await signals(.17, 3, "perfect");
  await unfreeze(page);
  await page.waitForFunction(() => {
    const { race, world } = window.__pk;
    if (race.phase !== "racing") return false;
    const gate = world.group.getObjectByName("Timing gate");
    return [1,2,3].every(i => gate.getObjectByName("Signal " + i).material.color.getHexString() === "67ffc1");
  });
  await page.waitForFunction(() => getComputedStyle(document.querySelector("#mapbox")).opacity === "1");
  assert.equal(await page.locator("#start-hint").isVisible(), false);
  assert.deepEqual(errors, []);
});

test("start boost: tapping a steering half as the countdown runs out gives a perfect start", async (t) => {
  const r = await openRace(browser, server.url, { width: 430, height: 932 });
  t.after(() => r.ctx.close());
  await frozenAt(r.page, 0.2);
  // The labels fade out over 0.4 s. (v2.8: waited for, not timed: a fixed
  // 0.5 s wait read 0.004 once, when a frame came late.)
  await r.page.waitForFunction(() => getComputedStyle(document.querySelector(".zone span")).opacity === "0", null, { timeout: 5000 });
  // In the start window the hint replaces the steering labels.
  const hint = await r.page.evaluate(() => ({
    shown: !document.querySelector("#start-hint").classList.contains("hidden"),
    text: document.querySelector("#start-hint").textContent,
    labels: getComputedStyle(document.querySelector(".zone span")).opacity,
  }));
  assert(hint.shown, "start hint shown");
  assert.match(hint.text, /点屏幕/);
  assert.equal(hint.labels, "0", "steering labels give way");
  assert.match(hint.text, /完美区/);
  await r.finger.down(1, '[data-control="right"]');
  await r.page.waitForTimeout(120);
  await r.finger.up(1);
  await unfreeze(r.page);
  await r.page.waitForFunction(() => window.__pk.race.phase === "racing", null, { timeout: 15000 });
  await r.page.waitForTimeout(200);
  const s = await r.page.evaluate(() => ({
    started: window.__pk.race.player.startBoosted,
    kind: window.__pk.race.player.boostKind,
    banner: document.querySelector("#banner").textContent,
    hint: document.querySelector("#start-hint").classList.contains("hidden"),
  }));
  assert.equal(s.started, "perfect");
  assert.equal(s.kind, "start");
  assert.match(s.banner, /完美起步/);
  assert(s.hint, "hint gone after GO");
});

test("start boost: a quick tap that begins and ends between frames still counts", async (t) => {
  const r = await openRace(browser, server.url, { width: 844, height: 390 });
  t.after(() => r.ctx.close());
  await frozenAt(r.page, 0.5);
  // Down and up with no frame in between: only the latch can see it.
  await r.page.evaluate(() => {
    const raf = window.requestAnimationFrame;
    window.__held = [];
    window.requestAnimationFrame = (cb) => raf((t) => (window.__hold ? window.__held.push(cb) : cb(t)));
    window.__hold = true;
  });
  await r.finger.down(1, '[data-control="left"]');
  await r.finger.up(1);
  await r.page.evaluate(() => {
    window.__hold = false;
    for (const cb of window.__held.splice(0)) requestAnimationFrame(cb);
  });
  await unfreeze(r.page);
  await r.page.waitForFunction(() => window.__pk.race.phase === "racing", null, { timeout: 15000 });
  await r.page.waitForTimeout(150);
  assert.equal(await r.page.evaluate(() => window.__pk.race.player.startBoosted), "good");
});

test("start boost: a tap long before GO is too early, and the player is told", async (t) => {
  const r = await openRace(browser, server.url, { width: 430, height: 932 });
  t.after(() => r.ctx.close());
  await frozenAt(r.page, 2);
  await r.finger.down(1, '[data-control="left"]');
  await r.page.waitForTimeout(120);
  await r.finger.up(1);
  await unfreeze(r.page);
  await r.page.waitForFunction(() => window.__pk.race.phase === "racing" && window.__pk.race.lateStart <= 0, null, { timeout: 20000 });
  await r.page.waitForTimeout(250);
  const s = await r.page.evaluate(() => ({ started: window.__pk.race.player.startBoosted, toast: document.querySelector("#toast").textContent }));
  assert.equal(s.started, "");
  assert.match(s.toast, /按早啦/);
});

test("garage: the 车型 tab decodes all 32 bodies; the choice is remembered and raced", async (t) => {
  const r = await openRace(browser, server.url, { width: 430, height: 932, start: false, init: () => localStorage.setItem("paw-kart-v1", JSON.stringify({ races: 10, openGarage: false })) });
  t.after(() => r.ctx.close());
  const { page } = r;
  assert.equal(await page.$eval("#karts", (e) => e.classList.contains("hidden")), true, "drivers first");
  await page.tap("#garage-menu");
  await page.click("#open-garage");
  await page.click('[data-tab="karts"]');
  // Opening the panel promotes offscreen thumbnails from lazy to eager.
  // Wait for real decoding; a failed asset still rejects the test.
  await page.$$eval("#karts [data-kart] img", imgs => Promise.all(imgs.map(img => img.decode())));
  const cards = await page.$$eval("#karts [data-kart]", (els) =>
    els.map((b) => ({ id: b.dataset.kart, img: b.querySelector("img").naturalWidth === 180, text: b.textContent })),
  );
  for (const id of ["classic", "thunder", "jet", "phantom"]) assert(cards.some((c) => c.id === id), id + " is offered");
  assert.equal(cards.length, 32);
  assert(cards.every((c) => c.img), "each body has a rendered thumbnail");
  assert.equal(await page.$eval("#characters", (e) => e.classList.contains("hidden")), true);
  await page.click('[data-kart="jet"]');
  assert.equal(await page.$eval('[data-kart="jet"]', (b) => b.getAttribute("aria-pressed")), "true");
  assert.match(await page.$eval("#driver-tag", (e) => e.textContent), /喷射火箭/);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("paw-kart-v1")).kart), "jet");
  await page.click("#picker-done");
  await page.click("#start");
  await page.waitForFunction(() => window.__pk?.mode === "race", null, { timeout: 30000 });
  const race = await page.evaluate(() => ({
    kart: window.__pk.race.player.kart,
    body: window.__pk.cars[0].userData.bodyId,
    wheels: window.__pk.cars.map((k) => k.userData.wheels.length),
    exhaust: window.__pk.cars.map((k) => k.userData.exhaust.length),
    field: window.__pk.cars.map((k) => k.userData.bodyId),
  }));
  assert.equal(race.kart, "jet");
  assert.equal(race.body, "jet");
  assert(race.wheels.every((n) => n === 4), "four wheels on every kart");
  assert(race.exhaust.every((n) => n >= 2), "every kart has its exhaust flames");
  assert(new Set(race.field).size >= 2, "the AI field rides assorted bodies");
  assert.equal(r.errors.length, 0, r.errors.join("; "));
});
