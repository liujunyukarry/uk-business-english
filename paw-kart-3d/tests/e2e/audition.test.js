import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { launch, serve } from "./browser.js";

test(
  "the sound page starts silent, switches laps and engines, and stops on interruption",
  { timeout: 180000 },
  async (t) => {
    const server = await serve();
    t.after(() => server.close());
    const browser = await launch();
    t.after(() => browser.close());
    const book = new URL("/docs/qa-2.19/sound.html", server.url);
    const page = await browser.newPage({
      viewport: { width: 375, height: 667 },
      isMobile: true,
      hasTouch: true,
    });
    const errors = [],
      audio = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("request", (request) => {
      if (request.url().includes(".mp3")) audio.push(request.url());
    });
    const doc = (file) => fileURLToPath(new URL("../../docs/qa-2.19/" + file, import.meta.url));
    await page.route(book.href, (route) =>
      route.fulfill({ path: doc("sound.html"), contentType: "text/html" }),
    );
    await page.route(/\/engines\.mp3(\?.*)?$/, (route) =>
      route.fulfill({ path: doc("engines.mp3"), contentType: "audio/mpeg" }),
    );
    await page.route("**/dist/assets/**", (route) => {
      const asset = route.request().url().split("/dist/").at(-1);
      return route.continue({ url: new URL(asset, server.url).href });
    });
    await page.goto(book.href);
    const state = () => page.getAttribute("#toggle", "data-state");
    const playing = (label) =>
      page.waitForFunction(
        (text) =>
          document.querySelector("#toggle").dataset.state === "playing" &&
          document.querySelector("#message").innerText.includes(text),
        label,
      );
    assert.equal(await state(), "stopped");
    assert.equal(await page.locator("#pick button").count(), 11);
    assert.deepEqual(audio, []);
    await page.tap("#toggle");
    await playing("首圈");
    await page.tap("[data-lap='2']");
    await playing("末圈");
    assert.equal(audio.length, 1);
    await page.tap("#motors");
    assert.equal(await state(), "stopped");
    assert.equal(await page.locator("#pick button").count(), 8);
    await page.tap("#pick [data-index='4']");
    await playing("喷射火箭");
    await page.tap("#next");
    await playing("耐力原型");
    assert.equal(audio.length, 2);
    await page.evaluate(() => dispatchEvent(new Event("pagehide")));
    assert.equal(await state(), "stopped");
    assert.deepEqual(errors, []);
  },
);
