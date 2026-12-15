import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TRACKS, Race } from "../dist/race.js";
import { challengeFromSearch, CHALLENGE_TIMES, CHALLENGE_RACE } from "../dist/trial.js";

test("only a single in-range course number launches the challenge preview", () => {
  assert.equal(challengeFromSearch("?v=release&challenge=0"), 0);
  assert.equal(challengeFromSearch("?challenge=47"), 47);
  for (const s of ["", "a", "000", "-1", "48", "3.0", "3e1", "0x21", "%20", "1&challenge=0", "+7"]) {
    assert.equal(challengeFromSearch("?challenge=" + s), null);
  }
  assert.equal(challengeFromSearch("?seed=81&kart=jet4&challenge=33"), 33);
  assert.equal(challengeFromSearch("?v=33"), null);
});

test("all 48 time targets use a standard rear-left Master start and the exact handbook splits", () => {
  assert.equal(TRACKS.length, 48);
  assert.equal(CHALLENGE_TIMES.length, TRACKS.length);
  const keys = new Set();
  for (const [track, t] of TRACKS.entries()) {
    assert(t.id && !keys.has(t.id));
    keys.add(t.id);
    const run = JSON.parse(readFileSync(new URL(`../docs/qa-2.19/replays/${track}.json`, import.meta.url)));
    assert.equal(t.name, run.name);
    assert.deepEqual(CHALLENGE_TIMES[track], run.laps);
    const race = new Race({ track, ...CHALLENGE_RACE });
    assert.equal(race.difficulty, "master");
    assert.equal(race.rules, "speed");
    assert.equal(race.laps, 3);
    assert.equal(race.racers.length, 8);
    assert.equal(race.player.character.id, "gold");
    assert.equal(race.player.gridSlot, 0);
    assert(race.sameKart && race.racers.every((r) => r.kart === "classic"));
  }
});
