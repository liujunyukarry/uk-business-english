import test from "node:test";
import assert from "node:assert/strict";
import * as T from "../dist/vendor/three.module.js";
import { SoftwareRenderer } from "../dist/software-renderer.js";

test("compatibility renderer keeps vertex paint and per-instance tints", t => {
  const width = 21;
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
