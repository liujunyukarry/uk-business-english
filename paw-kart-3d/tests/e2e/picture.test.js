// How sharp the picture is on a phone with a 3x screen, and what lowers it.
//
// iPhones in low power mode hand a page 30 frames a second, however little it
// draws. Up to 2.28.0 the game took that for a phone that cannot keep up: 15
// seconds into the first race the picture was down to a third of the screen's
// resolution and the effects were booked off, for the rest of the visit.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { launch, openRace, serve } from "./browser.js";

let server, browser;
before(async () => {
  server = await serve();
  browser = await launch({ webgl: true });
});
after(async () => {
  await browser?.close();
  server?.close();
});

// A display with a clock of its own. The game's decisions are what is tested,
// so nothing is really drawn; a frame with drawing in it can be made to take
// longer than the screen would.
const display = (rate, drawn = rate, save = null) => ({ content: `(${(rate, drawn, save) => {
  if (save && !localStorage.getItem("paw-kart-v1")) localStorage.setItem("paw-kart-v1", JSON.stringify(save));
  const raf = window.requestAnimationFrame.bind(window), waiting = [], gl = WebGL2RenderingContext.prototype;
  const d = window.__display = { rate, drawn, frames: 0, busy: false };
  let now = performance.now();
  window.requestAnimationFrame = (callback) => waiting.push(callback);
  const step = () => {
    raf(step);
    now += 1000 / (d.busy ? Math.min(d.rate, d.drawn) : d.rate);
    d.busy = false;
    d.frames++;
    for (const callback of waiting.splice(0)) callback(now);
  };
  raf(step);
  for (const name of ["drawElements", "drawArrays", "drawElementsInstanced", "drawArraysInstanced"]) gl[name] = () => { d.busy = true; };
  const read = gl.readPixels; // the effects check that their picture is not blank
  gl.readPixels = function (...a) { read.apply(this, a); a[6]?.fill?.(120); };
}})(${rate}, ${drawn}, ${JSON.stringify(save)})` });
const open = async (rate, drawn, save) => {
  const { ctx, page, errors } = await openRace(browser, server.url, { width: 393, height: 660, scale: 3, start: false, slow: true, init: display(rate, drawn, save) });
  const frames = async (n) => { const from = await page.evaluate(() => window.__display.frames); await page.waitForFunction((to) => window.__display.frames > to, from + n); };
  return {
    page, errors, frames, close: () => ctx.close(),
    rate: (n) => page.evaluate((n) => { window.__display.rate = window.__display.drawn = n; }, n),
    race: async (n) => { await page.evaluate((n) => window.__pk.startRace(n), n); await page.waitForFunction(() => window.__pk.race?.phase === "racing"); },
    picture: () => page.evaluate(() => [window.__pk.renderer.getPixelRatio(), document.documentElement.dataset.fx, window.__pk.fxNext]),
  };
};

test("low power mode: the picture keeps its resolution and effects, and the player hears why it is not smoother", { timeout: 400000 }, async (t) => {
  const phone = await open(30);
  t.after(phone.close);
  await phone.page.waitForFunction(() => /每秒 30 帧.*低电量模式/.test(document.querySelector("#toast.show")?.textContent));
  assert.deepEqual(await phone.page.evaluate(() => {
    const box = (selector) => document.querySelector(selector).getBoundingClientRect(), notice = box("#toast");
    return ["#garage-menu", "#start", "#driver-name", "#open-garage", "#test-boost", ".race-ticket"].filter((s) => notice.bottom > box(s).top && notice.top < box(s).bottom);
  }), [], "the notice covers nothing");
  for (const track of [0, 4]) {
    await phone.race(track);
    await phone.frames(420);
    assert.deepEqual(await phone.picture(), [1.5, "on", true], "course " + track);
  }
  assert.match(await phone.page.evaluate(() => window.__pk.diagText()), /帧率：30 fps（系统限制在 30，多半是低电量模式）/);
  // It cannot keep up with 30 either: now the picture does get lighter.
  await phone.rate(20);
  await phone.frames(420);
  assert.ok((await phone.picture())[0] < 1.5);
  // Told once a visit.
  await phone.page.evaluate(() => { document.querySelector("#toast").textContent = ""; window.__pk.goHome(); });
  await phone.frames(60);
  assert.doesNotMatch(await phone.page.innerText("#toast"), /30 帧/);
  assert.deepEqual(phone.errors, []);
});

test("low power mode is noticed in the countdown when the race starts at once", { timeout: 400000 }, async (t) => {
  const phone = await open(30);
  t.after(phone.close);
  await phone.race(0);
  await phone.frames(420);
  assert.deepEqual(await phone.picture(), [1.5, "on", true]);
  await phone.page.evaluate(() => window.__pk.goHome()); // the player hears it here
  await phone.page.waitForFunction(() => /每秒 30 帧/.test(document.querySelector("#toast.show")?.textContent));
  assert.deepEqual(phone.errors, []);
});

test("a phone that reaches 30 only because of the drawing still gets a lighter picture", { timeout: 400000 }, async (t) => {
  const phone = await open(60, 30);
  t.after(phone.close);
  await phone.race(0);
  await phone.frames(420);
  assert.deepEqual(await phone.picture(), [1, "on", false], "the effects go with the next scene");
  assert.doesNotMatch(await phone.page.evaluate(() => window.__pk.diagText()), /低电量/);
  assert.deepEqual(phone.errors, []);
});

test("low power mode switched on during a race: the next pause gives the picture back", { timeout: 400000 }, async (t) => {
  const phone = await open(60);
  t.after(phone.close);
  await phone.race(0);
  await phone.rate(30);
  await phone.frames(420);
  assert.deepEqual(await phone.picture(), [1, "on", false]);
  await phone.page.evaluate(() => document.querySelector("#pause").click());
  await phone.frames(40);
  assert.deepEqual(await phone.picture(), [1.5, "on", true]);
  await phone.rate(60); // and off again
  await phone.race(0);
  await phone.frames(200);
  assert.doesNotMatch(await phone.page.evaluate(() => window.__pk.diagText()), /低电量/);
  assert.deepEqual(phone.errors, []);
});

test("the finest setting is sharper than the automatic one, and the first to give way", { timeout: 400000 }, async (t) => {
  const phone = await open(60, 60, { quality: "high" });
  t.after(phone.close);
  await phone.race(0);
  await phone.frames(400);
  assert.deepEqual(await phone.picture(), [2, "on", true]);
  await phone.rate(40);
  await phone.frames(230); // one window of late frames
  assert.deepEqual(await phone.picture(), [1.5, "on", true], "the automatic picture, effects included");
  assert.deepEqual(phone.errors, []);
});
