import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { launch, openRace, serve } from "./browser.js";
import { readFileSync } from "node:fs";

let server, browser;
before(async () => {
  server = await serve();
  browser = await launch();
});
after(async () => {
  await browser?.close();
  server?.close();
});

async function open(t, opts = {}) {
  const r = await openRace(browser,server.url,{width:320,height:568,start:false,...opts});
  r.page.setDefaultTimeout(80000);
  t.after(async () => {
    await r.ctx.close();
    assert.deepEqual(r.errors,[]);
  });
  return r;
}
const launchRace = async page => {
  await page.tap("#picker-done");
  await page.tap("#start");
  await page.waitForFunction(() => window.__pk.race?.phase === "racing");
};
const returnToMenu = async page => {
  await page.tap("#pause");
  await page.tap("#home");
  await page.tap("#open-course");
};
const capture = (page,name) => process.env.PAW_CAPTURE ?
  page.screenshot({path:process.env.PAW_CAPTURE + "-" + name + ".jpg",quality:94,animations:"disabled"}) : null;

test("trial and rush retain their format after a theme change, with gold guidance, a real two-lap field and ordinary cups intact", async t => {
  const {page} = await open(t);
  await page.tap("#open-course");
  await page.tap('[data-event="trial"]');
  await page.tap('[data-theme-tab="8"]');
  assert.equal(await page.locator("#format").isVisible(),false);
  assert.equal(await page.locator("#difficulty").isVisible(),false);
  const layouts = [[320,568],[568,320],[844,390],[390,844]];
  for (const [width,height] of layouts) {
    await page.setViewportSize({width,height});
    await page.waitForTimeout(260);
    const metrics=await page.evaluate(() => {
      const picker=document.querySelector("#lobby-picker");
      const row=document.querySelector("#tracks button:not(.hidden)").getBoundingClientRect();
      return [picker.scrollWidth - picker.clientWidth, row.top, Math.min(...Array.from(document.querySelectorAll(".race-choices .segmented button,#themes button"),e=>e.getBoundingClientRect().height))];
    });
    assert(metrics[0] <= 1 && metrics[1] < height-60 && metrics[2] >= 44, width + " " + JSON.stringify(metrics));
    await capture(page,"picker-"+width);
  }
  await launchRace(page);
  await page.waitForFunction(()=>window.__pk.raceGroup.getObjectByName("coach-line")?.count>0 && window.__pk.race.time>3);
  assert.equal(await page.evaluate(()=>window.__pk.race.racers.length),1);
  assert.match(await page.innerText("#pace-name"), /示范/);
  await capture(page,"gold");
  await returnToMenu(page);
  await page.tap('[data-event="rush"]');
  await page.tap('[data-theme-tab="0"]');
  await page.selectOption("#difficulty","master");
  await launchRace(page);
  const state=await page.evaluate(()=>[window.__pk.race.laps,window.__pk.race.racers.length, window.__pk.race.difficulty,window.__pk.race.rush,document.querySelector("#lap-total").textContent]);
  assert.deepEqual(state,[2,8,"master",true,"/ 2"]);
  await page.tap("#item-button");
  assert.equal(await page.evaluate(()=>window.__pk.race.player.nitroUsed),1);
  await returnToMenu(page);
  await page.tap('[data-rules="item"]');
  await page.selectOption("#format","cup");
  assert(await page.locator("#cup-select").isVisible());
  assert.equal(await page.evaluate(()=>window.__pk.save.rules),"item");
});
test("a saved course ghost works offline, pauses, turns off, and never mixes its record with speed races", async t => {
  const raw=readFileSync(new URL("../../dist/assets/lines/meadow.json",import.meta.url),"utf8");
  const saved={format:"trial",records:{"trial-0":JSON.parse(raw).time,"speed-0-normal":72.5},trackLicense:2};
  const init='localStorage.setItem("paw-kart-v1",'+JSON.stringify(JSON.stringify(saved))+'); localStorage.setItem("paw-trace-1-meadow",'+JSON.stringify(raw)+');';
  const {page} = await open(t,{init,width:390,height:844});
  await page.route("**/assets/lines/**",route=>route.abort());
  await page.tap("#open-course");
  await launchRace(page);
  await page.waitForFunction(()=>window.__pk.raceGroup.getObjectByName("time-trial-ghost")?.visible);
  await capture(page,"ghost");
  assert.match(await page.innerText("#pace-name"), /最佳/);
  await page.tap("#pause");
  const frame = () => page.evaluate(()=>[window.__pk.race.time, ...window.__pk.raceGroup.getObjectByName("time-trial-ghost").position.toArray()]);
  const frozen=await frame();
  await page.waitForTimeout(400);
  assert.deepEqual(await frame(),frozen);
  await page.tap("#home");
  await page.tap("#open-course");
  await page.selectOption("#ghost-toggle","off");
  await launchRace(page);
  assert.equal(await page.evaluate(()=>!!window.__pk.raceGroup.getObjectByName("time-trial-ghost")),false);
  assert.deepEqual(await page.evaluate(()=>window.__pk.save.records),saved.records);
  await returnToMenu(page);
  await page.selectOption("#ghost-toggle","coach");
  await launchRace(page);
  assert.equal(await page.evaluate(()=>window.__pk.race.racers.length),1);
  assert.equal(await page.evaluate(()=>window.__pk.diag.errors),0);
});
test("warning points at the actual defensive slot without swapping or using it on the driver's behalf", async t => {
  const {page} = await open(t,{start:true,width:390,height:844});
  await page.waitForFunction(()=>window.__pk.race.phase==="racing");
  await page.evaluate(()=>{
    const {race}=window.__pk, p=race.player;
    for(const r of race.racers.slice(1)) r.rescue=80;
    for (const box of race.boxes) box.cooldown=80;
    Object.assign(p,{item:"banana",item2:"shield",roulette:0,roulette2:0});
    // Hold a meteor in the warning window while waiting for a slow test browser's taps.
    race.meteors=[{id:80,target:0,owner:2,get t(){return .88},set t(v){}}];
  });
  await page.waitForSelector("#swap-button.defend");
  assert.match(await page.innerText("#status-effect"), /陨石.*先换位/);
  await capture(page,"defend");
  await page.tap("#swap-button");
  await page.waitForSelector("#item-button.defend");
  assert.equal(await page.evaluate(()=>window.__pk.race.player.itemsUsed),0);
  await page.tap("#item-button");
  await page.waitForFunction(()=>window.__pk.race.player.shield>0);
  assert.equal(await page.evaluate(()=>window.__pk.race.player.item),"banana");
  assert.equal(await page.locator("button.defend").count(),0);
});
