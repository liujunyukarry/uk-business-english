import assert from "node:assert/strict";
import test from "node:test";
import { launch, openRace, serve } from "./browser.js";
import { CHARACTERS, SPECIAL_GUARD, SPECIALS, THEMES } from "../../dist/race.js";

test("touch showroom: tap deploys, drag rotates, driver changes preserve the roster and bound the cache", { timeout: 210000 }, async t => {
  const server = await serve(), browser = await launch();
  t.after(async () => { await browser.close(); server.close(); });
  const { page, finger, errors } = await openRace(browser, server.url, {
    width: 390, height: 844, start: false,
    init: () => localStorage.setItem("paw-kart-v1", JSON.stringify({ races: 14, trackLicense: 5, reduced: true })),
  });
  await page.touchscreen.tap(192, 410);
  await page.waitForFunction(() => [...window.__pk.kartCache.values()][0].userData.vis.preview > 0);
  await finger.down(1, { x: 148, y: 408 });
  await finger.move(1, { x: 246, y: 405 });
  await finger.up(1);
  await page.waitForFunction(() => [...window.__pk.kartCache.values()][0].rotation.y > .3);
  await page.tap("#garage-menu");
  await page.tap("#open-garage");
  assert.deepEqual(await page.locator("[data-character] b").allTextContents(), CHARACTERS.map(c => c.name));
  await page.evaluate(() => Promise.all([...document.querySelectorAll("#characters img")].map(img => img.decode())));
  const checks = await page.evaluate(() => {
    const cards = [...document.querySelectorAll("[data-character]")], checks = [];
    for (const model of ["classic", "steam"]) {
      document.querySelector('[data-tab="karts"]').click();
      document.querySelector('[data-kart="' + model + '"]').click();
      document.querySelector('[data-tab="characters"]').click();
      for (const card of cards) {
        card.click();
        const { kartCache, save } = window.__pk;
        const current = kartCache.get("hero-" + save.character + "@" + save.kart);
        checks.push({
          match: current?.userData.kind === card.dataset.character && current?.userData.boots.length === 2
            && save.kart === model && kartCache.size <= 12,
          move: document.querySelector("#move-name").textContent,
          guard: document.querySelector("#move-guard").textContent
        });
      }
    }
    return checks;
  });
  assert.equal(checks.length, 16);
  for (const [i, car] of checks.entries()) {
    const id = CHARACTERS[i % CHARACTERS.length].id;
    assert(car.match);
    assert.equal(car.move, "道具赛 · " + SPECIALS[id].name);
    assert.equal(car.guard, "护体 " + (SPECIAL_GUARD[id] ?? SPECIAL_GUARD.base) + " 秒");
  }
  await page.tap("#picker-done");
  await page.waitForFunction(() => window.__pk.kartCache.get("hero-milo@steam").userData.vis.preview > 0);
  assert.deepEqual(errors, []);
});

test("paddock follows the race ticket, frees replaced meshes and restores race shadows", { timeout: 180000 }, async t => {
  const server = await serve(), browser = await launch();
  t.after(async () => { await browser.close(); server.close(); });
  const { page, errors } = await openRace(browser, server.url, {
    width: 360, height: 800, start: false,
    init: () => localStorage.setItem("paw-kart-v1", JSON.stringify({ openGarage: true, reduced: true, sound: false })),
  });
  await page.tap("#garage-menu");
  await page.tap("#open-course");
  // Read the actual scene graph instead of duplicating the theme selector.
  const changes = await page.evaluate(ids => {
    const root = window.__pk.scene.getObjectByName("pit-horizon");
    const sky = root.children[0];
    return [...ids.keys(), 0].map(i => {
      const old = root.children[1];
      const active = old.name === ids[i];
      let disposed = 0, meshes = 0;
      old.traverse(o => {
        if (o.isMesh) {
          meshes++;
          o.geometry.addEventListener("dispose", () => disposed++);
        }
      });
      const tab = document.querySelector('[data-theme-tab="' + i + '"]');
      tab.click();
      const current = root.children[1];
      tab.click();
      return {
        name: current.name, reused: current === root.children[1] && (current === old) === active,
        released: meshes > 0 && disposed === (active ? 0 : meshes),
        bounded: root.children.length === 2 && root.children[0] === sky,
      };
    });
  }, THEMES.map(t => t.id));
  assert.deepEqual(changes, [...THEMES, THEMES[0]].map(t => ({
    name: t.id, reused: true, released: true, bounded: true,
  })));
  await page.selectOption("#format", "cup");
  await page.tap('[data-division="3"]');
  await page.tap('[data-cup="11"]');
  await page.tap("#picker-done");
  const view = () => page.evaluate(() => {
    const { scene, sun } = window.__pk;
    const root = scene.getObjectByName("pit-horizon");
    return [root.children[1].name, root.parent.visible, sun.shadow.camera.right];
  });
  assert.deepEqual(await view(), ["orbit", true, 12]);
  // Under reduced motion the satellite must stay put across real frame ticks.
  const stayed = await page.evaluate(async () => {
    const { scene } = window.__pk;
    const view = scene.getObjectByName("pit-horizon").children[1];
    const pose = () => {
      const values = [];
      view.traverse(o => values.push(...o.position, ...o.quaternion));
      return values.join(",");
    };
    const before = pose();
    for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame);
    return pose() === before;
  });
  assert.equal(stayed, true);
  await page.tap("#start");
  await page.waitForFunction(() => window.__pk.mode === "race");
  assert.deepEqual(await view(), ["orbit", false, 35]);
  await page.evaluate(() => window.__pk.goHome());
  assert.deepEqual(await view(), ["orbit", true, 12]);
  assert.deepEqual(errors, []);
});

test("3D route: touch marks, scrub and cancel leave the selected track, the grid and the career intact", { timeout: 210000 }, async t => {
  const server = await serve(), browser = await launch();
  t.after(async () => { await browser.close(); server.close(); });
  const { page, finger, errors } = await openRace(browser, server.url, {
    width: 390, height: 844, start: false, slow: true,
    init: () => localStorage.setItem("paw-kart-v1", JSON.stringify({ openGarage: true, track: 45, sound: false })),
  });
  const state = () => page.evaluate(() => {
    const { scene, mode, sun, save } = window.__pk;
    const root = scene.getObjectByName("pit-horizon");
    return [mode, save.track, scene.children.length, root.parent.visible, !!scene.getObjectByName("bend-guide"),
      sun.shadow.camera.right, document.querySelector("#lobby-picker").scrollTop, JSON.stringify(localStorage)];
  });
  const ready = () => page.waitForSelector("#road-view[open] #road-loading[hidden]", { state: "attached" });
  await page.tap("#garage-menu");
  await page.tap("#open-garage");
  assert.equal(await page.isVisible("#preview-road"), false);
  await page.tap("#picker-done");
  await page.tap("#open-course");
  // Tap the sticky header at its physical position. Locator auto-scroll
  // can move the picker to the top before dispatching the first contact.
  await page.locator("#lobby-picker").evaluate(async el => {
    await Promise.all(el.getAnimations().map(a => a.finished));
    el.scrollTop = 73;
    await new Promise(requestAnimationFrame);
  });
  const before = await state();
  assert.equal(before[6], 73);
  const preview = await page.locator("#preview-road").boundingBox();
  await page.touchscreen.tap(preview.x + preview.width / 2, preview.y + preview.height / 2);
  await ready();
  assert.equal(await page.innerText("#road-name"), "引力弹弓");
  assert.equal(await page.innerText("#road-position"), "0");
  await page.tap("#road-prev");
  assert.equal(await page.innerText("#road-position"), "974");
  await page.tap("#road-next");
  await page.tap("#road-next");
  assert.equal(await page.innerText("#road-feature"), "左侧弹板");
  assert.match(await page.innerText("#road-advice"), /69 km\/h.*右/);
  await page.tap("#road-next");
  await page.tap("#road-next");
  await page.waitForFunction(() => document.querySelector("#road-advice").textContent.includes("金牌示范"));
  assert.equal(await page.innerText("#road-feature"), "右急弯");
  assert.equal(await page.innerText("#road-position"), "220");
  assert.deepEqual((await state()).slice(0,6), ["home",45,before[2]+1,false,true,35]);
  const song = () => page.evaluate(() => window.__pk.audio.wanted);
  assert.equal(await song(), "menu");
  await page.tap("#road-play");
  await page.waitForFunction(() => +document.querySelector("#road-position").textContent > 224);
  assert.equal(await song(), "orbit");
  await page.tap("#road-play");
  const slider = page.locator("#road-distance");
  const { x, y, width, height } = await slider.boundingBox();
  const at = fraction => ({ x: x+12+(width-24)*fraction, y: y+height/2 });
  await finger.down(3,at(+await slider.inputValue()/+await slider.getAttribute("max")));
  await finger.move(3,at(.5));
  await finger.move(3,at(.77));
  await finger.up(3);
  assert.ok(+await slider.inputValue() > 760);
  assert.equal(await page.getAttribute("#road-play","aria-pressed"),"false");
  assert.equal(await song(), "orbit");
  await slider.press("End");
  assert.equal(await slider.inputValue(),await slider.getAttribute("max"));
  await page.tap("#road-play");
  await page.waitForFunction(() => +document.querySelector("#road-position").textContent < 120);
  await page.keyboard.press("Escape");
  await page.waitForSelector("#road-view",{state:"hidden"});
  assert.equal(await page.isVisible("#lobby-picker"),true);
  assert.deepEqual(await state(),before);
  assert.equal(await song(), "menu");
  // Close before the scheduled scene build, then reopen in the same task.
  await page.evaluate(() => {
    const click = id => document.getElementById(id).click();
    click("preview-road"); click("road-return"); click("preview-road");
  });
  await ready();
  assert.equal(await page.innerText("#road-position"), "0");
  await page.tap("#road-done");
  assert.equal(await page.isVisible("#lobby-picker"),false);
  await page.tap("#start");
  await page.waitForFunction(() => window.__pk.mode === "race");
  assert.deepEqual(await page.evaluate(() => [window.__pk.race.track.index, !!window.__pk.scene.getObjectByName("bend-guide")]), [45,false]);
  assert.deepEqual(errors,[]);
});

test("a locked challenge can show its turns without opening the licence or changing a cup", { timeout: 150000 }, async t => {
  const server = await serve(), browser = await launch();
  t.after(async () => { await browser.close(); server.close(); });
  const url = new URL(server.url);
  url.searchParams.set("challenge","45");
  url.searchParams.set("view","bend");
  const { page, errors } = await openRace(browser, url.href, {
    width: 320, height: 480, start: false, slow: true,
    init: () => localStorage.setItem("paw-kart-v1", JSON.stringify({
      openGarage: false, track: 1, trackLicense: 1, format: "cup", sound: false,
      checkpoints: { saved: { round: 1, scores: [15,8,7,6,5,4,3,2] } },
    })),
  });
  await page.waitForSelector("#road-view[open] #road-loading[hidden]",{state:"attached"});
  const save = () => page.evaluate(() => [JSON.stringify(localStorage), window.__pk.save.trackLicense, window.__pk.save.track, window.__pk.save.format, window.__pk.mode]);
  const before = await save();
  assert.deepEqual(before.slice(1), [1,1,"cup","home"]);
  assert.equal(await page.innerText("#road-name"),"引力弹弓");
  assert.equal(await page.innerText("#road-position"),"220");
  await page.tap("#road-done");
  assert.match(await page.innerText("#challenge-note"), /5 星执照/);
  await page.tap("#challenge-start");
  assert.equal(await page.inputValue("#challenge-track"),"33");
  await page.tap("#challenge-scout");
  await page.waitForSelector("#road-view[open] #road-loading[hidden]",{state:"attached"});
  assert.equal(await page.innerText("#road-name"),"星环出发港");
  await page.tap("#road-return");
  assert.equal(await page.isVisible("#dialog"),false);
  assert.deepEqual(await save(),before);
  assert.deepEqual(errors,[]);
});
