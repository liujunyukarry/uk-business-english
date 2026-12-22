import * as T from "./vendor/three.module.js";
import { GLTFLoader } from "./vendor/loaders/GLTFLoader.js";
import { loadPacked } from "./packed.js?v=cece38c6";
const loader = new GLTFLoader(),
  variants = ["ooli", "oobi", "oodi", "oozi", "oopi"];
// The whole file is fetched before parsing, so a stalled body or a bad GLB
// gets one fresh request (packed.js). Each car carries its own textures.
const loadKart = name => loadPacked("kart-" + name + ".glb.gz", async glb => (await loader.parseAsync(glb, "")).scene, "the kart model");
// A missing paint variant need not block every race. The replacement is
// visual only. Stats, saved selections and handling come from the race model.
let scenes;
export const kartsReady = Promise.allSettled(variants.map(loadKart)).then(loaded => {
  // Nova and Milo are part of the first two GLBs. Never substitute a driver.
  for (const i of [0, 1]) if (loaded[i].status === "rejected") throw loaded[i].reason;
  scenes = loaded.map(result => result.status === "fulfilled" ? result.value : loaded[0].value);
});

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
