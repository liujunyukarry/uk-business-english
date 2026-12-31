import assert from "node:assert/strict";
import test from "node:test";
import {launch,openRace,serve} from "./browser.js";
const store=page=>page.evaluate(()=>JSON.parse(localStorage.getItem("paw-kart-v1")));
const read=page=>page.evaluate(()=>{
  const {race}=window.__pk, p=race.player;
  return {karts:race.racers.map(r=>r.kart),same:race.sameKart,charges:p.nitroCharges,
    fired:p.nitroUsed,next:p.nitroNext,driver:p.character.id};
});
const raceReady=page=>page.waitForFunction(()=>window.__pk.race?.phase==="racing",null,{timeout:90000});
async function open(t) {
  const server=await serve(), browser=await launch();
  t.after(async()=>{await browser.close();server.close()});
  return openRace(browser,server.url,{width:393,height:852,start:false,init:()=>{
    if(!localStorage.getItem("paw-kart-v1"))
      localStorage.setItem("paw-kart-v1",JSON.stringify({races:32,trackLicense:5,muted:true,kart:"jet4",rules:"speed",records:{"speed-0-normal":123}}));
  }});
}
test("on a phone the second bottle can be chained, disarmed and armed again without double spending",{timeout:180000},async t=>{
  const {page,errors,finger,centre}=await open(t);
  await page.tap("#garage-menu");
  await page.tap("#open-course");
  await page.tap("#same-kart");
  await page.tap('[data-event="trial"]');
  assert.equal(await page.locator("#same-kart").isVisible(),false);
  await page.tap('[data-rules="speed"]');
  assert.equal(await page.getAttribute("#same-kart","aria-checked"),"true");
  await page.tap("#picker-done");
  await page.tap("#start");
  await raceReady(page);
  assert.deepEqual((await read(page)).karts,Array(8).fill("jet4"));
  await page.evaluate(()=>{
    const r=window.__pk.race;
    r.player.nitroCharges=2;
    r.player.nitro=0;
    r.springs=[];r.pads=[];
  });
  // Use touchStart / touchEnd without waiting for the animated button to
  // stop pulsing. Exercise the same hit point a thumb uses on the handset.
  const hit=await centre("#item-button");
  const press=async()=>{await finger.down(7,hit);await finger.up(7)};
  await page.evaluate(()=>{
    // Deliver a burst between frames, then let the unmodified race clock
    // consume both bottles. A loaded browser can take longer than an entire
    // burn to acknowledge four separate pairs of remote touch events.
    const frame=window.requestAnimationFrame, held=[];
    window.requestAnimationFrame=callback=>held.push(callback);
    window.resumeFrames=()=>{
      window.requestAnimationFrame=frame;
      for(const callback of held)requestAnimationFrame(callback);
    };
    // Record on the device in the same event as each tap. Polling the DOM
    // between finger presses can take longer than a burn on a CPU rasterizer.
    const button=document.getElementById("item-button"), p=window.__pk.race.player;
    window.presses=[];
    button.addEventListener("touchstart",()=>window.presses.push({
      fired:p.nitroUsed,charges:p.nitroCharges,next:p.nitroNext,
      burn:button.classList.contains("burning"),linked:button.classList.contains("linked"),
      text:button.textContent,t:window.__pk.race.time
    }));
  });
  for(let i=0;i<4;i++)await press();
  const taps=await page.evaluate(()=>{
    window.resumeFrames();
    return window.presses;
  });
  assert.deepEqual(taps.map(t=>[t.fired,t.charges,t.next,t.burn,t.linked]),[
    [1,1,false,true,false],[1,1,true,true,true],[1,1,false,true,false],[1,1,true,true,true]
  ],JSON.stringify(taps));
  assert.match(taps[1].text,/取消连喷/);
  assert.match(taps[2].text,/点按连喷/);
  await page.waitForFunction(()=>window.__pk.race.player.nitroUsed===2);
  const after=await read(page);
  assert.equal(after.next,false);
  assert.equal(after.charges,0);
  assert.deepEqual(errors,[]);
});

test("one-make cup checkpoints survive reload and never overwrite the mixed cup or its records",{timeout:210000},async t=>{
  const {page,errors}=await open(t);
  await page.tap("#garage-menu");
  await page.tap("#open-course");
  await page.selectOption("#format","cup");
  await page.tap("#same-kart");
  await page.tap("#picker-done");
  await page.tap("#start");
  await raceReady(page);
  const first=await read(page);
  assert(first.same && first.karts.every(k=>k==="jet4"));
  await page.evaluate(()=>{
    const r=window.__pk.race, finish=r.track.length*r.laps;
    for (const [i,p] of r.racers.entries())p.distance=p.previous=finish-7-14*i;
    r.player.speed=33;
  });
  await page.waitForFunction(()=>window.__pk.mode==="result",null,{timeout:90000});
  await page.tap("#view-compare");
  assert.equal(await page.locator("#recap-rival option").count(),7);
  assert.equal(await page.locator("#recap-board").isVisible(),false);
  assert.match(await page.innerText("#recap-data"),/漂移 \/ 氮气/);
  for(const id of [1,7]){
    await page.selectOption("#recap-rival",String(id));
    const expected=await page.evaluate(id=>{
      const r=window.__pk.race.racers[id];
      return [r.name,(r.peakSpeed*3.6).toFixed(1),r.drifts+" / "+r.nitroUsed];
    },id);
    const summary=await page.locator("#recap-data tr > :last-child").allTextContents();
    assert.deepEqual([summary[0],summary[6],summary[7]],expected);
    assert.equal(summary[1],"喷射火箭·黄蜂");
  }
  await page.tap("#view-board");
  assert.equal(await page.locator("#recap-board").isVisible(),true);
  const data=await store(page);
  assert.equal(data.records["speed-0-normal"],123);
  assert(Object.keys(data.records).some(k=>k.startsWith("equal-speed-")));
  assert(Object.keys(data.checkpoints).some(k=>k.startsWith("equal-")));
  await page.reload();
  await page.waitForSelector("html[data-ready=true]");
  assert.match(await page.textContent("#start-copy"),/继续.*第 2\/3 站/);
  await page.tap("#garage-menu");
  await page.tap("#open-course");
  await page.tap("#same-kart");
  assert.doesNotMatch(await page.textContent("#start-copy"),/继续/);
  await page.tap("#same-kart");
  await page.tap("#picker-done");
  await page.tap("#open-garage");
  await page.tap('[data-character="bear"]');
  await page.tap('[data-tab="karts"]');
  await page.tap('[data-kart="classic"]');
  await page.tap("#picker-done");
  await page.tap("#start");
  await raceReady(page);
  const next=await read(page);
  assert.equal(next.driver,first.driver);
  assert.deepEqual(next.karts,first.karts);
  assert.deepEqual(errors,[]);
});

test("the finish clears driving controls, banks one result on interruption, and resets on retry", {timeout:180000}, async t => {
  const {page,errors}=await open(t);
  // Keep opponents far away and the finish shot open on slow machines.
  // Release the clock before any real action that settles their order.
  const cross=async()=>{
    await raceReady(page);
    await page.keyboard.down("ArrowRight");
    await page.evaluate(()=>{
      const r=window.__pk.race,p=r.player;
      p.distance=p.previous=r.track.length*r.laps-1;
      p.speed=35;
      p.boost=p.nitroBurn=1.4;
      p.boostKind="nitro";
      p.cutUntil=r.time+1;
      const step=r.step;
      r.step=function(...args){this.finishWait=0;step.apply(this,args)};
    });
    await page.waitForSelector("#finish-now");
    await page.keyboard.up("ArrowRight");
    const hidden=await page.evaluate(()=>{
      const ids=["#touch-controls","#speed","#pause","#item-button","#drift-button",
        "#special-button","#radar","#mapbox","#status-effect","#toast"];
      return ids.filter(s=>document.querySelector(s).getClientRects().length);
    });
    assert.deepEqual(hidden,[]);
    const top=await page.locator("#banner.finish").boundingBox();
    const bottom=await page.locator("#finish-now").boundingBox();
    assert(top && bottom && top.y>=0 && top.y+top.height<bottom.y && bottom.height>=44);
    assert.equal(await page.locator("#hud").getAttribute("data-touch")||"","");
    await page.evaluate(()=>{delete window.__pk.race.step});
  };
  await page.tap("#start");
  await cross();
  await page.tap("#finish-now");
  await page.waitForSelector("#next-race");
  assert.equal((await store(page)).races,33);
  await page.tap("#next-race");
  await page.waitForSelector("#drift-button");
  assert.equal(await page.isVisible("#finish-now"),false);
  await cross();
  await page.evaluate(()=>{
    dispatchEvent(new Event("blur"));
    dispatchEvent(new Event("pagehide"));
    document.querySelector("#finish-now").click();
  });
  await page.waitForSelector("#next-race");
  assert.equal((await store(page)).races,34);
  assert.equal(await page.isVisible("#resume"),false);
  assert.deepEqual(errors,[]);
});
