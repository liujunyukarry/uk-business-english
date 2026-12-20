import * as T from "./vendor/three.module.js";

// The close-up keeps a gap between the projected gloves through full
// steering lock. Recheck the view with tools/driver-clearance.mjs.
export const GRIP_VIEW = Object.freeze({yaw: -.24, pitch: .57, zoom: 2.6});
export function framePortrait(camera, view, hub, screenWidth, screenHeight) {
  const { width, height, x, y, zoom, yaw, pitch } = view;
  const distance = 7.4, pixels = zoom * Math.min(width / 2.86, height / 3.63);
  const tight = T.MathUtils.clamp((zoom-.9)*1.8 + (height / width - 1.2)*1.6, 0, 1);
  const targetY = view.grip ? hub.y + .11 : 1.13 + .16*tight;
  const ahead = view.grip ? hub.z - .05 : .08 + Math.max(0, zoom - 1) * .18;
  camera.fov = 2 * Math.atan(screenHeight / (2 * distance * pixels)) * 180 / Math.PI;
  camera.setViewOffset(screenWidth, screenHeight, screenWidth / 2 - x, screenHeight / 2 - y,
    screenWidth, screenHeight);
  const tx = Math.sin(yaw) * ahead, tz = Math.cos(yaw) * ahead;
  camera.position.set(tx, targetY + distance * Math.sin(pitch), tz + distance * Math.cos(pitch));
  camera.lookAt(tx, targetY, tz);
}

// The portrait borrows the lobby kart and renderer. Previewing is transient.
// No Race, result tape, vehicle unlock, or career write is needed to browse.
export function driverViewer({ drivers, current, preview, equip, draw, restore, cue }) {
  const $ = id => document.getElementById(id);
  const panel = $("driver-view"), stage = $("portrait-stage"), zoom = $("portrait-zoom");
  const pick = $("portrait-pick"), grip = $("portrait-grip"), poses = Array.from($("portrait-poses").children);
  const touches = new Map(), clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const view = { yaw: 0, pitch: 0, zoom: 1, pose: "drive", time: 0, still: false };
  let index = -1, dirty = true, anchor = null, measure = true;

  function setZoom(x) {
    view.zoom = clamp(Math.round(100 * x), zoom.min, zoom.max) / 100;
    zoom.value = Math.round(100 * view.zoom);
    const scale = (Math.round(view.zoom*10)/10).toFixed(1) + "×";
    $("portrait-scale").textContent = scale;
    zoom.setAttribute("aria-valuetext", scale);
    dirty = true;
  }
  function focusGrip(on) {
    view.grip = on;
    grip.setAttribute("aria-pressed",String(on));
  }
  function reset() {
    focusGrip(false);
    view.yaw = -.66;
    view.pitch = .27;
    setZoom(1);
  }
  function pose(key) {
    if (key === "wave" && view.grip) reset();
    view.pose = key;
    view.time = 0;
    for (const b of poses) b.setAttribute("aria-pressed", String(b.dataset.pose === key));
    dirty = true;
  }
  function label() {
    const d = drivers[index];
    $("portrait-name").textContent = d.name;
    $("portrait-tag").textContent = d.tag;
    pick.disabled = current() === d.id;
    pick.textContent = pick.disabled ? "已选用" : "选用";
    pick.setAttribute("aria-label", pick.textContent + d.name);
  }
  function browse(step) {
    release();
    index = (index + step + drivers.length) % drivers.length;
    preview(drivers[index].id);
    label();
    measure = dirty = true;
  }
  function open() {
    const id = current();
    if (index >= 0 || !id) return;
    index = drivers.findIndex(d => d.id === id);
    if (index < 0) return;
    view.still = $("lobby-picker").classList.contains("still");
    reset();
    pose("drive");
    browse(0);
    document.body.classList.add("viewing-driver");
    panel.showModal();
    $("portrait-name").focus({ preventScroll: true });
  }
  function close() {
    if (index < 0) return;
    release();
    index = -1;
    document.body.classList.remove("viewing-driver");
    if (panel.open) panel.close();
    restore();
    if ($("lobby-picker").open) $("inspect-driver").focus({ preventScroll: true });
  }
  $("inspect-driver").onclick = open;
  $("portrait-return").onclick = () => { cue(); close(); };
  $("portrait-prev").onclick = () => browse(-1);
  $("portrait-next").onclick = () => browse(1);
  pick.onclick = () => {
    if (index < 0 || pick.disabled) return;
    equip(drivers[index].id);
    label();
    $("portrait-name").focus({ preventScroll: true });
  };
  grip.onclick = () => {
    cue();
    release();
    if (view.grip) return reset();
    focusGrip(true);
    Object.assign(view, GRIP_VIEW);
    setZoom(GRIP_VIEW.zoom);
    pose("steer");
  };
  $("portrait-reset").onclick = () => { cue(); release(); reset(); };
  for (const b of poses) b.onclick = () => { cue(); pose(b.dataset.pose); };
  zoom.oninput = () => setZoom(zoom.valueAsNumber / 100);
  panel.oncancel = e => { e.preventDefault(); close(); };
  panel.onclose = () => { if (!panel.open) close(); };

  // A pinch has an absolute baseline. Rebase the remaining finger on lift
  // so it can continue orbiting without a snap or a lost steering gesture.
  function release() {
    for (const id of touches.keys()) if (stage.hasPointerCapture(id)) stage.releasePointerCapture(id);
    touches.clear();
    anchor = null;
  }
  function span() {
    const [a,b] = touches.values();
    return Math.max(8, Math.hypot(a.x - b.x, a.y - b.y));
  }
  function orbit(dx, dy) {
    view.yaw += dx;
    view.pitch = clamp(view.pitch + dy, .06, 1.13);
    dirty = true;
  }
  stage.onpointerdown = e => {
    if (index < 0 || e.button !== 0 || touches.size >= 2) return;
    e.preventDefault();
    stage.setPointerCapture(e.pointerId);
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 2) anchor = { span: span(), zoom: view.zoom };
  };
  stage.onpointermove = e => {
    const point = touches.get(e.pointerId);
    if (!point) return;
    const dx = e.clientX - point.x, dy = e.clientY - point.y;
    point.x = e.clientX; point.y = e.clientY;
    if (anchor) setZoom(anchor.zoom * span() / anchor.span);
    else orbit(dx * Math.PI * 1.5 / Math.min(580, view.width || innerWidth), dy * .005);
  };
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    stage.addEventListener(type, e => { if (touches.delete(e.pointerId)) anchor = null; });
  }
  stage.addEventListener("wheel", e => {
    if (e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    setZoom(view.zoom * Math.exp(-clamp(e.deltaY, -140, 140) * .002));
  }, { passive: false });
  stage.onkeydown = e => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    switch (e.key) {
      case "Home": reset(); break;
      case "ArrowLeft": orbit(-.16, 0); break;
      case "ArrowRight": orbit(.16, 0); break;
      case "ArrowUp": orbit(0, .08); break;
      case "ArrowDown": orbit(0, -.08); break;
      default: return;
    }
    e.preventDefault();
  };
  function reframe() {
    if (index < 0) return;
    release();
    measure = dirty = true;
  }
  addEventListener("resize", reframe);
  addEventListener("blur", reframe);
  document.addEventListener("visibilitychange", reframe);
  function frame(dt) {
    if (index < 0 || (view.still && !dirty)) return;
    if (measure) {
      const { width, height, left, top } = stage.getBoundingClientRect();
      if (!(width && height)) return;
      Object.assign(view, { width, height, x: left + width / 2, y: top + height / 2 });
      measure = false;
    }
    dirty = false;
    if (!view.still) view.time += Math.min(dt, .1);
    draw(view, dt);
  }
  return { get active() { return index >= 0; }, frame, open, close };
}

// A curved seamless floor rolls up behind the turntable. Colour is baked
// at the vertices so the small software renderer sees the same light falloff.
// This set is built only on the first visit and shares the paddock contact.
export function portraitSet() {
  const set = new T.Group();
  const material = new T.MeshBasicMaterial({ vertexColors: true });
  const geo = new T.PlaneGeometry(44, 40, 64, 68);
  const p = geo.attributes.position, colors = new T.BufferAttribute(new Float32Array(p.count * 3), 3);
  const edge = new T.Color(0x082c32), soft = new T.Color(0x2c7772), key = new T.Color(0x92c9ad);
  const c = new T.Color();
  for (let i=0; i<p.count; i++) {
    const x = p.getX(i), u = p.getY(i) + 6;
    const a = Math.max(0, Math.min(Math.PI / 2, u / 3));
    const y = 3 * (1 - Math.cos(a)) + Math.max(0, u - 1.5 * Math.PI);
    const z = -3.4 - 3 * Math.sin(a) - Math.min(0, u);
    p.setXYZ(i, x, y, z);
    const wash = Math.exp(-((x * x) / 44 + (y * y) / 39));
    const bounce = Math.exp(-((x + .7) ** 2 / 15 + (y - .6) ** 2 / 12 + (z + 4) ** 2 / 29));
    const fall = Math.exp(-Math.max(0, z) * .39);
    c.copy(edge).lerp(soft, wash * fall).lerp(key, bounce * fall * .86);
    colors.setXYZ(i,c.r,c.g,c.b);
  }
  geo.setAttribute("color", colors);
  set.add(new T.Mesh(geo, material));
  // Inlaid dial and timing marks, collected into a single draw.
  const points = [], tones = [];
  function arc(r, w, from, to, tint, steps) {
    c.setHex(tint);
    for (let i=0; i<steps; i++) {
      const start = from + (to-from)*i/steps, end = from + (to-from)*(i+1)/steps;
      for (const [angle,d] of [[start,r], [start,r+w], [end,r], [end,r], [start,r+w], [end,r+w]]) {
        points.push(Math.sin(angle)*d,.005,Math.cos(angle)*d);
        tones.push(c.r,c.g,c.b);
      }
    }
  }
  arc(2.41,.009,0,Math.PI*2,0x96c5ac,128);
  arc(2.65,.012,0,Math.PI*2,0x255050,128);
  for (let i=0; i<60; i++) {
    const t = i * Math.PI / 30, main = i%5===0;
    arc(2.48,main ? .115 : .065,t,t+(main ? .035 : .010),main ? 0xedbd79 : 0x87b59e,1);
  }
  const dial = new T.BufferGeometry();
  dial.setAttribute("position", new T.Float32BufferAttribute(points, 3));
  dial.setAttribute("color", new T.Float32BufferAttribute(tones, 3));
  set.add(new T.Mesh(dial, material));
  return set;
}
