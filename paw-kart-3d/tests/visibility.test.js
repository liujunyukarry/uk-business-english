import test from "node:test";
import assert from "node:assert/strict";
import { Object3D, PerspectiveCamera } from "../dist/vendor/three.module.js";
import { Race } from "../dist/race.js";
import { KartView, rivalOpacity, easeOpacity, masked, RearRadar } from "../dist/visibility.js";

test("the rear bumper clears the controls through a bend without hiding overtakes", () => {
  for (const [w, h] of [[320, 568], [375, 667], [390, 844], [412, 915], [568, 320], [844, 390], [1366, 768]]) {
    const tall = w < h, camera = new PerspectiveCamera(tall ? 76 : 59, w / h, .1, 600);
    camera.position.set(0, tall ? 5.3 : 3.25, tall ? 9.6 : 7.1);
    camera.lookAt(0, tall ? 1 : 1.25, tall ? -13 : -7);
    camera.rotateZ(.02);
    camera.updateMatrixWorld();
    const p = new Object3D(), r = new Object3D(), a = new KartView().read(camera, p), b = new KartView();
    for (const lane of [-1.55, 0, 1.55]) {
      let last = 1;
      for (let i = -40; i <= 50; i++) {
        const gap = i / 10;
        r.position.set(lane, 0, gap);
        const opacity = rivalOpacity(a, b.read(camera, r), gap, true);
        if (gap <= 1.25) assert.equal(opacity, 1);
        if (gap > 4.55) assert.ok(opacity < .07, w + "x" + h);
        assert.ok(opacity <= last + .001 && last - opacity < .08, "smooth approach at " + gap);
        last = opacity;
      }
    }
    r.position.set(1, 0, 4);
    b.read(camera, r);
    const height = b.halfH;
    r.scale.setScalar(.7);
    assert.ok(b.read(camera, r).halfH < height * .75, "lightning changes the projected footprint");
    r.position.z = 50;
    assert.equal(rivalOpacity(a, b.read(camera, r), 50, true), 1, "no stale projection behind the camera");
  }
});

test("star port replay: a wide lower corner obstruction used to pass both origin checks", () => {
  const player = { x: 173.3/375, y: 408.9/667, depth: 11.14, distance: 11.78, halfW: .13, halfH: .047 };
  const other = { x: 281.4/375, y: 530.1/667, depth: 5.96, distance: 7.57, halfW: .23, halfH: .13 };
  assert.equal(rivalOpacity(player, other, 4.83, true), 0);
  assert.equal(rivalOpacity(player, other, 4.83, false), 1, "keep the starting grid visible");
  assert.equal(rivalOpacity(player, other, -2, true), 1, "leader on the inside of a bend");
  assert.equal(rivalOpacity(player, { ...other, y: .22 }, 4.83, true), 1, "airborne above the driver");
  assert.equal(rivalOpacity(player, { ...other, distance: 1.8 }, 4.83, false), 0, "camera passing through a kart");
});

test("visibility eases at the same rate on 30–120 Hz screens and stays put on pause", () => {
  let opacity;
  for (const hz of [30, 60, 90, 120]) {
    let a = 1;
    for (let i = 0; i < hz / 5; i++) a = easeOpacity(a, 0, 1 / hz);
    assert.ok(a < .04);
    assert.equal(easeOpacity(a, 1, 0), a);
    opacity ??= a;
    assert.ok(Math.abs(opacity - a) < 1e-8);
    for (let i = 0; i < hz / 5; i++) a = easeOpacity(a, 1, 1 / hz);
    assert.ok(a > .92);
  }
  let was = false;
  const visible = [.51, .44, .39, .45, .52, .5, .57, .49].map(a => !(was = masked(was, a)));
  assert.deepEqual(visible, [true, true, false, false, false, false, true, true]);
});

test("rear radar follows the driver across the lap line and highlights closing speed only", () => {
  const r = new Race(), step = 1 / 60, radar = new RearRadar();
  const p = r.player, length = r.track.length;
  r.phase = "racing";
  p.distance = 1;
  p.previous = p.distance - 30 * step;
  const place = (n, gap, side, gain = 0) => {
    const o = r.racers[n];
    o.distance = length + p.distance - gap;
    o.previous = o.distance - (30 + gain) * step;
    o.lane = p.lane + side;
  };
  for (let i = 1; i < r.racers.length; i++) place(i, 45, 0);
  place(4, 6, -2, 9);
  place(3, 9, 2, -8);
  place(2, 4, 0);
  place(1, 20, 2, 5);
  const read = () => radar.update(r, step).map(t => [t.o.id, t.side, t.left, t.closing]);
  assert.deepEqual(read(), [[2,"tail",false,false],[4,"left",true,true],[3,"right",false,false]]);
  place(4, 3, .2, 3);
  assert.deepEqual(read()[0], [4, "tail", true, true], "still pinned left after a change of order");
  place(4, 3, .6, 0);
  assert.deepEqual(read()[0], [4, "tail", true, false]);
  place(4, 3, 1, 0);
  assert.deepEqual(read()[0], [4, "right", false, false]);
  r.racers[2].rescue = 1;
  r.racers[3].finish = 40;
  place(4, -1, 1);
  assert.deepEqual(read(), [[1,"right",false,false]]);
  p.finish = 41;
  assert.deepEqual(read(), []);
});
