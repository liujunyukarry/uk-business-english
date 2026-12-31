// Touch / mouse control state for the on-screen driving controls.
//
// In the default layout the left and right halves of the screen are the steering
// controls ("zones"): touch anywhere on the left half to steer left, on the
// right half to steer right. Drift (and gas, when auto-gas is off) are
// ordinary buttons placed over the zones; a touch that starts on a button is
// that button, never steering. With slide steering, either zone can be a
// thumb pad. The point of initial contact is its centre, even across zones.
//
// Design rules (each one closes a way V2 could leave a key "stuck"):
// 1. A control is pressed if and only if some live contact currently holds it.
//    Nothing is cached per button, so a release that arrives anywhere always
//    clears the visual and the steering state together.
// 2. Every touch event carries the browser's list of fingers still on the
//    screen (TouchEvent.touches). Any contact that is not in that list is a
//    ghost (its touchend was swallowed by the OS / host app) and is dropped.
// 3. A contact follows the finger: sliding from the left half to the right
//    half switches direction, sliding off a button releases it, sliding back
//    re-engages it.
// 4. Pause, blur, backgrounding and rotation clear every contact. A finger
//    that is still down afterwards must be lifted and pressed again.
// 5. Last resort for in-app browsers: a contact that no touch event has
//    mentioned for `staleMs` is set aside unless the browser still confirms
//    a held pedal or steering pointer. A finger that really is
//    still down can be confirmed by any subsequent touch event, including
//    another finger pressing a button. A true ghost cannot outlive the
//    timeout even if no other touch ever arrives.
// 6. Holding both halves steers toward the half touched most recently, so a
//    quick tap on the other side corrects without lifting the first thumb.

export const CONTROLS = ["left", "right", "drift", "gas"];
const GROUP = { left: "steer", right: "steer", drift: "drift", gas: "gas" };

// In CSS pixels, independent of the phone's pixel density. Shorten only
// the outward throw near an edge. The first 4 px swallow thumb jitter.
// A fixed anchor makes returning to the same spot reliably centre the wheel.
export const SLIDE_RANGES = [32, 44, 60];
const slideResponse = t => t * (.65 + .35 * t);
export const SLIDE_DRIFT = slideResponse(.5);
export function slideValue(origin, x, width, reach = 44) {
  const travel = Math.abs(x - origin) - 4;
  if (travel <= 0) return 0;
  const edge = x < origin ? origin : width - origin;
  const range = Math.min(reach, Math.max(12, edge - 4));
  const t = Math.min(1, travel / (range - 4));
  return Math.sign(x - origin) * slideResponse(t);
}

export class ControlState {
  constructor() {
    this.contacts = new Map(); // id -> { control, group, kind } in press order
  }
  press(id, control, kind = "touch", slide = null) {
    if (!GROUP[control]) return false;
    this.contacts.delete(id); // re-insert: the newest press is last
    this.contacts.set(id, { control, group: GROUP[control], kind, slide });
    return true;
  }
  // Re-target an existing contact. `control` may be null (finger is off every
  // control of its group); the contact stays tracked so sliding back works.
  move(id, control, x) {
    const c = this.contacts.get(id);
    if (!c) return false;
    const next = control && GROUP[control] === c.group ? control : null;
    if (c.slide) {
      const axis = next ? slideValue(c.slide.origin, x, c.slide.width, c.slide.reach) : 0;
      const changed = axis !== c.slide.axis || !!next !== !!c.control;
      c.slide.axis = axis;
      c.control = next;
      // A secondary thumb moving under a newer one must not steal control.
      return changed;
    }
    if (next === c.control) return false;
    c.control = next;
    if (next) {
      // Moving onto a control counts as the newest press of its group.
      this.contacts.delete(id);
      this.contacts.set(id, c);
    }
    return true;
  }
  release(id) {
    return this.contacts.delete(id);
  }
  // Drop contacts of `kind` whose id is not among the live ids.
  reconcile(kind, liveIds) {
    let changed = false;
    for (const [id, c] of this.contacts)
      if (c.kind === kind && !liveIds.has(id)) {
        this.contacts.delete(id);
        changed = true;
      }
    return changed;
  }
  clear() {
    const had = this.contacts.size > 0;
    this.contacts.clear();
    return had;
  }
  // Steering reports only the newest held direction; other groups report any.
  steering() {
    let last = null;
    for (const c of this.contacts.values()) if (c.group === "steer" && c.control) last = c;
    return last;
  }
  pressed(control) {
    if (GROUP[control] === "steer") {
      const last = this.steering();
      if (last?.slide) return control === "left" ? last.slide.axis < 0 : last.slide.axis > 0;
      return last?.control === control;
    }
    for (const c of this.contacts.values()) if (c.control === control) return true;
    return false;
  }
  snapshot() {
    const s = {};
    for (const k of CONTROLS) s[k] = this.pressed(k);
    return s;
  }
}

// Pick the control under (x, y). Rects are {left, top, right, bottom, zone}.
// The initial press gets a small forgiving edge. Only a thumb already
// holding the pedal or drift gets extra room to slide. Using that wider
// hold area to start a press can steal a steering touch below the pedal.
// The nearest button wins, then the steering halves strictly inside.
export function hitControl(rects, x, y, group = null, margin = 12) {
  let best = null,
    bestDistance = Infinity;
  for (const [control, r] of Object.entries(rects)) {
    if (!r || r.zone || (group && GROUP[control] !== group)) continue;
    const m = group && group !== "steer" ? margin + 14 : margin;
    if (x < r.left - m || x > r.right + m || y < r.top - m || y > r.bottom + m) continue;
    const d = (x - (r.left + r.right) / 2) ** 2 + (y - (r.top + r.bottom) / 2) ** 2;
    if (d < bestDistance) {
      best = control;
      bestDistance = d;
    }
  }
  if (best) return best;
  for (const [control, r] of Object.entries(rects)) {
    if (!r || !r.zone || (group && GROUP[control] !== group)) continue;
    if (x >= r.left && x < r.right && y >= r.top && y < r.bottom) return control;
  }
  return null;
}

// Wire the state to the DOM. `buttons` maps control -> element; elements with
// the class "zone" are steering zones.
export function bindTouchControls({
  root,
  buttons,
  isActive,
  slideSteering = () => false,
  slideReach = () => 44,
  onChange,
  onItem,
  itemButton,
  swapButton,
  onSwap,
  onSpecial,
  specialButton,
  win = window,
  staleMs = 4000,
}) {
  const state = new ControlState();
  const doc = win.document;
  const hasTouchEvents = "ontouchstart" in win;
  const now = () => win.performance.now();
  const rects = () => {
    const out = {};
    for (const [k, el] of Object.entries(buttons)) {
      if (!el || el.offsetParent === null) continue; // hidden controls cannot be hit
      const b = el.getBoundingClientRect();
      out[k] = { left: b.left, top: b.top, right: b.right, bottom: b.bottom, zone: el.classList.contains("zone") };
    }
    return out;
  };
  // The two steering hit areas are fixed during a slide. Only their markers
  // animate. Avoid a forced layout read on every high-frequency finger move;
  // pedal and drift buttons still use current bounds and their slide margins.
  let zones;
  const press = (id, control, kind, origin, bounds) => {
    let slide = null;
    if (GROUP[control] === "steer" && slideSteering()) {
      zones = bounds || rects();
      slide = { origin, width: win.innerWidth, reach: slideReach(), axis: 0 };
    }
    return state.press(id, control, kind, slide);
  };
  win.addEventListener("resize", () => { zones = null; });
  const sync = () => {
    for (const [k, el] of Object.entries(buttons)) el?.classList.toggle("pressed", state.pressed(k));
    // null means no slide contact. Zero is a centred, held press at launch.
    onChange?.(state.snapshot(), state.steering()?.slide?.axis ?? null);
  };
  const changed = (did) => {
    if (did) sync();
  };
  const seen = new Map(), // touch id -> last time any touch event listed it
    dormant = new Map(); // touch id -> contact, set aside by the watchdog
  // The changed list alone cannot confirm a stationary thumb. Reconcile the
  // entire live list before routing the new press, preserving press order.
  const reconcileTouches = (e) => {
    const ids = new Set(),
      t = now();
    for (const touch of e.touches) {
      const id = "t" + touch.identifier;
      ids.add(id);
      seen.set(id, t);
    }
    let did = state.reconcile("touch", ids);
    for (const id of seen.keys()) if (!ids.has(id)) seen.delete(id);
    // A fresh touch can reuse the identifier of a lost lift, even before
    // the watchdog fires. It must always go through its own hit test.
    if (e.type === "touchstart") {
      for (const touch of e.changedTouches) {
        const id = "t" + touch.identifier;
        did = state.release(id) || did;
        dormant.delete(id);
      }
    }
    if (!dormant.size) return did;
    let bounds;
    for (const [id, { group, slide }] of dormant) {
      if (!ids.has(id)) {
        dormant.delete(id);
        continue;
      }
      if (!isActive()) continue;
      for (const t of e.touches) {
        if ("t" + t.identifier !== id) continue;
        const control = hitControl(bounds ||= rects(), t.clientX, t.clientY, group);
        if (control) {
          dormant.delete(id);
          did = state.press(id, control, "touch", slide) || did;
          if (slide) state.move(id, control, t.clientX);
        }
        break;
      }
    }
    return did;
  };
  const controlRoot = root || doc.body;

  if (hasTouchEvents) {
    // A steering thumb can stay still for a long bend, as can a pedal on a straight.
    // Touch identifiers and pointer IDs are unrelated. Pair a fresh down
    // with the matching touch only, never with another thumb on the screen.
    let pointerDown;
    controlRoot.addEventListener("pointerdown", e => {
      if (e.pointerType === "touch" && e.target.hasPointerCapture?.(e.pointerId))
        pointerDown = { target: e.target, id: e.pointerId, x: e.clientX, y: e.clientY };
    }, true);
    // Fingers that begin on a driving control.
    controlRoot.addEventListener(
      "touchstart",
      (e) => {
        const down = pointerDown;
        pointerDown = null;
        // The window capture handler has already reconciled all live fingers.
        if (!isActive()) return;
        let did = false;
        const r = rects();
        for (const t of e.changedTouches) {
          const control = hitControl(r, t.clientX, t.clientY);
          if (!control) continue;
          // preventDefault stops scrolling, zoom, callouts and the synthetic
          // mouse/click sequence that iOS would otherwise send afterwards.
          if (e.cancelable) e.preventDefault();
          dormant.delete("t" + t.identifier);
          const id = "t" + t.identifier;
          did = press(id, control, "touch", t.clientX, r) || did;
          if ((control === "gas" || GROUP[control] === "steer") && down && down.target === t.target &&
              Math.abs(down.x - t.clientX) < 1 && Math.abs(down.y - t.clientY) < 1)
            state.contacts.get(id).capture = down;
        }
        changed(did);
      },
      { passive: false },
    );
    // Moves and ends are observed on the window so nothing depends on which
    // element the browser decides to deliver them to.
    win.addEventListener(
      "touchmove",
      (e) => {
        let did = reconcileTouches(e);
        let bounds;
        for (const t of e.changedTouches) {
          const id = "t" + t.identifier,
            c = state.contacts.get(id);
          if (!c) continue;
          const r = c.slide ? (zones ||= rects()) : (bounds ||= rects());
          did = state.move(id, hitControl(r, t.clientX, t.clientY, c.group), t.clientX) || did;
        }
        changed(did);
      },
      { passive: true },
    );
    const end = (e) => {
      let did = false;
      for (const t of e.changedTouches) {
        did = state.release("t" + t.identifier) || did;
        dormant.delete("t" + t.identifier);
      }
      did = reconcileTouches(e) || did;
      changed(did);
    };
    win.addEventListener("touchend", end, { passive: true });
    win.addEventListener("touchcancel", end, { passive: true });
    // Any touch anywhere on the page also heals ghost contacts.
    win.addEventListener("touchstart", (e) => changed(reconcileTouches(e)), {
      passive: true,
      capture: true,
    });
    // Watchdog (rule 5).
    win.setInterval(() => {
      const t = now();
      let did = false;
      for (const [id, c] of state.contacts)
        if (c.kind === "touch" && t - (seen.get(id) ?? t) > staleMs) {
          // The browser drops implicit capture even if the page misses
          // the lift. Without positive proof keep the normal timeout.
          if (c.capture && c.capture.target.hasPointerCapture(c.capture.id)) continue;
          state.release(id);
          dormant.set(id, c);
          did = true;
        }
      changed(did);
    }, 250);
  }

  // Mouse / pen (and touch on browsers without Touch Events).
  for (const [control, el] of Object.entries(buttons)) {
    if (!el) continue;
    el.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "touch" && hasTouchEvents) return;
      if (!isActive()) return;
      e.preventDefault();
      try {
        el.setPointerCapture(e.pointerId);
      } catch {}
      changed(press("p" + e.pointerId, control, "pointer", e.clientX));
    });
    el.addEventListener("contextmenu", (e) => e.preventDefault());
  }
  win.addEventListener("pointermove", (e) => {
    const c = state.contacts.get("p" + e.pointerId);
    if (!c) return;
    const r = c.slide ? (zones ||= rects()) : rects();
    changed(state.move("p" + e.pointerId, hitControl(r, e.clientX, e.clientY, c.group), e.clientX));
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
    win.addEventListener(type, (e) => changed(state.release("p" + e.pointerId)), true);

  // Item and special: fire on the first touch / press, not on click. iOS may
  // not deliver a click for a tap made while another finger is steering.
  const tapButton = (button, onPress) => {
    if (!button) return;
    let lastFast = -1e9;
    const fast = (e) => {
      if (e.type === "pointerdown" && e.pointerType === "touch" && hasTouchEvents) return;
      if (e.cancelable) e.preventDefault();
      lastFast = now();
      onPress?.();
    };
    if (hasTouchEvents) button.addEventListener("touchstart", fast, { passive: false });
    button.addEventListener("pointerdown", fast);
    // Keyboard activation (Enter / Space on the focused button) still works.
    button.addEventListener("click", () => {
      if (now() - lastFast > 700) onPress?.();
    });
  };
  tapButton(itemButton, onItem);
  tapButton(swapButton, onSwap);
  tapButton(specialButton, onSpecial);

  return {
    state,
    clear() {
      state.clear();
      zones = null;
      seen.clear();
      dormant.clear();
      sync();
    },
    sync,
  };
}

// Reflect the last recorded *edge*. A press made too early must be
// released before a new tap can count. Letting go of a good tap keeps it.
export function startCue(rules, remaining, {startPress, startHeld}, touch) {
  const action = touch ? "点屏幕" : "按 ↑ 或空格";
  if (startHeld && startPress > rules.window)
    return {timing:"early", message:remaining > rules.window ? "先松开 · 等待绿区" : "松开再" + action};
  if (remaining > rules.window)
    return {timing:"wait", message:"进绿区" + action};
  if (startPress !== null && startPress <= rules.perfect)
    return {timing:"locked", message:"完美起步已就绪"};
  const armed = startPress !== null && startPress <= rules.window;
  if (remaining <= rules.perfect)
    return {timing:"perfect", message:armed ? (startHeld ? "松开再按可完美" : "再按一次可完美") : "完美区 · " + action};
  return {timing:"ready", message:armed ? "起步加速已就绪" : action + " · 绿区完美"};
}

// Practice accepts the same short grace period just after GO. Negative
// remaining time means the countdown has finished.
export function gradeStart(rules, remaining) {
  if (remaining > rules.window) return "early";
  if (remaining < -rules.late) return "late";
  return remaining <= rules.perfect && remaining >= -rules.latePerfect ? "perfect" : "good";
}
