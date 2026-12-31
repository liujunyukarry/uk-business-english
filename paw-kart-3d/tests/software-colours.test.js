import test from "node:test";
import assert from "node:assert/strict";
import { kartContact } from "../dist/boost-fx.js";
import * as T from "../dist/vendor/three.module.js";
import { SoftwareRenderer } from "../dist/software-renderer.js";

function fixture(t, width) {
  const canvas = {
    getContext: () => ({
      createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }),
      putImageData() {},
    }),
  };
  t.mock.method(globalThis.performance, "now", () => 1000);
  const previous = globalThis.document;
  globalThis.document = { documentElement: { dataset: {} } };
  t.after(() => {
    if (previous) globalThis.document = previous;
    else delete globalThis.document;
  });
  const renderer = new SoftwareRenderer(canvas);
  renderer.setPixelRatio(1);
  renderer.setSize(width, width);
  const scene = new T.Scene();
  scene.background = new T.Color(0);
  const camera = new T.PerspectiveCamera(50, 1, 0.1, 10);
  camera.position.z = 2;
  return { renderer, scene, camera };
}

test("compatibility renderer keeps vertex paint and per-instance tints", t => {
  const width = 21;
  const { renderer, scene, camera } = fixture(t, width);
  const geometry = new T.PlaneGeometry(1, 1);
  const paint = Array.from({ length: 4 }, () => [1, 0.5, 0]).flat();
  geometry.setAttribute("color", new T.Float32BufferAttribute(paint, 3));
  const mesh = new T.InstancedMesh(geometry, new T.MeshBasicMaterial({ vertexColors: true }), 1);
  scene.add(mesh);
  const pixel = () => {
    renderer.last = 0;
    renderer.render(scene, camera);
    const offset = (10 * width + 10) * 4;
    return [...renderer.frame.data.slice(offset, offset + 3)];
  };
  assert.deepEqual(pixel(), [255, 186, 0]);
  mesh.setColorAt(0, new T.Color(0, 1, 1));
  assert.deepEqual(pixel(), [0, 186, 0]);
});

test("static pit pixels retain depth and invalidate on theme, preview, resize and race", t => {
  const { renderer, scene, camera } = fixture(t, 25);
  const tile = (z, size, color) => {
    const mesh = new T.Mesh(new T.PlaneGeometry(size, size), new T.MeshBasicMaterial({ color }));
    mesh.position.z = z;
    scene.add(mesh);
    return mesh;
  };
  const wall = tile(0, 1.4, 0xff0000);
  const body = tile(.3, .8, 0x00ff00);
  const layers = [wall];
  const pixel = backdrop => {
    renderer.last = 0;
    renderer.render(scene, camera, backdrop);
    const offset = (12 * 25 + 12) * 4;
    return [...renderer.frame.data.slice(offset, offset + 3)];
  };
  assert.deepEqual(pixel(layers), [0, 255, 0]);
  const cache = renderer.deckCache;
  const painted = t.mock.method(wall.matrixWorld, "determinant");
  body.position.z = -.3;
  assert.deepEqual(pixel(layers), [255, 0, 0], "the moving object is now behind the wall");
  assert.equal(painted.mock.callCount(), 0, "no second rasterization");
  camera.zoom = 1.06;
  camera.updateProjectionMatrix();
  assert.deepEqual(pixel(layers), [255, 0, 0]);
  assert.equal(painted.mock.callCount(), 1, "lens changes update the cached pixels");
  wall.material.color.set(0x0000ff);
  assert.deepEqual(pixel([wall]), [0, 0, 255], "the new theme repaints its sky");
  assert.equal(cache, renderer.deckCache, "theme updates reuse the two existing buffers");
  pixel();
  assert.equal(renderer.deckCache, null, "nothing left in race mode");
  pixel(layers);
  renderer.setSize(25, 27);
  assert.equal(renderer.deckCache, null);
});

test("the race panorama turns with the camera, wraps at west and stays behind the track", t => {
  const { renderer, scene, camera } = fixture(t, 49);
  const dome = new T.Group();
  const data = new Uint32Array(64 * 8);
  for (let i = 0; i < data.length; i++) data[i] = 0xff000000 | ((i >> 6) * 32 << 8) | (i % 64);
  dome.userData.panorama = { width: 64, height: 8, low: -40, high: 40, data };
  scene.add(dome);
  const pixel = (x, y = 24) => renderer.rgba[y * 49 + x] & 0xffff;
  const turn = angle => {
    camera.rotation.y = angle;
    renderer.last = 0;
    renderer.render(scene, camera);
  };
  turn(0);
  assert.ok(Math.abs(pixel(24) % 64 - 48) <= 1);
  assert.ok(pixel(24, 0) < pixel(24, 48));
  assert.equal(pixel(24) >> 8, 112, "horizon interpolates between latitudes");
  turn(Math.PI / 2);
  assert.ok(pixel(20) % 64 < 3 && pixel(28) % 64 > 60);
  assert.ok(Math.abs((pixel(24) & 255) - 32) < 1, "interpolate across the wrap");
  const wall = new T.Mesh(new T.PlaneGeometry(.2, .2), new T.MeshBasicMaterial({ color: 0xffffff }));
  scene.add(wall);
  turn(0);
  assert.equal(pixel(24), 0xffff);
  assert.notEqual(pixel(18), 0xffff);
  dome.visible = false;
  turn(0);
  assert.equal(pixel(18), 0);
});

test("road and terrain repeat past the first tile with independent wrapping and flipY", t => {
  const { renderer, scene, camera } = fixture(t, 17);
  const map = new T.Texture({ width: 2, height: 2 });
  map.userData.cpuPixels = { width: 2, height: 2,
    data: new Uint8ClampedArray([10,0,0,255, 20,0,0,255, 30,0,0,255, 40,0,0,255]) };
  const plane = new T.PlaneGeometry(1, 1);
  for (let i = 0; i < 4; i++) plane.attributes.uv.setXY(i, -.25, 125.25);
  scene.add(new T.Mesh(plane, new T.MeshBasicMaterial({ map })));
  const read = () => {
    renderer.last = 0;
    renderer.render(scene, camera);
    return renderer.frame.data[(8 * 17 + 8) * 4];
  };
  assert.equal(read(), 10);
  map.wrapT = T.RepeatWrapping;
  assert.equal(read(), 30);
  map.wrapS = T.RepeatWrapping;
  assert.equal(read(), 40);
  map.flipY = false;
  assert.equal(read(), 20);
});

test("wheel contact follows the mounts, with a second channel behind the nozzles", () => {
  const body = new T.Group();
  const where = (x, z) => {
    const pivot = new T.Group();
    pivot.position.set(x, .4, z);
    body.add(pivot);
    return pivot;
  };
  const shadow = kartContact([{ mesh: where(1.08, .98) }], [{ nozzle: where(.65, -1.5) }]);
  const { data, width, height } = shadow.material.map.image;
  const sample = (x, z, channel) => data[4 * (Math.floor((2-z) * height/6) * width + Math.floor((x+2)*width/4)) + channel];
  assert.ok(sample(1.08,.98,0) > 240);
  assert.ok(sample(-1.08,.98,0) < 50);
  assert.ok(sample(.65,-2,1) > 180);
  assert.equal(sample(.65,1,1), 0);
  assert.equal(sample(.65,-3.99,1), 0);
  assert.equal(shadow.geometry.index.count, 6);
  assert.equal(shadow.material.depthWrite, false);
});

test("road contact only affects existing ground, regardless of scene order", t => {
  const { renderer, scene, camera } = fixture(t, 41);
  const nozzle = new T.Group();
  nozzle.position.z = -1;
  const shadow = kartContact([], [{ nozzle }]);
  scene.add(shadow);
  camera.position.set(0, 5, 0);
  camera.rotation.x = -Math.PI / 2;
  const paint = (size, level) => {
    const plane = new T.Mesh(new T.PlaneGeometry(size, size), new T.MeshBasicMaterial({ color: 0xffffff }));
    plane.position.y = level;
    plane.rotation.x = -Math.PI / 2;
    scene.add(plane);
  };
  const render = () => {
    renderer.last = 0;
    renderer.render(scene, camera);
  };
  const sample = (row, channel = 0) => renderer.frame.data[(row * 41 + 20)*4 + channel];
  render();
  assert.equal(sample(20), 0);
  paint(6, 0);
  render();
  assert.ok(sample(20) > 120 && sample(20) < 190);
  const depth = renderer.depth[20 * 41 + 20];
  paint(.55,.5);
  shadow.material.userData.contact.tint.value.set(0x00ffff);
  shadow.material.userData.contact.power.value = 1;
  render();
  assert.ok(sample(5) < sample(5, 1));
  assert.equal(sample(20), 255);
  assert.ok(renderer.depth[20 * 41 + 20] < depth);
  shadow.material.opacity = 0;
  render();
  assert.equal(sample(5), 255);
});

test("a translucent exhaust keeps its soft edge, centre seam and foreground occlusion", t => {
  const { renderer, scene, camera } = fixture(t, 33);
  const map = new T.DataTexture(new Uint8Array([255,255,255,128]), 1, 1);
  map.userData.cpuPixels = map.image;
  const mat = new T.MeshBasicMaterial({ map, color: 0xff0000, transparent: true, opacity: .4, depthWrite: false });
  mat.userData.plume = true;
  const jet = new T.Mesh(new T.PlaneGeometry(1, 1), mat);
  scene.add(jet);
  const centre = () => {
    renderer.last = 0;
    renderer.render(scene, camera);
    return [...renderer.frame.data.slice(544*4, 544*4+3)];
  };
  assert.deepEqual(centre(), [51,0,0]);
  const panel = new T.Mesh(new T.PlaneGeometry(.5, .5), new T.MeshBasicMaterial({ color: 0x00ff00 }));
  panel.position.z = .4;
  scene.add(panel);
  assert.deepEqual(centre(), [0,255,0]);
  panel.position.z = -.4;
  assert.deepEqual(centre(), [51,204,0]);
});
