// Each of the seven items used through the real item button (touch), checking
// the feedback the player sees: slot, status line, toast, flames, flash.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { ITEMS } from "../../dist/race.js";
import { launch, openRace, serve } from "./browser.js";

let server, browser, r;
before(async () => {
  server = await serve();
  browser = await launch();
  r = await openRace(browser, server.url);
  await r.page.waitForFunction(() => window.__pk.race.phase === "racing", null, { timeout: 30000 });
});
after(async () => {
  await r?.ctx.close();
  await browser?.close();
  server?.close();
});

// Clear the road, hand the player an item, and tap the item slot.
async function useItem(item, setup = () => {}) {
  await r.page.evaluate(
    ([item, setup]) => {
      const race = window.__pk.race,
        p = race.player;
      race.hazards.length = race.projectiles.length = 0;
      race.boxes.forEach((b) => (b.cooldown = 99)); // no surprise pickups mid-test
      race.racers.slice(1).forEach((x, i) => {
        x.distance = p.distance - 300 - i * 20;
        x.item = null;
        x.aiItem = 1e9;
        // Nothing left over that would protect it: an item or a special still
        // running, a full gauge to start one with, a jump in progress.
        x.small = x.stun = x.invincible = x.shield = x.star = x.rocket = x.guard = x.charge = x.jump = x.special = 0;
        x.flight = null;
        x.lift = 0;
      });
      p.item = item;
      p.roulette = 0;
      p.invincible = p.stun = p.small = 0;
      new Function("race", "p", setup)(race, p);
    },
    [item, `(${setup.toString()})(race, p)`],
  );
  // Wait for the actual slot update. Under software rasterization the
  // next HUD frame can arrive later than a fixed 200 ms delay.
  await r.page.waitForFunction(
    (name) => document.querySelector("#item-button.ready #item-name")?.textContent === name,
    ITEMS[item].name, { timeout: 5000 },
  );
  const slot = await r.page.$eval("#item-name", (e) => e.textContent);
  await r.finger.down(9, "#item-button");
  await r.finger.up(9);
  return slot;
}
const state = () =>
  r.page.evaluate(() => {
    const race = window.__pk.race,
      p = race.player;
    return {
      item: p.item,
      used: p.itemsUsed,
      status: document.querySelector("#status-effect").textContent,
      toast: document.querySelector("#toast").textContent,
      flash: document.querySelector("#flash")?.classList.contains("on"),
      nitro: window.__pk.cars[0].userData.vis.nitro,
      others: race.racers.slice(1).map((x) => ({ hits: x.hits, small: x.small })),
    };
  });

test("mushroom: slot shows it, tap uses it once, flames and boost status appear", async () => {
  const before = (await state()).used,
    slot = await useItem("boost");
  assert.match(slot, /冲刺蘑菇/);
  await r.page.waitForTimeout(400);
  const s = await state();
  assert.equal(s.item, null, "slot emptied");
  assert.equal(s.used, before + 1, "used exactly once");
  assert.match(s.status, /冲刺/);
  assert(s.nitro > 0.5, `flames at ${s.nitro}`);
});

test("homing shell: hits the kart ahead and the player is told", async () => {
  await useItem("shell", (race, p) => {
    const o = race.racers[1];
    o.distance = p.distance + 45;
    o.lane = p.lane;
  });
  await r.page.waitForFunction(() => window.__pk.race.racers[1].hits > 0, null, { timeout: 5000 });
  await r.page.waitForTimeout(150);
  assert.match((await state()).toast, /命中/);
});

test("banana: dropped behind; a kart running into it is knocked and it bursts", async () => {
  await useItem("banana");
  await r.page.waitForTimeout(100);
  const dropped = await r.page.evaluate(() => {
    const race = window.__pk.race,
      p = race.player,
      h = race.hazards[0],
      o = race.racers[2];
    if (!h) return false;
    // A kart 4 m behind the banana, in its lane, on the ground, told not to
    // dodge: this checks the hit and its feedback, not the AI's avoidance.
    o.flight = null;
    o.lift = 0;
    o.distance = h.distance - 4;
    o.previous = o.distance;
    o.lane = o.previousLane = o.aiLane = h.lane;
    o.speed = 32;
    o.dodgeId = h.id;
    o.dodgeSide = 0;
    o.aiTimer = 10;
    p.distance = Math.max(p.distance, h.distance + 40); // not in the way
    return h.distance < p.distance;
  });
  assert(dropped, "banana is on the track behind the player");
  await r.page.waitForFunction(() => window.__pk.race.racers[2].hits > 0, null, { timeout: 5000 });
  await r.page.waitForTimeout(150);
  assert.match((await state()).toast, /命中/);
});

test("shield: status shows the shield and its time", async () => {
  await useItem("shield");
  await r.page.waitForTimeout(250);
  assert.match((await state()).status, /护盾/);
});

test("star: invincibility status and flames", async () => {
  await useItem("star");
  await r.page.waitForTimeout(400);
  const s = await state();
  assert.match(s.status, /无敌/);
  assert(s.nitro > 0.5);
});

test("lightning: one tap shrinks only exposed rivals ahead, spares the user and a guarded rival", async () => {
  await useItem("bolt", (race, p) => {
    // Slow browser compositing can run down a guard timer between preparing
    // the slot and receiving a touch. Set up the field immediately before
    // the normal touch handler, then read it after that same handler.
    const button = document.getElementById("item-button");
    let before;
    button.addEventListener("touchstart", () => {
      before = p.itemsUsed;
      for (const car of race.racers) {
        car.charge = car.jump = car.guard = car.rescue = car.rocket = 0;
        car.shield = car.star = car.invincible = car.small = 0;
      }
      race.racers[1].distance = p.distance - 12;
      race.racers[3].distance = p.distance + 35;
      race.racers[4].distance = p.distance + 60;
      race.racers[4].guard = 3;
    }, { capture: true, once: true });
    button.addEventListener("touchstart", () => {
      window.boltResult = {
        uses: p.itemsUsed - before,
        flash: !!document.querySelector("#flash.on"),
        small: [p, race.racers[1], race.racers[3], race.racers[4]].map(c => c.small),
      };
    }, { once: true });
  });
  assert.deepEqual(await r.page.evaluate(() => window.boltResult), {
    uses: 1, flash: true, small: [0, 0, 3, 0],
  });
});

test("rocket: banner, status line and big flames", async () => {
  const slot = await useItem("rocket");
  assert.match(slot, /火箭冲刺/);
  await r.page.waitForTimeout(400);
  const s = await state();
  assert.match(s.status, /火箭/);
  assert(s.nitro > 0.5, `flames at ${s.nitro}`);
  assert.match(await r.page.$eval("#banner", (e) => e.textContent), /火箭冲刺/);
  await r.page.evaluate(() => (window.__pk.race.player.rocket = 0.01)); // end it for the next test
  await r.page.waitForTimeout(300);
});

test("two slots: the queued item shows in the reserve and moves up after use", async () => {
  await r.page.evaluate(() => {
    const race = window.__pk.race,
      p = race.player;
    race.boxes.forEach((b) => (b.cooldown = 99));
    Object.assign(p, { item: "boost", item2: "shield", roulette: 0, roulette2: 0 });
  });
  await r.page.waitForTimeout(200);
  assert.equal(await r.page.$eval("#item-next", (e) => e.textContent), "🫧");
  await r.finger.down(9, "#item-button");
  await r.finger.up(9);
  await r.page.waitForTimeout(200);
  assert.match(await r.page.$eval("#item-name", (e) => e.textContent), /泡泡护盾/);
  assert.equal(await r.page.$eval("#item-next", (e) => e.textContent), "");
  await r.page.evaluate(() => (window.__pk.race.player.item = null));
});

test("special: HUD tracks drift charge, refuses an early tap and spends exactly one full gauge", async (t) => {
  // An auto-drift finishing on a 200 ms timer used to move 40% to 59% before
  // the assertion. Drive charge events explicitly between real touch events.
  const { page, ctx, finger, errors } = await openRace(browser, server.url);
  t.after(() => ctx.close());
  await page.waitForFunction(() => window.__pk.race.phase === "racing");
  await page.evaluate(() => {
    const race = window.__pk.race;
    race.step = () => {};
    race.player.special = 40;
  });
  const meter = (pct) => page.waitForFunction((n) =>
    document.querySelector("#special-name").textContent === "必杀 " + n + "%" &&
    !document.querySelector("#special-button").classList.contains("ready"), pct);
  const player = () => page.evaluate(() => {
    const p = window.__pk.race.player;
    return { used: p.specialsUsed, gauge: p.special };
  });
  await meter(40);
  await page.evaluate(() => {
    const r = window.__pk.race;
    Object.assign(r.player, { drifting: true, drift: 2, giftedDrift: false });
    r.releaseDrift(r.player);
  });
  await meter(59);
  await finger.down(8, "#special-button");
  await finger.up(8);
  assert.deepEqual(await player(), { used: 0, gauge: 59 });
  await page.evaluate(() => window.__pk.race.gain(window.__pk.race.player, 50));
  await page.waitForSelector("#special-button.ready");
  assert.deepEqual(await player(), { used: 0, gauge: 100 });
  await finger.down(8, "#special-button");
  await finger.up(8);
  await meter(0);
  assert.deepEqual(await player(), { used: 1, gauge: 0 });
  assert.match(await page.$eval("#cutin", (e) => e.textContent), /元气三连冲/);
  assert.deepEqual(errors, []);
});

test("empty slot: tapping tells the player how to get an item", async () => {
  await r.page.evaluate(() => {
    const race = window.__pk.race,
      p = race.player;
    race.boxes.forEach((b) => (b.cooldown = 99));
    p.item = null;
    p.roulette = 0;
  });
  await r.finger.down(9, "#item-button");
  await r.finger.up(9);
  await r.page.waitForTimeout(100);
  assert.match((await state()).toast, /问号箱/);
});

test("crossing a lap line during rocket ignition shows both the split and the active item", async (t) => {
  const { ctx, page, finger, errors } = await openRace(browser, server.url, { width: 320, height: 568 });
  t.after(() => ctx.close());
  await page.waitForFunction(() => window.__pk.race.phase === "racing");
  await page.evaluate(() => {
    const race = window.__pk.race;
    race.player.item = "rocket";
    race.player.roulette = 0;
    // Sample inside the browser, so CDP round trips cannot miss a banner.
    const banner = document.querySelector("#banner");
    const sample = () => {
      if (race.player.lapTimes.length < 1 || race.time - race.player.lapTimes[0] < .5)
        return requestAnimationFrame(sample);
      const { left, right, width } = banner.getBoundingClientRect();
      window.lapCue = { text: banner.textContent, left, right, width, screen: innerWidth };
    };
    requestAnimationFrame(sample);
    // Set the position at the actual touch, even on very slow CI hardware.
    document.querySelector("#item-button").addEventListener("touchstart", () => {
      const p = race.player;
      p.distance = p.previous = race.track.length - .1;
      p.speed = 30;
    }, { capture: true, once: true });
  });
  await page.waitForFunction(() => /火箭冲刺/.test(document.querySelector("#item-name").textContent));
  await finger.down(5, "#item-button");
  await finger.up(5);
  await page.waitForFunction(() => window.lapCue, null, { timeout: 10000 });
  const info = await page.evaluate(() => window.lapCue);
  assert.match(info.text, /第 2 圈.*火箭冲刺.*上圈/);
  assert(info.width > 0 && info.left >= 0 && info.right <= info.screen, JSON.stringify(info));
  assert.deepEqual(errors, []);
});
