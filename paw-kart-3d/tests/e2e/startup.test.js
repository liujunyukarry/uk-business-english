// The iPhone startup regression: a failed model download must not prevent
// play when one fresh request can recover it.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { launch, serve } from "./browser.js";

let server, browser;
const modelArchive = "**/assets/packed/dog-rules18.json.gz";
before(async () => {
  server = await serve();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  server?.close();
});

test("garage opens after the model request drops once, with no native gzip support", async (t) => {
  const page = await browser.newPage({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true });
  t.after(() => page.close());
  await page.addInitScript(() => { globalThis.DecompressionStream = undefined; });
  let attempts = 0;
  await page.route(modelArchive, (route) => ++attempts === 1 ? route.abort() : route.continue());
  await page.goto(server.url);
  await page.locator("html[data-ready=true] #start:enabled").waitFor();
  assert.equal(attempts, 2);
  await page.tap("#start");
  await page.waitForFunction(() => parseInt(document.querySelector("#speed b").textContent, 10) > 20);
});

test("persistent model failure names the resource problem and reload starts the garage", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  let attempts = 0;
  await page.route(modelArchive, (route) => {
    attempts++;
    return route.fulfill({ status: 503 });
  });
  await page.goto(server.url);
  await page.locator("#error button").waitFor();
  assert.equal(attempts, 2);
  assert.match(await page.locator("#error-text").innerText(), /部分游戏资源加载失败/);
  await page.unroute(modelArchive);
  await page.click("#error button");
  await page.locator("html[data-ready=true] #start:enabled").waitFor();
});
