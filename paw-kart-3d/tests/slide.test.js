import test from "node:test";
import assert from "node:assert/strict";
import { slideValue, bindTouchControls, SLIDE_RANGES, SLIDE_DRIFT } from "../dist/input.js";

test("a pad is quiet in the centre, symmetric, gradual and limited by the same full lock", () => {
  for (const width of [320, 393, 430, 844, 1024]) {
    const x = width / 2;
    for (let d = -4; d <= 4; d++) assert.equal(slideValue(x, x + d, width), 0);
    let prev = 0;
    for (let d = 4.25; d <= 44; d += .25) {
      const axis = slideValue(x, x + d, width);
      assert(axis > prev && axis <= 1);
      assert.equal(slideValue(x, x - d, width), -axis);
      prev = axis;
    }
    assert.equal(prev, 1);
    assert.equal(slideValue(x, x + 24, width), .4125);
    assert.equal(slideValue(x, x - 100, width), -1);
    assert.equal(slideValue(x, x + 100, width), 1);
    assert.equal(slideValue(width - 20, width - 4, width), 1);
    assert.equal(slideValue(20, 4, width), -1);
    assert.equal(slideValue(20, 44, width), .4125);
  }
});

// Deliver the window capture and bubble phases in the order seen on iOS.
// Keep time deterministic, especially at the four-second ghost watchdog.
function rig(reach = 44) {
  let time = 0, watch, axis, reads = 0;
  const win = Object.assign(new EventTarget(), {
    ontouchstart: null, innerWidth: 390, performance: { now: () => time }, setInterval(fn) { watch = fn; },
  });
  const root = new EventTarget();
  const element = (left, right, bottom = 844, zone = true) => Object.assign(new EventTarget(), {
    offsetParent: root,
    classList: { contains() { return zone; }, toggle() {} },
    getBoundingClientRect() { reads++; return { left, top: zone ? 84 : bottom - 62, right, bottom }; },
  });
  const buttons = { left: element(0, 195), right: element(195, 390),
    drift: element(160, 230, 830, false), gas: element(15, 75, 680, false) };
  const controls = bindTouchControls({ win, root, buttons, slideSteering: () => true, slideReach: () => reach,
    isActive: () => true, onChange(s, a) { axis = a; } });
  const points = new Map();
  function send(type, id, x, y = 544) {
    const t = { identifier: id, clientX: x, clientY: y };
    if (type === "touchend" || type === "touchcancel") points.delete(id);
    else points.set(id, t);
    const event = () => Object.assign(new Event(type), { touches: [...points.values()], changedTouches: [t] });
    win.dispatchEvent(event());
    if (type === "touchstart") root.dispatchEvent(event());
  }
  return { send, controls, win, buttons, points, axis: () => axis, reads: () => reads,
    expire() { time += 4200; watch(); } };
}

test("three throws retain full lock and an identical mid-point, without reading layout per move", () => {
  let previous = 1;
  for (const reach of SLIDE_RANGES) {
    const { send, win, axis, reads } = rig(reach);
    send("touchstart", 1, 91);
    const initial = reads();
    send("touchmove", 1, 107);
    assert(axis() > 0 && axis() < previous, "a long throw gives finer control");
    previous = axis();
    for (let x = -reach; x <= reach; x++) {
      send("touchmove", 1, 91 + x);
      assert.equal(axis(), slideValue(91, 91 + x, 390, reach));
      if (Math.abs(x) === (reach + 4) / 2) assert.equal(Math.abs(axis()), SLIDE_DRIFT);
      if (Math.abs(x) === reach) assert.equal(Math.abs(axis()), 1);
    }
    assert.equal(reads(), initial);
    win.dispatchEvent(new Event("resize"));
    send("touchmove", 1, 91);
    assert(reads() > initial);
    assert.equal(axis(), 0);
  }
});

test("either half supports both directions, a second steering thumb owns the wheel until release", () => {
  const { send, controls, axis } = rig();
  send("touchstart", 1, 180);
  assert.equal(axis(), 0);
  send("touchmove", 1, 204);
  assert.equal(axis(), .4125);
  assert(controls.state.pressed("right"));
  send("touchstart", 2, 348);
  assert.equal(axis(), 0);
  send("touchmove", 2, 324);
  assert.equal(axis(), -.4125);
  send("touchmove", 1, 178); // Older thumb crosses the screen midpoint.
  send("touchmove", 1, 225);
  assert.equal(axis(), -.4125);
  send("touchcancel", 2, 324);
  assert.equal(axis(), 1);
  send("touchmove", 1, 226, 30);
  assert.equal(axis(), null);
  send("touchmove", 1, 180, 330);
  assert.equal(axis(), 0);
  send("touchend", 1, 180);
  assert.equal(axis(), null);
});

test("drift and pedal never steal or transfer a slide; lost contacts and recycled IDs are safe", () => {
  const { send, controls, axis, points, expire } = rig();
  const lit = k => controls.state.pressed(k);
  send("touchstart", 1, 170);
  send("touchmove", 1, 194, 797);
  assert.equal(axis(), .4125);
  assert(!lit("drift"));
  send("touchstart", 2, 210, 800);
  assert(lit("drift"));
  send("touchmove", 2, 66, 640);
  assert(!lit("drift") && !lit("gas"));
  assert.equal(axis(), .4125);
  send("touchend", 2, 66, 640);
  expire();
  assert.equal(axis(), null);
  send("touchstart", 3, 56, 641);
  assert(lit("gas"));
  assert.equal(axis(), .4125); // A confirmed thumb resumes with its original centre.
  points.delete(1); // swallowed touchend
  send("touchmove", 3, 65, 650);
  assert.equal(axis(), null);
  send("touchstart", 1, 96);
  send("touchmove", 1, 64);
  assert(axis() < 0);
  expire();
  send("touchstart", 1, 196, 796);
  assert(lit("drift"));
  assert.equal(axis(), null);
  controls.clear();
  send("touchmove", 1, 245, 778);
  assert.equal(axis(), null);
  assert.equal(controls.state.contacts.size, 0);
});

test("mouse and pen use the same curve, lose capture cleanly and respect the new anchor", () => {
  const { win, buttons, axis } = rig();
  for (const type of ["pen", "mouse"]) {
    const send = (target, event, x) => target.dispatchEvent(Object.assign(new Event(event), {
      pointerType: type, pointerId: 8, clientX: x, clientY: 500,
    }));
    send(buttons.right, "pointerdown", 270);
    assert.equal(axis(), 0);
    send(win, "pointermove", 246);
    assert.equal(axis(), -.4125);
    send(win, "lostpointercapture", 246);
    assert.equal(axis(), null);
  }
});
