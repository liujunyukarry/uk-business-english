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
