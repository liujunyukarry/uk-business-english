import test from "node:test";
import assert from "node:assert/strict";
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
