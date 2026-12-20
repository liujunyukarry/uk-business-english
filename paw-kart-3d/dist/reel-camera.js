// The camera follows the recorded lane. When the two cars are close enough
// for a pass, ease the view towards both and let the trailing car enter
// below the selected car rather than passing straight through the lens.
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
