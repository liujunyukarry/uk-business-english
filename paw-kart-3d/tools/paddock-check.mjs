// node tools/paddock-check.mjs
// Compare the pixels of real garage frames in the CPU renderer. --webgl
// instead cycles all themes three times and checks the live GPU counters.
import assert from "node:assert/strict";
import { launch, serve } from "../tests/e2e/browser.js";
import { THEMES, TRACKS } from "../dist/race.js";

const webgl = process.argv.includes("--webgl");
const host = await serve(),
  browser = await launch({ webgl });
const hook = `
window.pitTest = (track, angle, close) => {
  save.track = track;
  updateHome();
  orbit = angle;
  // Let the game compose its usual home frame. Force a draw even if
  // Playwright advances the next test in less than the CPU frame interval.
  if (renderer.software) renderer.last = -Infinity;
  tick(last + 16.67);
  const root = lobby.view.group, active = root.children.at(-1);
  const result = { name: active.name, layers: root.children.length };
  if (!renderer.software) return { ...result, memory: { ...renderer.info.memory } };
  const render = layers => {
    renderer.last = -Infinity;
    renderer.render(scene, camera, layers);
  };
  if (close) {
    camera.fov += 5.1;
    camera.updateProjectionMatrix();
  }
  const layers = lobby.view.backdrop;
  render(layers);
  // Move the model and the animated props. The static portions should
  // be eligible for reuse, even though their depth matters to both.
  selected.rotation.y += .24;
  lobby.view.step(.35);
  render(layers);
  const cached = renderer.frame.data.slice();
  result.bytes = renderer.deckCache.pixels.byteLength + renderer.deckCache.depth.byteLength;
  render();
  result.diff = 0;
  for (let i=0; i<cached.length; ++i) if (cached[i] !== renderer.frame.data[i]) result.diff++;
  return result;
};
`;
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() =>
    localStorage.setItem("paw-kart-v1", JSON.stringify({ openGarage: true, sound: false }))
  );
  await page.route(/\/game\.js(\?.*)?$/, async (route) => {
    const response = await route.fetch();
    const source = (await response.text()).replaceAll("requestAnimationFrame(frame);", "");
    await route.fulfill({ response, body: source + hook });
  });
  await page.goto(host.url);
  await page.waitForFunction(() => !!window.pitTest, null, { timeout: 120000 });
  const memory = new Map();
  let samples = 0;
  for (const [width, height] of webgl
    ? [[360, 800]]
    : [
        [390, 844],
        [844, 390],
        [320, 568],
      ]) {
    await page.setViewportSize({ width, height });
    for (let pass = 0; pass < (webgl ? 3 : 1); pass++) {
      for (const [theme, { id }] of THEMES.entries()) {
        const track = TRACKS.findIndex((t) => t.theme === theme);
        const states = webgl
          ? [[-0.3, false]]
          : [
              [-0.3, false],
              [1.8, true],
              [-2.8, false],
            ];
        for (const [angle, close] of states) {
          const result = await page.evaluate((args) => window.pitTest(...args), [track, angle, close]);
          console.log(width + "x" + height, angle, JSON.stringify(result));
          assert.equal(result.name, id);
          // The sky, one strip of painted clouds (WebGL only) and one world.
          assert.equal(result.layers, webgl ? 3 : 2);
          if (webgl) {
            assert(result.memory?.textures > 0 && result.memory?.geometries > 0);
            if (pass) assert.deepEqual(result.memory, memory.get(id));
            else memory.set(id, result.memory);
          } else {
            assert(result.bytes > 0 && result.bytes <= 8 * 1024 * 1024);
            assert.equal(result.diff, 0);
          }
          samples++;
        }
      }
    }
  }
  assert.deepEqual(errors, []);
  console.log(
    samples,
    webgl ? "theme selections, stable geometry and texture counts" : "camera poses, identical RGBA bytes"
  );
} finally {
  await browser.close();
  host.close();
}
