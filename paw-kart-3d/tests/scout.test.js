import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Race, Track, TRACKS, SPRING } from "../dist/race.js";
import { readGhost, medalFor } from "../dist/trial.js";
import { coursePlan, scoutPose, scoutSpeed, bendGuide, nextStop, currentStop, scoutEntry } from "../dist/scout.js";
import * as T from "../dist/vendor/three.module.js";

const plans = TRACKS.map((_, i) => coursePlan(new Track(i)));

function gold(track) {
  const raw = readFileSync(new URL("../dist/assets/lines/" + track.config.id + ".json", import.meta.url), "utf8");
  const time = JSON.parse(raw).time;
  assert.equal(medalFor(track.index, time), 0);
  const trace = readGhost(raw, track, time);
  assert.ok(trace);
  return trace;
}

test("each route has a start, the actual race equipment, and distinct signed turns", () => {
  const counts = { start: 0, pad: 0, spring: 0, bend: 0 };
  for (const plan of plans) {
    const { track, stops, springs, pads } = plan;
    const race = new Race({ track: track.index, seed: 7, rules: "speed" });
    assert.deepEqual(pads, race.pads);
    assert.deepEqual(springs, race.springs);
    assert.equal(stops[0].type, "start");
    assert.equal(stops[0].distance, 0);
    assert.ok(stops.some((s) => s.type === "bend"));
    for (const [i, s] of stops.entries()) {
      counts[s.type]++;
      assert.ok(s.distance >= 0 && s.distance < track.length);
      assert.ok(s.title && s.hint);
      if (i) assert.ok(s.distance > stops[i - 1].distance + 1);
      if (s.type === "pad" || s.type === "spring") {
        const real = (s.type === "pad" ? race.pads : race.springs).find((p) => p.distance === s.distance);
        assert.equal(s.lane, real.lane);
        assert.equal(s.title[0], real.lane < 0 ? "左" : "右");
        if (s.type === "spring") {
          assert.equal(s.target, real.target);
          assert.ok(s.hint.includes(Math.ceil(SPRING.minSpeed * 3.6) + " km/h"));
        }
      }
      if (s.type === "bend") {
        const entry = track.sample(s.distance - 12),
          exit = track.sample(s.distance + 12);
        assert.equal(s.title[0], exit.t.dot(entry.right) > 0 ? "右" : "左");
        assert.ok(stops.every((o) => o === s || Math.abs(s.distance - o.distance) > 50));
      }
      assert.equal(currentStop(plan, s.distance), s);
      assert.equal(nextStop(stops, s.distance, 1), stops[(i + 1) % stops.length]);
      assert.equal(nextStop(stops, s.distance, -1), stops[(i + stops.length - 1) % stops.length]);
      // Returning to a mark via the 1m slider should not require two taps.
      assert.equal(nextStop(stops, Math.round(s.distance), 1), nextStop(stops, s.distance, 1));
      assert.equal(nextStop(stops, Math.round(s.distance), -1), nextStop(stops, s.distance, -1));
    }
    assert.equal(nextStop(stops, track.length, 1), stops[0]);
    assert.equal(currentStop(plan, track.length), stops[0]);
  }
  console.log("Route marks", counts);
  assert.equal(counts.start, plans.length);
  assert.equal(
    counts.pad + counts.spring,
    plans.reduce((n, p) => n + p.pads.length + p.springs.length, 0)
  );
});

test("the lens and playback speed loop cleanly and do not skip distance in the middle of a lap", () => {
  for (const plan of plans)
    for (const aspect of [0.38, 0.667, 1.33, 2.16]) {
      const length = plan.track.length;
      const a = scoutPose(plan, 0, aspect),
        b = scoutPose(plan, length, aspect);
      assert.ok(a.eye.distanceTo(b.eye) < 1e-8 && a.look.distanceTo(b.look) < 1e-8);
      let last = a;
      for (let d = 2; d < length; d += 2) {
        const pose = scoutPose(plan, d, aspect);
        assert.ok(pose.cameraDistance > last.cameraDistance);
        assert.ok(pose.eye.distanceTo(last.eye) < 4);
        assert.ok(pose.look.distanceTo(last.look) < 4);
        assert.ok(pose.eye.distanceTo(pose.look) > 7);
        const speed = scoutSpeed(plan, d);
        assert.ok(speed > 0 && speed <= 32);
        last = pose;
      }
    }
});

test("the bend ribbon is a single bounded mesh following the recorded first lap, including the bank height", () => {
  for (const plan of plans) {
    const trace = gold(plan.track);
    const line = bendGuide(plan, trace);
    assert.equal(line.name, "bend-guide");
    assert.equal(line.material.vertexColors, true);
    const { color, position } = line.geometry.attributes;
    assert.equal(position.count, color.count);
    assert.ok(position.count > 0 && position.count <= 3600);
    const v = new T.Vector3();
    for (let n = 0; n < position.count; n++) {
      v.fromBufferAttribute(position, n);
      assert.ok(Number.isFinite(v.lengthSq()));
    }
    for (const stop of plan.stops.filter((s) => s.type === "bend")) {
      const lane = trace.pose(trace.crossing(stop.distance)).lane;
      const p = plan.track.sample(stop.distance, lane).p;
      assert.ok(lane * stop.turn < 0);
      let best = Infinity;
      for (let n = 0; n < position.count; n++) {
        v.fromBufferAttribute(position, n);
        best = Math.min(best, p.distanceTo(v));
      }
      assert.ok(best < 0.86, plan.track.config.id + " " + stop.distance);
    }
    line.geometry.dispose();
    line.material.dispose();
  }
});

test("a challenge link may request exactly one known landmark", () => {
  for (const mark of ["road", "pad", "spring", "bend"]) {
    assert.equal(scoutEntry("?challenge=0&view=" + mark), mark === "road" ? "start" : mark);
  }
  for (const search of [
    "",
    "?view=",
    "?view=spring&view=spring",
    "?view=pad&view=road",
    "?view=begin",
    "?view=__proto__",
  ]) {
    assert.equal(scoutEntry(search), null);
  }
});

// Dimensions of the usable aperture after the controls and safe areas.
// Include a narrow split view, notched phones, older small screens and tablets.
const viewports = [
  [320, 844],
  [320, 800],
  [414, 896, 44, 34],
  [360, 800],
  [320, 708],
  [640, 360],
  [360, 640],
  [320, 767],
  [428, 940],
  [320, 660],
  [393, 852, 59, 34],
  [428, 926, 47, 34],
  [375, 667],
  [320, 545],
  [430, 932, 59, 34],
  [667, 375],
  [926, 428, 0, 21, 47],
  [568, 320],
  [740, 360],
  [844, 390, 0, 21, 47],
  [640, 480],
  [1180, 820, 24, 20],
  [768, 1024],
  [640, 720],
  [390, 844, 47, 34],
  [320, 568],
  [320, 480],
  [844, 390],
  [480, 320],
  [1024, 768],
  [375, 900],
  [375, 812, 44, 34],
  [812, 375, 0, 21, 44],
  [932, 430, 0, 21, 59],
  [720, 1280],
  [1366, 1024],
];
test("route marks, launch decks, full hoops and the gold line clear the map and the controls", () => {
  const misses = [];
  let sampled = 0,
    worst = Infinity;
  for (const plan of plans) {
    const { track } = plan,
      trace = gold(track);
    for (const [w, h, top = 0, bottom = 0, right = 0] of viewports) {
      const cam = new T.PerspectiveCamera(60, w / h, 0.1, 1100);
      const wide = w > h && h <= 550;
      const head = Math.max(top, wide ? 7 : 12),
        foot = Math.max(bottom, wide ? 8 : 12);
      const deck = h - foot - (wide ? 103 : w >= 360 ? 169 : 158);
      const mapSize = wide
        ? Math.max(69, Math.min(0.2 * h, 94))
        : h <= 600
          ? 67
          : Math.max(78, Math.min(0.25 * w, 133));
      const mapTop = head + (wide || h <= 600 ? 51 : 65);
      const mapRight = w - Math.max(right, 13);
      for (const stop of plan.stops) {
        const pose = scoutPose(plan, stop.distance, w / h);
        cam.position.copy(pose.eye);
        cam.lookAt(pose.look);
        cam.fov = pose.fov;
        cam.updateMatrixWorld(true);
        cam.updateProjectionMatrix();
        function check(p, what) {
          const q = p.project(cam),
            x = ((q.x + 1) * w) / 2,
            y = ((1 - q.y) * h) / 2;
          const margin = Math.min(
            x,
            w - x,
            y - head - 44,
            deck - y,
            Math.max(mapRight - mapSize - x, x - mapRight, mapTop - y, y - mapTop - mapSize)
          );
          if (!(margin >= 6 && q.z > -1 && q.z < 1) && misses.length < 10)
            misses.push([track.index, what, stop.distance, w, h, +x.toFixed(1), +y.toFixed(1), +margin.toFixed(1)]);
          worst = Math.min(worst, margin);
          sampled++;
        }
        // Match the rigid platform and hoop rotations used by springRig() and boostPad().
        const frame = (s, x, y, z) =>
          new T.Vector3(x, y, z).applyEuler(new T.Euler(-Math.asin(s.t.y), s.yaw, s.roll, "YXZ")).add(s.p);
        const at = track.sample(stop.distance, stop.lane);
        check(frame(at, 0, 0.2, 0), stop.type);
        if (stop.type === "spring" || stop.type === "pad") {
          const half = stop.half ? stop.half + 0.16 : 2.4;
          for (const side of [-1, 1])
            for (const z of stop.half ? [-3.18, 2.38] : [-3.5, 3.5])
              check(frame(at, side * half, stop.half ? 0.21 : 0.1, z), "deck");
          if (stop.half) {
            const gate = track.sample(stop.distance + SPRING.gate, stop.target);
            check(frame(gate, 0, 3.12, 0), "ring");
            for (let i = 0; i < 32; i++) {
              const a = (i * Math.PI) / 16,
                r = stop.radius + 0.85;
              check(frame(gate, r * Math.cos(a), 3.12 + r * Math.sin(a), 0), "rim");
            }
          }
        }
        if (stop.type === "bend")
          for (let delta = -10; delta <= 14; delta += 2) {
            const d = stop.distance + delta,
              lane = trace.pose(trace.crossing(d)).lane;
            const p = track.sample(d, lane).p;
            p.y += 0.15;
            check(p, "guide");
          }
      }
    }
  }
  console.log("Route projections", sampled, "on", viewports.length, "screens, minimum clearance", worst.toFixed(1));
  assert.deepEqual(misses, []);
});
