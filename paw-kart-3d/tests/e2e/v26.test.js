// v2.6 in the real page: 必杀无敌 when a special fires, karts that bounce
// off the rails, the HUD gauges moving every frame, and the garage showing a
// body's boost transformation (变形).
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { SPECIAL_GUARD } from "../../dist/race.js";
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
const racing = (page) => page.waitForFunction(() => window.__pk.race.phase === "racing", null, { timeout: 30000 });
// An urgent warning can supersede a toast within the same frame.
const watchToasts = (page) =>
  page.evaluate(() => {
    window.__toasts = [];
    const el = document.querySelector("#toast");
    // (Read the added text from each record: by the time the observer runs,
    // a later toast in the same frame may already have replaced it.)
    new MutationObserver((records) =>
      records.forEach((m) => m.addedNodes.forEach((n) => n.textContent && window.__toasts.push(n.textContent))),
    ).observe(el, { childList: true });
  });
const toasted = (page, re) => page.waitForFunction((src) => window.__toasts.some((t) => new RegExp(src).test(t)), re.source, { timeout: 5000 });

test("必杀无敌: firing the special shows its countdown, and an attack bounces off with a toast", async (t) => {
  const r = await openRace(browser, server.url, { width: 430, height: 932 });
  t.after(() => r.ctx.close());
  await racing(r.page);
  await r.page.evaluate(() => (window.__pk.race.player.special = 100));
  await r.page.waitForFunction(() => document.querySelector("#special-button").classList.contains("ready"), null, { timeout: 10000 });
  await watchToasts(r.page);
  // Capture the actual duration on touch. Inject a hit a quarter-second
  // into that same guard, even when CDP is slower than a complete special.
  await r.page.evaluate(() => {
    const race = window.__pk.race, player = race.player;
    document.querySelector("#special-button").addEventListener("touchstart", () => {
      const start = race.time, initial = player.guard;
      const step = race.step.bind(race);
      race.step = (dt, input) => {
        step(dt, input);
        if (race.time - start < .25) return;
        race.step = step;
        const hits = player.hits;
        race.hit(player, 1);
        window.guardCheck = {
          initial, hitsBefore:hits, hitsAfter:player.hits,
          status:document.querySelector("#status-effect").textContent,
          cutin:document.querySelector("#cutin").textContent,
        };
      };
    }, {once:true});
  });
  await r.finger.down(8, "#special-button");
  await r.finger.up(8);
  await toasted(r.page, /攻击无效/);
  const check = await r.page.evaluate(() => window.guardCheck);
  assert.equal(check.initial, SPECIAL_GUARD.gold);
  assert.match(check.status, /必杀无敌 \d\.\ds/);
  assert(check.cutin.includes("无敌 " + check.initial + " 秒"), "the cut-in matches the actual grace period");
  assert.equal(check.hitsAfter, check.hitsBefore, "not hit");
  assert.deepEqual(r.errors, []);
});

test("rails: a kart steered into the rail bounces back off it and the player is told", async (t) => {
  const r = await openRace(browser, server.url, { width: 844, height: 390 });
  t.after(() => r.ctx.close());
  await racing(r.page);
  await watchToasts(r.page);
  await r.page.evaluate(() => {
    const race = window.__pk.race,
      p = race.player;
    race.racers.slice(1).forEach((x, i) => (x.distance = x.previous = p.distance - 200 - i * 10));
    // Drive deliberately into the rail. A single initial lateral velocity
    // can be cancelled by assist before crossing the last 15 centimetres.
    p.lane = p.previousLane = race.track.width / 2 + .9;
    Object.assign(p, { lateral: 9, speed: 34, wallCooldown: 0, rebound: 0 });
    const step = race.step.bind(race), start = race.time, before = p.walls;
    race.step = (dt, input) => {
      step(dt, { ...input, assist: false, steer: window.impact ? 0 : 1, drift: false });
      if (!window.impact && p.walls > before) {
        window.impact = { lane: p.lane, rebound: p.rebound, time: race.time };
      }
      if (window.impact && p.lane < window.impact.lane - .3) {
        window.bounce = { impulse: window.impact.rebound, elapsed: race.time - start };
        race.step = step;
      }
    };
  });
  // Bound the response in simulation time even on a software renderer.
  await r.page.waitForFunction(() => !!window.bounce, null, { timeout: 20000 });
  const bounce = await r.page.evaluate(() => window.bounce);
  assert(bounce.impulse < 0, "impulse points away from the right rail");
  assert(bounce.elapsed < .5, "should move off the rail within half a second");
  await toasted(r.page, /护栏|撞墙/);
  assert.deepEqual(r.errors, []);
});

test("HUD: the drift meter and the progress markers move every frame, not ten times a second", async (t) => {
  const r = await openRace(browser, server.url, { width: 430, height: 932 });
  t.after(() => r.ctx.close());
  await racing(r.page);
  // Hold a real drift with a thumb. Setting the flag alone is undone by the
  // next physics step, and the gauge is only drawn while a drift is on.
  await r.page.evaluate(() => {
    const { race } = window.__pk;
    race.track.curvature = () => -0.02; // a steady bend into the drift
    Object.assign(race.player, { lane: -3, speed: 32 });
  });
  await r.finger.down(1, { x: 390, y: 700 });
  await r.page.waitForFunction(() => window.__pk.race.player.drifting);
  // Read the drawn drift fill and the player's progress marker on each of
  // several consecutive frames while the charge and distance keep changing.
  const samples = await r.page.evaluate(
    () =>
      new Promise((done) => {
        const race = window.__pk.race,
          p = race.player,
          out = [];
        p.lane = -3;
        p.drift = 0.2;
        const tick = () => {
          p.drift = Math.min(1.9, p.drift + 0.05);
          out.push({
            fill: getComputedStyle(document.querySelector("#drift-fill")).transform,
            dot: document.querySelector("#progress .pk.me").style.transform,
          });
          if (out.length < 6) requestAnimationFrame(tick);
          else done(out);
        };
        requestAnimationFrame(tick);
      }),
  );
  // The colour says when to let go, so it must not wait for the slower text.
  const tiers = await r.page.evaluate(async () => {
    const p = window.__pk.race.player, out = [], frame = () => new Promise(requestAnimationFrame);
    for (const charge of [0.7, 1.3, 2.05]) {
      p.lane = -3;
      p.drift = charge;
      await frame();
      await frame();
      out.push(document.querySelector("#drift-fill").dataset.level + document.querySelector("#hud").dataset.drifting);
    }
    return out;
  });
  assert.deepEqual(tiers, ["11", "22", "33"]);
  await r.finger.up(1);
  const fills = new Set(samples.slice(1).map((s) => s.fill));
  assert(fills.size >= 4, "drift fill changed on (nearly) every frame: " + JSON.stringify(samples.map((s) => s.fill)));
  assert(samples.every((s) => /translate3d/.test(s.dot)), "progress markers are moved with transforms");
  assert.deepEqual(r.errors, []);
});

test("garage: picking a body plays its boost transformation and says what it does", async (t) => {
  const r = await openRace(browser, server.url, { width: 430, height: 932, start: false, init: () => localStorage.setItem("paw-kart-v1", JSON.stringify({ races: 10, openGarage: false })) });
  t.after(() => r.ctx.close());
  await r.page.tap("#garage-menu");
  await r.page.tap("#open-garage");
  await r.page.tap('[data-tab="karts"]');
  await r.page.tap('[data-kart="jet"]');
  await r.page.waitForFunction(() => /变形/.test(document.querySelector("#toast").textContent), null, { timeout: 5000 });
  assert.match(await r.page.$eval("#toast", (e) => e.textContent), /后掠翼/);
  const label = await r.page.$eval('[data-kart="phantom"]', (b) => b.getAttribute("aria-label"));
  assert.match(label, /加速变形：车轮收起变悬浮/);
  assert.deepEqual(r.errors, []);
});
