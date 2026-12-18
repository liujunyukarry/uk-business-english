import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { launch, serve } from "./browser.js";

const guide = fileURLToPath(new URL("../../docs/qa-2.19/guide.html", import.meta.url));

const replay = (id) => fileURLToPath(new URL(`../../docs/qa-2.19/replays/${id}.json`, import.meta.url));

async function openHandbook(t) {
  const server = await serve();
  t.after(() => server.close());
  const book = new URL("/docs/qa-2.19/guide.html", server.url);
  const browser = await launch();
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: { width: 320, height: 568 },
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
  });
  // The test server serves dist/ at its root. Keep the handbook at its
  // documented relative location and resolve photos against that server.
  await page.route(book.href, (route) => route.fulfill({ path: guide, contentType: "text/html" }));
  await page.route("**/dist/assets/**", (route) => {
    const asset = route.request().url().split("/dist/").at(-1);
    return route.continue({ url: new URL(asset, server.url).href });
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  return { page, book, errors };
}

test(
  "the mobile challenge list opens the matching route and eight actual starting slots",
  { timeout: 180000 },
  async (t) => {
    const { page, book, errors } = await openHandbook(t);
    await page.goto(book.href + "#challenge-5");
    await page.waitForSelector("#contenders button");
    await page.tap("#contenders button:first-child");
    await page.waitForSelector("#course");
    await page.tap("#race-times summary");
    await page.waitForSelector("#grid-rows td");
    assert.equal(await page.locator("#grid-rows tr").count(), 8);
    await page.tap("nav [data-to=challenge]");
    assert.equal(await page.getAttribute("[data-band='5']", "aria-pressed"), "true");

    // The frozen handbook must work independently of the current game save.
    const totals = await page.evaluate(() => {
      const el = (selector) => document.querySelector(selector);
      const all = (selector) => [...document.querySelectorAll(selector)];
      const visited = new Set();
      let victories = 0;
      for (const band of all("[data-band]")) {
        band.click();
        const cards = () => all("#contenders button");
        let last = -1;
        for (let i = 0; i < cards().length; i++) {
          // Re-query after each route. The list is rebuilt on return.
          const button = cards()[i];
          const title = button.querySelector("strong").innerText;
          const [best, count] = button
            .querySelector("span+span")
            .innerText.match(/\d+\.\d+|\d+/g)
            .map(Number);
          if (
            visited.has(title) ||
            count < last ||
            button.offsetHeight < 44 ||
            button.scrollWidth > button.clientWidth + 1
          )
            throw Error("card layout/order " + title);
          last = count;
          visited.add(title);
          button.click();
          if (
            el("#course").innerText !== title ||
            el("#stars").getAttribute("aria-label") !== band.dataset.band + "星"
          )
            throw Error("route mismatch " + title);
          const link = el("#scout-link");
          if (
            link.href !== el("#challenge-link").href + "&view=road" ||
            link.rel !== "noopener" ||
            !link.getAttribute("aria-label").includes(title) ||
            link.offsetHeight < 44 ||
            link.scrollWidth > link.clientWidth + 1
          )
            throw Error("3D preview mismatch " + title);
          const rows = all("#grid-rows tr").map((tr) => [...tr.cells].map((c) => c.textContent.trim()));
          if (new Set(rows.map((row) => row[0])).size !== 8 || rows.length !== 8)
            throw Error("missing start " + title);
          const times = rows.map((row) => +row[2]).sort((a, b) => a - b);
          const wins = rows.filter((row) => +row[3] === 1).length;
          if (wins !== count || +((times[3] + times[4]) / 2).toFixed(3) !== best)
            throw Error("numbers " + title);
          victories += wins;
          el("nav [data-to=challenge]").click();
        }
      }
      return [visited.size, victories, document.documentElement.scrollWidth];
    });
    assert.deepEqual(totals, [48, 212, 320]);
    await page.goto(book.href + "#track-33");
    await page.waitForSelector("#course");
    assert.equal(await page.innerText("#course"), "星环出发港");
    assert.deepEqual(errors, []);
  },
);

test(
  "driver replay loads on demand, retries, steps actual key changes and preserves both wins and losses",
  { timeout: 180000 },
  async (t) => {
    const { page, book, errors } = await openHandbook(t);
    let requests = 0;
    await page.route("**/replays/*.json?*", (route) => {
      requests++;
      if (requests === 1) return route.fulfill({ status: 503, body: "unavailable" });
      const id = new URL(route.request().url()).pathname.match(/(\d+)\.json$/)[1];
      return route.fulfill({ path: replay(id), contentType: "application/json" });
    });
    await page.goto(book.href + "#track-33");
    assert.equal(requests, 0);
    await page.tap("#open-run");
    await page.tap("#run-retry");
    await page.waitForSelector("#run-body");
    assert.equal(await page.innerText("#run-title"), "星环出发港");
    assert.equal(await page.innerText("#run-at"), "0.000 秒");
    assert.equal(await page.innerText("#run-toggle"), "播放");
    await page.tap("#run-next");
    assert.equal(await page.innerText("#run-at"), "0.383 秒");
    assert.deepEqual(await page.locator("#run-keys .held").evaluateAll((els) => els.map((e) => e.id)), [
      "run-left",
      "run-drift",
    ]);
    await page.tap("#run-prev");
    assert.equal(await page.innerText("#run-at"), "0.000 秒");
    await page.tap('[data-lap="2"]');
    assert.equal(await page.innerText("#run-at"), "35.782 秒");
    await page.tap("#run-rate");
    assert.equal(await page.innerText("#run-rate"), "1×");
    const end = async () => {
      await page.focus("#run-seek");
      await page.keyboard.press("End");
      assert.equal(await page.innerText("#run-toggle"), "重播");
      assert.equal(await page.locator("#run-keys .held").count(), 0);
    };
    await end();
    assert.equal(await page.innerText("#run-lead"), "快 0.417 秒");
    assert.equal(await page.innerText("#run-cue"), "第 1 名");
    await page.tap("#run-toggle");
    await page.waitForFunction(() => document.getElementById("run-toggle").textContent === "暂停");
    await page.evaluate(() => window.dispatchEvent(new Event("pagehide")));
    assert.equal(await page.innerText("#run-toggle"), "播放");
    await page.tap("#run-exit");
    await page.goto(book.href + "#replay-29");
    await page.waitForFunction(() => document.getElementById("run-title").textContent === "月蚀引力井");
    await page.waitForSelector("#run-body");
    assert.equal(requests, 3);
    await end();
    assert.equal(await page.innerText("#run-lead"), "慢 3.571 秒");
    assert.equal(await page.innerText("#run-cue"), "第 7 名");
    await page.tap("#run-exit");
    assert.equal(await page.innerText("#course"), "月蚀引力井");
    await page.tap("#open-run");
    await page.waitForSelector("#run-body");
    assert.equal(requests, 3);
    await page.tap("#run-exit");
    assert.equal(await page.evaluate(() => localStorage.length), 0);
    assert.deepEqual(errors, []);
  },
);

test(
  "a new player can enter the exact race from a replay, with the race and the replay both waiting for a tap",
  { timeout: 180000 },
  async (t) => {
    const { page, book, errors } = await openHandbook(t);
    const context = page.context();
    // A new window's first navigation happens before page.route can run.
    // Remap the production dist/ prefix to the test server for this window.
    await context.route("**/dist/**", (route) => {
      const url = new URL(route.request().url());
      url.pathname = url.pathname.slice("/dist".length);
      return route.continue({ url: url.href });
    });
    await page.route("**/replays/33.json?*", (route) =>
      route.fulfill({ path: replay(33), contentType: "application/json" }),
    );
    await page.goto(book.href + "#replay-33");
    await page.waitForSelector("#run-body");
    const expected = (await page.getAttribute("#go", "href")) + "&challenge=33";
    for (const id of ["#challenge-link", "#run-join"]) {
      assert.equal(await page.getAttribute(id, "href"), expected);
      assert.equal(await page.getAttribute(id, "rel"), "noopener");
    }
    await page.tap("#run-toggle");
    await page.waitForFunction(() => document.getElementById("run-seek").valueAsNumber > 0);
    const [race] = await Promise.all([context.waitForEvent("page"), page.tap("#run-join")]);
    race.on("pageerror", (error) => errors.push(error.message));
    await race.waitForSelector("#challenge-start", { timeout: 90000 });
    assert.equal(await race.innerText("#challenge-name"), "星环出发港");
    assert.equal(await race.innerText("#challenge-target"), "00:53.389");
    assert.equal(await race.innerText("#challenge-start"), "开始挑战");
    assert.equal(await race.isVisible("#hud"), false);
    assert.equal(await page.innerText("#run-toggle"), "播放");
    await race.close();
    await page.goto(book.href + "#track-29");
    await page.waitForFunction(() => document.getElementById("course").textContent === "月蚀引力井");
    assert.equal(await page.getAttribute("#challenge-link", "href"), expected.replace("=33", "=29"));
    const [preview] = await Promise.all([context.waitForEvent("page"), page.tap("#scout-link")]);
    preview.on("pageerror", (error) => errors.push(error.message));
    await preview.waitForSelector("#road-view[open] #road-loading[hidden]", { state: "attached", timeout: 90000 });
    assert.equal(await preview.innerText("#road-name"), "月蚀引力井");
    assert.equal(await preview.innerText("#road-position"), "0");
    await preview.tap("#road-done");
    assert.match(await preview.innerText("#challenge-note"), /5 星执照/);
    await preview.close();
    assert.deepEqual(errors, []);
  },
);
