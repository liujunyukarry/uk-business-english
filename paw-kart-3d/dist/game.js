import { driverViewer, framePortrait, portraitSet } from "./driver-view.js?v=94be3f5e";
import { RaceTape } from "./race-tape.js?v=94be3f5e";
import { frameRun, frameJump, hoopMarks, airborne } from "./reel-camera.js?v=94be3f5e";
import { hoopLine } from "./jumps.js?v=94be3f5e";
import { raceReel } from "./reel.js?v=94be3f5e";
import { KartView, rivalOpacity, easeOpacity, masked, RearRadar, RADAR_RANGE } from "./visibility.js?v=94be3f5e";
import { bendGuide, roadViewer, scoutEntry } from "./scout.js?v=94be3f5e";
import { TUNING, garageLegacy, racesLeft, newlyEarned } from "./garage.js?v=94be3f5e";
import { speedTrail, boostRing } from "./boost-fx.js?v=94be3f5e";
import * as T from "./vendor/three.module.js";
import { RoomEnvironment } from "./vendor/RoomEnvironment.js";
import { Race, Track, straightSpec, trackStars, springCourse, springViewHeight, SPRING, GARAGE_TIERS, TRACKS, THEMES, CUPS, CUP_GROUPS, DIFFICULTIES, themeOf, CHARACTERS, ITEMS, SPECIALS, DRIFT, NITRO_RULES, DRAFT, KARTS, SERIES, START, SPECIAL_GUARD, driftLevel, clamp } from "./race.js?v=94be3f5e";
import {
  createKart,
  animateKart,
  createWorld,
  createLobby,
  itemBoxField,
  coinField,
  makeBanana,
  makeShell,
  makeFireball,
  makeMeteor,
  makeTargetMark,
  updateBoxShimmer,
  kartMood,
  previewTransform,
  emote,
  setEnvironment,
  setKartFade,
  setKartSamples,
  setCompatibilityMode,
  NITRO,
  ATMOS,
  boostPad,
  springRig,
  trialGhost,
  coachLine,
  updateWorldFx,
  modelsIn,
} from "./art.js?v=94be3f5e";
import { frameSeconds, FramePace, Patience, ScreenPace, overRoad, portraitLane, createPost, createSprites, createSkids, LOOKS, GLOW, PUFF, STAR, CARD } from "./fx.js?v=94be3f5e";
import { EasyDrive } from "./easy-drive.js?v=94be3f5e";
import { KartAudio } from "./audio.js?v=94be3f5e";
import { bindTouchControls, CONTROLS, SLIDE_RANGES, SLIDE_DRIFT, startCue, gradeStart } from "./input.js?v=94be3f5e";
import { CHALLENGE_RACE, CHALLENGE_TIMES, challengeFromSearch, TrialRecorder, TRIAL_TARGETS, ghostKey, medalFor, MEDALS, deltaLabel, readGhost } from "./trial.js?v=94be3f5e";
import { SoftwareRenderer } from "./software-renderer.js?v=94be3f5e";
// A browser can keep the page of an earlier version for ten minutes. Such a page
// starts this file without waiting for the models, but it knows what to do when
// a module fails to load: fetch itself again, once.
if (!modelsIn()) throw new TypeError("Load failed: this page is older than its modules");
// Build id stamped by tools/stamp.mjs; shown in the pause and diagnostics dialogs so
// a tester can tell exactly which version is running.
const VERSION = document.querySelector('meta[name="paw-version"]')?.content || "dev";
const BUILD = document.querySelector('meta[name="paw-build"]')?.content || "dev";
document.documentElement.dataset.build = BUILD;
const $ = (id) => document.getElementById(id),
  show = (id, on) => $(id).classList.toggle("hidden", !on),
  KEY = "paw-kart-v1";
const defaults = {
  character: "gold",
  track: 0,
  difficulty: "normal",
  assist: true,
  autoGas: true,
  touchBrake: false,
  slideSteer: false,
  slideRange: 44,
  sameKart: false,
  autoDrift: matchMedia("(pointer:coarse)").matches,
  muted: false,
  volume: 0.45,
  musicLevel: 0.85,
  quality: "auto",
  reduced: matchMedia("(prefers-reduced-motion:reduce)").matches,
  records: {},
  races: 0,
  rules: "item", // 道具赛 (item) or 竞速赛 (speed)
  format: "single", // single, cup, solo time trial, or two-lap nitro rush
  guide: "auto",
  cup: 0, // CUPS index
  cups: {}, // best cup finish by cup, rules and class (trophies)
  kart: "classic", // kart body (车型), see KARTS
  specialsTotal: 0, // the "use your special" coaching stops after a few
  fx: true, // bloom, colour grade and the boost blur (v2.7)
  haptics: true, // vibration ticks, where the phone has them
};
let save = { ...defaults },
  stored = null;
try {
  const v = JSON.parse(localStorage.getItem(KEY) || "null");
  if (v && typeof v === "object") {
    stored = v;
    save = { ...defaults, ...v, records: v.records && typeof v.records === "object" && !Array.isArray(v.records) ? v.records : {} };
  }
} catch {}
if (!CHARACTERS.some((c) => c.id === save.character)) save.character = "gold";
save.track = Math.trunc(clamp(Number(save.track) || 0, 0, TRACKS.length - 1));
for (const key of ["volume", "musicLevel"]) {
  const n = save[key];
  save[key] = Number.isFinite(n) ? clamp(n, 0, 1) : defaults[key];
}
if (!DIFFICULTIES.includes(save.difficulty)) save.difficulty = "normal";
save.slideSteer = save.slideSteer === true;
if (!SLIDE_RANGES.includes(save.slideRange)) save.slideRange = defaults.slideRange;
// v2.7 and before kept one "mode": item race, speed race or (item) cup.
if (stored && typeof stored.mode === "string" && !("rules" in stored)) {
  save.rules = stored.mode === "speed" ? "speed" : "item";
  save.format = stored.mode === "cup" ? "cup" : "single";
}
delete save.mode;
save.sameKart = save.sameKart === true;
if (!["item", "speed"].includes(save.rules)) save.rules = "item";
if (!["single", "cup", "trial", "rush"].includes(save.format)) save.format = "single";
if (save.format === "trial" || save.format === "rush") save.rules = "speed";
if (!["auto", "coach", "off"].includes(save.guide)) save.guide = "auto";
save.cup = Math.trunc(clamp(Number(save.cup) || 0, 0, CUPS.length - 1));
if (!save.cups || typeof save.cups !== "object") save.cups = {};
if (!Object.hasOwn(KARTS, save.kart)) save.kart = "classic";
save.volume = clamp(Number(save.volume) || 0, 0, 1);
// Existing garages had every body and track available. Keep that entitlement.
save.openGarage = stored?.openGarage ?? !!stored;
save.races = Number.isSafeInteger(save.races) && save.races >= 0 ? save.races : 0;
save.trackLicense = Number.isInteger(save.trackLicense) ? clamp(save.trackLicense, 1, 5) : 1;
save.checkpoints = save.checkpoints && typeof save.checkpoints === "object" && !Array.isArray(save.checkpoints) ? save.checkpoints : {};
const tracks = TRACKS.map((_, i) => new Track(i));
const stars = tracks.map(trackStars);
const byStars = tracks.map((t) => t.index).sort((a, b) => stars[a] - stars[b]);
save.legacySeries = garageLegacy(stored);
const canDrive = id => racesLeft(KARTS[id], save) === 0;
if (!canDrive(save.kart)) save.kart = "classic";
const pendingGhosts = new Map();
let progressUnsaved = false;
// A toast is behind an open modal. Keep the result honest even if the
// failure began in the garage, and clear the warning after a good write.
const saveWarning = '<span class="save-warning" role="alert">进度未保存，刷新会丢失</span>';
function persist() {
  const recovering = progressUnsaved;
  try {
    localStorage.setItem(KEY, JSON.stringify(save));
    progressUnsaved = false;
  } catch {
    if (!progressUnsaved) notify("当前浏览器无法保存纪录，仍可正常游玩");
    progressUnsaved = true;
    return;
  }
  if (recovering) flushPendingGhosts();
}
let renderer;
try {
  renderer = new T.WebGLRenderer({
    canvas: $("scene"),
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
} catch {
  renderer = new SoftwareRenderer($("scene"));
}
document.documentElement.dataset.renderer = renderer.software ? "compatibility" : "webgl2";
setCompatibilityMode(renderer.software);
renderer.outputColorSpace = T.SRGBColorSpace;
// Khronos "neutral" tone mapping keeps colours as painted and only rolls off
// the highlights. (ACES, used up to v2.6 with lights bright enough to sit on
// its shoulder, washed the pastel scenery out.)
renderer.toneMapping = T.NeutralToneMapping;
renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = !renderer.software;
renderer.shadowMap.type = T.PCFSoftShadowMap;
const scene = new T.Scene();
scene.background = new T.Color(0xe3ede0);
scene.fog = new T.Fog(0xe3ede0, 150, 340);
// The nearest thing worth drawing is half a metre away. Every bit nearer costs
// depth precision far off, where trim on a wall would flicker through it.
const camera = new T.PerspectiveCamera(40, innerWidth / innerHeight, 0.5, 700);
// Garage lighting; each track brings its own (ATMOS in art.js). The garage
// takes a hint of the chosen track's time of day: warm for the sunset bay,
// cool for the night road.
const GARAGE = { sun: [0xfff2d7, 2.64], hemi: [0xfff7e5, 0x9db894, 1.12] },
  GARAGE_MOOD = [
    { sun: [0xfff2d7, 2.64], hemi: [0xfff7e5, 0x9db894, 1.12] },
    { sun: [0xffd2a6, 2.7], hemi: [0xffe6e0, 0xe2b49c, 1.08] },
    { sun: [0xd9e0ff, 2.53], hemi: [0xe2e6ff, 0x959fd6, 1.03] },
    { sun: [0xf2f6ff, 2.59], hemi: [0xeef4ff, 0xb7c7d8, 1.12] },
    { sun: [0xffe2b4, 2.7], hemi: [0xfff0dc, 0xd9ab78, 1.08] },
    { sun: [0xffe2b8, 2.47], hemi: [0xdeedeb, 0xa5b3a0, 1.08] },
    { sun: [0xffedc9, 2.42], hemi: [0xe3efde, 0xa1b395, 1.08] },
    { sun: [0xffd9ad, 2.47], hemi: [0xf2e0d4, 0xb7a08c, 1.08] },
    { sun: [0xe4eaff, 2.42], hemi: [0xdde7ff, 0x959bd3, 1.12] },
    { sun: [0xffd29b, 2.53], hemi: [0xffe9ce, 0xaf8a80, 1.12] },
    { sun: [0xddffff, 2.53], hemi: [0xc7f8ff, 0x80bfc5, 1.12] },
  ];
const hemi = new T.HemisphereLight(GARAGE.hemi[0], GARAGE.hemi[1], GARAGE.hemi[2]);
scene.add(hemi);
const sun = new T.DirectionalLight(GARAGE.sun[0], GARAGE.sun[1]);
sun.position.set(-20, 45, 25);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
// Cover the garage floor more densely with the same shadow map. Restore
// the full track frustum before the first countdown frame.
function shadowView(garage) {
  const camera = sun.shadow.camera, extent = garage ? 12 : 35;
  camera.left = camera.bottom = -extent;
  camera.right = camera.top = extent;
  camera.far = 150;
  camera.updateProjectionMatrix();
  sun.shadow.bias = garage ? -.00016 : -.0003;
  sun.shadow.normalBias = garage ? .019 : .04;
}
shadowView(true);
scene.add(sun, sun.target);
let env = { texture: null };
if (!renderer.software) {
  const pmrem = new T.PMREMGenerator(renderer);
  env = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.5;
  setEnvironment(env.texture); // glossy kart paint and chrome (v2.6)
  pmrem.dispose();
}
// Post-processing chain (null when the device cannot run it), sprite
// particles and tyre marks (v2.7, fx.js). The compatibility renderer has none.
// Only query the default framebuffer once, while no post target is bound.
const screenSamples = renderer.software ? 0 : renderer.getContext().getParameter(renderer.getContext().SAMPLES);
const post = createPost(renderer),
  sprites = renderer.software ? null : createSprites(),
  skids = renderer.software ? null : createSkids();
if (sprites) scene.add(sprites.group);
if (skids) scene.add(skids.mesh);
post?.look(LOOKS.garage);
let fxAuto = true, // cleared when the phone cannot keep the frame rate with it
  fxNext = true; // what fxAuto becomes at the next scene change (see settle())
// What the player can screenshot and send when something goes wrong
// (settings → 运行诊断).
const diag = { errors: 0, lastError: "", lost: 0, restored: 0, rebuilds: 0, deferred: 0, freed: 0, worst: 0, fps: 0, crashGuard: false };
// Crash guard: a mark is kept in storage while a race runs with the post
// chain on, and removed when the race ends or the page is left normally. If
// the page loads and finds it, the last session died mid-race (Safari
// reloads a tab whose GPU process gave up): this session starts with the
// chain off, and says so. The player can turn it back on in settings.
const CRASH_KEY = "paw-kart-crash";
const crash = {
  arm() {
    if (!fxOn()) return;
    try {
      localStorage.setItem(CRASH_KEY, "1");
    } catch {}
  },
  disarm() {
    try {
      localStorage.removeItem(CRASH_KEY);
    } catch {}
  },
  clear() {
    crash.disarm();
    diag.crashGuard = false;
  },
};
try {
  if (localStorage.getItem(CRASH_KEY)) {
    localStorage.removeItem(CRASH_KEY);
    diag.crashGuard = true;
    fxAuto = fxNext = false;
  }
} catch {}
const lobby = createLobby();
scene.add(lobby.group);
// Karts are kept between races, most recently used last. AI drivers ride a
// random body each race, so up to v2.7 the cache kept growing with every new
// combination (about 130 geometries a race, never freed: on a phone that
// ends in a lost WebGL context). It is now bounded: see trimKarts().
const kartCache = new Map(),
  KART_CACHE = 12;
function kart(key, kind, num, body = "classic") {
  key += "@" + body;
  let k = kartCache.get(key);
  if (k) kartCache.delete(key);
  else k = createKart(kind, num, body);
  kartCache.set(key, k);
  return k;
}
// GPU resources (geometries, textures) an object tree draws with. `owned`:
// leave out the textures of materials kept for the session (a track's road,
// ground and sky are painted once and reused by its next race).
function resourcesOf(root, into = new Set(), owned = false) {
  root.traverse((o) => {
    if (o.geometry) into.add(o.geometry);
    for (const m of [].concat(o.material || [])) {
      if (owned && m.userData?.cached) continue;
      for (const k in m) if (m[k]?.isTexture) into.add(m[k]);
      for (const k in m.uniforms || {}) if (m.uniforms[k]?.value?.isTexture) into.add(m.uniforms[k].value);
    }
  });
  return into;
}
// Frees what the given trees drew with, unless something still in use (the
// scene, a cached kart, a cached or shared resource) draws with it too.
function release(roots) {
  const keep = resourcesOf(scene);
  for (const k of kartCache.values()) resourcesOf(k, keep);
  let freed = 0;
  for (const root of roots)
    for (const r of resourcesOf(root, new Set(), true))
      if (!keep.has(r) && !r.userData?.shared && !r.userData?.cached && !r.isRenderTargetTexture) {
        keep.add(r);
        r.dispose();
        freed++;
      }
  diag.freed += freed;
  return freed;
}
// Drops the least recently used karts beyond KART_CACHE, never one in `inUse`.
function trimKarts(inUse) {
  const dropped = [];
  for (const [key, k] of kartCache) {
    if (kartCache.size - dropped.length <= KART_CACHE) break;
    if (inUse.has(k)) continue;
    dropped.push(key);
  }
  const gone = dropped.map((key) => {
    const k = kartCache.get(key);
    kartCache.delete(key);
    k.parent?.remove(k);
    return k;
  });
  if (gone.length) {
    release(gone);
    // (A driver's skeleton keeps its bones in a small texture of its own.)
    for (const k of gone) k.traverse((o) => o.isSkinnedMesh && o.skeleton?.dispose());
  }
}
const MORPH = {
  classic: "双喷口后移 · 主翼升起 · 两翼延展",
  thunder: "尾翼升起 · 侧刃弹出 · 鸭翼展开",
  jet: "后掠翼展开 · 火箭外推 · 涡轮全开",
  phantom: "车轮收起变悬浮 · X 翼展开",
  rally: "宽胎轮拱 · 散热片翻开 · 尾翼升起",
  enduro: "长尾扩散器 · 主翼抬升 · 副翼伸展",
  steam: "飞轮提速 · 排汽阀升起 · 双喷口推出",
  puff: "棉花糖云朵鼓起 · 糖果火箭推出 · 棒棒糖飞转",
};
const specNames = ["极速","加速","抓地","喷射时长","集气"];
const pct = n => (Math.round(n * 1000) / 10) + "%";
let focusKart = save.kart, reviewing = false;
function showSpec(id) {
  focusKart = id;
  const k = KARTS[id], left = racesLeft(k,save);
  $("picker-title").textContent = "我的车库 · " + Object.keys(KARTS).filter(canDrive).length + "/" + Object.keys(KARTS).length;
  $("spec-name").textContent = k.name + " · " + k.grade;
  $("spec-score").textContent = "综合 " + k.rating;
  $("spec-image").src = "./assets/garage/" + id + ".webp?v=" + BUILD;
  $("inspect-kart").setAttribute("aria-label", "查看" + k.name + "的 3D 变形和试喷");
  $("spec-stats").innerHTML = TUNING.map((key,i) => {
    const scale = k[key], width = clamp(50 + (scale - 1) * [1100,380,430,260,230][i],0,100);
    return '<div><span>' + specNames[i] + '</span><i><b style="width:' + width + '%"></b></i><em>' + pct(scale) + '</em></div>';
  }).join("");
  $("spec-status").textContent = left ? "预览 · 再完赛 " + left + " 场解锁　出赛用" + KARTS[save.kart].name :
    id === save.kart ? "已装备　五项数值以经典卡丁为 100%" : "已解锁　轻点下方车卡装备";
  for (const cell of $("karts").querySelectorAll("[data-spec]")) cell.classList.toggle("reading",cell.dataset.spec===id);
  for (const b of $("karts").querySelectorAll("[data-kart]")) {
    b.classList.toggle("inspected", b.dataset.kart === id);
    b.setAttribute("aria-current",String(b.dataset.kart === id));
  }
}
function compareEditions(series) {
  const models = Object.values(KARTS).filter(k => k.series === series);
  if (!models.length) return;
  const table = document.createElement("table");
  table.id = "edition-table";
  table.innerHTML = '<caption>同系对照 <span>经典卡丁为 100%</span></caption><thead><tr><th scope="col">性能</th>' +
    models.map(k => '<th scope="col" data-spec="' + k.id + '">' + k.grade + '</th>').join("") +
    '</tr></thead><tbody>' + TUNING.map((key,i) => '<tr><th scope="row">' + specNames[i] + '</th>' +
      models.map(k => '<td data-spec="' + k.id + '">' + pct(k[key]) + '</td>').join("") + '</tr>').join("") + '</tbody>';
  $("karts").append(table);
}
function rewardHTML(models) {
  if (!models.length) return "";
  const lines = models.map(k => '<button type="button" data-reward="' + k.id + '" aria-label="查看新车 ' + k.name + '">' +
    '<small>' + (k.edition === 1 ? "新车型系列" : "解锁" + k.grade) + '</small>' +
    '<strong>' + k.name + ' ↗</strong></button>');
  return '<div class="career-reward garage-rewards">' + lines.join("") + '</div>';
}
let selected = kart("hero-" + save.character, save.character, 1, save.kart);
lobby.group.add(selected);
selected.position.y = .027;
let orbit = -0.3, orbitSpeed = 0,
  drag = null, revealArc = null;
let world = null,
  race = null,
  raceGroup = null,
  cars = [],
  springRigs = [],
  recorder = null,
  personalBest = null,
  reference = null,
  guidance = null,
  ghostMesh = null,
  ghostPose = null,
  pickupMeshes = [],
  coinMeshes = [],
  boxField = null,
  coins = null,
  dynamicMeshes = new Map(),
  mode = "home",
  inChallenge = false,
  cup = null, // the cup being run: { index, round, scores }
  ended = false,
  clock = 0,
  last = performance.now(),
  accum = 0,
  uiTimer = 0,
  toastTimer = 0,
  toastHold = null,
  bannerTimer = 0,
  lastCount = 0,
  resumeTimer = 0,
  look = new T.Vector3(),
  cameraReady = false;
const keys = new Set(),
  touch = { left: false, right: false, drift: false, gas: false };
let easy = null, usedEasy = false, firstDrive = false;
let setupOpen = false, easyNext = false;
const firstGrid = { track: 0, format: "single", rules: "item", difficulty: "easy", sameKart: false };
let startTap = false; // a start press not yet seen by a physics step
let slideAxis = null; // null when released, 0 when held straight
// Drift tier colours (none / blue / orange / purple), as in Mario Kart.
const DRIFT_COLOURS = ["#fff1c9", "#7fdcff", "#ffa64a", "#f47be0"],
  DRIFT_SPARKS = [0xfff1c9, 0x7fdcff, 0xffa64a, 0xf47be0];
let lastRank = 0,
  lastPassCue = 0,
  lastWallTip = -99,
  wasIncoming = false,
  nitroTipShown = false,
  swapTipShown = false,
  progressDots = [],
  targetMarks = [],
  specialTargets = [], // racer ids the player's special would hit right now
  trails = [], // boost light trails from the player's rear corners
  ring = null, // boost ignition shock ring
  lastBoostCount = 0;
// Where the light trails leave the kart (body space): the rear corners.
const TRAIL_ANCHORS = [new T.Vector3(-.9, .29, -1.15), new T.Vector3(.9, .29, -1.15)],
  RING_ANCHOR = new T.Vector3(0, 0.62, -1.7);
// Specials that hit someone: their targets are marked before firing.
const ATTACK_SPECIALS = new Set(["bear", "nova", "mario"]);
const audio = new KartAudio();
audio.muted = save.muted;
audio.volume = save.volume;
audio.musicLevel = save.musicLevel;
const pace = new FramePace(),
  patience = new Patience(),
  screenPace = new ScreenPace();
let saving = false, // the phone itself holds 30 frames a second (see powerSaving())
  savingHint = false,
  cut = false, // the picture was lowered while the frames came at that very pace,
  dimmed = false; // and the effects were switched off with it
let lastPausePaint = -Infinity,
  adaptiveLow = false,
  lowNext = false; // what adaptiveLow becomes at the next scene change
const coarse = matchMedia("(pointer:coarse)").matches;
const touchLayout = () => coarse || innerWidth <= 900 || innerHeight <= 520;
// Render resolution (v2.6): adaptive, to stay smooth. It starts where V2.5
// sat (1.5x on phones, 1.8x on desktops; "精致" starts sharper), steps up by
// a quarter while frames keep coming on time, and steps down at once when
// frames start to drop, never climbing back past a level that dropped
// frames. Shadows go off only as a last resort (adaptiveLow, under 26 fps).
// (v2.7: with the post chain on, the resolution only steps down to 1.25x; if
// frames still drop there the chain is switched off and the resolution may
// climb back, since a sharp picture matters more than the glow.)
// v2.7.1: switching the post chain or the shadows changes the shader of
// every material in the scene, and a phone recompiles them all in one frame:
// the "freeze" of v2.7 (13 s of frames on the CPU renderer here, about a
// second or more on a phone). Mid-race those switches are now only booked
// (fxNext / lowNext) and the resolution drops to 1x at once instead; they
// take effect at the next race start or return to the garage (settle()),
// where the shaders are compiled during the countdown. With the chain on the
// resolution stays at or under 1.5x (fxMax), unless the player asks for the
// finest picture: up to 2.28.0 "精致" looked the same as "自动" on a phone.
const SCALE = { step: 0.25, min: 1, max: 2, fxFloor: 1.25, fxMax: 1.5 };
let renderScale = null,
  scaleCap = SCALE.max,
  scaleCalm = 0,
  scaleSettle = 0;
const intervals = [];
const scaleTop = () => Math.min(devicePixelRatio, fxOn() && save.quality !== "high" ? SCALE.fxMax : SCALE.max);
// "Smooth" graphics, chosen in the settings or reached on a slow phone.
const lean = () => save.quality === "low" || (save.quality === "auto" && adaptiveLow);
function quality() {
  const low = lean(),
    top = scaleTop();
  if (renderScale === null) renderScale = Math.min(top, save.quality === "high" ? 2 : coarse ? 1.5 : 1.8);
  renderScale = Math.max(Math.min(1, top), Math.min(renderScale, scaleCap, top));
  renderer.setPixelRatio(renderer.software ? 0.85 : low ? Math.min(devicePixelRatio, 1) : renderScale);
  renderer.shadowMap.enabled = !low && !renderer.software;
  scaleSettle = 30; // ignore the frames right after a change (buffer realloc)
  intervals.length = 0;
  patience.reset(); // the new picture has yet to prove itself
  resize();
}
// Called each 3 s of steady racing with the frame intervals seen.
function adaptScale() {
  if (renderer.software || save.quality === "low" || adaptiveLow || intervals.length < 120) return (intervals.length = 0);
  const sorted = [...intervals].sort((a, b) => a - b),
    expected = sorted[Math.floor(sorted.length * 0.25)],
    late = intervals.filter((x) => x > Math.max(expected * (saving ? 1.4 : 1.6), 0.022)).length / intervals.length,
    top = scaleTop();
  intervals.length = 0;
  diag.fps = Math.round(1 / Math.max(sorted[Math.floor(sorted.length / 2)], 1e-3)); // (median)
  const slow = patience.lower(late > 0.1 || expected > (saving ? 0.038 : 0.021));
  if (slow && expected > 0.029 && expected < 0.038) cut = true;
  if (slow && fxOn() && renderScale <= SCALE.fxFloor) {
    if (fxNext) lighten();
    else if (renderScale > SCALE.min) {
      renderScale = scaleCap = SCALE.min;
      quality();
    }
    scaleCalm = 0;
  } else if (slow && renderScale > SCALE.min) {
    // (From the finest picture straight back to the usual one.)
    scaleCap = fxOn() && renderScale > SCALE.fxMax ? SCALE.fxMax : Math.max(SCALE.min, renderScale - SCALE.step);
    renderScale = scaleCap;
    scaleCalm = 0;
    quality();
  } else if (late < 0.012 && expected < 0.0175 && renderScale + SCALE.step <= Math.min(scaleCap, top) + 1e-6) {
    if (++scaleCalm >= 2) {
      renderScale += SCALE.step;
      scaleCalm = 0;
      quality();
    }
  } else scaleCalm = 0;
}
// Frames drop with the post chain on: it goes at the next scene change; for
// the rest of this race the resolution drops to 1x (no shader changes now).
function lighten() {
  if (fxNext && fxOn()) {
    fxNext = false;
    dimmed = true;
  } else if (!lowNext && !adaptiveLow) lowNext = true;
  else return;
  diag.deferred++;
  renderScale = scaleCap = SCALE.min;
  scaleCalm = 0;
  quality();
}
// Applies the booked switches (fxNext / lowNext) where a stall does not
// matter: a race start (before the countdown's compile) or the garage.
function settle() {
  if (fxAuto === fxNext && adaptiveLow === lowNext) return;
  const was = fxOn();
  fxAuto = fxNext;
  adaptiveLow = lowNext;
  // Without the chain the resolution may climb back (to 1.5x at most).
  if (was && !fxOn()) scaleCap = Math.min(devicePixelRatio, 1.5);
  quality();
}
// Safari halves the frame rate in low power mode, whatever is drawn. What was
// taken off the picture to speed it up goes back on (the effects with the next
// scene), and the player hears once why it is not smoother.
function powerSaving() {
  saving = screenPace.capped;
  intervals.length = 0;
  patience.reset();
  savingHint = saving;
  if (!saving || !cut) return;
  cut = false;
  if (dimmed) fxNext = true;
  dimmed = false;
  scaleCap = SCALE.max;
  renderScale = null;
  repaintLobby = true;
  quality();
}
const SAVING_KEY = "paw-kart-30";
function hintSaving() {
  if (mode !== "home" || toastTimer > 0 || portrait.active || scout.active || $("dialog").open || $("lobby-picker").open) return;
  savingHint = false;
  try {
    if (sessionStorage.getItem(SAVING_KEY)) return;
    sessionStorage.setItem(SAVING_KEY, "1");
  } catch {}
  notify("系统把画面限制在每秒 30 帧，多半开着低电量模式。关掉会更顺滑", 5);
}
let lastSize = "";
function resize() {
  lastPausePaint = -Infinity;
  if (screenPace.held) screenPace.ask(); // the canvas is empty now: paint it first
  const size = innerWidth + "x" + innerHeight + "@" + (renderer.getPixelRatio?.() ?? renderer.ratio);
  if (size !== lastSize) diag.rebuilds++;
  lastSize = size;
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  syncPost();
}
// The post chain runs when the device supports it, the player has not
// turned it off, and the frame rate holds with it.
const fxOn = () => !!post && post.ok && fxAuto && save.fx !== false && save.quality !== "low" && !adaptiveLow;
const bufferSize = new T.Vector2();
function syncPost() {
  const on = fxOn();
  if (post) {
    if (on) {
      renderer.getDrawingBufferSize(bufferSize);
      post.setSize(bufferSize.x, bufferSize.y);
    } else post.dispose(); // frees its targets while it is off
  }
  const hdr = fxOn(); // (setSize may have found the device cannot do it)
  setKartSamples(hdr ? post.samples : screenSamples);
  sprites?.setGain(hdr ? 1.7 : 1);
  document.documentElement.dataset.fx = hdr ? "on" : !post || !post.ok ? "unsupported" : "off";
}
// Only a real rotation pauses the race. Safari and in-app browsers also fire
// resize when their toolbars slide in or out; V2 paused (and snapped the
// camera) on every one of those.
let landscape = innerWidth > innerHeight;
addEventListener("resize", () => {
  const now = innerWidth > innerHeight;
  if (now !== landscape && mode === "race") pause();
  landscape = now;
  resize();
});
quality();
// Haptic ticks where the browser has a vibration API (Android). iOS has
// none. (v2.7 toggled a hidden switch control on iOS for a system tick: it
// clicked and focused a form control in the middle of a race, and the trick
// reportedly stopped working in iOS 26.5. v2.7.1 removes it; the setting is
// only shown where vibration works.)
const canVibrate = typeof navigator.vibrate === "function";
let lastHaptic = 0;
function haptic(ms = 12) {
  if (!canVibrate || save.haptics === false) return;
  const now = performance.now();
  if (now - lastHaptic < 45) return;
  lastHaptic = now;
  try {
    navigator.vibrate(ms);
  } catch {}
}
function clearToast() {
  toastTimer = 0;
  toastHold = null;
  $("toast").classList.remove("show");
  $("toast").textContent = "";
}
function notify(text, seconds = 2.5, hold = null) {
  toastHold = hold;
  $("toast").textContent = text;
  // On a phone held upright the garage shows it above the race card.
  const card = mode === "home" && document.querySelector(".race-ticket:not(.hidden)")?.getBoundingClientRect();
  if (card?.height) $("toast").style.setProperty("--card", innerHeight - card.top + "px");
  $("toast").classList.add("show");
  toastTimer = seconds;
}
// A pass often follows a hit by just a few frames. Routine commentary
// can use a free slot but must never erase an action or a warning. Don't
// queue it either: a delayed "first place" could already be wrong.
function commentary(text, seconds) {
  if (!easy && toastTimer <= 0) notify(text, seconds);
}
function banner(text, sub = "", seconds = 2.1) {
  $("banner").classList.toggle("finish", race?.player.finish != null);
  $("banner").textContent = text;
  if (sub) {
    const s = document.createElement("small");
    s.textContent = sub;
    $("banner").append(s);
  }
  show("banner", true);
  bannerTimer = seconds;
}
// Best times per track, class and rules. Item races keep the original key,
// so records set before the speed race existed still count.
const recordKey = (track, rules, grid = save) => grid.format === "trial" ? "trial-" + track :
  (grid.sameKart ? "equal-" : "") + (grid.format === "rush" ? "rush-" : rules === "speed" ? "speed-" : "") + track + "-" + grid.difficulty;
const validTime = v => typeof v === "number" && Number.isFinite(v) && v > 0;
function trialBest(index) {
  const t = save.records["trial-" + index];
  return validTime(t) ? t : null;
}
// Write the career first. Keep at most one trace per course in this tab
// if storage is full. A newer time must never receive an older path.
function flushPendingGhosts() {
  if (progressUnsaved) return;
  for (const [index, ghost] of pendingGhosts) {
    if (ghost.time === trialBest(index)) {
      try {
        localStorage.setItem(ghostKey(tracks[index]), ghost.raw);
      } catch { continue; }
    }
    pendingGhosts.delete(index);
  }
}
function loadTrial(index) {
  const track = tracks[index];
  try {
    const raw = pendingGhosts.get(index)?.raw ?? localStorage.getItem(ghostKey(track));
    return readGhost(raw, track, trialBest(index));
  } catch { return null; }
}
// Prefetch only the selected course. Optional data is never in the start-up
// path, and a slow response from the previous race cannot reach a new one.
const demos = new Map();
function demo(index) {
  if (!demos.has(index)) {
    const track = tracks[index], controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8500);
    demos.set(index, fetch("./assets/lines/" + track.config.id + ".json?v=" + BUILD, { signal: controller.signal })
      .then(response => response.ok ? response.text() : "")
      .then(raw => {
        const t = JSON.parse(raw).time;
        return medalFor(index, t) === 0 ? readGhost(raw, track, t) : null;
      }).catch(() => null).then(trace => {
        clearTimeout(timeout);
        if (!trace) demos.delete(index);
        return trace;
      }));
  }
  return demos.get(index);
}
function showDemo(current) {
  demo(current.track.index).then(trace => {
    if (race !== current || ended) return;
    if (!trace) {
      notify("暂时无法加载示范，仍可独跑计时", 2);
      return;
    }
    reference = trace;
    ghostMesh = trialGhost();
    guidance = coachLine();
    raceGroup.add(ghostMesh, guidance.mesh);
    uiTimer = 1;
  });
}
function goalsHTML(index, best) {
  const target = medalFor(index, best);
  return TRIAL_TARGETS[index].map((seconds, i) =>
    '<div class="time-goal' + (target !== -1 && i >= target ? ' earned' : '') + '"><span>' + MEDALS[i] +
    (i === target ? ' ✓' : '') + '</span><b>' + timeText(seconds).slice(0,5) + '</b></div>').join("");
}
// Trophies: the best finish in a cup, by rules and class.
const cupKey = (index, rules = save.rules, difficulty = save.difficulty) => (save.sameKart ? "equal-" : "") + CUPS[index].id + "-" + rules + "-" + difficulty;
function checkpoint(index = save.cup) {
  const c = save.checkpoints[cupKey(index)];
  if (!c || !Number.isInteger(c.round) || c.round < 1 || c.round >= CUPS[index].tracks.length
    || !Array.isArray(c.scores) || c.scores.length !== 8 || !c.scores.every(n => Number.isSafeInteger(n) && n >= 0 && n <= c.round * 15)
    || !CHARACTERS.some(x => x.id === c.character) || !Object.prototype.hasOwnProperty.call(KARTS, c.kart)) return null;
  return c;
}
const TROPHY = ["", "🥇", "🥈", "🥉"];
// The class as shown: 50cc, 100cc, 150cc or 大师.
const CLASS_LABEL = { easy: "50cc", normal: "100cc", hard: "150cc", master: "大师" };
const classLabel = (d = save.difficulty) => CLASS_LABEL[d] || "100cc";
const ticks = time => Math.floor(time * 1000);
const timeText = t => formatTicks(ticks(t));
function formatTicks(value) {
  const m = Math.floor(value / 60000), s = Math.floor(value / 1000) % 60, ms = value % 1000;
  return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0") + "." + String(ms).padStart(3, "0");
}
function inputClear() {
  keys.clear();
  startTap = false;
  controls.clear(); // also clears the .pressed visuals
  for (const k in touch) touch[k] = false;
}
const groupOf = index => CUP_GROUPS.findIndex(group => group.routes.includes(index));
const cupLicense = index => CUPS[index].license ?? stars[CUPS[index].tracks[0]];
// A finished race at the current license earns the next star. Prefer
// staying in the chosen theme, even if the destination is several stars away.
function licenseTrack(index) {
  const level = save.trackLicense;
  return byStars.find(i => stars[i] === level && themeOf(i) === themeOf(index))
    ?? (level === 1 ? 33 : byStars.find(i => stars[i] === level));
}
const lastRoute = new Map();
const tourLabels = [
  "逐站加星", "缓弯练习", "峡谷对决", "一至五星", "港口出发", "起伏路段",
  "运河接力", "古城连弯", "冰原石林", "梯田爬坡", "全程五星",
];
const tourHints = [
  "从花田启程，逐站增加一星", "沙漠长弯，接冰雪和海湾缓弯",
  "两站四星热身，最后挑战冰晶峡谷", "一星起步，三星过渡，五星收官",
  "两站一星练手，古城收尾", "从牧场到冰原，练习过坡入弯",
  "运河接港区，最后冲上天顶中继站", "茶园热身，在钟楼连弯决胜",
  "穿过冰原和石林，终点在港区", "从梯田一路爬升，终点在月蚀引力井",
  "三站全五星，连续窄弯考验控车",
];
function cupSelector() {
  const group = groupOf(save.cup), tour = CUPS[save.cup], leg = checkpoint()?.round || 0;
  lastRoute.set(group, save.cup);
  for (const b of $("cup-groups").children) {
    const n = Number(b.dataset.division), on = group === n;
    b.setAttribute("aria-pressed",String(on));
    const resume = CUP_GROUPS[n].routes.some(i=>checkpoint(i));
    b.classList.toggle("has-progress",resume);
    b.setAttribute("aria-label", CUP_GROUPS[n].name + (resume ? "，有未完成赛程" : ""));
  }
  for (const b of $("cups").children) {
    const i = Number(b.dataset.cup), route = CUPS[i], active = i === save.cup;
    const pending = checkpoint(i), best = save.cups[cupKey(i)];
    const locked = !pending && !save.openGarage && cupLicense(i) > save.trackLicense;
    b.classList.toggle("hidden", groupOf(i) !== group);
    b.classList.toggle("unearned",locked);
    b.setAttribute("aria-pressed",String(active));
    b.style.order = CUP_GROUPS[group].routes.indexOf(i);
    b.querySelector(".trophy").textContent = TROPHY[best] || "";
    const note = pending ? "续 " + (pending.round + 1) + "/3" : locked ? "需 " + cupLicense(i) + " 星" : "";
    b.querySelector("small").textContent = note || tourLabels[i] || route.level;
    b.setAttribute("aria-label", route.name + " " + note + "，" + route.tracks.map(t=>TRACKS[t].name).join("、"));
  }
  const pending = checkpoint(), locked = !pending && !save.openGarage && cupLicense(save.cup)>save.trackLicense;
  const hint = tourHints[save.cup] ?? "太空出发，穿过矿山，潜入海底";
  const status = pending ? "续赛 · 已获 " + pending.scores[0] + " 分" : locked ? "需 " + cupLicense(save.cup) + " 星执照" : "三站积分赛";
  const legs = tour.tracks.map((i,n) => {
    const t = TRACKS[i], rating = stars[i];
    const stage = n < leg ? "已完成" : n === leg && pending ? "下一站" : "第 " + (n+1) + " 站";
    return `<li class="${n<leg ? 'complete' : n===leg && pending ? 'next' : ''}">
      <img width="79" height="42" decoding="async" alt="" src="./assets/courses/${i}.webp?v=${BUILD}">
      <div><small>${stage} · ${THEMES[t.theme].name}</small><strong>${t.name}</strong></div>
      <span aria-label="复杂度 ${rating} 星">${"★".repeat(rating)}<i>${"☆".repeat(5-rating)}</i></span></li>`;
  }).join("");
  $("cup-itinerary").innerHTML = `<div class="tour-caption"><strong>${tour.name}</strong><small>${status}</small></div><p>${hint}</p><ol>${legs}</ol>`;
}
function switchGroup(group) {
  if (groupOf(save.cup) === group) return;
  const routes = CUP_GROUPS[group].routes;
  save.cup = routes.find(i=>checkpoint(i)) ?? lastRoute.get(group) ?? routes[0];
  audio.cue("tap");
  updateHome();
}
// Only expand the preparation controls on request. This is transient UI
// state, independent of the saved race, the active grid and the picker.
function setupMenu(open) {
  setupOpen = open;
  document.body.classList.toggle("garage-expanded", open);
  $("garage-menu").setAttribute("aria-expanded", String(open));
  $("garage-menu").setAttribute("aria-label", open ? "收起菜单" : "菜单");
}
$("garage-menu").onclick = () => {
  if (mode !== "home" || firstDrive || reviewing) return;
  setupMenu(!setupOpen);
  // Only a locked event has different tickets in the two views.
  if ($("start").disabled) updateHome();
};
function updateHome() {
  document.querySelectorAll("[data-character]").forEach((b) => {
    const active = b.dataset.character === save.character;
    b.classList.toggle("active", active);
    b.setAttribute("aria-pressed", String(active));
  });
  const cupFormat = save.format === "cup",
    trial = save.format === "trial", rush = save.format === "rush",
    theme = themeOf(save.track);
  document.querySelectorAll("[data-track]").forEach((b) => {
    const track = Number(b.dataset.track);
    const active = track === save.track;
    const locked = !save.openGarage && stars[track] > save.trackLicense;
    b.classList.toggle("unearned", locked);
    b.querySelector("small").textContent = locked ? "需 " + stars[track] + " 星执照" : TRACKS[track].level + " · " + THEMES[themeOf(track)].time;
    if (trial && !locked) {
      const best = trialBest(track);
      const badge = MEDALS[medalFor(track, best)];
      b.querySelector("small").textContent = best ? (badge || "最佳") + " · " + timeText(best) :
        "金牌 " + timeText(TRIAL_TARGETS[track][0]).slice(0,5);
    }
    b.classList.toggle("active", active);
    b.setAttribute("aria-pressed", String(active));
    b.classList.toggle("hidden", Number(b.dataset.theme) !== theme);
  });
  document.querySelectorAll("[data-theme-tab]").forEach((b) => {
    const active = !cupFormat && Number(b.dataset.themeTab) === theme;
    b.classList.toggle("active", active);
    b.setAttribute("aria-selected", String(active));
  });
  $("format").value = cupFormat ? "cup" : "single";
  $("course-panel").classList.toggle("open-grid", !cupFormat);
  show("race-selects", !trial);
  show("same-kart", !trial);
  $("same-kart").setAttribute("aria-checked", String(save.sameKart));
  show("trial-options", trial);
  show("format-label", !rush);
  show("rush-note", rush);
  if (trial) {
    const best = trialBest(save.track);
    const golds = tracks.filter((_, i) => medalFor(i, trialBest(i)) === 0).length;
    setText("trial-count", "金牌 " + golds + " / " + tracks.length);
    $("ghost-toggle").value = save.guide;
    $("trial-goals").innerHTML = goalsHTML(save.track, best);
    const showingPB = save.guide === "auto" && !!loadTrial(save.track);
    const note = save.guide === "off" ? "独跑计时，仍会记录最佳路线。" :
      showingPB ? "与自己的影子比拼，负数代表领先。" :
      save.guide === "coach" ? "跟随青色箭头，练习金牌路线。" : "先跟金牌示范，完赛后追自己的影子。";
    if (save.guide !== "off" && !showingPB && (save.openGarage || stars[save.track] <= save.trackLicense)) demo(save.track);
    setText("trial-note", note);
  }
  show("themes", !cupFormat);
  show("tracks", !cupFormat);
  show("cup-select", cupFormat);
  show("cups", cupFormat);
  if (cupFormat) cupSelector();
  $("difficulty").value = save.difficulty;
  document.querySelectorAll("[data-kart]").forEach((b) => {
    const id = b.dataset.kart, locked = !canDrive(id);
    b.classList.toggle("locked", locked);
    const k = KARTS[id], active = id === save.kart;
    const status = locked ? "差 " + racesLeft(k,save) + " 场" : active ? "已装备" : "可选";
    b.querySelector(".kart-status").textContent = status;
    b.setAttribute("aria-label",k.name + "，" + k.grade + "，综合 " + k.rating + "，" + status + "，加速变形：" + MORPH[k.series]);
    b.classList.toggle("active", active);
    b.setAttribute("aria-pressed", String(active));
  });
  const c = CHARACTERS.find((x) => x.id === save.character),
    body = KARTS[save.kart];
  $("driver-name").textContent = c.name;
  $("driver-tag").textContent = body.name + " · " + body.grade;
  // The garage remembers the last tab while the same dialog shows courses.
  if ($("lobby-picker").open && $("lobby-picker").classList.contains("kart-mode")) showSpec(focusKart);
  $("garage-selection").textContent = c.name + " / " + KARTS[save.kart].name;
  const {top, sprint, grip} = straightSpec(c, body);
  $("driver-stats").innerHTML = [
    ["极速",top.toFixed(1),"km/h"],["0–100",sprint.toFixed(2),"秒"],["抓地",pct(grip),""],
  ].map(([label, value, unit]) => '<div><span>'+label+'</span><b>'+value+'</b><small>'+unit+'</small></div>').join("");
  const skill = SPECIALS[c.id];
  setText("move-name", "道具赛 · " + skill.name);
  setText("move-guard", "护体 " + (SPECIAL_GUARD[c.id] ?? SPECIAL_GUARD.base) + " 秒");
  setText("move-use", skill.desc);
  document.querySelectorAll("[data-rules], [data-event]").forEach((x) => {
    const on = trial || rush ? x.dataset.event === save.format : x.dataset.rules === save.rules;
    x.classList.toggle("active", on);
    x.setAttribute("aria-pressed", String(on));
  });
  const speed = save.rules === "speed",
    cupNow = CUPS[save.cup],
    trophy = save.cups[cupKey(save.cup)];
  const pending = cupFormat && checkpoint();
  setText("entry-detail", save.sameKart
    ? "8 人同开" + KARTS[pending?.kart || save.kart].name
    : "对手按难度选车");
  const eventTrack = cupFormat ? cupNow.tracks[pending?.round ?? 0] : save.track;
  $("ticket-type").textContent = cupFormat ? CUP_GROUPS[groupOf(save.cup)].name + " / 三站杯赛" : THEMES[themeOf(eventTrack)].name + " / 单场";
  $("ticket-name").textContent = cupFormat ? cupNow.name : TRACKS[eventTrack].name;
  const rating = cupFormat ? cupNow.tracks.map(i => stars[i]).join("→") + " 星" : stars[eventTrack] + " 星赛道";
  $("ticket-class").textContent = (speed ? "竞速赛" : "道具赛") + " · " + classLabel() + " · " + rating;
  if (trial || rush) {
    setText("ticket-type", THEMES[themeOf(eventTrack)].name + (trial ? " / 单人计时" : " / 氮气冲刺"));
    setText("ticket-class", (trial ? "三圈 · 挑战个人最佳" : "两圈 · " + classLabel()) + " · " + rating);
  }
  if (!trial && save.sameKart) $("ticket-type").textContent += " · 同款";
  const route = $("tracks").querySelector('[data-track="' + eventTrack + '"] svg');
  if (route && $("ticket-map").dataset.previewTrack !== String(eventTrack)) {
    $("ticket-map").replaceChildren(route.cloneNode(true));
    $("ticket-map").style.backgroundImage = `url("./assets/courses/${eventTrack}.webp?v=${BUILD}")`;
    $("ticket-map").dataset.previewTrack = eventTrack;
  }
  $("start-copy").textContent = cupFormat ? "开始杯赛" : "开始比赛";
  if (trial || rush) setText("start-copy", trial ? "开始计时赛" : "开始氮气冲刺");
  $("start").classList.toggle("continuing", !!pending);
  if (pending) $("start-copy").textContent = "继续" + cupNow.name + " · 第 " + (pending.round + 1) + "/3 站";
  const requiredStars = cupFormat ? cupLicense(save.cup) : stars[save.track];
  const locked = !pending && !save.openGarage && requiredStars > save.trackLicense;
  $("start").disabled = locked;
  show("start", !locked);
  const paired = !locked && !cupFormat && !trial;
  $("starts").classList.toggle("paired", paired);
  $("easy-start").disabled = !paired;
  show("easy-start", paired);
  if (!paired) easyNext = false;
  $("easy-start").setAttribute("aria-checked", String(easyNext));
  show("license-route", locked);
  const rec = save.records[recordKey(save.track, save.rules)];
  $("record").textContent = cupFormat
    ? trophy
      ? "最好成绩 " + TROPHY[trophy] + " 第 " + trophy + " 名 · " + classLabel() + (speed ? " 竞速" : " 道具")
      : cupNow.tracks.map((i) => TRACKS[i].name).join(" · ")
    : rec
      ? (speed ? "竞速最佳 " : "个人最佳 ") + timeText(rec)
      : speed
        ? "没有道具 · 漂移攒氮气 · 拼技术"
        : "三圈决胜 · 约 90 秒一局";
  if (!cupFormat && !rec) $("record").textContent = TRACKS[save.track].desc;
  if (pending) $("record").textContent = CHARACTERS.find(c => c.id === pending.character).name + " · " + KARTS[pending.kart].name + " · " + pending.scores[0] + " 分 · 下一站 " + TRACKS[cupNow.tracks[pending.round]].name;
  if (trial) setText("record", trialBest(save.track)
    ? (MEDALS[medalFor(save.track,rec)] || "个人最佳") + " · " + timeText(rec) + (save.guide === "auto" && loadTrial(save.track) ? " · 追赶影子" : save.guide === "coach" ? " · 金牌示范" : "")
    : "无对手碰撞 · 金牌目标 " + timeText(TRIAL_TARGETS[save.track][0]).slice(0,5));
  if (rush) setText("record", rec ? "冲刺最佳 " + timeText(rec) : "全员自动补气 · 漂移额外集气");
  if (paired) {
    const assisted = save.records["easy-" + recordKey(save.track, save.rules)];
    if (validTime(assisted)) {
      setText("record", "轻松最佳 " + timeText(assisted) + (rec ? " · 标准 " + timeText(rec) : ""));
    } else if (!rec) setText("record", "轻松模式自动加速、漂移和" + (speed ? "喷氮气" : "使用道具"));
  }
  const suggest = $("license-route");
  suggest.onclick = null;
  let gridTrack = eventTrack, gridTitle = $("ticket-name").textContent;
  if (locked) {
    const level = save.trackLicense;
    // A uniform expedition keeps cup rules and always opens at this level.
    const next = cupFormat
      ? CUPS.findIndex((c,i) => cupLicense(i) === level && c.tracks.every(t => stars[t] === level))
      : licenseTrack(eventTrack);
    const title = cupFormat ? CUPS[next].name : TRACKS[next].name;
    if (!setupOpen) {
      gridTrack = cupFormat ? CUPS[next].tracks[0] : next;
      gridTitle = title;
    }
    suggest.firstElementChild.textContent = setupOpen ? "改选 " + level + " 星 · " + title : "开始比赛";
    suggest.lastElementChild.textContent = setupOpen ? "↺" : "⟶";
    suggest.setAttribute("aria-describedby", setupOpen ? "record" : "grid-preview");
    $("record").textContent = "当前执照 " + level + " 星 · 完赛升至 " + (level + 1) + " 星 · 目标 " + requiredStars + " 星";
    suggest.onclick = () => {
      if (cupFormat) save.cup = next;
      else save.track = next;
      audio.cue("tap");
      updateHome();
      if (setupOpen) $("start").focus({ preventScroll: true });
      else $("start").click();
    };
  }
  updateSoundButton();
  // The home preview is a label, never another button. A locked selection
  // stays in the picker until the suggested race is actually accepted.
  setText("grid-title", gridTitle);
  const kind = trial ? "计时赛" : rush ? "氮气冲刺" : speed ? "竞速赛" : "道具赛";
  setText("grid-info", [
    locked ? "执照推荐" : cupFormat ? "杯赛" : stars[gridTrack] + " 星",
    kind, trial ? "三圈" : classLabel(), !trial && save.sameKart ? "同款" : "", easyNext ? "轻松驾驶" : "",
  ].filter(Boolean).join(" · "));
  if ($("grid-photo").dataset.preview !== String(gridTrack)) {
    $("grid-photo").dataset.preview = gridTrack;
    $("grid-photo").style.backgroundImage = `url("./assets/courses/${gridTrack}.webp?v=${BUILD}")`;
  }
  lightGarage(themeOf(firstDrive ? firstGrid.track : gridTrack));
  persist();
}
// A route preview only borrows the scene. Restore its lighting without
// rebuilding the opener's controls, scrolling them or writing the career.
function lightGarage(look) {
  scene.background.set(0x87d4e6);
  scene.fog.color.copy(scene.background);
  if (mode === "home") {
    lobby.view.select(THEMES[look].id);
    const mood = GARAGE_MOOD[look];
    sun.color.set(mood.sun[0]);
    sun.intensity = mood.sun[1];
    hemi.color.set(mood.hemi[0]);
    hemi.groundColor.set(mood.hemi[1]);
    hemi.intensity = mood.hemi[2];
  }
}
let previewOnClose = false;
function chooseKart(id) {
  if (mode !== "home" || !KARTS[id]) return;
  showSpec(id);
  if (!canDrive(id)) {
    previewOnClose = false;
    audio.cue("tap");
    return;
  }
  save.kart = id;
  refreshDisplayKart();
  previewOnClose = true;
  notify("⚡ 加速变形：" + MORPH[KARTS[id].series], 2.4);
  updateHome();
}
// Garage tabs: drivers (车手) or kart bodies (车型).
function garageTab(tab) {
  document.querySelectorAll("[data-tab]").forEach((b) => {
    const on = b.dataset.tab === tab;
    b.classList.toggle("active", on);
    b.setAttribute("aria-pressed", String(on));
  });
  show("characters", tab === "characters");
  show("karts", tab === "karts");
  show("series-filter", tab === "karts");
  $("garage-panel").classList.toggle("bodies", tab === "karts");
  $("lobby-picker").classList.toggle("kart-mode",tab === "karts");
  $("lobby-picker").scrollTop = 0;
  if (tab === "karts") showSpec(focusKart);
  else $("picker-title").textContent = "我的车库";
  if (tab === "characters") {
    const card = $("characters").querySelector(".active");
    if (card) $("characters").scrollTop = Math.max(0, card.offsetTop - $("characters").offsetTop - 3);
  }
  // Warm the whole row of liveries on first opening, never during startup.
  for (const img of $(tab).querySelectorAll("img")) img.loading = "eager";
}
function chooseCharacter(id) {
  if (mode !== "home") return;
  save.character = id;
  refreshDisplayKart();
  updateHome();
}
function refreshDisplayKart(id = save.kart, matchPose = false, character = save.character) {
  const old = selected.userData.vis;
  if (!matchPose) cancelShowcase();
  lobby.group.remove(selected);
  selected = kart("hero-" + character, character, 1, id);
  selected.position.set(0, .027, 0);
  lobby.group.add(selected);
  trimKarts(new Set([selected]));
  if (matchPose) {
    // Keep the same view, animation phase and firing sound. The parts, rigs
    // and materials themselves must stay with their respective models.
    const pose = selected.userData.vis;
    for (const key of ["preview", "previewSpan", "idleTime", "morph", "morphV", "nitro", "active",
      "boostCount", "big", "kind", "jetAge", "kick"]) pose[key] = old[key];
    old.preview = 0;
  } else orbit = -0.3;
  orbitSpeed = 0;
  audio.cue("tap");
}
// Explicit test firing. Only ease to the nearer rear three-quarter view.
// A drag takes over at the pose on screen and never fights the camera.
function cancelShowcase() {
  if (revealArc) orbit = revealArc.start;
  revealArc = null;
  $("test-boost").classList.remove("firing");
  selected.userData.vis.preview = 0;
}
function testBoost() {
  if (mode !== "home" || $("lobby-picker").open || drag) return;
  const start = revealArc?.start ?? orbit;
  const delta = Math.atan2(Math.sin(.54-start),Math.cos(.54-start));
  const target = Math.abs(delta) < 2.53 ? start+delta-(delta>=0 ? 2.55 : -2.55) : start;
  revealArc = { start, from:orbit, target, elapsed:0, sound:false, firing:false };
  orbitSpeed = 0;
  $("test-boost").classList.add("firing");
  previewTransform(selected, 2.94);
}
$("test-boost").onclick = testBoost;
// The 3D comparison is read-only, including when a sibling is already owned.
function reviewEdition(id) {
  if (focusKart !== id) {
    focusKart = id;
    refreshDisplayKart(id, true);
  }
  const k = KARTS[id], left = racesLeft(k,save);
  $("review-name").textContent = k.name;
  $("review-lock").textContent = left ? "仅预览 · 差 " + left + " 场解锁" :
    id === save.kart ? "当前已装备" : "已解锁 · 回车库装备";
  for (const b of $("review-editions").children)
    b.setAttribute("aria-pressed", String(b.dataset.reviewKart === id));
}
$("inspect-kart").onclick = () => {
  reviewing = true;
  if (focusKart !== save.kart) refreshDisplayKart(focusKart);
  $("lobby").classList.add("reviewing");
  show("garage-menu", false);
  show("review-ticket",true);
  const family = KARTS[focusKart].series;
  $("review-editions").replaceChildren(...Object.values(KARTS).filter(k => k.series === family).map(k => {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.reviewKart = k.id;
    b.innerHTML = k.grade + "<b>" + k.rating + "</b>";
    b.setAttribute("aria-label", "预览" + k.name + "，" + k.grade + "，综合 " + k.rating);
    b.onclick = () => reviewEdition(k.id);
    return b;
  }));
  reviewEdition(focusKart);
  previewOnClose = true;
  $("lobby-picker").close();
  $("review-editions").querySelector('[aria-pressed="true"]').focus({preventScroll:true});
};
$("review-return").onclick = () => openPicker("garage");
function openPicker(panel) {
  setupMenu(true);
  if (reviewing) {
    reviewing = false;
    $("lobby").classList.remove("reviewing");
    show("garage-menu", true);
    show("review-ticket",false);
    refreshDisplayKart();
  }
  $("lobby-picker").classList.toggle("garage-mode",panel === "garage");
  $("lobby-picker").classList.toggle("kart-mode",panel === "garage" && $("garage-panel").classList.contains("bodies"));
  cancelShowcase();
  const course = panel === "course";
  show("course-panel", course);
  show("garage-panel", !course);
  $("picker-title").textContent = course ? "赛道与规则" : "我的车库";
  orbitSpeed = 0;
  $("lobby-picker").classList.toggle("still", save.reduced);
  $("lobby-picker").showModal();
  $("lobby-picker").scrollTop = 0;
  updateHome();
  audio.cue("tap");
}
$("lobby-picker").addEventListener("close", () => {
  if (!previewOnClose) return;
  previewOnClose = false;
  if (mode !== "home") return;
  testBoost();
});
$("open-course").onclick = () => openPicker("course");
$("open-garage").onclick = () => openPicker("garage");
$("picker-done").onclick = () => { audio.cue("tap"); $("lobby-picker").close(); };
$("lobby-picker").addEventListener("click", e => {
  if (e.target !== $("lobby-picker")) return;
  const r = $("lobby-picker").getBoundingClientRect();
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) $("lobby-picker").close();
});
function buildMenu() {
  $("characters").innerHTML = CHARACTERS.map(
    (c) =>
      '<button class="character-card" data-character="' +
      c.id +
      '" aria-label="选择' +
      c.name +
      '"><img alt="' +
      c.name +
      '的 3D 赛车"><b>' +
      c.name +
      "</b><small>" +
      c.tag +
      "</small></button>",
  ).join("");
  // Track outlines (shared by the track cards and the cup cards).
  const outline = (i, w = 85, h = 33, ox = 7, oy = 4) => {
    const pts = tracks[i].points.filter((_, j) => j % 30 === 0),
      xs = pts.map((p) => p.x),
      zs = pts.map((p) => p.z),
      minX = Math.min(...xs),
      minZ = Math.min(...zs),
      sx = Math.max(...xs) - minX,
      sz = Math.max(...zs) - minZ,
      k = Math.min(w / sx, h / sz),
      dx = ox + (w - sx * k) / 2,
      dz = oy + (h - sz * k) / 2;
    return pts.map((p, j) => (j ? "L" : "M") + ((p.x - minX) * k + dx).toFixed(1) + "," + ((p.z - minZ) * k + dz).toFixed(1)).join(" ") + "Z";
  };
  const scenery = i => `<img loading="lazy" decoding="async" alt="" class="course-photo" src="./assets/courses/${i}.webp?v=${BUILD}">`;
  $("themes").innerHTML =
    [8,9,10,0,1,2,3,4,5,6,7].map(i => {
        const th=THEMES[i];
        return '<button role="tab" data-theme-tab="' + i + '" aria-selected="false" aria-label="' + th.name + "主题，" + th.time + '">' + th.icon + "<span>" + th.name.slice(-2) + "</span></button>";
    }).join("");
  $("tracks").innerHTML = byStars.map(
    (i) => {
      const t = TRACKS[i], rating = stars[i],
        metres = Math.round(tracks[i].length), plates = springCourse(tracks[i]).length;
      return '<button class="track-card" data-track="' +
      i +
      '" data-theme="' +
      t.theme +
      '" aria-label="选择' +
      t.name + "，复杂度 " + rating + " / 5 星，每圈 " + metres + " 米，弹板 " + plates + " 块。" + t.desc + '"><span class="course-view">'  + scenery(i) + '<svg viewBox="0 0 100 42"><path d="' +
      outline(i) +
      '" fill="none" stroke="' +
      t.accent +
      '" stroke-width="3.5" stroke-linecap="round"/></svg><span class="plate-count">弹板 ×' + plates + '</span></span><b>' +
      t.name +
      '</b><span class="track-data" aria-hidden="true"><span class="stars">' + "★".repeat(rating) + "<i>" + "☆".repeat(5 - rating) +
      '</i></span><span>' + metres + ' m</span></span><small>' +
      t.level +
      " · " +
      THEMES[t.theme].time +
      "</small></button>";
    },
  ).join("");
  $("cup-groups").innerHTML = CUP_GROUPS.map((g,i) =>
    `<button data-division="${i}" aria-pressed="false">${g.name}</button>`).join("");
  for (const b of $("cup-groups").children) b.onclick = () => switchGroup(Number(b.dataset.division));
  $("cups").innerHTML = CUPS.map((c,i) =>
    `<button data-cup="${i}"><b>${groupOf(i) === 3 ? c.license + '★' : c.name}</b><span class="trophy"></span><small></small></button>`
  ).join("");
  // Kart cards in series order; each series opens with its label.
  const picker = $("series-select");
  picker.add(new Option("全部 · " + Object.keys(KARTS).length, "all"));
  for (const tier of GARAGE_TIERS) {
    const series = SERIES.find(s => s.id === tier.series);
    const count = Object.values(KARTS).filter(k => k.series === series.id).length;
    picker.add(new Option(series.name + " · " + count, series.id));
  }
  picker.onchange = () => {
    $("edition-table")?.remove();
    for (const card of $("karts").children) {
      const series = card.dataset.series || KARTS[card.dataset.kart].series;
      card.classList.toggle("hidden", picker.value !== "all" && picker.value !== series);
    }
    if (picker.value !== "all") compareEditions(picker.value);
    $("karts").scrollTop = 0;
    const current = KARTS[save.kart];
    showSpec(picker.value === "all" || current.series === picker.value ? save.kart : picker.value);
  };
  $("karts").innerHTML = SERIES.map((s,i) => {
    const models = Object.values(KARTS).filter(k => k.series === s.id);
    const head = '<div class="series-label" data-series="' + s.id + '"><b>' + s.name + '</b><small>' + s.tag +
      '</small><span>车系 ' + (i+1) + ' / ' + SERIES.length + '</span></div>';
    return head + models.map(k => {
      const shortName = k.name.split("·")[1] || "原型";
      return '<button class="character-card kart-card" data-kart="' + k.id + '" data-edition="' + k.edition +
        '"><span class="grade">' + k.grade + '</span><img alt="' + k.name + '"><b>' + shortName +
        '</b><span class="rating">' + k.rating + '</span><small class="kart-status"></small></button>';
    }).join("");
  }).join("");
  document
    .querySelectorAll("[data-character]")
    .forEach((b) => (b.onclick = () => chooseCharacter(b.dataset.character)));
  document.querySelectorAll("[data-kart]").forEach((b) => (b.onclick = () => chooseKart(b.dataset.kart)));
  document.querySelectorAll("[data-tab]").forEach(
    (b) =>
      (b.onclick = () => {
        audio.cue("tap");
        garageTab(b.dataset.tab);
      }),
  );
  document.querySelectorAll("[data-track]").forEach(
    (b) =>
      (b.onclick = () => {
        save.track = Number(b.dataset.track);
        audio.cue("tap");
        updateHome();
      }),
  );
  // A theme tab shows its tracks and picks the first (or keeps the current
  // track if it is in that theme).
  document.querySelectorAll("[data-theme-tab]").forEach(
    (b) =>
      (b.onclick = () => {
        const theme = Number(b.dataset.themeTab);
        if (themeOf(save.track) !== theme) save.track = byStars.find(i => TRACKS[i].theme === theme);
        if (save.format === "cup") save.format = "single";
        audio.cue("tap");
        updateHome();
      }),
  );
  $("format").onchange = () => {
    save.format = $("format").value;
    audio.cue("tap");
    updateHome();
  };
  document.querySelectorAll("[data-cup]").forEach(
    (b) =>
      (b.onclick = () => {
        save.cup = Number(b.dataset.cup);
        audio.cue("tap");
        updateHome();
      }),
  );
  $("ghost-toggle").onchange = () => {
    save.guide = $("ghost-toggle").value;
    audio.cue("tap");
    updateHome();
  };
  document.querySelectorAll("[data-rules], [data-event]").forEach(
    (b) =>
      (b.onclick = () => {
        if (b.dataset.event) save.format = b.dataset.event;
        else if (save.format === "trial" || save.format === "rush") save.format = "single";
        save.rules = b.dataset.rules || "speed";
        audio.cue("tap");
        updateHome();
      }),
  );
  $("same-kart").onclick = () => {
    save.sameKart = !save.sameKart;
    audio.cue("tap");
    updateHome();
  };
  $("difficulty").onchange = () => {
    save.difficulty = $("difficulty").value;
    updateHome();
  };
  for (const b of document.querySelectorAll("[data-character], [data-kart]")) {
    b.querySelector("img").loading = "lazy";
    b.querySelector("img").decoding = "async";
    b.querySelector("img").src = "./assets/garage/" + (b.dataset.character || b.dataset.kart) + ".webp?v=" + BUILD;
  }
  lobby.group.add(selected);
  quality();
  updateHome();
}
buildMenu();
// Particles. With WebGL they are camera-facing sprites (fx.js): sparks that
// glow and streak with their motion, sparkles, smoke and confetti. The
// compatibility renderer keeps small spheres.
const particles = [],
  particleGeo = new T.SphereGeometry(1, 6, 4),
  particleMat = new T.MeshBasicMaterial({ vertexColors: false });
const particleMesh = new T.InstancedMesh(particleGeo, particleMat, 140);
particleMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
particleMesh.frustumCulled = false;
if (!sprites) scene.add(particleMesh);
particleMesh.count = 0;
const dummy = new T.Object3D(),
  color = new T.Color();
// Particles spawned from a moving kart inherit its velocity (`carry`) and
// then slow down with air drag. V2 left them standing in world space, so at
// race speed they shot back past the chase camera as large blobs.
function burst(position, n = 15, col = 0xffdd88, carry = null) {
  if (sprites) {
    for (let i = 0; i < n; i++) {
      const star = i % 3 === 0;
      sprites.add(
        star ? STAR : GLOW,
        position.x,
        position.y,
        position.z,
        (Math.random() - 0.5) * 7 + (carry?.x || 0),
        2 + Math.random() * 6 + (carry?.y || 0),
        (Math.random() - 0.5) * 7 + (carry?.z || 0),
        0.5 + Math.random() * 0.6,
        (star ? 0.42 : 0.24) + Math.random() * 0.26,
        col,
        1,
        0,
        2.2,
        10,
        star ? 0 : 0.016,
        star ? 4 + Math.random() * 4 : 0,
      );
    }
    return;
  }
  for (let i = 0; i < n && particles.length < 140; i++) {
    const v = new T.Vector3((Math.random() - 0.5) * 7, 2 + Math.random() * 6, (Math.random() - 0.5) * 7);
    if (carry) v.add(carry);
    particles.push({
      p: position.clone(),
      v,
      life: 0.5 + Math.random() * 0.6,
      max: 1,
      size: 0.06 + Math.random() * 0.11,
      color: col,
    });
  }
}
// Smoke and dust: soft puffs that swell, rise a little and thin out.
function puff(at, colour, alpha, size, carry, lift = 1.2) {
  if (!sprites) return;
  sprites.add(
    PUFF,
    at.x + (Math.random() - 0.5) * 0.3,
    at.y,
    at.z + (Math.random() - 0.5) * 0.3,
    (carry?.x || 0) + (Math.random() - 0.5) * 1.2,
    lift * (0.4 + Math.random() * 0.8),
    (carry?.z || 0) + (Math.random() - 0.5) * 1.2,
    0.45 + Math.random() * 0.35,
    size * (0.7 + Math.random() * 0.5),
    colour,
    alpha,
    size * 2.6,
    3.2,
    -0.6,
    0,
    0,
    0.12,
  );
}
// Paper confetti: flat cards in every colour that tumble as they fall.
const CONFETTI = [0xff6b6b, 0xffd166, 0x6bd6ff, 0x8affb0, 0xd38bff, 0xffffff];
function confetti(at, carry, n = 70, spread = 11) {
  if (!sprites) return burst(at, n, 0xffdc7b, carry);
  for (let i = 0; i < n; i++)
    sprites.add(
      CARD,
      at.x,
      at.y,
      at.z,
      (Math.random() - 0.5) * spread + (carry?.x || 0) * 0.6,
      4 + Math.random() * 8,
      (Math.random() - 0.5) * spread + (carry?.z || 0) * 0.6,
      1.7 + Math.random() * 1.3,
      0.17 + Math.random() * 0.12,
      CONFETTI[i % CONFETTI.length],
      1,
      0,
      1.3,
      7,
      0,
      5 + Math.random() * 6,
    );
}
function kartVelocity(r) {
  const s = race.track.sample(r.distance);
  return s.t.clone().multiplyScalar(r.speed * 0.92);
}
// Item-box shards: little rainbow cubes that fly apart and tumble when a box
// is taken (the "you got it" moment), carried along with the kart.
const shards = [],
  shardMesh = new T.InstancedMesh(
    new T.BoxGeometry(0.3, 0.3, 0.3),
    new T.MeshStandardMaterial({ roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.85 }),
    120,
  ),
  shardColour = new T.Color(),
  shardQ = new T.Quaternion(),
  shardAxis = new T.Vector3();
shardMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
shardMesh.frustumCulled = false;
shardMesh.count = 0;
scene.add(shardMesh);
function shatter(at, n, carry = null) {
  for (let i = 0; i < n && shards.length < 120; i++) {
    const v = new T.Vector3((Math.random() - 0.5) * 9, 3 + Math.random() * 6, (Math.random() - 0.5) * 9);
    if (carry) v.addScaledVector(carry, 0.85);
    shards.push({
      p: at.clone(),
      v,
      axis: new T.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
      spin: 6 + Math.random() * 10,
      angle: 0,
      life: 0.7 + Math.random() * 0.4,
      hue: Math.random(),
    });
  }
}
function shardUpdate(dt) {
  const drag = Math.exp(-dt * 1.6);
  for (let i = shards.length - 1; i >= 0; i--) {
    const s = shards[i];
    s.life -= dt;
    if (s.life <= 0) {
      shards.splice(i, 1);
      continue;
    }
    s.v.multiplyScalar(drag);
    s.v.y -= dt * 14;
    s.p.addScaledVector(s.v, dt);
    s.angle += s.spin * dt;
  }
  shards.forEach((s, i) => {
    dummy.position.copy(s.p);
    dummy.quaternion.copy(shardQ.setFromAxisAngle(shardAxis.copy(s.axis), s.angle));
    const lens = clamp((s.p.distanceTo(camera.position) - 2.5) / 3, 0, 1);
    dummy.scale.setScalar(Math.min(1, s.life * 2.5) * lens);
    dummy.updateMatrix();
    shardMesh.setMatrixAt(i, dummy.matrix);
    shardMesh.setColorAt(i, shardColour.setHSL((s.hue + clock * 0.3) % 1, 0.8, 0.65));
  });
  dummy.quaternion.identity();
  shardMesh.count = shards.length;
  shardMesh.instanceMatrix.needsUpdate = true;
  if (shardMesh.instanceColor) shardMesh.instanceColor.needsUpdate = true;
}
// Special cut-in, KartRider style: the driver's name and the move slide in.
const cutInEl = document.createElement("div");
cutInEl.id = "cutin";
cutInEl.setAttribute("aria-hidden", "true");
document.body.append(cutInEl);
function cutIn(racer, sp) {
  cutInEl.innerHTML = "";
  const icon = document.createElement("span"),
    text = document.createElement("b"),
    who = document.createElement("small");
  icon.textContent = sp.icon;
  text.textContent = sp.name;
  who.textContent = racer.name + " · 必杀技 · 无敌 " + (SPECIAL_GUARD[racer.character.id] ?? SPECIAL_GUARD.base) + " 秒";
  cutInEl.append(icon, text, who);
  cutInEl.style.setProperty("--accent", racer.character.color);
  cutInEl.classList.remove("on");
  void cutInEl.offsetWidth;
  if (!save.reduced) cutInEl.classList.add("on");
  else banner(sp.icon + " " + sp.name, racer.name, 1.2);
}
const camVel = new T.Vector3(),
  camLast = new T.Vector3();
function particleUpdate(dt) {
  if (sprites) {
    // Sparks streak along their motion as the camera sees it, so the
    // camera's own velocity is taken out.
    if (dt > 0) {
      camVel.copy(camera.position).sub(camLast).divideScalar(dt);
      if (camVel.lengthSq() > 14400) camVel.set(0, 0, 0); // a cut, not motion
    }
    camLast.copy(camera.position);
    sprites.update(dt, camVel.x, camVel.y, camVel.z);
    skids?.update(clock);
    return;
  }
  const drag = Math.exp(-dt * 2.2);
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    p.v.multiplyScalar(drag);
    p.v.y -= dt * 10;
    p.p.addScaledVector(p.v, dt);
  }
  particles.forEach((p, i) => {
    dummy.position.copy(p.p);
    // Shrink sparks that drift right up to the lens instead of letting them
    // fill the screen as big blobs as the camera passes them.
    const lens = clamp((p.p.distanceTo(camera.position) - 2.5) / 3, 0, 1);
    dummy.scale.setScalar(p.size * Math.min(1, p.life * 4) * lens);
    dummy.updateMatrix();
    particleMesh.setMatrixAt(i, dummy.matrix);
    particleMesh.setColorAt(i, color.set(p.color));
  });
  particleMesh.count = particles.length;
  particleMesh.instanceMatrix.needsUpdate = true;
  if (particleMesh.instanceColor) particleMesh.instanceColor.needsUpdate = true;
}
// The light, haze and colour grade of a track (ATMOS in art.js), or of the
// garage (null).
const sunDir = new T.Vector3(-0.36, 0.8, 0.45).normalize();
function applyAtmosphere(a) {
  // The showroom reflects more of its surroundings in the paintwork.
  scene.environmentIntensity = a ? .3 : .5;
  if (!a) {
    sun.color.set(GARAGE.sun[0]);
    sun.intensity = GARAGE.sun[1];
    hemi.color.set(GARAGE.hemi[0]);
    hemi.groundColor.set(GARAGE.hemi[1]);
    hemi.intensity = GARAGE.hemi[2];
    sunDir.set(-0.36, 0.8, 0.45).normalize();
    scene.fog.near = 150;
    scene.fog.far = 340;
    post?.look(LOOKS.garage);
    skids?.setGlow(false);
    return;
  }
  scene.background.set(a.sky[1][1]);
  // The shade behind the race read-outs keeps the hue of the course's own sky,
  // dark enough for small white figures over a cloud or a snow field.
  const top = new T.Color(a.sky.at(-1)[1]), dark = .02 / (.2126 * top.r + .7152 * top.g + .0722 * top.b + .002);
  const shade = top.multiplyScalar(Math.min(1, dark)).getHex(T.SRGBColorSpace);
  document.documentElement.style.setProperty("--hud-shade", [shade >> 16, shade >> 8 & 255, shade & 255].join(" "));
  scene.fog.color.set(a.fog[0]);
  scene.fog.near = a.fog[1];
  scene.fog.far = a.fog[2];
  sun.color.set(a.sun.colour);
  sun.intensity = a.sun.intensity;
  sunDir.set(...a.sun.dir).normalize();
  hemi.color.set(a.hemi[0]);
  hemi.groundColor.set(a.hemi[1]);
  hemi.intensity = a.hemi[2];
  post?.look(a.look);
  // On the night track tyre marks are lines of light in the drift's colour.
  skids?.setGlow(a.name === "night", 1);
}
function clearRace() {
  if (reel.active) reel.close();
  tape = null;
  // The track and the race props are freed (up to v2.7 only plain
  // BufferGeometry was, so ground, sky dome, cones, arches and labels piled
  // up race after race). The karts stay cached: they are taken out first.
  const old = [];
  if (raceGroup) {
    scene.remove(raceGroup);
    for (const k of cars) raceGroup.remove(k);
    old.push(raceGroup);
  }
  if (world) {
    scene.remove(world.group);
    old.push(world.group);
  }
  if (old.length) release(old);
  world = null;
  raceGroup = null;
  dynamicMeshes.clear();
  springRigs = [];
  recorder = personalBest = reference = guidance = ghostMesh = ghostPose = null;
  pickupMeshes = [];
  coinMeshes = [];
  // A race may end while a jet is still lit. Do not tint the next garage.
  nitroLight.intensity = 0;
  emberDebt = 0;
  trails = [];
  ring = null;
  lastMorph = 0;
  particles.length = 0;
  shards.length = 0;
  sprites?.clear();
  skids?.clear();
}
// Roadside plants and contact shade are only for phones with room to spare.
function dress() {
  if (world) for (const m of world.dressing) m.visible = !lean();
}
// Scene changes open with a short fade from a solid colour. Nothing waits
// for it. (v2.7's iris was a circle with a 220vmax shadow scaled 42 times:
// on a 3x phone screen that asks the compositor for a layer thousands of
// pixels wide at every race start. An opacity fade of a screen-sized layer
// is the cheapest thing a compositor does.)
const wipeEl = document.createElement("div");
wipeEl.id = "wipe";
wipeEl.setAttribute("aria-hidden", "true");
document.body.append(wipeEl);
wipeEl.addEventListener("animationend", () => wipeEl.classList.remove("on"));
function wipe() {
  if (save.reduced) return;
  wipeEl.classList.remove("on");
  void wipeEl.offsetWidth;
  wipeEl.classList.add("on");
}
// Paper confetti over the result card (a canvas inside the dialog, so it is
// drawn above it), for a podium finish.
let confettiRun = 0;
// (The canvas lives in the dialog, which outlasts the result card: it is
// removed when the card is left, or the pause menu would show stale confetti.)
function stopConfetti() {
  confettiRun++;
  document.getElementById("confetti")?.remove();
}
function celebrate(count) {
  stopConfetti();
  const run = confettiRun;
  if (save.reduced || !count) return;
  const c = document.createElement("canvas"),
    ratio = Math.min(devicePixelRatio || 1, 2),
    w = innerWidth,
    h = innerHeight,
    ctx = c.getContext("2d"),
    colours = ["#ff6b6b", "#ffd166", "#6bd6ff", "#8affb0", "#d38bff", "#fff4c6"],
    bits = Array.from({ length: count }, (_, i) => ({
      x: w * ((i % 2 ? .92 : .01) + Math.random() * .07),
      y: -20 - Math.random() * h * 0.5,
      vx: (Math.random() - 0.5) * 90,
      vy: 150 + Math.random() * 190,
      s: 6 + Math.random() * 6,
      a: Math.random() * 7,
      spin: (Math.random() - 0.5) * 9,
      c: colours[i % colours.length],
    }));
  c.id = "confetti";
  c.setAttribute("aria-hidden", "true");
  c.width = Math.round(w * ratio);
  c.height = Math.round(h * ratio);
  $("dialog").append(c);
  let last = performance.now(),
    age = 0;
  const tick = (now) => {
    if (run !== confettiRun || !c.isConnected) return void c.remove();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    age += dt;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.globalAlpha = Math.min(1, (4.2 - age) / 0.8);
    for (const b of bits) {
      b.x += (b.vx + Math.sin(age * 3 + b.a) * 30) * dt;
      b.y += b.vy * dt;
      b.a += b.spin * dt;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.a);
      ctx.fillStyle = b.c;
      ctx.fillRect(-b.s / 2, (-b.s / 2) * Math.cos(b.a * 1.7), b.s, b.s * Math.cos(b.a * 1.7));
      ctx.restore();
    }
    if (age < 4.2) requestAnimationFrame(tick);
    else c.remove();
  };
  requestAnimationFrame(tick);
}
// A number that counts up to its value (the result card's finish time).
function countUp(el, value, format, seconds = 0.8) {
  if (save.reduced) return void (el.textContent = format(value));
  const start = performance.now();
  const tick = (now) => {
    if (!el.isConnected) return;
    const t = Math.min(1, (now - start) / (seconds * 1000));
    el.textContent = format(value * (1 - (1 - t) ** 3));
    if (t < 1) requestAnimationFrame(tick);
  };
  el.textContent = format(0);
  requestAnimationFrame(tick);
}
// Share the exact spring, hoop and boost transforms between the drive and
// the preview, without instantiating opponents or a disposable race.
function roadFixtures({ track, springs, pads }, group) {
  const rigs = springs.map(plate => {
    const rig = springRig(track, plate, SPRING.gate);
    rig.root.userData.roadFixture = true;
    group.add(rig.root);
    return rig;
  });
  for (const pad of pads) {
    const s = track.sample(pad.distance, pad.lane), g = boostPad();
    g.position.copy(s.p);
    g.position.y += 0.09;
    g.rotation.set(-Math.asin(s.t.y), s.yaw, s.roll, "YXZ");
    g.userData.roadFixture = true;
    group.add(g);
  }
  return rigs;
}

let roadScene = null, repaintLobby = false;
let studio = null;
function openStudio() {
  if (!studio) {
    studio = portraitSet();
    lobby.group.add(studio);
  }
  studio.visible = true;
  lobby.apron.visible = lobby.view.group.visible = false;
  sun.color.setHex(0xfff1dc);
  sun.intensity = 2.06;
  hemi.color.setHex(0xfffaf2);
  hemi.groundColor.setHex(0xdbc3b6);
  hemi.intensity = 1.14;
  nitroLight.color.setHex(0xc0faff);
  nitroLight.position.set(1.85, 3.15, -2.5);
  nitroLight.intensity = 6.3;
}
const portrait = driverViewer({
  drivers: CHARACTERS,
  current: () => mode === "home" && !contextLost && save.character,
  preview(id) {
    selected.userData.flag.parent.visible = true;
    refreshDisplayKart(save.kart, false, id);
    // A foreshortened antenna can look like a spike on the driver's head.
    selected.userData.flag.parent.visible = false;
    openStudio();
    const v = selected.userData.vis;
    v.preview = v.idleTime = v.morph = v.morphV = v.nitro = v.kick = v.cheer = 0;
  },
  equip(id) {
    chooseCharacter(id);
    garageTab("characters");
    openStudio();
  },
  cue: () => audio.cue("tap"),
  draw(view, dt) {
    const { pose, time, still } = view;
    selected.rotation.y = view.yaw;
    framePortrait(camera, view, selected.userData.wheel.mount.position, innerWidth, innerHeight);
    lobby.contact?.follow(selected);
    const steer = pose === "steer" ? (still ? .94 : .96 * Math.cos(time * 1.87)) : 0;
    const driver = { steer, finish: pose === "wave" ? 1 : null };
    const ctx = { camera, reduced: still, low: !renderer.shadowMap.enabled };
    if (still) {
      // Settle both the seated driver's expression and the steering rig
      // once per interaction. No background idle loop in reduced motion.
      const v = selected.userData.vis;
      v.wheel = -steer * .85;
      v.headTurn = steer * .18;
      v.cheer = Number(driver.finish !== null);
      animateKart(selected, .36, driver, .2, false, ctx);
      animateKart(selected, .36, driver, .2, false, ctx);
    } else animateKart(selected, time, driver, dt, false, ctx);
    updateWorldFx(still ? 0 : time);
    if (renderer.software && still) renderer.last = -Infinity;
    paintScene();
  },
  restore() {
    selected.userData.flag.parent.visible = true;
    studio.visible = false;
    lobby.apron.visible = lobby.view.group.visible = true;
    nitroLight.intensity = 0;
    lightGarage(themeOf(Number($("ticket-map").dataset.previewTrack)));
    if (selected.userData.kind !== save.character) refreshDisplayKart();
    const v = selected.userData.vis;
    v.cheer = v.idleTime = v.wheel = v.headTurn = 0;
    camera.clearViewOffset();
    if (renderer.software) renderer.last = -Infinity;
    repaintLobby = true;
  },
});
const scout = roadViewer({
  selectedTrack: () => mode === "home" && !contextLost && tracks[Number($("ticket-map").dataset.previewTrack)],
  cue: () => audio.cue("tap"),
  prepare(plan) {
    roadScene = createWorld(plan.track);
    roadScene.plates = roadFixtures(plan, roadScene.group);
    roadScene.plan = plan;
    // The small trace is optional. A late response must never attach the
    // previous course's line to a new course, or appear in a race.
    demo(plan.track.index).then(trace => {
      if (!trace || roadScene?.plan !== plan) return;
      roadScene.group.add(bendGuide(plan, trace));
      scout.showGuide(plan);
    });
    scene.add(roadScene.group);
    lobby.group.visible = false;
    shadowView(false);
    camera.clearViewOffset();
    applyAtmosphere(roadScene.atmos);
  },
  draw(pose, distance) {
    camera.position.copy(pose.eye);
    camera.lookAt(pose.look);
    camera.fov = pose.fov;
    camera.updateProjectionMatrix();
    roadScene.sky.position.copy(camera.position);
    sun.position.copy(pose.target).addScaledVector(sunDir, 56);
    sun.target.position.copy(pose.target);
    // Use the position on the route as the animation clock. Scrubbing back
    // to a landmark always gives the same view, including moving props.
    const t = save.reduced ? 0 : distance / 30;
    // The uncompressed deck and the hoop use the same pose as in a race.
    // Stop drawing a passed hoop before the lens flies through its rim.
    const length = roadScene.plan.track.length;
    const gap = (a,b) => (a-b)-length*Math.round((a-b)/length);
    for (const rig of roadScene.plates) rig.update({ gap, time: t }, pose.cameraDistance+2.5, true);
    animateScenery(roadScene, t, null);
    updateWorldFx(t);
    if (renderer.software) renderer.last = -Infinity;
    paintScene();
  },
  tourMusic: track => audio.courseMusic(themeOf(track.index)),
  dispose(scored) {
    if (scored) audio.menu();
    if (!roadScene) return;
    scene.remove(roadScene.group);
    release([roadScene.group]);
    roadScene = null;
    lobby.group.visible = true;
    camera.clearViewOffset();
    shadowView(true);
    applyAtmosphere(null);
    sun.position.copy(sunDir).multiplyScalar(56);
    sun.target.position.set(0, 0, 0);
    lightGarage(themeOf(Number($("ticket-map").dataset.previewTrack)));
    repaintLobby = true;
    lastPausePaint = -Infinity;
  },
  failed(error) {
    console.error(error);
    $("lobby-picker").close();
    notify("看路暂时不可用，可以正常开赛", 3.5);
  },
});

function startRace(trackIndex = save.track, simple = !!easy) {
  const grid = firstDrive ? firstGrid : save;
  easy = simple && !cup && !inChallenge && grid.format !== "trial" ? new EasyDrive() : null;
  usedEasy = !!easy;
  if (portrait.active) portrait.close();
  if (scout.active) scout.close();
  cancelShowcase();
  inputClear();
  stopConfetti();
  wipe();
  pace.reset();
  screenPace.ask(); // right after the first picture of the countdown, behind the fade
  intervals.length = 0;
  scaleCalm = 0;
  settle(); // switches booked during the last race (before this race's compile)
  clearToast();
  $("dialog").close();
  clearRace();
  mode = "race";
  ended = false;
  $("hud").classList.remove("crossed");
  show("finish-now", false);
  show("turn-coach", false);
  resumeTimer = 0;
  cameraReady = false;
  accum = 0;
  audio.unlock();
  if ($("lobby-picker").open) $("lobby-picker").close();
  show("lobby", false);
  show("header", false);
  show("hud", true);
  show("banner", false);
  lobby.group.visible = false;
  shadowView(false);
  camera.clearViewOffset();
  race = new Race({
    track: trackIndex,
    character: cup?.character ?? save.character,
    difficulty: grid.difficulty,
    rules: grid.rules,
    format: grid.format,
    kart: cup?.kart ?? save.kart,
    sameKart: grid.sameKart,
    opponentKarts: cup?.opponentKarts,
    ...(inChallenge ? CHALLENGE_RACE : {}),
  });
  tape = new RaceTape(race);
  if (cup) cup.opponentKarts = race.racers.slice(1).map(r => r.kart);
  const speedRace = race.rules === "speed";
  document.body.classList.toggle("speed-race", speedRace);
  document.body.classList.toggle("solo-trial", race.trial);
  setText("lap-total", "/ " + race.laps);
  wasIncoming = false;
  if (race.trial) {
    recorder = new TrialRecorder();
    personalBest = loadTrial(trackIndex);
    reference = personalBest;
    if (save.guide === "auto" && personalBest) ghostMesh = trialGhost();
    else if (save.guide !== "off") showDemo(race);
  }
  nitroTipShown = false;
  swapTipShown = false;
  show("swap-button", false);
  $("nitro-count").classList.remove("on");
  specialTargets = [];
  snapshot();
  renderAlpha = 1;
  cam.ready = false;
  camStep(STEP);
  lastPlayerBoost = false;
  lastRank = 0;
  lastPassCue = 0;
  audio.startRace(themeOf(trackIndex), KARTS[race.kart].series);
  world = createWorld(race.track);
  dress();
  scene.add(world.group);
  raceGroup = new T.Group();
  scene.add(raceGroup);
  if (ghostMesh) raceGroup.add(ghostMesh);
  cars = race.racers.map((r) => {
    const k = kart("race-" + r.id + "-" + r.character.id, r.character.id, r.id + 1, r.kart);
    raceGroup.add(k);
    // Karts are reused between races: start folded, calm and quiet.
    const v = k.userData.vis;
    v.morph = v.morphV = v.guard = v.kick = v.nitro = 0;
    v.moodTime = 0;
    v.active = false;
    if (k.userData.emote) k.userData.emote.life = 0;
    k.visible = true;
    k.userData.masked = false;
    if (renderer.software) k.userData.fade = 1;
    else if (r.id) setKartFade(k, 1);
    return k;
  });
  // Boxes and coins are drawn as instanced meshes; these placeholders hold
  // each one's position and pop / regrow state.
  boxField = itemBoxField(race.boxes.length);
  raceGroup.add(boxField.group);
  pickupMeshes = race.boxes.map((b) => {
    const o = new T.Object3D(),
      s = race.track.sample(b.distance, b.lane);
    o.position.copy(s.p);
    o.position.y += 1.6;
    o.userData.baseY = o.position.y;
    return o;
  });
  coins = coinField(race.coins.length);
  raceGroup.add(coins.group);
  coinMeshes = race.coins.map((c) => {
    const o = new T.Object3D(),
      s = race.track.sample(c.distance, c.lane);
    o.position.copy(s.p);
    o.position.y += 0.95;
    return o;
  });
  springRigs = roadFixtures(race, raceGroup);
  const tc = TRACKS[trackIndex];
  applyAtmosphere(world.atmos);
  $("track-title").textContent = tc.name;
  const progress = $("cup-progress");
  progress.classList.toggle("leg-label", !!cup);
  progress.classList.toggle("one-make", !!race.sameKart);
  if (race.trial) progress.textContent = "单人计时";
  else {
    // A leg, a class and the one-make indicator must not break mid-word.
    const event = document.createElement("bdi"), divider = document.createElement("i"),
      rules = document.createElement("bdi");
    event.textContent = inChallenge ? "同场挑战" : race.rush ? "氮气冲刺" : cup
      ? CUPS[cup.index].name + " · 第 " + (cup.round + 1) + " / " + CUPS[cup.index].tracks.length + " 站"
      : speedRace ? "SPEED RACE" : "ITEM RACE";
    divider.textContent = " · ";
    rules.textContent = classLabel(race.difficulty) + (race.sameKart ? " · 同款" : "");
    progress.replaceChildren(event, divider, rules);
  }
  $("item-key").textContent = touchLayout() ? "点击使用" : "SPACE";
  $("kb-item").textContent = speedRace ? "氮气" : "道具";
  // Race progress strip: one marker per racer (the player's on top).
  $("progress").querySelectorAll(".pk").forEach((e) => e.remove());
  progressDots = race.racers.map((r) => {
    const dot = document.createElement("i");
    dot.className = "pk" + (r.id === 0 ? " me" : "");
    dot.style.background = r.character.color;
    $("progress").append(dot);
    return dot;
  });
  // Boost effects for the player's kart (not in the CPU renderer, which has
  // no blending): two light trails and the ignition ring.
  trails = renderer.software ? [] : TRAIL_ANCHORS.map(() => speedTrail());
  ring = renderer.software ? null : boostRing();
  for (const t of trails) raceGroup.add(t.mesh);
  if (ring) raceGroup.add(ring.mesh);
  lastBoostCount = 0;
  $("speed-lines").style.setProperty("--jet-tint","#"+cars[0].userData.palette[0].toString(16).padStart(6,"0")+"50");
  // Lock-on reticles for attack specials (Nova can mark three karts).
  targetMarks = [0, 1, 2].map(() => {
    const m = makeTargetMark();
    raceGroup.add(m);
    return m;
  });
  mapCache = null;
  minimapFitted = false;
  fitMinimap();
  measureHUD();
  lastDriftFill = -1;
  $("ranking").dataset.order = "";
  if (race.trial) notify(ghostMesh ? "青色影子是你的最佳路线 · 可以穿过" : save.guide !== "off" ? "跟随青色箭头 · 练习金牌路线" : "独跑三圈 · 漂移集气，刷新最佳", 2.6);
  else if (!easy && race.rush) notify("全员起步 1 管氮气 · 每 6 秒补 1 管", 2.6);
  else if (!easy && speedRace) notify("漂移攒氮气 · 跟车吸尾流", 3.2);
  syncTouchLayout();
  show("countdown", true);
  $("start-hint").style.setProperty("--perfect", (100 * START.perfect / launchPreview) + "%");
  show("start-hint", false);
  $("hud").dataset.start = "";
  lastCount = 0;
  updateHUD();
  if (!renderer.software) {
    emote(cars[0], "!", 0);
  }
  // Karts beyond the cache's size that this race does not use are freed.
  trimKarts(new Set([...cars, selected]));
  precompile();
  crash.arm();
}
// Compile every shader the race can need (flames, shields, fade dither,
// particles, tyre marks) now, during the countdown, instead of stalling the
// first time a boost or shield appears mid-race.
function precompile() {
  if (renderer.software || !race || !world) return;
  // compile() only sees visible objects: briefly show what is hidden until
  // a boost or a special (flames, the 必杀无敌 aura, transform parts, the
  // emote bubble, the particle layers before the first particle) so the
  // first one does not stall a frame.
  const shownForCompile = [];
  const reveal = (o) => {
    if (o && !o.visible) {
      o.visible = true;
      shownForCompile.push(o);
    }
  };
  for (const k of cars) {
    const d = k.userData;
    reveal(d.aura);
    d.exhaust.forEach(f => { reveal(f.nozzle); reveal(f.particles?.mesh); });
    d.rig?.parts.forEach((part) => reveal(part.obj));
  }
  reveal(cars[0]?.userData.emote?.sprite);
  sprites?.layers.forEach((l) => reveal(l.mesh));
  reveal(skids?.mesh);
  trails.forEach((t) => reveal(t.mesh));
  reveal(ring?.mesh);
  // One of everything that can be thrown. Their materials are shared, so the
  // first shell of the race finds its shaders ready.
  const thrown = [makeShell(), makeBanana(), makeFireball(), makeMeteor()];
  raceGroup.add(...thrown);
  try {
    // (The post chain draws into its own target, which has its own
    // programs.)
    if (fxOn()) post.compile(scene, camera);
    else renderer.compile(scene, camera);
  } catch {}
  raceGroup.remove(...thrown);
  shownForCompile.forEach((o) => (o.visible = false));
}
// This link borrows a car for an introductory race. A saved event, cup
// checkpoint or trial remains selected when the player returns to the garage.
function welcome(on) {
  firstDrive = on;
  document.body.classList.toggle("welcome", on);
  show("first-ticket", on);
  $("open-course").closest(".race-ticket").classList.toggle("hidden", on);
  if (on) {
    setText("first-tip", touchLayout() ? "按左边左转，按右边右转，松手回正" : "按 ← 或 → 转弯，松开回正");
    lightGarage(themeOf(firstGrid.track));
  }
}
$("first-start").onclick = () => {
  if (firstDrive && mode === "home") startRace(firstGrid.track, true);
};
$("full-garage").onclick = () => {
  welcome(false);
  setupMenu(true);
  updateHome();
  $("open-course").focus({ preventScroll: true });
};
function goHome() {
  if (firstDrive) welcome(false);
  setupMenu(false);
  easyNext = false;
  easy = null;
  usedEasy = false;
  $("hud").classList.remove("easy");
  mode = "home";
  inChallenge = false;
  orbitSpeed = 0;
  drag = null;
  crash.disarm();
  stopConfetti();
  wipe();
  settle();
  inputClear();
  clearToast();
  $("dialog").close();
  clearRace();
  race = null;
  cup = null;
  show("lobby", true);
  show("header", true);
  show("hud", false);
  show("countdown", false);
  show("start-hint", false);
  show("banner", false);
  show("status-effect", false);
  $("speed-lines").classList.remove("active");
  document.body.classList.remove("speed-race", "solo-trial");
  lobby.group.visible = true;
  shadowView(true);
  applyAtmosphere(null);
  sun.position.copy(sunDir).multiplyScalar(56);
  sun.target.position.set(0, 0, 0);
  cameraReady = false;
  camera.fov = 40;
  audio.menu();
  updateHome();
  if (pendingGhosts.size) flushPendingGhosts();
}
$("easy-start").onclick = () => {
  if (reviewing || $("easy-start").disabled || mode !== "home") return;
  easyNext = !easyNext;
  updateHome();
};
$("start").onclick = () => {
  if (mode !== "home" || reviewing || firstDrive || $("start").disabled) return;
  cup = save.format === "cup" ? { index: save.cup, character: save.character, kart: save.kart, round: 0, scores: Array(8).fill(0) } : null;
  const pending = cup && checkpoint();
  if (pending) Object.assign(cup, pending, { scores: [...pending.scores] });
  startRace(cup ? CUPS[cup.index].tracks[cup.round] : save.track, easyNext);
};
function modal(html) {
  $("dialog-content").innerHTML = html;
  $("dialog").classList.toggle("preferences", !!$("setting-autoGas"));
  $("dialog").classList.toggle("race-results", !!$("result-time"));
  $("dialog").classList.toggle("school", !!$("lesson-panel"));
  $("dialog").classList.toggle("challenge", !!$("challenge-card"));
  $("dialog").classList.toggle("challenge-result", !!$("recap-splits"));
  if (!$("dialog").open) $("dialog").showModal();
  ($("challenge-heading") || $("next-race") || $("dialog-content").querySelector("button"))?.focus({ preventScroll: true });
  $("dialog").scrollTop = 0;
}
function pause() {
  if (mode !== "race") return;
  // After crossing the line the player can no longer drive. A rotation,
  // app switch or pause key should bank the result, not offer to abandon it.
  if (race.player.finish !== null) return settleFinish();
  mode = "paused";
  lastPausePaint = -Infinity;
  inputClear();
  show("countdown", false);
  show("start-hint", false);
  pauseMenu();
}
function pauseMenu() {
  const drive = cup || inChallenge || race.trial ? "<p>比赛已暂停。准备好了，继续向终点出发。</p>" :
    '<label class="drive-choice"><input type="checkbox" id="easy-drive"' + (easy ? " checked" : "") +
    '><span>轻松驾驶<small>自动加速、漂移和' + (race.rules === "speed" ? "喷氮气" : "使用道具") + '</small></span></label>';
  modal(
    '<span class="dialog-eyebrow">A LITTLE PIT STOP</span><h2>进站，歇一会儿。</h2>' + drive + '<div class="dialog-actions"><button class="primary" id="resume">继续比赛</button><button class="secondary" id="restart">重新开始</button></div><div class="dialog-actions"><button class="secondary" id="race-settings">驾驶设置</button><button class="secondary" id="home">返回车库</button></div><div class="modal-footer">版本 ' + VERSION + ' · ' + BUILD + '</div>',
  );
  if ($("easy-drive")) $("easy-drive").onchange = (e) => {
    easy = e.target.checked ? new EasyDrive() : null;
    if (easy) usedEasy = true;
    inputClear();
    clearToast();
    syncTouchLayout();
    updateHUD();
  };
  $("resume").onclick = resume;
  $("restart").onclick = () => startRace(race.track.index);
  $("home").onclick = goHome;
  $("race-settings").onclick = settings;
}
function resume() {
  if (!race) return;
  $("dialog").close();
  mode = "race";
  resumeTimer = 1.5;
  inputClear();
  audio.unlock();
  show("countdown", true);
  crash.arm();
}
$("pause").onclick = pause;
// Respond on the touch itself too, so pausing works while another finger is
// still steering (iOS may not synthesise a click during multi-touch).
$("pause").addEventListener("pointerup", (e) => {
  if (e.pointerType !== "mouse") pause();
});
// The first visit should put the controls and a safe practice run within
// one tap. The other pages can be read in any order, even in landscape.
const lessons = [
  ["上手", [
    ["轻松驾驶", "单场或氮气冲刺可在菜单打开「轻松驾驶」，再点开始。按左边往左转，按右边往右转，松手回正。车会自动加速、漂移、用道具和放必杀。暂停可切回标准操作。"],
    ["转向与油门", "默认按住左、右半屏转弯。设置里可开启「滑动转向」，按下的位置是中心，左右滑得越远转得越多。自动油门可加刹车键，手动油门松手减速。键盘 ← → 或 A、D 转向，↑ 或 W 加速，↓ 或 S 刹车。"],
    ["漂移过弯", "入弯按住方向，看到轮胎冒火花后松手小喷。蓝、橙、紫三档逐渐增强。关闭自动漂移后，转向时按住漂移键或 Shift。"],
    ["暂停与设置", "点右上角暂停，或按 P、Esc。切到后台会自动暂停。手机发热可选流畅画质，容易晕车可打开「减少镜头变化」。开着低电量模式时，系统只给 30 帧，关掉会更顺滑。"],
  ]],
  ["进阶", [
    ["抢起步", "白线进入黄色段可以加速，进入绿色段可以完美起步。倒数时点方向区域或漂移键，键盘按 ↑ 或空格。正式比赛以最后一次按下为准，按早了可先松开，进绿区再点。"],
    ["反打收漂", "弯中漂移约半秒后，松开漂移键并立即点一下反方向。滑动转向时快速划向另一侧。车身快速回正，蓝焰前也能小喷。直道上反复左右打方向不会触发。"],
    ["氮气与尾流", "紧跟前车可以借尾流加速。竞速时漂移集气，最多存两管。点 N₂O 或空格开喷，再点预约下一管。点「取消连喷」保留第二管。"],
    ["跳板穿环", "小地图的绿色菱形是弹板。以 69 km/h 以上压过板心，腾空后轻点方向对准金环，穿过并落回路面就能短喷。环内亮线变绿表示能穿过，变红就往环心带。赛后点「3D 回看 → 跳板」能看每一跳偏了多少。"],
    ["小地图与后车", "黄色箭头是你，方格线是终点，进度条显示全场位置。下方显示最近三辆后车，越近越靠外。◀ 在左，▲ 在正后方，▶ 在右。金底表示对手正快速逼近。"],
  ]],
  ["赛制", [
    ["单场与冲刺", "道具赛和竞速赛跑三圈。竞速没有道具和必杀。氮气冲刺只有两圈，每车起步一管，每六秒再补一管，漂移仍然集气。"],
    ["计时与影子", "单人跑三圈，追自己的最佳影子或金牌示范。负数表示领先，正数表示落后。影子不会碰撞或产生尾流。暂停可重来，键盘按 R。"],
    ["主题与杯赛", "11 个主题共 48 条赛道，复杂度一至五星。杯赛分入门、进阶、高手、探险四组。探险先选星级再跑太空、矿山和海底。每站前八名依次得 15、12、10、8、6、4、2、1 分，三站总分前三拿奖杯。"],
    ["同款对决", "在「更改」中打开「全员同款」，八人开相同车型，车手差异保留，成绩独立记录。难度影响对手的起步、走线、漂移和用气。混合车型时，大师还能选择更好的车。"],
    ["选车与升级", "车库中 8 个车系各有四档，从左到右五项性能都提升。完赛解锁新车，点未解锁的车也可 3D 试喷。车库会显示人车组合的直线极速和加速时间。"],
  ]],
  ["道具", [
    ["双槽换位", "点大格或空格使用。等两个抽取动画结束，点小格或按 Q 可以换位，不会消耗道具。用掉大格后，小格自动补上。"],
    ["防御与必杀", "留意来袭倒计时和高亮按钮。护盾在小格时先换位再防御。漂移、吃金币和命中对手能攒必杀，蓄满后点必杀键或 E。释放时有短暂无敌，时长见车库。"],
  ]],
];
function startLesson() {
  return '<section class="exercise" id="exercise">' +
    '<div class="drill-header"><b>起步练习</b><span>不计成绩</span></div>' +
    '<div class="drill-gauge"><b id="drill-digit">3</b><div><span id="drill-call">白线进入绿区时再点一次</span>' +
    '<i class="start-rail"><b id="drill-cursor"></b></i></div></div>' +
    '<button type="button" id="drill-tap">开始练习</button>' +
    '<div id="drill-result" role="status">黄区加速，绿区完美</div></section>';
}
// Identical car, driver and grid to the two-thumb handbook run. It is
// still an eight-car race: traffic reacts to the player's actual line.
// Race setup stays transient; a challenge must never replace a saved cup.
const challengeKey = i => "challenge-7-" + TRACKS[i].id;
function raceRecordKey() {
  return inChallenge ? challengeKey(race.track.index) :
    (usedEasy ? "easy-" : "") + recordKey(race.track.index, race.rules, firstDrive ? firstGrid : save);
}
function openChallenge(index) {
  if (mode !== "home" || reviewing || $("lobby-picker").open) return;
  inputClear();
  cancelShowcase();
  modal(
    '<div id="challenge-card">' +
      '<div class="challenge-head"><h2 id="challenge-heading" tabindex="-1">同场挑战</h2>' +
        '<button type="button" id="challenge-scout" aria-haspopup="dialog" aria-controls="road-view">3D 看路</button>' +
        '<button id="close-challenge" aria-label="返回车库">×</button></div>' +
      '<div class="challenge-photo"><img alt="" id="challenge-image">' +
        '<div><span id="challenge-theme"></span><strong id="challenge-name"></strong></div></div>' +
      '<div class="challenge-setup"><label>换赛道<select id="challenge-track" aria-label="选择挑战赛道"></select></label>' +
        '<div class="challenge-clocks"><div>示范用时<b id="challenge-target"></b></div>' +
          '<div>我的最佳<b id="challenge-best"></b></div></div>' +
        '<p id="challenge-note" aria-live="polite"></p>' +
        '<button id="challenge-start" class="primary"></button>' +
      '</div></div>'
  );
  const picker = $("challenge-track"), play = $("challenge-start");
  const locked = i => !save.openGarage && stars[i] > save.trackLicense;
  for (const i of byStars) {
    picker.add(new Option(stars[i] + "★ · " + TRACKS[i].name + (locked(i) ? " 🔒" : ""), String(i)));
  }
  function display(i) {
    picker.value = i;
    const t = TRACKS[i], rating = stars[i], best = save.records[challengeKey(i)];
    $("challenge-image").src = "./assets/courses/" + i + ".webp?v=" + BUILD;
    setText("challenge-theme", THEMES[themeOf(i)].name + "  " + "★".repeat(rating) + "☆".repeat(5-rating));
    setText("challenge-name", t.name);
    setText("challenge-target", formatTicks(CHALLENGE_TIMES[i][2]));
    setText("challenge-best", validTime(best) ? timeText(best) : "待挑战");
    if (locked(i)) {
      const level = save.trackLicense;
      const next = licenseTrack(i);
      setText("challenge-note", "这条赛道需要 " + rating + " 星执照。你目前是 " + level +
        " 星，完成一场 " + level + " 星赛道即可升星。");
      setText(play, "先看 " + level + " 星 · " + TRACKS[next].name);
      play.onclick = () => { audio.cue("tap"); display(next); };
      return;
    }
    setText("challenge-note", "小金毛驾驶初始经典卡丁，从后排左侧起步。大师竞速三圈，全员同款，成绩单独记录。");
    setText(play, "开始挑战");
    play.onclick = () => {
      if (mode !== "home" || !play.isConnected || !$("dialog").open || locked(i)) return;
      inChallenge = true;
      cup = null;
      startRace(i);
    };
  }
  picker.onchange = () => { audio.cue("tap"); display(Number(picker.value)); };
  $("challenge-scout").onclick = () => {
    if (contextLost) return;
    audio.cue("tap");
    scout.showChallenge(tracks[Number(picker.value)]);
  };
  $("close-challenge").onclick = closeModal;
  display(index);
}
function challengeGap(diff) {
  if (diff === 0) return "持平";
  return (diff > 0 ? "慢 " : "快 ") + (Math.abs(diff) / 1000).toFixed(3) + " 秒";
}
function challengeSummary(p) {
  const expected = CHALLENGE_TIMES[race.track.index];
  const actual = p.lapTimes.map(ticks);
  const split = (times, i) => i === 3 ? times[2] : times[i] - (times[i - 1] ?? 0);
  const rows = ["第 1 圈", "第 2 圈", "第 3 圈", "三圈"].map((label, i) => {
    const mine = split(actual, i), demo = split(expected, i), diff = mine - demo;
    return '<tr><th scope="row">' + label + '</th><td>' + (mine/1000).toFixed(3) +
      '</td><td>' + (demo/1000).toFixed(3) + '</td><td class="' + (diff > 0 ? 'later' : 'earlier') +
      '">' + (diff === 0 ? "持平" : (diff > 0 ? "+" : "−") + (Math.abs(diff)/1000).toFixed(3)) + '</td></tr>';
  }).join("");
  return '<div class="hidden" id="recap-splits"><strong>' + (actual[2] === expected[2] ? '与示范持平' : '比示范' + challengeGap(actual[2] - expected[2])) +
    '</strong><table><thead><tr><th>圈次</th><th>你的用时</th><th>示范用时</th><th>差距</th></tr></thead>' +
    '<tbody>' + rows + '</tbody></table><p>单位为秒。负数表示更快，正数表示更慢。</p></div>';
}

function help() {
  if (mode === "race") pause();
  modal('<div class="school-head"><h2>驾驶课堂</h2>' +
    '<button class="dialog-close" id="close-dialog" aria-label="关闭">×</button></div>' +
    '<div class="school-nav" role="group" aria-label="驾驶课程">' +
    lessons.map(([name],i) => '<button data-lesson="' + i + '" aria-controls="lesson-panel">' + name + '</button>').join("") +
    '</div><div id="lesson-panel" tabindex="0"></div>' +
    '<button id="got-it" class="primary">准备好啦</button>');
  const nav = [...$("dialog").querySelectorAll("[data-lesson]")], panel = $("lesson-panel");
  const open = index => {
    if (nav[index].getAttribute("aria-pressed") === "true") return;
    nav.forEach((tab,i) => tab.setAttribute("aria-pressed", String(i === index)));
    panel.setAttribute("aria-label", lessons[index][0]);
    panel.innerHTML = (index === 0 ? startLesson() : "") +
      (index === 1 && mode === "home" ? '<button id="challenge-school">同场挑战 · 与示范比分圈用时 <b>›</b></button>' : "") +
      '<div class="school-notes">' + lessons[index][1].map(([title, note]) =>
        '<section><h3>' + title + '</h3><p>' + note + '</p></section>').join("") + '</div>' +
      (index === 3 ? '<div class="school-items">' +
        Object.values(ITEMS).map(item => '<section><span aria-hidden="true">' + item.icon + '</span><div><h3>' +
          item.name + '</h3><p>' + item.desc + '</p></div></section>').join("") + '</div>' : "");
    panel.scrollTop = 0;
    if (index === 0) bindPractice();
    if ($("challenge-school")) $("challenge-school").onclick = () => openChallenge(save.track);
  };
  nav.forEach((tab,i) => tab.onclick = () => open(i));
  open(0);
  $("got-it").onclick = closeModal;
  $("close-dialog").onclick = closeModal;
}

// This is a timing exercise, independent of Race, the save and the PRNG.
// Grade the press (not its release) so a long touch cannot make a hit late.
function bindPractice() {
  const pad = $("drill-tap"), panel = $("exercise"), call = $("drill-call"), result = $("drill-result");
  const digit = $("drill-digit"), cursor = $("drill-cursor");
  panel.style.setProperty("--perfect", 100 * START.perfect / launchPreview + "%");
  let end = null, lastDigit = 0, raf = 0, handledDown = false;
  // A backgrounded tab may skip every frame until it becomes visible.
  // Stop on the interruption itself to avoid a stale GO sound or a miss.
  function interrupt() {
    if (end !== null) done("练习已暂停", "再练一次，不影响比赛", "idle");
  }
  function visibility() {
    if (document.hidden) interrupt();
  }
  function done(label, detail, timing) {
    cancelAnimationFrame(raf);
    removeEventListener("blur", interrupt);
    removeEventListener("pagehide", interrupt);
    document.removeEventListener("visibilitychange", visibility);
    end = null;
    call.textContent = label;
    result.textContent = detail;
    pad.textContent = "再练一次";
    panel.dataset.timing = timing;
  }
  function paint(remaining) {
    const progress = clamp(1 - remaining / launchPreview, 0, 1);
    cursor.style.left = 100 * progress + "%";
    const count = clamp(Math.ceil(remaining),0,3);
    if (lastDigit !== count) {
      digit.textContent = count || "GO";
      digit.toggleAttribute("data-go", count === 0);
      lastDigit = count;
      audio.cue(count ? "tick" : "go");
    }
  }
  function pulse() {
    if (end === null) return;
    if (!$("dialog").open || !panel.isConnected || document.hidden) return interrupt();
    const remaining = (end - performance.now()) / 1000;
    paint(remaining);
    if (remaining < -START.late) {
      done("错过起步", "下一次等白线进绿区就点", "early");
      return;
    }
    const timing = remaining > START.window ? "wait" : gradeStart(START, remaining);
    if (panel.dataset.timing !== timing) panel.dataset.timing = timing;
    setText(call, remaining > START.window ? "等白线进入绿区" : remaining > START.perfect ? "可以加速 · 绿区完美" :
      remaining < -START.latePerfect ? "还可以加速" : "完美区 · 现在点");
    raf = requestAnimationFrame(pulse);
  }
  function press(event) {
    if (end === null) {
      addEventListener("blur", interrupt);
      addEventListener("pagehide", interrupt);
      document.addEventListener("visibilitychange", visibility);
      end = performance.now() + 3200;
      lastDigit = 0;
      result.textContent = "点上方按钮或按空格";
      pad.textContent = "点我起步";
      pulse();
      return;
    }
    // WebKit versions using an epoch timestamp need a monotonic fallback.
    const now = performance.now(), stamp = event.timeStamp;
    const tick = stamp > 0 && stamp <= now && now - stamp < 1000 ? stamp : now;
    const remaining = (end - tick) / 1000;
    paint(remaining);
    const mark = gradeStart(START, remaining);
    const offset = (remaining >= 0 ? "提前 " : "晚了 ") + Math.abs(remaining).toFixed(3) + " 秒";
    if (mark === "early") done("按早了", offset + " · 再等一小会儿", "early");
    else if (mark === "late") done("错过起步", offset + " · 进绿区就点", "early");
    else {
      const perfect = mark === "perfect";
      done(perfect ? "完美起步！" : "起步加速！", offset + (perfect ? " · 时机刚好" : " · 试试瞄准绿区"), mark);
      audio.cue("rocketStart", {perfect});
      haptic(perfect ? 18 : 8);
    }
  }
  pad.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return;
    handledDown = end !== null;
    if (handledDown) press(e);
  };
  pad.onclick = e => {
    if (!handledDown) press(e);
    handledDown = false;
  };
  pad.onkeydown = e => {
    if (!["Space", "Enter", "ArrowUp"].includes(e.code)) return;
    e.preventDefault();
    if (!e.repeat) press(e);
  };
  // A tapped button in mobile Chromium can still be active on keyup.
  // Suppress its native second click, while keeping assistive clicks.
  pad.onkeyup = e => {
    if (e.code === "Space") e.preventDefault();
  };
}
function closeModal() {
  if (mode === "paused") resume();
  else $("dialog").close();
}
$("help").onclick = help;
function settings() {
  if (mode === "race") pause();
  function toggle(id, title, caption) {
    const checked = save[id] ?? (id === "fx" || id === "haptics");
    return '<label class="setting"><span>' + title +
      (caption ? "<small>" + caption + "</small>" : "") +
      '</span><input type="checkbox" id="setting-' + id + '" ' + (checked ? "checked" : "") + "></label>";
  }
  function slider(id, title, level) {
    const value = Math.round(level * 100);
    return '<label class="setting sound-level"><span>' + title +
      '</span><input id="' + id + '" type="range" min="0" max="100" value="' + value +
      '" aria-label="' + title + '"><output for="' + id + '" aria-hidden="true">' + value + '%</output></label>';
  }
  modal(
    '<header class="preferences-head"><h2>驾驶设置</h2>' +
      '<button id="try-steer" type="button" aria-haspopup="dialog">试转向</button>' +
      '<button id="close-dialog" aria-label="关闭设置">×</button></header>' +
    '<div class="preferences-body">' +
    '<section><h3>' + (easy ? '标准操控 · 关闭轻松驾驶后生效' : '操控') + '</h3>' +
      toggle("slideSteer", "滑动转向", "按下定中心，左右滑动") +
      toggle("autoGas", "自动油门", "关闭后按油门，松手减速") +
      toggle("touchBrake", "显示刹车键", "按住减速，松手加速") +
      toggle("autoDrift", "弯道自动漂移", "按住方向入弯，松手小喷") +
      toggle("assist", "辅助转向", "接近护栏时帮你回正") +
      (canVibrate ? toggle("haptics", "震动反馈", "漂移和碰撞时轻震") : "") +
    '</section><div>' +
    '<section><h3>画面</h3>' +
      '<label class="setting"><span>画面质量</span><select id="quality">' +
        '<option value="auto">自动 · 推荐</option><option value="high">精致 · 更清晰</option>' +
        '<option value="low">流畅 · 节省电量</option></select></label>' +
      toggle("reduced", "减少镜头变化", "关闭运镜、侧倾和闪光") +
      toggle("fx", "画面特效", "泛光调色，发热可关") +
    '</section><section><h3>声音</h3>' +
      toggle("muted", "静音", "") +
      slider("volume", "总音量", save.volume) +
      slider("music-level", "配乐", audio.musicLevel) +
    '</section></div></div>' +
    '<details class="diag" id="diag"><summary>运行诊断</summary>' +
      '<p>画面异常时可以复制以下信息，数据仅保存在本机。</p><pre id="diag-text"></pre>' +
      '<button class="secondary" id="diag-copy" aria-live="polite">复制诊断信息</button></details>' +
    '<footer class="preferences-foot"><span id="settings-store" role="status"></span>' +
      '<button class="primary" id="done-settings">' + (mode === "paused" ? "继续比赛" : "返回车库") + '</button></footer>',
  );
  function status() {
    setText("settings-store", progressUnsaved ? "无法保存，仅本次有效" : "设置和成绩保存在本机浏览器");
    $("settings-store").classList.toggle("temporary", progressUnsaved);
  }
  function updateLevel(input) {
    input.nextElementSibling.textContent = input.value + "%";
    input.setAttribute("aria-valuetext", input.value + "%");
    input.style.setProperty("--level", input.value + "%");
  }
  function storeSettings() {
    persist();
    status();
  }
  status();
  const mix = $("setting-muted");
  mix.onchange = () => {
    audio.muted = save.muted = mix.checked;
    if (!save.muted) audio.unlock();
    audio.mix();
    updateSoundButton();
    storeSettings();
  };
  updateLevel($("volume"));
  updateLevel($("music-level"));
  const details = $("diag"), copy = $("diag-copy");
  details.ontoggle = () => {
    if (!details.isConnected) return;
    if (details.open) {
      $("diag-text").textContent = diagText();
      copy.textContent = "复制诊断信息";
      // In landscape the expanded panel moves beneath all three columns.
      // Return its heading to view on small screens and with sticky footers.
      details.scrollIntoView({ block: "start" });
    } else {
      details.querySelector("summary").scrollIntoView({ block: "nearest" });
    }
  };
  copy.onclick = async () => {
    const text = diagText();
    $("diag-text").textContent = text;
    try {
      await navigator.clipboard.writeText(text);
      copy.textContent = "已复制诊断信息";
    } catch {
      copy.textContent = "请长按上方文字复制";
    }
  };
  $("quality").value = save.quality;
  const preview = $("try-steer");
  preview.onclick = async () => {
    preview.disabled = true;
    preview.textContent = "准备中…";
    try {
      // An optional practice sheet must never block a cold start. Do not
      // reopen settings if the player resumed the race during the download.
      const { trySteering } = await import("./steering-practice.js?v=94be3f5e");
      if (!preview.isConnected || !$("dialog").open) return;
      trySteering(save, (slide, range) => {
        save.slideSteer = slide;
        save.slideRange = range;
        $("setting-slideSteer").checked = slide;
        syncTouchLayout();
        storeSettings();
      });
    } catch {
      if (preview.isConnected) setText("settings-store", "试转区暂时不可用，仍可直接设置转向");
    } finally {
      preview.disabled = false;
      preview.textContent = "试转向";
    }
  };
  syncTouchLayout();
  for (const k of ["slideSteer", "autoGas", "touchBrake", "autoDrift", "assist", "reduced", "fx", "haptics"])
    if ($("setting-" + k)) $("setting-" + k).onchange = (e) => {
      save[k] = e.target.checked;
      storeSettings();
      syncTouchLayout();
      if (k === "fx") {
        fxAuto = fxNext = true; // asked for again: try it, whatever the frame rate did before
        if (save.fx) crash.clear(); // (and whatever happened last time)
        quality();
        precompile(); // now, while the game is paused, not in the next frame of racing
      }
      if (k === "haptics" && save.haptics) haptic(15);
    };
  $("volume").oninput = (e) => {
    updateLevel(e.target);
    save.volume = Number(e.target.value) / 100;
    audio.volume = save.volume;
    audio.unlock();
    storeSettings();
  };
  $("music-level").oninput = e => {
    updateLevel(e.target);
    audio.musicLevel = save.musicLevel = Number(e.target.value) / 100;
    audio.unlock();
    storeSettings();
  };
  $("quality").onchange = (e) => {
    save.quality = e.target.value;
    pace.reset();
    adaptiveLow = lowNext = false;
    renderScale = null; // start again from this choice
    scaleCap = SCALE.max;
    quality();
    dress();
    precompile(); // (shadows on or off change the shaders: compile them while paused)
    storeSettings();
  };
  $("close-dialog").onclick = closeModal;
  $("done-settings").onclick = closeModal;
}
// The diagnostics page (settings → 运行诊断): what the device is, what the
// renderer is doing, and what went wrong, for a screenshot.
function diagText() {
  const on = (v) => (v ? "开" : "关"),
    info = renderer.info,
    px = renderer.getPixelRatio?.() ?? renderer.ratio;
  let gpu = "";
  try {
    const gl = renderer.software ? null : renderer.getContext(),
      ext = gl?.getExtension("WEBGL_debug_renderer_info");
    gpu = gl ? gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) : "";
  } catch {}
  return [
    "版本 " + VERSION + " · " + BUILD,
    "渲染：" + (renderer.software ? "兼容模式（无 WebGL2）" : "WebGL2 · " + gpu),
    "屏幕：" + innerWidth + "×" + innerHeight + " · 像素比 " + devicePixelRatio + " · 渲染倍率 " + +px.toFixed(2) + "（上限 " + scaleCap + "）",
    "画面特效：" +
      ({ on: "开", off: "关", unsupported: "不支持" }[document.documentElement.dataset.fx] || "-") +
      (post?.reason ? "（" + post.reason + "）" : "") +
      (post ? " · 采样 " + post.samples + " · 建立 " + post.builds + " 次" : "") +
      (fxNext !== fxAuto ? " · 下一场" + on(fxNext) : ""),
    "阴影：" + on(renderer.shadowMap.enabled) + (lowNext !== adaptiveLow ? " · 下一场关" : "") + " · 画质设定 " + save.quality,
    "帧率：" + (diag.fps ? diag.fps + " fps" : "-") + (saving ? "（系统限制在 30，多半是低电量模式）" : "") + " · 比赛中最慢一帧 " + diag.worst + " ms · 自动降档 " + diag.deferred + " 次",
    "画面中断：" + diag.lost + " 次（恢复 " + diag.restored + " 次）· 画面尺寸变化 " + diag.rebuilds + " 次" + (diag.crashGuard ? " · 上次异常退出" : ""),
    "资源：几何体 " + (info?.memory?.geometries ?? "-") + " · 贴图 " + (info?.memory?.textures ?? "-") + " · 着色器 " + (info?.programs?.length ?? "-") + " · 已释放 " + diag.freed + " · 车辆缓存 " + kartCache.size,
    "错误：" + diag.errors + (diag.lastError ? " · " + diag.lastError : ""),
    navigator.userAgent,
  ].join("\n");
}
$("settings").onclick = settings;
function updateSoundButton() {
  const enabled = Boolean(audio.ctx && !save.muted);
  $("sound").setAttribute("aria-pressed", String(enabled));
  $("sound").setAttribute("aria-label", enabled ? "关闭声音" : "开启声音");
}
$("sound").onclick = () => {
  save.muted = audio.ctx ? !save.muted : false;
  audio.muted = save.muted;
  audio.unlock();
  audio.mix();
  updateHome();
};
$("dialog").addEventListener("cancel", (e) => {
  e.preventDefault();
  if (mode !== "result") closeModal();
});
function useItem() {
  if (mode !== "race" || resumeTimer > 0 || race.phase !== "racing") return;
  if (race.rules === "speed") {
    // Speed race: the item button fires a stored nitro charge.
    if (race.pressNitro()) {
      processEvents();
      updateHUD();
    } else if (race.player.finish === null)
      notify("氮气还没攒满（" + Math.floor(race.player.nitro) + "%）· 漂移过弯就能充能", 1.4);
    return;
  }
  if (!race.useItem()) notify(race.player.roulette > 0 ? "惊喜马上揭晓…" : "撞进问号箱就能获得道具");
  else {
    processEvents();
    updateHUD();
  }
}
function swapItems() {
  if (mode !== "race" || resumeTimer > 0 || race.phase !== "racing" || race.rules !== "item") return;
  const p = race.player;
  if (p.finish !== null || p.rescue > 0) return;
  if (!race.swapItems()) {
    notify(p.item2 ? "等两格都抽完就能换位" : "拿到第二件道具就能换位", 1.1);
    return;
  }
  save.swappedItems = true;
  audio.cue("tap");
  haptic(8);
  updateHUD();
  const current = $("item-icon"), spare = $("item-next");
  if (save.reduced || !current.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // Only animate the art. The player can immediately use the new item.
  for (const el of [current, spare]) el.getAnimations().forEach(a => a.cancel());
  const a = current.getBoundingClientRect(), b = spare.getBoundingClientRect();
  const x = b.x + b.width/2 - a.x - a.width/2, y = b.y + b.height/2 - a.y - a.height/2;
  const fly = (el, sign) => el.animate([
    { transform: "translate(" + sign*x + "px," + sign*y + "px) scale(.82)" },
    { transform: "translate(" + sign*(x*.42-y*.15) + "px," + sign*(y*.42+x*.15) + "px)" },
    { transform: "none" },
  ], { duration: 165, easing: "ease-out" });
  fly(current, 1);
  fly(spare, -1);
}
const SPECIAL_HOLD = {
  slotsFull: { label: "道具满了", hint: "道具槽满了 · 先用掉一个道具" },
  noTarget: { label: "前方没人", hint: "前方没有对手 · 必杀已保留" },
  protected: { label: "前车免疫", hint: "前车受保护 · 等保护结束再放" },
  tooFar: { label: "射程外", hint: "靠近前车后再放" },
  tooClose: { label: "距离太近", hint: "两车太近 · 拉开距离再放" },
  recovering: { label: "复位中", hint: "回到赛道后再放 · 必杀已保留" },
};
function holdHint(reason, special) {
  const hint = SPECIAL_HOLD[reason].hint;
  return reason === "tooFar" ? "射程 " + special.range + " 米 · " + hint : hint;
}
function useSpecial() {
  if (mode !== "race" || resumeTimer > 0 || race.phase !== "racing" || race.rules !== "item") return;
  const p = race.player;
  const hold = p.special >= 100 && p.finish === null ? race.specialHold() : null;
  if (hold) {
    audio.cue("deny");
    notify(holdHint(hold, SPECIALS[p.character.id]), 1.8, hold);
    return;
  }
  if (!race.useSpecial()) notify("必杀槽 " + Math.floor(p.special) + "% · 漂移、吃金币、打中对手都能加速充能", 1.6);
  else {
    save.specialsTotal = (save.specialsTotal || 0) + 1;
    persist();
    processEvents();
    updateHUD();
  }
}
// One physical pedal shares the gas contact group. Its role changes only
// in the settings dialog, with all race inputs already released.
const brakePedal = () => !easy && save.autoGas && save.touchBrake === true;
function syncTouchLayout() {
  const pedal = $("accelerate"), brake = brakePedal(), present = !easy && (brake || !save.autoGas);
  const opt = $("setting-touchBrake");
  if (opt) {
    $("setting-slideSteer").closest("label").querySelector("small").textContent = save.slideSteer
      ? ["短行程", "标准行程", "长行程"][SLIDE_RANGES.indexOf(save.slideRange)] + " · 左右滑动"
      : "按下定中心，左右滑动";
    $("setting-autoDrift").closest("label").querySelector("small").textContent = save.slideSteer
      ? "滑过半程，入弯保持" : "按住方向入弯，松手小喷";
    opt.disabled = !save.autoGas;
    opt.closest("label").querySelector("small").textContent = save.autoGas
      ? "按住减速，松手加速" : "手动油门松手即可减速";
  }
  show("accelerate", present);
  pedal.dataset.pedal = brake ? "brake" : "gas";
  setText(pedal, brake ? "刹车" : "油门");
  pedal.setAttribute("aria-label", brake ? "按住刹车，松开加速" : "按住油门，松开减速");
  document.body.classList.toggle("manual-gas", present);
  $("touch-controls").classList.toggle("still", save.reduced);
  $("hud").classList.toggle("easy", !!easy);
  $("touch-controls").classList.toggle("slide", !easy && save.slideSteer);
  $("hud").classList.toggle("slide", !easy && save.slideSteer);
  setText(document.querySelector(".zone-left span"), save.slideSteer ? "左右滑动" : "点左半屏 · 左转");
  setText(document.querySelector(".zone-right span"), save.slideSteer ? "松手回正" : "点右半屏 · 右转");
  $("hud").classList.toggle("still", save.reduced);
}
const controls = bindTouchControls({
  root: $("touch-controls"),
  buttons: Object.fromEntries(
    [...document.querySelectorAll("[data-control]")].map((b) => [b.dataset.control, b]),
  ),
  isActive: () => mode === "race" && race.player.finish === null,
  slideSteering: () => !easy && save.slideSteer,
  slideReach: () => save.slideRange,
  onChange: (s, axis) => {
    // A new press except the brake counts as a start press, latched until
    // the next physics step sees it: a quick tap can begin and end between
    // two frames on a slow phone.
    const brake = brakePedal();
    if (axis !== slideAxis) {
      if (slideAxis === null) startTap = true;
      slideAxis = axis;
      const pad = $("touch-controls");
      pad.classList.toggle("tracking", axis !== null);
      pad.style.setProperty("--turn", String(axis ?? 0));
    }
    if (CONTROLS.every(k => s[k] === touch[k])) return;
    // Crossing the centre of a slide is not a new launch press.
    if (CONTROLS.some(k => s[k] && !touch[k] &&
      !(brake && k === "gas") && !(axis !== null && (k === "left" || k === "right")))) startTap = true;
    Object.assign(touch, s);
    $("hud").dataset.touch = CONTROLS.filter((k) => s[k])
      .map((k) => brake && k === "gas" ? "brake" : k).join(" ");
  },
  itemButton: $("item-button"),
  onItem: useItem,
  swapButton: $("swap-button"),
  onSwap: swapItems,
  specialButton: $("special-button"),
  onSpecial: useSpecial,
});
addEventListener("keydown", (e) => {
  if (
    ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Space", "ShiftLeft", "ShiftRight"].includes(
      e.code,
    ) &&
    mode === "race"
  )
    e.preventDefault();
  if ($("lobby-picker").open || (e.code === "Escape" && $("dialog").open)) return;
  if (reviewing && e.code === "Escape") { openPicker("garage"); return; }
  if (mode === "home" && setupOpen && e.code === "Escape" && !portrait.active && !scout.active) {
    $("garage-menu").click();
    $("garage-menu").focus({ preventScroll: true });
    return;
  }
  if (e.code === "KeyP" || e.code === "Escape") {
    e.preventDefault();
    if (mode === "race") pause();
    else if (mode === "paused") resume();
    return;
  }
  if (mode !== "race") return;
  if (race.player.finish !== null) {
    if (!e.repeat && (e.code === "Enter" || e.code === "Space")) {
      e.preventDefault();
      settleFinish();
    }
    return;
  }
  if (race.trial && !e.repeat && e.code === "KeyR" && !e.ctrlKey && !e.metaKey && !e.altKey) {
    startRace(race.track.index);
    return;
  }
  if (!e.repeat && ["ArrowUp", "KeyW", "Space", "ShiftLeft", "ShiftRight"].includes(e.code)) startTap = true;
  keys.add(e.code);
  if (easy) return;
  if (e.code === "Space" && !e.repeat) useItem();
  if (e.code === "KeyE" && !e.repeat) useSpecial();
  if (e.code === "KeyQ" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) swapItems();
});
addEventListener("keyup", (e) => keys.delete(e.code));
// Leaving the page in any way releases every key and finger.
function leave() {
  reel.pause();
  inputClear();
  if (mode === "race") pause();
  crash.disarm(); // a normal exit (another app, a locked phone), not a crash
}
addEventListener("blur", leave);
addEventListener("focus", () => screenPace.ask()); // low power mode may have been switched meanwhile
addEventListener("pagehide", leave);
document.addEventListener("visibilitychange", () => {
  lastPausePaint = -Infinity;
  if (document.hidden) {
    leave();
    audio.ctx?.suspend().catch(() => {});
  } else {
    screenPace.ask();
    if (audio.ctx && !audio.muted) audio.ctx.resume().catch(() => {});
  }
});
// A tap previews the boost mechanism. A drag spins the display stand
// with a little momentum, bounded even if pointer events arrive in a burst.
$("scene").addEventListener("pointerdown", e => {
  if (mode !== "home" || drag || e.button !== 0) return;
  orbitSpeed = 0;
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp, distance: 0 };
  $("scene").setPointerCapture(e.pointerId);
});
$("scene").addEventListener("pointermove", e => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, step = dx * .012;
  drag.distance += Math.hypot(dx, e.clientY - drag.y);
  if (drag.distance > 5) {
    revealArc = null;
    $("test-boost").classList.remove("firing");
    orbit += step;
    orbitSpeed = clamp(step * 1000 / Math.max(10, e.timeStamp - drag.at), -3, 3);
  }
  drag.x = e.clientX;
  drag.y = e.clientY;
  drag.at = e.timeStamp;
});
for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) {
  $("scene").addEventListener(ev, e => {
    if (drag?.id !== e.pointerId) return;
    const tap = ev === "pointerup" && drag.distance <= 5 && mode === "home";
    if (ev !== "pointerup" || e.timeStamp - drag.at > 80 || save.reduced) orbitSpeed = 0;
    drag = null;
    if (tap) {
      testBoost();
    }
  });
}
function getInput() {
  const pedalBrake = brakePedal() && touch.gas;
  const keyLeft = keys.has("ArrowLeft") || keys.has("KeyA");
  const keyRight = keys.has("ArrowRight") || keys.has("KeyD");
  if (easy) return {
    steer: Number(keyRight || touch.right) - Number(keyLeft || touch.left),
    throttle: true, assist: true, autoDrift: true, drift: false, brake: false, start: false,
  };
  const sliding = slideAxis !== null && !keyLeft && !keyRight;
  return {
    steer: sliding ? slideAxis :
      Number(keyRight || (slideAxis === null && touch.right)) -
      Number(keyLeft || (slideAxis === null && touch.left)),
    drift: touch.drift || keys.has("ShiftLeft") || keys.has("ShiftRight"),
    throttle: save.autoGas || touch.gas || keys.has("ArrowUp") || keys.has("KeyW"),
    brake: pedalBrake || keys.has("ArrowDown") || keys.has("KeyS"),
    assist: save.assist,
    // A soft correction cannot initiate auto-drift. Once engaged, ease
    // into the bend without prematurely releasing the drift.
    autoDrift: save.autoDrift && (!sliding || Math.abs(slideAxis) >= SLIDE_DRIFT || race.player.drifting),
    // Start boost: a press anywhere on the screen (steering halves, drift,
    // gas) or ↑ / W / Space / Shift, at the moment the countdown runs out.
    start:
      startTap ||
      slideAxis !== null ||
      touch.left ||
      touch.right ||
      touch.drift ||
      (touch.gas && !pedalBrake) ||
      keys.has("ArrowUp") ||
      keys.has("KeyW") ||
      keys.has("Space") ||
      keys.has("ShiftLeft") ||
      keys.has("ShiftRight"),
  };
}
// Short full-screen flash for lightning (skipped with reduced motion).
const flashEl = document.createElement("div");
flashEl.id = "flash";
flashEl.setAttribute("aria-hidden", "true");
document.body.append(flashEl);
function flash() {
  if (save.reduced || flashEl.getAnimations?.().some(a => a.playState === "running")) return;
  flashEl.classList.remove("on");
  void flashEl.offsetWidth; // restart the transition
  flashEl.classList.add("on");
}
// Red edge flash when the player is hit.
const hitEl = document.createElement("div");
hitEl.id = "hit-vignette";
hitEl.setAttribute("aria-hidden", "true");
document.body.append(hitEl);
function hitFlash() {
  if (save.reduced) return;
  hitEl.classList.remove("on");
  void hitEl.offsetWidth;
  hitEl.classList.add("on");
}
const near = (distance, metres) => Math.abs(race.gap(distance, race.player.distance)) < metres;
function processEvents() {
  const landed = [];
  for (const e of race.events) {
    if (e.type === "spring" || (e.type === "ring" && e.racer === 0)) {
      const rig = springRigs.find(x => x.plate === e.plate);
      if (rig) rig[e.type === "spring" ? "fired" : "cleared"] = race.time;
    }
    if (e.racer === 0 || e.type === "go") {
      audio.cue(e.type, e);
      // The regular HUD is throttled. Present these timing cues on the
      // frame of contact, after the last physics substep of that frame.
      if (e.type === "spring" || e.type === "ring" || e.type === "landing") uiTimer = 1;
      if (e.type === "spring") haptic(12);
      if (e.type === "ring" && !save.reduced) {
        // A short trail on each side of the car carries the colour out of
        // the hoop without a full-screen flash over the next bend.
        const p = race.player, at = race.track.sample(p.distance, p.lane);
        const carry = kartVelocity(p).multiplyScalar(.86);
        for (const side of [-1, 1]) {
          const point = at.p.clone().addScaledVector(at.right, side * 1.36);
          point.y += p.lift + .38;
          for (let i = 0; i < 4; i++) {
            point.y += .32;
            spark(point, i % 2 ? 0xffc342 : 0xffefaf, 0, carry);
          }
        }
      }
      if (e.type === "spring" && sprites && !save.reduced) {
        // Four pistons let go under the kart.
        const { plate } = e, carry = kartVelocity(race.player).multiplyScalar(.55);
        for (const side of [-1, 1]) for (const along of [-1.92, 1.24]) {
          const point = race.track.sample(plate.distance + along, plate.lane + side * (plate.half + .47)).p;
          point.y += .95;
          for (let i = 0; i < 3; i++) spark(point, i ? 0xffc65a : 0xcffff0, side, carry);
        }
      }
      if (e.type === "landing") {
        // Rubber meets the road: one soft puff behind each wheel.
        if (sprites && !save.reduced) for (const w of cars[0].userData.wheels) {
          w.mesh.getWorldPosition(wheelWorld);
          wheelWorld.y = race.track.sample(race.player.distance, race.player.lane).p.y + .16;
          for (let i = 0; i < 2; i++) puff(wheelWorld, smokeNow[0], .46, .5, kartVelocity(race.player).multiplyScalar(.42), 1.5);
        }
        haptic(e.clean ? 19 : 8);
        if (e.clean) kartMood(cars[0], "happy", .8);
      }
      if (!easy && e.type === "pickup" && e.slot === 1) {
        $("item-button").classList.remove("got");
        void $("item-button").offsetWidth;
        $("item-button").classList.add("got");
        if (race.player.itemsUsed === 0) commentary(touchLayout() ? "获得道具！点道具框使用" : "获得道具！按空格使用", 1.6);
      }
      if (e.type === "nitroQueue") {
        haptic(e.armed ? 14 : 6);
        notify(e.armed ? "连喷已就绪 · 再点可取消" : "已取消连喷，保留氮气", 1.05);
      }
      if (e.type === "nitro") {
        uiTimer = 1;
        haptic(15);
        if (easy) notify("氮气加速！", 1);
      }
      if (!easy && e.type === "nitroReady") {
        $("item-button").classList.remove("got");
        void $("item-button").offsetWidth;
        $("item-button").classList.add("got");
        if (!nitroTipShown && toastTimer <= 0) {
          nitroTipShown = true;
          notify("⚡ 氮气就绪！" + (touchLayout() ? "点 N₂O 键喷射" : "按空格喷射") + " · 最多存 2 管", 1.8);
        }
      }
      if (e.type === "draft") commentary("💨 尾流加速！", 0.9);
      if (!easy && e.type === "specialReady" && race.player.special >= 100 && toastTimer <= 0) {
        const hold = race.specialHold(), sp = SPECIALS[race.player.character.id];
        const tip = hold ? SPECIAL_HOLD[hold].label : touchLayout() ? "点必杀键释放" : "按 E 释放";
        notify(sp.name + "已就绪 · " + tip, 1.6, hold || "ready");
      }
      if (e.type === "dash") burst(cars[0].position.clone().add(new T.Vector3(0, 1, 0)), 14, 0xffd36b, kartVelocity(race.player));
      if (e.type === "item") {
        notify(ITEMS[e.item].icon + (easy ? " 自动使用" : " ") + ITEMS[e.item].name + "！", 1.3);
        if (e.item === "bolt") burst(cars[0].position.clone().add(new T.Vector3(0, 2, 0)), 25, 0xffec8c, kartVelocity(race.player));
      }
      if (e.type === "wall" || e.type === "hit" || e.type === "driftLevel" || e.type === "drift" || e.type === "pickup" || e.type === "special")
        haptic(e.type === "hit" ? 40 : e.type === "wall" ? 22 : 10);
      if (e.type === "wall") {
        // Bounced off the rail: sparks off the wheels on the rail side (more
        // for a square hit), a jolt of the camera and a startled face. The
        // tip only comes now and then, not on every bounce.
        const side = e.side || Math.sign(race.player.lane) || 1,
          impact = e.impact || 0;
        if (e.drift > 0) notify("撞墙啦！漂移被打断，没有加速", 1.3);
        else if (clock - lastWallTip > 6) commentary("碰到护栏会反弹减速，松开方向调整一下", 1.3);
        lastWallTip = clock;
        // (Body -x is the kart's right, +lane.) Sparks fly back off the rail.
        const away = race.track.sample(race.player.distance, race.player.lane).right.multiplyScalar(-side * 4).add(kartVelocity(race.player));
        for (const w of cars[0].userData.wheels) {
          if (Math.sign(w.pivot.position.x) === side) continue;
          w.mesh.getWorldPosition(wheelWorld);
          for (let j = 0; j < 3 + Math.round(impact * 6); j++) spark(wheelWorld, j % 3 ? 0xffc36b : 0xfff3d0, 0, away);
        }
        if (!save.reduced) cam.shake = Math.max(cam.shake, 0.35 + 0.5 * impact);
        kartMood(cars[0], "surprise", 0.7);
        emote(cars[0], impact > 0.4 ? "💥" : "💦", 0.9);
      }
      if (e.type === "bump") {
        const strength = e.strength || 0.3;
        if (!save.reduced && strength > 0.45) cam.shake = Math.max(cam.shake, 0.25 * strength);
        if (strength > 0.5) emote(cars[0], "💢", 0.8);
      }
      if (e.type === "guardBlock") {
        notify("✨ 必杀无敌！攻击无效", 1.1);
        burst(cars[0].position.clone().add(new T.Vector3(0, 1.2, 0)), 22, 0xffe37a, kartVelocity(race.player));
        emote(cars[0], "✨", 0.9);
      }
      if (e.type === "rescue") notify("正在返回赛道…", 1.2);
      if (e.type === "hit") {
        notify("打滑啦！短暂无敌保护中", 1.7);
        emote(cars[0], "💫", 1.2);
        cam.shake = save.reduced ? 0 : 1;
        hitFlash();
        burst(cars[0].position.clone().add(new T.Vector3(0, 1, 0)), 18, 0xffbf80, kartVelocity(race.player));
      }
      if (e.type === "block") notify("泡泡护盾挡住了攻击！", 1.8);
      if (e.type === "drift") {
        if (!easy && touchLayout() && save.autoDrift && !save.learnedDrift) {
          save.learnedDrift = true;
          persist();
        }
        if (e.cut) {
          uiTimer = 1;
          haptic(14);
          if (!save.learnedCut) {
            save.learnedCut = true;
            persist();
          }
        } else commentary(["", "蓝色加速！", "橙色超级加速！", "紫色完美加速！"][e.level], 1.1);
        burst(cars[0].position, 10 + e.level * 8, DRIFT_SPARKS[e.level], kartVelocity(race.player));
      }
      if (e.type === "driftLevel") {
        // The tier changes colour with a pop of sparks from the rear wheels.
        const carry = kartVelocity(race.player);
        for (const w of cars[0].userData.wheels)
          if (!w.front) {
            w.mesh.getWorldPosition(wheelWorld);
            for (let j = 0; j < 5 + e.level * 2; j++) spark(wheelWorld, DRIFT_SPARKS[e.level], w.mesh.position.x > 0 ? 1 : -1, carry);
          }
      }
      if (e.type === "go") {
        $("hud").dataset.phase = race.phase;
        banner("出发！", "", 0.8);
      }
      if (e.type === "rocketStart") {
        banner(e.perfect ? "完美起步！" : "起步加速！", "", 1.3);
        kartMood(cars[0], "happy", 1.2);
        if (e.perfect && !save.reduced) emote(cars[0], "✨", .65);
      }
      if (!easy && e.type === "startEarly") notify(touchLayout() ? "按早啦！白线进绿区时再点屏幕" : "按早啦！白线进绿区时再按 ↑ 或空格", 1.8);
      if (e.type === "item" && e.item === "rocket") banner("🚀 火箭冲刺！", "自动驾驶 · 撞开挡路的车", 1.3);
      if (e.type === "lap") {
        // Update all three readouts together, including the main stopwatch.
        // Otherwise it could trail the split by up to a HUD refresh interval.
        uiTimer = 1;
        const final = e.lap === race.laps;
        if (final) audio.finalLap();
        else audio.secondLap();
        const times = race.player.lapTimes, i = e.lap - 2;
        const split = ticks(times[i]) - ticks(times[i - 1] || 0);
        const gap = inChallenge && Number.isFinite(times[i])
          ? " · 比示范" + challengeGap(ticks(times[i]) - CHALLENGE_TIMES[race.track.index][i])
          : reference && Number.isFinite(times[i]) ? " · " + deltaLabel(times[i] - reference.laps[i]) : "";
        const text = Number.isFinite(split)
          ? (inChallenge ? "累计 " + formatTicks(ticks(times[i])) : "上圈 " + formatTicks(split)) + gap
          : race.track.config.name;
        // Starting a rocket right before the line used to erase its cue.
        // Keep both facts visible in one banner, with the split intact.
        const detail = race.player.rocket > 0 ? "🚀 火箭冲刺 · " + text : text;
        banner(final ? "最后一圈！" : "第 " + e.lap + " 圈", detail, 1.35);
      }
      if (e.type === "finish") {
        uiTimer = 1;
        inputClear();
        $("hud").classList.add("crossed");
        show("status-effect", false);
        audio.finish(e.rank);
        kartMood(cars[0], "happy", 3);
        emote(cars[0], e.rank <= 3 ? "❤" : "♪", 3);
        // Confetti in every colour.
        const at = cars[0].position.clone().add(new T.Vector3(0, 2.4, 0)),
          carry = kartVelocity(race.player);
        if (sprites) confetti(at, carry, e.rank <= 3 ? 110 : 50, 13);
        else for (const col of CONFETTI) burst(at, 12, col, carry);
        const previous = save.records[raceRecordKey()];
        const gap = previous ? ticks(race.player.finish) - ticks(previous) : null;
        const delta = gap === null ? "" : !gap ? " · 与最佳持平" :
          " · 比最佳" + (gap < 0 ? "快 " : "慢 ") + (Math.abs(gap) / 1000).toFixed(3) + " 秒";
        banner("第 " + e.rank + " 名 · 冲线！", timeText(race.player.finish) + delta, 10);
        show("finish-now", !race.trial);
        burst(cars[0].position.clone().add(new T.Vector3(0, 2, 0)), 70, 0xffdc7b, kartVelocity(race.player));
      }
    }
    // Feedback for what happens around the player, not only to it (V2 showed
    // nothing when the player's shell or banana hit someone).
    if (e.type === "hit" && e.owner === 0 && e.racer !== 0) landed.push(race.racers[e.racer].name);
    // Other karts bouncing off the rail or shrugging off a hit nearby.
    if (e.racer > 0 && cars[e.racer]) {
      const who = race.racers[e.racer];
      if (e.type === "wall" && near(who.distance, 45)) {
        const k = cars[e.racer];
        const away = race.track.sample(who.distance, who.lane).right.multiplyScalar(-(e.side || 1) * 4).add(kartVelocity(who));
        for (let j = 0; j < 4 + Math.round((e.impact || 0) * 5); j++) spark(k.position.clone().add(new T.Vector3(0, 0.4, 0)), 0xffc36b, 0, away);
        if (near(who.distance, 25)) audio.cue("wallFar", e);
        kartMood(k, "surprise", 0.6);
      }
      if (e.type === "guardBlock" && near(who.distance, 60)) {
        burst(cars[e.racer].position.clone().add(new T.Vector3(0, 1.2, 0)), 14, 0xffe37a, kartVelocity(who));
        emote(cars[e.racer], "✨", 0.8);
      }
      if (e.type === "hit") emote(cars[e.racer], "💫", 1.1);
    }
    if (e.type === "pop" && near(e.distance, 70)) {
      const at = race.track.sample(e.distance, e.lane).p.add(new T.Vector3(0, 0.9, 0));
      burst(at, 14, 0xffe0a6, kartVelocity(race.racers.find((r) => Math.abs(r.distance - e.distance) < 0.01) || race.player));
      if (near(e.distance, 40)) audio.cue("pop");
    }
    if ((e.type === "pickup" || e.type === "boxBreak") && e.box != null) {
      const i = race.boxes.findIndex((b) => b.id === e.box);
      if (i >= 0 && near(race.boxes[i].distance, 60)) {
        // The box bursts into rainbow shards; yours flies apart bigger.
        const mine = e.racer === 0;
        shatter(pickupMeshes[i].position, mine ? 14 : 7, mine ? kartVelocity(race.player) : null);
        burst(pickupMeshes[i].position, mine ? 10 : 4, 0xffffff);
        // Someone else's pickup: the box pops and regrows at once (it is
        // still there for you; boxes are per racer).
        if (!mine) pickupMeshes[i].userData.pop = 0;
      }
    }
    if (e.type === "special") {
      const who = race.racers[e.racer],
        sp = SPECIALS[e.kind];
      if (e.racer === 0) {
        cutIn(who, sp); // (its sound plays with the player's other events above)
        burst(cars[0].position.clone().add(new T.Vector3(0, 1.6, 0)), 30, new T.Color(who.character.color).getHex(), kartVelocity(who));
      } else if (near(who.distance, 60)) {
        commentary(sp.icon + " " + who.name + " · " + sp.name + "！", 1.2);
        audio.cue("specialFar");
        emote(cars[e.racer], "✨", 1);
      }
      if (e.kind === "bear" && who.chargeTarget === 0 && e.racer !== 0) notify("⚠ " + who.name + "冲过来了！快躲开", 1.6);
      if (e.kind === "nova" && e.racer !== 0 && race.meteors.some((m) => m.target === 0)) notify("☄ 流星来袭！", 1.4);
    }
    if (e.type === "meteor" && near(e.distance, 90)) {
      const at = race.track.sample(e.distance, e.lane).p.add(new T.Vector3(0, 0.6, 0));
      burst(at, 22, 0xff8a3a);
      burst(at, 10, 0xffe08a);
      if (e.racer !== 0) audio.cue("meteor");
      else cam.shake = save.reduced ? 0 : 1;
    }
    if (e.type === "coin" && e.racer !== 0 && e.coin != null) {
      const i = race.coins.findIndex((c) => c.id === e.coin);
      if (i >= 0 && near(race.coins[i].distance, 50)) coinMeshes[i].userData.pop = 0;
    }
    if (e.type === "item" && e.item === "bolt") {
      flash();
      audio.cue("zap");
    }
    if (e.type === "end") showResult();
  }
  if (landed.length) {
    notify("🎯 命中 " + (landed.length > 2 ? landed.length + " 位对手" : landed.join("、")) + "！", 1.5);
    audio.cue("score");
    kartMood(cars[0], "happy", 0.9);
  }
  race.events = [];
}
// Reuse the same fixed-step simulation to settle the field when the player skips the wait.
function settleFinish() {
  if (mode !== "race" || race.player.finish === null) return;
  while (race.phase === "racing") race.step(STEP, {});
  race.events.length = 0;
  showResult();
}
$("finish-now").onclick = settleFinish;
function updatePace(p) {
  const el = $("pace-delta");
  if (reference && race.phase === "racing" && p.distance > 1) {
    const diff = race.time - reference.crossing(p.distance);
    const name = guidance ? "示范" : "最佳";
    setText("pace-name", Math.abs(diff) < .005 ? "与" + name + "持平" : (diff < 0 ? "领先" : "落后") + name);
    setText(el, deltaLabel(diff));
    el.dataset.pace = Math.abs(diff) < .005 ? "" : diff < 0 ? "early" : "late";
  } else {
    setText("pace-name", guidance ? "金牌示范" : personalBest ? "个人最佳" : "金牌目标");
    setText(el, timeText(reference?.time || TRIAL_TARGETS[race.track.index][0]).slice(0,8));
    el.dataset.pace = "";
  }
}

// Inspect the new model, without auto-equipping it or changing a cup roster.
$("dialog-content").addEventListener("click",e=>{
  const reward = e.target.closest("[data-reward]");
  if (!reward || mode !== "result") return;
  const k = KARTS[reward.dataset.reward];
  if (!k || !canDrive(k.id)) return;
  goHome();
  const filter = $("series-select");
  filter.value = k.series;
  filter.onchange();
  focusKart = k.id;
  garageTab("karts");
  openPicker("garage");
  $("karts").querySelector('[data-kart="' + k.id + '"]').focus({preventScroll:true});
});
function showTrialResult(p, previous, improved, unlock, license) {
  const index = race.track.index;
  const medal = medalFor(index, p.finish);
  const gap = previous ? deltaLabel((ticks(p.finish) - ticks(previous))/1000) : "";
  let recorded = false;
  if (improved) {
    pendingGhosts.delete(index);
    const raw = recorder.pack(race);
    if (raw && readGhost(raw, race.track, p.finish)) {
      pendingGhosts.set(index, {time:p.finish, raw});
      recorded = true;
    }
  }
  flushPendingGhosts();
  const target = medal === -1 ? 2 : medal-1;
  const hint = target >= 0 ? "距" + MEDALS[target] + "还差 " +
    ((ticks(p.finish) - ticks(TRIAL_TARGETS[index][target])) / 1000).toFixed(3) + " 秒" :
    "快于金牌线 " + ((ticks(TRIAL_TARGETS[index][0]) - ticks(p.finish))/1000).toFixed(3) + " 秒";
  const splits = p.lapTimes.map((t, i, all) => ticks(t) - ticks(all[i-1] || 0));
  const fastest = splits.indexOf(Math.min(...splits));
  const rows = splits.map((t,i) => {
    const vs = personalBest ? (t - ticks(personalBest.laps[i]) + ticks(personalBest.laps[i-1] || 0)) / 1000 : 0;
    return '<tr><th scope="row">第 ' + (i + 1) + ' 圈' + (i === fastest ? '<em>最快</em>' : '') +
      '</th><td>' + formatTicks(t) + '</td><td class="' + (vs > 0 ? 'slower' : '') + '">' +
      (personalBest ? deltaLabel(vs) : "—") + '</td></tr>';
  }).join("");
  const headline = !previous ? "首次计时" : improved ? "刷新个人最佳" : "计时完成";
  const tip = p.walls > 1 ? "碰栏 " + p.walls + " 次，试试提前松开方向。" :
    p.nitroCharges ? "冲线还剩 " + p.nitroCharges + " 管氮气，出弯就用。" :
    p.springs > p.springBoosts ? "落地前对齐金环，还能再拿短喷。" :
    !p.cuts ? "弯中蓄力后，松漂移并反打方向试试。" : "连好下一段弯，挑战更快单圈。";
  const trace = progressUnsaved ? saveWarning :
    pendingGhosts.has(index) ? "最佳影子暂存于本页" :
    improved ? (recorded ? "已保存最佳影子" : "本次未保存影子") : "最佳 " + timeText(previous);
  modal('<section class="trial-result"><div class="trial-hero" data-medal="' + medal +
    '"><div class="trial-kicker">' + race.track.config.name + '　/　单人计时</div>' +
    '<div class="trial-headline"><h2>' + headline + '</h2><span>' + (MEDALS[medal] || "完赛") + '</span></div>' +
    '<strong id="result-time">' + timeText(p.finish) + '</strong>' + (previous ? '<b>' + gap + ' s</b>' : '') +
    '<p>' + hint + ' · ' + trace + '</p></div>' +
    '<div class="trial-goals">' + goalsHTML(index, p.finish) + '</div>' +
    '<table class="trial-splits"><thead><tr><th>圈次</th><th>单圈时间</th><th>对比原纪录</th></tr></thead><tbody>' + rows + '</tbody></table>' +
    '<div class="trial-tips"><b>反打 ' + p.cuts + '　·　漂移加速 ' + p.drifts + '　·　氮气 ' + p.nitroUsed +
    '</b><p>' + tip + '</p></div>' +
    rewardHTML(unlock) +
    (license ? '<div class="career-reward">' + save.trackLicense + ' 星赛道已开放</div>' : '') +
    '</section><div class="dialog-actions sticky-actions"><button id="next-race" class="primary">' +
    (save.guide === "auto" && (improved ? recorded : personalBest) ? "追赶影子" : "再跑一次") +
    '</button><button id="back-home" class="secondary">返回车库</button></div>');
  if (improved || medal === 0) celebrate(60);
  $("back-home").onclick = goHome;
  $("next-race").onclick = () => startRace(index);
}

// Replay borrows the race meshes while the results are open. Only scenery,
// road fixtures and the selected drivers belong to this view. In particular,
// don't put a missile, pickup, skid mark or reticle from the finish at t=0.
let tape = null, reelObjects = [], reelPoses = [];
const reelTag = new T.Vector3();
const reel = raceReel({
  clock: timeText,
  cue: () => audio.cue("tap"),
  prepare() {
    const objects = [...raceGroup.children, sprites?.group, skids?.mesh, particleMesh, shardMesh].filter(Boolean);
    reelObjects = objects.map(o => [o, o.visible]);
    for (const o of objects) o.visible = !!o.userData.roadFixture;
    reelPoses = cars.map(k => {
      const d = k.userData, old = { vis: d.vis, fade: d.fade, emote: d.emote };
      d.vis = { ...d.vis, cheer: 0, moodTime: 0, hop: 0, pitch: 0, kick: 0, look: 0 };
      if (d.emote) d.emote.sprite.visible = false;
      d.emote = null;
      return old;
    });
    nitroLight.intensity = 0;
    if (post) post.uniforms.rush.value = 0;
    audio.courseMusic(themeOf(race.track.index));
  },
  paint(focus, peer, time, delta, sizing, { jump, clips }) {
    const track = race.track;
    const aim = jump ? frameJump(camera, track, focus, jump, sizing) : frameRun(camera, track, focus, peer, sizing);
    sun.position.copy(aim).addScaledVector(sunDir, 56);
    sun.target.position.copy(aim);
    world.sky.position.copy(camera.position);
    const pass = { time, gap: (a,b) => race.gap(a,b) };
    // Boards and hoops answer to the player's own flights on the tape. The
    // times left over from the race itself would play backwards here.
    for (const rig of springRigs) {
      const shot = clips.filter(c => c.plate === rig.plate && c.time <= time).pop();
      rig.update(pass, focus.distance, save.reduced, {
        fired: shot ? shot.time : -10,
        cleared: shot?.scored && shot.gate.time <= time ? shot.gate.time : -10,
        through: jump?.plate === rig.plate,
        line: hoopLine(rig.plate, focus, race.gap(rig.plate.distance + SPRING.gate, focus.distance)),
        lens: camera.position,
      });
    }
    for (const k of cars) k.visible = false;
    function place(p) {
      const k = cars[p.id], d = k.userData, s = track.sample(p.distance, p.lane), height = airborne(p);
      k.position.copy(s.p);
      k.position.y += .08 + height;
      k.rotation.set(-Math.asin(s.t.y), s.yaw, s.roll, "YXZ");
      k.visible = true;
      if (renderer.software) d.fade = 1;
      else if (p.id) setKartFade(k, 1);
      const rise = height * Math.sqrt(Math.max(0, 1 - s.t.y * s.t.y));
      d.shadow.position.set(-rise*Math.sin(s.roll), .015-rise*Math.cos(s.roll), -height*s.t.y);
      d.shadow.material.opacity = .26 / (1 + height * .43);
      if (delta === null) {
        // Jumping along the tape should not play a false ignition, drift hop
        // or a hard deceleration from a completely unrelated frame.
        const powered = !!(p.boost || p.rocket || p.star || p.guard || p.charge);
        Object.assign(d.vis, {
          active: !!(p.boost || p.star), wasDrifting: p.drifting, boostCount: p.boostCount,
          speed: p.speed, accel: 0, hop: 0, kick: 0, jetAge: 1,
          kind: p.boostKind || "item", nitro: p.braking ? 0 : p.boost,
          morph: powered ? 1 : 0, morphV: 0, pitch: 0, guard: p.guard > 0 ? 1 : 0,
          scale: p.small ? .7 : 1, slip: Math.atan2(p.lateral, Math.max(8, p.speed)) * .9,
          drift: p.drifting ? p.driftDirection * .42 : 0,
        });
      }
      animateKart(k, time, p, delta ?? .08, false, {
        curve: track.curvature(p.distance), camera, reduced: save.reduced, low: !renderer.shadowMap.enabled,
      });
    }
    place(focus);
    let tag = null;
    if (peer && peer.distance > focus.distance - 11 && peer.distance < focus.distance + 125) {
      place(peer);
      const k = cars[peer.id];
      reelTag.copy(k.position);
      reelTag.y += 3.05 * k.scale.y;
      reelTag.project(camera);
      if (reelTag.z >= -1 && reelTag.z <= 1) {
        tag = { x: (1 + reelTag.x) * sizing.width * .5, y: (1 - reelTag.y) * sizing.height * .5 };
      }
    }
    animateScenery(world, time, null);
    updateWorldFx(time);
    if (renderer.software) renderer.last = -Infinity;
    paintScene();
    return jump ? hoopMarks(camera, track, jump, sizing) : tag;
  },
  restore() {
    for (const [object, visible] of reelObjects) object.visible = visible;
    reelPoses.forEach(({vis, fade, emote}, i) => {
      const k = cars[i];
      k.userData.vis = vis;
      k.userData.emote = emote;
      if (renderer.software) k.userData.fade = fade;
      else if (i) setKartFade(k, fade);
    });
    reelPoses = [];
    reelObjects = [];
    camera.clearViewOffset();
    audio.menu();
    lastPausePaint = -Infinity;
  },
  failed(e) {
    console.warn("Race review", e);
    const btn = $("open-reel");
    if (btn) { btn.textContent = "回看不可用"; btn.disabled = true; }
  },
});
function offerReel() {
  if (!tape || tape.count < 2 || tape.start >= tape.end) return;
  const button = document.createElement("button");
  button.id = "open-reel";
  button.type = "button";
  button.textContent = "3D 回看";
  button.setAttribute("aria-haspopup", "dialog");
  button.setAttribute("aria-controls", "reel-view");
  button.onclick = () => {
    if (mode === "result" && !contextLost) reel.start(race, tape, save.reduced, button);
  };
  const tabs = $("recap-tabs");
  if (tabs) {
    tabs.classList.add("has-reel");
    tabs.append(button);
  } else $("dialog-content").querySelector(".trial-splits").after(button);
}

function revealRecap() {
  const panel = $("dialog-content").querySelector("#recap-splits:not(.hidden), #recap-compare:not(.hidden)");
  if (!panel || !$("dialog").open || !$("next-race")) return;
  // A landscape tablet still uses one column. Check whether the sticky
  // action bar actually spans the panel rather than guessing by orientation.
  const bounds = panel.getBoundingClientRect();
  const bar = $("next-race").parentElement.getBoundingClientRect();
  if (bar.right <= bounds.left || bar.left >= bounds.right) return;
  const extra = bounds.bottom + 2 - bar.top;
  if (extra > 0) $("dialog").scrollTop += Math.ceil(extra);
}
addEventListener("resize", () => {
  if (mode === "result") requestAnimationFrame(revealRecap);
});

// Always compare the race just run. In the last leg of a cup the
// standings tab instead shows cumulative points across all three legs.
function bindComparison(standings) {
  const player=race.player, rivals=standings.filter(r=>r!==player);
  const tabs=$("recap-tabs"), board=$("recap-board"), report=$("recap-compare"), splits=$("recap-splits");
  const select=$("recap-rival");
  for(const r of rivals) select.add(new Option("第 "+race.rank(r)+" 名 · "+r.name,String(r.id)));
  const speed=race.rules==="speed";
  function showReport() {
    const other=race.racers[Number(select.value)];
    const finish=r=>r.finish===null?"未完赛":timeText(r.finish);
    const lap=r=>r.lapTimes.length?formatTicks(Math.min(...r.lapTimes.map((t,i)=>ticks(t)-ticks(r.lapTimes[i-1]||0)))):"—";
    const measures=[
      ["座驾",r=>KARTS[r.kart].name],
      ["发车 → 名次",r=>(r.gridSlot<3?"后排":r.gridSlot<5?"中排":"前排")+" → "+race.rank(r)],
      ["本站用时",finish],
      ["最快一圈",lap],
      ["直线极速",r=>straightSpec(CHARACTERS.find(c=>c.id===r.character.id),KARTS[r.kart]).top.toFixed(1)],
      ["实测峰值",r=>(r.peakSpeed*3.6).toFixed(1)],
      [speed?"漂移 / 氮气":"道具 / 必杀",r=>speed?r.drifts+" / "+r.nitroUsed:r.itemsUsed+" / "+r.specialsUsed],
      ["穿环短喷 / 碰栏",r=>r.springBoosts+" / "+r.walls]
    ];
    const gap=other.finish===null?null:ticks(player.finish)-ticks(other.finish);
    const headline=gap===null?"对手未完赛":!gap?"用时相同":(gap>0?"慢 ":"快 ")+(Math.abs(gap)/1000).toFixed(3)+" 秒";
    $("recap-data").innerHTML='<thead><tr><th scope="col">'+player.name+' · 你</th><th scope="col">'+headline+
      '</th><th scope="col">'+other.name+'</th></tr></thead><tbody>'+
      measures.map(([label,measure])=>'<tr><td>'+measure(player)+'</td><th scope="row">'+label+
        '</th><td>'+measure(other)+'</td></tr>').join("")+'</tbody>';
  }
  select.onchange=showReport;
  function showTab(b) {
    const compare=b.id==="view-compare";
    if(compare)showReport();
    board.classList.toggle("hidden",b.id!=="view-board");
    splits?.classList.toggle("hidden",b.id!=="view-splits");
    report.classList.toggle("hidden",!compare);
    for(const tab of tabs.children) if (tab.id !== "open-reel") tab.setAttribute("aria-pressed",String(tab===b));
    if (b.id !== "view-board") revealRecap();
  }
  for (const tab of tabs.children) tab.onclick = () => {
    showTab(tab);
    audio.cue("tap");
  };
  if (splits) showTab($("view-splits"));
}
function showResult() {
  if (ended) return;
  ended = true;
  show("finish-now", false);
  show("turn-coach", false);
  mode = "result";
  crash.disarm();
  inputClear();
  show("countdown", false);
  show("banner", false);
  const p = race.player,
    rank = race.rank(),
    key = raceRecordKey(),
    speedRace = race.rules === "speed",
    previous = race.trial ? trialBest(race.track.index) : validTime(save.records[key]) ? save.records[key] : null,
    newRecord = !previous || p.finish < previous;
  if (newRecord) save.records[key] = p.finish;
  save.races++;
  const unlock = newlyEarned(save);
  const newLicense = !save.openGarage && stars[race.track.index] === save.trackLicense && save.trackLicense < 5;
  if (newLicense) save.trackLicense++;
  const standings = race.standings();
  if (cup) {
    const pts = [15, 12, 10, 8, 6, 4, 2, 1];
    standings.forEach((r, i) => (cup.scores[r.id] += pts[i]));
    const key = cupKey(cup.index, race.rules);
    if (cup.round + 1 < CUPS[cup.index].tracks.length) {
      save.checkpoints[key] = { round: cup.round + 1, scores: [...cup.scores], character: race.player.character.id, kart: race.player.kart, opponentKarts: cup.opponentKarts };
    } else delete save.checkpoints[key];
  }
  persist();
  if (race.trial) {
    showTrialResult(p, previous, newRecord, unlock, newLicense);
    offerReel();
    return;
  }
  const cupTracks = cup ? CUPS[cup.index].tracks : null,
    finalCup = cup && cup.round === cupTracks.length - 1,
    overall = cup
      ? [...race.racers].sort(
          (a, b) => cup.scores[b.id] - cup.scores[a.id] || standings.indexOf(a) - standings.indexOf(b),
        )
      : null;
  const displayRank = finalCup ? overall.findIndex((r) => r.id === 0) + 1 : rank,
    podium = displayRank <= 3,
    delta = previous ? Math.abs(p.finish - previous).toFixed(2) : null;
  // A cup on the podium earns its trophy (the best one is kept).
  let trophy = "";
  if (finalCup && podium) {
    const k = cupKey(cup.index, race.rules),
      before = save.cups[k];
    if (!before || displayRank < before) {
      save.cups[k] = displayRank;
      persist();
      trophy = '<div class="new-record trophy-won">' + TROPHY[displayRank] + " 获得" + CUPS[cup.index].name + (displayRank === 1 ? "金杯" : displayRank === 2 ? "银杯" : "铜杯") + "！<small>" + classLabel() + (race.rules === "speed" ? " · 竞速" : " · 道具") + "</small></div>";
    }
  }
  modal(
    '<section class="result-summary"><div class="result-top rank-' +
      Math.min(displayRank, 4) +
      '"><span class="dialog-eyebrow">' +
      (finalCup ? CUPS[cup.index].tag + " · FINAL RESULTS" : inChallenge ? "GRID CHALLENGE" : race.rush ? "NITRO RUSH · FINISH LINE" : speedRace ? "SPEED RACE · FINISH LINE" : "FINISH LINE, HAPPY TIMES") +
      '</span><div class="medal" aria-hidden="true"><i></i><b>' +
      displayRank +
      "</b><em>" +
      (displayRank === 1 ? "WINNER" : podium ? "PODIUM" : "FINISH") +
      "</em></div><h2>" +
      (finalCup
        ? CUPS[cup.index].name + " · 总第 " + displayRank + " 名！"
        : rank === 1
          ? "冠军！快乐领跑。"
          : "第 " + rank + (podium ? " 名 · 登上领奖台！" : " 名完赛")) +
      "</h2><p>" +
      race.track.config.name +
      " · " +
      classLabel(race.difficulty) + (race.sameKart ? " · 全员同款" : "") + (usedEasy ? " · 轻松驾驶" : "") +
      (inChallenge ? " · 同场挑战</p>" : race.rush ? " · 氮气冲刺</p>" : speedRace ? " · 竞速赛</p>" : "</p>") +
      trophy +
      rewardHTML(unlock) +
      (newLicense ? '<div class="career-reward">' + save.trackLicense + ' 星赛道已开放 · ' + TRACKS[byStars.find(i => stars[i] === save.trackLicense)].name + '</div>' : "") +
      (progressUnsaved ? saveWarning : newRecord
        ? '<div class="new-record">✦ ' + (previous ? "刷新个人最佳纪录！" : "首次完赛已记录") + (delta ? "<small>比之前快 " + delta + " 秒</small>" : "") + "</div>"
        : '<div class="record-gap">个人最佳 ' + timeText(previous) + " · 这次慢 " + delta + " 秒</div>") +
      '</div><div class="result-stats"><div><small>' +
      (finalCup ? "末站用时" : "完赛时间") +
      '</small><b id="result-time">' +
      timeText(p.finish) +
      "</b></div><div><small>漂移加速</small><b>" +
      p.drifts +
      (speedRace
        ? " 次</b></div><div><small>氮气 · 尾流</small><b>" + p.nitroUsed + " · " + p.drafts
        : " 次</b></div><div><small>道具 · 必杀</small><b>" + p.itemsUsed + " · " + p.specialsUsed) +
      ' 次</b></div></div>' +
      '<div class="spring-score">' + [
        p.cuts ? "反打 " + p.cuts + " 次" : "",
        p.springs ? "起跳 " + p.springs + " / " + tape.log.chances + " 次" : "",
        p.springs ? "穿环短喷 " + p.springBoosts + " 次" : "",
      ].filter(Boolean).join(" · ") + '</div></section>' +
      '<section class="recap"><div id="recap-tabs" aria-label="比赛结果" role="group">' +
      '<button id="view-board" aria-controls="recap-board" aria-pressed="true">' + (finalCup ? "杯赛总榜" : "本站排名") + '</button>' +
      '<button id="view-compare" aria-controls="recap-compare" aria-pressed="false">本站对比</button>' +
      (inChallenge ? '<button id="view-splits" aria-controls="recap-splits" aria-pressed="false">分圈追时</button>' : '') +
      '</div>' +
      '<table id="recap-board" class="result-table"><tbody>' +
      (finalCup ? overall : standings)
        .map(
          (r, i) =>
            '<tr class="' +
            (r.id === 0 ? "me" : "") +
            '" style="--i:' +
            i +
            '"><td>' +
            String(i + 1).padStart(2, "0") +
            '</td><td><i style="background:' +
            r.character.color +
            '"></i>' +
            r.name +
            (r.id === 0 ? " · 你" : "") +
            ' <small class="finish-kart">' + KARTS[r.kart].name + "</small></td><td>" +
            (finalCup ? cup.scores[r.id] + " 分" : r.finish !== null ? timeText(r.finish) : "未完赛") +
            "</td></tr>",
        )
        .join("") +
      '</tbody></table><div id="recap-compare" class="hidden">' +
      '<label>对比车手<select id="recap-rival"></select></label>' +
      '<table id="recap-data" aria-live="polite"></table>' +
      '<div class="recap-note">速度单位 km/h。直线极速不含加成，实测峰值含加速效果。</div></div>' +
      (inChallenge ? challengeSummary(p) : '') + '</section>' +
      (cup && !finalCup
        ? '<p class="cup-summary">你的杯赛积分：' +
          cup.scores[0] +
          " 分 · 下一站 " +
          TRACKS[cupTracks[cup.round + 1]].name +
          "</p>"
        : "") +
      '<div class="dialog-actions sticky-actions"><button id="next-race" class="primary">' +
      (cup && !finalCup ? "下一站 · 继续争冠" : "再来一场") +
      '</button><button id="back-home" class="secondary">返回车库</button></div>',
  );
  bindComparison(standings);
  offerReel();
  // The card celebrates: the time counts up, and a podium gets confetti.
  countUp($("result-time"), p.finish, timeText);
  celebrate(displayRank === 1 ? 120 : podium ? 60 : 0);
  if (podium) haptic(30);
  $("back-home").onclick = goHome;
  $("next-race").onclick = () => {
    if (cup && !finalCup) {
      cup.round++;
      startRace(cupTracks[cup.round]);
    } else if (cup) {
      // The same cup again, from its first race.
      cup = { index: cup.index, round: 0, scores: Array(8).fill(0) };
      startRace(CUPS[cup.index].tracks[0]);
    } else startRace(race.track.index);
  };
}
// Write text only when it changes: an unchanged textContent write still
// replaces the node and costs a style and layout pass (V2.5 did ~30 of
// those ten times a second).
function setText(el, text) {
  if (typeof el === "string") el = $(el);
  text = String(text);
  if (el.textContent !== text) el.textContent = text;
}
function setVar(el, name, value) {
  if (el.style.getPropertyValue(name) !== value) el.style.setProperty(name, value);
}
// Measure on entry and rotation. During a race the progress dots use
// transforms and the rear indicators need no layout reads.
let progressWidth = 0, lastDriftFill = -1;
function measureHUD() {
  progressWidth = $("progress").clientWidth;
}
addEventListener("resize", () => race && measureHUD());
// Show the meter before the input window opens. Both the cursor and the
// key prompt use the same clock as the physics step, including after a pause.
const launchPreview = 2 * START.window;
function launchHint() {
  const hint = $("start-hint");
  const { timing, message } = startCue(START, race.countdown, race.player, touchLayout());
  setText("launch-text", message);
  if (hint.dataset.timing !== timing) hint.dataset.timing = timing;
  $("launch-cursor").style.left = 100 * (1 - race.countdown / launchPreview) + "%";
}

// Release thresholds follow the shared drift rules, including short and
// tall HUD layouts. The markers stay still while the bar scales under them.
for (const [i, name] of [[1, "blue"], [2, "orange"]])
  $("drift-fill").parentElement.style.setProperty("--" + name, 100 * DRIFT.levels[i] / DRIFT.levels[3] + "%");

function hudFrame() {
  const p = race.player,
    fill = $("drift-fill"),
    x = Math.min(1, p.drift / DRIFT.levels[3]);
  if (Math.abs(x - lastDriftFill) > 0.002) {
    fill.style.transform = "scaleX(" + x.toFixed(4) + ")";
    lastDriftFill = x;
  }
  // The gauge appears with the drift and changes colour with the tier, on the
  // frame it happens. Letting go is timed by it.
  const level = driftLevel(p.drift), tier = p.drifting ? String(level) : "";
  if (fill.dataset.level !== String(level)) {
    fill.dataset.level = level;
    fill.style.background = DRIFT_COLOURS[level];
    fill.style.boxShadow = "0 0 4px " + DRIFT_COLOURS[level];
  }
  if ($("hud").dataset.drifting !== tier) {
    $("hud").dataset.drifting = tier;
    const button = $("drift-button");
    button.style.setProperty("--tier", DRIFT_COLOURS[level]);
    setText(button.querySelector("small"), p.drifting ? ["集气", "一阶", "二阶", "三阶"][level] : "漂移");
  }
  if (race.rules === "speed") {
    const pct = p.nitroCharges >= NITRO_RULES.max ? 100 : p.nitro;
    setVar($("item-button"), "--gauge", pct.toFixed(1) + "%");
    const burn = p.nitroBurn / (NITRO_RULES.boost * p.boostScale);
    setVar($("item-button"), "--burn", burn.toFixed(3));
  } else setVar($("special-button"), "--gauge", p.special.toFixed(1) + "%");
  updateProgress();
  if (!easy) updateRadar();
}
function updateDrivingControls(p) {
  const ib = $("item-button");
  if (race.rules === "speed") {
    // Nitro: the frame fills as drifting charges it; up to two charges.
    const charges = p.nitroCharges,
      pct = charges >= NITRO_RULES.max ? 100 : Math.floor(p.nitro);
    setText("item-icon", "N₂O");
    const link = p.nitroBurn > 0 && charges > 0 && p.finish === null;
    ib.classList.toggle("burning", p.nitroBurn > 0);
    ib.classList.toggle("linked", p.nitroNext);
    setText("item-name", link ? (p.nitroNext ? "取消连喷" : "点按连喷") :
      charges > 0 ? "喷射氮气！" : (race.rush ? "自动充能 " : "漂移充能 ") + pct + "%");
    setText("item-key", "●".repeat(charges) + "○".repeat(NITRO_RULES.max - charges));
    setText("nitro-count", charges > 1 ? "×" + charges : "");
    $("nitro-count").classList.toggle("on", charges > 1);
    ib.classList.toggle("ready", charges > 0 && race.phase === "racing" && p.finish === null);
    ib.classList.remove("spinning");
    ib.setAttribute("aria-label", link ? (p.nitroNext ? "取消连喷，保留氮气" : "本管用尽时自动接下一管氮气") :
      charges > 0 ? "喷射氮气，还有 " + charges + " 管" : "氮气充能 " + pct + "%");
    specialTargets = [];
  } else {
    const itemKeys = Object.keys(ITEMS),
      item = p.roulette > 0 ? itemKeys[Math.floor(clock * 14) % itemKeys.length] : p.item;
    setText("item-icon", item ? ITEMS[item].icon : "?");
    setText("item-name", p.roulette > 0 ? "惊喜抽取中…" : item ? ITEMS[item].name : "寻找道具箱");
    ib.classList.remove("burning", "linked");
    ib.classList.toggle("ready", !!p.item && p.roulette === 0);
    ib.classList.toggle("spinning", p.roulette > 0);
    const next = p.roulette2 > 0 ? itemKeys[Math.floor(clock * 14 + 3) % itemKeys.length] : p.item2;
    setText("item-next", next ? ITEMS[next].icon : "");
    const swap = $("swap-button"), available = race.canSwapItems(), rolling = p.roulette > 0 || p.roulette2 > 0;
    show("swap-button", !!next && p.finish === null);
    if (next) {
      swap.setAttribute("aria-disabled", String(!available));
      swap.setAttribute("aria-label", rolling ? "备用道具抽取中" : "将" + ITEMS[next].name + "换到第一格，不使用");
      setText("swap-label", rolling ? "抽取中" : touchLayout() ? "⇄ 换位" : "Q 换位");
      if (available && !swapTipShown && toastTimer <= 0) {
        swapTipShown = true;
        if (!save.swappedItems) notify(touchLayout() ? "点小格换位，点大格使用" : "Q 换位，空格使用", 1.65);
      }
    }
    ib.setAttribute("aria-label", p.roulette > 0 ? "道具抽取中" : p.item ? "使用" + ITEMS[p.item].name : "道具槽为空，寻找问号箱");
    // Special: a charge ring in the driver's colour; when full it glows,
    // locks on to what it would hit, and says so if it would be wasted.
    const sp = SPECIALS[p.character.id],
      sb = $("special-button"),
      pct = Math.floor(p.special),
      ready = p.special >= 100 && race.phase === "racing" && p.finish === null,
      hold = ready ? race.specialHold() : null;
    // A lock can return during the toast. Retire just the obsolete message,
    // without hiding a later item, hit or position notification.
    if (toastHold && (!ready || toastHold !== (hold || "ready"))) clearToast();
    specialTargets = ready && !hold && ATTACK_SPECIALS.has(p.character.id) ? race.specialTargets() : [];
    setText("special-icon", sp.icon);
    setText("special-name", !ready ? "必杀 " + pct + "%" : hold ? SPECIAL_HOLD[hold].label : "放必杀！");
    const sub = hold === "tooFar" ? "射程 " + sp.range + " 米"
      : ready && p.character.id === "bear" && !specialTargets.length ? "没目标 · 只冲刺"
      : sp.name + (touchLayout() ? "" : " · E");
    setText("special-key", sub);
    setVar(sb, "--accent", p.character.color);
    sb.classList.toggle("ready", ready);
    sb.classList.toggle("blocked", !!hold);
    sb.classList.toggle("locked", specialTargets.length > 0);
    sb.dataset.lock = specialTargets.length ? "🎯 " + specialTargets.length : "";
    sb.classList.toggle("tip", ready && !hold && p.specialsUsed === 0 && (save.specialsTotal || 0) < 3);
    sb.setAttribute(
      "aria-label",
      !ready
        ? "必杀技充能 " + pct + "%"
        : hold
          ? sp.name + "，" + holdHint(hold, sp)
          : "释放必杀技：" + sp.name + (specialTargets.length ? "，锁定 " + specialTargets.length + " 位对手" : ""),
    );
  }
  const coach = $("turn-coach");
  const driving = mode === "race" && race.phase === "racing" && p.finish === null &&
    !p.rescue && !p.rocket && !p.jump && !p.charge && !p.stun;
  const autoTouch = touchLayout() && save.autoDrift;
  let tip = "";
  if (driving && autoTouch && !save.learnedDrift && !p.drifting && !p.flight && p.speed > 20) {
    const bend = race.track.curvature(p.distance + Math.min(12, p.speed * .28));
    if (Math.abs(bend) > .011) tip = save.slideSteer
      ? (bend > 0 ? "‹ 向左滑住漂移" : "向右滑住漂移 ›")
      : (bend > 0 ? "‹ 按住左半屏漂移" : "按住右半屏漂移 ›");
  }
  // The centre strip replaces the generic drift lesson. Keep both steering
  // targets clear, particularly when the phone is held sideways.
  let springTip = "";
  if (driving) {
    if (p.flight) {
      const f = p.flight, dx = f.plate.target - p.lane, ahead = race.gap(f.plate.distance + SPRING.gate, p.distance);
      if (f.scored) springTip = "✓ 穿环成功 · 稳住落点";
      else if (ahead <= 0) springTip = "错过金环 · 准备落地";
      else springTip = hoopLine(f.plate, p, ahead) > 0 ? "↑ 保持方向 · 穿过金环" : dx < 0 ? "‹ 向左微调" : "向右微调 ›";
    } else if (!p.drifting) {
      for (const plate of race.springs) {
        const gap = race.gap(plate.distance, p.distance);
        if (gap <= 0 || gap > 72) continue;
        const metres = Math.ceil(gap / 5) * 5;
        const aligned = Math.abs(plate.lane - p.lane) < plate.half * .8;
        const label = aligned ? "弹板已对准" : plate.lane < 0 ? "‹ 左侧弹板" : "右侧弹板 ›";
        const offset = plate.target - p.lane;
        // Preview a lateral correction before a fast launch: the flight to
        // the gate may take only a third of a second at nitro speed.
        if (aligned && gap <= 30 && Math.abs(offset) > plate.radius * .8 && p.speed >= SPRING.minSpeed)
          springTip = offset > 0 ? "起跳后向右微调 ›" : "‹ 起跳后向左微调";
        else springTip = label + " · " + (p.speed < SPRING.minSpeed && gap < 18 ? "加速起跳" : metres + " m");
        break;
      }
    }
  }
  $("drift-label").classList.toggle("spring", !!springTip);
  if (springTip) tip = "";
  setText(coach, tip);
  show("turn-coach", !!tip);
  const level = driftLevel(p.drift);
  const speedRace = race.rules === "speed";
  // Only one instruction at a time. Once the player has released a
  // successful drift, leave the centre clear until another action is due.
  let lesson = "";
  if (driving && !tip && !springTip && !p.flight) {
    if (p.drifting) {
      if (p.driftBend < .2 && p.speed > 16)
        lesson = level ? "直道掉速 · 松手加速" : "直道掉速 · 松开漂移";
      else if (!level && !save.learnedCut && race.canCut(p) && race.rules === "speed")
        lesson = p.driftDirection < 0 ? "反打右转 · 小喷 ›" : "‹ 反打左转 · 小喷";
      else if (level) {
        // Holding either source keeps a one-thumb slide alive. A player
        // using both should not be told that lifting one will release it.
        const input = getInput();
        const steering = (p.driftAuto || input.autoDrift) && Math.sign(input.steer) === p.driftDirection;
        const release = input.drift ? (steering ? "同时松开" : "松开漂移") :
          (p.driftAuto || input.autoDrift ? "松开方向" : "松开漂移");
        lesson = release + " · " + ["", "蓝焰", "橙焰", "紫焰"][level] + "加速";
      }
      else lesson = speedRace ? "保持漂移 · 积攒氮气" : "保持漂移 · 等火花变色";
    } else if (!autoTouch || !save.learnedDrift) {
      const action = autoTouch ? (save.slideSteer ? "入弯滑过半程" : "入弯按住方向")
        : touchLayout() ? "转向按住漂移键" : "转向按住 Shift";
      lesson = action + (speedRace ? " · 攒氮气" : " · 松手加速");
    }
  }
  if (driving && !tip && !springTip && !p.flight && p.braking && p.speed < 10 && touchLayout()) {
    if (brakePedal() && touch.gas) lesson = "松开刹车 · 自动加速";
    else if (!save.autoGas && !touch.gas) lesson = "按住油门 · 继续前进";
  }
  setText("drift-label", springTip || lesson);
}
const touchCue = { start: "自动起步", intro: "按左边或右边", left: "‹ 按住左边", right: "按住右边 ›", release: "松手回正" };
const keyCue = { start: "自动起步", intro: "← → 转向", left: "按住 ←", right: "按住 →", release: "松开方向" };
function updateHUD() {
  if (!race) return;
  const p = race.player,
    rank = race.rank();
  setText("rank", rank);
  if (race.trial) updatePace(p);
  setText("lap", Math.min(race.laps, Math.max(p.lapTimes.length + 1, Math.floor(Math.max(0, p.distance) / race.track.length) + 1)));
  setText("race-time", timeText(p.finish ?? race.time));
  setText("coins", String(p.coins).padStart(2, "0"));
  setText($("speed").querySelector("b"), Math.round(p.speed * 3.6));
  if (easy) {
    specialTargets = [];
    const cue = easy.cue(race, getInput().steer);
    if ($("hud").dataset.cue !== cue) $("hud").dataset.cue = cue;
    setText("easy-cue", (touchLayout() ? touchCue : keyCue)[cue] || "");
  } else updateDrivingControls(p);
  const incoming = race.threat(p);
  const action = easy ? null : incoming?.action;
  $("item-button").classList.toggle("defend", action === "use");
  $("swap-button").classList.toggle("defend", action === "swap");
  $("special-button").classList.toggle("defend", action === "special");
  $("status-effect").classList.toggle("danger", !!incoming);
  if (incoming && !wasIncoming) {
    emote(cars[0], "!", 1.1);
    kartMood(cars[0], "surprise", 1);
    audio.cue("warning");
    haptic(15);
  }
  wasIncoming = !!incoming;
  const incomingText = !incoming ? "" :
    (incoming.kind === "meteor" ? "陨石" : incoming.kind === "fire" ? "火球" : "红壳") + " " + incoming.eta.toFixed(1) + "s" +
    (action === "swap" ? " · 先换位" : action === "special" ? " · 开必杀" :
     action === "use" ? (p.item === "shield" ? " · 开护盾" : p.item === "star" ? " · 开星星" : " · 开火箭") : " · 注意");
  const effect =
    p.rescue > 0
      ? "正在返回赛道…"
      : incoming ? incomingText
      : p.guard > 0
        ? "✨ 必杀无敌 " + p.guard.toFixed(1) + "s"
      : p.rocket > 0
        ? "🚀 火箭冲刺 " + p.rocket.toFixed(1) + "s"
        : p.star > 0
          ? "⭐ 无敌 " + p.star.toFixed(1) + "s"
          : p.shield > 0
            ? "🫧 护盾 " + p.shield.toFixed(1) + "s"
            : p.cutUntil > race.time && p.stun <= 0 && p.wallCooldown <= 0
              ? "反打成功 · " + (race.rules === "speed" && p.nitroCharges < 2 ? "补气" : "收漂")
            : p.stun > 0
              ? "正在恢复…"
            : p.braking && p.boost > 0
              ? "刹车 · 余喷 " + (p.nitroBurn || p.boost).toFixed(1) + "s"
            : p.boost > 0
              ? (p.boostKind === "nitro" ? (p.nitroNext ? "连喷已就绪 · " : "氮气 ") : p.boostKind === "draft" ? "💨 尾流加速 " : p.boostKind === "spring" ? "穿环短喷 " : "✦ 冲刺 ") +
                (p.nitroBurn || p.boost).toFixed(1) +
                "s"
              : p.invincible > 0
                ? "受击保护 " + p.invincible.toFixed(1) + "s"
                : p.small > 0
                  ? "⚡ 缩小 " + p.small.toFixed(1) + "s"
                  : p.draft > 0.25
                    ? "💨 吸尾流中… " + Math.min(100, Math.round((p.draft / DRAFT.charge) * 100)) + "%"
                    : "";
  show("status-effect", !!effect && p.finish === null && (!easy || !!incoming));
  setText("status-effect", effect);
  const lines = $("speed-lines");
  // Tucked into a slipstream: faint wind streaks build up before the pull.
  const drafting = p.draft > 0.3 && p.boost <= 0;
  lines.classList.toggle("active", !p.braking && !save.reduced && (p.boost > 0 || p.star > 0 || p.rocket > 0 || drafting));
  lines.classList.toggle("strong", !p.braking && !save.reduced && (p.rocket > 0 || (p.boost > 0 && /drift3|item|rocket|nitro/.test(p.boostKind))));
  lines.dataset.kind = p.rocket > 0 ? "rocket" : p.star > 0 ? "star" : drafting ? "draft" : p.boostKind || "";
  // Keep the initial shuffles on the grid out of the audio/notification
  // channel so the launch cue and the first corner stay legible.
  if (!race.trial && race.time > 2.25 && race.phase === "racing" && p.finish === null && lastRank && rank !== lastRank) {
    const el = $("rank").parentElement;
    el.classList.remove("up", "down");
    void el.offsetWidth;
    el.classList.add(rank < lastRank ? "up" : "down");
    if (rank < lastRank && clock - lastPassCue > 1.35) {
      lastPassCue = clock;
      audio.cue("pass");
      kartMood(cars[0], "happy", 0.8);
      if (p.nitroBurn <= 0 && (rank <= 3 || lastRank - rank > 1)) commentary("超越！第 " + rank + " 名", 1);
    } else if (rank > lastRank) {
      // Whoever just passed us glances back with a grin (and a little song);
      // our driver looks put out.
      const by = race.standings()[rank - 2];
      if (by && by.id !== 0) {
        kartMood(cars[by.id], "happy", 0.8);
        if (!save.reduced && p.nitroBurn <= 0 && lastRank <= 3) emote(cars[by.id], "♪", .55);
      }
      kartMood(cars[0], "surprise", 0.5);
    }
  }
  lastRank = rank;
  const sorted = race.standings(),
    order = sorted.map((r) => r.id + (r.finish !== null ? "f" : "")).join(",");
  // Rebuilt only when the order changes (V2.5 rebuilt it ten times a second).
  if ($("ranking").dataset.order !== order) {
    $("ranking").dataset.order = order;
    $("ranking").innerHTML = sorted
    .map(
      (r, i) =>
        '<div class="' +
        (r.id === 0 ? "me" : "") +
        '"><b>' +
        String(i + 1).padStart(2, "0") +
        '</b><i style="background:' +
        r.character.color +
        '"></i><span>' +
        r.character.name +
        "</span><small>" +
        (r.id === 0 ? "你" : r.finish !== null ? "✓" : "") +
        "</small></div>",
    )
    .join("");
  }
  $("hud").dataset.phase = race.phase;
  $("hud").dataset.distance = p.distance.toFixed(1);
  $("hud").dataset.drift = p.drift.toFixed(2);
  $("hud").dataset.item = p.item || "";
  $("hud").dataset.lane = p.lane.toFixed(3);
  $("hud").dataset.steer = p.steer.toFixed(3);
  $("hud").dataset.itemsUsed = String(p.itemsUsed);
  $("hud").dataset.drifts = String(p.drifts);
}
// Map panel (top-right): the track, its chequered finish line and direction
// arrows, every racer in their colour (the ones near you outlined), red rings
// on whoever the special would hit, and you as an arrow. Drawn in a fixed
// aspect ratio even in the compact HUD: circles stay round, heading
// arrows keep their direction and the finish line stays perpendicular.
let mapCache = null,
  minimapFitted = false;
function fitMinimap() {
  const c = $("minimap"),
    box = c.getBoundingClientRect();
  if (!box.width) return;
  minimapFitted = true;
  const ratio = clamp(devicePixelRatio || 1, 1, 3),
    w = Math.round(box.width * ratio),
    h = Math.round(box.height * ratio);
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
}
addEventListener("resize", () => race && fitMinimap());
const heading = (d) => {
  const [ax, ay] = mapCache.point(race.track.sample(d).p),
    [bx, by] = mapCache.point(race.track.sample(d + 4).p);
  return Math.atan2(by - ay, bx - ax);
};
function drawMap() {
  if (!minimapFitted) fitMinimap(); // e.g. the race began in a background tab
  const c = $("minimap"),
    ctx = c.getContext("2d");
  if (!c.width || !c.height) return;
  if (!mapCache || mapCache.track !== race.track ||
      mapCache.layer.width !== c.width || mapCache.layer.height !== c.height) {
    // Use the actual space left by the safe area and item slots. Only one
    // scale factor for both axes, including for dots and direction arrows.
    const unit = Math.min(c.width / 208, c.height / 158),
      width = c.width / unit, height = c.height / unit,
      pts = race.track.points,
      xs = pts.map((p) => p.x),
      zs = pts.map((p) => p.z),
      minX = Math.min(...xs),
      maxX = Math.max(...xs),
      minZ = Math.min(...zs),
      maxZ = Math.max(...zs),
      pad = 18,
      scale = Math.min((width - pad * 2) / (maxX - minX), (height - pad * 2) / (maxZ - minZ)),
      tx = width / 2 - ((maxX + minX) / 2) * scale,
      tz = height / 2 - ((maxZ + minZ) / 2) * scale,
      point = (p) => [tx + p.x * scale, tz + p.z * scale],
      outline = new Path2D();
    pts.forEach((p, i) => {
      const [x, y] = point(p);
      i ? outline.lineTo(x, y) : outline.moveTo(x, y);
    });
    outline.closePath();
    mapCache = { track: race.track, point, unit, outline, layer: document.createElement("canvas") };
    mapCache.finish = [...point(race.track.sample(0).p), heading(0)];
    mapCache.arrows = [0.16, 0.5, 0.83].map((f) => {
      const d = f * race.track.length;
      return [...point(race.track.sample(d).p), heading(d)];
    });
    // Cache the fixed road markings once per track and viewport size.
    mapCache.layer.width = c.width;
    mapCache.layer.height = c.height;
    drawMapLayer(mapCache.layer.getContext("2d"));
  }
  const { point, unit } = mapCache;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.drawImage(mapCache.layer, 0, 0);
  ctx.setTransform(unit, 0, 0, unit, 0, 0);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  drawRacersOnMap(ctx, point);
}
function drawMapLayer(ctx) {
  const { outline, finish, arrows, unit } = mapCache;
  ctx.setTransform(unit, 0, 0, unit, 0, 0);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = "#0f241dcc";
  ctx.lineWidth = 13;
  ctx.stroke(outline);
  ctx.strokeStyle = "#f7f2df";
  ctx.lineWidth = 8;
  ctx.stroke(outline);
  // Direction of travel.
  ctx.strokeStyle = "#5d8a70";
  ctx.lineWidth = 2;
  for (const [x, y, a] of arrows) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(-2.2, -2.8);
    ctx.lineTo(1.6, 0);
    ctx.lineTo(-2.2, 2.8);
    ctx.stroke();
    ctx.restore();
  }
  for (const spring of race.springs) {
    const [x,y] = mapCache.point(race.track.sample(spring.distance).p);
    ctx.fillStyle = "#0fd6b6";
    ctx.strokeStyle = "#122a39";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x,y-7); ctx.lineTo(x+6,y); ctx.lineTo(x,y+7); ctx.lineTo(x-6,y);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  // Chequered finish line across the road.
  ctx.save();
  ctx.translate(finish[0], finish[1]);
  ctx.rotate(finish[2]);
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 2; j++) {
      ctx.fillStyle = (i + j) % 2 ? "#1b1b1b" : "#ffffff";
      ctx.fillRect(-3 + j * 3, -6 + i * 3, 3, 3);
    }
  ctx.strokeStyle = "#1b1b1b";
  ctx.lineWidth = 0.8;
  ctx.strokeRect(-3, -6, 6, 12);
  ctx.restore();
}
function drawRacersOnMap(ctx, point) {
  if (ghostPose) {
    const [x,y] = point(race.track.sampleInto(ghostPose.d, ghostPose.lane*.4, sMap).p);
    ctx.beginPath();
    ctx.arc(x,y,7,0,Math.PI*2);
    ctx.fillStyle = "#6af8ff";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#124967";
    ctx.stroke();
  }
  // Rivals, far ones first; within 30 m of you they are bigger and outlined.
  const p = race.player,
    rivals = race.racers
      .filter((r) => r.id !== 0)
      .map((r) => ({ r, g: Math.abs(race.gap(r.distance, p.distance)) }))
      .sort((a, b) => b.g - a.g);
  for (const { r, g } of rivals) {
    const [x, y] = point(race.track.sampleInto(r.distance, r.lane * 0.4, sMap).p),
      close = g < 30 && r.finish === null && p.finish === null;
    ctx.beginPath();
    ctx.arc(x, y, close ? 6.6 : 5, 0, Math.PI * 2);
    ctx.fillStyle = r.character.color;
    ctx.fill();
    ctx.lineWidth = close ? 2.6 : 1.4;
    ctx.strokeStyle = close ? "#ffffff" : "#ffffffcc";
    ctx.stroke();
    if (specialTargets.includes(r.id)) {
      const rr = 10.5 + Math.sin(clock * 10) * 1.3;
      ctx.beginPath();
      ctx.arc(x, y, rr, 0, Math.PI * 2);
      ctx.strokeStyle = "#ff3b3b";
      ctx.lineWidth = 2.6;
      ctx.stroke();
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(x + Math.cos(a) * (rr - 1), y + Math.sin(a) * (rr - 1));
        ctx.lineTo(x + Math.cos(a) * (rr + 4), y + Math.sin(a) * (rr + 4));
        ctx.stroke();
      }
    }
  }
  // You: an arrow pointing the way you are going, with a soft glow.
  const [px, py] = point(race.track.sampleInto(p.distance, p.lane * 0.4, sMap).p);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(heading(p.distance));
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fillStyle = "#fff2a84d";
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(-9, -9);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-9, 9);
  ctx.closePath();
  ctx.strokeStyle = "#102e33";
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.fillStyle = "#ffda45";
  ctx.fill();
  ctx.restore();
}
// Progress over the whole race for everyone, and the distance still to go.
function updateProgress() {
  const p = race.player,
    total = race.laps * race.track.length,
    w = progressWidth;
  race.racers.forEach((r, i) => {
    const f = r.finish !== null ? 1 : clamp(r.distance / total, 0, 1);
    if (progressDots[i]) progressDots[i].style.transform = "translate3d(" + (f * w).toFixed(1) + "px,0,0)";
  });
  setVar($("progress"), "--me", clamp(p.distance / total, 0, 1).toFixed(4));
  const left = Math.max(0, total - Math.max(0, p.distance));
  setText(
    "to-finish",
    p.finish !== null ? "🏁 已冲线" : "距终点 " + (left >= 1000 ? (left / 1000).toFixed(2) + " km" : Math.ceil(left) + " m"),
  );
}
// Rear radar: karts closing in from behind (within 25 m), placed left or right
// by which side of you they are on, nearest first.
const rearRadar = new RearRadar();
function updateRadar() {
  const el = $("radar"), behind = rearRadar.update(race, STEP);
  while (el.children.length < behind.length) el.append(document.createElement("b"));
  // Nearest to each thumb first. Leave the middle clear for the kart.
  let left = 1, right = 7;
  for (let i = 0; i < el.children.length; i++) {
    const chip = el.children[i], t = behind[i];
    if (chip.hidden !== !t) chip.hidden = !t;
    if (!t) continue;
    const column = String(t.left ? left++ : right--);
    if (chip.style.gridColumnStart !== column) chip.style.gridColumnStart = column;
    if (chip.dataset.side !== t.side) chip.dataset.side = t.side;
    chip.classList.toggle("closing", t.closing);
    chip.classList.toggle("close", t.g < 8);
    const alpha = t.closing ? "1" : String(Math.round(100 - 27 * t.g / RADAR_RANGE) / 100);
    if (chip.style.opacity !== alpha) chip.style.opacity = alpha;
    setText(chip, Math.round(t.g) + "m");
    if (chip.dataset.racer !== String(t.o.id)) chip.dataset.racer = t.o.id;
    setVar(chip, "--c", t.o.character.color);
  }
  if (el.dataset.count !== String(behind.length)) el.dataset.count = behind.length;
}
// ---------------------------------------------------------------------------
// Race rendering
// ---------------------------------------------------------------------------
// Physics runs at a fixed 60 Hz while the display runs at whatever the phone
// gives (60/120 Hz, or less when busy). V2 drew the latest physics state
// directly, so on uneven frames karts advanced 0, 1 or 2 steps per frame and
// visibly stuttered. We draw the state interpolated between the last two
// steps instead (alpha = leftover time / step), which keeps motion smooth at
// any frame rate.
const STEP = 1 / 60;
let prevState = [],
  renderAlpha = 1;
// Scratch track samples for the per-frame loops (Track.sampleInto), so
// drawing a frame makes no garbage for the collector to pause on.
const scratch = () => ({ p: new T.Vector3(), t: new T.Vector3(), right: new T.Vector3(), yaw: 0 });
const sKart = scratch(),
  sCam = scratch(),
  sAnchor = scratch(),
  sItem = scratch(),
  sMap = scratch(),
  sStep = scratch();
function snapshot() {
  prevState = race.racers.map((r) => ({ d: r.distance, l: r.lane, lift: r.lift }));
}
function shown(r, i) {
  const a = prevState[i];
  // Rescues and other deliberate teleports are drawn as they are.
  if (!a || Math.abs(r.distance - a.d) > 6 || Math.abs(r.lane - a.l) > 2.5) return { d: r.distance, l: r.lane, lift: r.lift };
  return { d: a.d + (r.distance - a.d) * renderAlpha, l: a.l + (r.lane - a.l) * renderAlpha, lift: a.lift + (r.lift - a.lift)*renderAlpha };
}
// Chase camera, KartRider style: anchored to the kart, not lagging behind it.
// V2 lerped the camera's world position toward a point on the track, so the
// camera fell further back as speed rose (about 6.6 m extra during a boost),
// letting other karts end up between camera and player at full size.
const cam = {
    ready: false,
    heading: 0,
    lane: 0,
    y: 0,
    back: 0,
    height: 0,
    fov: 57,
    orbit: 0,
    swing: 0,
    // Boost punch (FOV / distance bump) and hit shake, also interpolated.
    punch: 0,
    pf: 0,
    pb: 0,
    shake: 0,
    sx: 0,
    sy: 0,
    roll: 0,
    ahead: 7,
    aimY: 1.25,
    wasBoost: false,
  },
  camPrev = { ...cam };
// Framing (v2.7). A phone held upright sees a tall, narrow slice of the
// world: behind v2.6's lens (66° tall, so 33° wide) the kart filled half the
// screen's width and hid the road. The portrait camera now sits further back
// and higher behind a wider lens and aims further up the road, so the kart
// is about a third of the width, sits lower in the frame, and the road ahead
// and the karts on it are in view.
const FRAMING = {
  portrait: { back: 9.6, height: 5.3, fov: 76, ahead: 13, aimY: 1 },
  landscape: { back: 7.1, height: 3.25, fov: 59, ahead: 7, aimY: 1.25 },
};
const framing = () => (innerHeight > innerWidth ? FRAMING.portrait : FRAMING.landscape);
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const sLead = scratch(), sLens = scratch();
function camStep(dt) {
  const p = race.player,
    s = race.track.sampleInto(p.distance, p.lane, sStep),
    F = framing(),
    finished = p.finish !== null,
    boostOn = (p.boost > 0 || p.star > 0 || p.rocket > 0) && p.rescue <= 0,
    boost = !save.reduced && !p.braking && boostOn,
    fast = Math.min(1, p.speed / 46),
    drifting = p.drifting && p.speed > 10,
    // Heading follows the track tangent plus part of the kart's own slip and
    // drift angle, so the camera swings gently into drifts like KartRider.
    swing = Math.atan2(p.lateral, Math.max(8, p.speed)) * 0.9 + (drifting ? (p.driftDirection || 1) * 0.42 : 0),
    // Opening shot (v2.7): through the countdown the camera cranes down from
    // high behind the grid, swinging in to its chase position half a second
    // before GO. Skipped with "reduce camera motion".
    intro = race.phase === "countdown" && !save.reduced ? 1 - smoothstep(0, 1, 1 - (race.countdown - 0.5) / 2.7) : 0;
  // Beyond 19.5:9 the vertical lens would crop away the space between
  // the side controls. Pull back gently without widening the boost FOV.
  const extra = F === FRAMING.portrait ? clamp(innerHeight / innerWidth - 19.5 / 9, 0, .24) * 4.5 : 0,
    back = F.back + extra + (boost ? 0.6 : 0) + fast * 0.4 + intro * 8,
    height = F.height + extra * .35 + (boost ? -0.12 : 0) + intro * 5.5,
    fov = F.fov + (boost ? (p.rocket > 0 ? 10 : 6.5) : 0) + fast * 3.5 - intro * 8;
  if (!cam.ready || !cameraReady) {
    Object.assign(cam, {
      ready: true,
      heading: s.yaw,
      lane: clamp(p.lane, -(race.track.width / 2 - 1.2), race.track.width / 2 - 1.2),
      y: s.p.y,
      back,
      height,
      fov,
      orbit: intro * -0.75,
      swing: 0,
      punch: 0,
      pf: 0,
      pb: 0,
      shake: 0,
      sx: 0,
      sy: 0,
      roll: 0,
      ahead: F.ahead,
      aimY: F.aimY,
      wasBoost: boostOn,
      boostCount: p.boostCount || 0,
    });
    Object.assign(camPrev, cam);
    cameraReady = true;
    return;
  }
  Object.assign(camPrev, cam);
  cam.swing = easeTo(cam.swing, swing, 6, dt);
  // Look into the bend (v2.7): the heading leads toward where the road goes
  // in the next 14 m, so the inside of a corner is in view before the kart
  // turns in. (v2.6 trailed the tangent and so looked at the outside.) A
  // drift already swings the view in, so it leads less.
  const next = race.track.sampleInto(p.distance + 14, 0, sLead).yaw,
    lead = clamp(Math.atan2(Math.sin(next - s.yaw), Math.cos(next - s.yaw)), -0.5, 0.5) * (drifting ? 0.4 : 0.7);
  cam.heading = angleTo(cam.heading, s.yaw + (finished ? 0 : lead) - cam.swing * 0.45, 6, dt);
  // The camera stays over the road: a kart scraping a rail is watched from a
  // little inside it, instead of the camera ending up in the trackside
  // balloons and trees (v2.6, now that drifts can reach the rails). It
  // follows the kart sideways a touch more loosely than v2.6 (6.5 against
  // 9), so steering moves the kart on the screen and not only the world.
  const roadside = race.track.width / 2 - 1.2;
  cam.lane = easeTo(cam.lane, clamp(p.lane, -roadside, roadside), 6.5, dt);
  cam.y = easeTo(cam.y, s.p.y, 7, dt);
  const settle = intro > 0 ? 14 : 1; // the opening shot is followed exactly
  cam.back = easeTo(cam.back, back, (boost ? 3.5 : 2.2) * settle, dt);
  cam.height = easeTo(cam.height, height, 3 * settle, dt);
  cam.fov = easeTo(cam.fov, fov, (boost ? 4 : 2.5) * settle, dt);
  cam.ahead = easeTo(cam.ahead, finished ? 0 : F.ahead, 3, dt);
  cam.aimY = easeTo(cam.aimY, finished ? 1.3 : F.aimY, 3, dt);
  // (The crane swings in from the side away from the grandstand.)
  cam.orbit = race.phase === "countdown" ? intro * -0.75 : angleTo(cam.orbit, finished ? Math.PI * 0.92 : 0, 1.1, dt);
  // Lean into the turn: steering, the bend's side force and a drift tip the
  // horizon by up to about three degrees.
  const side = clamp(-race.track.curvature(p.distance) * p.speed * p.speed * 0.011, -0.5, 0.5),
    turn = clamp(p.steer * 0.35 + side + (drifting ? (p.driftDirection || 0) * 0.5 : 0), -1, 1);
  cam.roll = easeTo(cam.roll, save.reduced || finished || race.phase !== "racing" ? 0 : -turn * 0.05, 3.5, dt);
  // Boost punch: when a boost fires, the view widens and pulls back for a
  // moment (a half sine over 0.55 s, so it starts and ends smoothly) — the
  // "push in the back" that sells a mini-turbo.
  // A new boost on top of a running one (a nitro after a drift) punches too.
  const newBoost = p.boost > 0 && (p.boostCount || 0) !== cam.boostCount;
  cam.boostCount = p.boostCount || 0;
  if (((boostOn && !cam.wasBoost) || newBoost) && !p.braking && !save.reduced) cam.punch = cam.punch > 0 ? Math.min(cam.punch,.55-cam.punch) : 1e-6;
  cam.wasBoost = boostOn;
  if (cam.punch > 0) cam.punch = cam.punch + dt > 0.55 ? 0 : cam.punch + dt;
  const k = cam.punch > 0 ? Math.sin((Math.PI * cam.punch) / 0.55) : 0,
    big = p.rocket > 0 || /drift3|item|nitro|start/.test(p.boostKind) ? 1.35 : p.boostKind === "draft" ? 0.7 : 1;
  cam.pf = k*k * 3.3 * big;
  cam.pb = k*k * .48 * big;
  // Hit shake: short and decaying, computed per physics step.
  if (cam.shake > 0) {
    cam.shake = Math.max(0, cam.shake - dt / 0.45);
    const t = (1 - cam.shake) * 0.45,
      a = cam.shake * cam.shake * 0.2;
    cam.sx = Math.sin(t * 61) * a;
    cam.sy = Math.cos(t * 47) * a * 0.7;
  } else cam.sx = cam.sy = 0;
  // Speed rumble: a fine tremble at full speed, a little more in a boost.
  const rumble = save.reduced || finished ? 0 : boostOn && !p.braking ? 0.014 : Math.max(0, (p.speed - 38) / 14) * 0.006;
  if (rumble > 0) {
    cam.sx += Math.sin(race.time * 53.1) * rumble;
    cam.sy += Math.sin(race.time * 71.3 + 1.3) * rumble * 0.8;
  }
}
// Drawing-buffer pixels per metre at 1 m from the lens (the weather's
// flakes and grains keep their size whatever the resolution).
function weatherScale() {
  renderer.getDrawingBufferSize(bufferSize);
  return bufferSize.y / (2 * Math.tan(T.MathUtils.degToRad(camera.fov) / 2));
}
// Ease-out with a small overshoot, for things that pop into view.
const backOut = (t) => 1 + 2.70158 * (t - 1) ** 3 + 1.70158 * (t - 1) ** 2;
const camTarget = new T.Vector3(),
  camAim = new T.Vector3(),
  camFwd = new T.Vector3();
const easeTo = (current, target, rate, dt) => current + (target - current) * (1 - Math.exp(-dt * rate));
const angleTo = (current, target, rate, dt) =>
  current + Math.atan2(Math.sin(target - current), Math.cos(target - current)) * (1 - Math.exp(-dt * rate));
const nitroLight = new T.PointLight(0x38c4ff, 0, 7, 1.6);
scene.add(nitroLight);
let lastPlayerBoost = false,
  lastMorph = 0,
  lastTransformCue = -9;
const wheelWorld = new T.Vector3(),
  sparkVelocity = new T.Vector3();
function spark(at, colour, side, carry) {
  if (sprites) {
    sprites.add(
      GLOW,
      at.x,
      at.y,
      at.z,
      (Math.random() - 0.5) * 2.5 + side * 1.5 + (carry?.x || 0),
      1.2 + Math.random() * 2.2 + (carry?.y || 0),
      (Math.random() - 0.5) * 2.5 + (carry?.z || 0),
      0.24 + Math.random() * 0.22,
      0.2 + Math.random() * 0.14,
      colour,
      1,
      0,
      2.2,
      10,
      0.028,
    );
    return;
  }
  if (particles.length >= 140) return;
  sparkVelocity.set((Math.random() - 0.5) * 2.5 + side * 1.5, 1.2 + Math.random() * 2.2, (Math.random() - 0.5) * 2.5);
  if (carry) sparkVelocity.add(carry);
  particles.push({ p: at.clone(), v: sparkVelocity.clone(), life: 0.22 + Math.random() * 0.2, max: 1, size: 0.05 + Math.random() * 0.05, color: colour });
}
// Which side a rival is on when one is right alongside (-1 left .. 1 right),
// so drivers glance at each other while racing wheel to wheel.
function rivalSide(r) {
  let best = 0,
    bestGap = 4.5;
  for (const o of race.racers) {
    if (o === r || o.finish !== null) continue;
    const g = Math.abs(race.gap(o.distance, r.distance)),
      side = o.lane - r.lane;
    if (g < bestGap && Math.abs(side) < 4 && Math.abs(side) > 0.6) {
      bestGap = g;
      best = Math.sign(side) * (1 - g / 4.5);
    }
  }
  return best;
}
// Tyre smoke takes a tint of the drift tier; marks are dark rubber by day.
const SMOKE = [0xf2efe8, 0xd2efff, 0xffdfba, 0xf8caf2],
  RUBBER = new T.Color(0.04, 0.04, 0.055),
  TIER_RGB = DRIFT_SPARKS.map((c) => new T.Color(c)),
  carry3 = new T.Vector3(),
  smokeNow = [...SMOKE],
  smokeTint = new T.Color(),
  tmpTint = new T.Color();
let smokeFor = null;
const carryOf = (s, speed) => carry3.copy(s.t).multiplyScalar(speed);
let skidGlow = false,
  emberDebt = 0,
  windDebt = 0;
function animateScenery(course, time, raceState) {
  course.moving.forEach((o) => {
    if (o.type === "scenic") { if (!save.reduced) o.run(time); }
    else if (o.type === "signal" && raceState) o.update(raceState);
    else if (o.type === "weather") o.update(camera, time, weatherScale(), save.reduced || lean());
    else if (o.type === "mill") o.mesh.rotation.z = time * 0.22;
    else if (o.type === "halo") o.mesh.rotation.y = time * 0.3;
    else if (o.type === "balloon") {
      o.mesh.position.y = o.y + Math.sin(time * 1.1 + o.phase) * 0.45;
      o.mesh.rotation.z = Math.sin(time * 0.9 + o.phase) * 0.08;
    }
  });
}
const driverView = new KartView(), trafficView = new KartView();
function renderRace(dt) {
  const p = race.player;
  // --- Camera ---------------------------------------------------------------
  // Smoothed in the fixed physics step (camStep) and interpolated here, so the
  // amount of smoothing lag cannot wobble with uneven frame times.
  const a = renderAlpha,
    mix = (k) => camPrev[k] + (cam[k] - camPrev[k]) * a,
    mixAngle = (k) => camPrev[k] + Math.atan2(Math.sin(cam[k] - camPrev[k]), Math.cos(cam[k] - camPrev[k])) * a;
  const at = shown(p, 0),
    follow = mix("lane"),
    lane = innerHeight > innerWidth ? portraitLane(at.l, follow, race.track.width) : follow,
    anchor = race.track.sampleInto(at.d, lane, sAnchor).p,
    yaw = mixAngle("heading") + mixAngle("orbit"),
    finished = p.finish !== null,
    s = race.track.sampleInto(at.d, at.l, sCam);
  camFwd.set(Math.sin(yaw), 0, Math.cos(yaw));
  const back = mix("back") + mix("pb");
  camTarget.copy(anchor).addScaledVector(camFwd, -back);
  // (Not while it circles the kart: the opening crane and the finish shot.)
  overRoad(race.track, at.d - back, camTarget, yaw, sLens, 1 - smoothstep(0, .3, Math.abs(mix("orbit"))));
  const followLift = springViewHeight(at.lift);
  camTarget.y = mix("y") + mix("height") + mix("sy") + followLift * (save.reduced ? .32 : .57);
  camTarget.x += Math.cos(yaw) * mix("sx");
  camTarget.z -= Math.sin(yaw) * mix("sx");
  camAim.copy(anchor).addScaledVector(camFwd, mix("ahead"));
  camAim.y = mix("y") + mix("aimY") + followLift * .23;
  camera.position.copy(camTarget);
  camera.lookAt(camAim);
  const roll = mix("roll");
  if (roll) camera.rotateZ(roll);
  camera.fov = mix("fov") + mix("pf");
  camera.updateProjectionMatrix();
  world.sky.position.copy(camera.position);
  // Project with this frame's pose, before animating translucent kart parts.
  camera.updateMatrixWorld();
  const racing = race.phase === "racing" && !finished;
  const focal = renderer.domElement.height * camera.projectionMatrix.elements[5] * .5;
  if (ghostMesh) {
    const t = Math.max(0, race.time - (1-renderAlpha) * STEP);
    ghostPose = reference.pose(t);
    if (guidance) guidance.update(race,reference);
    const ahead = ghostPose.d - p.distance;
    // Never put the ghost between the driver and their chase camera.
    ghostMesh.visible = ahead > (renderer.software ? 3.8 : 1.2) && ahead < 130 && t < reference.time;
    if (ghostMesh.visible) {
      const s = race.track.sampleInto(ghostPose.d, ghostPose.lane, sKart);
      ghostMesh.position.copy(s.p);
      ghostMesh.position.y += .08 + ghostPose.lift;
      ghostMesh.rotation.set(-Math.asin(s.t.y), s.yaw - ghostPose.turn * .32, s.roll-.04*ghostPose.turn, "YXZ");
      ghostMesh.material.opacity = .58 * smoothstep(1.2,4.6,ahead) * (1 - smoothstep(95,130,ahead));
    }
  }
  for (const rig of springRigs) {
    rig.line = racing ? hoopLine(rig.plate, p, race.gap(rig.plate.distance + SPRING.gate, p.distance)) : 0;
    rig.update(race, p.distance, save.reduced);
  }
  skidGlow = world.atmos.name === "night";
  if (smokeFor !== world.atmos) {
    smokeFor = world.atmos;
    SMOKE.forEach((c, i) => (smokeNow[i] = smokeTint.set(c).multiply(tmpTint.set(world.atmos.smoke)).getHex()));
  }
  race.racers.forEach((r, i) => {
    const at = shown(r, i),
      s = race.track.sampleInto(at.d, at.l, sKart),
      k = cars[i];
    k.position.copy(s.p);
    const lift = Math.max(at.lift,
      r.rescue > 0 ? Math.sin((r.rescue / 1.1) * Math.PI) * 2 : 0,
      r.jump > 0 ? Math.sin((1 - r.jump / 1.6) * Math.PI) * 2.6 : 0);
    k.position.y += .08 + lift;
    const data = k.userData;
    if (!i) driverView.read(camera, k);
    else {
      const target = rivalOpacity(driverView, trafficView.read(camera, k), race.gap(p.distance, r.distance), racing),
        alpha = easeOpacity(data.fade, target, dt);
      if (renderer.software) {
        data.fade = alpha;
        data.masked = masked(data.masked, alpha);
        k.visible = !data.masked;
      } else {
        setKartFade(k, alpha);
        k.visible = data.fade > .07;
      }
    }
    // Keep the contact patch on the road, even on sloping straights.
    const shadow = k.userData.shadow;
    const shadowLift = lift * Math.sqrt(Math.max(0, 1 - s.t.y * s.t.y));
    shadow.position.set(-shadowLift*Math.sin(s.roll), .015-shadowLift*Math.cos(s.roll), -lift*s.t.y);
    shadow.material.opacity = .26 * data.fade / (1 + lift*.43);
    k.rotation.set(-Math.asin(s.t.y), s.yaw, s.roll, "YXZ");
    animateKart(k, clock + i, r, dt, false, { curve: race.track.curvature(at.d), camera, focal, look: rivalSide(r), identify: !race.trial && (race.phase === "countdown" || race.time < .8), reduced: save.reduced, low: !renderer.shadowMap.enabled });
    // Grass / sand thrown up when a kart runs wide off the road.
    if (k.visible && !lift && dt > 0 && Math.abs(r.lane) > race.track.width / 2 - 0.2 && r.speed > 8 && k.position.distanceToSquared(camera.position) < 700)
      for (const w of k.userData.wheels)
        if (!w.front && Math.random() < dt * 14) {
          w.mesh.getWorldPosition(wheelWorld);
          wheelWorld.y = s.p.y + 0.15;
          const dust = [0x9bc46e, 0xf3d9c4, 0x8a93c8, 0xf4f8fd, 0xe9c48c, 0xb5beb3, 0xa9bc95, 0xd2b699, 0x929edb, 0xc7936c, 0x87dadb][themeOf(race.track.index)] ?? 0x9bc46e;
          if (sprites) puff(wheelWorld, dust, 0.5, 0.55, carryOf(s, r.speed * 0.35), 1.6);
          else spark(wheelWorld, dust, 0, s.t.clone().multiplyScalar(r.speed * 0.7));
        }
    // Tyre marks and smoke from the rear wheels of a drifting kart (v2.7).
    if (skids && dt > 0) {
      const wheels = k.userData.wheels,
        near = k.position.distanceToSquared(camera.position) < 3600,
        marking = near && r.drifting && r.speed > 14 && r.jump <= 0 && r.rescue <= 0 && k.userData.vis.hop < 0.35 && Math.abs(r.lane) < race.track.width / 2 + 0.6,
        tier = driftLevel(r.drift),
        mark = skidGlow ? TIER_RGB[tier] : RUBBER;
      for (let w = 0; w < wheels.length; w++) {
        if (wheels[w].front) continue;
        if (!marking) {
          skids.lift(i * 8 + w);
          continue;
        }
        wheels[w].mesh.getWorldPosition(wheelWorld);
        skids.mark(i * 8 + w, wheelWorld.x, s.p.y + 0.066, wheelWorld.z, s.right.x, s.right.z, skidGlow ? 0.09 : 0.125, mark.r, mark.g, mark.b, skidGlow ? 0.3 : 0.4, clock);
        if (k.visible && Math.random() < dt * (r.id === 0 ? 24 : 9 * data.fade)) {
          wheelWorld.y = s.p.y + 0.2;
          puff(wheelWorld, smokeNow[tier], r.id === 0 ? 0.3 : 0.24, 0.5, carryOf(s, r.speed * 0.3));
        }
      }
    }
    // Drift sparks from the rear wheels, coloured by charge.
    if (k.visible && dt > 0 && r.drifting && r.speed > 14 && k.position.distanceToSquared(camera.position) < 900) {
      const level = driftLevel(r.drift),
        colour = DRIFT_SPARKS[level];
      for (const w of k.userData.wheels)
        if (!w.front && Math.random() < dt * (r.id === 0 ? 40 : 12 * data.fade) * (0.35 + level * 0.45)) {
          w.mesh.getWorldPosition(wheelWorld);
          wheelWorld.y = s.p.y + 0.12;
          spark(wheelWorld, colour, w.mesh.position.x > 0 ? 1 : -1, s.t.clone().multiplyScalar(r.speed * 0.9));
        }
    }
  });
  // Player boost: ignition burst, exhaust light, whoosh.
  const playerKart = cars[0],
    // Latch ignition to the boost, even when the pedal interrupts thrust.
    powered = (p.boost > 0 || p.star > 0 || p.rocket > 0) && p.rescue <= 0,
    boosting = powered && !p.braking,
    freshBoost = p.boost > 0 && (p.boostCount || 0) !== lastBoostCount;
  lastBoostCount = p.boostCount || 0;
  const boostKind = p.star > 0 ? "star" : p.rocket > 0 ? "rocket" : p.boostKind || "item",
    [jetColour, trailColour] = playerKart.userData.palette,
    boostColour = boostKind === "nitro" ? jetColour : NITRO[boostKind]?.outer ?? 0x3fd2ff;
  if (ring && boosting && freshBoost && !save.reduced && dt > 0)
    ring.fire(boostColour, /start|nitro|drift3|rocket|item/.test(boostKind) ? 1.25 : boostKind === "draft" ? 0.7 : 0.95);
  // The kart unfolding for a boost (变形) gets its own mechanical sound.
  const morph = playerKart.userData.vis.morph,
    unfolding = (powered || p.guard > 0 || p.charge > 0) && morph < 0.25 && lastMorph < 0.25 && dt > 0;
  if (unfolding && clock - lastTransformCue > 0.6) {
    audio.cue("transform");
    lastTransformCue = clock;
  }
  lastMorph = morph;
  if (boosting && (!lastPlayerBoost || freshBoost) && dt > 0) {
    if (!/^(nitro|draft|drift|rocket|spring)/.test(boostKind)) audio.cue("boost"); // other boosts have dedicated cues
    if (!save.reduced) {
      const carry = kartVelocity(p);
      for (const [i,f] of playerKart.userData.exhaust.entries()) {
        f.nozzle.getWorldPosition(wheelWorld);
        for (let j = 0; j < (boostKind === "nitro" ? 9 : 4); j++)
          spark(wheelWorld,j % 3 ? boostColour : 0xfffcee,i%2 ? 1 : -1,carry);
      }
    }
  }
  lastPlayerBoost = powered;
  const nitro = playerKart.userData.vis.nitro;
  nitroLight.visible = !renderer.software;
  nitroLight.intensity = nitro * (save.reduced ? .21 : .48);
  if (nitro > 0.01) {
    const pipes = playerKart.userData.exhaust;
    nitroLight.position.set(0,0,0);
    for (const pipe of pipes) nitroLight.position.add(pipe.nozzle.getWorldPosition(wheelWorld));
    // Put the reflected light behind the tips. At the nozzle origin the
    // inverse-power falloff used to clip the wing and the helmet to white.
    nitroLight.position.multiplyScalar(1/pipes.length);
    wheelWorld.set(0,-.09,-.78).transformDirection(playerKart.userData.body.matrixWorld);
    nitroLight.position.addScaledVector(wheelWorld,.78);
    nitroLight.color.setHex(playerKart.userData.vis.kind === "nitro" ? jetColour :
      NITRO[playerKart.userData.vis.kind]?.outer || 0x38c4ff);
  }
  if (trails.length || ring) {
    playerKart.updateMatrixWorld();
    const bm = playerKart.userData.body.matrixWorld;
    trails.forEach((tr, i) => {
      if (p.rescue > 0 || save.reduced) return tr.clear(); // lifted back onto the road: no streak across
      // Off a spring the same two ribbons draw the arc of the flight.
      const colour = boosting ? boostColour : 0xffffff;
      tr.update(wheelWorld.copy(TRAIL_ANCHORS[i]).applyMatrix4(bm), (boosting || p.flight) && p.speed > 12, colour, clock,
        !boosting ? 0xcfe9ff : boostKind === "nitro" ? trailColour : boostColour);
    });
    ring?.update(wheelWorld.copy(RING_ANCHOR).applyMatrix4(bm), camera.quaternion, save.reduced ? 1 : dt);
  }
  // Embers streaming from the exhausts through a boost (v2.7).
  if (sprites && boosting && !save.reduced && dt > 0) {
    emberDebt = Math.min(6, emberDebt + dt * (renderer.shadowMap.enabled ? 32 : 14));
    const here = race.track.sampleInto(p.distance, p.lane, sItem);
    while (emberDebt >= 1) {
      emberDebt--;
      playerKart.userData.exhaust[Math.floor(Math.random() * playerKart.userData.exhaust.length)].nozzle.getWorldPosition(wheelWorld);
      sprites.add(
        GLOW,
        wheelWorld.x,
        wheelWorld.y,
        wheelWorld.z,
        here.t.x * p.speed * 0.5 + (Math.random() - 0.5) * 3,
        0.5 + Math.random() * 2.5,
        here.t.z * p.speed * 0.5 + (Math.random() - 0.5) * 3,
        0.28 + Math.random() * 0.25,
        0.16 + Math.random() * 0.1,
        boostColour,
        1,
        0,
        1.5,
        3,
        0.03,
      );
    }
  }
  // Lock-on reticles over the karts the player's special would hit.
  targetMarks.forEach((m, i) => {
    const id = specialTargets[i],
      k = id !== undefined ? cars[id] : null;
    m.visible = !!k && mode !== "result";
    if (!m.visible) return;
    m.position.copy(k.position);
    const far = k.position.distanceTo(camera.position);
    m.position.y += 3 + Math.sin(clock * 6 + i) * 0.15;
    m.quaternion.copy(camera.quaternion);
    m.scale.setScalar(clamp(far / 22, 0.8, 4.5));
    m.userData.reticle.rotation.z = clock * 2.2;
  });
  // Boxes and coins are per racer: what you see is what you can still take.
  // One you just took regrows when it respawns for you; one another kart
  // took pops and regrows at once (it is still yours to take).
  pickupMeshes.forEach((m, i) => {
    const b = race.boxes[i],
      u = m.userData,
      mine = b.cooldown <= 0 && !(b.taken[0] > 0);
    if (mine && u.mine === false) u.pop = 0;
    u.mine = mine;
    if (dt > 0) u.pop = Math.min(1, (u.pop ?? 1) + dt * 2.4);
    const grow = mine ? backOut(u.pop) : 0;
    m.visible = grow > 0.02;
    m.scale.setScalar(m.visible ? grow : 0);
    m.rotation.y = clock * 0.8 + i;
    m.rotation.z = Math.sin(clock * 1.3 + i) * 0.12;
    m.position.y = u.baseY + Math.sin(clock * 2 + i) * 0.15;
    m.updateMatrix();
    boxField.set(i, m.matrix);
  });
  boxField.commit();
  updateBoxShimmer(clock);
  coinMeshes.forEach((m, i) => {
    const c = race.coins[i],
      u = m.userData,
      mine = c.cooldown <= 0 && !(c.taken[0] > 0);
    if (mine && u.mine === false) u.pop = 0;
    u.mine = mine;
    if (dt > 0) u.pop = Math.min(1, (u.pop ?? 1) + dt * 3);
    const grow = mine ? backOut(u.pop) : 0;
    m.visible = grow > 0.02;
    m.scale.setScalar(m.visible ? grow : 0);
    m.rotation.y = clock * 2 + i;
    m.updateMatrix();
    coins.set(i, m.matrix);
  });
  coins.commit();
  const live = new Set();
  for (const item of [
    ...race.hazards.map((x) => ({ ...x, type: "banana" })),
    ...race.projectiles.map((x) => ({ ...x, type: x.kind === "fire" ? "fire" : "shell" })),
  ]) {
    live.add(item.id);
    let mesh = dynamicMeshes.get(item.id);
    if (!mesh) {
      mesh = item.type === "banana" ? makeBanana() : item.type === "fire" ? makeFireball() : makeShell();
      dynamicMeshes.set(item.id, mesh);
      raceGroup.add(mesh);
    }
    mesh.position.copy(race.track.sampleInto(item.distance, item.lane, sItem).p);
    mesh.position.y += item.type === "fire" ? 0.75 + Math.abs(Math.sin(clock * 9 + item.id)) * 0.6 : 0.12;
    if (mesh.userData.fly) mesh.userData.fly(save.reduced ? item.id : clock + item.id, sItem.yaw);
    else mesh.rotation.y = clock * (item.type === "banana" ? 1 : 8);
    if (item.type === "fire" && dt > 0 && Math.random() < dt * 30) spark(mesh.position, Math.random() < 0.5 ? 0xff7a1a : 0xffd65a, 0, null);
  }
  // Meteors: a warning ring on the target, the rock falling onto it.
  for (const m of race.meteors) {
    const t = race.racers[m.target];
    if (!t) continue;
    live.add(m.id);
    let mesh = dynamicMeshes.get(m.id);
    if (!mesh) {
      mesh = makeMeteor();
      dynamicMeshes.set(m.id, mesh);
      raceGroup.add(mesh);
    }
    const at = shown(t, m.target),
      p0 = race.track.sampleInto(at.d, at.l, sItem).p;
    mesh.position.copy(p0);
    mesh.userData.ring.position.y = 0.1;
    mesh.userData.tumble(save.reduced ? 0 : clock);
    mesh.userData.rock.position.set(0, 1 + m.t * 34, -m.t * 10);
    mesh.userData.ring.scale.setScalar(1.6 + Math.sin(clock * 12) * 0.15);
    if (dt > 0 && Math.random() < dt * 40) {
      mesh.userData.rock.getWorldPosition(wheelWorld);
      spark(wheelWorld, 0xff9a3a, 0, null);
    }
  }
  for (const [id, m] of dynamicMeshes)
    if (!live.has(id)) {
      raceGroup.remove(m);
      dynamicMeshes.delete(id);
    }
  animateScenery(world, clock, race);
  // Wind at speed (v2.7): thin streaks of light hang in the air ahead and the
  // kart rushes through them — a few at top speed, a rush of them in a boost.
  if (sprites && dt > 0 && !save.reduced && !finished && race.phase === "racing") {
    const wind = boosting ? 1 : clamp((p.speed - 34) / 12, 0, 1) * 0.45;
    windDebt = Math.min(8, windDebt + dt * wind * 64);
    while (windDebt >= 1) {
      windDebt--;
      const lat = (Math.random() < 0.5 ? -1 : 1) * (1.9 + Math.random() * 5.5),
        f = 12 + Math.random() * 30;
      sprites.add(
        GLOW,
        s.p.x + s.t.x * f + s.right.x * lat,
        s.p.y + 0.5 + Math.random() * 4.2,
        s.p.z + s.t.z * f + s.right.z * lat,
        0,
        0,
        0,
        0.55,
        0.05,
        boosting ? boostColour : 0xffffff,
        boosting ? 0.55 : 0.4,
        0,
        0,
        0,
        0.05,
        0,
        0.15,
      );
    }
  }
  sun.position.copy(s.p).addScaledVector(sunDir, 56);
  sun.target.position.copy(s.p);
}
// One frame. An error thrown in it no longer leaves a frozen picture with
// nothing said (v2.7.1): it is counted for the diagnostics, the post chain
// (the newest code on the GPU side) is switched off, and if frames keep
// failing the player gets a way out.
function frame(now) {
  requestAnimationFrame(frame);
  try {
    stayAwake(mode === "race" || reel.playing);
    tick(now);
  } catch (e) {
    frameError(e);
  }
}
// Nobody touches the phone during a replay, and it may dim itself after half a
// minute. Ask it to stay awake, only while something is moving. (Hiding the
// page ends the lock by itself; it also pauses the race and the replay.)
let awake = false, wakeLock = null;
function stayAwake(moving) {
  if (moving === awake) return;
  awake = moving;
  wakeLock?.release()?.catch(() => {});
  wakeLock = null;
  if (moving) navigator.wakeLock?.request("screen").then(lock => {
    if (awake && !wakeLock) wakeLock = lock;
    else lock.release()?.catch(() => {});
  }).catch(() => {}); // refused, for example on a low battery
}
let errorRun = 0;
function frameError(e) {
  diag.errors++;
  errorRun++;
  diag.lastError = String(e?.message || e).slice(0, 160);
  if (diag.errors <= 3) console.error(e);
  if (post?.ok) {
    post.fail("frame error: " + diag.lastError);
    syncPost();
  }
  if (errorRun === 90) {
    if (mode === "race") pause();
    modal(
      '<span class="dialog-eyebrow">SOMETHING WENT WRONG</span><h2>画面出错了。</h2><p>已结算的场次会保留。重新载入后可从车库继续；如果反复出现，请在设置 → 运行诊断里截图发给开发者。</p><div class="dialog-actions"><button class="primary" id="reload">重新载入</button></div>',
    );
    $("reload").onclick = () => location.reload();
  }
}
function mixFrame(pl) {
  audio.update(pl?.speed || 0, mode === "race" && race.phase === "racing" && resumeTimer <= 0, {
    race, karts: KARTS,
    boost: !!pl && !pl.braking && (pl.boost > 0 || pl.star > 0 || pl.rocket > 0),
    lift: pl?.lift || 0,
    drift: pl?.drifting && pl.finish === null ? driftLevel(pl.drift) : -1,
    paused: mode === "paused",
  });
}
function paintScene() {
  screenPace.painted();
  if (!(fxOn() && post.render(scene, camera))) {
    if (post && !post.ok && document.documentElement.dataset.fx === "on") syncPost(); // it just failed: plain drawing from here on
    if (renderer.software && mode === "home" && !scout.active && !portrait.active) renderer.render(scene, camera, lobby.view.backdrop);
    else renderer.render(scene, camera);
  }
}
function tick(now) {
  const raw = (now - last) / 1000,
    dt = frameSeconds(raw, mode === "race" && race?.phase === "racing" && resumeTimer <= 0);
  last = now;
  const hold = screenPace.frame(raw);
  if (screenPace.capped !== saving) powerSaving();
  if (savingHint) hintSaving();
  if (mode !== "paused") clock += dt;
  const phase = mode === "race" && resumeTimer <= 0 && !document.hidden && !contextLost ? race?.phase : null;
  if (phase === "racing" && raw < 30) diag.worst = Math.max(diag.worst, Math.round(raw * 1000));
  const sample = pace.sample(raw, phase, save.quality === "auto" && !renderer.software && !adaptiveLow);
  if (pace.trim && renderScale > SCALE.min) {
    // Temporary, including during countdown. Leave scaleCap alone so the
    // normal controller can recover after two steady windows.
    renderScale = SCALE.min;
    scaleCalm = 0;
    quality();
  }
  if (sample || (phase === "racing" && raw > 0 && raw < 0.25)) {
    if (scaleSettle > 0) scaleSettle--;
    else {
      intervals.push(sample || raw);
      if (intervals.length >= 180) adaptScale();
    }
  }
  if (pace.defer && !lowNext) lighten();
  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) clearToast();
  }
  if (bannerTimer > 0 && mode !== "paused") {
    bannerTimer -= dt;
    if (bannerTimer <= 0) show("banner", false);
  }
  // While the race is frozen the composited canvas is reusable. Keep
  // scheduling music and DOM timeouts, and repaint on rotation, restore
  // or a graphics change. A low-rate refresh covers discarded surfaces.
  // The timing exercise uses the DOM. Repainting a full garage behind
  // the dialog would stall the cursor on devices with slow graphics.
  if (mode === "result" && reel.active) {
    mixFrame();
    screenPace.painted();
    if (!contextLost) reel.frame(dt);
    return;
  }
  if (mode === "home" && portrait.active) {
    mixFrame();
    screenPace.painted();
    if (!contextLost) portrait.frame(dt);
    return;
  }
  if (mode === "home" && scout.active) {
    mixFrame();
    screenPace.painted();
    if (!contextLost) scout.frame(dt, now);
    return;
  }
  const inSchool = mode === "home" && $("dialog").open && ($("lesson-panel") || $("challenge-card"));
  if ((mode === "paused" && now - lastPausePaint < 1000) || (inSchool && lastPausePaint !== -Infinity)) {
    mixFrame(race?.player);
    return;
  }
  if (mode === "home") {
    if (!save.reduced) lobby.view.step(dt);
    camera.fov = 40;
    const mobile = innerHeight >= innerWidth,
      landscape = !mobile && innerHeight <= 520;
    const wide = !mobile;
    camera.setViewOffset(
      innerWidth,
      innerHeight,
      -innerWidth * (mobile ? .015 : landscape ? -.159 : .14),
      innerHeight * (mobile ? .012 : landscape ? .025 : -.025),
      innerWidth,
      innerHeight,
    );
    camera.position.set(wide ? 5.5 : 7.3, wide ? 3.7 : 4.5, wide ? 9 : 12.4);
    camera.lookAt(0, 1.05, 0);
    if (!drag && !save.reduced) {
      const decay = Math.exp(-6 * dt);
      orbit += orbitSpeed * (1 - decay) / 6;
      orbitSpeed *= decay;
    }
    if (revealArc && !drag) {
      const arc = revealArc;
      arc.elapsed += dt;
      const t = arc.elapsed;
      if (!arc.sound && t >= (save.reduced ? 0 : .32)) {
        arc.sound=true;
        audio.cue("transform");
      }
      if (!arc.firing && t >= (save.reduced ? .14 : .49)) {
        arc.firing = true;
        audio.cue("previewJet", { series:KARTS[reviewing ? focusKart : save.kart].series });
      }
      if (!save.reduced) {
        const out = smoothstep(0,1.03,t), back = smoothstep(2.72,3.82,t);
        const view = arc.from+(arc.target-arc.from)*out;
        orbit = view+(arc.start-view)*back;
        // Leave room for the unfolded wing and plume on narrow phones.
        camera.fov += out*(1-back)*(mobile ? 5.1 : 2.5);
        camera.updateProjectionMatrix();
      }
      if (t >= 3.82) cancelShowcase();
    }
    selected.rotation.y = orbit + (!drag && !save.reduced ? Math.sin(clock * 0.4) * 0.035 : 0);
    lobby.contact?.follow(selected);
    animateKart(selected, clock, null, dt, true, { reduced: save.reduced, camera, low: !renderer.shadowMap.enabled });

  } else if (race) {
    if (mode === "race") {
      if (resumeTimer > 0) {
        resumeTimer -= dt;
        $("countdown").textContent = Math.max(1, Math.ceil(resumeTimer));
        if (resumeTimer <= 0) show("countdown", false);
      } else {
        accum += dt;
        let steps = 0;
        while (accum >= STEP && steps < 15 && mode === "race") {
          snapshot();
          const input = getInput();
          startTap = false; // a latched tap is a press for exactly one step
          race.step(STEP, input);
          easy?.step(race);
          tape?.capture(race);
          recorder?.capture(race);
          camStep(STEP);
          processEvents();
          accum -= STEP;
          steps++;
        }
        if (accum > STEP) accum = STEP; // after a long stall, do not try to catch up
        renderAlpha = clamp(accum / STEP, 0, 1);
        if (race.phase === "countdown") {
          const count = Math.min(3, Math.ceil(race.countdown));
          $("countdown").textContent = count;
          show("countdown", true);
          const preview = !easy && race.countdown <= launchPreview;
          show("start-hint", preview);
          $("hud").dataset.start = race.countdown <= START.window ? "now" : "";
          if (preview) launchHint();
          if (count !== lastCount) {
            audio.cue("tick");
            lastCount = count;
            // Each number lands with a pop.
            const el = $("countdown");
            el.classList.remove("pop");
            void el.offsetWidth;
            el.classList.add("pop");
            haptic(8);
          }
        } else {
          lastCount = -1; // the "go" event shows the banner (see processEvents)
          show("countdown", false);
          show("start-hint", false);
          $("hud").dataset.start = "";
        }
      }
    }
    // A target lock and its reticles must appear in the same presented frame.
    uiTimer += dt;
    if (uiTimer > 0.1) {
      updateHUD();
      uiTimer = 0;
    }
    renderRace(mode === "paused" || resumeTimer > 0 ? 0 : dt);
    // The map and the moving HUD parts follow every frame (V2.5: the map at
    // 30 Hz, the gauges and markers at 10 Hz, which read as stutter).
    drawMap();
    hudFrame();
  }
  particleUpdate(mode === "paused" ? 0 : dt);
  shardUpdate(mode === "paused" ? 0 : dt);
  const pl = race?.player;
  mixFrame(pl);
  if (hold && (mode === "home" || (mode === "race" && race.phase === "countdown"))) return;
  if (mode === "home" && $("lobby-picker").open && !repaintLobby) return;
  repaintLobby = false;
  updateWorldFx(clock);
  if (post) {
    // Boost rush: the frame's edges streak (off with reduced motion).
    const rushing = mode === "race" && pl && !pl.braking && !save.reduced && (pl.boost > 0 || pl.star > 0 || pl.rocket > 0) && pl.rescue <= 0;
    post.uniforms.rush.value = mode === "paused" ? 0 : easeTo(post.uniforms.rush.value, rushing ? (pl.rocket > 0 || /drift3|item|nitro|start/.test(pl.boostKind) ? 1 : 0.6) : 0, rushing ? 9 : 4, dt);
  }
  if (contextLost) return;
  paintScene();
  if (mode === "paused" || inSchool) lastPausePaint = now;
  errorRun = 0;
}
// Garage music starts with the first tap or key press (browsers only allow
// sound after a user gesture).
audio.menu();
const firstGesture = e => {
  if (e.target.closest?.("#sound, #garage-menu")) return;
  audio.unlock();
  updateSoundButton();
  for (const type of ["pointerup", "touchend", "keydown"]) removeEventListener(type, firstGesture, true);
};
for (const type of ["pointerup", "touchend", "keydown"]) addEventListener(type, firstGesture, true);
// The curtain goes up on a garage that is already there.
$("loading").classList.add("gone");
setTimeout(() => $("loading").remove(), 700);
document.documentElement.dataset.ready = "true";
let contextLost = false;
// Only a real course, the garage viewer or settings can open. No save changes,
// unlocks or automatic race starts are accepted from an invitation.
const requestedChallenge = challengeFromSearch(location.search);
const entryView = new URLSearchParams(location.search).get("view");
if (requestedChallenge !== null) {
  openChallenge(requestedChallenge);
  const view = scoutEntry(location.search);
  if (view) scout.showChallenge(tracks[requestedChallenge], view);
} else if (entryView === "easy") {
  welcome(true);
} else if (entryView === "driver") {
  openPicker("garage");
  portrait.open();
} else if (entryView === "controls" || entryView === "steering") {
  settings();
  if (entryView === "steering") $("try-steer").click();
}
if (diag.crashGuard) notify("上次比赛时画面意外中断，这次已先关闭「画面特效」；可在设置里重新打开", 6);
requestAnimationFrame(frame);
// The GPU can take the WebGL context away (iOS does under memory pressure).
// The race pauses; the picture comes back when the context is restored.
// v2.7.1: a context lost with the post chain on turns the chain off for the
// rest of the session (the phone ran short of GPU memory with it), and if
// no restore comes within a few seconds the player is offered a reload
// instead of a frozen picture.
$("scene").addEventListener("webglcontextlost", (e) => {
  e.preventDefault();
  contextLost = true;
  if (reel.active) reel.close();
  if (portrait.active) portrait.close();
  if (scout.active) scout.close();
  diag.lost++;
  dimmed = false; // from here on the effects stay off
  if (fxOn()) {
    fxNext = false;
    try {
      localStorage.setItem(CRASH_KEY, "1"); // if this ends in a reload, start without the chain
    } catch {}
  }
  if (mode === "race") pause();
  notify("画面连接暂时中断，正在恢复…", 7);
  const lost = diag.lost;
  setTimeout(() => {
    if (!contextLost || diag.lost !== lost) return;
    if (mode === "race") pause();
    modal(
      '<span class="dialog-eyebrow">PICTURE LOST</span><h2>画面中断了。</h2><p>手机暂时收回了图形资源。重新载入后会先关闭画面特效。已结算的杯赛站次可从车库继续。</p><div class="dialog-actions"><button class="primary" id="reload">重新载入</button></div>',
    );
    $("reload").onclick = () => location.reload();
  }, 6000);
});
$("scene").addEventListener("webglcontextrestored", () => {
  contextLost = false;
  diag.restored++;
  crash.disarm();
  // Everything is uploaded again; the post chain (if still on) rebuilds.
  fxAuto = fxNext;
  post?.dispose();
  post?.recheck();
  lastSize = "";
  quality();
  precompile();
  // The reload offer is withdrawn: back to the pause menu (or the garage).
  if ($("dialog").open && $("reload")) {
    if (mode === "paused") pauseMenu();
    else $("dialog").close();
  }
  notify("画面已恢复，可继续比赛");
});
