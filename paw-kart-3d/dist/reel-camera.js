// The camera follows the recorded lane. When the two cars are close enough
// for a pass, ease the view towards both and let the trailing car enter
// below the selected car rather than passing straight through the lens.
import { SPRING } from "./race.js?v=cece38c6";
import { Vector3, Euler } from "./vendor/three.module.js";

const clamp = (a, x, b) => Math.max(a, Math.min(b, x));
export function airborne(p) {
  return Math.max(p.lift,
    p.jump > 0 ? Math.sin((1 - p.jump / 1.6) * Math.PI) * 2.6 : 0,
    p.rescue > 0 ? Math.sin(p.rescue / 1.1 * Math.PI) * 2 : 0);
}

export function frameRun(camera, track, focus, rival, { width, height, top, bottom }) {
  const tall = height > width;
  const gap = rival ? rival.distance - focus.distance : 100;
  const proximity = clamp(0, (14 - Math.abs(gap)) / 10, 1);
  const weight = proximity * proximity * (3 - 2 * proximity);
  const across = rival ? (rival.lane - focus.lane) * weight : 0;
  const side = focus.lane + across * .32;
  const half = track.width / 2 - 1.5;
  const back = (tall ? 10.4 : 8.6) + Math.max(0, -gap) * weight * .89;
  const lane = clamp(-half, side, half);
  const a = track.sample(focus.distance, side);
  const eye = track.sample(focus.distance - back, lane).p;
  const lift = airborne(focus);
  eye.y = Math.max(eye.y, a.p.y - 1) + (tall ? 5.35 : 4.2) + lift * .35 + weight * 1.05;
  const aim = a.p;
  aim.y += 1.18 + lift * .65;
  const clear = Math.max(90, bottom - top), centre = top + clear * .535;
  // Aim within the usable strip between the two control panels, including
  // asymmetrical cutouts and the bottom home indicator on landscape phones.
  const dist = eye.distanceTo(aim);
  let focal = Math.min(height * (tall ? .76 : .97), dist * clear / 7.1, dist * width / (6.8 + Math.abs(across)));
  camera.position.copy(eye);
  camera.lookAt(aim);
  camera.updateMatrixWorld();
  let offsetX = 0, offsetY = 0;
  if (weight > 0) {
    // Two cars abreast on a bank can be far apart in screen space even
    // when their track distances agree. Fit their projected silhouettes
    // before applying the asymmetric safe-area offset.
    const bounds = rider => {
      const v = track.sample(rider.distance, rider.lane).p;
      v.y += 1.25 + airborne(rider);
      v.applyMatrix4(camera.matrixWorldInverse);
      const depth = Math.max(3.4, -v.z);
      return { x: v.x / depth, y: -v.y / depth, r: 1.95 / depth };
    };
    const p = bounds(focus), q = bounds(rival);
    const left = Math.min(p.x-p.r, q.x-q.r), right = Math.max(p.x+p.r, q.x+q.r),
      high = Math.min(p.y-p.r, q.y-q.r), low = Math.max(p.y+p.r, q.y+q.r);
    const fit = Math.min(focal, width * .92 / (right - left), clear * .84 / (low - high));
    focal += weight * (fit - focal);
    offsetX = (left + right) * .5 * weight;
    offsetY = (high + low) * .5 * weight;
  }
  camera.fov = clamp(44, Math.atan(height * .5 / focal) * 360 / Math.PI, 105);
  focal = height * .5 / Math.tan(camera.fov * Math.PI / 360);
  camera.setViewOffset(width, height, offsetX * focal, height * .5 - centre + offsetY * focal, width, height);
  return aim;
}

const ramp = (a, b, x) => {
  const t = clamp(0, (x - a) / (b - a), 1);
  return t * t * (3 - 2 * t);
};
// The hoop is judged against the middle of the kart, ANCHOR above its wheels.
// Its drawn centre sits at that same height on the road's own normal.
const ANCHOR = 1.2;

// One jump, seen along the road. The lens drops behind the kart, lines up
// with the middle of the hoop so an error to either side reads true, then
// follows the kart through it. Everything here depends on the pose alone:
// dragging backwards gives the same picture as playing forwards.
export function frameJump(camera, track, kart, jump, { width, height, top, bottom }) {
  const tall = height > width, { plate } = jump;
  const back = tall ? 9.8 : 8.4;
  const past = kart.distance - jump.distance, lens = past - back;
  const toHoop = SPRING.gate - lens;
  const line = ramp(-6, 12, past) * (1 - ramp(1.5, 17, lens - SPRING.gate));
  const half = track.width / 2 - 1.5, lift = airborne(kart);
  const mix = (a, b, t) => a + (b - a) * t;
  const eye = track.sample(kart.distance - back, mix(clamp(-half, kart.lane, half), plate.target, line)).p;
  const aim = track.sample(kart.distance, kart.lane).p;
  eye.y = Math.max(eye.y, mix(aim.y - 1, eye.y, line)) + mix((tall ? 5.1 : 4) + lift * .35, 3.42, line);
  aim.y += ANCHOR + lift * .8;
  // Keep both the kart and the whole hoop in the strip between the panels.
  const pair = ramp(-46, -12, past) * ramp(4.4, 8, toHoop);
  const hoop = track.sample(jump.distance + SPRING.gate, plate.target).p;
  hoop.y += SPRING.aim + ANCHOR;
  const clear = Math.max(90, bottom - top), centre = top + clear * .52;
  const look = aim.clone().lerp(hoop, pair * .35);
  const dist = eye.distanceTo(aim);
  let focal = Math.min(height * (tall ? .76 : .97), dist * clear / 7.1, dist * width / 6.8);
  camera.position.copy(eye);
  camera.lookAt(look);
  camera.updateMatrixWorld();
  const disc = (at, size) => {
    const v = at.clone().applyMatrix4(camera.matrixWorldInverse), depth = Math.max(3, -v.z);
    return { x: v.x / depth, y: -v.y / depth, r: size / depth };
  };
  // (The paw on top of the hoop needs a little more room than the rim.)
  const k = disc(aim, 2.15), h = disc(hoop, plate.radius + 1);
  const left = mix(k.x - k.r, Math.min(k.x - k.r, h.x - h.r), pair), right = mix(k.x + k.r, Math.max(k.x + k.r, h.x + h.r), pair),
    high = mix(k.y - k.r, Math.min(k.y - k.r, h.y - h.r * 1.13), pair), low = mix(k.y + k.r, Math.max(k.y + k.r, h.y + h.r), pair);
  focal = mix(focal, Math.min(focal * 1.25, width * .9 / (right - left), clear * .9 / (low - high)), pair);
  camera.fov = clamp(34, Math.atan(height * .5 / focal) * 360 / Math.PI, 105);
  focal = height * .5 / Math.tan(camera.fov * Math.PI / 360);
  camera.setViewOffset(width, height, (left + right) * .5 * focal, height * .5 - centre + (high + low) * .5 * focal, width, height);
  camera.updateMatrixWorld();
  return aim;
}

const point = new Vector3(), tilt = new Euler();
// Where the judged zone and the crossing fall on the screen. Offsets are in
// the plane of the hoop, the same two numbers the physics compared.
export function hoopMarks(camera, track, jump, { width, height }) {
  const { plate } = jump, at = track.sample(jump.distance + SPRING.gate, plate.target);
  tilt.set(-Math.asin(at.t.y), at.yaw, at.roll, "YXZ");
  const place = (side, up) => {
    // Body -x is the driver's right, which is where lanes grow.
    point.set(-side, SPRING.aim + ANCHOR + up, 0).applyEuler(tilt).add(at.p);
    const depth = -point.clone().applyMatrix4(camera.matrixWorldInverse).z;
    point.project(camera);
    return { x: (1 + point.x) * width * .5, y: (1 - point.y) * height * .5, depth };
  };
  const centre = place(0, 0);
  if (centre.depth < 1.6) return null;
  const rim = [];
  for (let i = 0; i < 40; i++) {
    const a = i * Math.PI / 20;
    rim.push(place(Math.cos(a) * plate.radius, Math.sin(a) * plate.radius));
  }
  return { centre, rim, hit: jump.gate && place(jump.gate.lane - plate.target, jump.gate.height - SPRING.aim) };
}
