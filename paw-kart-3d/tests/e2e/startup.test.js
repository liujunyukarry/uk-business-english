// The iPhone startup regression: a failed model download must not prevent
// play when one fresh request can recover it.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { launch, serve } from "./browser.js";

let server, browser;
const kartModel = "**/assets/packed/kart-ooli.glb.gz";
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
  let attempts=0, documents=0;
  const module=/\/game\.js\?v=/;
  page.on("request",request=>{if(request.isNavigationRequest())documents++});
  await page.route(module,route=>{attempts++;return route.fulfill({status:503})});
  await page.goto(server.url);
  await page.locator("#error:not(.hidden) button").waitFor({timeout:45000});
  assert.equal(documents,2,"one fresh page, then stop");
  assert.equal(attempts,4,"each page asks ahead of time and once more when the models are in");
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
  await page.route("**/assets/packed/kart-oodi.glb.gz", route => route.fulfill({ status: 503 }));
  await page.goto(server.url);
  await page.locator("html[data-ready=true] #start:enabled").waitFor();
  assert.equal(await page.locator("#driver-name").innerText(), "小金毛");
  assert.equal(await page.locator("#error").isVisible(), false);
});

test("persistent model failure names the resource problem and reload starts the garage", async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  let attempts = 0;
  await page.route("**/assets/packed/kart-*.glb.gz", (route) => {
    attempts++;
    return route.fulfill({ status: 503 });
  });
  await page.goto(server.url);
  await page.locator("#error:not(.hidden) button").waitFor();
  assert.equal(attempts, 10);
  assert.match(await page.locator("#error-text").innerText(), /部分游戏资源加载失败/);
  await page.unroute("**/assets/packed/kart-*.glb.gz");
  await page.click("#error button");
  await page.locator("html[data-ready=true] #start:enabled").waitFor();
});
const modelArchive = "**/assets/packed/dog-rules18.mesh.gz";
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

test("a host that labels the model files as compressed starts the game just the same", { timeout: 120000 }, async (t) => {
  const host = await serve({ labelled: true }), page = await browser.newPage({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true });
  t.after(async () => { await page.close(); host.close(); });
  const labels = [];
  page.on("response", (response) => { if (response.url().includes("/assets/packed/")) labels.push(response.headers()["content-encoding"]); });
  await page.goto(host.url);
  await page.locator("html[data-ready=true] #start:enabled").waitFor({ timeout: 90000 });
  assert.deepEqual(labels, Array(6).fill("gzip"), "every model at the first attempt, unpacked by the browser");
  await page.tap("#start");
  await page.waitForFunction(() => parseInt(document.querySelector("#speed b").textContent, 10) > 20);
});

test("the page survives being reloaded again and again while the models are on their way", { timeout: 120000 }, async (t) => {
  const page = await browser.newPage({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true }), errors = [];
  t.after(() => page.close());
  page.on("pageerror", (e) => errors.push(e.message));
  let slow = true;
  await page.route("**/assets/packed/*", async (route) => {
    if (slow) await new Promise((r) => setTimeout(r, 1500));
    await route.continue().catch(() => {}); // the page that asked may be gone
  });
  await page.goto(server.url);
  for (const wait of [0, 120, 400, 900]) {
    await page.waitForTimeout(wait);
    await page.reload();
  }
  slow = false;
  await page.locator("html[data-ready=true] #start:enabled").waitFor({ timeout: 90000 });
  assert.equal(await page.locator("#error").isVisible(), false);
  assert.deepEqual(errors, []);
});

test("coming back to a page that was left while loading starts it again, a running game stays", { timeout: 120000 }, async (t) => {
  const page = await browser.newPage({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true });
  t.after(() => page.close());
  let documents = 0, slow = true;
  page.on("request", (request) => { if (request.isNavigationRequest()) documents++; });
  await page.route("**/assets/packed/*", async (route) => {
    if (slow) await new Promise((r) => setTimeout(r, 1500));
    await route.continue().catch(() => {});
  });
  const back = () => page.evaluate(() => { dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })); });
  await page.goto(server.url);
  assert.equal(documents, 1);
  await Promise.all([page.waitForRequest((request) => request.isNavigationRequest()), back()]);
  slow = false;
  await page.locator("html[data-ready=true] #start:enabled").waitFor({ timeout: 90000 });
  assert.equal(documents, 2);
  await back();
  await page.waitForTimeout(600);
  assert.equal(documents, 2);
  assert.equal(await page.locator("#error").isVisible(), false);
});

test("the kart on the loading screen drives as far as the downloads have come, then the curtain goes", { timeout: 120000 }, async (t) => {
  const page = await browser.newPage({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true });
  t.after(() => page.close());
  let turn = 0;
  await page.route("**/assets/packed/*", async (route) => {
    await new Promise((r) => setTimeout(r, 350 * ++turn));
    await route.continue().catch(() => {});
  });
  await page.addInitScript(() => {
    window.drive = [];
    addEventListener("DOMContentLoaded", () => {
      const road = document.querySelector("#load-road"), kart = road.querySelector("img");
      new MutationObserver(() => drive.push([+road.getAttribute("aria-valuenow"), document.querySelector("#load-share").textContent, document.querySelector("#load-state").textContent, kart.getBoundingClientRect().x]))
        .observe(road, { attributes: true, attributeFilter: ["aria-valuenow"] });
    });
  });
  await page.goto(server.url);
  await page.locator("html[data-ready=true] #start:enabled").waitFor({ timeout: 90000 });
  const drive = await page.evaluate(() => window.drive);
  assert.ok(drive.length > 8, drive.length + " steps");
  drive.forEach(([value, label], i) => {
    assert.equal(label, value + "%");
    assert.ok(value >= (drive[i - 1]?.[0] ?? 0) && value <= 98);
  });
  assert.equal(drive.at(-1)[0], 98);
  assert.ok(drive.at(-1)[3] > drive[0][3] + 100, "the kart really moves");
  await page.waitForFunction(() => !document.querySelector("#loading"));
  assert.equal(await page.locator("#lobby").isVisible(), true);
});

test("the page of an earlier version, still in the browser's cache, fetches itself again", { timeout: 120000 }, async (t) => {
  const page = await browser.newPage({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true });
  t.after(() => page.close());
  let documents = 0;
  await page.route(server.url, async (route) => {
    const response = await route.fetch();
    let body = await response.text();
    // Those pages started game.js at once.
    if (++documents === 1) body = body.replace(/import\('\.\/art\.js[^]*?\)\.then\(\(\) => import\('(\.\/game\.js\?v=\w+)'\)\)/, "import('$1')");
    if (documents === 1) assert.ok(!body.includes("import('./art.js"));
    await route.fulfill({ response, body });
  });
  await page.goto(server.url);
  await page.locator("html[data-ready=true] #start:enabled").waitFor({ timeout: 90000 });
  assert.equal(documents, 3, "the old page, its check that the server answers, the new page");
  assert.equal(await page.locator("#error").isVisible(), false);
});

test("an iPhone keeps its page size when a small drop-down is tapped, and other phones keep the pinch", { timeout: 120000 }, async (t) => {
  const agents = {
    iPhone: ["Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1", true],
    Android: ["Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36", false],
  };
  for (const [name, [userAgent, limited]] of Object.entries(agents)) {
    const context = await browser.newContext({ viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true, userAgent });
    t.after(() => context.close());
    const page = await context.newPage();
    await page.goto(server.url);
    await page.locator("html[data-ready=true] #start:enabled").waitFor({ timeout: 90000 });
    const [viewport, small, text] = await page.evaluate(() => [
      document.querySelector('meta[name="viewport"]').content,
      [...document.querySelectorAll("select")].filter((s) => parseFloat(getComputedStyle(s).fontSize) < 16).length,
      getComputedStyle(document.documentElement).webkitTextSizeAdjust,
    ]);
    assert.ok(viewport.startsWith("width=device-width,initial-scale=1,viewport-fit=cover"), name);
    assert.ok(small === 0 || /maximum-scale=1\b/.test(viewport) === limited, name + ": " + viewport);
    assert.ok(limited || !/maximum-scale|user-scalable/.test(viewport), name);
    assert.equal(text, "100%", name + ": turning the phone must not enlarge the text");
  }
});
