// v2.8 in the real page: rules and format chosen apart (so a cup can be a
// speed cup), theme tabs and their tracks, cup trophies, the
// 大师 class, the snow and desert themes with their weather, and the kart
// series in the garage.
import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { TRACKS, GARAGE_TIERS, KARTS, SERIES } from "../../dist/race.js";
import { launch, openRace, serve } from "./browser.js";

let server, browser, gl;
before(async () => {
  server = await serve();
  browser = await launch();
  gl = await launch({ webgl: true }); // SwiftShader: slow, so only the test that needs a GPU uses it
});
after(async () => {
  await browser?.close();
  await gl?.close();
  server?.close();
});
const racing = (page) => page.waitForFunction(() => window.__pk.race?.phase === "racing", null, { timeout: 300000 });
const saved = (o) => `localStorage.setItem("paw-kart-v1", JSON.stringify(${JSON.stringify(o)}))`;
const stored = (page) => page.evaluate(() => JSON.parse(localStorage.getItem("paw-kart-v1")));
const text = (page, sel) => page.$eval(sel, (e) => e.textContent);
// Track cards on show, by id order.
const shown = (page) => page.$$eval("#tracks [data-track]:not(.hidden)", (els) => els.map((b) => Number(b.dataset.track)));
// Finish the race with the player in `rank`-th place.
const finishAs = async (page, rank) => {
  await page.evaluate((rank) => {
    const race = window.__pk.race,
      total = race.track.length * race.laps;
    race.racers.forEach((r, i) => {
      if (i) r.distance = r.previous = total - (i < rank ? 1 : 70 + i * 12);
    });
    const p = race.player;
    p.distance = p.previous = total - 22;
    p.speed = 30;
  }, rank);
  await page.waitForFunction(() => window.__pk.mode === "result", null, { timeout: 90000 });
};

test("garage: rules and theme tabs; a theme shows its tracks; the class list has 大师; an old save's mode carries over", async (t) => {
  const r = await openRace(browser, server.url, { width: 430, height: 932, start: false, init: saved({ races: 10, trackLicense: 5, openGarage: false }) });
  t.after(() => r.ctx.close());
  const { page } = r;
  assert.equal(await page.$eval('[data-rules="item"]', (b) => b.getAttribute("aria-pressed")), "true", "item rules by default");
  assert.deepEqual(await page.$$eval("#themes [role=tab]", (els) => els.map((b) => b.textContent)), ["🪐太空", "⛏️矿山", "🐠海底", "🌼花田", "🍑海湾", "✨星光", "❄️冰雪", "🌵沙漠","⚓港区","🎋竹林","🏮古城"]);
  assert.equal(await page.$eval('[data-theme-tab="0"]', (b) => b.getAttribute("aria-selected")), "true");
  assert.deepEqual(await shown(page), [0, 9, 15, 27], "花田 includes the orchard");
  await page.tap("#garage-menu");
  await page.tap("#open-course");
  // The theme tab picks its first available course.
  await page.tap('[data-theme-tab="3"]');
  assert.deepEqual(await shown(page), [4, 16, 24, 6]);
  assert.equal((await stored(page)).track, 4);
  assert.match(await text(page, "#ticket-name"), /雪绒花滑道/);
  assert.match(await text(page, '[data-track="6"]'), /冰晶峡谷.*大师杯 · 清晨/);
  await page.tap('[data-track="6"]');
  assert.equal(await page.$eval('[data-track="6"]', (b) => b.getAttribute("aria-pressed")), "true");
  // Back on the theme it is already on: the chosen track is kept.
  await page.tap('[data-theme-tab="3"]');
  assert.equal((await stored(page)).track, 6);
  await page.tap('[data-rules="speed"]');
  assert.match(await text(page, "#open-course"), /冰晶峡谷.*竞速赛/);
  // Four classes.
  assert.deepEqual(await page.$$eval("#difficulty option", (els) => els.map((o) => o.value)), ["easy", "normal", "hard", "master"]);
  await page.selectOption("#difficulty", "master");
  assert.equal((await stored(page)).difficulty, "master");
  // Every tab and card is a full-size touch target, inside the panel.
  const targets = await page.$$eval("#themes button, #tracks [data-track]:not(.hidden), [data-rules]", (els) =>
    els.map((b) => {
      const q = b.getBoundingClientRect();
      return { h: Math.round(q.height), w: Math.round(q.width) };
    }),
  );
  assert(targets.every((q) => q.h >= 32 && q.w >= 40), JSON.stringify(targets));
  // The race: speed rules, 大师, the snow track.
  await page.tap("#picker-done");
  await page.tap("#start");
  await racing(page);
  const race = await page.evaluate(() => ({ rules: window.__pk.race.rules, difficulty: window.__pk.race.difficulty, track: window.__pk.race.track.index, atmos: window.__pk.world.atmos.name, pads: window.__pk.race.pads.length }));
  assert.deepEqual(race, { rules: "speed", difficulty: "master", track: 6, atmos: "snow", pads: 3 });
  assert.equal(await text(page, "#cup-progress"), "SPEED RACE · 大师");
  assert.deepEqual(r.errors, []);

  // A v2.7 save: "mode" was one of single / speed / cup.
  for (const [mode, rules, format] of [
    ["speed", "speed", "single"],
    ["cup", "item", "cup"],
  ]) {
    const old = await openRace(browser, server.url, { width: 430, height: 932, start: false, init: saved({ mode, track: 2, difficulty: "hard" }) });
    t.after(() => old.ctx.close());
    const s = await stored(old.page);
    assert.deepEqual([s.rules, s.format, s.track, s.difficulty, "mode" in s], [rules, format, 2, "hard", false], "from mode " + mode);
    assert.equal(await old.page.$eval('[data-rules="' + rules + '"]', (b) => b.getAttribute("aria-pressed")), "true");
    assert.equal(await old.page.inputValue("#format"), format);
    if (format === "single") assert.deepEqual(await shown(old.page), [2, 8, 20, 11, 29], "星光 now includes the observatory");
    assert.deepEqual(old.errors, []);
    await old.ctx.close();
  }
});

test("touring tracks follow their star licenses; the touring cup requires five stars", async () => {
  for (const license of [1, 3, 5]) {
    const { ctx, page } = await openRace(browser, server.url, {
      width: 375, height: 812, start: false,
      init: saved({ races: 10, trackLicense: license, openGarage: false }),
    });
    try {
      await page.tap("#garage-menu");
      await page.tap("#open-course");
      for (const [theme, track, rating] of [[0, 9, 1], [1, 10, 3], [2, 11, 5]]) {
        await page.tap('[data-theme-tab="' + theme + '"]');
        await page.tap('[data-track="' + track + '"]');
        assert.equal(await page.isEnabled("#start"), license >= rating);
      }
      await page.selectOption("#format", "cup");
      await page.tap('[data-division="2"]');
      await page.tap('[data-cup="3"]');
      assert.equal(await page.isEnabled("#start"), license === 5);
      if (license === 5) assert.match(await text(page, "#record"), /风铃果园 · 灯塔回潮湾 · 天文台折返线/);
      else assert.match(await text(page, "#record"), new RegExp("当前执照 " + license + " 星"));
    } finally {
      await ctx.close();
    }
  }
});

test("expedition: four choices, separate progress per rating and correct leg on reload", {timeout: 180000}, async t => {
  const { ctx, page, errors } = await openRace(browser, server.url, { start: false, width: 360, height: 740 });
  t.after(() => ctx.close());
  await page.tap("#garage-menu");
  await page.tap("#open-course");
  await page.selectOption("#format", "cup");
  assert.equal(await page.locator("[data-division]:visible").count(), 4);
  await page.tap('[data-division="3"]');
  assert.equal(await page.locator("#cups [data-cup]:visible").count(), 5);
  await page.tap('[data-cup="13"]');
  assert.equal(await page.isDisabled("#start"), true);
  await page.tap('[data-cup="11"]');
  assert.deepEqual(await page.locator("#cup-itinerary li strong").allTextContents(), TRACKS.slice(33, 36).map(t => t.name));
  await page.tap("#picker-done");
  await page.tap("#start");
  await racing(page);
  await finishAs(page, 1);
  await page.reload();
  await page.waitForSelector("html[data-ready=true]");
  await page.tap("#garage-menu");
  await page.tap("#open-course");
  assert.equal(await text(page, "#cup-itinerary .next strong"), TRACKS[34].name);
  assert.equal(await page.evaluate(() => window.__pk.scene.getObjectByName("pit-horizon").children[1].name),
    "mine", "the garage shows the next cup leg after a reload");
  await page.tap('[data-cup="12"]');
  assert.equal(await page.locator("#cup-itinerary .next").count(), 0);
  assert.equal(await page.isEnabled("#start"), true);
  await page.tap('[data-division="1"]');
  await page.tap('[data-division="3"]');
  assert.equal(await text(page, "#cup-itinerary .next strong"), TRACKS[34].name);
  assert.deepEqual(errors, []);
});

test("a speed cup: three races of the 冒险杯 under speed rules, points add up, and first place wins the gold trophy", { timeout: 300000 }, async (t) => {
  const r = await openRace(browser, server.url, { width: 430, height: 932, start: false, init: saved({ rules: "speed", format: "cup", cup: 0, difficulty: "hard" }) });
  t.after(() => r.ctx.close());
  const { page } = r;
  assert.equal(await page.inputValue("#format"), "cup");
  assert.equal(await page.$eval("#tracks", (e) => e.classList.contains("hidden")), true, "cups instead of tracks");
  assert.deepEqual(await page.$$eval("#cups [data-cup] b", (els) => els.map((b) => b.textContent)), ["晴空杯","冒险杯","大师杯","巡回杯","启航杯","风土杯","接力杯","街巷杯","远征杯","山海杯","巅峰杯","1★","2★","3★","4★","5★"]);
  await page.tap("#garage-menu");
  await page.tap("#open-course");
  await page.tap('[data-cup="1"]');
  assert.equal((await stored(page)).cup, 1);
  assert.match(await text(page, "#ticket-class"), /1→2→2 星/);
  assert.equal(await page.locator("#cups [data-cup]:visible").count(), 4);
  assert.deepEqual(await page.locator("#cup-itinerary li strong").allTextContents(), ["金沙绿洲", "雪绒花滑道", "棉花糖码头"]);
  assert.match(await text(page, "#open-course"), /三站杯赛.*冒险杯.*竞速赛/);
  assert.match(await text(page, "#record"), /金沙绿洲 · 雪绒花滑道 · 棉花糖码头/);
  await page.tap("#picker-done");
  await page.tap("#start");
  const rounds = [
    [5, 1, "雪绒花滑道"],
    [4, 2, "棉花糖码头"],
    [3, 1, null],
  ];
  for (const [n, [track, rank, next]] of rounds.entries()) {
    await racing(page);
    const at = await page.evaluate(() => ({ track: window.__pk.race.track.index, rules: window.__pk.race.rules }));
    assert.deepEqual(at, { track, rules: "speed" }, "race " + (n + 1));
    assert.equal(await text(page, "#cup-progress"), "冒险杯 · 第 " + (n + 1) + " / 3 站 · 150cc");
    await finishAs(page, rank);
    if (next) {
      assert.match(await text(page, ".cup-summary"), new RegExp("你的杯赛积分：\\d+ 分 · 下一站 " + next));
      assert.match(await text(page, "#next-race"), /下一站/);
      await page.tap("#next-race");
    }
  }
  // 15 + 12 + 15 points: first overall.
  assert.match(await text(page, ".result-top h2"), /冒险杯 · 总第 1 名/);
  assert.match(await text(page, ".result-top .dialog-eyebrow"), /ADVENTURE CUP · FINAL RESULTS/);
  assert.match(await text(page, ".trophy-won"), /🥇 获得冒险杯金杯！150cc · 竞速/);
  assert.match(await text(page, ".result-table tr.me"), /42 分/);
  const s = await stored(page);
  assert.equal(s.cups["adventure-speed-hard"], 1, "the trophy is saved by cup, rules and class");
  assert(Object.keys(s.records).some((k) => k === "speed-3-hard"), "and each race keeps its own best time: " + Object.keys(s.records));
  // The garage shows it; the item cup and other classes have none yet.
  await page.tap("#back-home");
  assert.equal(await text(page, '[data-cup="1"] .trophy'), "🥇");
  assert.equal(await text(page, '[data-cup="0"] .trophy'), "");
  assert.match(await text(page, "#record"), /最好成绩 🥇 第 1 名 · 150cc 竞速/);
  await page.tap("#garage-menu");
  await page.tap("#open-course");
  await page.tap('[data-rules="item"]');
  assert.equal(await text(page, '[data-cup="1"] .trophy'), "", "no trophy for the item cup");
  assert.deepEqual(r.errors, []);
});

test("kart series: thirty-two karts in eight series in the garage; a new one is chosen, remembered and raced", async (t) => {
  const r = await openRace(browser, server.url, { width: 430, height: 932, start: false, init: saved({ races: 10, trackLicense: 5, openGarage: false }) });
  t.after(() => r.ctx.close());
  const { page } = r;
  await page.tap("#garage-menu");
  await page.tap("#open-garage");
  await page.tap('[data-tab="karts"]');
  const row = await page.$$eval("#karts > *", (els) => els.map((e) => (e.classList.contains("series-label") ? "#" + e.querySelector("b").textContent : e.dataset.kart)));
  assert.deepEqual(row, GARAGE_TIERS.flatMap(tier => [
    "#" + SERIES.find(s => s.id === tier.series).name,
    ...Object.keys(KARTS).filter(id => KARTS[id].series === tier.series)
  ]));
  assert.equal(await page.locator("#series-select option").count(), 9);
  await page.selectOption("#series-select", "steam");
  assert.equal(await page.locator("#karts [data-kart]:visible").count(), 4);
  await page.selectOption("#series-select", "all");
  // Opening the panel promotes offscreen thumbnails from lazy to eager.
  // Wait for real decoding; a failed asset still rejects the test.
  await page.$$eval("#karts [data-kart] img", imgs => Promise.all(imgs.map(img => img.decode())));
  const thumbs = await page.$$eval("#karts [data-kart] img", (els) => els.map((i) => i.naturalWidth === 180 && i.src));
  assert(thumbs.every((s) => s && new URL(s, "http://localhost").pathname.endsWith(".webp")), "every kart has a rendered thumbnail");
  assert(new Set(thumbs).size === 32, "and the liveries differ in their pictures");
  // The scrollable garage preserves the selected livery.
  await page.$eval('[data-kart="puff2"]', (b) => b.scrollIntoView({ inline: "center", block: "nearest" }));
  await page.tap('[data-kart="puff2"]');
  assert.equal((await stored(page)).kart, "puff2");
  assert.match(await text(page, "#driver-tag"), /棉花糖·薄荷/);
  await page.waitForFunction(() => /变形/.test(document.querySelector("#toast").textContent), null, { timeout: 5000 });
  assert.match(await text(page, "#toast"), /棉花糖云朵鼓起/);
  assert.match(await page.$eval('[data-kart="thunder2"]', (b) => b.getAttribute("aria-label")), /闪电 GT·黑金，运动型，综合 /);
  await page.tap("#picker-done");
  await page.tap("#start");
  await racing(page);
  const race = await page.evaluate(() => {
    const { race, cars } = window.__pk;
    return { kart: race.player.kart, body: cars[0].userData.bodyId, parts: cars[0].userData.rig.parts.length, spin: cars[0].userData.rig.spin.length, ai: race.racers.slice(1).map((x) => x.kart), boost: race.player.boostScale };
  });
  assert.equal(race.kart, "puff2");
  assert.equal(race.body, "puff2");
  assert(race.parts === 4 && race.spin === 1, "two clouds, two rockets and the lollipop swirl");
  assert.equal(race.boost, KARTS.puff2.boost);
  assert(race.ai.every((k) => typeof k === "string" && k.length), "AI drivers ride karts from the list");
  // A boost transforms it without errors.
  await page.evaluate(() => window.__pk.race.startBoost(window.__pk.race.player, 2, "item", 6));
  await page.waitForFunction(() => window.__pk.cars[0].userData.vis.morph > 0.5, null, { timeout: 10000 });
  assert.deepEqual(r.errors, []);
});

test("every track starts and runs in its theme; themes pick the music", { timeout: 1000000 }, async (t) => {
  const r = await openRace(browser, server.url, { width: 844, height: 390, start: false, init: saved({ races: 10, trackLicense: 5, openGarage: false }) });
  t.after(() => r.ctx.close());
  const { page } = r,
    want = TRACKS.map(t => ["noon","sunset","night","snow","desert","harbour","grove","citadel","orbit","mine","reef"][t.theme]);
  for (let i = 0; i < want.length; i++) {
    await page.evaluate((i) => window.__pk.startRace(i), i);
    await racing(page);
    const from = await page.evaluate(() => {
      const { race } = window.__pk;
      return { time: race.time, distance: race.player.distance };
    });
    // Under software rendering a busy host may draw only a handful of
    // frames in 700 ms. Measure the same driving interval on every machine.
    await page.waitForFunction(time => window.__pk.race.time >= time + 0.7, from.time);
    const s = await page.evaluate(distance => {
      const { race, world } = window.__pk;
      return { atmos: world.atmos.name, moved: race.player.distance - distance, title: document.querySelector("#track-title").textContent, name: race.track.config.name };
    }, from.distance);
    assert.equal(s.atmos, want[i], s.name);
    assert.equal(s.title, s.name);
    assert(s.moved > 3, s.name + " is being driven: " + s.moved.toFixed(1) + " m");
    // Nothing of the scenery stands on the road: rays dropped from 3 m above
    // it (under the arches) every 6 m, on three lanes (the middle, and 2 m
    // in from each kerb), reach the road surface. (A hill set out from one
    // stretch once landed on the next.)
    const blocked = await page.evaluate(() => {
      const { T, world, race } = window.__pk,
        track = race.track,
        ray = new T.Raycaster(),
        down = new T.Vector3(0, -1, 0),
        found = [];
      ray.far = 3.4;
      for (let d = 0; d < track.length; d += 6)
        for (const lane of [-(track.width / 2 - 2), 0, track.width / 2 - 2]) {
          const at = track.sample(d, lane).p;
          ray.set(new T.Vector3(at.x, at.y + 3, at.z), down);
          const hit = ray.intersectObject(world.group, true).find((h) => h.object.isMesh && h.object.visible);
          if (hit && hit.point.y > at.y + 0.4) found.push(Math.round(d) + " m, lane " + lane + ", " + (hit.point.y - at.y).toFixed(1) + " m high");
        }
      return found;
    });
    assert.deepEqual(blocked, [], s.name + ": scenery on the road");
  }
  assert.deepEqual(r.errors, []);
});

test("snow and desert (WebGL): the picture is drawn, snow falls and sand blows, the marshmallow kart is in it", { timeout: 900000 }, async (t) => {
  const lit = (page) =>
    page.evaluate(
      () =>
        new Promise((done) =>
          requestAnimationFrame(() => {
            const g = document.querySelector("#scene").getContext("webgl2"),
              px = new Uint8Array(4);
            let sum = 0;
            for (const [x, y] of [[0.5, 0.5], [0.2, 0.8], [0.8, 0.8], [0.3, 0.3], [0.7, 0.3], [0.5, 0.1]]) {
              g.readPixels(Math.floor(g.drawingBufferWidth * x), Math.floor(g.drawingBufferHeight * y), 1, 1, g.RGBA, g.UNSIGNED_BYTE, px);
              sum += px[0] + px[1] + px[2];
            }
            done(sum);
          }),
        ),
    );
  for (const [track, atmos] of [
    [4, "snow"],
    [5, "desert"],
  ]) {
    const r = await openRace(gl, server.url, { width: 360, height: 640, slow: true, init: saved({ track, kart: "puff" }) });
    await racing(r.page);
    const s = await r.page.evaluate(() => {
      const { world, cars, renderer } = window.__pk,
        air = world.moving.find((o) => o.type === "weather");
      return { atmos: world.atmos.name, weather: !!air, points: air?.mesh.isPoints, flakes: air?.mesh.geometry.attributes.seed.count, time: air?.mesh.material.uniforms.time.value, scale: air?.mesh.material.uniforms.scale.value, body: cars[0].userData.bodyId, fx: document.documentElement.dataset.fx };
    });
    assert.equal(s.atmos, atmos);
    assert(s.weather && s.points && s.flakes > 300, "weather is in the world: " + JSON.stringify(s));
    assert(s.time > 0 && s.scale > 100, "and it is being moved each frame");
    assert.equal(s.body, "puff");
    assert.equal(s.fx, "on");
    assert((await lit(r.page)) > 400, atmos + " is drawn");
    // Leaving frees the weather with the rest of the track.
    const freed = await r.page.evaluate(() => {
      const before = window.__pk.diag.freed;
      window.__pk.goHome();
      return window.__pk.diag.freed - before;
    });
    assert(freed > 20, "the track was freed: " + freed);
    assert.deepEqual(r.errors, []);
    await r.ctx.close();
  }
});

test("a fresh garage earns cars and track stars; a cup resumes with its original roster after reloading", { timeout: 240000 }, async t => {
  const { ctx, page, errors } = await openRace(browser, server.url, { start: false, width: 390, height: 844 });
  t.after(() => ctx.close());
  await page.tap("#garage-menu");
  await page.tap("#open-garage");
  await page.tap('[data-tab="karts"]');
  await page.tap('[data-kart="puff"]');
  assert.equal((await stored(page)).kart, "classic");
  await page.tap("#picker-done");
  await page.tap("#open-course");
  await page.tap('[data-theme-tab="3"]');
  assert.equal(await page.isDisabled("#start"), true);
  await page.selectOption("#format", "cup");
  await page.tap("#picker-done");
  await page.tap("#start");
  await racing(page);
  const firstGrid = await page.evaluate(() => window.__pk.race.racers.map(r => r.kart));
  await finishAs(page, 1);
  assert.equal((await stored(page)).trackLicense, 2);
  assert.match(await text(page, ".career-reward"), /新车型系列/);
  await page.reload();
  await page.waitForSelector("html[data-ready=true]");
  assert.match(await text(page, "#start-copy"), /继续.*第 2\/3 站/);
  await page.tap("#garage-menu");
  await page.tap("#open-garage");
  await page.tap('[data-character="bear"]');
  await page.tap("#picker-done");
  await page.tap("#start");
  await racing(page);
  assert.match(await text(page, "#cup-progress"), /第 2 \/ 3 站/);
  assert.equal(await page.evaluate(() => window.__pk.race.player.character.id), "gold");
  assert.deepEqual(await page.evaluate(() => window.__pk.race.racers.map(r => r.kart)), firstGrid);
  await finishAs(page, 1);
  assert.match(await text(page, ".cup-summary"), /30 分/);
  await page.tap("#back-home");
  await page.tap("#garage-menu");
  await page.tap("#open-garage");
  await page.tap('[data-tab="karts"]');
  await page.tap('[data-kart="puff"]');
  assert.equal((await stored(page)).kart, "puff");
  await page.tap("#picker-done");
  await page.tap("#open-course");
  await page.selectOption("#format", "single");
  await page.tap('[data-theme-tab="3"]');
  assert.equal(await page.isEnabled("#start"), true);
  assert.deepEqual(errors, []);
});

test("compact landscape: race ticket and both editors can be operated by touch", async t => {
  const { page, ctx } = await openRace(browser, server.url, { start: false, width: 568, height: 320 });
  t.after(() => ctx.close());
  await page.tap("#garage-menu");
  async function reachable(id) {
    const el = page.locator("#" + id);
    await el.scrollIntoViewIfNeeded();
    assert(await el.evaluate(node => {
      const r = node.getBoundingClientRect();
      return r.width > 0 && r.height > 0 && node.contains(document.elementFromPoint(r.x+r.width/2, r.y+r.height/2));
    }), id + " can be reached");
  }
  for (const format of ["single", "cup"]) {
    await page.tap("#open-course");
    await reachable("format");
    await reachable("difficulty");
    await page.selectOption("#format", format);
    await page.tap("#picker-done");
    for (const id of ["open-garage", "open-course", "start", "record"]) await reachable(id);
  }
  await page.tap("#open-garage");
  await page.tap('[data-tab="karts"]');
  await reachable("series-select");
  await page.selectOption("#series-select", "classic");
  assert.equal(await page.locator("#karts [data-kart]:visible").count(), 4);
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("#lobby-picker").isVisible(), false);
});
