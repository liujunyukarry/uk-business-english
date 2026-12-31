import {test} from "node:test";
import assert from "node:assert/strict";
import {frameSeconds, FramePace, Patience, ScreenPace} from "../dist/fx.js";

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

// A phone as the game sees it: the screen asks for a picture every `refresh`
// seconds, and one that was painted keeps the phone busy for `work` seconds.
// Returns how many pictures were held back.
function play(pace, refresh, {work = 0, frames = 120, paints = () => true} = {}) {
  let held = 0, painted = false;
  for (let i = 0; i < frames; i++) {
    const hold = pace.frame(refresh * Math.max(1, Math.ceil((painted ? work : 0) / refresh)));
    painted = !hold && paints(i);
    if (hold) held++;
    if (painted) pace.painted();
  }
  return held;
}

test("low power mode is told apart from a picture that is too heavy, with a few held pictures", () => {
  for (const rate of [60, 90, 120]) {
    const pace = new ScreenPace(), held = play(pace, 1 / rate);
    assert.equal(pace.capped, false, rate + " Hz");
    assert.ok(held <= 2, `${rate} Hz: ${held} held`);
  }
  const saver = new ScreenPace(), held = play(saver, 1 / 30);
  assert.equal(saver.capped, true);
  assert.ok(held <= 6, held + " held, a fifth of a second");
  // Also 30 frames a second, but only because of the drawing.
  const heavy = new ScreenPace();
  assert.ok(play(heavy, 1 / 60, {work: .025}) <= 5);
  assert.equal(heavy.capped, false);
  // Time stamps in whole milliseconds, and a frame that comes late.
  const rough = new ScreenPace(), stamps = [80, 33, 34, 33, 51, 34, 33, 33, 34, 33, 33, 34];
  let first = true;
  for (const ms of stamps) { if (!rough.frame(ms / 1000) && first) rough.painted(); first = false; }
  assert.equal(rough.capped, true);
  // Too slow to tell: never more than ten, and nothing is claimed.
  const crawl = new ScreenPace();
  assert.equal(play(crawl, 1 / 12), 10);
  assert.equal(crawl.capped, false);
});

test("switching low power mode on is noticed in a pause, switching it off while racing", () => {
  const pace = new ScreenPace();
  play(pace, 1 / 60);
  assert.equal(play(pace, 1 / 30, {frames: 600}), 0, "racing: no picture is held back");
  assert.equal(pace.capped, false);
  play(pace, 1 / 30, {frames: 12, paints: () => false}); // the pause menu paints once a second
  assert.equal(pace.capped, true);
  play(pace, 1 / 30, {frames: 600});
  assert.equal(pace.capped, true);
  pace.frame(45); // a while in another app
  pace.frame(.012); // a late frame, and the next one early
  assert.equal(pace.capped, true);
  play(pace, 1 / 60, {frames: 3});
  assert.equal(pace.capped, false);
  // Coming back asks again, after painting once.
  pace.ask();
  assert.equal(pace.frame(1 / 30), false);
  pace.painted();
  assert.equal(pace.frame(1 / 30), true);
});

test("a picture that has held its pace for a minute survives a hiccup, not a lasting slowdown", () => {
  const patience = new Patience(), after = (calm, late) => {
    patience.reset();
    for (let i = 0; i < calm; i++) assert.equal(patience.lower(false), false);
    return late.map(l => patience.lower(l));
  };
  assert.deepEqual(after(0, [true]), [true], "nothing proved yet: at once");
  assert.deepEqual(after(19, [true]), [true]);
  assert.deepEqual(after(20, [true, false, true, true, false]), [false, false, false, false, false]);
  assert.deepEqual(after(20, [true, true, true, true]), [false, false, true, true], "and the next step needs no second minute");
});

test("a racing hitch limits stale input to ten ticks without changing regular frame timing", () => {
  for (const hz of [6,8,10,15,20,24,30,50,60,90,120,144]) {
    assert.equal(frameSeconds(1/hz, true), 1/hz);
    assert.equal(frameSeconds(1/hz, false), 1/hz);
  }
  for (const delay of [.2, .25, 1, 9]) {
    assert.equal(frameSeconds(delay, true) * 60, 10);
    assert.equal(frameSeconds(delay, false), Math.min(.25, delay));
  }
  assert.equal(frameSeconds(-.01, true), 0);
});
