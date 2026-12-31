import assert from "node:assert/strict";
import test from "node:test";
import { launch, openRace, serve } from "./browser.js";
import { KARTS, SERIES } from "../../dist/race.js";

async function open(t, init) {
  const server=await serve(), browser=await launch();
  t.after(async()=>{await browser.close();server.close()});
  const {page,errors}=await openRace(browser,server.url,{width:393,height:852,start:false,init});
  await page.tap("#garage-menu");
  await page.tap("#open-garage");
  await page.tap('[data-tab="karts"]');
  return {page,errors};
}
test("one complete row per family, including tiny phones; locked 3D previews cannot equip or enter a race", {timeout:180000},async t=>{
  const {page,errors}=await open(t);
  for(const [width,height] of [[320,568],[568,320],[844,390],[393,852]]) {
    await page.setViewportSize({width,height});
    await page.waitForTimeout(120);
    const layout=await page.evaluate(()=>{
      const deck=document.getElementById("karts");
      const rect=deck.getBoundingClientRect(), spec=document.getElementById("kart-sheet");
      const cards=[...deck.querySelectorAll("[data-kart]")].map(b=>{
        const r=b.getBoundingClientRect();
        return {id:b.dataset.kart,x:r.left,y:r.top,w:r.width,h:r.height,overflow:b.scrollHeight-b.clientHeight};
      });
      return {cards,left:rect.left,right:rect.right,height:rect.height,overflow:spec.scrollWidth-spec.clientWidth};
    });
    assert(layout.height>124 && layout.overflow<2);
    assert.equal(layout.cards.length,32);
    for (const [i,s] of SERIES.entries()) {
      const row=layout.cards.slice(4*i,4*i+4);
      for(const [j,c] of row.entries()) {
        assert.equal(KARTS[c.id].series,s.id);
        assert.equal(KARTS[c.id].edition,j+1);
        assert(c.h>=110 && c.w>=44 && c.overflow<2, JSON.stringify(c));
        assert.equal(row[0].y,c.y);
        assert(c.x>=layout.left-1 && c.x+c.w<=layout.right+1);
        if (j) assert(c.x>row[j-1].x);
      }
    }
  }
  await page.selectOption("#series-select","phantom");
  await page.tap('[data-kart="phantom4"]');
  assert.match(await page.innerText("#spec-name"),/银梭.*旗舰型/);
  const speed = page.locator("#edition-table tbody tr:first-child td");
  assert.deepEqual(await speed.allTextContents(),["100.4%","101%","101.7%","102.5%"]);
  assert.equal(await page.locator("#edition-table td.reading").count(),5);
  assert.match(await page.innerText("#spec-status"),/19 场/);
  assert.equal(await page.locator("#spec-stats em").count(),5);
  await page.tap("#inspect-kart");
  await page.waitForSelector("#review-ticket");
  assert.equal(await page.isVisible("#start"),false);
  const editions = page.locator("#review-editions button");
  assert.deepEqual(await editions.evaluateAll(buttons=>buttons.map(b=>b.dataset.reviewKart)),
    ["phantom","phantom2","phantom3","phantom4"]);
  for(const [index, width,height] of [[0,320,568],[1,568,320],[2,844,390],[3,393,852]]) {
    await page.setViewportSize({width,height});
    await editions.nth(index).tap();
    const id = index ? "phantom"+(index+1) : "phantom";
    assert.equal(await page.textContent("#review-name"),KARTS[id].name);
    assert.equal(await page.locator('#review-editions [aria-pressed="true"]').getAttribute("data-review-kart"),id);
    const layout = await page.evaluate(()=>{
      const ticket=document.getElementById("review-ticket"), r=ticket.getBoundingClientRect();
      return [r.left>=0 && r.right<=innerWidth && r.bottom<=innerHeight,
        [...ticket.querySelectorAll("button")].every(b=>b.offsetHeight>=44 && b.offsetWidth>=44 && b.scrollWidth<=b.clientWidth+1),
        window.__pk.save.kart,[...window.__pk.kartCache.values()].at(-1).userData.bodyId];
    });
    assert.deepEqual(layout,[true,true,"classic",id],width+"px");
  }
  assert.equal(await page.evaluate(()=>{document.querySelector("#start").click();return window.__pk.mode}),"home");
  assert.equal(await page.evaluate(()=>window.__pk.save.kart),"classic");
  await page.tap("#review-return");
  await page.tap('#picker-done');
  await page.tap("#open-course");
  assert.equal(await page.textContent("#picker-title"),"赛道与规则");
  await page.tap('[data-event="rush"]');
  assert.equal(await page.textContent("#picker-title"),"赛道与规则");
  await page.tap("#picker-done");
  await page.tap('#start');
  await page.waitForFunction(()=>window.__pk.mode==="race");
  assert.equal(await page.evaluate(()=>window.__pk.race.player.kart),"classic");
  assert.deepEqual(errors,[]);
});

test("a new save unlocks only earned editions, persists them after reload and drives with the chosen stats",{timeout:180000},async t=>{
  const {page,errors}=await open(t);
  const owned=()=>page.locator('[data-kart]:not(.locked)').evaluateAll(nodes=>nodes.map(n=>n.dataset.kart));
  assert.deepEqual(await owned(),["classic"]);
  await page.tap('#picker-done'); await page.tap('#start');
  await page.waitForFunction(()=>window.__pk.race?.phase==="racing");
  await page.evaluate(()=>{
    const r=window.__pk.race;
    r.player.distance=r.player.previous=r.track.length*r.laps-14;
    r.player.speed=32;
  });
  await page.waitForSelector("#back-home");
  assert.match(await page.innerText("#dialog-content"),/运动型[\s\S]*珊瑚/);
  await page.tap('[data-reward="classic2"]');
  assert.match(await page.innerText("#spec-name"),/珊瑚/);
  assert.equal(await page.inputValue("#series-select"),"classic");
  assert.equal(await page.evaluate(()=>window.__pk.save.kart),"classic");
  await page.reload();
  await page.waitForFunction(()=>window.__pk?.mode==="home");
  await page.tap("#garage-menu");
  await page.tap("#open-garage"); await page.tap('[data-tab="karts"]');
  assert.deepEqual(await owned(),["classic","classic2","puff"]);
  await page.tap('[data-kart="classic2"]');
  await page.tap('#picker-done'); await page.tap('#start');
  await page.waitForFunction(()=>window.__pk.mode==="race");
  const data=await page.evaluate(()=>[window.__pk.race.player.kart,window.__pk.race.player.boostScale,window.__pk.cars[0].userData.bodyId]);
  assert.deepEqual(data,["classic2",KARTS.classic2.boost,"classic2"]);
  assert.deepEqual(errors,[]);
});

test("the first two unlocks and all eight finishers fit above the action bar on a short phone", {timeout:180000}, async t => {
  const server = await serve(), browser = await launch();
  t.after(async () => {await browser.close(); server.close()});
  const {page, errors} = await openRace(browser, server.url, {
    width:375, height:667, init:() => localStorage.setItem("paw-kart-v1", JSON.stringify({
      format:"rush", difficulty:"master", track:33, sameKart:true, muted:true, openGarage:false, legacySeries:0,
    })),
  });
  await page.waitForFunction(() => window.__pk.race?.phase === "racing");
  await page.evaluate(() => {
    const {race} = window.__pk, end = race.track.length * race.laps;
    race.racers.forEach((r, i) => {
      r.distance = r.previous = end - (i ? 1.5*i : 27);
      r.speed = 31;
    });
    Object.assign(race.player, {cuts:4, springs:3, springBoosts:3});
  });
  await page.waitForSelector("#recap-board tr:last-child.me");
  assert.equal(await page.locator(".garage-rewards button").count(), 2);
  assert.equal(await page.locator("#recap-board tr").count(), 8);
  assert.match(await page.innerText(".career-reward:not(.garage-rewards)"), /2 星/);
  assert.match(await page.innerText(".spring-score"), /穿环短喷/);
  await page.waitForFunction(() => getComputedStyle(document.querySelector("#recap-board .me")).opacity === "1");
  for (const [width, height] of [[375,667],[320,480],[320,568],[360,640],[393,852],[568,320],[852,393]]) {
    await page.setViewportSize({width, height});
    const layout = await page.evaluate(() => {
      const d = document.querySelector("#dialog"), box = sel => d.querySelector(sel).getBoundingClientRect();
      const last = box("#recap-board .me"), dock = box(".sticky-actions"), medal = box(".medal");
      const buttons = [...d.querySelectorAll("button")].filter(b => b.offsetWidth);
      return {
        fit: last.bottom <= d.getBoundingClientRect().bottom + 1 && d.scrollWidth <= d.clientWidth+1,
        clear: last.left >= dock.right || last.bottom <= dock.top + 1,
        prizes: medal.bottom <= box(".garage-rewards button").top + 1,
        touch: buttons.every(b => b.offsetHeight >= 44 && b.offsetWidth >= 44),
      };
    });
    assert.deepEqual(layout, {fit:true,clear:true,prizes:true,touch:true}, width+"x"+height);
  }
  await page.setViewportSize({width:320, height:480});
  await page.tap("#view-compare");
  assert(await page.evaluate(() => document.querySelector("#recap-data").getBoundingClientRect().bottom
    <= document.querySelector(".sticky-actions").getBoundingClientRect().top+1));
  await page.tap("#view-board");
  await page.tap('[data-reward="classic2"]');
  assert.match(await page.innerText("#spec-name"), /珊瑚/);
  assert.deepEqual(errors, []);
});

test("a refused save is visible inside the result, and the garage can recover the earned car", {timeout:180000}, async t => {
  const server = await serve(), browser = await launch();
  t.after(async () => {await browser.close(); server.close()});
  const {page, errors} = await openRace(browser, server.url, {
    width:375, height:667, init:() => {
      if (localStorage.getItem("paw-kart-v1")) return;
      const write = Storage.prototype.setItem;
      window.allowSaves = () => { Storage.prototype.setItem = write; };
      Storage.prototype.setItem = function(k, v) {
        if (k === "paw-kart-v1") throw new DOMException("Blocked", "SecurityError");
        return write.call(this, k, v);
      };
    },
  });
  await page.waitForFunction(() => window.__pk.race?.phase === "racing");
  await page.evaluate(() => {
    const {race} = window.__pk, end = race.track.length * race.laps;
    race.racers.forEach((r,i) => { r.previous = r.distance = end - 12 - 3*i; r.speed = 30; });
  });
  await page.waitForSelector("#dialog[open] .save-warning");
  assert.match(await page.innerText("#dialog"), /进度未保存/);
  assert.doesNotMatch(await page.innerText("#dialog"), /已记录|已保存/);
  assert.equal(await page.evaluate(() => localStorage.getItem("paw-kart-v1")), null);
  await page.evaluate(() => window.allowSaves());
  await page.tap('[data-reward="classic2"]');
  await page.tap('[data-kart="classic2"]');
  await page.tap("#picker-done");
  await page.reload();
  await page.waitForSelector("html[data-ready=true] #start");
  assert.match(await page.innerText("#driver-tag"), /珊瑚/);
  assert.equal(await page.evaluate(() => window.__pk.save.races), 1);
  assert.deepEqual(errors, []);
});
