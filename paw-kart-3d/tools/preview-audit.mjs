// Pass --reel to check the on-board replay instead of the pre-race tour,
// --jumps for the single-jump view, with hits and misses to both sides,
// or --race for the chase camera on every lane it can take.
// Run after changing a course or its camera. Check the sightline down the
// actual road, at every landmark stop and along the in-between camera path.
// The browser creates the same geometry and terrain batches used by the race.
import assert from "node:assert/strict";
import { launch, serve } from "../tests/e2e/browser.js";
import { TRACKS } from "../dist/race.js";

const server = await serve(),
  browser = await launch();
const failures = [];
let total = 0,
  stops = 0;
try {
  const page = await browser.newPage();
  await page.route(server.url, (r) => r.fulfill({ contentType: "text/html", body: "<!doctype html>" }));
  await page.goto(server.url);
  await page.evaluate(async () => {
    const T = await import("./vendor/three.module.js");
    const { Track, SPRING, springCourse, springHeight } = await import("./race.js");
    const { createWorld } = await import("./art.js");
    const { coursePlan, scoutPose } = await import("./scout.js");
    const { readGhost } = await import("./trial.js");
    const { frameRun, frameJump } = await import("./reel-camera.js");
    const { overRoad } = await import("./fx.js");
    window.audit = async ({index, reel, jumps, race}) => {
      const track = new Track(index),
        world = createWorld(track),
        plan = coursePlan(track);
      const raw = await (await fetch("./assets/lines/" + track.config.id + ".json")).text();
      const trace = readGhost(raw, track, JSON.parse(raw).time);
      const bins = new Map(),
        views = [];
      const cell = (x) => Math.floor(x / 5),
        key = (x, z) => x + z * 8192;
      // A camera is checked against individual triangles from all the road
      // and scenery meshes, including roofs. The sky has no finite depth.
      function add(eye, aim, d, aspect, stop) {
        const dir = aim.clone().sub(eye),
          far = dir.length() - 0.12;
        const v = {
          ray: new T.Ray(eye, dir.normalize()),
          far,
          d,
          aspect,
          stop,
          minY: Math.min(eye.y, aim.y),
          maxY: Math.max(eye.y, aim.y),
        };
        views.push(v);
        for (let x = cell(Math.min(eye.x, aim.x)); x <= cell(Math.max(eye.x, aim.x)); x++)
          for (let z = cell(Math.min(eye.z, aim.z)); z <= cell(Math.max(eye.z, aim.z)); z++) {
            const k = key(x, z);
            if (!bins.has(k)) bins.set(k, []);
            bins.get(k).push(v);
          }
      }
      if (race) {
        // The chase camera (camStep and renderRace in game.js) on every lane it
        // can take: a fast and a slow run, and a drift to either side in bends.
        // Nothing may stand between the lens and the kart, or fill the middle
        // of the view from close by: a branch that sweeps past the lens hides
        // the whole road for a moment.
        const roadside = track.width / 2 - 1.2, camera = new T.PerspectiveCamera(76, 1, .1, 700), at = track.sample(0), clamp = T.MathUtils.clamp;
        const poses = [[.7, 44, 0], [.7, 24, 0], [.4, 36, .27], [.4, 36, -.27]];
        for (const [width, height, back, rise, fov, ahead, aimY] of [[390, 844, 10, 5.3, 78, 13, 1], [844, 390, 7.5, 3.25, 61, 7, 1.25]]) {
          camera.fov = fov; camera.aspect = width / height; camera.updateProjectionMatrix();
          for (let d = 0; d < track.length; d += 1) {
            const turn = track.sample(d + 14).yaw - track.sample(d).yaw, lead = clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -.5, .5), bend = track.curvature(d);
            for (const [share, speed, slide] of poses) {
              if (slide && Math.abs(bend) < .012) continue;
              for (const lane of [-roadside, -roadside / 2, 0, roadside / 2, roadside]) {
                const s = track.sample(d, lane), yaw = s.yaw + lead * share - bend * speed / 6 + slide, fw = new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
                camera.position.copy(s.p).addScaledVector(fw, -back);
                camera.position.y += rise;
                overRoad(track, d - back, camera.position, yaw, at);
                const aim = s.p.clone().addScaledVector(fw, ahead), kart = s.p.clone(), eye = camera.position.clone(), where = "lane " + lane.toFixed(1) + (slide ? " drift" : "");
                aim.y += aimY; kart.y += 1.1;
                camera.lookAt(aim); camera.updateMatrixWorld();
                add(eye, kart, d, width, where);
                for (const x of [-.45, 0, .45]) for (const y of [-.5, 0, .3]) add(eye, new T.Vector3(x, y, .5).unproject(camera).sub(eye).normalize().multiplyScalar(3.2).add(eye), d, width, where + " view");
              }
            }
          }
        }
      } else if (jumps) {
        const camera = new T.PerspectiveCamera(60, 1, .1, 600), edge = track.width * .5 - .6;
        for (const [width,height,top,bottom] of [[320,480,151,347],[390,844,146,690],[844,390,57,328]]) {
          for (const plate of springCourse(track)) for (const error of [-4.5, -2, 0, 2, 4.5]) for (const speed of [22, 48]) {
            const jump = { plate, distance: plate.distance };
            const cross = Math.max(-edge, Math.min(edge, plate.target + error));
            for (let past = -44; past < 84; past += 2) {
              // A straight run on to the board, then an even slide to the gate.
              const lane = past < 0 ? plate.lane : plate.lane + (cross - plate.lane) * Math.min(1, past / SPRING.gate);
              const p = { distance: plate.distance + past, lane, lift: past < 0 ? 0 : springHeight(past / speed), jump: 0, rescue: 0 };
              frameJump(camera, track, p, jump, {width,height,top,bottom});
              const aim = track.sample(p.distance, lane).p;
              aim.y += 1.18 + p.lift;
              const where = Math.round(plate.distance) + "+" + past + "/" + error;
              add(camera.position.clone(), aim, p.distance, width, where);
              if (past < -30 || past > SPRING.gate) continue;
              const hoop = track.sample(plate.distance + SPRING.gate, plate.target).p;
              hoop.y += 3.12;
              add(camera.position.clone(), hoop, p.distance, width, where + " hoop");
            }
          }
        }
      } else if (reel) {
        const camera = new T.PerspectiveCamera(60, 1, .1, 600);
        for (const [width,height,top,bottom] of [[390,844,165,676],[844,390,57,304]]) {
          for (let distance = 0; distance < track.length; distance += 3) {
            const line = trace.pose(trace.crossing(distance));
            for (const side of [0, -1, 1]) {
              const lane = side ? side * (track.width * .5 - 1.2) : line.lane;
              const p = { distance, lane, lift: side ? 0 : line.lift, jump: 0, rescue: 0 };
              const peer = side ? { ...p, distance: distance - 6, lane: -lane * .55 } : null;
              frameRun(camera, track, p, peer, {width,height,top,bottom});
              const aim = track.sample(distance, lane).p;
              aim.y += 1.18 + p.lift;
              add(camera.position.clone(), aim, distance, width, side ? "pair" + side : "solo");
            }
          }
        }
      } else for (const aspect of [0.38, 0.66, 1.12, 2.16]) {
        for (let d = 0; d < track.length; d += 2) {
          const { eye, target } = scoutPose(plan, d, aspect);
          // On the high turn shot the optical axis points below the road.
          // Trace to the asphalt being inspected, not through it.
          target.y += 0.22;
          add(eye, target, d, aspect, null);
        }
        for (const s of plan.stops) {
          const { eye } = scoutPose(plan, s.distance, aspect);
          const aim = track.sample(s.distance, s.lane).p;
          aim.y += s.type === "spring" ? 0.75 : 0.27;
          add(eye, aim, s.distance, aspect, s.type);
          if (s.type === "bend") {
            for (const offset of [-10, -4, 0, 6, 10, 14]) {
              const d = s.distance + offset;
              const mark = track.sample(d, trace.pose(trace.crossing(d)).lane).p;
              mark.y += 0.15;
              add(eye, mark, d, aspect, "guide");
            }
          }
          if (s.type === "spring") {
            const gate = track.sample(s.distance + SPRING.gate, s.target);
            const rim = new T.Vector3(0, 3.12, 0)
              .applyEuler(new T.Euler(-Math.asin(gate.t.y), gate.yaw, gate.roll, "YXZ"))
              .add(gate.p);
            add(eye, rim, s.distance, aspect, "hoop");
          }
        }
      }
      const v0 = new T.Vector3(),
        v1 = new T.Vector3(),
        v2 = new T.Vector3(),
        hit = new T.Vector3();
      const seen = new Set();
      world.group.updateMatrixWorld(true);
      world.group.traverseVisible((o) => {
        const g = o.geometry;
        if (!o.isMesh || o === world.sky || !g || !o.material.visible || o.material.opacity < 0.4) return;
        seen.add(g);
        const pos = g.attributes.position,
          ix = g.index?.array;
        const read = (v, i) => v.fromBufferAttribute(pos, ix ? ix[i] : i).applyMatrix4(o.matrixWorld);
        for (let i = 0, n = ix?.length ?? pos.count; i < n; i += 3) {
          read(v0, i);
          read(v1, i + 1);
          read(v2, i + 2);
          const y0 = Math.min(v0.y, v1.y, v2.y),
            y1 = Math.max(v0.y, v1.y, v2.y);
          const xa = cell(Math.min(v0.x, v1.x, v2.x)),
            xb = cell(Math.max(v0.x, v1.x, v2.x));
          const za = cell(Math.min(v0.z, v1.z, v2.z)),
            zb = cell(Math.max(v0.z, v1.z, v2.z));
          for (let x = xa; x <= xb; x++)
            for (let z = za; z <= zb; z++) {
              const row = bins.get(key(x, z));
              if (!row) continue;
              for (const v of row) {
                if (v.hit || y0 > v.maxY || y1 < v.minY || !v.ray.intersectTriangle(v0, v1, v2, false, hit)) continue;
                const dist = hit.distanceTo(v.ray.origin);
                if (dist > 0.08 && dist < v.far) {
                  v.hit = [
                    Math.round(v.d),
                    v.aspect,
                    v.stop,
                    Math.round(dist * 100) / 100,
                    o.name || o.parent?.name || g.type,
                  ];
                }
              }
            }
        }
      });
      for (const g of seen) if (!g.userData.shared) g.dispose();
      return {
        tests: views.length,
        stops: views.filter((v) => v.stop).length,
        bad: views.filter((v) => v.hit).map((v) => v.hit),
      };
    };
  });
  const reel = process.argv.includes("--reel"), jumps = process.argv.includes("--jumps"), race = process.argv.includes("--race");
  const courses = process.argv.slice(2).find(arg => !arg.startsWith("--"));
  const ids = courses ? courses.split(",").map(Number) : TRACKS.map((_, i) => i);
  for (const index of ids) {
    const r = await page.evaluate(opts => window.audit(opts), {index,reel,jumps,race});
    console.log(index, TRACKS[index].name, r.tests, r.bad.length, JSON.stringify(r.bad.slice(0, 12)));
    if (r.bad.length) failures.push(index);
    total += r.tests;
    stops += r.stops;
  }
} finally {
  await browser.close();
  server.close();
}
console.log("Sightlines:", total, process.argv.some(arg => /--(reel|jumps|race)/.test(arg)) ? "replay views:" : "of which feature centres:", stops);
assert.deepEqual(failures, [], "Preview obstruction");
