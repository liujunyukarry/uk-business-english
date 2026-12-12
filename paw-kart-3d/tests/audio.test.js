import assert from "node:assert/strict";
import test from "node:test";
import { KartAudio } from "../dist/audio.js";

test("a side rub cannot stack identical impacts or suppress the ring and a later hard hit", () => {
  const audio = new KartAudio(), played = [];
  audio.ctx = { currentTime: 1 };
  audio.score = { effect: name => { played.push(name); return true; } };
  for (let i = 0; i < 15; i++) audio.cue("bump", { strength: .3 });
  audio.cue("ring");
  audio.ctx.currentTime += .1;
  audio.cue("bump", { strength: .26 });
  audio.cue("bump", { strength: .9 });
  audio.ctx.currentTime += .23;
  audio.cue("bump", { strength: .3 });
  assert.deepEqual(played, ["bump", "ring", "bump", "bump"]);
});
