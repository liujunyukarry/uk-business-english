// Optional course reconnaissance. No race is created, no grid is drawn and
// nothing here reads or writes unlocks, records or the race random stream.
import * as T from "./vendor/three.module.js";
import { boostCourse, springCourse, SPRING, THEMES, trackStars } from "./race.js?v=ad3bf9af";

const sideName = (lane) => (lane < 0 ? "左" : "右");
const bendName = (curve) => (curve > 0 ? "左" : "右");
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const wrap = (d, length) => d - Math.round(d / length) * length;

export function coursePlan(track) {
  const pads = boostCourse(track);
  const springs = springCourse(track);
  const stops = [{ type: "start", distance: 0, lane: 0, title: "起终点", hint: track.config.desc }];
  for (const p of pads) {
    const bend = track.curvature(p.distance + 32);
    const exit = Math.abs(bend) > 0.018 ? "接" + bendName(bend) + "弯，提前对准出口" : "出带时摆正车头";
    stops.push({ ...p, type: "pad", title: sideName(p.lane) + "侧加速带", hint: "压过橙色箭头，" + exit });
  }
  for (const p of springs) {
    const adjust = Math.abs(p.target - p.lane);
    const aim = adjust < 0.5 ? "对正金环" : "空中向" + sideName(p.target - p.lane) + "微调";
    stops.push({
      ...p,
      type: "spring",
      title: sideName(p.lane) + "侧弹板",
      hint: Math.ceil(SPRING.minSpeed * 3.6) + " km/h 以上压板，" + aim,
    });
  }
  // Rank turns by the signed heading change over 24 metres. This suppresses
  // tiny kinks. Leave the stops for pads and springs accessible on a phone.
  const bends = [];
  for (let d = 4; d < track.length; d += 4) {
    let turn = 0;
    for (let m = -10; m <= 10; m += 4) turn += track.curvature(d + m) * 4;
    bends.push({ distance: d, turn });
  }
  let picked = 0;
  for (const { distance, turn } of bends.sort((a, b) => Math.abs(b.turn) - Math.abs(a.turn))) {
    if (stops.some((s) => Math.abs(wrap(s.distance - distance, track.length)) < (s.type === "bend" ? 135 : 58)))
      continue;
    if (picked && Math.abs(turn) < 0.49) break;
    const tight = Math.abs(turn) > 0.87,
      side = bendName(turn);
    stops.push({
      type: "bend",
      distance,
      turn,
      lane: 0,
      title: side + (tight ? "急弯" : "弯"),
      hint: tight ? "提前起漂，对准出口再松手" : "贴" + side + "侧过弯，出弯后加速",
    });
    if (++picked === 2) break;
  }
  stops.sort((a, b) => a.distance - b.distance);
  return { track, pads, springs, stops };
}

// This is the first-lap lane from the same recorded gold run used in the
// time trial. One mesh covers all turns, even on the Canvas renderer. Join
// the faces in distance space so banks, crests and switchbacks stay smooth.
export function bendGuide(plan, trace) {
  const vertices = [],
    colors = [];
  const edge = new T.Color(0x123767),
    field = new T.Color(0x2585e3);
  const rim = new T.Color(0x83d9ff),
    arrow = new T.Color(0xf6fffc);
  const point = (d, across, lift) => {
    const driver = trace.pose(trace.crossing(d));
    const p = plan.track.sample(d, driver.lane + across).p;
    p.y += lift;
    return p;
  };
  function quad(a, b, c, d, colour) {
    for (const p of [a, b, c, a, c, d]) {
      vertices.push(p.x, p.y, p.z);
      colors.push(colour.r, colour.g, colour.b);
    }
  }
  for (const stop of plan.stops) {
    if (stop.type !== "bend") continue;
    const base = stop.distance;
    const width = [-0.92, -0.81, -0.7, 0.7, 0.81, 0.92];
    const palette = [edge, rim, field, rim, edge];
    let last;
    for (let i = -24; i <= 26; i++) {
      const taper = Math.min(1, (i + 24) / 5, (26 - i) / 5);
      const cross = width.map((x) => point(base + i, x * taper, 0.13));
      if (last) for (let j = 0; j < palette.length; j++) quad(last[j], cross[j], cross[j + 1], last[j + 1], palette[j]);
      last = cross;
    }
    for (let n = -18; n <= 18; n += 4) {
      const d = base + n;
      for (const side of [-1, 1]) {
        quad(
          point(d, 0.61 * side, 0.165),
          point(d + 0.83, 0, 0.165),
          point(d + 1.62, 0, 0.165),
          point(d + 0.79, 0.61 * side, 0.165),
          arrow
        );
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const material = new T.MeshBasicMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const line = new T.Mesh(geometry, material);
  line.name = "bend-guide";
  return line;
}

// Distance is the point being inspected on the road. The camera trails that
// point and traverses the centre line to avoid threading the rims or rails.
// Ease the look target into the actual lane of nearby pads, across lap zero.
export function scoutPose(plan, distance, aspect) {
  const { track, stops } = plan;
  const portrait = aspect < 1,
    narrow = clamp((0.75 - aspect) / 0.35, 0, 1);
  const fromLine = Math.abs(wrap(distance, track.length));
  // Pull back to show the start structure without running the title over
  // the lamps. Match both position and velocity as the lap wraps around.
  const gate = fromLine < 54 ? 0.5 + 0.5 * Math.cos((Math.PI * fromLine) / 54) : 0;
  let behind = 16.9 + 4.1 * narrow + (11.6 + 1.5 * narrow) * gate;

  const target = track.sample(distance).p;
  let lane = 0,
    bend = 0,
    side = 0,
    tight = 0;
  for (const stop of stops) {
    const offset = Math.abs(wrap(stop.distance - distance, track.length));
    if (stop.type === "bend" && offset < 39) {
      bend = 0.5 + 0.5 * Math.cos((Math.PI * offset) / 39);
      side = -Math.sign(stop.turn);
      // On a hairpin, move to the outside and shorten the chord. Otherwise
      // a support on the inside of the curve can cover the line at the exit.
      tight = clamp((Math.abs(stop.turn) - 1.04) / 0.25, 0, 1);
    }
    if (stop.lane && offset < 19)
      lane += stop.lane * (stop.type === "spring" ? 0.8 : 1) * (0.5 + 0.5 * Math.cos((Math.PI * offset) / 19));
  }
  const compact = clamp((aspect - 0.5) * 6, 0, 1);
  behind += (7 - 1.5 * narrow - 6.4 * tight) * bend;
  const eye = track.sample(distance - behind, -side * (1.75 + 3.55 * tight) * bend).p;
  const look = track.sample(distance, lane * (0.57 + 0.28 * narrow) + (3.65 + 1.75 * narrow) * bend * side).p;
  eye.y += (portrait ? 4.68 : 4.56) + bend * 1.67;
  look.y += (portrait ? 1.05 : 0.66) + 2.25 * gate - bend * (1.84 + compact * 1.1);
  return {
    eye,
    look,
    target,
    cameraDistance: distance - behind,
    fov: (portrait ? 57 + 10 * narrow : 53) + bend * (7 + 2 * narrow) + clamp((0.44 - aspect) * 40, 0, 4),
  };
}

// Limit how quickly the view can pivot through a tight switchback. Use a
// window covering the eye and its target so the lens slows before the apex.
export function scoutSpeed(plan, distance) {
  let nearest = Infinity,
    turn = 0;
  for (const s of plan.stops) nearest = Math.min(nearest, Math.abs(wrap(s.distance - distance, plan.track.length)));
  for (let offset = -22; offset <= 6; offset += 4)
    turn = Math.max(turn, Math.abs(plan.track.curvature(distance + offset)));
  return Math.min(14 + 18 * clamp(nearest / 34, 0, 1), 1.04 / Math.max(0.025, turn));
}

export function nextStop(stops, distance, direction) {
  return direction > 0
    ? stops.find((s) => s.distance > distance + 0.65) || stops[0]
    : [...stops].reverse().find((s) => s.distance < distance - 0.65) || stops[stops.length - 1];
}

export function currentStop(plan, distance) {
  return plan.stops.find((s) => s.distance >= distance - 5) || plan.stops[0];
}

const markerColour = { start: "#fff7d8", pad: "#ffad65", spring: "#69efcd", bend: "#acd4ff" };
const glyphs = {
  start: '<path d="M5 20V4m0 1c6-5 8 4 15 0v10c-6 3-10-5-15 0"/>',
  pad: '<path d="m6 11 6-6 6 6m-12 8 6-6 6 6"/>',
  spring: '<path d="M3 20h18M5 15l6-10 7 10M5 9l6-4 1 7"/>',
  bend: '<path d="M18 20v-6q0-6-6-6H4m5-5L4 8l5 5"/>',
};

function mapCursor(plan, el) {
  const samples = plan.track.points.filter((p, i) => i % 4 === 0);
  const xs = samples.map((p) => p.x),
    zs = samples.map((p) => p.z);
  const x0 = Math.min(...xs),
    z0 = Math.min(...zs);
  const width = Math.max(...xs) - x0,
    height = Math.max(...zs) - z0;
  const scale = 80 / Math.max(width, height);
  // Same +Z-down map orientation as the race HUD.
  const xy = (p) => [
    (50 + (p.x - x0 - width / 2) * scale).toFixed(2),
    (50 + (p.z - z0 - height / 2) * scale).toFixed(2),
  ];
  const route = "M" + samples.map(xy).join("L") + "Z";
  const dots = plan.stops
    .map((stop) => {
      const [x, y] = xy(plan.track.sample(stop.distance).p);
      const colour = markerColour[stop.type];
      return (
        '<circle cx="' + x + '" cy="' + y + '" r="3.7" fill="' + colour + '" stroke="#103539" stroke-width="1.6"/>'
      );
    })
    .join("");
  el.innerHTML =
    '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="' +
    route +
    '" fill="none" stroke="#f8f2d9" stroke-width="3.5" stroke-linejoin="round"/>' +
    dots +
    '<g><path d="M9 0-6 6-4 0-6-6Z" fill="#ff7f48" stroke="#fffce6" stroke-width="2" stroke-linejoin="round"/></g></svg>';
  const arrow = el.querySelector("g");
  return (d) => {
    const at = plan.track.sample(d);
    arrow.setAttribute(
      "transform",
      "translate(" + xy(at.p).join(" ") + ") rotate(" + (Math.atan2(at.t.z, at.t.x) * 180) / Math.PI + ")"
    );
  };
}

// Challenge invitations may open a landmark but cannot choose a setup,
// write a result, bypass a licence or trigger a race.
export function scoutEntry(search) {
  const values = new URLSearchParams(search).getAll("view");
  if (values.length !== 1) return null;
  if (values[0] === "road") return "start";
  return ["pad", "spring", "bend"].includes(values[0]) ? values[0] : null;
}

// Only this dialog owns its preview state. An open selector remains under
// it in the browser's modal stack. No input is sent into the actual race.
export function roadViewer({ selectedTrack, prepare, draw, dispose, cue, tourMusic, failed }) {
  const el = (name) => document.getElementById("road-" + name);
  const dialog = el("view"),
    slider = el("distance"),
    picker = document.getElementById("lobby-picker");
  const button = document.getElementById("preview-road");
  let plan = null,
    distance = 0,
    cursor = null,
    activeStop = null,
    guided = false;
  let owner = null,
    opener = null,
    scroll = 0;
  let playing = false,
    dirty = false,
    ready = false,
    previousPaint = 0,
    generation = 0,
    scored = false;
  const playLabel = el("play").querySelector("b");
  function play(next) {
    playing = next;
    el("play").setAttribute("aria-pressed", String(next));
    playLabel.textContent = next ? "暂停" : distance > 0.1 && distance < plan.track.length - 0.1 ? "播放" : "看一圈";
  }
  function move(d) {
    const length = plan.track.length;
    distance = clamp(d, 0, length);
    const stop = currentStop(plan, distance);
    if (activeStop !== stop) {
      activeStop = stop;
      const icon = el("icon");
      icon.dataset.kind = stop.type;
      const flip = stop.type === "bend" && stop.turn < 0;
      icon.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round"><g' +
        (flip ? ' transform="translate(24 0) scale(-1 1)"' : "") +
        ">" +
        glyphs[stop.type] +
        "</g></svg>";
      el("feature").textContent = stop.title;
      el("advice").textContent =
        guided && stop.type === "bend" ? "蓝线是金牌示范，沿线贴" + bendName(stop.turn) + "过弯" : stop.hint;
    }
    const left = Math.round((stop.distance === 0 && distance > 5 ? length : stop.distance) - distance);
    el("gap").textContent = left > 5 ? "前方 " + left + " m" : "";
    const metres = Math.round(distance);
    slider.value = String(metres);
    slider.setAttribute("aria-valuetext", metres + " 米，" + (left > 5 ? "前方 " + left + " 米处是" : "") + stop.title);
    el("position").textContent = metres;
    el("progress").style.width = (100 * distance) / length + "%";
    cursor(distance);
    dirty = true;
  }
  const challenge = document.getElementById("dialog");
  function show(invitedTrack = null, first = "start") {
    const track = invitedTrack || selectedTrack();
    const source = invitedTrack ? challenge : picker;
    if (!source.open || plan || !track) return;
    const id = ++generation;
    owner = source;
    scroll = source.scrollTop;
    opener = invitedTrack ? document.getElementById("challenge-scout") : button;
    el("back-label").textContent = invitedTrack ? "车库" : "返回";
    el("done-label").textContent = invitedTrack ? "同场挑战" : "选好了";
    el("check").textContent = invitedTrack ? "›" : "✓";
    plan = coursePlan(track);
    el("loading").hidden = false;
    el("name").textContent = track.config.name;
    el("class").textContent = THEMES[track.config.theme].name + " · " + trackStars(track) + " 星";
    slider.max = el("length").textContent = String(Math.round(track.length));
    cursor = mapCursor(plan, el("map"));
    el("ticks").innerHTML = plan.stops
      .map(
        (stop) =>
          '<i style="left:' +
          (100 * stop.distance) / track.length +
          "%;background:" +
          markerColour[stop.type] +
          '"></i>'
      )
      .join("");
    move(plan.stops.find((s) => s.type === first)?.distance ?? 0);
    play(false);
    document.body.classList.add("viewing-road");
    dialog.showModal();
    el("name").focus({ preventScroll: true });
    // Let the title, controls and the return action paint before mesh creation.
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (generation !== id || !dialog.open) return;
        try {
          prepare(plan);
          ready = true;
          dirty = true;
        } catch (e) {
          close(false);
          failed(e);
        }
      })
    );
  }
  function close(leaveOwner = false) {
    if (!plan) return;
    generation++;
    ready = playing = dirty = guided = false;
    plan = cursor = activeStop = null;
    dispose(scored);
    scored = false;
    if (dialog.open) dialog.close();
    document.body.classList.remove("viewing-road");
    if (owner?.open) {
      if (leaveOwner) owner.close();
      else {
        opener?.focus({ preventScroll: true });
        owner.scrollTop = scroll;
      }
    }
    owner = opener = null;
  }
  button.addEventListener("click", () => {
    cue();
    show();
  });
  el("return").onclick = () => {
    cue();
    close(owner === challenge);
  };
  el("done").onclick = () => {
    cue();
    close(owner === picker);
  };
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    close();
  });
  dialog.addEventListener("close", () => {
    if (!dialog.open) close();
  });
  for (const source of [picker, challenge])
    source.addEventListener("close", () => {
      if (owner === source && !source.open) close();
    });
  el("play").onclick = () => {
    cue();
    // Music starts on the explicit play action, never when opening a
    // shared link. Scrubbing and resuming keep the same musical phrase.
    if (!scored) {
      tourMusic(plan.track);
      scored = true;
    }
    if (distance >= plan.track.length - 0.1) move(0);
    play(!playing);
  };
  for (const [name, direction] of [
    ["prev", -1],
    ["next", 1],
  ]) {
    el(name).onclick = () => {
      cue();
      move(nextStop(plan.stops, distance, direction).distance);
      play(false);
    };
  }
  slider.onpointerdown = () => play(false);
  slider.oninput = () => {
    move(slider.valueAsNumber === Number(slider.max) ? plan.track.length : slider.valueAsNumber);
    play(false);
  };
  window.addEventListener("resize", () => {
    dirty = true;
  });
  document.addEventListener("visibilitychange", () => {
    if (!plan) return;
    if (document.hidden) play(false);
    dirty = true;
  });
  return {
    showChallenge: show,
    get active() {
      return !!plan;
    },
    showGuide(activePlan) {
      if (!activePlan || activePlan !== plan) return;
      guided = true;
      activeStop = null;
      move(distance);
    },
    close,
    frame(dt, now) {
      if (!ready || !plan || document.hidden) return;
      if (playing) {
        // Slow at a bend or an installation so it is possible to read the line.
        const speed = scoutSpeed(plan, distance);
        move(distance + speed * Math.min(0.11, dt));
        if (distance >= plan.track.length) play(false);
      }
      if (!dirty && now - previousPaint < 1000) return;
      try {
        draw(scoutPose(plan, distance, innerWidth / innerHeight), distance);
        el("loading").hidden = true;
        previousPaint = now;
        dirty = false;
      } catch (e) {
        close(false);
        failed(e);
      }
    },
  };
}
