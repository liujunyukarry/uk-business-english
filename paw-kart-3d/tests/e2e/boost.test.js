import assert from "node:assert/strict";
import test from "node:test";
import { launch, openRace, serve } from "./browser.js";
import { KARTS } from "../../dist/race.js";

test("all 32 karts deploy and retract, emit from their moving nozzles and keep reduced motion particle-free", {timeout:180000}, async t=>{
  const server=await serve(), browser=await launch({webgl:true});
  t.after(async()=>{await browser.close();server.close()});
  const page=await browser.newPage(), errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{ if(m.type()==="error") errors.push(m.text()) });
  await page.route(server.url,r=>r.fulfill({contentType:"text/html",body:"<!doctype html>"}));
  await page.goto(server.url);
  const results=await page.evaluate(async ids=>{
    const {createKart,animateKart,previewTransform,modelsReady}=await import("./art.js");
    await modelsReady;
    const T=await import("./vendor/three.module.js");
    const renderer=new T.WebGLRenderer({antialias:true});
    renderer.setSize(160,160,false);
    const camera=new T.PerspectiveCamera(42,1,.1,60),scene=new T.Scene();
    camera.position.set(3,3,-7);
    camera.lookAt(0,.95,-.6);
    scene.add(new T.HemisphereLight(0xfffaf6,0x89a0b0,2));
    const records=[], lenses=new Set();
    for (const id of ids) {
      const car=createKart("gold",1,id), data=car.userData;
      scene.add(car);
      let frame=0;
      const run=(n,reduced=false)=>{
        for(let i=0;i<n;i++) animateKart(car,++frame/60,null,1/60,true,{camera,reduced});
        car.updateMatrixWorld(true);
      };
      run(1);
      const atRest=data.rig.parts.map(part=>part.obj.matrixWorld.clone());
      previewTransform(car,2.8);
      run(64);
      const moves=data.rig.parts.filter((part,i)=>!part.obj.matrixWorld.equals(atRest[i])).length;
      const valid=data.exhaust.every(f=>{
        const dir=new T.Vector3(0,1,0).transformDirection(f.nozzle.matrixWorld);
        const p=f.nozzle.getWorldPosition(new T.Vector3());
        const travel=f.nozzle.position.distanceTo(f.origin)/f.size;
        return f.nozzle.visible && f.particles.mesh.visible && dir.z<-.8 &&
          f.iris.parent===f.nozzle.parent && f.iris.morphTargetInfluences[0]>.95 &&
          travel>.19 && travel<.201 && f.vortex.visible && f.vortex.scale.y>.5 &&
          p.z<-.87 && p.y>0 && f.outer.scale.y>.5 && f.outer.material.uniforms.primary.value.getHex()===data.palette[0];
      });
      renderer.render(scene,camera);
      const on=data.vis.morph;
      run(182);
      const off=data.vis.morph, dark=data.exhaust.every(f=>
        !f.nozzle.visible && !f.vortex.visible && f.iris.morphTargetInfluences[0]<.01 &&
        f.nozzle.position.distanceTo(f.origin)/f.size<.056);
      previewTransform(car,1.4);
      run(34,true);
      const quiet=data.vis.kick===0 && data.exhaust.every(f=>f.nozzle.visible&&!f.particles.mesh.visible&&!f.vortex.visible);
      // Deceleration from the end of a boost does not light the brakes.
      // Every car has a separate lens material, even on identical liveries.
      const lens = data.glow.find(g => g.m.userData.stopLens);
      const offColour = lens?.m.color.getHex();
      const report = {speed:28,boost:1,boostCount:6,boostKind:"nitro",finish:null,braking:true};
      animateKart(car,++frame/60,report,1/60,false,{camera,reduced:true});
      const ground = data.shadow.material.userData.contact;
      const calmGround = ground.power.value === 0;
      const brighter = lens && lens.m.color.r > lens.colour.r && !lens.m.transparent;
      const pressed = !data.boots.length || data.boots[0].rotation.x > .1;
      for(let k=0;k<9;k++) animateKart(car,++frame/60,report,1/60,false,{camera});
      const cut = data.exhaust.every(f => !f.nozzle.visible && !f.vortex.visible);
      const unlit = ground.power.value === 0;
      report.braking = false;
      for(let k=0;k<9;k++) animateKart(car,++frame/60,report,1/60,false,{camera});
      const resume = data.exhaust.every(f => f.nozzle.visible) && data.vis.kick===0;
      const brake = brighter && pressed && cut && resume && !lenses.has(lens.m) && lens.m.color.getHex()===offColour
        && offColour===lens.colour.getHex();
      lenses.add(lens?.m);
      const bounce = calmGround && unlit && data.shadow.visible && ground.power.value > .5
        && ground.tint.value.getHex() === data.palette[0] && data.shadow.geometry.index.count === 6;
      animateKart(car,++frame/60,report,1/60,false,{camera,reduced:true});
      records.push({id, moves, valid, on, off, dark, quiet, brake, bounce: bounce && ground.power.value === 0});
      scene.remove(car);
      car.traverse(o=>{if (o.geometry&&!o.geometry.userData.shared)o.geometry.dispose()});
    }
    renderer.dispose();
    return records;
  },Object.keys(KARTS));
  assert.equal(results.length,32);
  assert.deepEqual(results.filter(x=>!x.bounce),[],"road reflection must follow throttle, livery and reduced motion");
  assert.deepEqual(results.filter(x=>x.moves<3 || !x.valid || x.on<.96 || Math.abs(x.off)>.025 || !x.dark || !x.quiet || !x.brake),[]);
  assert.deepEqual(errors,[]);
});

test("phone test-fire is repeatable, can be interrupted, and never spends a racing charge", {timeout:160000}, async t=>{
  const server=await serve(), browser=await launch();
  t.after(async()=>{await browser.close();server.close()});
  const {page,errors}=await openRace(browser,server.url,{width:390,height:844,start:false,
    init:()=>localStorage.setItem("paw-kart-v1", JSON.stringify({format:"rush",reduced:false}))});
  await page.tap("#garage-menu");
  for (const [width,height] of [[320,480],[320,568],[480,320],[568,320],[844,390],[390,844]]) {
    await page.setViewportSize({width,height});
    await page.waitForTimeout(180);
    assert(await page.locator("#test-boost").evaluate(el=>{
      const r=el.getBoundingClientRect(), route=document.querySelector("#open-course").getBoundingClientRect();
      const edit=document.querySelector(".ticket-edit");
      return parseFloat(getComputedStyle(edit).fontSize)>=11 && route.height>=44 &&
        (innerWidth>innerHeight ? r.right<route.left && r.top>innerHeight*.7 : r.bottom<route.top) &&
        r.height>=44 && r.width>=44 && el.contains(document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5));
    }), "unobstructed controls at "+width+"x"+height);
  }
  const facing=()=>page.evaluate(()=>window.__pk.kartCache.values().next().value.rotation.y);
  await page.tap("#test-boost");
  await page.waitForFunction(()=>window.__pk.kartCache.values().next().value.rotation.y < -1.62);
  await page.tap("#test-boost");
  await page.waitForSelector("#test-boost:not(.firing)");
  assert(Math.abs((await facing())+.3)<.06);
  await page.tap("#test-boost");
  await page.waitForFunction(()=>window.__pk.kartCache.values().next().value.userData.vis.nitro>.5);
  await page.tap("#start");
  await page.waitForFunction(()=>window.__pk.mode==="race");
  assert.deepEqual(await page.evaluate(()=>[window.__pk.race.player.nitroCharges,window.__pk.race.player.nitroUsed,
    document.querySelector("#test-boost").classList.contains("firing")]),[1,0,false]);
  assert.deepEqual(errors,[]);
});
