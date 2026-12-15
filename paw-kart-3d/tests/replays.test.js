import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { TRACKS } from "../dist/race.js";

const doc = new URL("../docs/qa-2.19/", import.meta.url);
const read = (name) => readFileSync(new URL(name, doc), "utf8");
const rows = read("grid.csv")
  .trim()
  .split(/\r?\n/)
  .slice(1)
  .map((row) => row.split(","));
const snapshot = JSON.parse(
  read("guide.html").match(/<script type="application\/json" id="snapshot">([\s\S]+?)<\/script>/)[1],
);

test("every handbook route includes all eight grid slots, the fastest rival and the unselected seed-7 recording", () => {
  assert.equal(rows.length, TRACKS.length * 8);
  assert.equal(readdirSync(new URL("replays/", doc)).length, TRACKS.length);
  for (const [i, t] of TRACKS.entries()) {
    const route = snapshot.maps[i];
    assert.equal(route.name, t.name);
    const attempts = rows.filter((r) => +r[0] === i);
    assert.equal(attempts.length, 8);
    assert.equal(new Set(attempts.map((r) => r[5])).size, 8);
    for (const row of attempts) {
      assert.equal(row[2], t.name);
      assert.deepEqual(route.grid[+row[5]], row.slice(6, 9).map(Number));
    }
    const ref = attempts.find((row) => +row[4] === 7);
    assert.equal(+ref[5], 0);
    const replay = JSON.parse(read(`replays/${i}.json`));
    assert.equal(replay.name, t.name);
    assert.deepEqual([replay.rank, replay.laps[2] / 1000, replay.other / 1000], route.grid[0]);
    assert.equal(replay.laps.length, 3);
    assert(replay.laps.every((t, i, a) => Number.isInteger(t) && t > (a[i - 1] ?? 0)));
    assert.equal(replay.keys[0][0], 0);
    let earlier = -1;
    for (const [time, steer, drift, nitro] of replay.keys) {
      assert(time > earlier && time < replay.laps[2]);
      assert([-1, 0, 1].includes(steer) && [0, 1].includes(drift) && [0, 1].includes(nitro));
      assert(Math.abs(steer) + drift + nitro <= 2);
      earlier = time;
    }
    const count = (...names) => replay.cues.filter(([, name]) => names.includes(name)).length;
    assert.deepEqual(
      [
        count("氮气点火"),
        count("反打收漂", "松开小喷"),
        count("反打收漂"),
        count("落地短喷"),
        count("碰到护栏"),
      ],
      ref.slice(9, 14).map(Number),
    );
    const extra = (replay.frames.length - 1) * 100 - replay.laps[2];
    assert(extra >= 0 && extra <= 100);
    for (const [x, y, u, v, speed, gap] of replay.frames) {
      assert([x, u].every((k) => k > 0 && k < 3440));
      assert([y, v].every((k) => k > 0 && k < 2180));
      assert(speed >= 0 && speed < 500 && Number.isInteger(gap));
    }
    const [x, y] = replay.frames.at(-1);
    assert(Math.hypot(x / 10 - route.start[0], y / 10 - route.start[1]) < 11);
  }
});
