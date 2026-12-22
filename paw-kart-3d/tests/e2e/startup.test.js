// The iPhone startup regression: a failed model download must not prevent
// play when one fresh request can recover it.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { launch, serve } from "./browser.js";

let server, browser;
const kartModel = "**/assets/karts/kart-ooli.glb";
before(async () => {
  server = await serve();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  server?.close();
});

// A transitive module cannot be fetched twice by importing the entry again.
// Test a new document, retained career data, and the persistent-failure cap.
test("a dropped course module recovers once and keeps the career", {timeout:120000}, async t => {
  const page = await browser.newPage({viewport:{width:393,height:852},isMobile:true,hasTouch:true});
  t.after(()=>page.close());
  await page.addInitScript(() => {
    if (!localStorage.getItem("paw-kart-v1"))
      localStorage.setItem("paw-kart-v1", JSON.stringify({races:9,kart:"classic4",muted:true}));
  });
  let attempts = 0;
  await page.route(/\/routes\.js\?v=/, route => ++attempts === 1 ? route.abort() : route.continue());
  await page.goto(server.url);
  await page.locator("html[data-ready=true] #start:enabled").waitFor({timeout:90000});
  assert.equal(attempts,2);
  assert.match(await page.innerText("#driver-tag"),/夜航/);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem("paw-kart-v1")).races),9);
  assert.equal(await page.evaluate(()=>sessionStorage.getItem("paw-kart-module-retry:"+location.pathname)),null);
});

test("missing scripts stop at the recovery screen and can be retried manually", {timeout:120000}, async t => {
  const page=await browser.newPage({viewport:{width:568,height:320},isMobile:true,hasTouch:true});
  t.after(()=>page.close());
  let attempts=0;
  const module=/\/game\.js\?v=/;
  await page.route(module,route=>{attempts++;return route.fulfill({status:503})});
  await page.goto(server.url);
  await page.locator("#error:not(.hidden) button").waitFor({timeout:45000});
  assert.equal(attempts,2);
  assert.match(await page.innerText("#error-text"),/部分游戏资源加载失败/);
  assert.equal(await page.isVisible("#lobby"),false);
  assert(await page.locator("#error button").evaluate(b=>b.getBoundingClientRect().bottom<=innerHeight));
  await page.unroute(module);
  await page.tap("#error button");
  await page.locator("html[data-ready=true] #start:enabled").waitFor({timeout:70000});
});

test("garage opens after the model request drops once, with no native gzip support", async (t) => {
  const page = await browser.newPage({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true });
  t.after(() => page.close());
  await page.addInitScript(() => { globalThis.DecompressionStream = undefined; });
  let attempts = 0;
  await page.route(kartModel, (route) => ++attempts === 1 ? route.abort() : route.continue());
  await page.goto(server.url);
  await page.locator("html[data-ready=true] #start:enabled").waitFor();
  assert.equal(attempts, 2);
  await page.tap("#start");
  await page.waitForFunction(() => parseInt(document.querySelector("#speed b").textContent, 10) > 20);
});

test("one unavailable model variant uses a spare, preserving the selected driver", async t => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.route("**/assets/karts/kart-oodi.glb", route => route.fulfill({ status: 503 }));
  await page.goto(server.url);
  await page.locator("html[data-ready=true] #start:enabled").waitFor();
  assert.equal(await page.locator("#driver-name").innerText(), "小金毛");
  assert.equal(await page.locator("#error").isVisible(), false);
});

test("persistent model failure names the resource problem and reload starts the garage", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  let attempts = 0;
  await page.route("**/assets/karts/*.glb", (route) => {
    attempts++;
    return route.fulfill({ status: 503 });
  });
  await page.goto(server.url);
  await page.locator("#error:not(.hidden) button").waitFor();
  assert.equal(attempts, 10);
  assert.match(await page.locator("#error-text").innerText(), /部分游戏资源加载失败/);
  await page.unroute("**/assets/karts/*.glb");
  await page.click("#error button");
  await page.locator("html[data-ready=true] #start:enabled").waitFor();
});
const modelArchive = "**/assets/packed/dog-rules18.json.gz";
test("garage opens after the character request drops once, with no native gzip support", async (t) => {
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

test("persistent character archive failure names the resource problem and reload starts the garage", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  let attempts = 0;
  await page.route(modelArchive, (route) => {
    attempts++;
    return route.fulfill({ status: 503 });
  });
  await page.goto(server.url);
  await page.locator("#error:not(.hidden) button").waitFor();
  assert.equal(attempts, 2);
  assert.match(await page.locator("#error-text").innerText(), /部分游戏资源加载失败/);
  await page.unroute(modelArchive);
  await page.click("#error button");
  await page.locator("html[data-ready=true] #start:enabled").waitFor();
});
