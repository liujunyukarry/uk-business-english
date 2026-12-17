// node tools/portrait-clearance.mjs [--all]
// Replay recorded touch changes in the real page, including camera smoothing,
// kart animation and HUD layout. Use the compatibility renderer and skip only
// the final paint. Measures sampled body vertices, not all pixels or devices.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { launch, serve } from "../tests/e2e/browser.js";

const plans = JSON.parse(readFileSync(new URL("./portrait-inputs.json", import.meta.url), "utf8"));
const screens = [[390,844], [375,812], [360,760], [393,852], [430,932], [320,568], [375,667], [360,800]];
const all = process.argv.includes("--all");

// Evaluated in the browser. Each change is [60 Hz step, steer, drift, nitro,
// brake]. Two physics steps per frame. These DOM events exercise the game's
// input bindings. Native hit testing is covered separately by tests/e2e/.
function replay({ track, changes, frames }) {
  const { T, start, draw, state } = window.portraitTest;
  const fingers = new Map();
  let next = 0, keys = [], step = 0, serial = 0;
  function send(type, finger) {
    const event = new Event(type, { bubbles: true, cancelable: true });
    const touches = [...fingers.values()];
    Object.assign(event, { touches, changedTouches: [finger], targetTouches: touches.filter(t => t.target === finger.target) });
    finger.target.dispatchEvent(event);
  }
  window.portraitInput = () => {
    if (changes[next]?.[0] === step) {
      const [, steer, drift, nitro, brake] = changes[next++];
      keys = [steer < 0 ? "left" : steer > 0 ? "right" : "", drift && "drift", brake && "gas", nitro && "item"].filter(Boolean);
      if (keys.length > 2) throw Error("Unexpected third finger");
      for (const [key, finger] of fingers) {
        if (keys.includes(key)) continue;
        fingers.delete(key);
        send("touchend", finger);
      }
    }
    step++;
    for (const key of keys) {
      if (fingers.has(key)) {
        send("touchmove", fingers.get(key));
        continue;
      }
      const target = key === "item" ? document.getElementById("item-button") : document.querySelector('[data-control="' + key + '"]');
      const rect = target.getBoundingClientRect(), arrow = key === "left" || key === "right";
      const finger = {
        target, identifier: ++serial,
        clientX: arrow ? (key === "left" ? 40 : innerWidth - 40) : rect.left + rect.width / 2,
        clientY: arrow ? innerHeight - 50 : rect.top + rect.height / 2,
      };
      fingers.set(key, finger);
      send("touchstart", finger);
    }
  };
  start(track);
  const { race, kart, camera } = state();
  const clip = new T.Matrix4(), model = new T.Matrix4(), point = new T.Vector3();
  let samples = 0, hits = 0, nearest = Infinity, first = null;
  const timing = new WeakMap();
  for (let frame = 0; frame < frames; frame++) {
    draw((frame + 1) * 1000 / 30 + .001);
    // Put the button's native CSS animation on the same clock as the race.
    for (const a of document.getAnimations()) {
      if (!timing.has(a)) timing.set(a, frame);
      a.pause();
      a.currentTime = (frame - timing.get(a)) * 1000 / 30;
      if (a.currentTime > a.effect.getComputedTiming().endTime) a.cancel();
    }
    if (frame % 5 || race.phase !== "racing") continue;
    const button = document.getElementById("item-button").getBoundingClientRect();
    if (!button.width || !button.height) throw Error("Missing nitro button");
    samples++;
    kart.updateMatrixWorld(true);
    camera.updateMatrixWorld(true);
    clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    let vertices = 0, overlaps = false;
    kart.userData.body.traverseVisible(mesh => {
      if (!mesh.isMesh || mesh.material.opacity < .7 || !mesh.material.depthWrite || mesh.material.blending === T.AdditiveBlending) return;
      const position = mesh.geometry.getAttribute("position");
      if (!position) return;
      model.multiplyMatrices(clip, mesh.matrixWorld);
      const stride = Math.max(1, Math.ceil(position.count / 60));
      for (let i = 0; i < position.count; i += stride) {
        point.fromBufferAttribute(position, i).applyMatrix4(model);
        const x = (1 + point.x) * innerWidth / 2, y = (1 - point.y) * innerHeight / 2;
        if (!Number.isFinite(x + y)) throw Error("Invalid projection");
        vertices++;
        if (y < button.top || y > button.bottom) continue;
        nearest = Math.min(nearest, button.left - x);
        if (x > button.left && x <= button.right) overlaps = true;
      }
    });
    if (vertices < 100) throw Error("Missing kart geometry");
    if (overlaps) {
      hits++;
      first ??= frame;
    }
  }
  const p = race.player;
  return { samples, hits, first, margin: Math.floor(nearest), lap: p.lapTimes[0], walls: p.walls, kart: p.kart, driver: p.character.id };
}

// Test-only instrumentation. Fail loudly when the frame loop changes.
function instrument(source) {
  for (const [key, replacement] of [
    ["requestAnimationFrame(frame);", ""],
    ["  precompile();", ""],
    ["const input = getInput();", "window.portraitInput(); const input = getInput();"],
    ["  updateWorldFx(clock);", "  return;"],
  ]) {
    assert(source.includes(key), "Update portrait test hook for " + key);
    source = source.replaceAll(key, replacement);
  }
  return source + `
    window.portraitTest = {
      T, draw:tick,
      start: track => { startRace(track); last = 0; },
      state: () => ({race, kart:cars[0], camera})
    };`;
}

const host = await serve(), browser = await launch();
let total = 0, overlaps = 0;
try {
  for (const [width, height] of all ? screens : screens.slice(0, 1)) {
    for (const plan of all ? plans : plans.slice(0, 1)) {
      const page = await browser.newPage({ viewport: { width, height }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
      const errors = [];
      page.on("pageerror", e => errors.push(e.message));
      await page.addInitScript(({track, driver, kart}) => localStorage.setItem("paw-kart-v1", JSON.stringify({
        track, character: driver, kart, format: "trial", rules: "speed", difficulty: "master", autoGas: true,
        autoDrift: true, touchBrake: true, assist: true, muted: true, guide: "off", openGarage: true,
        learnedCut: true, learnedDrift: true, races: 25, trackLicense: 5, quality: "high", fx: true,
      })), plan);
      await page.route(/\/game\.js(\?|$)/, async route => {
        const response = await route.fetch();
        await route.fulfill({ response, body: instrument(await response.text()) });
      });
      await page.goto(host.url);
      await page.waitForFunction(() => !!window.portraitTest, null, { timeout: 120000 });
      const result = await page.evaluate(replay, plan);
      await page.close();
      console.log(plan.track, width + "x" + height, JSON.stringify(result));
      assert.deepEqual(errors, []);
      assert.equal(result.driver, plan.driver);
      assert.equal(result.kart, plan.kart);
      assert.equal(result.walls, 0);
      assert(Math.abs(result.lap - plan.lap) < .001, "Recorded lap changed");
      assert(result.samples > 50 && Number.isFinite(result.margin));
      total += result.samples;
      overlaps += result.hits;
    }
  }
  console.log("Total frames sampled:", total, "overlaps:", overlaps);
  assert.equal(overlaps, 0, "Check the first reported frame of each affected layout");
} finally {
  await browser.close();
  host.close();
}
