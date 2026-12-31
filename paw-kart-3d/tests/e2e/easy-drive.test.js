import { strict as assert } from "node:assert";
import test from "node:test";
import { launch, serve, openRace } from "./browser.js";

async function visit(t, init) {
  const server = await serve(), browser = await launch();
  t.after(async () => { await browser.close(); server.close(); });
  return openRace(browser, server.url, { width: 390, height: 844, start: false, slow: true, init });
}

test("easy launch leaves the whole steering surface available, pauses and restores manual settings", { timeout: 240000 }, async t => {
  const { page, input, finger, errors } = await visit(t, () =>
    localStorage.setItem("paw-kart-v1", JSON.stringify({
      muted: true, autoGas: false, autoDrift: false, assist: false, slideSteer: true,
      records: { "0-normal": 56 },
    })));
  await page.tap("#garage-menu");
  for (const [width,height] of [[320,480],[480,320],[844,390],[390,844]]) {
    await page.setViewportSize({width,height});
    assert.ok(await page.evaluate(() => ["easy-start","start"].every(id => {
      const el = document.getElementById(id), r = el.getBoundingClientRect();
      return r.height >= 44 && el.scrollWidth <= r.width + 1 && r.left >= 0 && r.right <= innerWidth &&
        el.contains(document.elementFromPoint(r.x + r.width/2, r.y + r.height/2));
    })), "drive switch and start fit and can be tapped at " + width);
  }
  await page.tap("#easy-start");
  assert.equal(await page.getAttribute("#easy-start", "aria-checked"), "true");
  assert.equal(await page.evaluate(() => window.__pk.mode), "home");
  await page.tap("#start");
  await page.waitForSelector("#hud.easy");
  const controls = () => page.locator("#hud button:visible").evaluateAll(nodes => nodes.map(n => n.id));
  assert.deepEqual(await controls(), ["pause"]);
  assert.equal(await page.locator(".zone:visible").count(), 2);
  await page.waitForSelector('#hud[data-phase="racing"]');
  assert.equal(await page.evaluate(() => window.__pk.race.player.startBoosted), "");
  for (const [x, y, steer] of [[30,560,-1], [343,560,1], [211,791,1]]) {
    await finger.down(1,{x,y});
    const state = await input();
    assert.equal(state.steer, steer);
    assert.ok(state.throttle && state.autoDrift && state.assist && !state.drift);
    await finger.up(1);
    assert.equal((await input()).steer, 0);
  }
  await page.evaluate(() => {
    const {race} = window.__pk;
    for (const box of race.boxes) box.cooldown = 99;
    Object.assign(race.player, { item: "banana", item2: "banana", roulette: 0, roulette2: 0, special: 100 });
  });
  await page.waitForFunction(() => {
    const p = window.__pk.race.player;
    return p.itemsUsed >= 2 && p.specialsUsed >= 1 && !p.item;
  });
  assert.deepEqual(await controls(), ["pause"]);
  await page.tap("#pause");
  assert.ok(await page.isChecked("#easy-drive"));
  const time = await page.evaluate(() => window.__pk.race.time);
  await page.tap("#easy-drive");
  await page.tap("#resume");
  assert.equal(await page.evaluate(() => window.__pk.race.time), time);
  assert.equal((await input()).throttle, false);
  assert.ok(await page.isVisible("#accelerate"));
  assert.ok(await page.isVisible("#drift-button"));
  assert.ok(await page.isVisible("#item-button"));
  assert.ok(await page.isVisible("#touch-controls.slide"));
  await page.waitForFunction(t => window.__pk.race.time > t, time);
  await page.evaluate(() => {
    const { race } = window.__pk, line = race.track.length * race.laps;
    Object.assign(race.player, { distance: line - 3, previous: line - 3, speed: 38, stun: 0, rescue: 0 });
  });
  await page.waitForSelector("#back-home");
  assert.match(await page.innerText(".result-top"), /轻松驾驶/);
  await page.tap("#back-home");
  const career = await page.evaluate(() => JSON.parse(localStorage.getItem("paw-kart-v1")));
  assert.equal(career.records["0-normal"], 56);
  assert.ok(career.records["easy-0-normal"] > 0);
  assert.deepEqual([career.autoGas, career.autoDrift, career.assist, career.slideSteer], [false,false,false,true]);
  assert.deepEqual(errors, []);
});

test("easy launch obeys license gates, leaves trials and cups intact, and uses a rush bottle", { timeout: 240000 }, async t => {
  const { page, errors } = await visit(t, () => localStorage.setItem("paw-kart-v1",
    JSON.stringify({ track: 45, openGarage: false, trackLicense: 1, muted: true })));
  await page.tap("#garage-menu");
  const easy = page.locator("#easy-start");
  assert.ok(await easy.isHidden() && await easy.isDisabled());
  await page.tap("#license-route");
  assert.ok(await easy.isVisible());
  await page.tap("#open-course");
  await page.tap('[data-event="trial"]');
  await page.tap("#picker-done");
  assert.ok(await easy.isHidden() && await easy.isDisabled());
  await page.tap("#open-course");
  await page.tap('[data-rules="item"]');
  await page.selectOption("#format", "cup");
  await page.tap("#picker-done");
  assert.ok(await easy.isHidden() && await easy.isDisabled());
  await page.tap("#open-course");
  await page.tap('[data-event="rush"]');
  await page.tap("#picker-done");
  if (await page.isVisible("#license-route")) await page.tap("#license-route");
  await easy.tap();
  assert.equal(await page.getAttribute("#easy-start", "aria-checked"), "true");
  assert.equal(await page.evaluate(() => window.__pk.mode), "home");
  await page.tap("#start");
  await page.waitForFunction(() => window.__pk.race?.player.nitroUsed > 0);
  assert.ok(await page.isHidden("#item-button"));
  await page.tap("#pause");
  await page.tap("#restart");
  await page.waitForSelector('#hud.easy[data-phase="countdown"]');
  await page.tap("#pause");
  await page.tap("#home");
  await page.tap("#start");
  await page.waitForSelector("#item-button");
  assert.equal(await page.isVisible("#easy-cue"), false);
  assert.deepEqual(errors, []);
});

test("a first-drive invitation starts only on tap and leaves an existing trial selected", {timeout: 240000}, async t => {
  const server = await serve(), browser = await launch();
  t.after(async () => { await browser.close(); server.close(); });
  const { page, errors } = await openRace(browser, server.url + "?view=easy", {
    width: 390, height: 844, start: false, slow: true,
    init: () => localStorage.setItem("paw-kart-v1", JSON.stringify({
      track: 33, format: "trial", difficulty: "master", rules: "speed", muted: true,
      records: { "trial-33": 61, "0-easy": 58 },
    })),
  });
  assert.equal(await page.evaluate(() => window.__pk.mode), "home");
  assert.deepEqual(await page.locator("#lobby button:visible").evaluateAll(b => b.map(el => el.id)), ["first-start"]);
  await page.tap("#full-garage");
  assert.match(await page.innerText("#start-copy"), /计时赛/);
  await page.reload();
  await page.tap("#first-start");
  await page.waitForSelector('#hud.easy[data-phase="racing"]');
  const event = await page.evaluate(() => {
    const { race } = window.__pk, line = race.track.length * race.laps;
    Object.assign(race.player, { distance: line - 4, previous: line - 4, speed: 32 });
    return [race.track.index, race.difficulty, race.rules, race.trial, race.rush];
  });
  assert.deepEqual(event, [0,"easy","item",false,false]);
  await page.waitForSelector("#back-home");
  await page.tap("#back-home");
  assert.match(await page.innerText("#start-copy"), /计时赛/);
  assert.ok(await page.isHidden("#first-start"));
  const career = await page.evaluate(() => JSON.parse(localStorage.getItem("paw-kart-v1")));
  assert.deepEqual([career.format, career.track, career.difficulty], ["trial",33,"master"]);
  assert.equal(career.records["trial-33"], 61);
  assert.equal(career.records["0-easy"], 58);
  assert.ok(career.records["easy-0-easy"] > 0);
  assert.deepEqual(errors, []);
});
