import assert from "node:assert/strict";
import test from "node:test";
import { launch, openRace, serve } from "./browser.js";

async function home(t, init) {
  const server = await serve(), browser = await launch();
  t.after(async () => { await browser.close(); server.close(); });
  return openRace(browser, server.url, { width: 390, height: 844, start: false, slow: true, init });
}

async function checkHome(page, primary = "start") {
  const buttons = await page.locator("button:visible, a[href]:visible, select:visible").evaluateAll(nodes => nodes.map(n => n.id));
  assert.deepEqual(buttons, ["garage-menu", primary]);
  assert.equal(await page.getAttribute("#garage-menu", "aria-expanded"), "false");
  const start = page.getByRole("button", { name: "开始比赛", exact: true });
  assert.equal(await start.getAttribute("id"), primary);
  assert.ok(await start.isEnabled());
}

async function checkTargets(page, ids) {
  const missed = await page.evaluate(ids => ids.filter(id => {
    const node = document.getElementById(id), r = node.getBoundingClientRect();
    return r.height < 44 || r.width < 44 || r.left < 0 || r.right > innerWidth || r.top < 0 ||
      r.bottom > innerHeight || node.scrollWidth > r.width + 1 ||
      !node.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  }), ids);
  assert.deepEqual(missed, [], JSON.stringify(page.viewportSize()));
}

test("home has one race action, reaches the grid in one tap and restores a compact menu on return", {timeout: 210000}, async t => {
  const { page, errors } = await home(t);
  await page.waitForSelector("#loading", {state: "detached"});
  await checkHome(page);
  const title = await page.innerText("#grid-title");
  await page.tap("#start");
  await page.waitForSelector('#hud[data-phase="racing"]');
  assert.equal(await page.innerText("#track-title"), title);
  assert.ok(await page.isVisible("#drift-button"));
  assert.ok(await page.isHidden("#hud.easy"));
  await page.tap("#pause");
  await page.tap("#home");
  await page.waitForSelector("#start");
  for (const [width, height] of [[320,480], [480,320], [844,390], [390,844], [1280,720]]) {
    await page.setViewportSize({width, height});
    await checkHome(page);
    await checkTargets(page, ["garage-menu", "start"]);
    await page.tap("#garage-menu");
    assert.equal(await page.getAttribute("#garage-menu", "aria-expanded"), "true");
    await checkTargets(page, ["garage-menu","settings","sound","help","open-garage","test-boost","open-course","easy-start","start"]);
    assert.equal(await page.getAttribute("#easy-start", "aria-checked"), "false");
    await page.keyboard.press("Escape");
    await checkHome(page);
  }
  assert.deepEqual(errors, []);
});

test("an unavailable course previews the licensed race before a single tap starts it", {timeout: 180000}, async t => {
  const { page, errors } = await home(t, () => localStorage.setItem("paw-kart-v1", JSON.stringify({
    track: 45, openGarage: false, trackLicense: 1, rules: "speed", difficulty: "master", autoGas: false, muted: true,
  })));
  await checkHome(page, "license-route");
  assert.equal(await page.innerText("#grid-title"), "星环出发港");
  assert.match(await page.innerText("#grid-info"), /执照推荐.*竞速赛/);
  assert.equal(await page.evaluate(() => window.__pk.save.track), 45);
  await page.tap("#license-route");
  await page.waitForSelector("#accelerate");
  assert.deepEqual(await page.evaluate(() => {
    const {race, save} = window.__pk;
    return [race.track.index, race.rules, race.difficulty, save.trackLicense, save.autoGas];
  }), [33, "speed", "master", 1, false]);
  assert.deepEqual(errors, []);
});
