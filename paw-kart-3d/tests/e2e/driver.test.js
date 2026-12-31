import test from "node:test";
import assert from "node:assert/strict";
import { launch, serve, openRace } from "./browser.js";

test("seated drivers grip the moving rim, keep continuous sleeves and wave outside their visors",
  { timeout: 200000 }, async t => {
    const server = await serve(), browser = await launch();
    t.after(async () => { await browser.close(); server.close(); });
    const page = await browser.newPage();
    await page.route(server.url, route => route.fulfill({ contentType: "text/html", body: "<!doctype html>" }));
    await page.goto(server.url);
    const stats = await page.evaluate(async () => {
      const T = await import("./vendor/three.module.js");
      const { createKart, animateKart, setCompatibilityMode, modelsReady } = await import("./art.js");
      await modelsReady;
      const { CHARACTERS, Race } = await import("./race.js");
      const r = new Race().player, results = [], grip = new T.Vector3(), world = new T.Vector3();
      const want = new T.Vector3(), axis = new T.Vector3(), centre = new T.Vector3();
      for (const low of [false, true]) {
        setCompatibilityMode(low);
        for (const [i, { id }] of CHARACTERS.entries()) {
          // Include both the nested and the reparented helmet mount.
          const kart = createKart(id, low ? 4 : 1, low ? "jet4" : "classic");
          const d = kart.userData, { arms } = d.limbs;
          const cap = d.driver.getObjectByName("Pilot shell");
          const toCap = new T.Matrix4(), point = new T.Vector3(), mount = new T.Matrix4();
          const upright = new T.Matrix4().makeRotationX(.173);
          const lip = [[.814,.071,.481],[.823,.037,.531],[.737,.036,.48],[.706,.021,.465]];
          const buffers = arms.map(arm => arm.sleeve.geometry.attributes.position.array);
          const row = { id, low, checks: 0, drift: 0, angle: 0, reach: 0, visor: 10, tip: 10, gap: 10 };
          for (let frame = 0; frame < 150; frame++) {
            r.steer = frame < 29 ? -1 : frame < 58 ? 1 : frame < 91 ? Math.cos(frame*.32) : 0;
            r.lateral = r.steer*8;
            r.speed = 38;
            r.drifting = frame >= 58 && frame < 91;
            r.driftDirection = i%2 ? 1 : -1;
            r.braking = frame > 70 && frame < 85;
            r.boost = frame >= 40 && frame < 80 ? 1 : 0;
            r.boostKind = "nitro";
            r.finish = frame >= 93 ? 1 : null;
            animateKart(kart, frame/60, r, 1/60, false);
            kart.updateMatrixWorld(true);
            if (frame === 80 && d.boots[0].rotation.x < .1) throw Error("brake boot " + id);
            if (cap) {
              centre.set(0,1.804,-.027).applyMatrix4(cap.matrixWorld);
              mount.copy(cap.matrixWorld).invert();
              mount.premultiply(new T.Matrix4().makeTranslation(0,-1.804,.027)).premultiply(upright);
            }
            row.gap = Math.min(row.gap, arms[0].hand.position.distanceTo(arms[1].hand.position));
            for (const [j, arm] of arms.entries()) {
              const a = Math.PI/2 - arm.side*1.05;
              grip.set(.2*Math.cos(a),.2*Math.sin(a),0).applyMatrix4(d.wheel.spin.matrixWorld);
              world.setFromMatrixPosition(arm.hand.matrixWorld);
              if (frame < 93) {
                row.drift = Math.max(row.drift, world.distanceTo(grip));
                axis.set(0,1,0).transformDirection(arm.hand.matrixWorld);
                want.set(-Math.sin(a),Math.cos(a),0).transformDirection(d.wheel.spin.matrixWorld);
                row.angle = Math.max(row.angle, 1-Math.abs(axis.dot(want)));
              }
              if (frame === 149) row.reach = Math.max(row.reach, world.distanceTo(grip));
              if (cap) {
                row.visor = Math.min(row.visor,world.distanceTo(centre));
                // Check individual knuckles against the shell and every
                // rim of its opening, in the tilted helmet's local frame.
                arm.hand.traverse(o => {
                  if (!o.isMesh) return;
                  toCap.multiplyMatrices(mount, o.matrixWorld);
                  const p = o.geometry.attributes.position;
                  for (let j=0; j<p.count; j++) {
                    point.fromBufferAttribute(p,j).applyMatrix4(toCap);
                    if (point.z < .966*Math.cos(1.023)) row.tip = Math.min(row.tip,point.length()-.966);
                    const radius = Math.hypot(point.x,point.y);
                    for (const [r,tube,z] of lip) row.tip = Math.min(row.tip,Math.hypot(radius-r,point.z-z)-tube);
                  }
                });
              }
              const { position, normal } = arm.sleeve.geometry.attributes;
              if (position.array !== buffers[j]) throw Error("sleeve reallocation");
              for (let n=0; n<position.count; n+=11) {
                if (!Number.isFinite(axis.fromBufferAttribute(position,n).length()) ||
                    !(Math.abs(axis.fromBufferAttribute(normal,n).length()-1) < .001))
                  throw Error("bad sleeve " + id + " " + frame);
              }
              row.checks++;
            }
          }
          results.push(row);
        }
      }
      return results;
    });
    const values = key => stats.map(row => row[key]);
    t.diagnostic(JSON.stringify({
      samples: values("checks").reduce((a,b) => a+b,0),
      maxGripError: Math.max(...values("drift")),
      maxTangentError: Math.max(...values("angle")),
      minClearance: Math.min(...values("tip")),
    }));
    assert.equal(stats.length, 16);
    for (const row of stats) {
      assert.equal(row.checks, 300);
      assert.ok(row.drift < 1e-6 && row.angle < 1e-6, JSON.stringify(row));
      assert.ok(row.reach > .4, JSON.stringify(row));
      assert.ok(row.gap > .3, JSON.stringify(row));
      assert.ok(row.visor > .98 && row.tip > .04, JSON.stringify(row));
    }
  });

test("driver portraits: drag, pinch, cancel, rotate and pick without changing the race or firing the jets",
  { timeout: 300000 }, async t => {
    const server = await serve(), browser = await launch();
    t.after(async () => { await browser.close(); server.close(); });
    const { page, finger, centre, errors } = await openRace(browser, server.url, {
      width: 390, height: 844, start: false,
      init: () => localStorage.setItem("paw-kart-v1",
        JSON.stringify({ reduced: true, races: 7, character: "gold", kart: "classic", volume: .36 })),
    });
    page.setDefaultTimeout(65000);
    const read = () => page.evaluate(() => {
      const { kartCache, save, mode, camera, race } = window.__pk;
      const k = [...kartCache.values()].find(o => o.parent);
      const v = k.userData.vis;
      return { mode, started: !!race, kind: k.userData.kind, picked: save.character, kart: save.kart,
        preview: v.preview || 0, yaw: k.rotation.y, wheel: v.wheel, cheer: v.cheer,
        zoom: document.querySelector("#portrait-zoom").valueAsNumber, fov: camera.fov,
        antenna: k.userData.flag.parent.visible,
        count: kartCache.size, storage: localStorage.getItem("paw-kart-v1") };
    });
    const settle = () => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    await page.tap("#garage-menu");
    await page.tap("#open-garage");
    await page.tap('[data-tab="karts"]');
    assert.equal(await page.isVisible("#inspect-driver"), false);
    await page.tap('[data-tab="characters"]');
    const before = await read();
    await page.tap("#inspect-driver");
    await page.waitForSelector("#driver-view[open]");
    await settle();
    const original = await read(), { x, y } = await centre("#portrait-stage");
    assert.equal(original.kind, "gold");
    assert.equal(original.zoom, 100);
    assert.equal(original.antenna, false);
    await finger.down(1, { x: x-60, y });
    await finger.move(1, { x: x-26, y: y+35 });
    await settle();
    const dragged = await read();
    assert(dragged.yaw > original.yaw + .25);
    await finger.down(2, { x: x+45, y: y+35 });
    await finger.move(2, { x: x+105, y: y+35 });
    await finger.up(2);
    await settle();
    const pinched = await read();
    assert(pinched.zoom > 155 && pinched.zoom < 210);
    assert(pinched.fov < original.fov);
    assert(Math.abs(pinched.yaw - dragged.yaw) < .01);
    await finger.move(1, { x: x+4, y: y+35 });
    await finger.cancel();
    await settle();
    const resumed = await read();
    assert.equal(resumed.zoom, pinched.zoom);
    assert(resumed.yaw > pinched.yaw + .20 && resumed.yaw < pinched.yaw + .52);
    await page.tap("#portrait-reset");
    await page.tap('[data-pose="steer"]');
    await settle();
    const turning = await read();
    assert.equal(turning.yaw, original.yaw);
    assert.equal(turning.zoom, original.zoom);
    assert(Math.abs(turning.wheel) > .7);
    await page.tap("#portrait-grip");
    await settle();
    const detail = await read();
    assert.equal(detail.zoom, 260);
    assert(detail.fov < turning.fov);
    assert.equal(await page.getAttribute("#portrait-grip","aria-pressed"), "true");
    await page.tap('[data-pose="wave"]');
    await settle();
    assert.equal((await read()).cheer, 1);
    assert.equal((await read()).zoom, 100);
    assert.equal(await page.getAttribute("#portrait-grip","aria-pressed"), "false");
    await page.tap("#portrait-prev");
    await page.setViewportSize({ width: 568, height: 320 });
    await settle();
    const other = await read();
    assert.notEqual(other.kind, "gold");
    assert.equal(other.picked, "gold");
    assert.equal(other.storage, before.storage);
    assert.equal(other.mode, "home");
    assert.equal(other.started, false);
    assert.equal(other.preview, 0);
    assert.equal(other.cheer, 1);
    assert(other.count <= 12);
    await page.keyboard.press("Escape");
    await page.waitForSelector("#driver-view", { state: "hidden" });
    await settle();
    const back = await read();
    assert.equal(back.kind, "gold");
    assert.equal(back.storage, before.storage);
    assert.equal(back.fov, 40);
    assert.equal(back.antenna, true);
    assert(await page.isVisible("#inspect-driver"));
    await page.tap("#inspect-driver");
    await page.tap("#portrait-next");
    await page.tap("#portrait-pick");
    assert(await page.isDisabled("#portrait-pick"));
    await page.tap("#portrait-next");
    await page.tap("#portrait-return");
    await settle();
    const chosen = await read();
    assert.equal(chosen.kind, "white");
    assert.equal(chosen.antenna, true);
    assert(await page.evaluate(() => [...window.__pk.kartCache.values()].every(k => k.userData.flag.parent.visible)));
    assert.equal(chosen.picked, "white");
    assert.equal(chosen.preview, 0);
    assert.deepEqual(JSON.parse(chosen.storage), { ...JSON.parse(before.storage), character: "white" });
    await page.tap("#picker-done");
    await page.tap("#start");
    await page.waitForFunction(() => window.__pk.mode === "race", null, { timeout: 90000 });
    assert.equal(await page.evaluate(() => window.__pk.cars[0].userData.kind), "white");
    assert.deepEqual(errors, []);
  });

test("portrait invitation uses my driver, respects small safe areas and drops back into the right garage tab",
  { timeout: 260000 }, async t => {
    const server = await serve(), browser = await launch();
    t.after(async () => { await browser.close(); server.close(); });
    const target = new URL(server.url);
    target.searchParams.set("view","driver");
    target.searchParams.set("character","white");
    const { page, errors } = await openRace(browser, target.href, {
      width:320, height:480, start:false,
      init: () => localStorage.setItem("paw-kart-v1",
        JSON.stringify({ character:"nova", openGarage:true, kart:"steam4" })),
    });
    await page.waitForSelector("#driver-view[open]");
    assert.equal(await page.innerText("#portrait-name"), "星星队长");
    assert.equal(await page.evaluate(() => window.__pk.save.kart), "steam4");
    await page.tap("#portrait-grip");
    await page.waitForFunction(() => {
      const k = window.__pk.kartCache.get("hero-nova@steam4");
      return Math.abs(k?.userData.vis.wheel || 0) > .28;
    });
    for (const [width,height,left,top,bottom] of [[320,480,8,24,14],[390,844,12,52,34],
      [568,320,32,5,17],[844,390,47,5,21],[1024,768,12,10,10]]) {
      await page.setViewportSize({width,height});
      const issues = await page.evaluate(({left,top,bottom}) => {
        const panel = document.getElementById("driver-view"), issues = [];
        for(const [name,value] of Object.entries({"side-l":left,"side-r":left,"inset-t":top,"inset-b":bottom}))
          panel.style.setProperty("--"+name,value+"px");
        const stage = document.getElementById("portrait-stage").getBoundingClientRect();
        if (stage.height < 156) issues.push("small stage");
        for (const o of panel.querySelectorAll("button,input")) {
          const r = o.getBoundingClientRect();
          if (r.width < 43.9 || r.height < 43.9 || r.left < left-.5 || r.top < top-.5 ||
              r.right > innerWidth-left+.5 || r.bottom > innerHeight-bottom+.5 ||
              (r.top < stage.bottom-.5 && r.bottom > stage.top+.5) ||
              !o.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))
            issues.push([o.id || o.dataset.pose, r.toJSON()]);
        }
        return issues;
      },{left,top,bottom});
      assert.deepEqual(issues, [],width+"×"+height+" "+JSON.stringify(issues));
    }
    await page.focus("#portrait-stage");
    await page.keyboard.press("Home");
    assert.equal(await page.inputValue("#portrait-zoom"),"100");
    await page.tap("#portrait-return");
    // The card fades in with its own transition: it shows from the next frame on.
    await page.waitForSelector('[data-character="nova"].active', { state: "visible", timeout: 1000 });
    assert.equal(await page.evaluate(() => window.__pk.save.character),"nova");
    assert.equal(await page.evaluate(() => window.__pk.mode),"home");
    assert.deepEqual(errors,[]);
  });
