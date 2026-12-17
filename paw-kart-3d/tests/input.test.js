import test from "node:test";
import { START, Race } from "../dist/race.js";
import assert from "node:assert/strict";
import { ControlState, hitControl, bindTouchControls, startCue, gradeStart } from "../dist/input.js";

// An 844 x 390 landscape phone: the steering halves start below the top HUD
// bar; drift is a button over the right half.
const rects = {
  left: { left: 0, top: 70, right: 422, bottom: 390, zone: true },
  right: { left: 422, top: 70, right: 844, bottom: 390, zone: true },
  drift: { left: 740, top: 200, right: 820, bottom: 280 },
};

test("control state is derived from live contacts only", () => {
  const s = new ControlState();
  s.press("t1", "left");
  s.press("t2", "drift");
  assert.deepEqual(s.snapshot(), { left: true, right: false, drift: true, gas: false });
  s.release("t1");
  assert.equal(s.pressed("left"), false, "lifting one finger never leaves its key on");
  assert.equal(s.pressed("drift"), true, "the other finger keeps working");
  // Re-using an id for a different key cannot strand the old key (V2 could).
  s.press("t2", "right");
  assert.deepEqual(s.snapshot(), { left: false, right: true, drift: false, gas: false });
});

test("ghost contacts are dropped by reconciliation with the live touch list", () => {
  const s = new ControlState();
  s.press("t1", "left", "touch");
  s.press("p1", "right", "pointer");
  assert.equal(s.reconcile("touch", new Set(["t7"])), true);
  assert.equal(s.pressed("left"), false);
  assert.equal(s.pressed("right"), true, "mouse contacts are not touched by touch reconciliation");
});

test("contacts follow the finger within their group", () => {
  const s = new ControlState();
  s.press("t1", "left");
  s.move("t1", "right");
  assert.equal(s.pressed("right"), true);
  s.move("t1", "drift"); // a steering thumb never turns into a drift press
  assert.equal(s.pressed("drift"), false);
  assert.equal(s.pressed("right"), false);
  s.move("t1", "left");
  assert.equal(s.pressed("left"), true, "sliding back re-engages");
  s.clear();
  assert.deepEqual(s.snapshot(), { left: false, right: false, drift: false, gas: false });
});

test("both halves held: the half touched most recently steers", () => {
  const s = new ControlState();
  s.press("t1", "left");
  s.press("t2", "right");
  assert.deepEqual([s.pressed("left"), s.pressed("right")], [false, true], "newest wins");
  s.release("t2");
  assert.equal(s.pressed("left"), true, "lifting it hands back to the first thumb");
  s.press("t2", "right");
  s.move("t1", "right"); // first thumb slides across: still right
  s.move("t1", "left"); // ...and back: now the newest steering move
  assert.equal(s.pressed("left"), true);
  assert.equal(s.pressed("right"), false);
});

test("hit testing: buttons first (with a margin), then the steering halves", () => {
  assert.equal(hitControl(rects, 100, 300), "left", "anywhere on the left half");
  assert.equal(hitControl(rects, 600, 120), "right", "anywhere on the right half");
  assert.equal(hitControl(rects, 421, 300), "left");
  assert.equal(hitControl(rects, 423, 300), "right");
  assert.equal(hitControl(rects, 780, 240), "drift", "the drift button sits over the right half");
  assert.equal(hitControl(rects, 730, 240), "drift", "a finger just off the button still holds it");
  assert.equal(hitControl(rects, 690, 240), "right", "further out it is steering again");
  assert.equal(hitControl(rects, 200, 40), null, "the top HUD bar is not steering");
  assert.equal(hitControl(rects, 780, 240, "steer"), "right", "a steering thumb sliding over drift keeps steering");
  assert.equal(hitControl(rects, 100, 300, "drift"), null, "group filter");
});

test("new steering contacts near a button do not inherit its slide tolerance", () => {
  // Portrait, 430 x 932 with safe areas. The spot below the manual pedal
  // must remain usable for steering while the other thumb swaps items.
  const buttons = {
    left: { left:0, top:70, right:215, bottom:932, zone:true },
    gas: { left:16, top:699, right:86, bottom:769 },
  };
  assert.equal(hitControl(buttons, 95, 790), "left");
  assert.equal(hitControl(buttons, 51, 780), "gas", "a small miss still reaches the pedal");
  assert.equal(hitControl(buttons, 95, 790, "gas"), "gas", "sliding a pressed thumb retains the pedal");
  assert.equal(hitControl(buttons, 95, 800, "gas"), null);
  assert.equal(hitControl(buttons, 51, 742, "steer"), "left", "no pedal capture while steering");
  assert.equal(hitControl(rects, 720, 240), "right");
  assert.equal(hitControl(rects, 720, 240, "drift"), "drift");
});

test("a recycled touch id on another button cannot inherit steering, before or after timeout", () => {
  let time = 0, watch;
  const win = Object.assign(new EventTarget(), {
    ontouchstart: null, performance: { now: () => time }, setInterval(fn) { watch = fn; },
  });
  const root = new EventTarget();
  const controls = bindTouchControls({ win, root, buttons: {}, isActive: () => true });
  const thumb = { identifier: 2, clientX: 45, clientY: 90 };
  const tapOutside = () => win.dispatchEvent(Object.assign(new Event("touchstart"), {
    touches: [thumb], changedTouches: [thumb],
  }));
  for (const delay of [100, 4500]) {
    tapOutside();
    controls.state.press("t2", "left");
    // No touchend reaches the page. The next contact starts outside the
    // driving zones and therefore goes only through the window listener.
    time += delay;
    watch();
    assert.equal(controls.state.pressed("left"), delay < 4000);
    tapOutside();
    assert.equal(controls.state.pressed("left"), false);
  }
});

test("the start meter opens at the actual good and perfect edges for either input method", () => {
  const driver = {startPress:null, startHeld:false};
  for (const [remaining, hint, launch] of [
    [START.window + 1/60, "wait", null], [START.window, "ready", "good"],
    [START.perfect + 1/60, "ready", "good"], [START.perfect, "perfect", "perfect"],
    [.01, "perfect", "perfect"],
  ]) {
    for (const touch of [true, false]) {
      const cue = startCue(START, remaining, driver, touch);
      assert.equal(cue.timing, hint);
      assert.match(cue.message, touch ? /点屏幕/ : /↑/);
    }
    const race = new Race({ seed:24, sameKart:true, rules:"speed" });
    race.countdown = remaining;
    race.step(1/60, {start:true});
    while (race.phase === "countdown") race.step(1/60, {});
    assert.equal(race.player.startBoosted || null, launch);
  }
});

test("the cue distinguishes a held early press, a released good tap, and a perfect retry", () => {
  const race = new Race({ seed:24 });
  const cue = () => startCue(START, race.countdown, race.player, true);
  race.countdown = START.window + .1;
  while (race.countdown > START.window - .04) race.step(1/60, {start:true});
  assert.equal(cue().timing, "early");
  assert.match(cue().message,/松开/);
  race.step(1/60, {});
  assert.equal(cue().timing,"ready");
  race.step(1/60, {start:true});
  race.step(1/60, {});
  assert.match(cue().message,/起步加速已就绪/);
  while (race.countdown > START.perfect) race.step(1/60, {});
  assert.match(cue().message,/再按/);
  race.step(1/60, {start:true});
  race.step(1/60, {});
  assert.equal(cue().timing,"locked");
  while (race.phase === "countdown") race.step(1/60, {});
  assert.equal(race.player.startBoosted, "perfect");
});

test("the start exercise grades the actual launch windows on both sides of GO", () => {
  const step = .001;
  for (const [time, grade] of [
    [START.window + step, "early"], [START.window, "good"],
    [START.perfect + step, "good"], [START.perfect, "perfect"],
    [0, "perfect"], [-START.latePerfect, "perfect"],
    [-START.latePerfect - step, "good"], [-START.late, "good"],
    [-START.late - step, "late"],
  ]) assert.equal(gradeStart(START, time), grade, "time to GO: " + time);
});
