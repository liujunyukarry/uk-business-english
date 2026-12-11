import * as T from "./vendor/three.module.js";
import { GLTFLoader } from "./vendor/loaders/GLTFLoader.js";
const loader = new GLTFLoader(),
  variants = ["ooli", "oobi", "oodi", "oozi", "oopi"];
// Fetch before parsing so a stalled body or a bad GLB gets one fresh
// request. Each car carries its own textures, resolved relative to its URL.
async function loadKart(name) {
  const url = new URL("./assets/karts/kart-" + name + ".glb", import.meta.url);
  let cause;
  for (const [cache, deadline] of [["default", 15000], ["reload", 45000]]) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), deadline);
    try {
      const response = await fetch(url, {cache, signal: controller.signal});
      if (!response.ok) throw new Error("Model download returned HTTP " + response.status);
      const gltf = await loader.parseAsync(await response.arrayBuffer(), new URL(".", url).href);
      return gltf.scene;
    } catch (error) {
      cause = error;
    } finally {
      clearTimeout(timeout);
    }
  }
  const error = new Error("Could not load the kart model", { cause });
  error.name = "ModelAssetError";
  throw error;
}
// A missing paint variant need not block every race. The replacement is
// visual only. Stats, saved selections and handling come from the race model.
const loaded = await Promise.allSettled(variants.map(loadKart));
// Nova and Milo are part of the first two GLBs. Never substitute a driver.
for (const i of [0, 1]) if (loaded[i].status === "rejected") throw loaded[i].reason;
const spare = loaded[0];
const scenes = loaded.map(result => result.status === "fulfilled" ? result.value : spare.value);

export function kartAsset(kind) {
  const index = { gold: 0, white: 1, dora: 2, mario: 3, bunny: 4, bear: 1, nova: 0, milo: 1 }[kind] ?? 0;
  const model = scenes[index].clone(true),
    wheels = [];
  model.scale.setScalar(2.05);
  const character = model.getObjectByName("character"),
    nativeDriver = ["nova", "milo"].includes(kind) ? character : null;
  if (!nativeDriver) character.removeFromParent();
  const wheelMeshes = [];
  model.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      o.geometry.userData.shared = true;
      if (o.name.startsWith("wheel-")) wheelMeshes.push(o);
    }
  });
  for (const wheel of wheelMeshes) {
    const parent = wheel.parent,
      pivot = new T.Group();
    pivot.position.copy(wheel.position);
    wheel.position.set(0, 0, 0);
    parent.add(pivot);
    pivot.add(wheel);
    wheels.push({ pivot, mesh: wheel, front: wheel.name.includes("front") });
  }
  return { model, wheels, nativeDriver };
}
