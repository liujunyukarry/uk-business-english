import {test} from "node:test";
import assert from "node:assert/strict";
import {FramePace} from "../dist/fx.js";

test("sustained overload can trim during the countdown, without booking shader changes", () => {
  const pace = new FramePace();
  for (let i = 1; i <= 20; i++) {
    assert.equal(pace.sample(0.125, "countdown", true), 0);
    assert.equal(pace.trim, i === 6);
    assert.equal(pace.defer, false);
    assert.equal(pace.elapsed, 0);
  }
});

test("consecutive frames over 250 ms count towards two slow windows, bounded at 250 ms each", () => {
  const pace = new FramePace();
  for (let i = 1; i <= 37; i++) {
    assert.equal(pace.sample(1.9, "racing", true), i < 6 ? 0 : .25);
    assert.equal(pace.trim, i === 6);
    assert.equal(pace.defer, i === 37);
  }
  assert.equal(pace.sample(1/60, "racing", true), 1/60);
  assert.equal(pace.defer, false);
  assert.equal(pace.streak, 0);
});

test("isolated loading stalls, paused or hidden tabs and manual quality do not trigger the emergency path", () => {
  const pace = new FramePace();
  for (let i = 0; i < 200; i++) {
    assert.equal(pace.sample(1.2, "racing", true), 0);
    assert.equal(pace.trim, false);
    assert.equal(pace.sample(1/60, "racing", true), 1/60);
    assert.equal(pace.defer, false);
  }
  for (const [dt,phase,auto] of [[.3,null,true],[.2,"results",true],[.2,"racing",false],[40,"racing",true]]) {
    for (let j = 0; j < 60; j++) {
      assert.equal(pace.sample(dt, phase, auto),0);
      assert.equal(pace.trim || pace.defer, false);
    }
  }
  for (let j = 0; j < 5; j++) pace.sample(.2, "racing", true);
  pace.sample(.2, null, true);
  pace.sample(.2, "racing", true);
  assert.equal(pace.trim, false);
});

test("a recovered frame rate separates slow windows and cannot accumulate a deferred change", () => {
  const pace = new FramePace();
  const feed = (n,dt) => {
    let deferred = 0;
    for (let i = 0; i < n; i++) {
      pace.sample(dt, "racing", true);
      deferred += +pace.defer;
    }
    return deferred;
  };
  assert.equal(feed(81,.05),0);
  assert.equal(feed(252,1/60),0);
  assert.equal(feed(82,.05),0);
  assert.equal(feed(82,.05),1);
});
