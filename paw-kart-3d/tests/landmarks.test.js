import test from "node:test";
import assert from "node:assert/strict";
import { TRACKS, Track, SPRING, springCourse, trackStars } from "../dist/race.js";
import { landmarkDistances, deckLighting, timberRoof, reservedPlots } from "../dist/landmarks.js";

const courses = TRACKS.flatMap((config, i) => config.theme >= 8 ? [new Track(i)] : []);

test("each expedition has three spaced landmarks, outside takeoff and ring approaches", () => {
  const ratings = new Map();
  for (const track of courses) {
    const { theme, id } = track.config;
    if (!ratings.has(theme)) ratings.set(theme, []);
    ratings.get(theme).push(trackStars(track));
    const at = landmarkDistances(id);
    assert.equal(at.length, 3, id);
    for (const [i, d] of at.entries()) {
      assert.ok(d >= 60 && d < track.length - 40, id + " start and finish");
      const prev = i ? at[i-1] : at[at.length-1] - track.length;
      assert.ok(d - prev > 120, id + " successive silhouettes");
      for (const pad of springCourse(track)) {
        const gap = Math.abs(d - (pad.distance + SPRING.gate / 2));
        assert.ok(Math.min(gap, track.length - gap) >= 35, id + " jump sightline");
      }
    }
    const reserved = reservedPlots(track);
    assert.equal(reserved({ x:1e4, z:1e4 }, 7), false);
    for (const d of at) {
      const pos = track.sample(d).p;
      assert.ok(reserved(pos, track.width * .5 + 8), id + " nearby props kept clear");
    }
    at[0] = 0;
    assert.notEqual(landmarkDistances(id)[0], 0, "one preview cannot change another");
  }
  assert.equal(ratings.size, 3);
  for (const group of ratings.values()) assert.deepEqual(group.sort(), [1,2,3,4,5]);
  for (const {id, theme} of TRACKS) if (theme < 8) assert.deepEqual(landmarkDistances(id), []);
});

test("baked road light joins continuously at lap zero and keeps sign and tunnel contrast", () => {
  for (const track of courses) {
    const {theme, variant, id} = track.config;
    const light = deckLighting(track);
    const rgb = (u, x) => {
      const out = [];
      light(track.length * u, x, out);
      assert.equal(out.length,3);
      assert.ok(out.every(v => v > .2 && v < 2), id + " linear light bounds");
      return out;
    };
    for (const x of [-1, 0, 1]) {
      let prev = rgb(0,x);
      const first = prev;
      let variation = 0;
      for (let j=1; j<=1200; j++) {
        const curr = rgb(j/1200,x);
        for (let c=0; c<3; c++) {
          assert.ok(Math.abs(curr[c]-prev[c]) < .12, id + " no hard stripe");
          variation = Math.max(variation, Math.abs(curr[c]-first[c]));
        }
        prev = curr;
      }
      assert.ok(prev.every((v,i) => Math.abs(v-first[i]) < 1e-9), id + " lap seam");
      assert.ok(variation > .09, id + " visible modulation");
    }
    if (theme === 9) {
      const frame = Array.from({length:108}, (_,i) => i).find(i => timberRoof(i,variant));
      const sum = row => row.reduce((a,b) => a+b);
      assert.ok(sum(rgb(frame/108,0)) < .9 * sum(rgb(0,0)), id + " canopy shade");
      assert.ok(sum(rgb(frame/108,0)) > sum(rgb(frame/108,1)), id + " centre lamps");
    }
  }
});
