import { fitAxles, rollAxles, steeringColumn, WHEEL_TILT } from "./chassis.js?v=a5aa460b";
import { serviceDeck, tyreContact, paddockView } from "./paddock.js?v=a5aa460b";
import { deckLighting, expeditionLandmarks } from "./landmarks.js?v=a5aa460b";
import { routeSky, waterLanes, canalTexture } from "./routes.js?v=a5aa460b";
import { racingHelmet, sleeve, bendSleeve } from "./driver-kit.js?v=a5aa460b";
import { plush, plushPatch } from "./plush.js?v=a5aa460b";
import { AIR, weather } from "./air.js?v=a5aa460b";
import { crowd, crowdTime } from "./crowd.js?v=a5aa460b";
import { districtScenery } from "./districts.js?v=a5aa460b";
import { pavement, roadGrain, roadTone } from "./landscape.js?v=a5aa460b";
import { cloudscape, mountainRanges, orbitalHorizon } from "./vista.js?v=a5aa460b";
import { blossom, boulder, cane, clump, crown, fir, mound, pudding, puff, spray } from "./verdure.js?v=a5aa460b";
import { FOLIAGE, KERB_BLOCKS, contactShade, groundReader, guardRail, kerbs, planting } from "./roadside.js?v=a5aa460b";
import { kartContact, exhaustColours, plumeMaterial, jetParticles, exhaustIris, jetVortices } from "./boost-fx.js?v=a5aa460b";
import { expeditionSkies, expeditionSky, expeditionScenery } from "./expeditions.js?v=a5aa460b";
import * as T from "./vendor/three.module.js";
import { kartAsset, kartsReady } from "./kart-assets.js?v=a5aa460b";
import { buildBody, classicRig, poseRig, setEnvironment as setBodyEnvironment } from "./kart-bodies.js?v=a5aa460b";
import { dog, dogsReady, animateDog, reactDog, material, roundedBox, star as starMesh, faceDepth } from "./models.js?v=a5aa460b";
import { CHARACTERS, KARTS, SPRING, springCourse, seeded } from "./race.js?v=a5aa460b";
// Wait for this before building a kart or a driver. It is a promise for the
// page to wait on, never an "await" at the top of a module: reload or leave the
// page while a module stands still there, and WebKit, the engine of every
// iPhone browser, can go round in circles on it for ever and freeze the tab.
let modelsHere = false;
export const modelsReady = Promise.all([dogsReady, kartsReady]).then(() => { modelsHere = true; });
export const modelsIn = () => modelsHere;
const scenerySphere = new T.SphereGeometry(1, 12, 8);
const fineSphere = new T.SphereGeometry(1, 44, 30);
fineSphere.userData.shared = true;
const faceSphere = new T.SphereGeometry(1, 18, 12),
  padSphere = new T.SphereGeometry(1, 10, 7);
const sphere = new T.SphereGeometry(1, 24, 18),
  unitBox = new T.BoxGeometry(1, 1, 1),
  cylinder = new T.CylinderGeometry(1, 1, 1, 20),
  unitCone = new T.ConeGeometry(1, 1, 10);
// (Shared by everything: never freed when a race is cleared up.)
for (const geo of [scenerySphere, faceSphere, sphere, unitBox, cylinder, unitCone]) geo.userData.shared = true;
const mcache = new Map();
export function mat(c, rough = 0.7) {
  const k = c + ":" + rough;
  if (!mcache.has(k)) mcache.set(k, new T.MeshStandardMaterial({ color: c, roughness: rough }));
  return mcache.get(k);
}
export function ball(g, c, p, s) {
  const m = new T.Mesh(sphere, typeof c === "number" ? mat(c) : c);
  m.position.set(...p);
  m.scale.set(...s);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}
export function box(g, c, p, s) {
  const m = new T.Mesh(unitBox, typeof c === "number" ? mat(c) : c);
  m.position.set(...p);
  m.scale.set(...s);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}
export function cyl(g, c, p, s) {
  const m = new T.Mesh(cylinder, typeof c === "number" ? mat(c) : c);
  m.position.set(...p);
  m.scale.set(...s);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}
export function cone(g, c, p, s) {
  const m = new T.Mesh(unitCone, typeof c === "number" ? mat(c) : c);
  m.position.set(...p);
  m.scale.set(...s);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}
function line(g, points, r, c = 0x342c2a) {
  const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  const mesh = new T.Mesh(new T.TubeGeometry(curve, 16, r, 6, false), mat(c));
  g.add(mesh);
  return mesh;
}
export function label(text, { bg = "#fff9e9", fg = "#333e40", w = 512, h = 180 } = {}) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = fg;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "900 " + Math.floor(h * 0.54) + "px Arial, sans-serif";
  ctx.fillText(text, w / 2, h / 2, w * 0.93);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
function badge(g, text, p, w = 1, h = 0.4, bg = "#fff8df", fg = "#284642") {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({ map: label(text, { bg, fg }), transparent: true, side: T.DoubleSide }),
  );
  mesh.position.set(...p);
  g.add(mesh);
  return mesh;
}
function eyes(g, y, z, x = 0.23, size = 0.065) {
  return [-1, 1].map((side) => {
    const e = ball(g, 0x242733, [side * x, y, z], [size, size * 1.35, 0.035]);
    ball(e, 0xffffff, [-0.28, 0.28, 0.8], [0.23, 0.23, 0.2]);
    return e;
  });
}
// Expression rig for the bunny and the bear, matching the dogs' (see
// faceRig): eyes with catchlights that blink, glance and widen; happy "^ ^"
// and dizzy "x x" eyes; brows that knit or lift; an open mouth that smiles,
// gasps or grits its teeth; and a blush.
function expressions(head, eyeList, smile) {
  const dark = 0x2a2d36,
    happy = [],
    hurt = [],
    brows = [];
  for (const e of eyeList) {
    const x = e.position.x,
      y = e.position.y,
      z = e.position.z + 0.02;
    const arc = new T.Mesh(new T.TorusGeometry(0.055, 0.016, 6, 14, Math.PI), mat(dark));
    arc.position.set(x, y - 0.02, z);
    arc.visible = false;
    head.add(arc);
    happy.push(arc);
    const cross = new T.Group();
    cross.position.set(x, y, z);
    for (const a of [Math.PI / 4, -Math.PI / 4]) {
      const bar = box(cross, dark, [0, 0, 0], [0.13, 0.024, 0.02]);
      bar.rotation.z = a;
    }
    cross.visible = false;
    head.add(cross);
    hurt.push(cross);
    const brow = box(head, dark, [x, y + 0.13, z - 0.01], [0.12, 0.026, 0.02]);
    brow.visible = false;
    brows.push(brow);
  }
  const blush = [-1, 1].map((s) => {
    const b = ball(head, 0xff9fb0, [s * 0.36, -0.1, 0.5], [0.1, 0.05, 0.02]);
    b.visible = false;
    return b;
  });
  const mouth = openMouth(head, [0, -0.29, 0.52]);
  return faceRig({ eyes: eyeList, happy, hurt, brows, smile, mouth, blush, look: 0.03 });
}
// A mouth that opens: dark inside, a tongue and a row of teeth, as one group
// scaled to the shape (w, h); hidden while closed.
// Two shapes: a round "o" and a "◡" smile (the lower half of a sphere, flat
// along the top), so a grin reads as a grin and a gasp as a gasp.
const mouthSphere = new T.SphereGeometry(1, 20, 14),
  mouthHalf = new T.SphereGeometry(1, 24, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2),
  mouthMat = new T.MeshStandardMaterial({ color: 0x5b1f27, roughness: 0.6, side: T.DoubleSide });
function openMouth(head, at) {
  const g = new T.Group();
  g.position.set(...at);
  head.add(g);
  const round = new T.Mesh(mouthSphere, mouthMat),
    smile = new T.Mesh(mouthHalf, mouthMat),
    tongue = new T.Mesh(mouthSphere, mat(0xf2899a, 0.55)),
    teeth = new T.Mesh(unitBox, mat(0xffffff, 0.35));
  smile.position.y = 0.5; // flat top at the mouth line
  tongue.position.set(0, -0.32, 0.45);
  tongue.scale.set(0.62, 0.42, 0.5);
  teeth.position.set(0, 0.3, 0.62);
  teeth.scale.set(1.5, 0.36, 0.3);
  g.add(round, smile, tongue, teeth);
  g.visible = false;
  g.userData = { round, smile, tongue, teeth };
  return g;
}
// Pivot an object about the centre of its own bounds so it can be scaled or
// turned in place (the dogs' face parts are built at the head's origin).
function pivotize(o) {
  const box3 = new T.Box3(),
    b = new T.Box3();
  o.updateMatrix();
  o.traverse((m) => {
    if (!m.isMesh) return;
    m.geometry.computeBoundingBox();
    b.copy(m.geometry.boundingBox).applyMatrix4(m === o ? m.matrix : m.matrix.clone().premultiply(o.matrix));
    box3.union(b);
  });
  const c = box3.getCenter(new T.Vector3()),
    pivot = new T.Group();
  pivot.position.copy(c);
  o.parent.add(pivot);
  pivot.add(o);
  o.position.sub(c);
  pivot.visible = o.visible;
  pivot.userData.pivot = true;
  o.visible = true;
  return pivot;
}
// Mood presets for the face rigs: eye opening, "^ ^" / "x x", mouth shape
// (w, h), teeth, brow angle (> 0 knits them: determined) and lift, blush and
// sparkle (bigger catchlights). Every value is eased, so a face changes
// smoothly instead of snapping.
const FACE = {
  "": { eye: 1, happy: 0, hurt: 0, mouth: [0, 0], teeth: 0, brow: 0, lift: 0, blush: 0, sparkle: 0 },
  happy: { eye: 1, happy: 1, hurt: 0, mouth: [0.125, 0.085], teeth: 0, brow: 0, lift: 0.01, blush: 1, sparkle: 0 },
  cheer: { eye: 1, happy: 1, hurt: 0, mouth: [0.135, 0.1], teeth: 0, brow: 0, lift: 0.02, blush: 1, sparkle: 0 },
  excited: { eye: 1.1, happy: 0, hurt: 0, mouth: [0.135, 0.095], teeth: 0, brow: -0.12, lift: 0.015, blush: 1, sparkle: 1 },
  focus: { eye: 0.62, happy: 0, hurt: 0, mouth: [0.11, 0.05], teeth: 1, brow: 0.4, lift: -0.01, blush: 0, sparkle: 0 },
  surprise: { eye: 1.3, happy: 0, hurt: 0, mouth: [0.05, 0.064], teeth: 0, brow: -0.3, lift: 0.035, blush: 0, sparkle: 0 },
  hurt: { eye: 1, happy: 0, hurt: 1, mouth: [0.07, 0.03], teeth: 0, brow: -0.32, lift: 0.02, blush: 0, sparkle: 0 },
};
const catchGeo = new T.SphereGeometry(1, 12, 8),
  catchMat = new T.MeshBasicMaterial({ color: 0xffffff });
// Wrap a character's face parts into an animated rig (see updateFace).
function faceRig({ eyes, happy, hurt, brows, smile = null, mouth, blush = [], look = 0.022, tongue = null }) {
  const f = {
    eyes,
    happy,
    hurt,
    brows,
    smile,
    mouth,
    blush,
    tongue,
    lookRange: look,
    base: eyes.map((e) => ({ p: e.position.clone(), s: e.scale.clone() })),
    browBase: brows.map((b) => ({ p: b.position.clone(), s: b.scale.clone(), side: Math.sign(b.position.x) || 1 })),
    happyBase: happy.map((h) => h.scale.clone()),
    hurtBase: hurt.map((h) => h.scale.clone()),
    sparks: [],
    state: { eye: 1, happy: 0, hurt: 0, mw: 0, mh: 0, teeth: 0, brow: 0, lift: 0, blush: 0, sparkle: 0, look: 0 },
    blink: 0,
    nextBlink: 1 + Math.random() * 3,
    blinks: 0,
  };
  // Two catchlights per eye (the dogs' eyes had none): a big one up-left and
  // a small one down-right, unlit so they always shine.
  for (const e of eyes) {
    if (!e.children.length) {
      const big = new T.Mesh(catchGeo, catchMat);
      big.position.set(-0.3, 0.36, 0.8);
      big.scale.set(0.34, 0.31, 0.3);
      e.add(big);
    }
    const small = new T.Mesh(catchGeo, catchMat);
    small.position.set(0.32, -0.32, 0.8);
    small.scale.setScalar(0.15);
    e.add(small);
    f.sparks.push(e.children[0], small);
  }
  return f;
}
const easeN = (current, target, rate, dt) => current + (target - current) * (1 - Math.exp(-dt * rate));
// Faces only matter close to the camera: far away the catchlights (four
// draw calls per face) are hidden and the rig is not animated.
const faceAt = new T.Vector3();
function faceNear(g, f, ctx, showcase) {
  const near = showcase || !ctx.camera || g.getWorldPosition(faceAt).distanceToSquared(ctx.camera.position) < 16 * 16;
  if (near !== f.near) {
    f.near = near;
    f.sparks.forEach((c) => (c.visible = near));
  }
  return near;
}
// Pose a face rig for a mood. `look` turns the eyes (-1 .. 1).
function updateFace(f, mood, look, dt, t) {
  const p = FACE[mood] || FACE[""],
    s = f.state,
    k = dt;
  s.eye = easeN(s.eye, p.eye, 16, k);
  s.happy = easeN(s.happy, p.happy, 18, k);
  s.hurt = easeN(s.hurt, p.hurt, 18, k);
  s.mw = easeN(s.mw, p.mouth[0], 16, k);
  s.mh = easeN(s.mh, p.mouth[1], 16, k);
  s.teeth = easeN(s.teeth, p.teeth, 16, k);
  s.brow = easeN(s.brow, p.brow, 14, k);
  s.lift = easeN(s.lift, p.lift, 14, k);
  s.blush = easeN(s.blush, p.blush, 8, k);
  s.sparkle = easeN(s.sparkle, p.sparkle, 10, k);
  s.look = easeN(s.look, look, 8, k);
  // Blinks: every 2-5 s, quick to close and a touch slower to open, now and
  // then twice in a row.
  f.nextBlink -= dt;
  if (f.nextBlink <= 0) {
    f.blink = 0.14;
    f.blinks = f.blinks > 0 ? 0 : Math.random() < 0.22 ? 1 : 0;
    f.nextBlink = f.blinks ? 0.2 : 2 + Math.random() * 3;
  }
  f.blink = Math.max(0, f.blink - dt);
  const b = f.blink > 0 ? (f.blink > 0.09 ? (0.14 - f.blink) / 0.05 : f.blink / 0.09) : 0,
    lid = 1 - 0.9 * Math.min(1, b),
    open = 1 - s.happy - s.hurt;
  f.eyes.forEach((e, i) => {
    const base = f.base[i];
    e.visible = open > 0.04;
    e.position.set(base.p.x + s.look * f.lookRange, base.p.y + s.lift * 0.4, base.p.z);
    const w = 1 + (s.eye - 1) * 0.6;
    e.scale.set(base.s.x * w, base.s.y * s.eye * lid * Math.max(0.05, open), base.s.z);
  });
  // Bigger catchlights when excited (starry eyes), a twinkle on top.
  const sp = 1 + s.sparkle * (0.75 + Math.sin(t * 9) * 0.15);
  f.sparks.forEach((c, i) => c.scale.setScalar((i % 2 ? 0.15 : 0.32) * sp));
  f.happy.forEach((h, i) => {
    const hb = f.happyBase[i];
    h.visible = s.happy > 0.04;
    if (h.userData.pivot) h.children[0].visible = true; // (the dog rig toggles the part itself)
    h.scale.set(hb.x, hb.y * Math.max(0.05, s.happy), hb.z);
  });
  f.hurt.forEach((h, i) => {
    const hb = f.hurtBase[i];
    h.visible = s.hurt > 0.04;
    if (h.userData.pivot) h.children[0].visible = true;
    h.scale.copy(hb).multiplyScalar(Math.max(0.05, s.hurt));
    h.rotation.z = t * 6 * s.hurt; // spinning dizzy eyes
  });
  const browOn = Math.min(1, Math.abs(s.brow) * 4 + Math.max(0, s.lift) * 40);
  f.brows.forEach((br, i) => {
    const bb = f.browBase[i];
    br.visible = browOn > 0.05;
    if (br.userData.pivot) br.children[0].visible = true;
    br.rotation.z = bb.side * s.brow;
    br.position.set(bb.p.x + s.look * f.lookRange * 0.6, bb.p.y + s.lift, bb.p.z);
    br.scale.set(bb.s.x * Math.max(0.05, browOn), bb.s.y, bb.s.z);
  });
  const opened = Math.max(s.mw, 0) > 0.012 && s.mh > 0.008;
  f.mouth.visible = opened;
  if (opened) {
    const mu = f.mouth.userData,
      round = s.mh > s.mw * 0.8; // a gasp; otherwise a grin
    f.mouth.scale.set(s.mw, s.mh, 0.035);
    mu.round.visible = round;
    mu.smile.visible = !round;
    mu.teeth.visible = s.teeth > 0.3;
    mu.tongue.visible = s.teeth < 0.3 && s.mh > 0.04;
  }
  if (f.smile) f.smile.visible = s.mh < 0.03;
  if (f.tongue) f.tongue.visible = false;
  f.blush.forEach((m) => {
    m.visible = s.blush > 0.05;
    m.scale.x = (m.userData.bx ??= m.scale.x) * (0.6 + 0.4 * s.blush);
  });
}
function character(kind, detailedHead) {
  if (kind === "gold" || kind === "white") {
    const d = dog(kind, true, detailedHead);
    d.userData.kartDog = true;
    d.scale.setScalar(0.68);
    d.position.set(0, 0.48, -0.28);
    d.userData.bag.visible = false;
    d.userData.strap.visible = false;
    if (!compatibility) d.traverse(o => { if (o.material === d.userData.body.material) o.material = plush(o.material); });
    return d;
  }
  const root = new T.Group(),
    head = new T.Group();
  root.add(head);
  head.position.y = 1.73;
  const eyeList = [];
  const ears = [];
  if (kind === "dora") {
    ball(root, 0x159cd4, [0, 1.05, -0.12], [0.54, 0.62, 0.44]);
    ball(root, 0xfaf7ef, [0, 1.02, 0.29], [0.41, 0.43, 0.16]);
    ball(head, 0x149fd6, [0, 0, 0], [0.78, 0.73, 0.65]);
    ball(head, 0xfffcf4, [0, -0.12, 0.29], [0.67, 0.56, 0.42]);
    for (const s of [-1, 1]) {
      ball(head, 0xffffff, [s * 0.18, 0.24, 0.59], [0.19, 0.25, 0.09]);
      const e = ball(head, 0x252936, [s * 0.1, 0.22, 0.674], [0.048, 0.08, 0.023]);
      eyeList.push(e);
    }
    ball(head, 0xe64547, [0, 0.035, 0.745], [0.13, 0.12, 0.1]);
    ball(head, 0xffffff, [-0.035, 0.075, 0.82], [0.03, 0.025, 0.012]);
    line(
      head,
      [
        [0, -0.08, 0.72],
        [0, -0.26, 0.69],
      ],
      0.018,
    );
    line(
      head,
      [
        [-0.44, -0.2, 0.62],
        [-0.28, -0.4, 0.65],
        [0, -0.46, 0.66],
        [0.28, -0.4, 0.65],
        [0.44, -0.2, 0.62],
      ],
      0.022,
    );
    for (const s of [-1, 1])
      for (let i = 0; i < 3; i++)
        line(
          head,
          [
            [s * 0.3, -0.02 - i * 0.11, 0.69],
            [s * 0.63, 0.03 - i * 0.18, 0.57],
          ],
          0.012,
        );
    const collar = new T.Mesh(new T.TorusGeometry(0.44, 0.065, 8, 36), mat(0xea444c));
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.26;
    root.add(collar);
    ball(root, 0xffce45, [0, 1.23, 0.47], [0.115, 0.13, 0.105]);
    line(
      root,
      [
        [-0.075, 1.25, 0.55],
        [0.075, 1.25, 0.55],
      ],
      0.012,
    );
    ball(root, 0x4d4234, [0, 1.19, 0.57], [0.02, 0.02, 0.014]);
    line(
      root,
      [
        [-0.26, 1.05, 0.448],
        [-0.21, 0.84, 0.45],
        [0, 0.77, 0.46],
        [0.21, 0.84, 0.45],
        [0.26, 1.05, 0.448],
        [-0.26, 1.05, 0.448],
      ],
      0.015,
    );
    ball(root, 0xe94c53, [0, 0.88, -0.59], [0.12, 0.12, 0.12]);
  } else if (kind === "mario") {
    ball(root, 0x276bc5, [0, 0.99, -0.06], [0.49, 0.51, 0.35]);
    ball(root, 0xe74b43, [0, 1.2, -0.05], [0.48, 0.3, 0.34]);
    for (const s of [-1, 1]) {
      box(root, 0x2869c5, [s * 0.26, 1.2, 0.26], [0.13, 0.41, 0.08]);
      ball(root, 0xffd563, [s * 0.26, 1.12, 0.32], [0.055, 0.055, 0.024]);
    }
    ball(head, 0xf4bf92, [0, 0, 0.02], [0.62, 0.59, 0.52]);
    ball(head, 0x573729, [0, 0.12, -0.18], [0.63, 0.51, 0.42]);
    ball(head, 0xf6c59c, [0, -0.05, 0.16], [0.57, 0.48, 0.47]);
    for (const s of [-1, 1]) {
      ball(head, 0xf2b68b, [s * 0.59, -0.02, 0.02], [0.14, 0.2, 0.14]);
      ball(head, 0xffffff, [s * 0.2, 0.13, 0.59], [0.11, 0.17, 0.04]);
      ball(head, 0x267bb4, [s * 0.2, 0.12, 0.625], [0.06, 0.09, 0.02]);
      eyeList.push(ball(head, 0x202830, [s * 0.2, 0.12, 0.648], [0.028, 0.06, 0.015]));
      line(
        head,
        [
          [s * 0.09, 0.31, 0.55],
          [s * 0.21, 0.36, 0.55],
          [s * 0.32, 0.31, 0.52],
        ],
        0.035,
        0x563529,
      );
    }
    for (let i = 0; i < 6; i++)
      ball(head, 0x4a3028, [(i - 2.5) * 0.11, -0.17 + Math.abs(i - 2.5) * 0.014, 0.6], [0.095, 0.11, 0.06]);
    ball(head, 0xf5bf8f, [0, -0.015, 0.69], [0.19, 0.17, 0.19]);
    ball(head, 0xe8473d, [0, 0.42, -0.03], [0.66, 0.32, 0.55]);
    ball(head, 0xed5042, [0, 0.32, 0.42], [0.58, 0.08, 0.37]);
    ball(head, 0xfff5e4, [0, 0.48, 0.48], [0.19, 0.18, 0.055]);
    badge(head, "M", [0, 0.48, 0.54], 0.24, 0.22, "#fff5e4", "#de4741");
  } else {
    const bunny = kind === "bunny",
      soft = hex => compatibility ? hex : plush(mat(hex)),
      color = soft(bunny ? 0xffe4e7 : 0x9dd4bf);
    ball(root, color, [0, 1.02, -0.1], [0.49, 0.54, 0.37]);
    ball(root, soft(0xfff4db), [0, 1.02, 0.23], [0.31, 0.32, 0.12]);
    ball(head, color, [0, 0, 0], [0.68, 0.6, 0.53]);
    for (const s of [-1, 1]) {
      const ear = new T.Group();
      ear.position.set(s * 0.43, 0.44, 0);
      head.add(ear);
      ball(ear, color, [0, bunny ? 0.38 : 0.03, 0], bunny ? [0.18, 0.58, 0.18] : [0.23, 0.23, 0.15]);
      ball(
        ear,
        soft(bunny ? 0xefacbc : 0xe3ead7),
        [0, bunny ? 0.39 : 0.03, 0.13],
        bunny ? [0.09, 0.4, 0.06] : [0.13, 0.13, 0.05],
      );
      ears.push(ear);
      // Arms and legs are fitted to the kart's wheel in createKart().
      ball(head, 0xeaa2a7, [s * 0.43, -0.14, 0.44], [0.13, 0.07, 0.04]);
    }
    eyeList.push(...eyes(head, 0.04, 0.52, 0.23, 0.052));
    ball(head, 0x4e4a43, [0, -0.13, 0.58], [0.065, 0.045, 0.04]);
    const smile = line(
      head,
      [
        [-0.12, -0.23, 0.53],
        [0, -0.27, 0.55],
        [0.12, -0.23, 0.53],
      ],
      0.018,
    );
    root.userData.face = expressions(head, eyeList, smile);
    const band = new T.Mesh(new T.TorusGeometry(0.37, 0.07, 8, 28), mat(bunny ? 0xd8819f : 0xffdc6c));
    band.rotation.x = Math.PI / 2;
    band.position.y = 1.29;
    root.add(band);
  }
  root.userData = { ...root.userData, head, eyes: eyeList, ears };
  root.userData.limbs = { color: { bunny: 0xffe4e7, bear: 0x9dd4bf, mario: 0xe4483f, dora: 0x159cd4 }[kind] };
  return root;
}
// ---------------------------------------------------------------------------
// Emote bubbles (v2.6): a little speech bubble pops up over a driver's head —
// "!" when startled, a crash star off a rail, an anger mark when bumped,
// sparkles under 必杀无敌, dizzy swirls after a hit. Drawn as vector icons
// (no emoji font needed) into one shared atlas.
// ---------------------------------------------------------------------------
const EMOTES = ["!", "?", "♪", "💢", "💦", "💥", "✨", "💫", "❤"];
let emoteAtlas = null;
function emoteTexture() {
  if (emoteAtlas) return emoteAtlas;
  const n = EMOTES.length,
    S = 128,
    c = document.createElement("canvas");
  c.width = S * n;
  c.height = S;
  const x = c.getContext("2d");
  const star = (cx, cy, r, spikes = 4, inner = 0.32) => {
    x.beginPath();
    for (let i = 0; i < spikes * 2; i++) {
      const a = (i * Math.PI) / spikes - Math.PI / 2,
        rr = i % 2 ? r * inner : r;
      x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    x.closePath();
  };
  const drop = (cx, cy, r) => {
    x.beginPath();
    x.moveTo(cx, cy - r * 1.6);
    x.bezierCurveTo(cx + r * 0.2, cy - r * 0.9, cx + r, cy - r * 0.3, cx + r, cy + r * 0.25);
    x.arc(cx, cy + r * 0.25, r, 0, Math.PI);
    x.bezierCurveTo(cx - r, cy - r * 0.3, cx - r * 0.2, cy - r * 0.9, cx, cy - r * 1.6);
    x.closePath();
  };
  EMOTES.forEach((icon, i) => {
    const ox = i * S,
      cx = ox + 64,
      cy = 58;
    // Bubble with a tail, soft outline.
    x.save();
    x.lineJoin = "round";
    x.lineWidth = 6;
    x.strokeStyle = "#2e3b3a";
    x.fillStyle = "#fffdf5";
    x.beginPath();
    x.arc(cx, cy, 44, 0.62 * Math.PI, 0.38 * Math.PI + 2 * Math.PI);
    x.lineTo(cx + 6, cy + 62);
    x.closePath();
    x.fill();
    x.stroke();
    x.restore();
    x.save();
    x.lineCap = "round";
    x.lineJoin = "round";
    if (icon === "!" || icon === "?") {
      x.fillStyle = icon === "!" ? "#ff4b3e" : "#3c8dff";
      x.font = "900 68px Arial, Helvetica, sans-serif";
      x.textAlign = "center";
      x.textBaseline = "middle";
      x.fillText(icon, cx, cy + 3);
    } else if (icon === "♪") {
      x.fillStyle = "#7a5cff";
      x.beginPath();
      x.ellipse(cx - 12, cy + 18, 13, 10, -0.4, 0, Math.PI * 2);
      x.fill();
      x.fillRect(cx - 2, cy - 26, 7, 46);
      x.beginPath();
      x.moveTo(cx + 5, cy - 26);
      x.quadraticCurveTo(cx + 26, cy - 18, cx + 20, cy - 2);
      x.quadraticCurveTo(cx + 18, cy - 12, cx + 5, cy - 14);
      x.fill();
    } else if (icon === "💢") {
      x.strokeStyle = "#ff3d4e";
      x.lineWidth = 9;
      for (let q = 0; q < 4; q++) {
        x.save();
        x.translate(cx, cy);
        x.rotate((q * Math.PI) / 2);
        x.beginPath();
        x.moveTo(8, -24);
        x.quadraticCurveTo(8, -8, 24, -8);
        x.stroke();
        x.restore();
      }
    } else if (icon === "💦") {
      x.fillStyle = "#3fb3ff";
      drop(cx - 12, cy + 2, 13);
      x.fill();
      drop(cx + 16, cy - 8, 9);
      x.fill();
    } else if (icon === "💥") {
      x.fillStyle = "#ffb627";
      star(cx, cy, 34, 8, 0.5);
      x.fill();
      x.fillStyle = "#ff5a2a";
      star(cx, cy, 18, 8, 0.5);
      x.fill();
    } else if (icon === "✨") {
      x.fillStyle = "#ffcf2e";
      star(cx - 8, cy + 6, 26);
      x.fill();
      star(cx + 20, cy - 18, 13);
      x.fill();
    } else if (icon === "💫") {
      x.strokeStyle = "#ffb627";
      x.lineWidth = 7;
      x.beginPath();
      for (let a = 0; a < Math.PI * 3.2; a += 0.15) x.lineTo(cx + Math.cos(a) * a * 6.5, cy + Math.sin(a) * a * 5);
      x.stroke();
      x.fillStyle = "#ffcf2e";
      star(cx + 24, cy - 22, 12, 5, 0.45);
      x.fill();
    } else if (icon === "❤") {
      x.fillStyle = "#ff4f7a";
      x.beginPath();
      x.moveTo(cx, cy + 26);
      x.bezierCurveTo(cx - 40, cy, cx - 22, cy - 34, cx, cy - 14);
      x.bezierCurveTo(cx + 22, cy - 34, cx + 40, cy, cx, cy + 26);
      x.fill();
    }
    x.restore();
  });
  emoteAtlas = new T.CanvasTexture(c);
  emoteAtlas.colorSpace = T.SRGBColorSpace;
  return emoteAtlas;
}
// Show an emote over a kart's driver for `seconds`.
export function emote(g, icon, seconds = 1) {
  const d = g.userData,
    i = Math.max(0, EMOTES.indexOf(icon));
  if (!d.emote) {
    const tex = emoteTexture().clone();
    tex.repeat.set(1 / EMOTES.length, 1);
    const sprite = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
    sprite.renderOrder = 8;
    sprite.visible = false;
    g.add(sprite);
    d.emote = { sprite, tex, t: 0, life: 0 };
  }
  const e = d.emote;
  e.tex.offset.x = i / EMOTES.length;
  e.t = 0;
  e.life = seconds;
  e.side = Math.random() < 0.5 ? -1 : 1;
}
function animateEmote(d, dt, t) {
  const e = d.emote;
  if (!e) return;
  e.t += dt;
  const on = e.t < e.life;
  e.sprite.visible = on;
  if (!on) return;
  const pop = Math.min(1, e.t / 0.22),
    grow = 1 + 2.70158 * (pop - 1) ** 3 + 1.70158 * (pop - 1) ** 2, // ease out with a bounce
    fade = Math.min(1, (e.life - e.t) / 0.25);
  e.sprite.scale.setScalar(0.95 * grow * (0.85 + 0.15 * fade));
  e.sprite.position.set(e.side * 0.55, (d.emoteY || 2.55) + e.t * 0.25 + Math.sin(t * 7) * 0.03, -0.1);
  e.sprite.material.opacity = fade * (d.fade ?? 1);
  e.sprite.material.rotation = Math.sin(t * 5) * 0.08;
}
// 必杀无敌 aura: a golden energy shell (bright at the rim, see-through in the
// middle, with bands running up it) and two spinning rings.
const auraVertex = `
varying vec3 vN; varying vec3 vV; varying float vY;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vY = position.y;
  gl_Position = projectionMatrix * mv;
}`;
const auraFragment = `
uniform vec3 colour; uniform float opacity; uniform float time;
varying vec3 vN; varying vec3 vV; varying float vY;
void main() {
  float rim = pow(1.0 - abs(dot(vN, vV)), 2.6);
  float bands = 0.6 + 0.4 * sin(vY * 18.0 - time * 9.0);
  gl_FragColor = vec4(colour * (rim * 1.25 * bands + 0.03), 1.0) * opacity;
}`;
function makeAura(colour = 0xffbf3a) {
  const g = new T.Group(),
    shell = new T.Mesh(
      new T.SphereGeometry(1, 32, 20),
      new T.ShaderMaterial({
        uniforms: { colour: { value: new T.Color(colour) }, opacity: { value: 0 }, time: { value: 0 } },
        vertexShader: auraVertex,
        fragmentShader: auraFragment,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    );
  shell.position.y = 1.0;
  shell.scale.set(1.45, 1.2, 1.9);
  shell.renderOrder = 7;
  const ringMat = new T.MeshBasicMaterial({ color: 0xffc84a, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }),
    rings = [0.45, -0.6].map((tilt, i) => {
      // A tilted ring turning about the vertical: it precesses like a gyro.
      const holder = new T.Group(),
        r = new T.Mesh(new T.TorusGeometry(1.6, 0.028, 6, 64), ringMat);
      holder.position.y = 0.95 + i * 0.25;
      r.rotation.set(Math.PI / 2 + tilt, 0, 0);
      r.renderOrder = 7;
      holder.add(r);
      return holder;
    });
  g.add(shell, ...rings);
  g.visible = false;
  g.userData = { shell, rings, ringMat };
  return g;
}
// Environment reflections for kart bodies (set once by the game, before
// karts are built): glossy paint and chrome on the premium bodies, and a toy
// sheen on the classic Kenney kart.
let envTexture = null;
export function setEnvironment(texture) {
  envTexture = texture;
  setBodyEnvironment(texture);
}
// The four original wheel pivots carry a single shared alloy insert.
// Measurements are in the unscaled classic mesh's coordinates.
let alloyInsert;
function fitClassicRims(wheels) {
  if (compatibility) return;
  if (!alloyInsert) {
    const parts = new T.Group();
    // The source wheels share this rim plane on all five liveries. Wrap
    // the painted sidewall in a radiused tyre shoulder and keep a lip of
    // the original driver colour between the alloy and the rubber.
    const shoulder = new T.Mesh(new T.LatheGeometry([
      [.202,-.016],[.209,-.006],[.206,.002],[.189,.006],
      [.178,.007],[.149,.005],[.142,.001],[.140,-.003],
    ].map(([x,y])=>new T.Vector2(x,y)),32),mat(0x242631));
    shoulder.rotation.z = -Math.PI/2;
    parts.add(shoulder);
    for (const [radius, thickness, color] of [[.119, .0065, 0x342f2d], [.108, .006, 0xd5d4c7]]) {
      const lip = new T.Mesh(new T.TorusGeometry(radius, thickness, 6, 32), mat(color));
      lip.rotation.y = Math.PI / 2;
      parts.add(lip);
    }
    for (const sign of [-1,1]) {
      for (let i=0; i<3; i++) {
        const a = (i-1)*.15;
        box(parts, i===0 ? 0xe8dcc3 : 0x8b8b83,
          [.007, sign*.17*Math.cos(a), sign*.17*Math.sin(a)], [.003,.013,.017]).rotation.x=a+.38;
      }
    }
    for (let i = 0; i < 5; i++) {
      const a = Math.PI * 2 * i / 5;
      box(parts, 0x68717a, [.002, .068 * Math.cos(a), .068 * Math.sin(a)],
        [.008, .086, .034]).rotation.x = a + .26;
      box(parts, 0xe2e6e0, [.009, .067 * Math.cos(a), .067 * Math.sin(a)],
        [.008, .084, .018]).rotation.x = a + .20;
      box(parts, 0xc7c4ad, [.016,.033*Math.cos(a),.033*Math.sin(a)], [.006,.008,.008]).rotation.x=a;
    }
    cyl(parts, 0x3a464e, [.002, 0, 0], [.043, .023, .043]).rotation.z = Math.PI/2;
    cyl(parts, 0xc4cbc9, [.015, 0, 0], [.024, .012, .024]).rotation.z = Math.PI/2;
    alloyInsert = staticBatch(parts, false);
    alloyInsert.traverse(o => { if (o.geometry) o.geometry.userData.shared = true; });
  }
  for (const { pivot, mesh } of wheels) {
    const side = Math.sign(pivot.position.x);
    const insert = alloyInsert.clone();
    insert.position.x = .211 * side;
    if (side < 0) insert.rotation.y = Math.PI;
    mesh.add(insert);
  }
}

const glossed = new WeakSet();
function glossKenney(model) {
  if (!envTexture) return;
  model.traverse((o) => {
    if (!o.isMesh || glossed.has(o.material) || !o.material.isMeshStandardMaterial) return;
    glossed.add(o.material);
    o.material.envMap = envTexture;
    o.material.envMapIntensity = o.name.startsWith("wheel") ? 0.27 : 0.49;
    o.material.roughness = Math.min(o.material.roughness, o.name.startsWith("wheel") ? 0.86 : 0.54);
    o.material.needsUpdate = true;
  });
}
// ---------------------------------------------------------------------------
// Kart assembly
// ---------------------------------------------------------------------------
const WHITE = new T.Color(0xffffff),
  UP = new T.Vector3(0, 1, 0);
export const NITRO = {
  drift1: { outer: 0x1aa8ff, core: 0xe4f8ff, len: 1.15 },
  drift2: { outer: 0xff7a12, core: 0xfff0b8, len: 1.35 },
  drift3: { outer: 0xf03cc8, core: 0xffe8ff, len: 1.6 },
  item: { outer: 0xff5410, core: 0xffe39a, len: 1.7 },
  spring: { outer: 0x14e4b9, core: 0xfff6b9, len: 1.52 },
  pad: { outer: 0x12c9ff, core: 0xeaffff, len: 1.3 },
  star: { outer: 0xffc21a, core: 0xffffff, len: 1.45 },
  rocket: { outer: 0xff6a1a, core: 0xfff7d6, len: 2.3 },
  nitro: { outer: 0x3fd2ff, core: 0xf2fdff, len: 2.1 },
  start: { outer: 0x5ce1ff, core: 0xffffff, len: 2.3 },
  draft: { outer: 0xbfeaff, core: 0xffffff, len: 0.95 },
};
let compatibility = false;
export function setCompatibilityMode(on) {
  compatibility = !!on;
}
// Teardrop flame body: wide at the nozzle, tapering to a point (around +y).
const flameGeo = new T.LatheGeometry(
  [
    [0.0, -0.02],
    [0.62, 0.0],
    [0.95, 0.07],
    [1.0, 0.16],
    [0.86, 0.36],
    [0.58, 0.6],
    [0.28, 0.83],
    [0.0, 1.0],
  ].map(([x, y]) => new T.Vector2(x, y)),
  14,
);
// Axial billboard: a quad from the nozzle (y=0) to the tip (y=1) that turns
// about the flame axis to face the camera, so the flame reads from any angle.
const boardGeo = new T.PlaneGeometry(1, 1);
boardGeo.translate(0, 0.5, 0);
for (const geo of [flameGeo, boardGeo]) geo.userData.shared = true;
const canvasTexture = (w, h, paint) => {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d"),
    img = x.createImageData(w, h);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const a = paint((i + 0.5) / w, 1 - (j + 0.5) / h),
        k = (j * w + i) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = 255;
      img.data[k + 3] = Math.round(255 * Math.max(0, Math.min(1, a)));
    }
  x.putImageData(img, 0, 0);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
};
let flameTex = null,
  glowTex = null;
const smooth01 = (e0, e1, x) => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
function flameMap() {
  // Soft tongue: full width just above the nozzle, tapering to a wisp.
  return (flameTex ||= canvasTexture(48, 128, (u, v) => {
    const width = Math.pow(1 - v, 0.75) * smooth01(0, 0.12, v) * 0.5 + 0.02,
      edge = 1 - smooth01(width * 0.35, width, Math.abs(u - 0.5));
    return edge * Math.pow(1 - v, 0.55);
  }));
}
function glowMap() {
  return (glowTex ||= canvasTexture(64, 64, (u, v) => {
    const r = Math.hypot(u - 0.5, v - 0.5) * 2;
    return Math.pow(Math.max(0, 1 - r), 2.2);
  }));
}
const fx = (color, opacity, blending, map) =>
  new T.MeshBasicMaterial({
    color,
    map: map || null,
    transparent: true,
    opacity,
    blending,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    side: T.DoubleSide,
  });
function exhaustFlame(body, detailed) {
  const nozzle = new T.Group(),
    turn = new T.Group(); // spins about the axis to face the camera
  const outer = new T.Mesh(boardGeo, detailed ? plumeMaterial() : fx(0x1aa8ff, 0.95, T.NormalBlending, flameMap())),
    inner = new T.Mesh(boardGeo, fx(0xe4f8ff, 1, T.AdditiveBlending, flameMap())),
    core = new T.Mesh(flameGeo, fx(0xe4f8ff, 0.9, T.AdditiveBlending)),
    glow = new T.Sprite(
      new T.SpriteMaterial({
        map: glowMap(),
        color: 0x1aa8ff,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      }),
    );
  for (const m of [outer, inner, core, glow]) m.renderOrder = 5;
  const particles = detailed ? jetParticles() : null;
  if (particles) turn.add(particles.mesh);
  if (compatibility) outer.material.userData.plume = inner.material.userData.plume = true;
  turn.add(outer, inner);
  nozzle.add(turn, core, glow);
  body.add(nozzle);
  nozzle.visible = false;
  return { nozzle, turn, outer, inner, core, glow, particles };
}

// Keep the rim, controls, alignment mark and spokes in one rotating draw.
const wheelRim = new T.TorusGeometry(.2, .034, 10, 40),
  fieldRim = new T.TorusGeometry(.2, .034, 6, 24),
  wheelHub = new T.CylinderGeometry(.059,.068,.065,20),
  wheelColumn = steeringColumn(true), fieldColumn = steeringColumn(false);
function steeringWheel(body, centre, accent, detail) {
  const mount = new T.Group(), parts = new T.Group();
  mount.position.copy(centre);
  mount.rotation.x = WHEEL_TILT;
  body.add(mount);
  const rim = new T.Mesh(detail ? wheelRim : fieldRim, mat(0x283237));
  rim.castShadow = true;
  parts.add(rim);
  for (const angle of [-Math.PI/2, .05, Math.PI-.05]) {
    const spoke = box(parts, 0x66747b, [Math.cos(angle)*.1,Math.sin(angle)*.1,0], [.17,.043,.03]);
    spoke.rotation.z = angle;
    if (detail) {
      const inset = box(parts,0x363c42,[Math.cos(angle)*.105,Math.sin(angle)*.105,.015],[.095,.024,.008]);
      inset.rotation.z = angle;
    }
  }
  const hub = new T.Mesh(wheelHub,mat(0x303842));
  hub.rotation.x = Math.PI/2;
  parts.add(hub);
  const insert = cyl(parts,accent,[0,0,.036],[.044,.016,.044]);
  insert.rotation.x = Math.PI/2;
  if (detail) {
    for (const side of [-1,1]) {
      ball(parts,0x151d24,[side*.127,0,.012],[.033,.032,.022]);
      ball(parts,side<0?0xe86b43:0x6fceb4,[side*.127,0,.027],[.021,.02,.015]);
    }
    for (const theta of [-.145,.145]) {
      const band=new T.Mesh(new T.TorusGeometry(.20,.0355,8,4,.045),mat(0xffefc8));
      band.rotation.z=Math.PI*.5+theta-.0225;
      parts.add(band);
    }
  }
  const top = new T.Mesh(new T.TorusGeometry(.20,.0358,8,5,.16),mat(accent));
  top.rotation.z = Math.PI*.5-.08;
  parts.add(top);
  const spin = staticBatch(parts,false);
  mount.add(spin);
  const col = new T.Mesh(detail ? wheelColumn : fieldColumn, mat(0x3b464b, 0.45));
  mount.add(col);
  mount.updateMatrix();
  return { mount, spin, column:col };
}
// The glove rotates about the tangent to the actual wheel, in the driver's
// own frame. Use the same mount for the grip positions and the visible rim.
const gripMatrix = new T.Matrix4(), wheelRotation = new T.Quaternion(),
  wristRotation = new T.Quaternion(), wavePose = new T.Euler(), zAxis = new T.Vector3(0,0,1);
function poseArms(d, t, wave) {
  const { space, arms } = d.limbs;
  if (space === d.body) gripMatrix.identity();
  else {
    space.updateMatrix();
    gripMatrix.copy(space.matrix);
    if (space.parent !== d.body) {
      d.driver.updateMatrix();
      gripMatrix.premultiply(d.driver.matrix);
    }
    gripMatrix.invert();
  }
  gripMatrix.multiply(d.wheel.mount.matrix);
  wheelRotation.setFromRotationMatrix(tmpM.extractRotation(gripMatrix));
  const pilot = d.nativeDriver, dog = d.driver.userData.kartDog;
  for (const arm of arms) {
    const { side, hand, shoulder, target, wrist } = arm;
    const angle = Math.PI / 2 - side * 1.05 + d.wheel.spin.rotation.z;
    target.set(Math.cos(angle)*.2, Math.sin(angle)*.2, 0).applyMatrix4(gripMatrix);
    hand.quaternion.copy(wheelRotation).multiply(wristRotation.setFromAxisAngle(zAxis, angle - (side > 0 ? 0 : Math.PI)));
    if (wave > .002) {
      // Lift around the front of the face. The single-mesh drivers have
      // a deep visor, so the glove must travel around its outer edge.
      const swing = Math.sin(t * 7.2 + side);
      if (pilot) tmpLocal.set(side*(.93 + .05*swing), 1.53+.1*swing, .64);
      else if (dog) tmpLocal.set(side*(.98 + .05*swing), 1.27+.1*swing, .62);
      else tmpLocal.set(side*(.76+.05*swing), 1.57+.1*swing, .68);
      target.lerp(tmpLocal, wave);
      target.z += Math.sin(wave*Math.PI)*(pilot ? .29 : .15);
      hand.quaternion.slerp(wristRotation.setFromEuler(wavePose.set(-.33, side*.22, side*(.5+swing*.17))), wave);
    }
    hand.position.copy(target);
    wrist.set(0,-.013,-.092).multiplyScalar(hand.scale.x).applyQuaternion(hand.quaternion).add(target);
    // The shoulder and limb lengths are fixed in this space. A settled
    // rival in a straight line need not upload two identical vertex buffers.
    if (wrist.distanceToSquared(arm.lastWrist) < 1e-10) continue;
    arm.lastWrist.copy(wrist);
    elbow(shoulder, wrist, side, arm.lengths[0], arm.lengths[1], arm.elbow);
    bendSleeve(arm.sleeve, shoulder, arm.elbow, wrist);
  }
}

const yAxis = new T.Vector3(0,1,0), tmpA = new T.Vector3(), tmpB = new T.Vector3();
function seatedLeg(space, color, radius, hip, knee, ankle, accent) {
  // The cuff is part of the shin. Only the foot pivots on the pedal.
  const leg = sleeve(space, batchMaterial(.74), radius, hip, color, accent, true);
  bendSleeve(leg,hip,knee,ankle);
}

// Bend the elbow outwards and down so arms never pass through the torso.
function elbow(shoulder, hand, side, upper, fore, out) {
  const d = Math.max(.001, shoulder.distanceTo(hand)),
    reach = Math.min(d, upper + fore - 0.001),
    along = (upper * upper - fore * fore + reach * reach) / (2 * reach),
    h = Math.sqrt(Math.max(0, upper * upper - along * along));
  const dir = tmpA.copy(hand).sub(shoulder).normalize(),
    bend = tmpB.set(side * 0.75, -0.62, -0.2);
  bend.addScaledVector(dir, -bend.dot(dir)).normalize(); // perpendicular to the arm
  return out.copy(shoulder).addScaledVector(dir, along + (d-reach)*.5).addScaledVector(bend, h);
}

// The player's close-up uses rounded leather panels. Opponents and the
// compatibility renderer use the same grip and silhouette at lower cost.
function sewnPieces(parts, detail) {
  if (detail) for (const m of parts.children) {
    const size = Math.max(m.scale.x,m.scale.y,m.scale.z);
    if (m.geometry === sphere && size >= .052) m.geometry = size >= .12 ? scenerySphere : padSphere;
  }
  return staticBatch(parts, false, !detail);
}
function drivingGlove(parent, side, accent, scale, detail) {
  const parts = new T.Group();
  // The palm cups the rim. The three fingers close back towards the driver,
  // opposite the thumb, leaving a visible line of soft leather between them.
  ball(parts, 0x514540, [0,-.006,.018], [.132,.104,.119]);
  ball(parts, 0xffedcd, [side*.011,.007,-.032], [.134,.111,.112]);
  ball(parts, 0xd6bb95, [-side*.089,.014,.055], [.063,.07,.077]);
  ball(parts, 0xffe5bb, [-side*.093,.019,.078], [.055,.057,.069]);
  for (let j=-1; j<=1; j++) {
    const x = side*(.031+.012*j*j), y=.059*j;
    ball(parts, 0x9b7858, [x,y,.095-.019*j*j], [.078,.038,.054]);
    ball(parts, 0xfce8c7, [x+side*.01,y+.003,.105-.019*j*j], [.075,.034,.052]);
  }
  ball(parts,accent,[side*.114,.003,-.027],[.034,.07,.071]);
  if(detail){
    // Padded knuckles, piping and inlaid thread stay on the moving hand.
    for (const j of [-1,0,1]) {
      ball(parts,0xdab58e,[side*(.114-.009*j*j),.052*j,.053],[.028,.025,.037]);
      ball(parts,0xffefce,[side*(.12-.009*j*j),.052*j+.005,.058],[.026,.021,.029]);
    }
    ball(parts,0x534338,[side*.14,.001,-.032],[.012,.025,.03]);
    for (const j of [-1,0,1]) ball(parts,0xffeed0,[side*.143,.033,.024*j-.026],[.011,.011,.009]);
  }
  const glove=sewnPieces(parts,detail);
  glove.scale.setScalar(scale);
  parent.add(glove);
  return glove;
}

function drivingBoot(parent, side, at, accent, scale, detail) {
  const parts = new T.Group();
  ball(parts, 0x353039, [0,-.068,.038], [.153,.052,.231]);
  ball(parts, 0xdfc99b, [0,-.048,.045], [.155,.033,.228]);
  ball(parts, 0x885f49, [0,.003,.046], [.15,.095,.214]);
  ball(parts, 0x594236, [0,.054,-.065], [.141,.104,.122]);
  ball(parts, 0x684c3d, [0,-.006,.172], [.125,.077,.109]);
  for (const z of [.062,.11]) ball(parts,0xfbe4b8,[0,.09,z],[.089,.014,.016]);
  for (const sign of [-1,1]) {
    const seam=ball(parts,accent,[sign*.136,.008,.044],[.018,.031,.095]);
    seam.rotation.x=.21;
    if (detail) {
      ball(parts,0x443d37,[sign*.128,.047,.087],[.019,.024,.024]);
      ball(parts,0xf3cd86,[sign*.141,.048,.088],[.012,.017,.017]);
    }
  }
  if (detail) {
    for(let i=0;i<4;i++) box(parts,0x38353a,[0,-.111,.129-i*.054],[.18,.019,.03]);
    for(const sign of [-1,1]) {
      for (let i=0;i<2;i++) {
        const lace=ball(parts,0xf9e1b2,[0,.103,.045+.046*i],[.094,.01,.012]);
        lace.rotation.y=sign*.24;
      }
      for(let i=0;i<5;i++)
        box(parts,0xe0b586,[sign*.149,-.024,.105-i*.027],[.007,.008,.015]);
    }
  }
  const boot=sewnPieces(parts,detail);
  boot.position.set(...at);
  boot.rotation.y=side*.09;
  boot.scale.setScalar(scale);
  parent.add(boot);
  return boot;
}

// Tinted rally goggles sit above the eyes; the band also gives the chase
// view a recognizable silhouette. All colours are lit by the scene.
function rallyGoggles(head, radius, height, accent, detail) {
  const lensSurface = detail ? faceSphere : scenerySphere;
  // A single curved mirror material for both lenses. It picks up the
  // room as the driver turns, without moving highlights across the eyes.
  const glass = detail && envTexture ? cached("visor-glass", () => new T.MeshPhysicalMaterial({
    color:0x21546b, roughness:.21, metalness:.34, clearcoat:.55, clearcoatRoughness:.16,
    envMap:envTexture, envMapIntensity:.64,
  })) : 0x305163;
  const parts = new T.Group();
  const band = new T.Mesh(new T.TorusGeometry(1, 0.072, detail ? 8 : 6, detail ? 56 : 36), mat(0x675046));
  band.position.y = height;
  band.rotation.x = Math.PI / 2;
  band.scale.set(radius, radius * 0.89, 0.94);
  parts.add(band);
  for (const side of [-1,1]) {
    const piping = new T.Mesh(new T.TorusGeometry(1,.015,detail ? 5 : 4,detail ? 52 : 36),mat(accent));
    piping.rotation.x=Math.PI/2;
    piping.position.y=height+side*.048;
    piping.scale.set(radius*1.055,radius*.945,.96);
    parts.add(piping);
    const cuff=new T.Group();
    cuff.position.set(side*radius*.69,height,-radius*.711);
    cuff.rotation.y=-side*.71;
    parts.add(cuff);
    box(cuff,0x44362f,[0,0,0],[.117,.151,.088]);
    box(cuff,accent,[0,0,-.045],[.075,.139,.033]);
    ball(cuff,0xffefcd,[0,0,-.067],[.022,.022,.012]);
    for (let i=0;i<3;i++) {
      const theta=.282+i*.123;
      const stitch=box(parts,0xe3c196,[side*Math.sin(theta)*radius*1.076,height,-Math.cos(theta)*radius*.97],[.052,.019,.019]);
      stitch.rotation.y=-side*theta;
    }
  }
  // A buckle at the back is visible from the driver's chase camera.
  box(parts, 0x433f39, [0, height, -radius*.89-.04], [.205,.154,.065]);
  box(parts, 0xd5b385, [0, height, -radius*.89-.08], [.155,.108,.027]);
  box(parts, 0x614339, [0, height, -radius*.89-.10], [.104,.064,.019]);
  box(parts, accent, [0, height, -radius*.89-.112], [.041,.105,.015]);
  for (const side of [-1, 1]) {
    const lens = new T.Group();
    lens.position.set(side * radius * 0.31, height + 0.018, radius * 0.84);
    lens.rotation.set(-0.30, side * 0.23, -side * 0.08);
    parts.add(lens);
    ball(lens, 0x473e39, [0, 0, 0], [0.237, 0.17, 0.09]).geometry = lensSurface;
    ball(lens, accent, [0, 0, 0.035], [0.224, 0.158, 0.076]).geometry = lensSurface;
    ball(lens, glass, [0, 0, 0.068], [0.192, 0.127, 0.068]).geometry = lensSurface;
    ball(lens, 0x9bbfc0, [-0.05, 0.05, 0.118], [0.071, 0.018, 0.016]).rotation.z=.24;
    if (detail) {
      // A rolled lower lip and two recessed screws at the temple.
      const lip = new T.Mesh(new T.TorusGeometry(1,.044,5,30,Math.PI), mat(0xe4c28d));
      lip.rotation.z = Math.PI;
      lip.position.set(0,-.002,.082);
      lip.scale.set(.204,.138,.24);
      lens.add(lip);
      for (const sign of [-1,1])
        ball(lens,0xffdfa2,[side*.2,sign*.037,.077],[.013,.013,.011]);
    }
    ball(lens, 0xe9f3e8, [.054, .037, .129], [.016,.012,.009]);
  }
  box(parts, 0x594b41, [0, height, radius * 0.90], [0.12, 0.075, 0.085]);
  head.add(staticBatch(parts, false));
}

// Limbs live in `space` (the driver for the plush characters, the kart body
// for the two bundled single-mesh pilots).
function fitLimbs(space, color, opts = {}) {
  const s = opts.scale || 1;
  const arms = [-1,1].map(side => {
    const shoulder = new T.Vector3(...(opts.shoulder || [.43,1.2,.04]));
    shoulder.x *= side;
    return {
      side, shoulder, lengths: opts.lengths || [.39*s,.38*s],
      sleeve: sleeve(space, batchMaterial(.74), opts.radius || .119*s, shoulder, color, opts.accent),
      hand: drivingGlove(space, side, opts.accent, s, opts.detail),
      elbow: new T.Vector3(), target: new T.Vector3(), wrist: new T.Vector3(),
      lastWrist: new T.Vector3(Infinity,0,0),
    };
  });
  const boots = [];
  if (opts.legs !== false)
    for (const side of [-1, 1]) {
      const hip = new T.Vector3(side * 0.22, 0.66, 0.08),
        knee = new T.Vector3(side * 0.26, 0.74, 0.5),
        ankle = new T.Vector3(side * 0.26, 0.5, 0.78);
      seatedLeg(space, color, .143, hip, knee, ankle, opts.accent);
      boots.push(drivingBoot(space, side, [side * 0.26, 0.47, 0.86], opts.accent, 1, opts.detail));
    }
  return { arms, space, boots };
}

// Upholstered bucket and raised side bolsters. Keep the floor attachment
// fixed as the seat pan follows a tall driver's hip or a raised steering rack.
function bucketSeat(body, hip, back, accent, detail, pilot) {
  const parts = new T.Group();
  const coal = 0x293646, leather = 0x463c3b, seam = 0x806655;
  const profile = new T.Shape();
  profile.moveTo(-.38,-.05);
  profile.lineTo(-.46,.284);
  profile.quadraticCurveTo(-.448,.37,-.32,.309);
  profile.lineTo(-.165,.18);
  profile.lineTo(.285,.098);
  profile.quadraticCurveTo(.39,.042,.316,-.04);
  profile.lineTo(.20,-.124);
  profile.lineTo(-.28,-.138);
  profile.closePath();
  const shell = new T.ExtrudeGeometry(profile, {depth:.075, bevelEnabled:true, bevelSegments:1,
    bevelThickness:.022, bevelSize:.021, curveSegments:3});
  shell.translate(0,0,-.0375);
  box(parts,coal,[0,(hip+.24)/2,back],[.755,hip-.24,.63]);
  ball(parts,leather,[0,hip,back+.018],[.448,.128,.38]);
  for (const side of [-1,1]) {
    const bolster = new T.Mesh(shell,mat(coal));
    bolster.position.set(side*.416,hip,back);
    bolster.rotation.y = -Math.PI/2;
    bolster.castShadow = true;
    parts.add(bolster);
    if (!detail) continue;
    box(parts,seam,[side*.475,hip+.037,back+.03],[.017,.100,.393]).rotation.x=.175;
    box(parts,accent,[side*.485,hip+.051,back+.054],[.014,.032,.283]).rotation.x=.175;
    for (const dz of [-.21,.234]) ball(parts,0xb6bab8,[side*.476,hip+.024,back+dz],[.017,.023,.023]);
  }
  // The stock pilot's short torso stops just below the helmet. Fit a
  // padded race suit from both shoulders down to the lap belt, so that
  // lifting both arms exposes a continuous chest and a seated waist.
  if (pilot) {
    const suit = new T.Group();
    suit.position.set(0,hip+.212,back+.08);
    parts.add(suit);
    ball(suit,accent,[0,0,0],[.386,.309,.273]);
    ball(suit,coal,[0,-.153,.018],[.344,.127,.247]);
    if (detail) {
      for (const side of [-1,1]) {
        const strap = new T.CatmullRomCurve3([
          new T.Vector3(side*.231,.173,.145),
          new T.Vector3(side*.191,.061,.232),
          new T.Vector3(side*.13,-.063,.248),
          new T.Vector3(side*.054,-.152,.24),
        ]);
        const harness = new T.Mesh(new T.TubeGeometry(strap,8,.04,6,false),mat(0x394454));
        suit.add(harness);
        box(suit,0xfdf0d7,[side*.168,.012,.277],[.069,.04,.014]).rotation.z = -side*.46;
      }
      box(suit,0x827560,[0,-.14,.26],[.137,.113,.058]);
      box(suit,0xffa045,[0,-.14,.292],[.086,.06,.018]);
    }
  }
  const seat = staticBatch(parts,false);
  seat.name = "Bucket seat";
  body.add(seat);
}

export function createKart(kind = "gold", number = 1, bodyId = "classic") {
  const g = new T.Group(),
    body = new T.Group();
  g.add(body);
  const info = CHARACTERS.find((c) => c.id === kind),
    accent = info ? new T.Color(info.color).getHex() : 0xeeae55;
  // A premium body (闪电 GT, 喷射火箭, 幻影星舰) or the classic Kenney kart.
  // (v2.8: a kart id names a body and its livery.)
  const spec = KARTS[bodyId],
    premium = bodyId && bodyId !== "classic" ? buildBody(spec?.body || bodyId, spec?.trim, number !== 1 || compatibility) : null;
  let asset, exhaustSpec = premium?.exhaust,
    rig = premium?.rig || null,
    extraGlow = [];
  if (premium) {
    body.add(premium.group);
    let nativeDriver = null;
    if (["nova", "milo"].includes(kind)) {
      // These two drivers come with the Kenney kart: lift them out of it,
      // keeping their seat position, and drop the kart itself.
      const k = kartAsset(kind);
      body.add(k.model);
      body.updateMatrixWorld(true);
      nativeDriver = k.nativeDriver;
      body.attach(nativeDriver);
      body.remove(k.model);
    }
    asset = { model: premium.group, wheels: premium.wheels, nativeDriver };
  } else {
    asset = kartAsset(kind);
    body.add(asset.model);
    glossKenney(asset.model);
    if (number === 1) fitClassicRims(asset.wheels);
    // The classic kart's transformation parts (spoiler, mini boosters).
    const extra = classicRig(accent, number === 1 && !compatibility);
    body.add(extra.group);
    rig = extra.rig;
    exhaustSpec = extra.exhaust;
    extraGlow = extra.glow;
  }
  const driver = asset.nativeDriver || character(kind, number === 1 && !compatibility);
  let limbs = null, boots = [];
  if (!asset.nativeDriver) {
    if (!driver.userData.kartDog) {
      driver.scale.setScalar(0.82);
      driver.position.set(0, -0.02, -0.24);
    } else {
      // Sit the dogs a touch higher and further forward so shoulders clear
      // the side pods and the paws can reach the wheel.
      driver.position.set(0, 0.52, -0.22);
      driver.scale.setScalar(0.7);
    }
    body.add(driver);
  }
  // Follow the actual height of the cowl and the reach of the driver.
  // The steam boiler and the deep candy tub need a more upright seating
  // position. These are visual mounts only, never part of the race model.
  const cowl = spec?.series;
  const high = cowl === "puff" || cowl === "steam", raised = cowl === "rally";
  const wheelAt = new T.Vector3(0, high ? 1.185 : raised ? 1.135 : 1.055, driver.userData.kartDog ? .36 : .4);
  if (asset.nativeDriver) {
    wheelAt.z = high || raised ? .47 : .52;
    wheelAt.y = high ? 1.28 : raised ? 1.225 : 1.11;
  } else {
    if (high) wheelAt.z = .345;
    driver.position.y += wheelAt.y - (driver.userData.kartDog ? 1.03 : .975);
    driver.position.z += wheelAt.z - (driver.userData.kartDog ? .36 : .4);
  }
  const detail = number === 1 && !compatibility;
  const wheel = steeringWheel(body, wheelAt, accent, detail);
  const hip = asset.nativeDriver ? wheelAt.y - .255 : wheelAt.y - (driver.userData.kartDog ? .54 : .56);
  bucketSeat(body,hip,asset.nativeDriver ? wheelAt.z - .775 : -.23,accent,detail,!!asset.nativeDriver);
  if (asset.nativeDriver) {
    racingHelmet(driver, kind, accent, {mat,box,ball,cyl,staticBatch,detail});
    // The bundled kart leaves the driver nested in a 2.05× group. Other
    // bodies mount the same driver directly. Offset both in body units.
    const seat = new T.Group();
    seat.position.set(0,wheelAt.y-.94,wheelAt.z-.8);
    body.add(seat);
    driver.position.y += seat.position.y / driver.parent.scale.y;
    driver.position.z += seat.position.z / driver.parent.scale.z;
    driver.scale.multiplyScalar(.864);
    limbs = fitLimbs(seat, accent, { accent, detail, scale: .9, shoulder: [.325, .956, .128], legs: false });
    boots = [-1, 1].map(side => {
      seatedLeg(seat, 0x414d5e, .147, new T.Vector3(side*.22,.771,.105),
        new T.Vector3(side*.27,.787,.355), new T.Vector3(side*.27,.631,.545), accent);
      return drivingBoot(seat, side, [side*.27,.57,.61], accent, 1, detail);
    });
  }
  if (driver.userData.kartDog) {
    const u = driver.userData, fur = u.body.material;
    rallyGoggles(u.head, .795, .42, accent, detail);
    // Keep the original sculpted shoulders tucked into the torso. A
    // continuous sleeve takes over from there, including during the wave.
    limbs = fitLimbs(u.rig, fur, {
      accent, detail, shoulder: [.53,.935,.135], lengths: [.409,.398], radius: .146, legs: false,
    });
    boots = [-1,1].map(side => {
      const hip = new T.Vector3(side*.29, .36, .18), knee = new T.Vector3(side*.31, .4, .53),
        ankle = new T.Vector3(side*.31, .255, .65);
      seatedLeg(u.rig, fur, .148, hip, knee, ankle, accent);
      return drivingBoot(u.rig, side, [side*.31,.162,.69], accent, .96, detail);
    });
  }
  if (driver.userData.limbs) {
    if (kind === "bunny" || kind === "bear") rallyGoggles(driver.userData.head, 0.59, 0.29, accent, detail);
    limbs = fitLimbs(driver, driver.userData.limbs.color, { accent, detail });
    boots = limbs.boots;
  }

  // Antenna pennant in the driver's colour and a race-number plate, so each
  // kart reads as its driver's at a glance (the five Kenney karts are shared
  // between the eight racers).
  const antenna = new T.Group();
  antenna.position.set(...(premium?.antenna || [-0.62, 1.05, -1.0]));
  if (asset.nativeDriver) {
    // The pilots' helmets are wider than a bare head: stand the mast beside
    // the shell, never through it.
    body.updateWorldMatrix(true, true);
    const shell = new T.Box3().setFromObject(asset.nativeDriver), centre = shell.getCenter(new T.Vector3()), radius = (shell.max.x - shell.min.x) / 2 * .93;
    body.worldToLocal(centre);
    const dz = antenna.position.z - centre.z, clear = radius + .07;
    if (Math.abs(dz) < clear) {
      const out = Math.sqrt(clear * clear - dz * dz), side = Math.sign(antenna.position.x) || -1;
      if (Math.abs(antenna.position.x - centre.x) < out) antenna.position.x = centre.x + side * out;
    }
  }
  body.add(antenna);
  cyl(antenna, 0x4a4f55, [0, 0.62, 0], [0.024, 1.25, 0.024]);
  ball(antenna, accent, [0, 1.27, 0], [0.065, 0.065, 0.065]);
  const flag = new T.Mesh(pennantGeo, new T.MeshStandardMaterial({ color: accent, roughness: 0.55, side: T.DoubleSide }));
  flag.position.y = 1.2;
  flag.castShadow = true;
  antenna.add(flag);
  const plate = new T.Mesh(
    new T.PlaneGeometry(0.46, 0.28),
    new T.MeshBasicMaterial({ map: label(String(number), { bg: "#fffaf0", fg: "#234037", w: 256, h: 156 }) }),
  );
  plate.position.set(...(premium?.plate || [0,.47,1.861]));
  body.add(plate);
  const exhaust = exhaustSpec.map((e) => {
    const f = exhaustFlame(e.parent || body, number === 1 && !compatibility);
    f.nozzle.position.copy(e.tip);
    f.nozzle.quaternion.setFromUnitVectors(yAxis, e.dir);
    f.size = e.size;
    if (f.particles) {
      f.vortex=jetVortices();
      f.nozzle.add(f.vortex);
      f.iris=exhaustIris(bodyId,spec?.edition);
      f.iris.quaternion.copy(f.nozzle.quaternion);
      f.iris.position.copy(e.tip);
      f.iris.scale.setScalar(f.size);
      (e.parent || body).add(f.iris);
      f.origin=e.tip.clone();
      f.axis=e.dir.clone();
    }
    return f;
  });
  // Neon parts that flare up during a boost.
  const glow = [...(premium?.glow || []), ...extraGlow].map((m) => ({ m, colour: m.color.clone(), opacity: m.opacity }));
  // Sample the mounts while the kart is still at its local origin.
  fitAxles(asset.wheels);
  const shadow = kartContact(asset.wheels, exhaust);
  g.add(shadow);
  const shield = new T.Mesh(
    new T.SphereGeometry(1, 24, 16),
    new T.MeshStandardMaterial({
      color: 0x7fe8ff,
      transparent: true,
      opacity: 0.22,
      roughness: 0.15,
      metalness: 0.2,
      depthWrite: false,
    }),
  );
  shield.position.y = 1.12;
  shield.scale.set(1.44, 1.48, 1.68);
  shield.visible = false;
  g.add(shield);
  const protection = new T.Group();
  for (const y of [0.65, 1.3]) {
    const ring = new T.Mesh(
      new T.TorusGeometry(1.35, 0.035, 6, 40),
      new T.MeshBasicMaterial({ color: 0x7fe8ff }),
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = y;
    protection.add(ring);
  }
  g.add(protection);
  protection.visible = false;
  // Dizzy stars circling the driver's head after a hit.
  const dizzy = new T.Group();
  dizzy.position.y = driver.userData.kartDog ? 2.45 : 2.3;
  for (let i = 0; i < 3; i++) {
    const st = starMesh();
    st.scale.setScalar(0.42);
    st.position.set(Math.cos((i * Math.PI * 2) / 3) * 0.55, 0, Math.sin((i * Math.PI * 2) / 3) * 0.55);
    dizzy.add(st);
  }
  dizzy.visible = false;
  g.add(dizzy);
  // 必杀无敌 aura (not drawn by the compatibility renderer).
  const aura = compatibility ? null : makeAura();
  if (aura) g.add(aura);
  // Face rigs: the dogs' sculpted faces get catchlights, an open mouth and
  // brows that move; the bunny and bear have theirs from expressions().
  if (driver.userData.kartDog) {
    const u = driver.userData,
      y = -0.33;
    u.face2 = faceRig({
      eyes: u.eyes,
      happy: u.happyEyes.map(pivotize),
      hurt: u.hurtEyes.map(pivotize),
      brows: u.eyebrows.map(pivotize),
      mouth: openMouth(u.head, [0, y, faceDepth(0, y) + 0.006]),
      blush: u.blush,
      tongue: u.tongue,
    });
  }
  const marker = new T.Mesh(new T.ConeGeometry(0.19, 0.38, 4), new T.MeshBasicMaterial({ color: 0x7df5ff }));
  marker.rotation.z = Math.PI;
  marker.position.y = 3.05;
  marker.visible = false;
  g.add(marker);
  // The source face uses 40×28 spheres even at the ends of its smile.
  // Preserve the sculpt and all expressions. Tiny rounded parts need a
  // fraction of those vertices, including in the player's close-up.
  g.traverse(o => {
    const a = o.geometry?.parameters;
    if (!o.isMesh || o.isSkinnedMesh || o.geometry.type !== "SphereGeometry" ||
        a.radius !== 1 || a.thetaLength !== Math.PI || a.phiLength !== 2*Math.PI) return;
    const size = Math.max(o.scale.x, o.scale.y, o.scale.z);
    if (a.widthSegments > 12 && (!detail || size <= .06)) o.geometry = scenerySphere;
    else if (a.widthSegments > 18 && size <= .19) o.geometry = faceSphere;
    // The same head, ears and body for the bunny and the bear, with an
    // outline that stays round in a close-up.
    else if (detail && size >= .2 && (kind === "bunny" || kind === "bear") && o.material.userData.plush) o.geometry = fineSphere;
  });
  // Small parts (eyes, noses, rivets...) do not need to cast shadows; the
  // shadow pass is a second draw call per caster.
  g.updateMatrixWorld(true);
  const ws = new T.Vector3();
  g.traverse((o) => {
    if (!o.isMesh || !o.castShadow) return;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    o.getWorldScale(ws);
    if (o.geometry.boundingSphere.radius * Math.max(ws.x, ws.y, ws.z) < (number===1?.14:.32)) o.castShadow = false;
  });
  if (rig) poseRig(rig, 0);
  g.userData = {
    body,
    driver,
    shadow,
    wheels: asset.wheels,
    nativeDriver: !!asset.nativeDriver,
    exhaust,
    palette: exhaustColours(bodyId),
    wheel,
    limbs,
    boots,
    shield,
    protection,
    marker,
    dizzy,
    flag,
    kind,
    bodyId: premium ? bodyId : "classic",
    glow,
    rig,
    aura,
    emoteY: driver.userData.kartDog ? 2.75 : 2.6,
    // Smoothed visual pose (heading slip, drift yaw, lean, pitch, nitro).
    vis: {
      slip: 0,
      drift: 0,
      roll: 0,
      pitch: 0,
      wheel: 0,
      headTurn: 0,
      speed: 0,
      accel: 0,
      nitro: 0,
      kick: 0,
      jetAge: 1,
      active: false,
      kind: "item",
      hop: 0, // drift-start hop, 1 -> 0
      wasDrifting: false,
      mood: "", // timed mood set from the game (overtake, landed a hit)
      moodTime: 0,
      look: 0, // head turn toward a rival alongside
      cheer: 0,
      morph: 0, // boost transformation (变形), 0 folded .. 1 deployed (springy)
      morphV: 0,
      guard: 0, // 必杀无敌 aura strength
    },
    fade: 1,
  };
  return g;
}

// Resolve the silhouette with the same MSAA samples as the track. This
// keeps depth testing and avoids blending the inside of the kart through
// the bodywork. Share one stable coverage mask between all its materials.
// On hardware with no multisampling each pixel is a single sample.
const kartSamples = { value: 1 };
export function setKartSamples(n) {
  kartSamples.value = Math.max(1, n || 1);
}
function coveragePatch(shader) {
  shader.uniforms.pawSamples = kartSamples;
  shader.fragmentShader = shader.fragmentShader.replace(
    "void main() {",
    `uniform float pawSamples;
void main() {
  float pawAlpha = 1.0;
  if (opacity < .999) {
    float jitter = fract(52.982 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
    float samples = smoothstep(.07, .96, opacity) * pawSamples;
    pawAlpha = floor(samples + jitter) / pawSamples;
    if (pawAlpha <= 0.0) discard;
  }`,
  ).replace("#include <opaque_fragment>", "#include <opaque_fragment>\ngl_FragColor.a = pawAlpha;");
}
export function setKartFade(g, a) {
  const d = g.userData;
  if (!d.fadeMaterials) {
    d.fadeMaterials = [];
    const seen = new Map();
    g.traverse((o) => {
      if (!o.isMesh || o.material.blending === T.AdditiveBlending || o.material.transparent) return;
      if (!seen.has(o.material)) {
        const m = o.material.clone();
        m.alphaToCoverage = true;
        const pile = o.material.userData.plush;
        m.onBeforeCompile = pile ? shader => { plushPatch(shader); coveragePatch(shader); } : coveragePatch;
        m.customProgramCacheKey = () => pile ? "paw-plush-coverage" : "paw-coverage";
        seen.set(o.material, m);
        d.fadeMaterials.push(m);
      }
      o.material = seen.get(o.material);
    });
    for (const gl of d.glow || []) gl.m = seen.get(gl.m) || gl.m;
  }
  if (d.fade === a || (a > 0 && a < 1 && Math.abs(d.fade - a) < .004)) return;
  d.fade = a;
  for (const m of d.fadeMaterials) m.opacity = a;
}

const ease = (current, target, rate, dt) => current + (target - current) * (1 - Math.exp(-dt * rate));
const tmpLocal = new T.Vector3(), tmpM = new T.Matrix4();

// A short-lived mood from a game event: "happy" after an overtake or a hit
// landed (the dogs also glance back), for `seconds`.
// Garage: show the transformation now, for `seconds`.
export function previewTransform(g, seconds = 2.5) {
  const v = g.userData.vis;
  v.preview = v.previewSpan = seconds;
  v.idleTime = 0;
}
export function kartMood(g, mood, seconds = 0.9) {
  const v = g.userData.vis;
  v.mood = mood;
  v.moodTime = seconds;
  v.faceMood = null; // re-apply the face next frame
}
const STOP_RED = new T.Color(0xff4d3a);
export function animateKart(g, t, r, dt = 1 / 60, showcase = false, ctx = {}) {
  const d = g.userData,
    driver = d.driver,
    v = d.vis;
  const speed = r?.speed || 0,
    steer = r?.steer || 0,
    curve = ctx.curve || 0,
    drifting = !!r?.drifting && speed > 10;
  // --- Body pose --------------------------------------------------------
  // Slip: the nose follows the actual direction of travel (lane velocity),
  // so steering visibly turns the kart instead of sliding it sideways.
  // The nose also turns in with the wheel at once (v2.7), before the kart
  // has started to move across: a touch on the screen shows immediately.
  const slipTarget = showcase ? 0 : Math.atan2(r?.lateral || 0, Math.max(8, speed)) * 0.9 + (drifting ? 0 : steer * 0.075 * Math.min(1, speed / 10));
  v.slip = ease(v.slip, slipTarget, 12, dt);
  // Drift: KartRider-style angle into the corner, modulated by steering.
  const driftTarget = drifting ? (r.driftDirection || Math.sign(steer) || 1) * (0.42 + steer * (r.driftDirection || 1) * 0.12) : 0;
  v.drift = ease(v.drift, driftTarget, drifting ? 7 : 5, dt);
  // Drift hop: a little jump as a drift starts, as in Mario Kart.
  if (drifting && !v.wasDrifting && !showcase) v.hop = 1;
  v.wasDrifting = drifting;
  v.hop = Math.max(0, v.hop - dt * 4);
  const hop = v.hop > 0 ? Math.sin((1 - v.hop) * Math.PI) * 0.3 : 0;
  // Mood drives the faces: dizzy after a hit, cheering past the line, happy
  // while boosting or after an overtake / a hit landed, focused deep in a
  // drift. Timed moods come from kartMood().
  v.moodTime = Math.max(0, v.moodTime - dt);
  // In the garage the kart shows off its transformation every few seconds
  // (and at once when it is picked, see previewTransform).
  v.preview = Math.max(0, (v.preview || 0) - dt);
  if (showcase) v.idleTime = v.preview > 0 ? 0 : ((v.idleTime || 0)+dt)%9;
  const deliberate = showcase && v.preview > 0;
  const showMorph = deliberate ? v.previewSpan-v.preview >= (ctx.reduced ? 0 : .34) :
    showcase && !ctx.reduced && v.idleTime > 6.15;
  // (In the garage the transformed kart lights its jets too.)
  const braking = !showcase && r?.braking && !r.flight && !(r.rescue > 0) && r.finish == null;
  const active = showcase ? showMorph : (r?.boost > 0 || r?.star > 0) && !(r?.rescue > 0);
  if (active && (!v.active || (r?.boostCount ?? 0) !== v.boostCount)) {
    v.jetAge = 0;
    v.kick = ctx.reduced ? 0 : 1; // ignition pop, also for a new boost on top of one
    v.kind = !r ? "nitro" : r.star > 0 ? "star" : r.boostKind || "item";
    v.big = /start|nitro|drift3|rocket|item/.test(v.kind) ? 1 : 0.4;
  }
  v.jetAge += dt;
  v.boostCount = r?.boostCount ?? 0;
  if (active && r) v.kind = r.star > 0 ? "star" : r.boostKind || v.kind;
  v.active = active;
  // Braking cuts thrust while the boost clock and open wing continue.
  // Keep active latched so releasing the pedal cannot reignite the jet.
  v.nitro = ease(v.nitro, active && !braking ? (r ? 1 : 0.7) : 0, braking ? 30 : active ? 18 : 8, dt);
  v.kick = braking ? 0 : Math.max(0, v.kick - dt * 3.9);
  const pulse = ctx.reduced ? 0 : Math.sin((1-v.kick)*Math.PI)**2;
  const mood = showcase
    ? showMorph
      ? "excited"
      : t % 13 > 10.8
        ? "happy"
        : ""
    : r?.stun > 0
      ? "hurt"
      : r && r.finish !== null && r.finish !== undefined
        ? "cheer"
        : v.moodTime > 0
          ? v.mood
          : r?.guard > 0 || r?.rocket > 0 || r?.star > 0
            ? "excited"
            : v.active && v.kick > 0.2
              ? "happy"
              : drifting && (r?.drift ?? 0) >= 1.25
                ? "focus"
                : "";
  v.cheer = ease(v.cheer, mood === "cheer" ? 1 : 0, 3, dt);
  v.look = ease(v.look, ctx.look || 0, 4, dt);
  // Lean into turns (driver weight) and squat/lift with acceleration.
  const accel = dt > 0 ? (speed - v.speed) / dt : 0;
  v.speed = speed;
  v.accel = ease(v.accel, clampN(accel, -40, 40), 6, dt);
  const lateralG = curve * speed * speed;
  v.roll = ease(v.roll, clampN(-steer * 0.045 - lateralG * 0.0016 - v.drift * 0.08, -0.14, 0.14), 8, dt);
  v.pitch = ease(v.pitch, clampN(-v.accel * 0.0035, -0.07, 0.07), 7, dt);
  const bump = r?.bump > 0 ? r.bump : 0,
    wobble = bump > 0 ? Math.sin((0.35 - bump) * 38) * bump * 0.5 : 0;
  const flight = r?.flight;
  const settle = r?.touchdown ? Math.sin((1 - r.touchdown / .27) * Math.PI * 2) * r.touchdown * .4 : 0;
  const airPitch = flight ? (flight.elapsed / SPRING.travel - .5) * .52 * Math.min(1, r.lift * 2.8) : 0;
  d.body.position.y =
    -settle + Math.sin(t * (showcase ? 2 : 14)) * (showcase ? 0.025 : 0.015) * Math.min(1, 0.2 + speed / 25) +
    Math.abs(wobble) * 0.15 +
    hop +
    Math.abs(Math.sin(t * 6)) * 0.14 * v.cheer;
  d.body.position.x = wobble * (r?.bumpSide || 0) * 0.35;
  d.body.rotation.set(
    v.pitch + airPitch + settle * .48 - pulse * (.026+.047*(v.big||0)) - hop*.15,
    -v.slip - v.drift + (r?.stun > 0 ? (1 - r.stun / 1.1) * Math.PI * 4 : 0),
    v.roll + wobble * (r?.bumpSide || 0) * 0.5,
    "YXZ",
  );
  // --- Boost transformation (变形) -----------------------------------------
  // A spring drives the transform amount: a quick unfold with a little
  // overshoot (the parts "clack" into place), a softer fold back. Specials,
  // stars, rockets and the bear's ram transform the kart too.
  const transformed = showcase
    ? showMorph
    : (r?.boost > 0 || r?.star > 0 || r?.rocket > 0 || r?.guard > 0 || r?.charge > 0) && !(r?.rescue > 0);
  for (let left = Math.min(dt, 0.1); left > 1e-6; left -= 1 / 120) {
    const h = Math.min(left, 1 / 120) * (showcase ? .57 : 1),
      stiff = transformed ? 129 : 99,
      damp = transformed ? 17 : 18;
    v.morphV += ((transformed ? 1 : 0) - v.morph) * stiff * h - v.morphV * damp * h;
    v.morph = Math.max(-0.05, v.morph + v.morphV * h);
  }
  const m = Math.max(0, v.morph),
    m1 = Math.min(1.1, m);
  if (d.rig) {
    poseRig(d.rig, m);
    for (const sp of d.rig.spin) sp.obj.rotation[sp.axis] += (sp.idle + (sp.boost - sp.idle) * m1) * dt;
    if (d.rig.tilt) for (const w of d.wheels) if (w.tilt) w.tilt.rotation.z = -(w.side || 1) * d.rig.tilt * m1;
    d.body.position.y += d.rig.lift * m1;
  }
  // Weight transfers through the suspension. Driver, wheels and chassis
  // keep their original proportions throughout the transformation.
  d.body.position.y -= pulse*.018;
  // --- Steering wheel and wheels ----------------------------------------
  const wheelTarget = showcase ? Math.sin(t * 0.9) * 0.18 : -(steer * 0.85) + (drifting ? v.drift * 0.6 : 0);
  v.wheel = ease(v.wheel, wheelTarget, 14, dt);
  d.wheel.spin.rotation.z = v.wheel;
  v.headTurn = ease(v.headTurn, steer * .18, 9, dt);
  // A brake pulse lasts long enough to see at 30 Hz. Impacts and the
  // natural end of a boost leave the lamps alone. Each kart has its own.
  v.brake = braking ? 1 : Math.max(0, (v.brake || 0) - 9 * dt);
  // Show the held pedal even after the kart comes to rest.
  if (d.boots.length === 2) {
    d.boots[0].rotation.x = .16 * v.brake;
    d.boots[1].rotation.x = (1 - v.brake) * (.14 * clampN(v.accel / 20, 0, 1) + .04 * v.nitro);
  }
  const hover = d.rig?.tilt ? smooth01(.04, .6, m1) : 0;
  const airborne = r?.flight || r?.jump > 0 || r?.rescue > 0 || r?.lift > .06;
  rollAxles(d.body, d.wheels, speed, dt, curve, drifting ? v.drift*.55 : -steer*.32,
    airborne ? 1 : hover, hop + (showcase ? 0 : -.035));
  // --- Driver -------------------------------------------------------------
  if (!d.nativeDriver) {
    driver.rotation.z = -steer * 0.06 - v.drift * 0.05 + wobble * (r?.bumpSide || 0) * 0.25;
    driver.rotation.x = -0.1 * pulse * (v.big || 0.4); // pushed back into the seat
  } else {
    driver.rotation.y = showcase ? Math.sin(t*.74)*.073 : -v.headTurn*.48+v.look*.16;
    driver.rotation.z = -steer*.046 - v.drift*.035 + wobble*.18*(r?.bumpSide || 0);
    driver.rotation.x = -.063*pulse + .027*v.nitro;
  }
  if (driver.userData.kartDog) {
    const u = driver.userData;
    // A pixel-based threshold handles replays, portrait and landscape.
    // Leave hysteresis so camera lag cannot swap meshes on every frame.
    if (u.roadHead !== u.closeHead) {
      const pixels = showcase || !ctx.focal ? Infinity :
        1.28 * ctx.focal * g.scale.x / Math.max(.1, g.position.distanceTo(ctx.camera.position));
      u.headMesh.geometry = pixels < (u.headMesh.geometry === u.roadHead ? 131 : 112) ?
        u.roadHead : u.closeHead;
    }
    // Faces: the dogs' own rig (^ ^ happy eyes and blush, x x when hurt,
    // raised brows for focus). A timed happy mood also makes them glance
    // back over the shoulder, as Mario Kart drivers do after a pass.
    if (mood !== v.faceMood) {
      v.faceMood = mood;
      const timed = v.moodTime > 0 && mood === v.mood;
      reactDog(
        driver,
        mood === "hurt" ? "hurt" : mood === "happy" || mood === "cheer" || mood === "excited" ? "happy" : mood === "focus" ? "surprise" : "normal",
        timed ? v.moodTime : 99,
      );
    }
    u.head.rotation.x -= u.nod || 0;
    u.head.rotation.z -= u.balance || 0;
    animateDog(driver, t, mood === "cheer" ? "cheer" : "idle", { dt, turn: steer });
    u.legs.forEach((a) => (a.rotation.x = -1.25)); // seated: thighs forward
    // Apply the glance and the turn together, after the idle animation.
    u.head.rotation.y = showcase ? Math.sin(t * 0.8) * 0.13 : -v.headTurn + v.look * 0.45;
    // Keep the horizon steadier than the chassis. Remove last frame's
    // offset before the dog's own idle pose is integrated (see above).
    v.nod = ease(v.nod || 0, ctx.reduced || showcase ? 0 :
      clampN(-v.accel*.002 - .36*airPitch + .76*settle, -.11, .11), 10, dt);
    v.balance = ease(v.balance || 0, ctx.reduced || showcase ? 0 :
      clampN(-v.roll*.48 - .065*v.drift, -.085, .085), 9, dt);
    u.head.rotation.x += v.nod;
    u.head.rotation.z += v.balance;
    u.nod = v.nod;
    u.balance = v.balance;
    // Ears stream back with speed and flap in the boost wind.
    u.ears.forEach((e, i) => {
      e.rotation.x = Math.sin(t * (7 + speed * 0.25) + i) * (0.06 + v.nitro * 0.1) + speed * 0.002 - v.nitro * 0.12;
    });
    if (u.face2) faceNear(g, u.face2, ctx, showcase) && updateFace(u.face2, mood, clampN(-(steer * 0.8 + v.look), -1, 1), dt, t);
    u.tail.rotation.z = Math.sin(t * 10) * 0.5;
    u.arms.forEach((a, i) => {
      a.position.set(i ? .34 : -.34, .935, .105);
      a.scale.set(.57,.68,.68);
      a.rotation.set(-.38,0,0);
    });
  } else if (!d.nativeDriver) {
    const u = driver.userData;
    u.head.rotation.z = Math.sin(t * 2) * 0.035;
    u.head.rotation.y = showcase ? Math.sin(t * 0.75) * 0.12 : v.headTurn + (u.face ? v.look * 0.45 : 0);
    if (u.face) faceNear(g, u.face, ctx, showcase) && updateFace(u.face, mood, clampN(-(steer * 0.8 + v.look), -1, 1), dt, t);
    else
      u.eyes.forEach(
        (e) => (e.scale.y = (t % 4.6 > 4.43 ? 0.1 : 1) * (g.userData.kind === "mario" ? 0.06 : g.userData.kind === "dora" ? 0.08 : 0.0702)),
      );
    // Long ears stream back with speed and flap in the boost wind.
    u.ears.forEach((e, i) => {
      e.rotation.z = Math.sin(t * 3 + i) * 0.06;
      e.rotation.x = -Math.min(0.5, speed * 0.009) - v.nitro * 0.14 + Math.sin(t * (6 + speed * 0.3) + i * 1.7) * (0.03 + v.nitro * 0.07);
    });
    // A gasp of joy (head back) when a boost fires.
    u.head.rotation.x = -0.18 * pulse * (v.big || 0.4);
  }
  if (d.limbs) poseArms(d, t, v.cheer);
  // --- Nitro ---------------------------------------------------------------
  const cfg = NITRO[v.kind] || NITRO.item,
    nitro = v.kind === "nitro",
    full = nitro || v.kind === "rocket" || v.kind === "item" || v.kind === "start",
    on = v.nitro > 0.02,
    fade = d.fade ?? 1;
  // The showroom already has a separate turntable mask. In a race the
  // footprint follows the slip angle, while its plane stays on the road.
  d.shadow.visible = !showcase || compatibility;
  d.shadow.rotation.y = d.body.rotation.y;
  const onDeck = 1 / (1 + 1.9 * hop + hover * .52);
  d.shadow.material.userData.contact.weight.value = onDeck;
  const contact = d.shadow.material.userData.contact;
  contact.power.value = on && !braking && !ctx.reduced && !showcase
    ? v.nitro * (nitro ? 1.16 : full ? .77 : .45) * (1 + pulse * .18) : 0;
  contact.tint.value.setHex(nitro ? d.palette[0] : cfg.outer);
  if (on && ctx.camera) d.body.updateMatrixWorld();
  d.exhaust.forEach((f, i) => {
    if (f.iris) {
      // First unlock the wing and pod, then let the variable throat open.
      const travel = Math.min(1,Math.max(0,(m-.23)/.73));
      const open = travel*travel*(3-2*travel)*(nitro?1:full?.72:.45);
      f.iris.morphTargetInfluences[0]=open;
      f.nozzle.position.copy(f.origin).addScaledVector(f.axis,(.055+.145*open)*f.size);
    }
    if (f.vortex) f.vortex.visible = on && nitro && !ctx.reduced && !ctx.low;
    f.nozzle.visible = on;
    if (!on) return;
    const time = ctx.reduced ? 0 : t + .23*i,
      flicker = ctx.reduced ? 1 : 1 + Math.sin(time*26)*.025 + Math.sin(time*17)*.021,
      pop = 1+pulse*.21,
      size = f.size || 1, detailed = !!f.particles,
      drive = showcase ? .64 : .8 + Math.min(1,speed/45)*.30,
      len = cfg.len * v.nitro * drive * (detailed && nitro ? 1.17 : .78) * flicker * pop * Math.min(1.25,size),
      width = (detailed && full ? .52 : .36) * (.56+.44*v.nitro) * (1+(pop-1)*.52) * size,
      strength = Math.min(1, v.nitro*1.5)*fade;
    // The jet and its sparks follow the sliding, tilting nozzle itself.
    if (ctx.camera) {
      tmpLocal.copy(ctx.camera.position);
      f.nozzle.worldToLocal(tmpLocal);
      f.turn.rotation.y = Math.atan2(tmpLocal.x,tmpLocal.z);
    }
    const outerColour = f.glow.material.color;
    if (v.kind === "star" && !ctx.reduced) outerColour.setHSL((t*.9+i*.12)%1,1,.55);
    else outerColour.setHex(nitro ? d.palette[0] : cfg.outer);
    if (detailed) {
      const u = f.outer.material.uniforms;
      u.time.value = time;
      u.intensity.value = strength;
      u.primary.value.copy(outerColour);
      u.edge.value.setHex(nitro ? d.palette[1] : cfg.outer);
      if (f.vortex.visible) {
        const spread=width*(.76+.24*v.nitro);
        f.vortex.scale.set(spread,len,spread);
        f.vortex.rotation.y=time*9.7+.36*i;
        f.vortex.material.color.copy(u.primary.value).lerp(WHITE,.32);
        f.vortex.material.opacity=.59*strength;
      }
      if (full && !ctx.reduced)
        f.particles.update(time,v.jetAge,width,len,u.primary.value,u.edge.value,strength,ctx.low);
      else f.particles.mesh.visible = false;
    } else {
      f.outer.material.color.copy(outerColour);
      f.outer.material.opacity = .85*strength;
    }
    f.inner.material.color.setHex(cfg.core);
    f.core.material.color.setHex(cfg.core);
    f.outer.scale.set(compatibility ? width*1.26 : width,len,1);
    f.inner.scale.set(width*.5,len*.62,1);
    f.core.scale.set(.086*size,len*.33,.086*size);
    f.glow.scale.setScalar((.51+.35*v.nitro)*pop*size);
    f.inner.material.opacity = strength;
    f.core.material.opacity = .56*strength;
    f.glow.material.opacity = .31*strength;
    f.inner.visible = !detailed;
    f.core.visible = f.glow.visible = !compatibility;
  });
  // Neon trims and underglow flare up with the boost.
  if (d.glow?.length) {
    const flare = Math.min(1, v.nitro) * (1 + (v.kick > 0 ? v.kick * 0.6 : 0));
    for (const gl of d.glow) {
      if (gl.m.userData.stopLens) gl.m.color.copy(gl.colour).lerp(STOP_RED, v.brake);
      else if (gl.m.transparent) gl.m.opacity = fade * Math.min(0.95, gl.opacity * (1 + 0.5 * flare));
      else gl.m.color.copy(gl.colour).lerp(WHITE, 0.096 * Math.min(1, flare));
    }
  }
  // --- Status effects --------------------------------------------------------
  // Reserve two rings for active powers. A single low mint band
  // signals post-hit protection without blinking a whole kart out.
  const ram = r?.charge > 0, powered = r?.shield > 0 || r?.star > 0 || ram;
  const recovering = !powered && r?.invincible > 0 && r.stun <= 0 &&
    r.rescue <= 0 && r.guard <= 0 && r.rocket <= 0 && r.finish === null;
  d.protection.visible = powered || recovering;
  if (d.protection.visible) {
    const tint = recovering ? 0xa5e5c9 : r.star > 0 ? 0xffda5d : ram ? 0xff4a3a : 0x7fe8ff;
    d.protection.rotation.y = recovering ? 0 : t * (ram ? 4 : 1);
    d.protection.scale.set(1, recovering ? .55 : 1, recovering ? 1.12 : 1);
    d.protection.children[1].visible = !recovering;
    d.protection.children.forEach(m => m.material.color.set(tint));
  }
  // Bunny's hop: a barrel roll in the air.
  if (r?.jump > 0) d.body.rotation.z += Math.PI * 2 * Math.min(1, (1 - r.jump / 1.6) * 1.25);
  // Pennant flutter, faster with speed.
  d.flag.rotation.y = Math.sin(t * (6 + speed * 0.3)) * (0.1 + Math.min(0.35, speed * 0.008));
  d.flag.rotation.x = Math.sin(t * 4.3) * 0.05 - Math.min(0.25, speed * 0.005);
  d.dizzy.visible = !showcase && mood === "hurt";
  if (d.dizzy.visible) {
    d.dizzy.rotation.y = t * 5;
    d.dizzy.children.forEach((st, i) => {
      st.position.y = Math.sin(t * 7 + i * 2.1) * 0.08;
      st.rotation.y = -t * 5;
    });
  }
  d.marker.visible = !!ctx.identify && !showcase && r?.id === 0;
  d.marker.position.y = 3.05 + Math.sin(t * 3) * 0.06;
  d.shield.visible = r?.shield > 0 || r?.star > 0;
  d.shield.material.opacity = .22 * fade;
  d.shield.material.color.set(r?.star > 0 ? 0xffda5d : r?.shieldHits > 1 ? 0xff9fd6 : 0x7fe8ff);
  // Milo's double bubble is bigger and gently pulses.
  d.shield.scale.set(1.44, 1.48, 1.68).multiplyScalar(r?.shieldHits > 1 ? 1.18 + Math.sin(t * 5) * 0.03 : 1);
  // The last half second of the golden aura winds down smoothly.
  // A steady cue in reduced motion leaves the clock to the HUD.
  if (d.aura) {
    const guarded = r?.guard > 0;
    v.guard = ease(v.guard, guarded ? 1 : 0, guarded ? 12 : 6, dt);
    d.aura.visible = v.guard > 0.01 && !showcase;
    if (d.aura.visible) {
      const a = d.aura.userData,
        ending = guarded ? .42 + .58 * Math.min(1, r.guard / .55) : .42,
        o = v.guard * ending * (d.fade ?? 1);
      a.shell.material.uniforms.opacity.value = 0.85 * o;
      a.shell.material.uniforms.time.value = ctx.reduced ? 0 : t;
      a.rings[0].rotation.y = ctx.reduced ? 0 : t * 2.6;
      a.rings[1].rotation.y = ctx.reduced ? 0 : -t * 2.0;
      a.ringMat.opacity = 0.8 * o;
      d.aura.scale.setScalar(ctx.reduced ? 1 : 1 + (1 - v.guard) * .21 + Math.sin(t * 8) * .012);
    }
  }
  d.emoteY ??= 2.6;
  animateEmote(d, dt, t);
  // Lightning shrink and regrow animate instead of popping between sizes.
  v.scale = ease(v.scale ?? 1, r?.small > 0 ? 0.7 : 1, 9, dt);
  g.scale.setScalar(v.scale);
}
const clampN = (n, a, b) => Math.max(a, Math.min(b, n));
function ribbon(track, offset, width, color, y = 0.04, light = null) {
  const pos = [], uv = [], idx = [], shades = light ? [] : null,
    n = 1200, cols = light && !compatibility ? 3 : 2;
  for (let i = 0; i <= n; i++) {
    const d = (i / n) * track.length;
    for (let j=0; j<cols; j++) {
      const u = j / (cols - 1);
      const p = track.sample(d, offset + (u-.5) * width).p;
      pos.push(p.x,p.y+y,p.z);
      uv.push(u,d/8);
      if(light) light(d,compatibility ? 0 : 2*u-1,shades);
      if (i < n && j < cols-1) {
        const k = i*cols+j;
        idx.push(k,k+1,k+cols,k+1,k+cols+1,k+cols);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  if(light) geo.setAttribute("color",new T.Float32BufferAttribute(shades,3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new T.Mesh(geo, typeof color === "number" ? mat(color) : color);
  mesh.receiveShadow = true;
  return mesh;
}
function tree(g, theme, rng) {
  if (theme === 6) {
    // Bamboo: a few canes that lean apart, jointed, leafy towards the top.
    for (let i = 0; i < 3; i++) bamboo(g, [(i - 1) * .85, 0, (i % 2 - .5) * 1.2], 6.2 + rng() * 4.2, .21, (i - 1) * .07 + (rng() - .5) * .06, rng);
    return;
  }
  if (theme === 3) {
    // Snowy pine: hanging boughs under a coat that follows them down.
    const green = [0x2c6d55, 0x367c5f, 0x275c4c][Math.floor(rng() * 3)], h = 6.1 + rng() * 1.5, r = 2.35 + rng() * .5, turn = rng() * 6, k = Math.floor(rng() * 2);
    cyl(g, 0x6e5038, [0, 0.7, 0], [0.32, 1.9, 0.32]);
    shape(g, fir(k), green, [0, .85, 0], [r, h, r], turn);
    shape(g, fir(k), 0xf7fbff, [0, 1.2, 0], [r * .8, h * .985, r * .8], turn + .17);
    return;
  }
  if (theme === 4) {
    if (rng() < 0.62) {
      // Saguaro cactus with two arms.
      const green = [0x5f9a4c, 0x6aa257, 0x548c45][Math.floor(rng() * 3)],
        h = 4.2 + rng() * 2;
      cyl(g, green, [0, h / 2, 0], [0.42, h, 0.42]);
      ball(g, green, [0, h, 0], [0.42, 0.42, 0.42]);
      for (const s of [-1, 1]) {
        const y = h * (0.35 + rng() * 0.25),
          up = 1.2 + rng() * 1.2;
        cyl(g, green, [s * 0.7, y, 0], [0.26, 1.1, 0.26]).rotation.z = Math.PI / 2;
        cyl(g, green, [s * 1.2, y + up / 2, 0], [0.26, up, 0.26]);
        ball(g, green, [s * 1.2, y + up, 0], [0.26, 0.26, 0.26]);
      }
      if (rng() < 0.4) ball(g, 0xff7aa6, [0, h + 0.4, 0], [0.22, 0.16, 0.22]);
    } else {
      // Dry shrub on a sandy rock.
      ball(g, 0xc99a63, [0, 0.4, 0], [1.4, 0.7, 1.2]);
      ball(g, [0x9aa35a, 0xa8a05c][Math.floor(rng() * 2)], [0.2, 1.1, 0], [1.2, 0.9, 1.1]);
    }
    return;
  }
  const pick = list => list[Math.floor(rng() * list.length)], k = .8 + rng() * .6, seed = Math.floor(rng() * 3);
  g.rotation.y = rng() * 6.28;
  if (theme === 1) {
    // Cotton candy on a paper stick, or a swirled lollipop.
    const sugar = pick([[0xffa9cf, 0xffc4de], [0xffd98c, 0xffe9b8], [0x9fe3d3, 0xc4f1e4], [0xc7b0f7, 0xddcfff]]);
    if (rng() < .36) {
      cyl(g, 0xfffaf0, [0, 1.9, 0], [.15, 4.6, .15]);
      const disc = lollipop(sugar);
      disc.position.set(0, 4.6 + k * .5, 0); disc.scale.setScalar(1.3 + k * .5); g.add(disc);
      return;
    }
    cyl(g, 0xfff3e2, [0, .9, 0], [.24, 3.6, .24]);
    shape(g, puff(seed), sugar[0], [0, 3.7 + k * .7, 0], [2.35, 2.5 * k, 2.3], seed);
    shape(g, puff(seed + 1), sugar[1], [.9, 5.1 + k * 1.3, .3], [1.5, 1.35, 1.5], 1);
    shape(g, puff(seed + 2), sugar[0], [-1.5, 3.3 + k * .4, -.6], [1.35, 1.2, 1.3], 2);
    return;
  }
  const bark = theme === 7 ? 0x7d4a38 : 0x8d5c3c;
  const leaves = theme === 7 ? pick([0xd8693f, 0xeaa83f, 0xc9503f, 0x8d9a52]) : theme === 2 ? pick([0x7d85b4, 0x626fa6, 0x8b9cc7]) : pick([0x4fae52, 0x6cbb48, 0x3d9f62, 0x83c24c]);
  if (theme === 0 && rng() < .22) {
    // A poplar: one tall flame of leaves.
    cyl(g, bark, [0, .5, 0], [.3, 3.4, .3]);
    shape(g, crown(seed), leaves, [0, 4.9 + k, 0], [1.6, 4.1 + k * .9, 1.6], seed);
    return;
  }
  cyl(g, bark, [0, .63, 0], [.36, 5.2, .36]);
  const lean = rng() - .5;
  for (const side of [-1,1]) cyl(g, bark, [side*.62,2.7,0], [.17,2.4,.17]).rotation.z=-side*.7;
  shape(g, crown(seed), leaves, [lean * .6, 4.35 + k * .7, 0], [2.75, 2.2 + k * .55, 2.7], seed);
  shape(g, clump(seed + 1), leaves, [lean > 0 ? 1.95 : -1.95, 3.35, .5], [1.5, 1.25, 1.45], 1.3);
  if (theme === 0 && rng() < .3) for (let i = 0; i < 7; i++) {
    const a = i * 2.4 + lean, v = -.35 + (i % 4) * .27, r = Math.sqrt(1 - v * v) * .9;
    shape(g, berry, i % 3 ? 0xef4d3c : 0xffb43d, [lean * .6 + Math.cos(a) * 2.75 * r, 4.35 + k * .7 + v * (2 + k * .5), Math.sin(a) * 2.7 * r], [.26, .28, .26]);
  }
}
function bamboo(g, at, height, radius, lean, rng) {
  const stem = new T.Group(), hue = [0x7aa348, 0x5f9447, 0x93ad52][Math.floor(rng() * 3)], fans = height > 11 ? 7 : 4;
  stem.position.set(...at); stem.rotation.z = -lean; g.add(stem);
  shape(stem, cane(), hue, [0, 0, 0], [radius, height, radius]);
  for (let j = 0; j < fans; j++) {
    const a = rng() * 6.28, y = height * (.42 + .56 * j / fans), s = 1.75 + rng() * .8 - .5 * j / fans;
    shape(stem, spray(j), [0x5da64a, 0x86c152, 0x479652][j % 3], [Math.cos(a) * .4, y, Math.sin(a) * .4], [s, s, s], a);
  }
  shape(stem, spray(1), 0x9ccc5a, [0, height, 0], [1.6, 1.9, 1.6], rng() * 6);
}
const berry = new T.OctahedronGeometry(1, 1);
berry.userData.shared = true;
function shape(g, geo, c, p, s, turn = 0) {
  const m = new T.Mesh(geo, typeof c === "number" ? mat(c) : c);
  m.position.set(...p); m.scale.set(...s); m.rotation.y = turn; m.castShadow = true;
  g.add(m);
  return m;
}
// Two spiral ribbons of sugar pressed into one disc.
const swirl = new T.TorusGeometry(1, .17, 5, 16, Math.PI * 1.15);
swirl.userData.shared = true;
function lollipop([dark, light]) {
  const g = new T.Group();
  cyl(g, dark, [0, 0, 0], [1.06, .3, 1.06]).rotation.x = Math.PI / 2;
  for (const face of [-1, 1]) for (let j = 0; j < 4; j++) {
    const r = .96 - j * .235, m = shape(g, swirl, j % 2 ? light : 0xfffdf6, [0, 0, face * .15], [r, r, .55]);
    m.rotation.z = j * 1.9 * face; m.castShadow = false;
  }
  return g;
}
function flower(g, rng, theme = 0) {
  if (theme === 3) {
    // A little drift of snow, sometimes with an ice shard in it.
    ball(g, 0xf7fbff, [0, 0.05, 0], [0.6, 0.28, 0.5]);
    if (rng() < 0.4) cone(g, 0xbfe6ff, [0.15, 0.35, 0], [0.14, 0.7, 0.14]);
    return;
  }
  if (theme === 4) {
    // Pebbles.
    ball(g, [0xc98a5a, 0xb9784a, 0xd9a676][Math.floor(rng() * 3)], [0, 0.08, 0], [0.34, 0.22, 0.3]);
    ball(g, 0xd9a676, [0.42, 0.05, 0.1], [0.2, 0.14, 0.18]);
    return;
  }
  const col = [0xffe3a4, 0xf3c0c0, 0xfff6dc][Math.floor(rng() * 3)];
  for (let j = 0; j < 5; j++)
    ball(g, col, [Math.cos(j * 1.257) * 0.25, 0.12, Math.sin(j * 1.257) * 0.25], [0.2, 0.09, 0.2]);
  ball(g, 0xe9b650, [0, 0.15, 0], [0.14, 0.11, 0.14]);
}
// Fixed tower and balanced rotor each take a single draw. All four canvas
// sails share one hub and their shadow turns with the ribs.
function windmill(g) {
  const wall = new T.Group(), frame = new T.Group();
  const oak=0x9a5642, cloth=0xffefc7, trim=0xf18251, pine=0x376864;
  const tapered = new T.Mesh(new T.CylinderGeometry(1.49,2.06,7.6,20),mat(0xffedc8));
  tapered.position.y=3.8;
  wall.add(tapered);
  cyl(wall,0xc26b45,[0,.64,0],[2.07,1.28,2.07]);
  for (const [y,r,h,color] of [
    [1.31,2.06,.16,cloth],[4.30,1.82,.14,oak],
    [4.45,2.12,.18,trim],[4.58,2.16,.1,cloth],
    [7.35,1.69,.18,oak],[7.55,1.95,.23,cloth],
    [7.76,2.08,.18,0xbe5740],
  ]) cyl(wall,color,[0,y,0],[r,h,r]);
  const roof = new T.Mesh(new T.ConeGeometry(2.12,2.67,16),mat(0xde7049));
  roof.position.y=9.10;
  wall.add(roof);
  ball(wall,0xffca67,[0,10.35,0],[.2,.22,.2]);
  for (let i=0; i<12; i++) {
    const rail=new T.Group();
    rail.rotation.y=i*Math.PI/6;
    wall.add(rail);
    box(rail,oak,[0,4.93,2.01],[.095,.7,.095]);
    box(rail,cloth,[0,5.3,2.01],[1.11,.10,.14]);
    if (i%3===0) {
      box(rail,oak,[0,2.94,1.84],[.9,1.52,.16]);
      box(rail,pine,[0,2.94,1.94],[.7,1.3,.08]);
      box(rail,cloth,[0,2.94,2],[.07,1.35,.05]);
      box(rail,cloth,[0,2.95,2],[.75,.09,.05]);
      box(rail,oak,[0,2.19,1.98],[1.1,.14,.33]);
      box(rail,trim,[0,3.72,1.94],[1.06,.16,.25]);
    }
  }
  // Set the axle out in front of the railing. A complete turn clears the
  // balcony even at the lowest point of the sail.
  cyl(wall,oak,[0,6.67,1.85],[.32,1.42,.32]).rotation.x=Math.PI/2;
  for(let i=0;i<4;i++) {
    const sail = new T.Group();
    sail.rotation.z = i*Math.PI/2;
    frame.add(sail);
    box(sail,oak,[0,2.42,0],[.16,4.91,.16]);
    box(sail,cloth,[.51,2.93,-.04],[.90,3.69,.11]);
    box(sail,0xd2955e,[.97,2.93,.014],[.072,3.72,.086]);
    box(sail,trim,[.53,4.32,.045],[.86,.44,.04]);
    for(let k=0; k<5; ++k)
      box(sail,0xe7b47c,[.53,1.1+.90*k,.045],[1.04,.064,.06]);
  }
  cyl(frame,pine,[0,0,.12],[.52,.34,.52]).rotation.x=Math.PI/2;
  cyl(frame,0xffb448,[0,0,.33],[.36,.12,.36]).rotation.x=Math.PI/2;
  ball(frame,oak,[0,0,.414],[.18,.18,.085]);
  const sails = staticBatch(frame,false);
  sails.position.set(0,6.67,2.52);
  g.add(staticBatch(wall,false),sails);
  return sails;
}
// Merge static scenery into a few large meshes. Plain-colour materials (the
// mat() cache) share one vertex-coloured material per roughness and are
// batched by 90 m tiles, so the crowd, bunting, trees and rails cost a few
// dozen draw calls instead of the ~700 V2.2 needed (it batched per colour
// per 35 m tile), which matters on older phones.
const batchMats = new Map();
function batchMaterial(rough) {
  if (!batchMats.has(rough)) batchMats.set(rough, new T.MeshStandardMaterial({ vertexColors: true, roughness: rough }));
  return batchMats.get(rough);
}
// Keep indexed seams and write once into final tile buffers. Expanding each
// repeated tree/cylinder to loose triangles used to take ~49 MB on tea roads,
// plus the temporary arrays. Shared input meshes are never mutated.
const twig = new T.CylinderGeometry(1,1,1,8);
const bud = new T.SphereGeometry(1,8,5);
function staticBatch(group, tiled = true, small = false) {
  group.updateMatrixWorld(true);
  // Smaller visibility cells keep the CPU renderer from transforming a
  // whole city block when only its corner enters the phone's narrow FOV.
  const tile = compatibility ? 36 : 90;
  const batches = new Map(), at = new T.Vector3();
  group.traverse(o => {
    if (!o.isMesh || Array.isArray(o.material) || !o.geometry.attributes.position || !o.geometry.attributes.normal) return;
    const m = o.material, plain = m.isMeshStandardMaterial && !m.map && !m.transparent &&
      !m.vertexColors && m.emissive.getHex() === 0 && m.metalness === 0;
    at.setFromMatrixPosition(o.matrixWorld);
    const key = (plain ? "plain:" + m.roughness : m.uuid) +
      (tiled ? ":" + Math.floor(at.x / tile) + ":" + Math.floor(at.z / tile) : "");
    let b = batches.get(key);
    if (!b) {
      b = { items:[], vertices:0, indices:0, mat:plain ? batchMaterial(m.roughness) : m, plain, cast:false };
      batches.set(key,b);
    }
    let source = o.geometry;
    if (source === sphere) {
      const size=Math.max(o.scale.x,o.scale.y,o.scale.z);
      source = size < (tiled || small ? 1.25 : .14) ? bud : scenerySphere;
    }
    if (source === cylinder && tiled && Math.max(o.scale.x,o.scale.z) < .48) source = twig;
    b.vertices += source.attributes.position.count;
    b.indices += source.index?.count ?? source.attributes.position.count;
    b.items.push({o,source});
    b.cast ||= o.castShadow;
  });
  const root = new T.Group(), point = new T.Vector3(), nm = new T.Matrix3();
  for (const b of batches.values()) {
    const geo = new T.BufferGeometry(), m = b.mat;
    const pos = new Float32Array(b.vertices*3), normals = new Float32Array(b.vertices*3);
    const uv = m.map ? new Float32Array(b.vertices*2) : null;
    const colors = b.plain ? new Uint16Array(b.vertices*3) : null;
    const indices = b.vertices >= 65535 ? new Uint32Array(b.indices) : new Uint16Array(b.indices);
    let base = 0, cursor = 0;
    for (const {o,source} of b.items) {
      const a = source.attributes, n = a.position.count;
      const col = o.material.color;
      nm.getNormalMatrix(o.matrixWorld);
      // Soft ambient occlusion under a canopy, including low graphics mode.
      const daylight = source.userData.daylight, tone = source.userData.tone;
      const shaded = tiled && colors && (source === scenerySphere || source === bud);
      for (let i=0; i<n; ++i) {
        const offset = (base+i)*3;
        point.fromBufferAttribute(a.position,i).applyMatrix4(o.matrixWorld).toArray(pos,offset);
        point.fromBufferAttribute(a.normal,i).applyNormalMatrix(nm).toArray(normals,offset);
        if (colors && tone) {
          // Shapes with a painted tint of their own (verdure.js).
          for (let k=0; k<3; ++k) colors[offset+k] = Math.min(65535, Math.round(65535 * tone[i*3+k] * (k ? k === 1 ? col.g : col.b : col.r)));
        } else if (colors) {
          const gain = 65535 * (daylight ? daylight[i] : shaded ? .86 + .14 * point.y : 1);
          colors[offset] = Math.round(col.r*gain);
          colors[offset+1] = Math.round(col.g*gain);
          colors[offset+2] = Math.round(col.b*gain);
        }
      }
      if (uv && a.uv) uv.set(a.uv.array,base*2);
      if (source.index) {
        const ix = source.index.array;
        for (let i=0; i<ix.length; ++i) indices[cursor++] = base + ix[i];
      } else for (let i=0;i<n;++i) indices[cursor++] = base+i;
      base += n;
    }
    geo.setIndex(new T.BufferAttribute(indices,1));
    geo.setAttribute("position",new T.BufferAttribute(pos,3));
    geo.setAttribute("normal",new T.BufferAttribute(normals,3));
    if (colors) geo.setAttribute("color",new T.BufferAttribute(colors,3,true));
    if (uv) geo.setAttribute("uv",new T.BufferAttribute(uv,2));
    const mesh = new T.Mesh(geo,m);
    mesh.castShadow = b.cast && !m.isMeshBasicMaterial;
    mesh.receiveShadow = true;
    root.add(mesh);
  }
  return root;
}
// ---------------------------------------------------------------------------
// Atmosphere (v2.7)
// ---------------------------------------------------------------------------
// Each track has its own time of day — sky, sun, ambient light, haze, palette
// and colour grade — where v2.6 had three tints of one pale, hazy look:
// a clear summer noon, a golden-hour bay, and a neon night above the clouds.
// `sky` lists [elevation in degrees, colour] from below the horizon up;
// `fog` is [colour, near, far]; `sun.dir` points at the sun (or the moon);
// `hemi` is [sky colour, ground bounce, intensity]; `look` goes to the post
// chain (fx.js).
export const ATMOS = [
  {
    name: "noon",
    sky: [
      [-6, "#d9f1fb"],
      [0, "#cfecfa"],
      [7, "#a6d9f8"],
      [24, "#5fb0f2"],
      [70, "#2476dc"],
    ],
    fog: [0xc6e7f7, 170, 540],
    sun: { dir: [-0.5, 0.72, 0.48], colour: 0xfff0d0, intensity: 2.5 },
    hemi: [0xd4e9ff, 0x9bb088, 1.2],
    disc: { colour: [1.9, 1.75, 1.3], size: 150 },
    cloud: ["#ffffff", "#c6e0f5", 26, 0xfffdf4],
    ranges: [0x5aa57a, 0x79b889, 0x4a9480],
    ground: 0x71a86a,
    verge: ["#8eb779", "#81a970"],
    shoulder: 0xcdc391,
    road: 0x6d7785,
    curb: 0xf07a5f,
    rail: [0xfff0d6, 0xe7c48e],
    water: 0x6cc4dc,
    hills: 0x7fc266,
    smoke: 0xffffff,
    look: { bloom: 0.17, threshold: 1.20, exposure: 1, saturation: 1.04, contrast: 0.2, vignette: 0.18, gain: [1, 1, 0.985], lift: [0, 0.004, 0.012] },
  },
  {
    name: "sunset",
    sky: [
      [-6, "#ffdcb2"],
      [0, "#ffd3a8"],
      [5, "#ffb9a8"],
      [14, "#f59bc0"],
      [32, "#a88ae0"],
      [70, "#5a6fd2"],
    ],
    fog: [0xffcdb0, 150, 500],
    sun: { dir: [-0.6, 0.33, 0.73], colour: 0xffb777, intensity: 2.45 },
    hemi: [0xf3b6e0, 0xffc89a, 1.1],
    disc: { colour: [2.5, 1.55, 0.8], size: 230 },
    cloud: ["#ffe9d2", "#ec8fb6", 22, 0xffe2d0],
    ranges: [0xe59ab8, 0xb78fd6, 0xf2b08a],
    ground: 0xf3c9a0,
    verge: ["#f8d5ae", "#f1c399"],
    shoulder: 0xfde6c9,
    road: 0x8d6ba0,
    curb: 0xf08fb6,
    rail: [0xfff1dc, 0xf3b6c9],
    water: 0x3fb5cf,
    hills: 0xf0b6a4,
    smoke: 0xffe9de,
    look: { bloom: 0.23, threshold: 1.20, exposure: 1, saturation: 1.1, contrast: 0.24, vignette: 0.24, gain: [1.02, 0.99, 0.97], lift: [0.012, 0, 0.018] },
  },
  {
    name: "night",
    sky: [
      [-6, "#3d2e80"],
      [0, "#372a7c"],
      [8, "#1f1f5e"],
      [26, "#0d1238"],
      [70, "#04061a"],
    ],
    fog: [0x2d2769, 120, 430],
    sun: { dir: [0.36, 0.74, 0.57], colour: 0xa8baff, intensity: 1.5 },
    hemi: [0x6a78d8, 0x2b2160, 1.05],
    disc: { colour: [1.25, 1.3, 1.5], size: 84, moon: true },
    cloud: ["#4a56a8", "#232a66", 12, 0x8f9bd8],
    ranges: [0x2c2f6b, 0x3b3480, 0x252a5c],
    ground: 0x34407a,
    verge: ["#3b4788", "#313c76"],
    shoulder: 0x4d5aa0,
    road: 0x323b70,
    curb: 0x3a3f7c,
    rail: [0x8f9fe0, 0x6f7fc4],
    water: 0x1c2452,
    hills: 0x46558c,
    smoke: 0x5a64ad, // smoke is unlit: at night it takes the night's colour
    // (The threshold sits above anything the moon lights: the neon glows,
    // white karts and drivers do not.)
    look: { bloom: 0.18, threshold: 1.26, exposure: 1.02, saturation: 1.08, contrast: 0.24, vignette: 0.3, gain: [0.98, 0.99, 1.04], lift: [0.008, 0, 0.024] },
  },
  // v2.8: a crisp snowy morning under a deep blue sky.
  {
    name: "snow",
    sky: [
      [-6, "#eef6fd"],
      [0, "#e4f1fc"],
      [6, "#cbe4fa"],
      [22, "#8cc2f2"],
      [70, "#3f86de"],
    ],
    fog: [0xdeebf8, 160, 520],
    sun: { dir: [-0.42, 0.5, 0.64], colour: 0xfff1e2, intensity: 2.1 },
    hemi: [0xd4e6ff, 0xaec4da, 1.15],
    disc: { colour: [2, 1.9, 1.7], size: 160 },
    cloud: ["#ffffff", "#cddff1", 20, 0xffffff],
    ranges: [0x8ea8c6, 0x7d98ba, 0xa6bcd6],
    ground: 0xe3ecf6,
    verge: ["#eef5fd", "#dce8f5"],
    shoulder: 0xd2e0ee,
    road: 0x687995,
    curb: 0x3d8fe0,
    rail: [0xffffff, 0x8db7e2],
    water: 0xb7dcef, // a frozen lake
    hills: 0xe9f1fa,
    smoke: 0xffffff,
    // (White snow in full sun sits near 1: the threshold is above it, so
    // only lights and boosts glow.)
    look: { bloom: 0.16, threshold: 1.32, exposure: 0.96, saturation: 1.1, contrast: 0.22, vignette: 0.2, gain: [0.98, 1, 1.03], lift: [0, 0.006, 0.018] },
  },
  // v2.8: a golden afternoon in the desert, red mesas on the horizon.
  {
    name: "desert",
    sky: [
      [-6, "#f6dab0"],
      [0, "#f3d4a6"],
      [6, "#ecd7b4"],
      [20, "#9ccae6"],
      [70, "#3a8ad4"],
    ],
    fog: [0xeed4a8, 170, 560],
    sun: { dir: [0.46, 0.6, 0.55], colour: 0xffe0b2, intensity: 2.5 },
    hemi: [0xcfe0ef, 0xd49a60, 1.12],
    disc: { colour: [2.3, 1.95, 1.4], size: 190 },
    cloud: ["#fff6ea", "#efd0ad", 8, 0xfff2e4],
    ranges: [0xc4653a, 0xd5854c, 0xb25632],
    ground: 0xe3bd84,
    verge: ["#ecca92", "#e1bd80"],
    shoulder: 0xefd7a6,
    road: 0xa07e5e,
    curb: 0xdc5236,
    rail: [0xfff0d8, 0xc7884f],
    water: 0x2aaea6, // the oasis
    hills: 0xe5b97a,
    smoke: 0xf2d9b0, // dust
    look: { bloom: 0.20, threshold: 1.24, exposure: 1, saturation: 1.14, contrast: 0.22, vignette: 0.22, gain: [1.03, 1, 0.95], lift: [0.012, 0.004, 0] },
  },
  {
    // A clear sea morning: painted steel against blue water.
    name: "harbour", sky: [[-6,"#eaf6f4"],[0,"#e3f3f2"],[8,"#b4e0ee"],[28,"#62b4e2"],[70,"#2b7cc2"]],
    fog: [0xd3eaee, 165, 530], sun: { dir: [-0.65,0.52,0.56], colour: 0xffe6bd, intensity: 2.3 },
    hemi: [0xd6ecfa,0xa3aea6,1.22], disc: { colour: [1.7,1.5,1.12], size: 130 },
    cloud: ["#ffffff","#c6dfee",14,0xf4f7f2], ranges: [0x7ba6b0,0x86a9bc,0x9cbccb],
    ground: 0xaab5ac, verge: ["#b9c0b4","#a2aca6"], shoulder: 0xe0b868, road: 0x6b7881, curb: 0xe07b3c,
    rail: [0xf7b95c,0x51707c], water: 0x2f8fae, hills: 0x8fb09c, smoke: 0xe6ecea,
    look: { bloom: 0.15, threshold: 1.24, exposure: 1, saturation: 1.05, contrast: 0.2, vignette: 0.18, gain: [1.01,1,0.985], lift: [0,0.004,0.012] },
  },
  {
    // First light in the tea hills: warm mist below, washed blue above.
    name: "grove", sky: [[-6,"#fff3d2"],[0,"#fdf0cd"],[7,"#d6efe2"],[26,"#7fcbe0"],[70,"#3b93cf"]],
    fog: [0xe2f0d6,140,460], sun: { dir: [0.52,0.68,0.48], colour: 0xffedbd, intensity: 2.3 },
    hemi: [0xdaf1ee,0x9dba7c,1.24], disc: { colour: [1.7,1.55,1.15], size: 130 },
    cloud: ["#ffffff","#cfe6dc",18,0xf8faec], ranges: [0x4f9a74,0x77b596,0x9ccbbd],
    ground: 0x86b765, verge: ["#a5cb76","#90ba66"], shoulder: 0xd6c391, road: 0x868c7f, curb: 0xdb8b48,
    rail: [0xf0d79a,0x7c8f4e], water: 0x5bb9b4, hills: 0x8cc063, smoke: 0xeaf3dc,
    look: { bloom: 0.15, threshold: 1.25, exposure: 1, saturation: 1.05, contrast: 0.2, vignette: 0.17, gain: [1.005,1,0.98], lift: [0,0.005,0.006] },
  },
  {
    // Late afternoon over the old town: gold low down, rose, then dusk blue.
    name: "citadel", sky: [[-6,"#ffe6bd"],[0,"#ffdfb2"],[7,"#ffc4a0"],[22,"#dba4c0"],[70,"#6f7fcb"]],
    fog: [0xf8d6b4,155,500], sun: { dir: [-0.62,0.45,0.61], colour: 0xffcf96, intensity: 2.4 },
    hemi: [0xf0d6da,0xc79e80,1.2], disc: { colour: [2.1,1.5,0.95], size: 170 },
    cloud: ["#fff0d8","#e9a9ae",13,0xf9e0c8], ranges: [0xb98390,0xbf93a8,0xd2a9b4],
    ground: 0xcdb08c, verge: ["#dcbf95","#cdae85"], shoulder: 0xe2c08c, road: 0x8d807a, curb: 0xd4523a,
    rail: [0xf6d9a8,0x9c4a38], water: 0x55b0ae, hills: 0xc4a67c, smoke: 0xf1dfc4,
    look: { bloom: 0.17, threshold: 1.23, exposure: 1, saturation: 1.07, contrast: 0.21, vignette: 0.19, gain: [1.015,1,0.975], lift: [0.006,0,0.008] },
  },
  ...expeditionSkies,
];
const smooth = (a, b, x) => {
  const t = clampN((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
function paintTexture(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
// Textures and materials made per track are kept for the session (v2.6 made
// a new road texture for every race and never freed it).
const worldCache = new Map();
// (Flagged, so the game never frees them when a race is cleared up.)
const cached = (key, make) => {
  if (!worldCache.has(key)) {
    const made = make();
    if (made?.userData) made.userData.cached = true;
    worldCache.set(key, made);
  }
  return worldCache.get(key);
};
// Unlit and brighter than white: reads as a light source, and glows when the
// post chain's bloom is on.
function neon(hex, k = 1.7) {
  return cached("neon" + hex + ":" + k, () => new T.MeshBasicMaterial({ color: new T.Color(hex).multiplyScalar(k) }));
}
const glowSprite = () =>
  cached("glowSprite", () =>
    paintTexture(64, 64, (ctx, w) => {
      const g = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.25, "rgba(255,255,255,0.55)");
      g.addColorStop(0.6, "rgba(255,255,255,0.12)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, w);
    }),
  );
// The road in the track's own material; v repeats every 8 m along the road.
// On the night track the edge lines are lit.
function roadMaterial(theme) {
  return cached("road" + theme + compatibility, () => {
    const edges = (ctx, w, h, colour) => {
        ctx.fillStyle = colour;
        ctx.fillRect(0.035 * w, 0, 0.016 * w, h);
        ctx.fillRect(0.949 * w, 0, 0.016 * w, h);
      },
      tex = paintTexture(compatibility ? 512 : 1024, compatibility ? 256 : 512, (ctx, w, h) => {
        pavement(ctx, w, h, theme, "#" + new T.Color(ATMOS[theme].road).getHexString(), seeded(31 + theme));
        edges(ctx, w, h, theme === 2 || theme === 8 ? "#c8f6ff" : "#fffaf0");
      });
    tex.wrapS = T.ClampToEdgeWrapping;
    tex.wrapT = T.RepeatWrapping;
    tex.anisotropy = 4;
    const m = new T.MeshStandardMaterial({ map: tex, vertexColors: theme >= 8 || !compatibility, roughness: theme === 2 ? 0.6 : 0.86, metalness: 0 });
    if (!compatibility) {
      const grain = cached("roadGrain", () => {
        const g = paintTexture(256, 256, (ctx, w, h) => roadGrain(ctx, w, h, seeded(77)));
        g.colorSpace = T.NoColorSpace;
        g.wrapS = g.wrapT = T.RepeatWrapping;
        g.anisotropy = 2;
        return g;
      });
      m.onBeforeCompile = shader => {
        shader.uniforms.grain = { value: grain };
        shader.fragmentShader = "uniform sampler2D grain;\n" + shader.fragmentShader.replace("#include <map_fragment>",
          "#include <map_fragment>\n\tdiffuseColor.rgb *= .84 + .32 * texture2D( grain, vMapUv * vec2( 6.5, 3.2 ) ).r;");
      };
      m.customProgramCacheKey = () => "road-grain";
    }
    if (theme === 2 && !compatibility) {
      const lit = paintTexture(128, 8, (ctx, w, h) => {
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, w, h);
        edges(ctx, w, h, "#fff");
      });
      lit.wrapT = T.RepeatWrapping;
      m.emissiveMap = lit;
      m.emissive = new T.Color(0x49dcff);
      m.emissiveIntensity = 1.8;
    }
    return m;
  });
}
// The ground: the track's colour, mottled so that it does not read as one
// flat fill (tiles every ~23 m).
function groundMaterial(theme) {
  const a = ATMOS[theme];
  if (compatibility) return mat(a.ground);
  return cached("ground" + theme, () => {
    const tex = paintTexture(256, 256, (ctx, w, h) => {
      const rng = seeded(610 + theme);
      ctx.fillStyle = "#" + new T.Color(a.ground).getHexString();
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 46; i++) {
        const x = rng() * w,
          y = rng() * h,
          r = 14 + rng() * 34,
          tone = rng() < 0.5 ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)";
        // (Drawn again one tile over, so the pattern wraps without seams.)
        for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {
          const g = ctx.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
          g.addColorStop(0, tone);
          g.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = g;
          ctx.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
        }
      }
      for (let i = 0; i < 900; i++) {
        ctx.fillStyle = rng() < 0.5 ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.07)";
        ctx.fillRect(rng() * w, rng() * h, 1.5, 1.5 + rng() * 2);
      }
    });
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(28, 28);
    tex.anisotropy = 4;
    return new T.MeshStandardMaterial({ map: tex, roughness: 0.95 });
  });
}
// The strip either side of the road: mown in bands across the track (lawn,
// raked sand, or cloud), which also makes speed easier to read.
function vergeMaterial(theme) {
  const a = ATMOS[theme];
  if (compatibility) return mat(new T.Color(a.verge[0]).getHex());
  return cached("verge" + theme, () => {
    const tex = paintTexture(64, 128, (ctx, w, h) => {
      const rng = seeded(640 + theme);
      ctx.fillStyle = a.verge[0];
      ctx.fillRect(0, 0, w, h / 2);
      ctx.fillStyle = a.verge[1];
      ctx.fillRect(0, h / 2, w, h / 2);
      for (let i = 0; i < 500; i++) {
        ctx.fillStyle = rng() < 0.5 ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.06)";
        ctx.fillRect(rng() * w, rng() * h, 1.5, 1 + rng() * 2);
      }
    });
    tex.wrapS = T.ClampToEdgeWrapping;
    tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(1, 0.5); // one light and one dark band every 16 m
    tex.anisotropy = 4;
    return new T.MeshStandardMaterial({ map: tex, roughness: 0.95 });
  });
}
// Three rows of flowers, one colour each, laid along the track like a tulip
// field (one ribbon and one texture for the three).
function flowerRows(hues) {
  return cached("flowers" + hues.join(), () => {
    const tex = paintTexture(384, 256, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      const lane = w / hues.length, css = c => "#" + c.getHexString(), white = new T.Color(0xffffff), dark = new T.Color(0x301848);
      hues.forEach((hex, row) => {
        const rng = seeded(hex % 977), base = new T.Color(hex), mid = (row + .5) * lane;
        // A planted ridge: leaves first, then blooms from the back forward.
        // Everything is drawn again one tile on, so that the row never breaks.
        const tile = draw => { for (const o of [-h, 0, h]) { ctx.save(); ctx.translate(0, o); draw(); ctx.restore(); } };
        for (let i = 0; i < 150; i++) {
          const x = mid + (rng() + rng() - 1) * lane * .43, y = rng() * h, a = -Math.PI / 2 + (rng() - .5) * 1.9, long = 9 + rng() * 11, tone = ["#2f8240", "#4aa348", "#69bd52"][Math.floor(rng() * 3)], wide = 3 + rng() * 2.4;
          tile(() => { ctx.strokeStyle = tone; ctx.lineCap = "round"; ctx.lineWidth = wide; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * long, y + Math.sin(a) * long); ctx.stroke(); });
        }
        for (let i = 0; i < 42; i++) {
          const x = mid + (rng() + rng() - 1) * lane * .38, y = i / 42 * h + rng() * 5, r = 5.4 + rng() * 2.6, k = rng() * .22, turn = rng() * 6;
          const petal = css(base.clone().lerp(white, k)), low = css(base.clone().lerp(dark, .28)), lit = css(base.clone().lerp(white, .5 + k));
          tile(() => {
            ctx.fillStyle = low; ctx.beginPath(); ctx.arc(x + .8, y + 1.6, r, 0, 7); ctx.fill();
            for (let p = 0; p < 5; p++) { const a = turn + p * 1.2566; ctx.fillStyle = p % 2 ? petal : lit; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * r * .5, y + Math.sin(a) * r * .5, r * .62, r * .46, a, 0, 7); ctx.fill(); }
            ctx.fillStyle = "#ffd65c"; ctx.beginPath(); ctx.arc(x, y, r * .26, 0, 7); ctx.fill();
          });
        }
      });
    });
    tex.wrapS = T.ClampToEdgeWrapping;
    tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(1, 4); // a 2 m tile along the track
    return new T.MeshStandardMaterial({ map: tex, alphaTest: 0.5, roughness: 0.8 });
  });
}
// Painted sky, wrapped on a dome that follows the camera: the gradient,
// stylised clouds, and at night stars, a band of milky way and an aurora.
// It covers elevations SKY_LOW..SKY_HIGH; above that the top colour repeats.
const SKY_W = 4096,
  SKY_H = 800,
  SKY_LOW = -6,
  SKY_HIGH = 70;
const skyY = (deg) => SKY_H * (1 - (deg - SKY_LOW) / (SKY_HIGH - SKY_LOW));
function paintNight(ctx, W, H, rng) {
  ctx.globalCompositeOperation = "lighter";
  // Milky way: a tilted band of faint dust.
  for (let i = 0; i < 260; i++) {
    const t = rng(),
      x = t * W,
      y = skyY(34 + Math.sin(t * Math.PI * 2 + 0.6) * 18 + (rng() - 0.5) * 16),
      r = 30 + rng() * 80,
      g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rng() < 0.5 ? "rgba(120,140,255,0.05)" : "rgba(200,140,255,0.04)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    // (Also one sky-width over, so the band has no seam where the texture
    // wraps round.)
    for (const shift of [0, W, -W]) {
      ctx.setTransform(1, 0, 0, 1, shift, 0);
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
  // Aurora: curtains of light low in the sky, teal at the foot fading to
  // violet above.
  for (const [phase, lift, alpha] of [
    [0.4, 13, 0.34],
    [2.3, 20, 0.24],
    [4.4, 9, 0.2],
  ])
    for (let x = 0; x < W; x += 5) {
      const u = (x / W) * Math.PI * 2,
        // (Whole numbers of waves round the sky, so it meets itself.)
        on = Math.max(0, Math.sin(u * 2 + phase) * 0.7 + Math.sin(u * 4 + phase * 2) * 0.3);
      if (on < 0.05) continue;
      const foot = skyY(lift + Math.sin(u * 3 + phase) * 3.5 + Math.sin(u * 11 + phase) * 0.8),
        tall = (110 + 90 * Math.sin(u * 7 + phase * 3)) * (0.6 + on * 0.6),
        g = ctx.createLinearGradient(0, foot, 0, foot - tall),
        a = alpha * on * (0.75 + 0.25 * Math.sin(x * 0.9));
      g.addColorStop(0, "rgba(60,255,200," + a.toFixed(3) + ")");
      g.addColorStop(0.35, "rgba(80,200,255," + (a * 0.6).toFixed(3) + ")");
      g.addColorStop(1, "rgba(190,90,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(x, foot - tall, 6, tall);
    }
  // Stars: many faint, a few bright with a soft glow and a cross flare.
  for (let i = 0; i < 2600; i++) {
    const y = Math.pow(rng(), 1.4) * skyY(1),
      s = 0.7 + rng() * 1.5;
    ctx.fillStyle = "rgba(" + (rng() < 0.3 ? "190,210,255" : "255,246,224") + "," + (0.25 + rng() * 0.7).toFixed(2) + ")";
    ctx.fillRect(rng() * W, y, s, s);
  }
  for (let i = 0; i < 46; i++) {
    const x = rng() * W,
      y = rng() * skyY(8),
      r = 5 + rng() * 8,
      g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "rgba(255,255,255,0.95)");
    g.addColorStop(0.25, "rgba(200,220,255,0.35)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ctx.fillRect(x - r * 1.3, y - 0.5, r * 2.6, 1);
    ctx.fillRect(x - 0.5, y - r * 1.3, 1, r * 2.6);
  }
  ctx.globalCompositeOperation = "source-over";
}
function skyTexture(theme, variant, id, a) {
  const skyKey = (compatibility ? "sky-small-" : "sky-") + id;
  // One sky at a time: a 4096 x 800 texture is 13 MB, so the last track's is
  // freed when another track's is painted.
  for (const [key, tex] of worldCache)
    if (key.startsWith("sky") && key !== skyKey) {
      tex.dispose();
      worldCache.delete(key);
    }
  return cached(skyKey, () => {
    const low = theme === 8 ? -28 : SKY_LOW;
    const rng = seeded(1200 + theme + id.length*59),
      tex = paintTexture(compatibility ? 1536 : SKY_W, compatibility ? 300 : SKY_H, (ctx, w, h) => {
        const W = SKY_W, H = SKY_H;
        ctx.scale(w / W, h / skyY(low));
        const g = ctx.createLinearGradient(0, 0, 0, H);
        for (const [deg, col] of a.sky) g.addColorStop(clampN(skyY(deg) / H, 0, 1), col);
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        if (theme === 2) paintNight(ctx, W, H, rng);
        if (theme >= 8) expeditionSky(ctx,W,H,theme,skyY,rng,variant);
        cloudscape(ctx,W,skyY,a,rng);
        // Haze: the horizon colour laid softly over the lowest clouds.
        const haze = ctx.createLinearGradient(0, skyY(7), 0, skyY(0));
        haze.addColorStop(0, "rgba(255,255,255,0)");
        haze.addColorStop(1, a.sky[1][1]);
        ctx.fillStyle = haze;
        ctx.globalAlpha = 0.85;
        ctx.fillRect(0, skyY(7), W, H - skyY(7));
        ctx.globalAlpha = 1;
        if (theme === 8) orbitalHorizon(ctx, W, skyY, variant, rng);
      });
    tex.wrapS = T.RepeatWrapping;
    tex.wrapT = T.ClampToEdgeWrapping;
    tex.userData.low = low;
    // Sphere uv.y is 0.5 + elevation / 180°. Map the painted band to 0..1.
    tex.repeat.set(1, 180 / (SKY_HIGH - low));
    tex.offset.set(0, -(90 + low) / (SKY_HIGH - low));
    tex.generateMipmaps = false;
    tex.minFilter = T.LinearFilter;
    return tex;
  });
}
// The sun: a small hot core in a wide soft halo. The moon: a pale disc with
// a few craters, and a halo of its own.
function discTexture(moon) {
  return cached("disc" + moon, () =>
    paintTexture(256, 256, (ctx, w) => {
      const c = w / 2,
        g = ctx.createRadialGradient(c, c, 0, c, c, c);
      if (moon) {
        g.addColorStop(0, "rgba(190,205,255,0.5)");
        g.addColorStop(0.4, "rgba(150,170,255,0.16)");
        g.addColorStop(1, "rgba(120,140,255,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, w);
        const d = ctx.createRadialGradient(c - 10, c - 12, 4, c, c, 46);
        d.addColorStop(0, "#ffffff");
        d.addColorStop(1, "#cfd8ff");
        ctx.fillStyle = d;
        ctx.beginPath();
        ctx.arc(c, c, 44, 0, 7);
        ctx.fill();
        ctx.fillStyle = "rgba(150,165,225,0.5)";
        for (const [x, y, r] of [[-14, -8, 9], [12, 10, 12], [16, -18, 5], [-8, 20, 6], [-24, 8, 4]]) {
          ctx.beginPath();
          ctx.arc(c + x, c + y, r, 0, 7);
          ctx.fill();
        }
      } else {
        g.addColorStop(0, "rgba(255,255,255,1)");
        g.addColorStop(0.09, "rgba(255,255,255,1)");
        g.addColorStop(0.16, "rgba(255,255,255,0.5)");
        g.addColorStop(0.4, "rgba(255,255,255,0.14)");
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, w);
      }
    }),
  );
}
function skyDome(theme, variant, id, a) {
  if (compatibility) {
    // The software rasterizer clips distant geometry. Give it the same sky
    // artwork, sampled in camera space without tessellating a sphere.
    const dome = new T.Group(), tex = skyTexture(theme, variant, id, a);
    if (!tex.userData.panorama) {
      const c = tex.image, pixels = c.getContext("2d").getImageData(0, 0, c.width, c.height);
      tex.userData.panorama = { data: new Uint32Array(pixels.data.buffer), width: c.width, height: c.height,
        low: tex.userData.low, high: SKY_HIGH };
      c.width = c.height = 1;
    }
    dome.userData.panorama = tex.userData.panorama;
    return dome;
  }
  const dome = new T.Mesh(
    new T.SphereGeometry(560, 48, 24),
    new T.MeshBasicMaterial({ map: skyTexture(theme, variant, id, a), side: T.BackSide, fog: false, depthWrite: false }),
  );
  dome.renderOrder = -10;
  if (!a.disc) return dome;
  const disc = new T.Sprite(
    new T.SpriteMaterial({
      map: discTexture(!!a.disc.moon),
      color: new T.Color(...a.disc.colour),
      blending: a.disc.moon ? T.NormalBlending : T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      fog: false,
    }),
  );
  disc.position.set(...a.sun.dir).normalize().multiplyScalar(520);
  disc.scale.setScalar(a.disc.size);
  disc.renderOrder = -8;
  dome.add(disc);
  return dome;
}
// Grandstand with a cheering crowd, flags and balloons by the start line.
function grandstand(g, decor, track, theme, moving) {
  const c = track.config,
    rng = seeded(500 + theme),
    s = track.sample(-18, c.width / 2 + 13),
    stand = new T.Group();
  stand.position.copy(s.p);
  // Its 34 m length runs along the road, the tiers rising away from it.
  // (From v2.2 to v2.7.1 it was turned a quarter too far: its base lay on
  // the right-hand lanes 18-24 m before the finish line, and karts on that
  // side drove through it. The v2.8 test that drops rays onto every road
  // found it.)
  stand.rotation.y = s.yaw + Math.PI;
  decor.add(stand);
  const wood = theme === 2 ? 0x7d86c4 : theme === 3 ? 0xdfe9f4 : 0xf2e2c4,
    trim = theme === 2 ? 0xb8c2ff : theme === 1 ? 0xf09cbc : theme === 3 ? 0x3d8fe0 : theme === 4 ? 0xd9673f : 0xe8a35f;
  for (let tier = 0; tier < 4; tier++) box(stand, tier % 2 ? wood : 0xfff6e3, [tier * 1.6, 0.5 + tier * 0.9, 0], [1.6, 1 + tier * 1.8, 34]);
  const eaves = compatibility ? 7.4 : 9.2; // clear of the heads in the top row
  box(stand, trim, [6.6, 5.2, 0], [0.4, 0.5, 34.4]);
  box(stand, trim, [3.2, eaves, 0], [8.6, 0.3, 35]).rotation.z = -0.18;
  const shirts = [0xe85d5d, 0x4f8fe0, 0xf3c34b, 0x5cc08a, 0xb17ae8, 0xff9f5a, 0xffffff];
  if (!compatibility) {
    // A bench and a coloured lip on every tier, posts under the roof, and a
    // painted board along the front.
    for (let tier = 0; tier < 4; tier++) {
      box(stand, trim, [tier * 1.6 - .8, .9 + tier * 1.8, 0], [.09, .24, 34.1]);
      box(stand, tier % 2 ? 0xd9785a : 0x4f9aa6, [tier * 1.6 + .42, 1.2 + tier * 1.8, 0], [.52, .4, 33.2]);
    }
    for (let i = 0; i < 6; i++) box(stand, 0x6d7c86, [6.4, 7, -16.2 + i * 6.48], [.24, 3.6, .24]);
    box(stand, 0xfff6e3, [-.98, eaves + .72, 0], [.18, .62, 35.1]);
    for (let i = 0; i < 17; i++) box(stand, [0xfff6e3, trim, 0x3f8f96, 0xf5c04f][i % 4], [-.9, .42, -16 + i * 2], [.12, .84, 1.96]);
    const seats = [];
    for (let tier = 0; tier < 4; tier++) for (let k = 0; k < 17; k++) {
      if (rng() < .1) continue;
      seats.push({ x: tier * 1.6 + .02, y: 1 + tier * 1.8, z: -15.7 + k * 1.95 + rng() * .5, shirt: shirts[Math.floor(rng() * 7)], kind: Math.floor(rng() * 7), up: Math.floor(rng() * 3), sign: rng() < .16 ? shirts[Math.floor(rng() * 6)] : 0, phase: rng() });
    }
    const fans = crowd(seats);
    fans.position.copy(stand.position); fans.rotation.copy(stand.rotation);
    g.add(fans);
    moving.push({ type: "scenic", run: t => { crowdTime.value = t; } });
  } else for (let tier = 0; tier < 4; tier++)
    for (let k = 0; k < 15; k++) {
      if (rng() < 0.12) continue;
      const z = -15.5 + k * 2.2 + rng() * 0.6,
        x = tier * 1.6 + 0.2,
        y = 1.1 + tier * 1.8;
      ball(stand, shirts[Math.floor(rng() * shirts.length)], [x, y + 0.45, z], [0.42, 0.5, 0.36]);
      ball(stand, [0xf2c9a0, 0xe0ac7e, 0xfff0e0, 0xc98e63][Math.floor(rng() * 4)], [x, y + 1.08, z], [0.27, 0.28, 0.27]);
      if (rng() < 0.3) box(stand, shirts[Math.floor(rng() * shirts.length)], [x - 0.1, y + 1.6, z + 0.25], [0.04, 0.5, 0.7]);
    }
  // Bunting along the rails either side of the start.
  for (const side of [-1, 1])
    for (let i = 0; i < 26; i++) {
      const a = track.sample(-40 + i * 3.2, side * (c.width / 2 + 2.2)),
        flag = new T.Mesh(new T.ConeGeometry(0.32, 0.7, 3), mat(shirts[i % shirts.length]));
      flag.position.copy(a.p);
      flag.position.y += 1.55;
      flag.rotation.set(Math.PI, a.yaw, 0);
      decor.add(flag);
    }
  // Stagger the two strings of balloons outside both rails. A centred row
  // puts the hanging tethers between the elevated replay camera and the grid.
  for (let i = 0; i < 7; i++) {
    const side = i % 2 ? 1 : -1,
      row = Math.floor(i / 2),
      b = track.sample(-9 + row * 3.25, side * (c.width / 2 + 1.7 + (row % 2) * 1.25)),
      grp = new T.Group();
    grp.position.copy(b.p);
    grp.position.y += 9 + rng() * 2;
    const balloon = ball(grp, shirts[i % shirts.length], [0, 0, 0], [0.8, 1, 0.8]);
    balloon.material = balloon.material.clone();
    balloon.material.roughness = 0.25;
    cyl(grp, 0xf5f0e0, [0, -2.2, 0], [0.02, 3.4, 0.02]);
    g.add(grp);
    moving.push({ mesh: grp, type: "balloon", y: grp.position.y, phase: rng() * 6 });
  }
}
// An arch over the road, one kind per track: a flower arch, a candy cane, or
// a neon hoop. Driving through them every few seconds gives the eye
// something to judge speed by.
// The feet stand outside the rail, and a hoop springs from legs, so there is
// room over the chase camera even at the edge of the road.
const GATE_FOOT = 3.1;
function gate(theme, width, index) {
  const g = new T.Group(), top = new T.Group(),
    R = width / 2 + GATE_FOOT, H = 1.7,
    // Half a ring, with a straight leg under either end.
    arch = (radius, tube, material, z = 0) => {
      const m = new T.Mesh(new T.TorusGeometry(radius, tube, 10, 44, Math.PI), material);
      m.castShadow = true;
      m.position.z = z;
      top.add(m);
      for (const side of [-1, 1]) {
        const leg = new T.CylinderGeometry(tube, tube, H + 1, 10, 1, true), uv = leg.attributes.uv;
        // Any pattern goes on along the leg as it runs along the ring.
        for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getY(i) - 1) * (H + 1) / (Math.PI * radius), uv.getX(i));
        const l = new T.Mesh(leg, material);
        l.position.set(side * radius, (H - 1) / 2, z);
        l.castShadow = true;
        g.add(l);
      }
      return m;
    };
  top.position.y = H;
  g.add(top);
  if (theme >= 5) {
    const port = theme === 5, grove = theme === 6;
    const post = port ? 0xa55e38 : grove ? 0x6c7d49 : 0xa45641, trim = port ? 0xe6ba6b : grove ? 0xd3ba81 : 0x496768;
    for (const side of [-1,1]) {
      box(g, post, [side*R,3.65,0], [0.65,7.5,0.85]);
      // (A knee brace: foot on the post, head under the beam.)
      box(g, trim, [side*(R-1.05),6.1,0], [0.37,3.1,0.52]).rotation.z = side*0.74;
      if (!port) ball(g, grove ? 0xb78c4b : 0xcc6244, [side*(R-1.5),5.8,0], [0.46,0.62,0.46]);
    }
    box(g, trim, [0,7.5,0], [2*R+2.4,0.55,1.1]);
    if (port) {
      box(g,post,[0,8.45,0],[2*R+1.4,0.24,0.65]);
      for (let x=-R+1;x<R;x+=2) box(g,trim,[x,8,0],[0.18,1.5,0.24]).rotation.z=0.82;
    } else if (grove) {
      for (const side of [-1,1]) box(g,post,[side*(R+0.6),7.85,0],[2.2,0.32,0.84]).rotation.z=side*0.16;
    } else {
      for (const side of [-1,1]) box(g,trim,[0,7.95,side*0.78],[2*R+3,0.32,1.78]).rotation.x=side*0.28;
      box(g,0xd8b57b,[0,8.36,0],[2*R+2.5,0.22,0.38]);
    }
    return g;
  }
  if (theme === 0) {
    // A garland: leaves bound round the hoop, open flowers on both faces.
    arch(R, 0.3, mat(0x4f9d54));
    const petals = [0xff6f7d, 0xffd447, 0xff9fd0, 0xffffff, 0xb48cff, 0xff9c45], leaves = [0x57ad4f, 0x7cc24a, 0x439a55];
    for (let i = 0; i <= 26; i++) {
      const a = (i / 26) * Math.PI, x = Math.cos(a) * R, y = Math.sin(a) * R, k = compatibility ? 0 : 1;
      const leaf = shape(top, clump(i), leaves[i % 3], [x, y, 0], [.74, .6, .62], i);
      leaf.rotation.z = a;
      if (!k) { ball(top, petals[(i + index) % 6], [x, y, .4], [.42, .42, .42]); continue; }
      for (const face of [-1, 1]) {
        const swing = (i % 3 - 1) * .3, flower = shape(top, blossom(1), petals[(i + index + (face > 0 ? 0 : 2)) % 6], [x + Math.cos(a) * swing, y + Math.sin(a) * swing, face * .54], [2.5, 2.2, 2.5], i);
        flower.rotation.set(face * Math.PI / 2, i * 1.3, 0); flower.castShadow = false;
      }
    }
    for (const side of [-1, 1]) {
      box(g, 0xf3e6cc, [side * R, .62, 0], [1.7, 1.3, 1.7]);
      box(g, 0xc98a55, [side * R, 1.22, 0], [1.86, .2, 1.86]);
      for (const [dx, dz, i] of [[-.5, -.42, 0], [.45, -.5, 1], [.1, .5, 2]]) shape(g, clump(i + index), leaves[i], [side * R + dx, 1.62, dz], [.74, .6, .74], i);
    }
  } else if (theme === 1) {
    const stripes = cached("cane", () => {
      const tex = paintTexture(64, 64, (ctx, w, h) => {
        ctx.fillStyle = "#fffaf2";
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "#f2557f";
        for (let k = -1; k < 3; k++) {
          ctx.beginPath();
          ctx.moveTo(k * 32, 0);
          ctx.lineTo(k * 32 + 16, 0);
          ctx.lineTo(k * 32 + 16 + 64, h);
          ctx.lineTo(k * 32 + 64, h);
          ctx.fill();
        }
      });
      tex.wrapS = tex.wrapT = T.RepeatWrapping;
      tex.repeat.set(9, 1);
      return compatibility ? mat(0xf7a3b8) : new T.MeshStandardMaterial({ map: tex, roughness: 0.35 });
    });
    arch(R, 0.5, stripes);
    for (const s of [-1, 1]) ball(g, [0xffd36e, 0x9ee6d4][(index + (s > 0 ? 1 : 0)) % 2], [s * R, 0.7, 0], [1.1, 1.1, 1.1]);
  } else if (theme === 3) {
    // Ice: a glassy arch crowned with crystals.
    const ice = compatibility ? mat(0xbfe6ff) : cached("iceArch", () => new T.MeshStandardMaterial({ color: 0xc4ecff, emissive: 0x2f7fb0, emissiveIntensity: 0.25, roughness: 0.12, metalness: 0.05 }));
    arch(R, 0.42, ice);
    for (const side of [-1, 1]) for (const [dx, dz, h, lean] of [[-.55, .2, 2.2, .24], [.6, -.1, 1.7, -.3], [.05, .62, 1.4, .05]]) cone(g, ice, [side * R + dx, h * .42, dz], [.44, h, .44]).rotation.z = lean;
    for (let i = 1; i < 8; i++) {
      const a = (i / 8) * Math.PI;
      const shard = cone(top, ice, [Math.cos(a) * (R + 0.55), Math.sin(a) * (R + 0.55), 0], [0.28, 1.3 + ((i + index) % 3) * 0.35, 0.28]);
      shard.rotation.z = a - Math.PI / 2;
    }
  } else if (theme === 4) {
    // Sandstone arch, with pennants on top: thirteen cut blocks on two
    // footings, locked by a keystone.
    for (let j = 0; j < 13; j++) {
      const block = new T.Mesh(new T.TorusGeometry(R, j % 2 ? .72 : .62, 8, 4, Math.PI / 13), mat(j % 2 ? 0xe2a86c : 0xc9824c, .95));
      block.rotation.z = j * Math.PI / 13; block.castShadow = true; top.add(block);
    }
    for (const side of [-1, 1]) {
      box(g, 0xb8713f, [side * R, .7, 0], [2.05, 2, 2.05]);
      box(g, 0xf0cb8c, [side * R, 1.78, 0], [2.3, .28, 2.3]);
      box(top, 0x2aaea6, [0, R + .12, side * .92], [.66, .66, .12]).rotation.z = Math.PI / 4;
    }
    box(top, 0xf0cb8c, [0, R + .1, 0], [1.55, 2, 1.75]);
    const pennant = [0xdc5236, 0x2aaea6, 0xf3c24b];
    for (let i = 1; i < 6; i++) {
      const a = (i / 6) * Math.PI,
        f = cone(top, pennant[(i + index) % 3], [Math.cos(a) * (R + 1.2), Math.sin(a) * (R + 1.2), 0], [0.26, 0.9, 0.06]);
      f.rotation.z = a - Math.PI / 2;
    }
  } else {
    const colour = [0x4de3ff, 0xff5fd0, 0xffd95e][index % 3];
    // (Kept modest: the kart passes right under these, where a brighter
    // tube would flood the top of the screen with glow.)
    arch(R, 0.2, neon(colour, 1.45));
    arch(R + 0.75, 0.07, neon(colour, 1.15), -0.5);
    arch(R - 0.7, 0.07, neon(0xffffff, 1.05), 0.5);
    for (const side of [-1, 1]) {
      box(g, 0x2b2f6b, [side * R, .5, 0], [2.3, 1.1, 1.9]);
      box(g, 0x454b98, [side * R, 1.1, 0], [2.42, .16, 2.02]);
    }
  }
  return g;
}
const HOOP_IDLE = new T.Color(0xffd98a).multiplyScalar(1.12), HOOP_ON = new T.Color(0x4ff2c0).multiplyScalar(1.3),
  HOOP_OFF = new T.Color(0xff5f4d).multiplyScalar(1.25);
// A sprung deck, with the suspension pinned to the road and a free moving
// top plate. The hoop sits on its own road normal on the exit side.
export function springRig(track, plate, gateDistance) {
  const root = new T.Group(), platform = new T.Group(), rim = new T.Group();
  const frame = new T.Group(), deck = new T.Group(), coils = new T.Group(), hoop = new T.Group();
  const width = plate.half * 2;
  const metal = 0x283444, mint = 0x0cc2a6, white = 0xf6ffef, honey = 0xffae36;
  function align(g, d, lane) {
    const s = track.sample(d,lane);
    g.position.copy(s.p);
    g.rotation.set(-Math.asin(s.t.y), s.yaw, s.roll, "YXZ");
    root.add(g);
  }
  align(platform, plate.distance, plate.lane);
  align(rim, plate.distance + gateDistance, plate.target);
  box(frame, metal, [0,.105,-.4], [width+.32,.11,5.55]);
  box(deck, 0x176568, [0,0,-.35], [width,.18,5.12]);
  box(deck, mint, [0,.112,-.35], [width-.42,.06,4.88]);
  // On the harder courses the hoop is off to one side of the board. The
  // chevrons lean towards it, at twice the true angle to read at speed.
  const lean = 2 * Math.atan((plate.lane - plate.target) / gateDistance);
  for (const side of [-1,1]) {
    const x = side * (plate.half - .23);
    box(deck, honey, [x,.115,-.32],[.28,.08,4.94]);
    for (let n=0;n<3;n++) {
      const z = -1.78 + n*1.4;
      const x = side*.68 + lean*(z+.38);
      box(deck, 0x146264, [x,.15,z],[1.73,.04,.64]).rotation.y = side * .62 + lean;
      box(deck, white, [x,.19,z+.13],[1.73,.05,.42]).rotation.y = side * .62 + lean;
    }
    // Two outboard pistons make the coil silhouette legible at thumb size.
    const px = side * (plate.half + .47);
    for (const z of [-1.92,1.24]) {
      cyl(frame, metal,[px,.19,z],[.47,.34,.47]);
      cyl(coils, 0x7697a2,[px,.53,z],[.16,.99,.16]);
      const path = [];
      for (let j=0;j<=36;j++) {
        const angle = j*Math.PI/6;
        path.push(new T.Vector3(px+.307*Math.cos(angle), .13+j*.023, z+.307*Math.sin(angle)));
      }
      coils.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(path),36,.09,5,false),mat(honey)));
      cyl(deck, metal,[px,.78,z],[.45,.22,.45]);
      cyl(deck, mint,[px,.92,z],[.39,.12,.39]);
    }
    box(deck, metal, [px,.64,-.33],[.48,.15,3.2]);
    box(deck, white, [px,.735,-.33],[.23,.08,2.2]);
  }
  const base = staticBatch(frame,false), cap = staticBatch(deck,false), springs = staticBatch(coils,false);
  springs.position.y = .30;
  platform.add(base,springs,cap);
  const R = plate.radius + .57;
  // The same reflections as the paintwork, warmed so that the shaded side
  // still reads as gold against a dark sky.
  const gold = compatibility || !envTexture ? mat(0xffb52b,.42) : cached("hoopGold", () => new T.MeshStandardMaterial({
    color:0xffb52b, roughness:.3, metalness:.45, envMap:envTexture, envMapIntensity:.8, emissive:0xc66a00, emissiveIntensity:.42,
  }));
  function arc(radius, thickness, metal, angle, length) {
    const geo = new T.TorusGeometry(radius, thickness, 8, Math.ceil(60*length/(Math.PI*2)),length);
    const band = new T.Mesh(geo,typeof metal === "number" ? mat(metal,.42) : metal);
    band.rotation.z = angle;
    hoop.add(band);
  }
  // Polished gold with a pale inner lip. Six clasps hug the tube.
  arc(R,.152,gold,0,Math.PI*2);
  arc(R-.115,.078,0xffedbd,0,Math.PI*2);
  for (let j=0;j<6;j++) {
    const a = Math.PI*(j/3+1/6)-.085;
    arc(R,.205,0xfff4d6,a,.17);
    arc(R,.226,0x1f5b57,a+.053,.064);
  }
  // The championship paw crowns the hoop, so the top reads at a distance.
  for (const face of [-1,1]) {
    const disc = (color, y, r, z, x = 0, tall = 1) => {
      const m = cyl(hoop, typeof color === "number" ? mat(color,.42) : color, [x,y,face*z], [r,.05,r*tall]);
      m.rotation.x = Math.PI/2;
    };
    const top = R+.12;
    disc(gold, top, .56, .2);
    disc(0x1f5b57, top, .455, .235);
    disc(0xfff4d6, top-.12, .2, .27, 0, .82);
    for (const [x,y] of [[-.25,.06],[-.09,.21],[.09,.21],[.25,.06]]) disc(0xfff4d6, top+y, .082, .27, x, 1.2);
  }
  const gate = staticBatch(hoop,false);
  gate.position.y = 3.12;
  rim.add(gate);
  // A thread of light inside the metal. It turns mint while the line being
  // driven goes through, and lifts off the hoop once it has.
  const light = new T.Mesh(new T.TorusGeometry(R-.27,.046,6,64),
    new T.MeshBasicMaterial({ transparent:true, depthWrite:false, side:T.DoubleSide, forceSinglePass:true }));
  light.position.y = 3.12;
  rim.add(light);
  let glow = 0, drawn = 0;
  return {
    root, plate, fired: -10, cleared: -10,
    // `shot` replaces the live launch times while a replay is on the tape.
    update(race, distance, reduced, shot = this) {
      const gap = race.gap(plate.distance,distance);
      root.visible = gap > -36 && gap < 230;
      if (!root.visible) return;
      const t = race.time - shot.fired;
      const stroke = reduced ? 0 : Math.exp(-t*7.3)*Math.sin(t*19)*.56;
      cap.position.y = .32 + stroke;
      springs.scale.y = .82 + stroke;
      const hit = race.time - shot.cleared;
      // Do not let the chase camera fly through the back of a missed hoop.
      // A replay keeps it until the lens gets there, and a single jump is
      // filmed through the middle of it.
      gate.visible = shot.through || (shot.lens ? rim.position.distanceToSquared(shot.lens) > 62 &&
        gap + gateDistance > -9 : gap + gateDistance > (reduced ? 0 : -1.65));
      gate.scale.setScalar(reduced ? 1 : 1 + .18 * Math.max(0,1-hit*6));
      // `line` is 1 on course for the hoop, -1 off it, 0 with nobody aiming.
      const lapse = race.time - drawn;
      drawn = race.time;
      glow += ((shot.line || 0) - glow) * (shot === this ? 1 - Math.exp(-Math.min(.1,Math.max(0,lapse))*15) : 1);
      const leave = hit >= 0 && hit < .42 && !reduced ? hit/.42 : 0;
      light.visible = leave > 0 || gate.visible;
      light.scale.setScalar(1 + .85*(1-(1-leave)**2));
      light.position.z = leave * 11;
      light.material.opacity = (1-leave)**1.6;
      light.material.color.copy(HOOP_IDLE).lerp(leave || glow > 0 ? HOOP_ON : HOOP_OFF, leave ? 1 : Math.abs(glow));
    },
  };
}

// A boost pad: an orange plate with chevrons of light running forward.
let padArrows = null;
export function boostPad() {
  const g = new T.Group();
  if (compatibility) {
    box(g, 0xeeb967, [0, 0, 0], [4.8, 0.04, 7]);
    for (let j = 0; j < 3; j++)
      for (const s of [-1, 1]) box(g, 0xfff2b0, [s * 0.7, 0.03, (j - 1) * 1.7], [1.9, 0.025, 0.25]).rotation.y = s * 0.5;
    return g;
  }
  if (!padArrows) {
    padArrows = paintTexture(128, 128, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 17;
      for (const y of [-32, 32, 96, 160]) {
        ctx.beginPath();
        ctx.moveTo(10, y + 24);
        ctx.lineTo(64, y - 24);
        ctx.lineTo(118, y + 24);
        ctx.stroke();
      }
    });
    padArrows.wrapT = T.RepeatWrapping;
    padArrows.repeat.set(1, 2);
  }
  const plane = cached("padGeo", () => {
      const p = new T.PlaneGeometry(4.8, 7);
      p.rotateX(-Math.PI / 2);
      p.rotateY(Math.PI); // texture "up" runs forward (+z)
      p.userData.shared = true;
      return p;
    }),
    base = new T.Mesh(plane, cached("padBase", () => new T.MeshBasicMaterial({ color: new T.Color(0xff8a1f).multiplyScalar(1.05), transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }))),
    arrows = new T.Mesh(
      plane,
      cached("padArrows", () => new T.MeshBasicMaterial({ map: padArrows, color: new T.Color(0xfff0a0).multiplyScalar(1.7), transparent: true, blending: T.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })),
    );
  base.renderOrder = 1;
  arrows.renderOrder = 2;
  arrows.position.y = 0.012;
  g.add(base, arrows);
  return g;
}
// Things in the world that move on their own (the pads' running lights).
export function updateWorldFx(t) {
  if (padArrows) padArrows.offset.y = -((t * 1.25) % 1);
}
// The widest open spot inside a lap (for a lake or an oasis): the point of
// the track's bounding box furthest from the road, if it is far enough.
function infield(track) {
  const pts = track.points.filter((_, i) => i % 6 === 0),
    xs = pts.map((p) => p.x),
    zs = pts.map((p) => p.z);
  let best = null;
  for (let x = Math.min(...xs); x <= Math.max(...xs); x += 6)
    for (let z = Math.min(...zs); z <= Math.max(...zs); z += 6) {
      let d = Infinity;
      for (const p of pts) d = Math.min(d, (x - p.x) ** 2 + (z - p.z) ** 2);
      d = Math.sqrt(d);
      // Inside the lap: a ray to +x crosses the centre line an odd number of times.
      let crossings = 0;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i],
          b = pts[(i + 1) % pts.length];
        if (a.z > z !== b.z > z && x < a.x + ((z - a.z) / (b.z - a.z)) * (b.x - a.x)) crossings++;
      }
      if (crossings % 2 && (!best || d > best.d)) best = { x, z, d };
    }
  return best && best.d > 38 ? { x: best.x, z: best.z, r: Math.min(46, best.d - 18) } : null;
}
// Each touring circuit has a landmark the driver can use to judge the
// approach. Built into the scenery batch, so the frames need no animation.
// Each district has its own skyline, visible beyond the kerb before the turn.
function districtLandmark(g, theme, index) {
  if (theme === 5) {
    const iron = 0xa85e41, steel = 0x516d70;
    for (const side of [-1,1]) {
      box(g,iron,[side*2.65,7,0],[0.83,14,1.15]);
      box(g,steel,[side*1.3,8.6,0],[0.37,5,0.6]).rotation.z=side*0.58;
    }
    box(g,iron,[1.8,14,0],[14,1.1,1.5]);
    box(g,0xd6b46e,[-1.8,15.35,0],[2.7,2.3,2.15]);
    cyl(g,steel,[7.2,11.5,0],[0.095,4.6,0.095]);
    const cargo = [0x637f80,0xc78350,0x986458,0x7d926b];
    for(let i=0;i<3;i++) {
      const y=1.1+(i===2?2.2:0),z=i===1?3.9:0;
      box(g,cargo[(i+index)%4],[1,y,z],[6.8,2.12,2.8]);
      for(let x=-1.8;x<4;x+=1) box(g,steel,[x,y,z+1.42],[0.1,1.96,0.06]);
    }
  } else if (theme === 6) {
    const wood=0x786247;
    box(g,0xb9ad91,[0,0.8,0],[8.8,1.6,7]);
    for(const x of [-3,3]) for(const z of [-2.2,2.2]) cyl(g,wood,[x,3,z],[0.22,5.4,0.22]);
    for(const side of [-1,1]) box(g,0x576f56,[0,5.9,side*1.9],[10.1,0.38,4.25]).rotation.x=side*0.27;
    box(g,0x937a54,[0,6.55,0],[10.4,0.35,0.48]);
    for(const side of [-1,1]) box(g,wood,[side*3.4,2,0],[0.16,0.32,5.3]);
  } else {
    const stone=0x9b8876,tile=0x46616a;
    box(g,stone,[0,3.6,0],[7.8,7.2,6.6]);
    box(g,0xc3966c,[0,7.4,0],[8.3,0.7,7.1]);
    box(g,0xad614a,[0,8.9,0],[6.4,2.6,5.7]);
    for(const side of [-1,1]) {
      box(g,tile,[0,10.85,side*1.95],[9.6,0.42,4.35]).rotation.x=side*0.32;
      ball(g,0xc76644,[side*3.5,8.1,3.2],[0.55,0.76,0.55]);
    }
    box(g,0xc9ae7d,[0,11.65,0],[9.3,0.3,0.55]);
    for(const x of [-2,0,2]) box(g,0x584e47,[x,9.1,2.89],[0.95,1.1,0.08]);
  }
}

function tourLandmark(decor, track) {
  const id = track.config.id;
  if (!["orchard", "beacon", "observatory"].includes(id)) return;
  const place = (distance, lane) => {
    const road = track.sample(distance, lane), group = new T.Group();
    group.position.copy(road.p);
    group.rotation.y = road.yaw;
    decor.add(group);
    return group;
  };
  if (id === "orchard") {
    const offset = track.width / 2 + 3.05; // on the far side of the rail
    for (const distance of [82, 97, 112]) {
      const frame = place(distance, 0);
      for (const side of [-1, 1]) {
        box(frame, 0x886340, [side * offset, 3.2, 0], [0.56, 8.6, 0.8]);
        box(frame, 0x765836, [side * (offset - 1.05), 6.15, 0], [0.4, 3.2, 0.55]).rotation.z = -side * 0.72;
        for (let i = 0; i < 4; i++) {
          const x = side * (offset - i * 1.4);
          if (compatibility) ball(frame, i % 2 ? 0x61945d : 0x477b55, [x, 7.75, 0], [1.35, 0.62, 1.14]);
          else {
            shape(frame, clump(i), i % 2 ? 0x7dbb4e : 0x55a552, [x, 7.95, 0], [1.3, .85, 1.2], i * 1.7);
            for (const face of [-1, 1]) shape(frame, blossom(1), [0xffffff, 0xffb7cd][(i + (face > 0 ? 1 : 0)) % 2], [x + .5, 8, face * 1.12], [1.7, 1.5, 1.7]).rotation.set(face * 1.4, i, 0);
          }
          ball(frame, 0xe99851, [x, 7.13, 0.58], [0.31, 0.36, 0.31]);
          if (!compatibility) ball(frame, 0xe8603c, [x - .55 * side, 7.2, -0.6], [0.29, 0.33, 0.29]);
        }
      }
      box(frame, 0xb28a5c, [0, 7.45, 0], [2 * offset + 1.6, 0.57, 0.82]);
      cyl(frame, 0x79634c, [0, 6.76, 0], [0.07, 1.15, 0.07]);
      cone(frame, 0xc99745, [0, 6.13, 0], [0.48, 0.65, 0.48]);
    }
  } else if (id === "beacon") {
    const tower = place(149, track.width / 2 + 14);
    for (let i = 0; i < 5; i++) {
      const radius = 4.1 - 0.34 * i;
      cyl(tower, i % 2 ? 0xba6151 : 0xeadbbf, [0, i * 4.1 + 0.65, 0], [radius, 4.1, radius]);
    }
    cyl(tower, 0x3f595b, [0, 19.25, 0], [3.6, 0.65, 3.6]);
    cyl(tower, 0xe4aa59, [0, 21.0, 0], [2.05, 3.2, 2.05]);
    for (let i = 0; i < 8; i++) {
      const angle = Math.PI * i / 4;
      cyl(tower, 0x44565c, [2.2 * Math.cos(angle), 21, 2.2 * Math.sin(angle)], [0.13, 3.3, 0.13]);
    }
    cone(tower, 0x93503e, [0, 24, 0], [3.5, 3, 3.5]);
  } else {
    const observatory = place(153, -track.width / 2 - 17);
    cyl(observatory, 0x5e687e, [0, 2, 0], [7.5, 7, 7.5]);
    cyl(observatory, 0xd4bc90, [0, 5.6, 0], [8.0, 0.6, 8.0]);
    ball(observatory, 0x96abc2, [0, 5.6, 0], [7.7, 7.4, 7.7]);
    const tube = new T.Group();
    tube.position.set(0, 9.6, 0);
    tube.rotation.x = -0.88;
    observatory.add(tube);
    cyl(tube, 0x435067, [0, 3, 0], [1.15, 8, 1.15]);
    cyl(tube, 0xd1ad75, [0, 7.1, 0], [1.35, 0.65, 1.35]);
    cyl(tube, 0x526e87, [0, 7.5, 0], [1.1, 0.15, 1.1]);
  }
}

// A single two-sided sign for the whole championship. The flags and paw
// are drawn just once. The posts pick up the colours of the current track.
function timingSign(ctx, w, h) {
  const ink = "#12373a", paper = "#fff5d9", orange = "#ff8c50";
  ctx.fillStyle = ink;
  ctx.fillRect(0, 0, w, h);
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side === 1 ? 0 : w, 0);
    ctx.scale(side, 1);
    ctx.transform(1, 0, -.32, 1, 0, 0);
    ctx.fillStyle = paper;
    for (let j = 0; j < 4; j++)
      for (let i = j % 2; i < 7; i += 2) ctx.fillRect(i * 32, j * 32, 32, 32);
    ctx.fillStyle = orange;
    ctx.fillRect(232, 0, 15, h);
    ctx.fillRect(255, 0, 6, h);
    ctx.restore();
  }
  ctx.save();
  ctx.translate(335, h / 2);
  ctx.rotate(-.1);
  ctx.fillStyle = orange;
  ctx.fillRect(-43, -43, 86, 86);
  ctx.fillStyle = ink;
  for (const [x, y, rx, ry, a] of [[-24,-6,7,10,-.6],[-9,-20,7,10,-.23],[10,-19,7,10,.24],[24,-5,7,10,.6],[-8,14,14,12,-.5],[8,14,14,12,.5],[0,7,15,12,0]]) {
    ctx.beginPath();
    ctx.ellipse(x,y,rx,ry,a,0,Math.PI*2);
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = paper;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "italic 900 84px Arial, sans-serif";
  ctx.fillText("PAW KART", 569, 68, 354);
}

// The chase camera can be 5.3 m above the road. Keep the deck high and
// shallow to prevent a cream slab from flashing across the portrait view.
function startGantry(track, palette, parent, moving) {
  const base = track.sample(0), half = track.width / 2;
  const arch = new T.Group(), frame = new T.Group();
  arch.name = "Timing gate";
  arch.position.copy(base.p);
  arch.rotation.set(-Math.asin(base.t.y), base.yaw, 0, "YXZ");
  parent.add(arch);
  const ink = 0x183943, cream = 0xfff1d4, trim = palette.curb;
  const span = half + 3.05;
  for (const side of [-1,1]) {
    const x = side * span;
    box(frame, ink, [x, 4.65, 0], [1.04, 9.3, .82]);
    box(frame, cream, [x, 4.4, 0], [.75, 8.8, .91]);
    box(frame, ink, [x, .83, 0], [1.46, 1.66, 1.5]);
    box(frame, trim, [x, 1.54, 0], [1.49, .28, 1.52]);
    box(frame, trim, [x, 8.97, 0], [1.22, 1.84, 1.06]);
    box(frame, ink, [x, 9.89, 0], [1.32, .19, 1.16]);
    for (let j = 0; j < 3; j++)
      box(frame, trim, [x, 2.55 + j*.71, 0], [.82,.34,.95]).rotation.z = side * .35;
    box(frame, ink, [x - side * 1.25, 7.37, 0], [3.46,.49,.55]).rotation.z = -side * .66;
    box(frame, trim, [x - side * 1.25, 7.39, 0], [3.23,.21,.57]).rotation.z = -side * .66;
  }
  box(frame, ink, [0, 9.07, 0], [span*2, 1.86, .65]);
  box(frame, cream, [0, 10.03, 0], [span*2 + 1.25, .21, .88]);
  box(frame, trim, [0, 8.14, 0], [span*2, .16, .76]);
  const sign = cached("timing-sign", () => new T.MeshBasicMaterial({map:paintTexture(1024,128,timingSign)}));
  for (const side of [-1,1]) {
    const face = new T.Mesh(new T.PlaneGeometry(14.12,1.76), sign);
    face.position.set(0,9.1,side*.36);
    if (side < 0) face.rotation.y = Math.PI;
    frame.add(face);
  }
  // Painted start stripe and all solid parts are a single draw.
  for (let i=0; i<20; i++)
    for (let j=0; j<2; j++)
      box(frame,(i+j)%2 ? cream : 0x263940,[-half + (i+.5)*track.width/20,.07,j*.8-.4],[track.width/20,.025,.8]);
  const lights = [];
  const bulb = colour => cached("race-lamp" + colour, () => new T.MeshBasicMaterial({color:colour}));
  const off = bulb(0x45535a), red = bulb(0xff5040), green = bulb(0x67ffc1);
  box(frame, ink, [0,7.78,0], [3.65,.76,.54]);
  for (let i=0;i<3;i++) {
    const x = (1-i)*1.08;
    cyl(frame, 0x0e2023, [x,7.69,0], [.51,.73,.51]).rotation.x = Math.PI/2;
    const lens = cyl(arch, off, [x,7.69,0], [.39,.75,.39]);
    lens.name = "Signal " + (i+1);
    lens.castShadow = lens.receiveShadow = false;
    lens.rotation.x = Math.PI/2;
    lights.push(lens);
  }
  arch.add(staticBatch(frame,false));
  let last = -1;
  moving.push({type:"signal", update(race) {
    const stage = race.phase === "countdown" ? Math.min(3, Math.ceil(race.countdown)) : race.time < 1.6 ? 0 : -1;
    if (last === stage) return;
    last = stage;
    for (let i=0; i<lights.length; i++)
      lights[i].material = stage === 0 ? green : stage > 0 && i < 4-stage ? red : off;
  }});
}

export function createWorld(track) {
  const g = new T.Group(),
    decor = new T.Group(),
    moving = [],
    theme = track.config.theme ?? track.index,
    c = track.config,
    a = routeSky(ATMOS[theme],c.id),
    rng = seeded(9812 + theme);
  const expedition = theme >= 8;
  // Separate shoulders follow the same crossfall as the asphalt. No stacked
  // surfaces across the road, which also avoids overdraw on tile GPUs.
  for (const side of [-1,1]) {
    if (theme !== 8) g.add(ribbon(track, side*(c.width/2+7.5), 9.12, vergeMaterial(theme), -.03));
    g.add(ribbon(track, side*(c.width/2+2.2), 1.72, a.shoulder, 0));
    g.add(ribbon(track, side*(c.width/2+.7), 1.5, a.curb, .02));
  }
  g.add(ribbon(track, 0, c.width, roadMaterial(theme), 0.04, expedition ? deckLighting(track) : compatibility ? null : roadTone(track)));
  const waterways = waterLanes(c.id);
  if(waterways.length) {
    const water=cached("channel"+theme,()=>{
      const tex=paintTexture(256,512,(ctx,w,h)=>canalTexture(ctx,w,h,seeded(1928+theme),theme));
      tex.wrapT=T.RepeatWrapping;
      tex.anisotropy=2;
      return new T.MeshStandardMaterial({map:tex,roughness:.47});
    });
    if(!compatibility)moving.push({type:"scenic",run:t=>water.map.offset.y=t*.027%1});
    for(const side of waterways) {
      g.add(ribbon(track,side*(c.width/2+7.62),8.5,water,.048));
      g.add(ribbon(track,side*(c.width/2+11.73),.66,theme===3?0xdfeaf5:0x897767,.11));
    }
  }
  if (theme === 0 && !compatibility) {
    // Tulip-field rows either side of the road.
    for (const side of [-1, 1])
      g.add(ribbon(track, side * (c.width / 2 + 7.7), 6.6, flowerRows(side > 0 ? [0xff5a66, 0xffd23f, 0xa779ff] : [0xff8fc7, 0xffffff, 0xff9838]), 0.02));
  }
  const groundPoints = track.points.filter((_, i) => i % 8 === 0),
    // How far a spot is from the nearest part of the road (centre line):
    // scenery set out from one stretch must not land on another (the
    // switchbacks and S-bends of the v2.8 tracks pass within 45 m).
    clearOf = (x, z) => {
      let d = Infinity;
      for (const p of groundPoints) d = Math.min(d, (x - p.x) ** 2 + (z - p.z) ** 2);
      return Math.sqrt(d);
    },
    // A frozen lake (snow) or an oasis (desert) in the infield.
    lake = theme === 3 || theme === 4 ? infield(track) : null,
    // Where things stand: [x, z, half sizes, turn] of their contact shade.
    marks = [],
    stand = (p, r, k = 1) => marks.push({ x: p.x, z: p.z, sx: r * k, sz: r * k, yaw: 0, square: false }),
    footing = (p, sx, sz, yaw) => marks.push({ x: p.x, z: p.z, sx, sz, yaw, square: true });
  let terrainGrid = null;
  if (theme !== 8) {
    // The ground: a square round the track. (The first three tracks keep the
    // square they always had; the larger v2.8 tracks get one centred on them
    // with 150 m to spare on every side.)
    const xs = track.points.map((p) => p.x),
      zs = track.points.map((p) => p.z),
      span = { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) },
      wide = track.index > 2,
      ground = wide ? Math.max(650, span.x1 - span.x0 + 300, span.z1 - span.z0 + 300) : 650;
    const terrainGeo = new T.PlaneGeometry(ground, ground, 80, 80);
    terrainGeo.rotateX(-Math.PI / 2);
    if (wide) terrainGeo.translate((span.x0 + span.x1) / 2, 0, (span.z0 + span.z1) / 2);
    else terrainGeo.translate(65, 0, 0);
    const pos = terrainGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        z = pos.getZ(i);
      let nearest = Infinity,
        height = 0;
      for (const p of groundPoints) {
        const d = (x - p.x) ** 2 + (z - p.z) ** 2;
        if (d < nearest) {
          nearest = d;
          height = p.y;
        }
      }
      const dist = Math.sqrt(nearest),
        mix = Math.exp(-Math.max(0, dist - 15) / 28),
        // The candy coast is a strip of land in a bay: away from the road the
        // ground runs down under the sea.
        sink = theme === 1 ? smooth(38, 100, dist) * 4.6 : 0,
        // Snow: a valley, the slopes rising away from the road. Desert: dunes.
        rise = theme === 3 ? smooth(45, 170, dist) * 26 : 0,
        dunes = theme === 4 ? (Math.sin(x * 0.045 + z * 0.012) * 2.2 + Math.sin(z * 0.06 - x * 0.02) * 1.4 + 1.2) * smooth(26, 70, dist) : 0,
        pond = lake ? smooth(lake.r, lake.r * 0.45, Math.hypot(x - lake.x, z - lake.z)) * 4.4 : 0;
      pos.setY(i, (height - .52 - 1.05 * (1-smooth(11,22,dist))) * mix + (-1.4 - sink + rise + dunes - pond + Math.sin(x * 0.027) * Math.cos(z * 0.023) * 1.3) * (1 - mix));
    }
    terrainGeo.computeVertexNormals();
    terrainGrid = { x0: pos.getX(0), z0: pos.getZ(0), step: ground / 80, cells: 80, y: Float32Array.from({ length: pos.count }, (_, i) => pos.getY(i)) };
    const terrain = new T.Mesh(terrainGeo, groundMaterial(theme));
    terrain.receiveShadow = true;
    g.add(terrain);
    const water = new T.Mesh(
      new T.PlaneGeometry(4000, 4000),
      compatibility ? mat(a.water) : cached("water" + theme, () => new T.MeshStandardMaterial({ color: a.water, roughness: 0.16, metalness: 0.1 })),
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = -3;
    water.receiveShadow = true;
    g.add(water);
  }
  // The height of the ground as it is drawn, for whatever stands on it.
  const groundAt = compatibility ? null : groundReader(track, terrainGrid),
    settle = p => groundAt ? groundAt(p.x, p.z) : p.y;
  const railMat = theme === 2 && !compatibility ? neon(0x64c5eb, 1.06) : a.rail[0], rolled = theme !== 2 && !compatibility;
  if (rolled) guardRail({ track, decor, mat, rail: a.rail[0], stripe: expedition ? 0xf4f8ff : a.curb });
  for (let i = 0; i < 230; i++)
    for (const side of [-1, 1]) {
      const p0 = track.sample((i / 230) * track.length, side * (c.width / 2 + 2.2)).p,
        p1 = track.sample(((i + 1) / 230) * track.length, side * (c.width / 2 + 2.2)).p,
        d = p1.clone().sub(p0),
        mid = p0.clone().add(p1).multiplyScalar(0.5);
      if (!rolled) {
        const rail = box(decor, railMat, [mid.x, mid.y + 0.67, mid.z], [theme === 2 ? 0.16 : 0.26, theme === 2 ? 0.16 : 0.34, d.length() + 0.08]);
        rail.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), d.normalize());
      }
      if (i % 3) continue;
      if (rolled) {
        // Behind the rail, with a foot plate; clear of the painted face.
        const s = track.sample((i / 230) * track.length, side * (c.width / 2 + 2.36)), post = box(decor, a.rail[1], [s.p.x, s.p.y + .4, s.p.z], [.24, .92, .34]);
        post.rotation.y = s.yaw;
        box(decor, a.rail[1], [s.p.x, s.p.y + .04, s.p.z], [.46, .1, .62]).rotation.y = s.yaw;
      } else box(decor, a.rail[1], [p0.x, p0.y + 0.43, p0.z], [0.38, 0.86, 0.38]);
    }
  // Kerbs: on the night track every other block is lit.
  const kerbLit = theme === 2 && !compatibility ? neon(0xf479bb, 1.02) : null;
  if (!compatibility) kerbs({ track, decor, mat, colours: [a.curb, 0xfff6e4], lit: kerbLit });
  else for (let i = 0; i < KERB_BLOCKS; i++)
    for (const side of [-1, 1]) {
      const [p, q] = [-.5, .5].map(end => track.sample((i + end) / KERB_BLOCKS * track.length, side * (c.width / 2 + .55)).p), long = p.distanceTo(q);
      box(decor, i % 2 ? 0xfff6e4 : a.curb, [(p.x + q.x) / 2, (p.y + q.y) / 2 + .1, (p.z + q.z) / 2], [1.05, .18, long])
        .rotation.set(-Math.asin((q.y - p.y) / long), Math.atan2(q.x - p.x, q.z - p.z), track.sample(i / KERB_BLOCKS * track.length).roll, "YXZ");
    }
  // Chevron boards sit beyond the outer rail and face approaching drivers.
  // Use the existing scenery batch and flat colours, including in software mode.
  let lastBoard = -Infinity;
  for (let d = 25; d < track.length - 20; d += 9) {
    const bend = track.curvature(d + 8);
    if (Math.abs(bend) < 0.015 || d - lastBoard < 19) continue;
    const side = Math.sign(bend), sample = track.sample(d, side * (c.width / 2 + 3.8));
    if (clearOf(sample.p.x, sample.p.z) < c.width / 2 + 2.7) continue;
    lastBoard = d;
    const board = new T.Group();
    board.position.copy(sample.p);
    board.rotation.y = sample.yaw;
    decor.add(board);
    box(board, 0x454d54, [0, 1.4, 0], [0.24, 2.8, 0.22]);
    box(board, 0xffe5a5, [0, 2.65, 0], [3.9, 1.55, 0.18]);
    box(board, 0x282e3b, [0, 2.65, -0.11], [3.73, 1.38, 0.08]);
    for (const x of [-1.12, 0, 1.12]) {
      for (const end of [-1, 1]) {
        const stroke = box(board, 0xffca53, [x, 2.65 + 0.24 * end, -0.18], [0.30, 0.81, 0.08]);
        stroke.rotation.z = side * end * 0.68;
      }
    }
  }
  const dashMat = theme === 2 && !compatibility ? neon(0xffdc93, 1.06) : theme === 1 ? 0xfff0dc : 0xeee6cf;
  for (let i = 0; i < 70; i++) {
    const s = track.sample((i / 70) * track.length);
    const dash = box(decor, dashMat, [s.p.x, s.p.y + 0.065, s.p.z], [0.24, 0.025, 3]);
    dash.rotation.set(-Math.asin(s.t.y), s.yaw, s.roll, "YXZ");
  }
  if (expedition) {
    const stage = {track,group:g,decor,moving,clearOf,rng,box,ball,cyl,mat,neon,staticBatch,compatibility};
    expeditionScenery(stage);
    expeditionLandmarks(stage);
  } else {
    const district = districtScenery({track,group:g,decor,moving,clearOf,rng:seeded(4201+track.index),
      box,ball,mat,neon,staticBatch,compatibility,springs:springCourse(track),landmark:districtLandmark,footing,shape,bamboo});
    for (let i = 0; i < 72; i++) {
      const d = (i / 72) * track.length;
      for (const side of [-1, 1]) {
        const s = track.sample(d, side * (c.width / 2 + 6 + rng() * 13)),
          tr = new T.Group();
        tr.position.copy(s.p);
        tr.position.y = groundAt ? Math.min(s.p.y, settle(s.p)) - .12 : s.p.y - 0.35;
        tr.scale.setScalar(0.8 + rng() * 0.6);
        if (theme === 5 && i % 3) {
          box(tr, 0x687d80, [0,2.85,0], [0.2,5.7,0.22]);
          box(tr, 0xe9cfa1, [0,5.72,0], [1.45,0.28,0.55]);
        } else tree(tr, theme, rng);
        // (No tree where the grandstand stands, right of the grid.)
        if (district.space(s.p,2.8) && clearOf(s.p.x,s.p.z)>track.width/2+4.2 &&
            theme!==2 && (theme!==7 || i%3===0) &&
            (!waterways.includes(side)||clearOf(s.p.x,s.p.z)>track.width/2+14.5)) {
          decor.add(tr);
          stand(s.p, (theme === 5 && i % 3 ? 1 : 3.1) * tr.scale.x);
        }
        if (compatibility && i % 2 === 0 && !waterways.includes(side)) {
          const fl = new T.Group();
          fl.position.copy(track.sample(d, side * (c.width / 2 + 2 + rng() * 3)).p);
          fl.scale.setScalar(1.2 + rng());
          flower(fl, rng, theme);
          decor.add(fl);
        }
      }
    }
    for (let i = 0; i < (theme===2 || theme===5 || theme===7 ? 0:18); i++) {
      // (The wide-skirted mounds start further out, behind the last trees.)
      const s = track.sample((i / 18) * track.length, (i % 2 ? 1 : -1) * ((compatibility ? 35 : 47) + rng() * 45)),
        size = [11 + rng() * 13, 8 + rng() * 12, 13 + rng() * 10], reach = Math.max(size[0], size[2]);
      if (clearOf(s.p.x, s.p.z) < (compatibility ? reach + 12 : reach * 1.27 + c.width / 2 + 11)) continue; // (it would sit on another stretch of road)
      if (!district.space(s.p,size[0]*(compatibility ? .82 : 1.12))) continue;
      if (compatibility) { ball(decor, a.hills, [s.p.x, -1, s.p.z], size); continue; }
      const at = [s.p.x, -2.4, s.p.z], grand = [size[0] * 1.35, size[1] * .92, size[2] * 1.35];
      shape(decor, theme === 1 ? pudding(i) : mound(i), theme === 1 ? 0xffffff : a.hills, at, grand, i * 1.7).castShadow = false;
      if (theme === 1) {
        const top = -2.4 + grand[1];
        shape(decor, puff(i), 0xfffaf0, [s.p.x, top + .5, s.p.z], [size[0] * .3, size[1] * .13 + .6, size[0] * .3], i).castShadow = false;
        ball(decor, 0xe2415f, [s.p.x, top + size[1] * .13 + 1.7, s.p.z], [1.3, 1.25, 1.3]).castShadow = false;
      }
    }
    if (!compatibility) planting({ track, decor, mat, shape, clearOf, space: district.space, shores: waterways, rng: seeded(5120 + track.index), stand });
    district.gates.forEach((distance, i) => {
      const s = track.sample(distance),
        arch = gate(theme, c.width, i);
      arch.position.copy(s.p);
      arch.position.y -= 0.3;
      arch.rotation.set(-Math.asin(s.t.y), s.yaw, s.roll,"YXZ");
      decor.add(arch);
      for (const side of [-1, 1]) stand(track.sample(distance, side * (c.width / 2 + GATE_FOOT)).p, 1.7);
    });
  }
  // Trackside lights (dusk and night): lanterns on posts, each with a halo.
  if (theme === 1 || theme === 2) {
    const halos = [],
      bulbs = theme === 1 ? [neon(0xffc66e, 1.9)] : [neon(0x4de3ff, 1.9), neon(0xff5fd0, 1.9)],
      post = theme === 1 ? 0xfff3df : 0x5560a8;
    for (let i = 0; i < 40; i++) {
      const side = i % 2 ? 1 : -1,
        s = track.sample(((i + 0.5) / 40) * track.length, side * (c.width / 2 + 3.3)),
        lamp = new T.Group();
      lamp.position.copy(s.p);
      lamp.rotation.y = s.yaw;
      cyl(lamp, post, [0, 2.3, 0], [0.09, 4.6, 0.09]);
      box(lamp, post, [side * 0.55, 4.5, 0], [1.1, 0.09, 0.09]);
      const bulb = ball(lamp, bulbs[i % bulbs.length], [side * 1.05, 4.2, 0], [0.34, 0.42, 0.34]);
      bulb.castShadow = false;
      decor.add(lamp);
      lamp.updateMatrixWorld(true);
      halos.push(...bulb.getWorldPosition(new T.Vector3()).toArray());
    }
    if (!compatibility) {
      const geo = new T.BufferGeometry();
      geo.setAttribute("position", new T.Float32BufferAttribute(halos, 3));
      const pts = new T.Points(
        geo,
        // (Small and faint: a large halo right beside the camera, on the
        // inside of a bend, washed out that whole side of the picture.)
        new T.PointsMaterial({ map: glowSprite(), color: new T.Color(theme === 1 ? 0xffb65e : 0x9a8cff).multiplyScalar(0.5), size: 2.4, transparent: true, blending: T.AdditiveBlending, depthWrite: false }),
      );
      pts.renderOrder = 3;
      g.add(pts);
    }
  }
  if (theme === 0) {
    // Hot-air balloons over the valley.
    const hues = [0xff6b6b, 0xffc94d, 0x4fc3c8, 0xa685f0, 0xff9a4d, 0x6fb7ff],
      cx = track.points.reduce((s, p) => s + p.x, 0) / track.points.length,
      cz = track.points.reduce((s, p) => s + p.z, 0) / track.points.length;
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2 + rng(),
        r = 250 + rng() * 150,
        b = new T.Group(),
        k = 1.5 + rng() * 1.2;
      b.position.set(cx + Math.cos(ang) * r, 55 + rng() * 80, cz + Math.sin(ang) * r);
      b.scale.setScalar(k);
      ball(b, hues[i % hues.length], [0, 0, 0], [5, 6, 5]);
      ball(b, 0xfffbf0, [0, -0.4, 0], [5.06, 1.3, 5.06]);
      cyl(b, hues[i % hues.length], [0, -5.6, 0], [1.6, 2.2, 1.6]);
      box(b, 0xb9895c, [0, -8.6, 0], [1.5, 1.2, 1.5]);
      decor.add(b);
    }
  } else if (theme === 2 && !compatibility) {
    // Crystals glowing by the roadside, and star lanterns floating above.
    const gems = [neon(0x6ff3ff, 1.5), neon(0xff7be0, 1.5), neon(0xb69bff, 1.5)],
      gem = new T.OctahedronGeometry(1, 0);
    for (let i = 0; i < 34; i++) {
      const s = track.sample(rng() * track.length, (rng() < 0.5 ? 1 : -1) * (c.width / 2 + 4.5 + rng() * 11)),
        m = new T.Mesh(gem, gems[i % 3]),
        k = 0.5 + rng() * 1.1;
      m.position.copy(s.p);
      m.position.y += k * 1.1;
      m.scale.set(k * 0.6, k * 1.7, k * 0.6);
      m.rotation.set(rng() * 0.5 - 0.25, rng() * 3, rng() * 0.5 - 0.25);
      decor.add(m);
    }
    const lantern = neon(0xffe39a, 1.6),
      starGeo = starMesh().geometry;
    for (let i = 0; i < 40; i++) {
      const s = track.sample(rng() * track.length, (rng() - 0.5) * 70),
        m = new T.Mesh(starGeo, lantern);
      m.scale.setScalar(2.2 + rng() * 2.2);
      m.position.copy(s.p);
      m.position.y += 16 + rng() * 26;
      m.rotation.set(rng(), rng() * 3, rng());
      decor.add(m);
    }
  }
  if (theme === 3) {
    // Snowmen along the road, and clusters of ice crystals.
    for (let i = 0; i < 8; i++) {
      const s = track.sample(((i + 0.3) / 8) * track.length, (i % 2 ? 1 : -1) * (c.width / 2 + 7 + rng() * 5)),
        sm = new T.Group();
      sm.position.copy(s.p);
      sm.rotation.y = s.yaw + (i % 2 ? -1 : 1) * 1.2;
      ball(sm, 0xf7fbff, [0, 0.9, 0], [1.1, 1, 1.1]);
      ball(sm, 0xf7fbff, [0, 2.2, 0], [0.8, 0.75, 0.8]);
      ball(sm, 0xf7fbff, [0, 3.2, 0], [0.55, 0.55, 0.55]);
      cone(sm, 0xff8a3d, [0, 3.2, 0.62], [0.1, 0.5, 0.1]).rotation.x = Math.PI / 2;
      for (const sd of [-1, 1]) ball(sm, 0x2a2f3a, [sd * 0.2, 3.38, 0.48], [0.07, 0.07, 0.05]);
      cyl(sm, 0x2a2f3a, [0, 3.85, 0], [0.42, 0.55, 0.42]);
      cyl(sm, 0x2a2f3a, [0, 3.6, 0], [0.62, 0.06, 0.62]);
      box(sm, [0xdc5236, 0x3d8fe0, 0xf3c24b][i % 3], [0, 2.75, 0.1], [1.1, 0.2, 0.9]);
      decor.add(sm);
    }
    const ice = compatibility ? mat(0xbfe6ff) : cached("iceArch", () => new T.MeshStandardMaterial({ color: 0xc4ecff, emissive: 0x2f7fb0, emissiveIntensity: 0.25, roughness: 0.12, metalness: 0.05 }));
    for (let i = 0; i < 26; i++) {
      const s = track.sample(rng() * track.length, (rng() < 0.5 ? 1 : -1) * (c.width / 2 + 5 + rng() * 12));
      for (let k = 0; k < 3; k++) {
        const h = 1 + rng() * 2.6,
          m = cone(decor, ice, [s.p.x + (rng() - 0.5) * 1.6, settle(s.p) + h * 0.4, s.p.z + (rng() - 0.5) * 1.6], [0.32 + rng() * 0.2, h, 0.32 + rng() * 0.2]);
        m.rotation.set((rng() - 0.5) * 0.6, rng() * 3, (rng() - 0.5) * 0.6);
      }
    }
  } else if (theme === 4) {
    // Hoodoos (stacked rock spires) and two pyramids on the horizon.
    for (let i = 0; i < 16; i++) {
      const s = track.sample(rng() * track.length, (rng() < 0.5 ? 1 : -1) * (c.width / 2 + 9 + rng() * 16)),
        h = 3 + rng() * 5;
      if (clearOf(s.p.x, s.p.z) < c.width / 2 + 7) continue; // (too near another stretch of road)
      let y = settle(s.p);
      if (!compatibility) {
        // Soft beds worn back between hard ones, under a cap that lasts.
        const beds = 4 + Math.floor(rng() * 2), wide = 1.5 + rng() * .5, step = h * 1.15 / beds;
        for (let k = 0; k <= beds; k++) {
          const last = k === beds, r = wide * (last ? 1.12 : 1 - .11 * k) * (k % 2 ? .82 : 1);
          shape(decor, boulder(i + k), [0xc4653a, 0xe09a5e, 0xd27a48, 0xeeb679][last ? 3 : k % 3], [s.p.x + (rng() - .5) * .22, y + step * (k + .22), s.p.z + (rng() - .5) * .22], [r, step * (last ? .62 : .78), r * .94], k * 1.9 + i);
        }
        stand(s.p, wide * 1.9);
        continue;
      }
      for (let k = 0; k < 3; k++) {
        const r = (1.6 - k * 0.35) * (0.8 + rng() * 0.4);
        ball(decor, [0xc4653a, 0xd5854c, 0xe0a067][k], [s.p.x, y + h * 0.18, s.p.z], [r, h * 0.2, r]);
        y += h * 0.33;
      }
    }
    const cx = track.points.reduce((sum, p) => sum + p.x, 0) / track.points.length,
      cz = track.points.reduce((sum, p) => sum + p.z, 0) / track.points.length;
    [[250, 0.8, 70], [300, 1.15, 46]].forEach(([r, ang, h]) => {
      // Courses of block, a shade apart, to the bright casing at the tip.
      const shell = new T.ConeGeometry(h * 1.1, h, 4, 13).toNonIndexed(), rows = shell.attributes.position, tones = new Float32Array(rows.count * 3), sand = new T.Color(0xe8bf84);
      shell.computeVertexNormals();
      for (let i = 0; i < rows.count; i += 3) {
        const v = Math.min(12, Math.floor(((rows.getY(i) + rows.getY(i + 1) + rows.getY(i + 2)) / 3 / h + .5) * 13)), k = v > 10 ? 1.16 : .9 + (v * 7 % 5) * .035 + v * .006;
        for (let j = 0; j < 3; j++) { tones[(i + j) * 3] = sand.r * k; tones[(i + j) * 3 + 1] = sand.g * k; tones[(i + j) * 3 + 2] = sand.b * k * .98; }
      }
      shell.setAttribute("color", new T.BufferAttribute(tones, 3));
      const py = new T.Mesh(shell, batchMaterial(.95));
      py.position.set(cx + Math.cos(ang) * r, h / 2 - 4, cz + Math.sin(ang) * r);
      py.rotation.y = Math.PI / 4;
      g.add(py);
    });
  }
  if (lake) {
    // Round the water: palms at the oasis, snowy rocks by the frozen lake.
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + rng() * 0.3,
        r = lake.r * (0.92 + rng() * 0.25),
        at = new T.Group();
      at.position.set(lake.x + Math.cos(a) * r, -1.2, lake.z + Math.sin(a) * r);
      if (theme === 4) {
        const lean = (rng() - 0.5) * 0.5;
        for (let k = 0; k < 6; k++) cyl(at, 0x9b7652, [lean * k * 0.25, 0.6 + k * 1.1, 0], [0.28 - k * 0.02, 1.15, 0.28 - k * 0.02]);
        if (!compatibility) {
          for (let k = 0; k < 3; k++) shape(at, spray(k), [0x5fae4a, 0x86c052, 0x4a9a4c][k], [lean * 1.5, 6.9 + k * .25, 0], [3.3 - k * .5, 2.6 + k * .5, 3.3 - k * .5], k * 1.1);
          for (let k = 0; k < 3; k++) ball(at, 0x8a5a3a, [lean * 1.5 + Math.cos(k * 2.1) * .34, 6.62, Math.sin(k * 2.1) * .34], [.26, .28, .26]);
        } else for (let k = 0; k < 6; k++) {
          const leaf = ball(at, [0x4f9a45, 0x5daa4e][k % 2], [lean * 1.5 + Math.cos((k / 6) * 6.28) * 1.4, 7.1, Math.sin((k / 6) * 6.28) * 1.4], [1.9, 0.18, 0.55]);
          leaf.rotation.y = -(k / 6) * 6.28;
          leaf.rotation.z = -0.35;
        }
      } else {
        ball(at, 0xf3f8fd, [0, 0.6, 0], [1.4 + rng(), 0.8, 1.2 + rng()]);
      }
      decor.add(at);
    }
  }
  startGantry(track, a, g, moving);
  if (!expedition) grandstand(g, decor, track, theme, moving);
  const air = AIR[theme] && !compatibility ? weather(AIR[theme]) : null;
  if (air) {
    g.add(air.mesh);
    moving.push(air);
  }
  if (theme !== 8) g.add(mountainRanges(track, a, seeded(177+track.index*137)));
  const sky = skyDome(theme, c.variant, c.id, a);
  g.add(sky);
  tourLandmark(decor, track);
  // What the "smooth" graphics setting leaves out: small plants and the soft
  // shade at the foot of things. (Weather decides for itself, air.js.)
  const dressing = [];
  if (!compatibility && marks.length) dressing.push(contactShade(marks, groundAt, new T.Color(a.ground ?? 0x445577).multiplyScalar(.2).lerp(new T.Color(a.sky.at(-1)[1]).multiplyScalar(.16), .45), theme === 2 ? .5 : .42));
  if (dressing.length) g.add(...dressing);
  const solid = staticBatch(decor);
  g.add(solid);
  dressing.push(...solid.children.filter(m => m.material === batchMaterial(FOLIAGE)));
  return { group: g, moving, sky, atmos: a, dressing };
}
// Item boxes share one material whose colour cycles through the rainbow,
// like Mario Kart's boxes; the edges glow in the complementary hue.
const boxGeo = new T.BoxGeometry(1.7, 1.7, 1.7),
  boxEdgesGeo = new T.EdgesGeometry(boxGeo),
  boxMat = new T.MeshStandardMaterial({
    color: 0xa6e4e8,
    emissive: 0x335a66,
    roughness: 0.12,
    metalness: 0.15,
    transparent: true,
    opacity: 0.78,
  }),
  boxEdgeMat = new T.LineBasicMaterial({ color: 0xf3ffff });
export function updateBoxShimmer(t) {
  boxMat.color.setHSL((t * 0.18) % 1, 0.75, 0.68);
  boxMat.emissive.setHSL((t * 0.18 + 0.08) % 1, 0.7, 0.18);
  boxEdgeMat.color.setHSL((t * 0.18 + 0.5) % 1, 0.9, 0.85);
}
// Pennant: a triangle trailing back from the antenna tip.
const pennantGeo = (() => {
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute([0, 0, 0, 0, -0.34, 0, 0, -0.17, -0.62], 3));
  g.computeVertexNormals();
  return g;
})();
// A bold "?" with a dark outline on every side of the box.
const boxFaceGeo = new T.PlaneGeometry(1.3, 1.3);
let boxFace = null;
function boxFaceMat() {
  if (!boxFace) {
    const tex = paintTexture(128, 128, (ctx, w, h) => {
      ctx.font = "900 112px system-ui, -apple-system, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      ctx.lineWidth = 14;
      ctx.strokeStyle = "#3a3f63";
      ctx.strokeText("?", w / 2, h / 2 + 6);
      ctx.fillStyle = "#ffffff";
      ctx.fillText("?", w / 2, h / 2 + 6);
    });
    boxFace = new T.MeshBasicMaterial({ map: tex, transparent: true, side: T.DoubleSide, depthWrite: false });
  }
  return boxFace;
}
// Merge a few geometries (each with its matrix, and an optional flat colour)
// into one indexed geometry.
function mergeParts(parts) {
  const pos = [],
    nor = [],
    uv = [],
    col = [],
    idx = [];
  let base = 0;
  for (const { geo, matrix, color } of parts) {
    const g = geo.clone().applyMatrix4(matrix),
      p = g.attributes.position,
      n = g.attributes.normal,
      u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
      uv.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0);
      if (color) col.push(color.r, color.g, color.b);
    }
    const index = g.index ? g.index.array : [...Array(p.count).keys()];
    for (const k of index) idx.push(k + base);
    base += p.count;
    g.dispose();
  }
  const out = new T.BufferGeometry();
  out.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
  out.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  if (col.length) out.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  out.setIndex(idx);
  return out;
}
const instanced = (geo, material, n) => {
  const m = new T.InstancedMesh(geo, material, n);
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  m.frustumCulled = false; // instances are spread round the whole track
  return m;
};
// All the item boxes of a race in two instanced meshes (rainbow cubes and
// their "?" cards): 2 draw calls instead of six per box.
let boxCardsGeo = null;
export function itemBoxField(n) {
  boxCardsGeo ||= mergeParts(
    [0, 1, 2, 3].map((i) => ({
      geo: boxFaceGeo,
      matrix: new T.Matrix4().makeRotationY((i * Math.PI) / 2).multiply(new T.Matrix4().makeTranslation(0, 0, 0.87)),
    })),
  );
  const cubes = instanced(boxGeo, boxMat, n),
    cards = instanced(boxCardsGeo, boxFaceMat(), n),
    group = new T.Group();
  group.add(cubes, cards);
  return {
    group,
    set(i, matrix) {
      cubes.setMatrixAt(i, matrix);
      cards.setMatrixAt(i, matrix);
    },
    commit() {
      cubes.instanceMatrix.needsUpdate = cards.instanceMatrix.needsUpdate = true;
    },
  };
}
// All the coins of a race in one instanced mesh (gold disc with a pale rim).
let coinGeo = null;
const coinMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.25 });
const coinShape = () => (coinGeo ||= mergeParts([
    {
      geo: new T.CylinderGeometry(0.43, 0.43, 0.12, 24),
      matrix: new T.Matrix4().makeRotationX(Math.PI / 2),
      color: new T.Color(0xf6c85a),
    },
    // A raised rim and the championship paw, struck on both faces.
    ...[1, -1].flatMap(side => {
      const face = new T.Matrix4().makeRotationY(side > 0 ? 0 : Math.PI);
      const on = (x, y, z) => face.clone().multiply(new T.Matrix4().makeTranslation(x, y, z));
      const pale = new T.Color(0xffeeb8);
      return [
        { geo: new T.TorusGeometry(0.35, 0.034, 4, 20), matrix: on(0, 0, 0.062), color: pale },
        { geo: new T.CircleGeometry(0.115, 9), matrix: on(0, -0.07, 0.068), color: pale },
        ...[[-0.155, 0.04], [-0.056, 0.135], [0.056, 0.135], [0.155, 0.04]].map(([x, y]) =>
          ({ geo: new T.CircleGeometry(0.048, 7), matrix: on(x, y, 0.068), color: pale })),
      ];
    }),
  ]));
export function coinField(n) {
  const mesh = instanced(coinShape(), coinMat, n);
  return {
    group: mesh,
    set: (i, matrix) => mesh.setMatrixAt(i, matrix),
    commit() {
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
export function makeItemBox() {
  const g = new T.Group();
  const m = new T.Mesh(boxGeo, boxMat);
  g.add(m);
  const edges = new T.LineSegments(boxEdgesGeo, boxEdgeMat);
  g.add(edges);
  for (let i = 0; i < 4; i++) {
    const face = new T.Mesh(boxFaceGeo, boxFaceMat());
    face.rotation.y = (i * Math.PI) / 2;
    face.position.set(Math.sin((i * Math.PI) / 2) * 0.87, 0, Math.cos((i * Math.PI) / 2) * 0.87);
    g.add(face);
  }
  return g;
}
export function makeCoin() {
  const g = new T.Group();
  g.add(new T.Mesh(coinShape(), coinMat));
  return g;
}
// Three peels folded open round a pale stump, dark at the tips.
function peelGeometry() {
  const parts = [], m = new T.Matrix4();
  const curve = new T.CatmullRomCurve3([[0, .47, .03], [0, .37, .3], [0, .15, .56], [0, .07, .74]].map(p => new T.Vector3(...p)));
  for (let i = 0; i < 3; i++) {
    const turn = new T.Matrix4().makeRotationY(i * Math.PI * 2 / 3);
    // Wide where the peel hangs from the stem, narrow at the end.
    const geo = new T.TubeGeometry(curve, 10, .15, 7, false), at = geo.attributes.position, v = new T.Vector3(), c = new T.Vector3();
    for (let k = 0; k < at.count; k++) {
      const u = Math.floor(k / 8) / 10, w = .55 + .75 * Math.sin(Math.PI * (.2 + u * .72));
      curve.getPointAt(u, c);
      v.fromBufferAttribute(at, k).sub(c);
      at.setXYZ(k, c.x + v.x * w * 1.25, c.y + v.y * w * .62, c.z + v.z * w * .62);
    }
    geo.computeVertexNormals();
    parts.push({ geo, matrix: turn, color: new T.Color(0xffcf3b) });
    parts.push({ geo: new T.SphereGeometry(.075, 8, 6), color: new T.Color(0x6d4a22),
      matrix: turn.clone().multiply(new T.Matrix4().makeTranslation(0, .07, .76)) });
  }
  parts.push({ geo: new T.ConeGeometry(.15, .36, 10), matrix: m.clone().makeTranslation(0, .56, 0), color: new T.Color(0xfff0be) });
  parts.push({ geo: new T.CylinderGeometry(.035, .055, .17, 7), matrix: m.clone().makeTranslation(0, .78, 0), color: new T.Color(0x7a5a2c) });
  return mergeParts(parts);
}
const itemPaint = () => cached("itemPaint", () => new T.MeshStandardMaterial({ vertexColors: true, roughness: .34, metalness: .06 }));
export function makeBanana() {
  const g = new T.Group(), peel = new T.Mesh(cached("peel", peelGeometry), itemPaint());
  peel.castShadow = true;
  g.add(peel);
  return g;
}
// Things that are thrown. Shapes and materials are made once and shared, so
// the second fireball of a race costs no more than drawing it.
const heat = (hex, gain, opacity = 1) => cached("heat" + hex + ":" + gain + ":" + opacity, () => new T.MeshBasicMaterial({
  color: new T.Color(hex).multiplyScalar(gain), transparent: opacity < 1, opacity, depthWrite: opacity === 1, toneMapped: false,
}));
// Flame tongues along +Y, fanned round a longer middle one.
function tongues(count, spread, length, radius) {
  const up = new T.Vector3(0, 1, 0), aim = new T.Vector3(), turn = new T.Quaternion();
  const part = (dir, r, h) => ({ geo: flameGeo, matrix: new T.Matrix4().compose(
    dir.clone().multiplyScalar(.04), turn.setFromUnitVectors(up, dir), new T.Vector3(r, h, r)) });
  const parts = [part(aim.set(0, 1, 0), radius, length)];
  for (let i = 0; i < count; i++) {
    const a = i * 2 * Math.PI / count;
    aim.set(Math.sin(a) * spread, 1, Math.cos(a) * spread).normalize();
    parts.push(part(aim, radius * .52, length * (i % 2 ? .62 : .8)));
  }
  return mergeParts(parts);
}
function halo(size, hex, opacity) {
  const s = new T.Sprite(cached("halo" + hex, () => new T.SpriteMaterial({
    map: glowMap(), color: hex, transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false,
  })));
  s.scale.setScalar(size);
  return s;
}
// A fireball with its flames blown back along the way it came.
export function makeFireball() {
  const g = new T.Group(), wake = new T.Group();
  const outer = new T.Mesh(cached("fireOuter", () => tongues(6, .34, 1.9, .54)), heat(0xff5a14, 1.05, .72)),
    inner = new T.Mesh(cached("fireInner", () => tongues(4, .26, 1.3, .43)), heat(0xffae2a, 1.12, .92)),
    core = new T.Mesh(sphere, heat(0xfff2bd, 1.25, .97));
  core.scale.setScalar(.33);
  // Seen from behind as well, the way its owner does: brightest in the middle.
  [outer, inner, core].forEach((m, i) => { m.renderOrder = 2 + i; });
  wake.rotation.x = -Math.PI / 2;
  wake.add(outer, inner);
  g.add(wake, core, halo(2.7, 0xff6a1c, .5));
  g.userData.fly = (t, yaw) => {
    g.rotation.y = yaw;
    outer.rotation.y = t * 6;
    inner.rotation.y = -t * 8;
    outer.scale.set(1, .92 + .13 * Math.sin(t * 31), 1);
    inner.scale.set(1, .9 + .16 * Math.sin(t * 43 + 1), 1);
  };
  return g;
}
// Dark rock with fire in its cracks. A few faces glow, the rest take light.
function moltenRock() {
  const ball = new T.IcosahedronGeometry(.92, 1), p = ball.attributes.position, rng = seeded(71);
  const bump = new Map(), v = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map(n => n.toFixed(3)).join();
    if (!bump.has(key)) bump.set(key, .8 + rng() * .36);
    v.fromBufferAttribute(p, i).multiplyScalar(bump.get(key));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  const cool = [], hot = [], tint = [], shade = new T.Color(), basalt = [0x6b4a45, 0x573a3b, 0x7d5347];
  for (let i = 0; i < p.count; i += 3) {
    const glows = i % 15 === 3 || i % 21 === 9;
    for (let k = 0; k < 3; k++) (glows ? hot : cool).push(p.getX(i + k), p.getY(i + k), p.getZ(i + k));
    if (!glows) for (let k = 0; k < 3; k++) shade.setHex(basalt[i / 3 % 3]).toArray(tint, tint.length);
  }
  const solid = xyz => {
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    geo.computeVertexNormals();
    return geo;
  };
  const rock = solid(cool);
  rock.setAttribute("color", new T.Float32BufferAttribute(tint, 3));
  return [rock, solid(hot)];
}
// A dashed ring that closes on its target, with four arrows pointing in.
function strikeRing() {
  const parts = [], flat = (geo, m = new T.Matrix4()) => parts.push({ geo, matrix: m });
  flat(new T.RingGeometry(.95, 1.04, 40));
  for (let i = 0; i < 4; i++) {
    const turn = new T.Matrix4().makeRotationZ(i * Math.PI / 2);
    flat(new T.RingGeometry(.72, .82, 10, 1, .32, .92), turn);
    flat(new T.CircleGeometry(.17, 3), turn.clone().multiply(new T.Matrix4().makeTranslation(1.24, 0, 0)).multiply(new T.Matrix4().makeRotationZ(Math.PI)));
  }
  return mergeParts(parts);
}
// Nova's meteor: the ring on the target and the burning rock above it.
export function makeMeteor() {
  const g = new T.Group(), rock = new T.Group(), trail = new T.Group();
  const ring = new T.Mesh(cached("strikeRing", strikeRing), cached("strikeInk", () => new T.MeshBasicMaterial({
    color: 0xff5436, transparent: true, opacity: .88, side: T.DoubleSide, depthWrite: false, toneMapped: false,
  })));
  if (!worldCache.has("meteorRock")) {
    const [stone, cracks] = moltenRock();
    cached("meteorRock", () => stone);
    cached("meteorCracks", () => cracks);
  }
  const stone = new T.Mesh(worldCache.get("meteorRock"), batchMaterial(.85)),
    cracks = new T.Mesh(worldCache.get("meteorCracks"), heat(0xffa030, 1.35));
  trail.add(
    new T.Mesh(cached("meteorOuter", () => tongues(7, .22, 5.4, .98)), heat(0xff4a16, 1, .62)),
    new T.Mesh(cached("meteorInner", () => tongues(4, .15, 3.4, .66)), heat(0xffb63a, 1.1, .8)),
  );
  trail.rotation.x = -.286; // back along the line it falls down
  ring.rotation.x = -Math.PI / 2;
  rock.add(trail, stone, cracks, halo(4.6, 0xff6a1c, .5));
  g.add(ring, rock);
  g.userData = { ring, rock, tumble(t) {
    stone.rotation.set(t * 3.1, t * 2.3, 0);
    cracks.rotation.copy(stone.rotation);
    ring.rotation.z = t * 1.8;
    trail.children[0].scale.y = .94 + .09 * Math.sin(t * 27);
    trail.children[1].scale.y = .92 + .12 * Math.sin(t * 39);
  } };
  return g;
}
// An empty kart for the garage thumbnails (no driver).
export function createShowroomKart(bodyId = "classic") {
  const g = new T.Group(),
    premium = bodyId !== "classic" ? buildBody(KARTS[bodyId]?.body || bodyId, KARTS[bodyId]?.trim) : null;
  if (premium) {
    g.add(premium.group);
    poseRig(premium.rig, 0);
  } else {
    const { model, wheels } = kartAsset("gold"), extra = classicRig();
    glossKenney(model);
    fitClassicRims(wheels);
    g.add(model, extra.group);
    poseRig(extra.rig, 0);
  }
  return g;
}
// Lock-on marker for an attack special: a red reticle with a pointer that
// hovers over the kart it would hit. Drawn over everything (no depth test)
// so it shows through scenery; the game turns it to face the camera.
export function makeTargetMark() {
  const red = new T.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: 0.95, side: T.DoubleSide, depthTest: false, depthWrite: false, toneMapped: false }),
    white = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, side: T.DoubleSide, depthTest: false, depthWrite: false, toneMapped: false }),
    g = new T.Group(),
    reticle = new T.Group();
  reticle.add(new T.Mesh(new T.RingGeometry(0.6, 0.78, 36), red), new T.Mesh(new T.RingGeometry(0.78, 0.86, 36), white));
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2,
      tick = new T.Mesh(new T.PlaneGeometry(0.13, 0.42), red);
    tick.position.set(Math.sin(a) * 1.02, Math.cos(a) * 1.02, 0);
    tick.rotation.z = -a;
    reticle.add(tick);
  }
  const pointer = new T.Mesh(new T.ConeGeometry(0.3, 0.5, 3), red);
  pointer.rotation.z = Math.PI; // points down at the kart
  pointer.position.y = -1.35;
  g.add(reticle, pointer);
  g.traverse((o) => (o.renderOrder = 20));
  g.userData = { reticle, pointer };
  g.visible = false;
  return g;
}
// The homing shell: seven plates on a low dome, a bright eye looking ahead and
// two little fins. It spins as it goes, so the plates have to read from above.
function shellGeometry() {
  const parts = [], add = (geo, color, position, scale = [1, 1, 1], normal = null) => {
    const turn = new T.Quaternion();
    if (normal) turn.setFromUnitVectors(new T.Vector3(0, 1, 0), normal);
    parts.push({ geo, color: new T.Color(color), matrix: new T.Matrix4().compose(new T.Vector3(...position), turn, new T.Vector3(...scale)) });
  };
  const dome = [];
  for (let i = 0; i <= 7; i++) dome.push(new T.Vector2(.6 * Math.cos(i * Math.PI / 14), .47 * Math.sin(i * Math.PI / 14)));
  add(new T.LatheGeometry(dome, 24), 0xa92530, [0, .15, 0]);
  const plate = new T.CylinderGeometry(.15, .215, .075, 6), normal = new T.Vector3();
  const lay = (tilt, turn, size) => {
    const r = .6 * Math.sin(tilt), y = .47 * Math.cos(tilt);
    normal.set(Math.sin(turn) * r / .36, y / .2209, Math.cos(turn) * r / .36).normalize();
    add(plate, 0xf2604c, [Math.sin(turn) * r, .15 + y, Math.cos(turn) * r], [size, 1, size], normal);
  };
  lay(0, 0, 1.12);
  for (let i = 0; i < 6; i++) lay(.86, i * Math.PI / 3, 1.06);
  parts.push({ geo: new T.TorusGeometry(.58, .092, 8, 28), color: new T.Color(0xfff1d2), matrix: new T.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, .14, 0) });
  add(new T.CylinderGeometry(.5, .4, .1, 18), 0xdfc79c, [0, .08, 0]);
  for (const side of [-1, 1]) {
    const fin = new T.Matrix4().makeRotationFromEuler(new T.Euler(-.5, side * .42, side * .3)).setPosition(side * .4, .36, -.55);
    parts.push({ geo: new T.BoxGeometry(.07, .3, .3), color: new T.Color(0x1f6f69), matrix: fin });
  }
  parts.push({ geo: new T.CylinderGeometry(.17, .19, .16, 12), color: new T.Color(0x24333d), matrix: new T.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, .2, .62) });
  return mergeParts(parts);
}
export function makeShell() {
  const g = new T.Group();
  const shell = new T.Mesh(cached("shell", shellGeometry), itemPaint());
  shell.castShadow = true;
  const eye = new T.Mesh(sphere, heat(0x7dffe0, 1.25));
  eye.scale.set(.12, .12, .07);
  eye.position.set(0, .2, .7);
  g.add(shell, eye);
  return g;
}
export function createLobby() {
  const g = new T.Group(), set = new T.Group();
  // The compatibility rasterizer drops triangles that straddle the near
  // plane. A single quad could lose the entire apron in a wide viewport.
  const tiles = compatibility ? 48 : 1;
  const floor = new T.Mesh(new T.PlaneGeometry(180, 106, tiles, tiles), mat(0x345953));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0,-.58,38);
  floor.receiveShadow = true;
  set.add(floor);
  const contact = compatibility ? null : tyreContact();
  if (contact) g.add(contact.plane);
  // The opaque painted deck also fits in the compatibility backdrop
  // cache. One reduced map replaces dozens of individual tick meshes.
  const drum = new T.Mesh(new T.CylinderGeometry(1,1,1,96), mat(0x27403e));
  drum.position.y = -.25;
  drum.scale.set(5.24,.50,4.22);
  set.add(drum, serviceDeck(compatibility));
  for (const x of [-6.6, 6.6]) box(set, 0xb9c7a9, [x,-.55,0], [.09,.02,32]);
  // The turntable faces the open paddock. Keep the centre clear at phone FOV.
  set.rotation.y = .55;
  box(set, 0x516868, [0,-.54,-10], [120,.04,9]);
  for(let i=-25; i<=25; i++){
    box(set, i%2 ? 0xffefcd : 0xdb543b, [i*1.35,-.46,-6.8], [1.35,.13,.64]);
    box(set, 0xfff1d9, [i*2,-.50,-11], [.9,.02,.085]);
    const x = i*1.7, stripe = i%3 === 0;
    box(set, stripe ? 0xffc468 : 0x3f8785, [x,-.1,-14], [1.68,.94,.44]);
    if (Math.abs(i) <= 12) {
      // Recessed handles and corner reflectors on the modular pit wall.
      box(set, stripe ? 0xc18241 : 0x266361, [x,.13,-13.766], [.46,.105,.042]);
      box(set, stripe ? 0xe09d51 : 0x327271, [x,-.4,-13.765], [1.65,.15,.045]);
      for (const side of [-1,1]) box(set,0xffebc1,[x+.67*side,.15,-13.755],[.115,.065,.06]);
    }
  }
  box(set, 0xefe8cb, [0,.48,-14], [86,.16,.6]);
  // Suspended triangular pennants along the pit canopy.
  for(let i=-18;i<=18;i++){
    const y=4.76 + .013*i*i;
    const pennant=cone(set,[0xff7844,0xffebbd,0x329a97,0xffbf42][(i+20)%4],
      [i*.9,y,-9],[.38,.77,.045]);
    pennant.rotation.z=Math.PI+.055*i;
    box(set,0xffedc4,[i*.9,y+.38,-9],[.94,.047,.05]).rotation.z=.029*i;
  }
  const apron = staticBatch(set,false);
  const view = paddockView({box,ball,cyl,cone,mat,windmill,staticBatch,seeded,simple:compatibility,apron,bamboo});
  g.add(apron,view.group);
  return { group:g,view,contact,apron };
}

// A single, unlit timing silhouette. It has no driver AI, name plate,
// shadows, audio, pick-ups or collision body. Only the recorded path moves it.
export function trialGhost() {
  const parts = [];
  const ink = 0x146483, mist = 0x7df5ff, edge = 0xe4ffff;
  const add = (geo, color, x, y, z, w, h, d, rz = 0) => {
    const matrix = new T.Matrix4().makeRotationZ(rz).scale(new T.Vector3(w, h, d));
    matrix.setPosition(x, y, z);
    parts.push({ geo, color: new T.Color(color), matrix });
  };
  add(unitBox, ink, 0,.37,0, 1.58,.32,2.56);
  add(scenerySphere, mist, 0,.59,.11, .9,.37,1.23);
  add(scenerySphere, mist, 0,1.39,-.09, .54,.54,.52);
  add(scenerySphere, ink, 0,1.45,-.08, .55,.19,.53);
  add(unitBox, edge, 0,1,-1.19, 2.08,.13,.36);
  for (const sign of [-1,1]) {
    add(unitBox, mist, .65*sign,.75,-1.17, .09,.51,.15);
    add(unitBox, edge, .41*sign,.54,-1.29, .55,.105,.06);
    add(unitBox, edge, .91*sign,.49,0, .13,.15,1.14);
    for (const z of [-.88,.88]) {
      add(cylinder, ink, sign*.94,.4,z, .39,.39,.39,Math.PI/2);
      add(cylinder, edge, sign*1.145,.4,z, .22,.04,.22,Math.PI/2);
    }
    add(unitBox, mist, .15*sign,2.42,0, .42,.13,.09, .65*sign);
  }
  const mesh = new T.Mesh(mergeParts(parts), new T.MeshBasicMaterial({
    vertexColors: true, transparent: true, opacity: .48, depthWrite: false, toneMapped: false,
  }));
  mesh.name = "time-trial-ghost";
  mesh.visible = false;
  return mesh;
}

// One instanced ribbon of small chevrons, sampled in distance space from
// the real demonstration run. Its direction follows the recorded lane, not
// just the road tangent. Short sections float above crests without clipping.
export function coachLine() {
  const geometry = mergeParts([-1, 1].map(side => ({
    geo: unitBox,
    matrix: new T.Matrix4().makeRotationY(-side * .95)
      .scale(new T.Vector3(.14,.035,.6)).setPosition(.23*side,0,0),
  })));
  const material = new T.MeshBasicMaterial({ color: 0x8ef3db, transparent: true, opacity: .82, depthWrite: false });
  const mesh = instanced(geometry, material, 14);
  mesh.name = "coach-line";
  const pose = new T.Object3D();
  let last = -1;
  return { mesh, update(race, trace) {
    const start = Math.floor(race.player.distance / 4) + 1;
    if (last === start) return;
    last = start;
    let n = 0;
    for (let i=0; i<14; i++) {
      const d = (start+i)*4;
      if (d >= race.track.length * race.laps) break;
      const t = trace.crossing(d);
      const frame = trace.pose(t);
      if (frame.lift > .15) continue;
      const road = race.track.sample(d, frame.lane);
      const forward = trace.pose(t+.09);
      const next = race.track.sample(forward.d, forward.lane);
      pose.position.copy(road.p);
      pose.position.y += .13;
      next.p.y += .13;
      pose.lookAt(next.p);
      pose.scale.setScalar(Math.max(.32, Math.min(1, (14-i)*.32)));
      pose.updateMatrix();
      mesh.setMatrixAt(n++, pose.matrix);
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
  } };
}
