// v2.4 in the real page: the map panel in the top-right corner, the rear
// radar, the special's lock-on (and holding back a special that would be
// wasted), and the speed race with its nitro button.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { launch, openRace, serve } from "./browser.js";
import { NITRO_RULES } from "../../dist/race.js";

let server, browser;
before(async () => {
  server = await serve();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  server?.close();
});

// An iPhone 14 Pro Max, with its notch / home-indicator safe areas.
const PHONE = {
  portrait: { width: 430, height: 932, insets: { top: 59, right: 0, bottom: 34, left: 0 } },
  landscape: { width: 932, height: 430, insets: { top: 0, right: 59, bottom: 21, left: 59 } },
};
async function phoneRace(t, orient, save = {}) {
  const { width, height, insets } = PHONE[orient];
  const r = await openRace(browser, server.url, {
    width,
    height,
    init: new Function(`localStorage.setItem("paw-kart-v1", ${JSON.stringify(JSON.stringify(save))});`),
  });
  t.after(() => r.ctx.close());
  await r.cdp.send("Emulation.setSafeAreaInsetsOverride", { insets });
  await r.page.waitForFunction(() => window.__pk.race.phase === "racing", null, { timeout: 30000 });
  // Quiet field: AI items off, everyone well behind unless a test moves them.
  await r.page.evaluate(() => {
    const race = window.__pk.race,
      p = race.player;
    race.racers.slice(1).forEach((x, i) => {
      x.distance = p.distance - 150 - i * 12;
      x.aiItem = x.aiNitro = 1e9;
      x.special = 0;
    });
  });
  return { ...r, insets, width, height };
}
const rect = (page, sel) =>
  page.$eval(sel, (el) => {
    const b = el.getBoundingClientRect();
    return { left: b.left, top: b.top, right: b.right, bottom: b.bottom, width: b.width, height: b.height };
  });
const overlaps = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;

test("full pockets, manual throttle and a warning leave both steering cues and the track visible after rotation", { timeout: 160000 }, async t => {
  const { page, cdp, errors } = await phoneRace(t, "portrait", { autoGas: false });
  await page.evaluate(() => {
    Object.assign(window.__pk.race.player, { item: "boost", item2: "shield", roulette: 0, roulette2: 0 });
  });
  await page.waitForSelector('#swap-button[aria-disabled="false"]');
  const controls = ["#pause", "#item-button", "#swap-button", "#special-button", "#accelerate", "#drift-button"];
  for (const [width, height, top, side, bottom] of [
    [320, 480, 0, 0, 0], [320, 568, 0, 0, 0], [568, 320, 0, 0, 0],
    [375, 550, 44, 0, 34], [393, 660, 59, 0, 34], [393, 852, 59, 0, 34],
    [852, 393, 0, 59, 21], [800, 540, 0, 0, 0], [1024, 768, 24, 0, 20],
  ]) {
    await page.setViewportSize({ width, height });
    await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top, right: side, bottom, left: side } });
    const boxes = await page.evaluate(selectors => {
      // Sample together, before the next HUD tick replaces the long warning.
      const status = document.querySelector("#status-effect");
      status.classList.remove("hidden");
      status.classList.add("danger");
      status.textContent = "红壳 1.2s · 开护盾";
      document.querySelector("#speed b").textContent = "188";
      document.querySelector("#cup-progress").textContent = "冒险杯 · 第 2 / 3 站 · 150cc · 同款";
      const parts = [...selectors, ".zone-left i", ".zone-right i", "#mapbox", "#speed", "#status-effect", ".race-info", ".race-title"];
      return parts.map(sel => [sel, document.querySelector(sel).getBoundingClientRect().toJSON()]);
    }, controls);
    const label = width + "x" + height + " ";
    for (const [i, [name, box]] of boxes.entries()) {
      assert(box.width > 0 && box.height > 0, label + name + " hidden");
      assert(box.left >= side - 1 && box.right <= width - side + 1 && box.top >= top - 1 && box.bottom <= height - bottom + 1,
        label + name + " outside safe area " + JSON.stringify(box));
      if (controls.includes(name)) assert(Math.min(box.width, box.height) >= 44, label + name + " too small");
      for (const [other, rect] of boxes.slice(0, i))
        assert(!overlaps(box, rect), label + name + " covers " + other + " " + JSON.stringify([box, rect]));
    }
  }
  assert.deepEqual(errors, []);
});

for (const orient of ["portrait", "landscape"]) {
  test(`map panel (${orient}): top-right corner, inside the safe area, clear of the buttons, never blocks steering`, async (t) => {
    const { page, finger, input, insets, width, height } = await phoneRace(t, orient);
    const map = await rect(page, "#mapbox");
    assert(map.right <= width - insets.right && map.right > width - insets.right - 40, `right edge ${map.right}`);
    assert(map.top >= insets.top && map.bottom < height * 0.5, `top ${map.top}..${map.bottom}`);
    for (const sel of ["#pause", "#item-button", "#special-button", "#drift-button", ".position", ".race-info"])
      assert(!overlaps(map, await rect(page, sel)), `map overlaps ${sel}`);
    // Sharp on a 3x screen: the canvas is backed at device resolution.
    const canvas = await page.$eval("#minimap", (c) => ({ w: c.width, css: c.getBoundingClientRect().width }));
    assert(canvas.w >= Math.round(canvas.css) - 1, `canvas ${canvas.w} for ${canvas.css} css px`);
    await page.waitForTimeout(250);
    assert.match(await page.$eval("#to-finish", (e) => e.textContent), /距终点 \d/);
    assert.equal(await page.$$eval("#progress .pk", (els) => els.length), 8, "a progress marker per racer");
    // The panel is see-through to touch: a thumb on it still steers right.
    await finger.down(1, { x: (map.left + map.right) / 2, y: (map.top + map.bottom) / 2 });
    await page.waitForTimeout(60);
    assert.equal((await input()).steer, 1);
    await finger.up(1);
  });
}

test("progress strip and distance to go follow the race", async (t) => {
  const { page } = await phoneRace(t, "portrait");
  const read = () =>
    page.evaluate(() => {
      // Where the marker is drawn along the strip (v2.6 moves it with a
      // transform every frame), in % of the strip.
      const bar = document.querySelector("#progress").getBoundingClientRect(),
        dot = document.querySelector("#progress .pk.me").getBoundingClientRect();
      return { me: ((dot.left + dot.width / 2 - bar.left) / bar.width) * 100, text: document.querySelector("#to-finish").textContent };
    });
  await page.evaluate(() => {
    const race = window.__pk.race;
    race.player.distance = race.track.length * 1.5; // halfway through the race
  });
  await page.waitForTimeout(300);
  const half = await read();
  assert(Math.abs(half.me - 50) < 2, `player marker at ${half.me}%`);
  const left = await page.evaluate(() => window.__pk.race.track.length * 1.5);
  const shown = half.text.includes("km") ? parseFloat(half.text.split(" ")[1]) * 1000 : parseFloat(half.text.split(" ")[1]);
  assert(Math.abs(shown - left) < 40, `"${half.text}" for ${Math.round(left)} m`);
});

test("rear radar: a kart closing from behind shows on its side, with its distance", async (t) => {
  const { page } = await phoneRace(t, "portrait");
  // Isolate the requested lane and distance while the browser paints.
  // A live opponent can steer across the kart during a slow frame.
  await page.evaluate(() => {
    const race = window.__pk.race;
    race.events.length = 0;
    race.step = () => {};
  });
  const place = (gap, lane) =>
    page.evaluate(
      ([gap, lane]) => {
        const race = window.__pk.race,
          p = race.player,
          o = race.racers[3];
        Object.assign(o, { distance: p.distance - gap, previous: p.distance - gap, lane: p.lane + lane, previousLane: p.lane + lane, speed: p.speed, aiTimer: 9, aiLane: p.lane + lane });
      },
      [gap, lane],
    );
  const chips = () =>
    page.$$eval("#radar b:not([hidden])", (els) =>
      els.map((b) => {
        // Use the painted centre rather than relying on grid column numbers.
        const r = b.parentElement.getBoundingClientRect(),
          c = b.getBoundingClientRect();
        return { text: b.textContent, left: ((c.left + c.width / 2 - r.left) / r.width) * 100, racer: Number(b.dataset.racer) };
      }),
    );
  await place(10, 4);
  await page.waitForSelector('#radar b[data-racer="3"]:not([hidden])');
  let c = await chips();
  assert.equal(c.length, 1, JSON.stringify(c));
  assert.equal(c[0].racer, 3);
  assert.match(c[0].text, /^\d+m$/);
  assert(c[0].left > 55, `right-hand side: ${c[0].left}%`);
  await place(10, -4);
  await page.waitForFunction(() => {
    const chip = document.querySelector('#radar b[data-racer="3"]:not([hidden])');
    return chip && chip.getBoundingClientRect().right < innerWidth / 2;
  });
  c = await chips();
  assert(c[0].left < 45, `left-hand side: ${c[0].left}%`);
  await place(60, 0);
  await page.waitForSelector("#radar b:not([hidden])", { state: "detached" });
  assert.equal((await chips()).length, 0, "nothing shown for a kart far behind");
});

test("a fast pursuer stays on radar while crossing the thumb area, then returns at full strength alongside", async (t) => {
  const { page, errors } = await phoneRace(t, "portrait");
  const place = (gap, lane, gain) => page.evaluate(([gap, lane, gain]) => {
    const r = window.__pk.race, p = r.player, o = r.racers[3];
    r.step = () => {};
    p.previous = p.distance - .5;
    o.distance = p.distance - gap;
    o.previous = o.distance - .5 - gain / 60;
    o.lane = p.lane + lane;
    o.previousLane = o.lane;
    o.shield = 5;
  }, [gap, lane, gain]);
  await place(4.83, 1.55, 9);
  const chip = '#radar b[data-racer="3"]:not([hidden])';
  await page.waitForSelector(chip + '.closing[data-side="right"]');
  await page.waitForFunction(() => window.__pk.cars[3].userData.fade < .12);
  const read = () => page.evaluate(sel => {
    const { cars, race } = window.__pk, tag = document.querySelector(sel), d = cars[3].userData;
    return { text: tag?.textContent, side: tag?.dataset.side, ink: tag && getComputedStyle(tag).backgroundColor,
      shield: d.shield.material.opacity, patch: d.shadow.material.opacity, shown: cars[3].visible,
      shieldTime: race.racers[3].shield, player: cars[0].visible && cars[0].userData.fade === 1 };
  }, chip);
  const covered = await read();
  assert.equal(covered.text, "5m");
  assert.ok(covered.shield < .03 && covered.patch < .04 && covered.player);
  assert.equal(covered.shieldTime, 5);
  await place(4.83, .1, 0);
  await page.waitForSelector(chip + ':not(.closing)[data-side="tail"]');
  assert.notEqual((await read()).ink, covered.ink);
  await place(1.15, -2.2, 0);
  await page.waitForSelector(chip + '[data-side="left"]');
  await page.waitForFunction(() => window.__pk.cars[3].userData.fade === 1);
  const side = await read();
  assert.ok(side.shown && side.player && side.shield === .22 && side.patch > .25);
  assert.equal(side.shieldTime, 5);
  await place(-2, -2.2, 4);
  await page.waitForSelector(chip, { state: "detached" });
  assert.equal((await read()).shown, true);
  assert.deepEqual(errors, []);
});

test("three pursuers on the same flank leave a clear centre and usable controls after rotation", { timeout: 120000 }, async (t) => {
  const { page, cdp, errors } = await phoneRace(t, "portrait", { autoGas: false });
  await page.evaluate(() => {
    const race = window.__pk.race;
    // Keep the gaps constant while running the real HUD and resizing it.
    race.step = () => {};
    Object.assign(race.player, { item: "boost", item2: "shield", roulette: 0, roulette2: 0 });
    race.racers.slice(1).forEach((r, i) => {
      const distance = race.player.distance - ([24, 7, 18, 26][i] ?? 150 + i * 10);
      Object.assign(r, { distance, previous: distance, lane: race.player.lane + 4 });
    });
  });
  await page.waitForSelector('#swap-button[aria-disabled="false"]');
  const chips = "#radar b:not([hidden])";
  for (const side of [1, -1]) {
    await page.evaluate(s => {
      const { player, racers } = window.__pk.race;
      racers.slice(1).forEach(r => r.lane = player.lane + 4 * s);
    }, side);
    await page.waitForFunction(([sel, sign]) => {
      const markers = [...document.querySelectorAll(sel)];
      return markers.length === 3 && markers.every(el => sign * (el.getBoundingClientRect().left - innerWidth / 2) > 0);
    }, [chips, side]);
    for (const [width, height, top, edge, bottom] of [
      [320, 480, 0, 0, 0], [480, 320, 0, 0, 0], [375, 667, 0, 0, 0],
      [393, 852, 59, 0, 34], [852, 393, 0, 59, 21], [717, 600, 0, 20, 16],
    ]) {
      await page.setViewportSize({ width, height });
      await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { top, right: edge, bottom, left: edge } });
      const { marks, controls } = await page.evaluate(sel => {
        const bounds = el => el.getBoundingClientRect().toJSON();
        const warning = document.querySelector("#status-effect");
        warning.classList.remove("hidden");
        warning.classList.add("danger");
        warning.textContent = "红壳 1.2s · 开护盾";
        return {
          marks: [...document.querySelectorAll(sel)].map(el => ({ ...bounds(el), text: el.textContent })),
          controls: [...document.querySelectorAll("#hud button, .zone i, #speed, #status-effect")].map(bounds),
        };
      }, chips);
      const label = width + "x" + height + " flank " + side;
      assert.deepEqual(marks.map(m => m.text), ["7m", "18m", "24m"], label);
      for (const [i, mark] of marks.entries()) {
        assert(mark.left >= edge && mark.right <= width - edge && mark.bottom <= height - bottom, label);
        assert(side > 0 ? mark.left >= width * .6 : mark.right <= width * .4, label + " centre covered");
        if (i) assert(side * (marks[i - 1].left - mark.left) > 0, label + " nearest must be outermost");
        for (const rect of [...controls, ...marks.slice(0, i)])
          assert(!overlaps(mark, rect), label + " unsafe overlap " + JSON.stringify([mark, rect]));
      }
    }
  }
  assert.deepEqual(errors, []);
});

test("special lock-on: Nova's targets are marked; with nobody ahead the special is held back", async (t) => {
  const { page, finger } = await phoneRace(t, "portrait", { character: "nova" });
  // Keep each specified gap in place until the first shot. The actual
  // simulation and HUD still run, but an AI cannot grab a star or pass the
  // target between the frame under test and the browser delivering a tap.
  await page.evaluate(() => {
    const race = window.__pk.race, p = race.player;
    const step = race.step;
    p.special = 100;
    for (const box of race.boxes) box.cooldown = 1e6;
    window.placeTargets = (count, gap = 40, guarded = false) => {
      window.place = () => race.racers.slice(1).forEach((x, i) => {
        x.distance = i < count ? p.distance + gap + i * 30 : p.distance - 150 - i * 12;
        x.previous = x.distance;
        x.aiItem = x.aiSpecial = 1e6;
        x.rescue = x.star = x.rocket = 0;
        x.guard = guarded ? 2 : 0;
      });
      window.place();
    };
    window.placeTargets(2);
    race.step = function (...args) {
      step.apply(this, args);
      if (!p.specialsUsed) window.place();
    };
  });
  const ahead = async (count, name, gap, guarded) => {
    await page.evaluate((args) => window.placeTargets(...args), [count, gap, guarded]);
    await page.waitForFunction(([count, name]) =>
      document.querySelector("#special-name").textContent === name &&
      window.__pk.marks.filter(m => m.visible).length === count, [name === "放必杀！" ? count : 0, name]);
  };
  const state = () =>
    page.evaluate(() => {
      const b = document.querySelector("#special-button");
      return {
        cls: b.className,
        lock: b.dataset.lock,
        name: document.querySelector("#special-name").textContent,
        marks: window.__pk.marks.filter((m) => m.visible).length,
        used: window.__pk.race.player.specialsUsed,
        toast: document.querySelector("#toast").textContent,
        tip: getComputedStyle(document.querySelector("#special-tip")).display,
      };
    });
  await ahead(2, "放必杀！", 40);
  let s = await state();
  assert.match(s.cls, /ready/);
  assert.match(s.cls, /locked/);
  assert.equal(s.lock, "🎯 2");
  assert.equal(s.marks, 2, "a reticle over each target");
  assert.equal(s.name, "放必杀！");
  assert.notEqual(s.tip, "none", "first time: the coaching bubble points at the button");
  // Keep the coaching bubble off the centre of the road. Tapping a hint
  // outside the button must still steer instead of spending the charge.
  const tip = await page.locator("#special-tip").evaluate(el => {
    const r = el.getBoundingClientRect();
    return {
      edge: r.right / innerWidth,
      interactive: el.closest("button").contains(document.elementFromPoint(r.left + r.width/2, r.top + r.height/2))
    };
  });
  assert(tip.edge < .33);
  assert.equal(tip.interactive, false);
  // Everyone behind: meteors would have nothing to hit.
  await ahead(0, "前方没人");
  s = await state();
  assert.match(s.cls, /blocked/);
  assert.equal(s.name, "前方没人");
  assert.equal(s.marks, 0);
  // A box may be picked up in the very next simulation step. Its tutorial
  // must not replace the reason the player's button press was declined.
  await page.evaluate(()=>{
    const race=window.__pk.race, p=race.player;
    document.querySelector("#special-button").addEventListener("touchstart",()=>{
      const step=race.step;
      race.step=function(...args) {
        step.apply(this,args);
        this.step=step;
        p.item=p.item2=null;
        this.giveItem(p);
        window.gotBox=true;
      };
    },{once:true});
  });
  await finger.down(8, "#special-button");
  await finger.up(8);
  await page.waitForFunction(()=>window.gotBox);
  s = await state();
  assert.equal(s.used, 0, "not fired");
  assert.match(s.toast, /前方没有对手/);
  await ahead(1, "射程外", 230);
  assert.match(await page.locator("#special-button").getAttribute("aria-label"), /射程 220 米/);
  assert.doesNotMatch((await state()).toast, /前方没有对手/);
  await ahead(1, "前车免疫", 40, true);
  await finger.down(8, "#special-button");
  await finger.up(8);
  s = await state();
  assert.equal(s.used, 0);
  assert.match(s.toast, /前车受保护/);
  assert.equal(await page.evaluate(() => window.__pk.race.player.special), 100);
  // A valid attack is immediately actionable, never auto-fired.
  await ahead(1, "放必杀！", 40);
  s = await state();
  assert.equal(s.used, 0);
  assert.doesNotMatch(s.toast, /前车受保护/);
  await finger.down(8, "#special-button");
  await finger.up(8);
  await page.waitForTimeout(120);
  s = await state();
  assert.equal(s.used, 1);
  assert(await page.evaluate(() => window.__pk.race.meteors.length >= 1 || window.__pk.race.racers.some((x) => x.hits > 0)));
});

test("speed race: nitro button fires stored charges; no specials or coins; separate record", async (t) => {
  const { page, finger } = await phoneRace(t, "portrait", { mode: "speed" });
  const s = () =>
    page.evaluate(() => {
      const race = window.__pk.race,
        p = race.player;
      return {
        rules: race.rules,
        body: document.body.classList.contains("speed-race"),
        special: getComputedStyle(document.querySelector("#special-button")).display,
        coins: getComputedStyle(document.querySelector(".coins")).display,
        icon: document.querySelector("#item-icon").textContent,
        pips: document.querySelector("#item-key").textContent,
        charges: p.nitroCharges,
        used: p.nitroUsed,
        kind: p.boostKind,
        boost: p.boost,
        toast: document.querySelector("#toast").textContent,
        status: document.querySelector("#status-effect").textContent,
        boxes: race.boxes.length,
      };
    });
  let v = await s();
  assert.equal(v.rules, "speed");
  assert(v.body);
  assert.equal(v.special, "none");
  assert.equal(v.coins, "none");
  assert.equal(v.boxes, 0);
  assert.equal(v.icon, "N₂O");
  await page.evaluate(() => (window.__pk.race.player.nitroCharges = 2));
  await page.waitForTimeout(200);
  assert.equal((await s()).pips, "●●");
  assert.equal(await page.isVisible("#swap-button"), false);
  assert.equal(await page.textContent("#nitro-count"), "×2");
  // Sample on the same touch that spends the charge. Rendering time after
  // the tap varies, especially on a CPU-only browser.
  await page.evaluate(() => {
    const button = document.querySelector("#item-button");
    button.addEventListener("touchstart", () => {
      window.__nitroAtPress = window.__pk.race.player.boost;
    }, { once: true });
  });
  await finger.down(9, "#item-button");
  await finger.up(9);
  await page.waitForTimeout(150);
  v = await s();
  assert.equal(v.charges, 1);
  assert.equal(v.used, 1);
  assert.equal(v.kind, "nitro");
  assert.equal(await page.evaluate(() => window.__nitroAtPress), NITRO_RULES.boost);
  assert.match(v.status, /氮气/);
  await finger.down(9, "#item-button");
  await finger.up(9);
  // While spraying, the second tap reserves a bottle and a third would
  // cancel it. Wait for actual ignition before testing an empty rack.
  await page.waitForFunction(()=>window.__pk.race.player.nitroUsed===2);
  assert.equal((await s()).charges, 0);
  await finger.down(9, "#item-button");
  await finger.up(9);
  await page.waitForTimeout(100);
  v = await s();
  assert.equal(v.used, 2, "only the two stored charges fire");
  assert.match(v.toast, /氮气还没攒满/);
  // Finish the race: results show nitro / slipstream, record kept apart.
  await page.evaluate(() => {
    const race = window.__pk.race,
      total = race.laps * race.track.length;
    race.racers.forEach((x, i) => {
      x.distance = x.previous = total - 2 - i * 0.5;
      x.aiNitro = 1e9;
    });
  });
  await page.waitForFunction(() => window.__pk.mode === "result", null, { timeout: 15000 });
  const result = await page.$eval("#dialog-content", (e) => e.textContent);
  assert.match(result, /竞速赛/);
  assert.match(result, /氮气 · 尾流/);
  const records = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("paw-kart-v1")).records));
  assert(records.some((k) => k.startsWith("speed-")), JSON.stringify(records));
  assert(!records.some((k) => /^\d/.test(k)), "no item-race record from a speed race");
  // Back home, the speed race is still the chosen mode.
  await page.click("#back-home");
  await page.waitForTimeout(200);
  assert.equal(await page.$eval('[data-rules="speed"]', (b) => b.getAttribute("aria-pressed")), "true"); // (v2.8: rules and format are separate)
  assert.match(await page.$eval("#ticket-class", (e) => e.textContent), /竞速/);
  assert.match(await page.$eval("#record", (e) => e.textContent), /竞速最佳/);
});

for (const orient of ["portrait", "landscape"]) {
  test("reserve slot (" + orient + "): swap while steering, switch back with Q, use only the chosen item", { timeout: 140000 }, async t => {
    const {page, finger, input, errors} = await phoneRace(t, orient, {autoGas:false});
    const items = () => page.evaluate(() => {
      const p = window.__pk.race.player;
      return [p.item, p.item2, p.itemsUsed];
    });
    await page.evaluate(() => {
      const race = window.__pk.race;
      race.boxes.forEach(b => b.taken.fill(1e6));
      Object.assign(race.player, {item:"boost", item2:"shield", roulette:0, roulette2:99});
    });
    await page.waitForSelector('#swap-button[aria-disabled="true"]');
    // A real finger can touch a rolling slot even when it announces aria-disabled.
    await finger.down(3, "#swap-button");
    await finger.up(3);
    assert.deepEqual(await items(), ["boost", "shield", 0], "the occupied second slot is still rolling");
    await page.evaluate(() => window.__pk.race.player.roulette2 = 0);
    await page.waitForSelector('#swap-button[aria-disabled="false"]');
    const swap = await rect(page, "#swap-button");
    assert(swap.width >= 44 && swap.height >= 44);
    for (const sel of ["#mapbox","#accelerate","#item-button","#drift-button","#special-button","#pause"])
      assert(!overlaps(swap, await rect(page, sel)), "swap covers " + sel);
    await finger.down(1, {x:95, y:orient === "portrait" ? 790 : 355});
    const press = await input();
    assert.equal(press.steer, -1, "the steering press must not be captured by the nearby pedal");
    assert.equal(press.throttle, false);
    await finger.down(2, "#swap-button");
    await finger.move(2, "#item-button");
    await finger.up(2);
    assert.equal((await input()).steer, -1);
    assert.deepEqual(await items(), ["shield","boost",0], "sliding off swap does not use anything");
    await finger.up(1);
    await page.keyboard.down("q");
    await page.keyboard.down("q");
    await page.keyboard.up("q");
    assert.deepEqual(await items(), ["boost","shield",0], "key repeat does not switch twice");
    await page.keyboard.press("q");
    await page.tap("#item-button");
    assert.deepEqual(await items(), ["boost",null,1]);
    assert.equal(await page.isVisible("#swap-button"), false);
    assert.deepEqual(errors, []);
  });
}
