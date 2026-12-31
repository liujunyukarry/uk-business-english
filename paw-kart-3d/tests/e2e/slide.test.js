// Native Chromium contacts exercise the same hit testing and state read by
// each physics step. No private steering setters are installed in the game.
import test from "node:test";
import assert from "node:assert/strict";
import { launch, openRace, serve } from "./browser.js";
import { slideValue } from "../../dist/input.js";

async function openOptions(t, width, height) {
  const host = await serve(), browser = await launch();
  t.after(() => host.close());
  t.after(() => browser.close());
  const url = new URL(host.url);
  url.searchParams.set("view", "controls");
  const r = await openRace(browser, url.href, { width, height, start:false, slow:true });
  t.after(() => r.ctx.close());
  const { page } = r;
  assert.equal(await page.isChecked("#setting-slideSteer"), false);
  await page.tap("#setting-slideSteer");
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("paw-kart-v1")).slideSteer), true);
  return r;
}

test("a sliding thumb drives either way and works alongside the brake, drift, keyboard and pause", { timeout:240000 }, async t => {
  const { page, finger, input, lit, errors } = await openOptions(t, 375, 667);
  await page.tap("#setting-touchBrake");
  await page.tap("#done-settings");
  await page.tap("#start");
  await page.waitForSelector("#touch-controls.slide");
  // Keep this an input test even if the browser spends several seconds
  // rendering a frame. No drifting, attacks or finish screen during setup.
  await page.evaluate(() => {
    window.__pk.race.countdown = 90;
    // Sample after the input handler in the very same event. A sequence
    // of separate browser queries can outlast the 4s lost-touch watchdog
    // under software rendering. The watchdog itself stays active.
    window.addEventListener("touchmove", () => {
      const pad = document.getElementById("touch-controls");
      window.lastMove = { ...window.__pk.getInput(), gauge: +pad.style.getPropertyValue("--turn"),
        lit: document.getElementById("hud").dataset.touch };
    });
  });
  const at = dx => ({ x: 80 + dx, y: 618 });
  const turn = async dx => {
    const expected = slideValue(80, 80 + dx, 375);
    await finger.move(1, at(dx));
    const state = await (await page.waitForFunction(v =>
      Math.abs(window.lastMove?.steer - v) < .00001 && window.lastMove, expected)).jsonValue();
    assert.equal(state.autoDrift, Math.abs(expected) >= .4125, "only a deliberate bend enables auto drift");
    assert.equal(state.gauge, expected);
    return state;
  };
  await finger.down(1, at(0));
  assert.equal((await input()).steer, 0);
  assert.equal((await input()).start, true);
  assert.equal((await turn(16)).lit, "right", "a right turn can start wholly inside the left half");
  await turn(-24);
  await finger.down(2, "#accelerate");
  assert((await input()).brake);
  assert.equal((await turn(-44)).brake, true);
  await finger.up(2);
  await finger.down(3, "#drift-button");
  assert.equal((await turn(44)).drift, true);
  await finger.up(3);
  await page.keyboard.down("ArrowLeft");
  assert.equal((await input()).steer, -1);
  await page.keyboard.up("ArrowLeft");
  assert.equal((await input()).steer, 1);
  assert.equal((await turn(0)).start, true, "centring is still the original held launch press");
  await finger.cancel();
  assert.equal(await lit(), "");
  assert.equal(await page.locator("#touch-controls.tracking").count(), 0);
  await finger.down(1, at(0));
  await turn(-16);
  await page.keyboard.press("KeyP");
  assert.equal((await input()).steer, 0);
  await finger.up(1);
  await page.tap("#race-settings");
  await page.tap("#setting-slideSteer");
  await page.tap("#done-settings");
  await finger.down(4, at(0));
  assert.equal((await input()).steer, -1, "tap steering is restored immediately");
  await finger.up(4);
  assert.equal((await input()).steer, 0);
  assert.deepEqual(errors, []);
});

test("saved slide steering and touch gauges fit short phones and tablets", { timeout:240000 }, async t => {
  const { page, finger, input, errors } = await openOptions(t, 844, 390);
  await page.reload();
  await page.waitForSelector("#setting-slideSteer");
  assert.equal(await page.isChecked("#setting-slideSteer"), true);
  for (const [width,height] of [[844,390],[667,375],[393,852],[375,812]]) {
    await page.setViewportSize({ width, height });
    assert.equal(await page.$eval("#dialog", d => d.scrollHeight <= d.clientHeight + 1 && d.scrollWidth <= d.clientWidth + 1), true, width+" settings");
  }
  await page.tap("#done-settings");
  await page.tap("#start");
  await page.waitForSelector("#touch-controls.slide");
  await finger.down(1,{x:305,y:760});
  await finger.move(1,{x:261,y:760});
  await page.waitForFunction(() => window.__pk.getInput().steer === -1);
  await page.setViewportSize({width:812,height:375});
  await page.waitForFunction(() => window.__pk.mode === "paused");
  assert.equal((await input()).steer, 0, "rotation releases the held wheel before resuming");
  await finger.up(1);
  assert.equal((await input()).steer, 0);
  assert.equal(await page.locator("#touch-controls.tracking").count(), 0);
  for (const [width,height] of [[320,480],[480,320],[568,320],[667,375],[844,390],[960,540],[1024,768],[430,932]]) {
    await page.setViewportSize({width,height});
    const intersections = await page.evaluate(() => {
      const clips = [];
      for (const gauge of document.querySelectorAll(".zone i")) {
        const a = gauge.getBoundingClientRect();
        if (a.width < 44 || a.left < 0 || a.right > innerWidth || a.bottom > innerHeight) clips.push("offscreen");
        for (const id of ["speed","drift-button","accelerate","drift-label"]) {
          const b = document.getElementById(id).getBoundingClientRect();
          if (Math.min(a.right,b.right)>Math.max(a.left,b.left) && Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top)) clips.push(id);
        }
      }
      return clips;
    });
    assert.deepEqual(intersections, [], width+"×"+height);
  }
  assert.deepEqual(errors, []);
});

test("the steering pad previews real touches without saving until applied, including slide reach", { timeout:240000 }, async t => {
  const { page, finger, errors } = await openOptions(t, 393, 852);
  const saved = () => page.evaluate(() => localStorage.getItem("paw-kart-v1"));
  const before = await saved();
  const use = page.locator("#practice-use");
  await page.tap("#try-steer");
  await use.waitFor();
  const at = await page.$eval("#practice-pad", e => {
    const b = e.getBoundingClientRect();
    return { x:Math.round(b.left + b.width/2), y:Math.round(b.top + b.height/2) };
  });
  for (const reach of [44,32,60]) {
    await page.tap('[data-range="' + reach + '"]');
    await finger.down(1, at);
    await finger.move(1, { ...at, x: at.x - 18 });
    const expected = Math.round(-100 * slideValue(at.x, at.x - 18, 393, reach));
    await page.waitForFunction(v => +document.getElementById("practice-number").textContent === v, expected);
    assert.match(await page.innerText("#practice-direction"), /左/);
    await finger.cancel();
    // The page can hear of a cancelled touch a few milliseconds after the driver.
    await page.waitForFunction(() => document.getElementById("practice-number").textContent === "0", null, { timeout: 1000 });
  }
  await page.tap('[data-style="tap"]');
  await page.locator("#practice-pad").focus();
  await page.keyboard.down("ArrowRight");
  assert.equal(await page.innerText("#practice-number"), "100");
  await page.keyboard.up("ArrowRight");
  assert.equal(await page.innerText("#practice-number"), "0");
  await page.keyboard.press("Escape");
  await page.waitForSelector("#steering-sheet", { state:"detached" });
  assert.equal(await saved(), before);
  assert(await page.isVisible("#setting-autoGas"));
  await page.tap("#try-steer");
  await page.tap('[data-range="60"]');
  await use.tap();
  await page.waitForSelector("#steering-sheet", {state:"detached"});
  assert.equal(JSON.parse(await saved()).slideRange, 60);
  await page.tap("#done-settings");
  await page.tap("#start");
  await page.waitForSelector("#touch-controls.slide");
  await finger.down(1,{x:76,y:796});
  await finger.move(1,{x:120,y:796});
  await page.waitForFunction(target => Math.abs(window.__pk.getInput().steer - target) < .00001,
    slideValue(76,120,393,60));
  await finger.up(1);
  assert.deepEqual(errors, []);
});

test("a missing optional steering preview never blocks garage startup, settings, or the next race", { timeout:150000 }, async t => {
  const host = await serve(), browser = await launch();
  t.after(() => host.close());
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport:{width:390,height:844}, hasTouch:true, isMobile:true });
  t.after(() => page.close());
  page.setDefaultTimeout(90000);
  let requests = 0;
  await page.route(/\/steering-practice\.js\?v=/, route => { requests++; return route.abort(); });
  await page.goto(host.url);
  await page.tap("#garage-menu");
  await page.waitForSelector("html[data-ready=true] #settings");
  assert.equal(requests, 0);
  await page.tap("#settings");
  await page.tap("#try-steer");
  await page.waitForFunction(() => document.getElementById("settings-store").textContent.includes("仍可直接设置"));
  assert.equal(requests, 1);
  await page.tap("#setting-slideSteer");
  await page.tap("#done-settings");
  await page.tap("#start");
  await page.waitForSelector("#touch-controls.slide");
  assert(!await page.isVisible("#error"));
});
