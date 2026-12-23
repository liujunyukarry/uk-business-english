// Model data travels gzipped: a static host does not compress these files, and
// on a slow connection they are most of what the first visit waits for.
// Written by tools/pack-models.mjs, checked by tests/packed.test.js.
async function inflated(bytes) {
  // A server or a proxy on the way may have unpacked the file already.
  const [first, second] = new Uint8Array(bytes);
  if (first !== 0x1f || second !== 0x8b) return bytes;
  if (typeof DecompressionStream === "function") {
    try {
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
      return await new Response(stream).arrayBuffer();
    } catch (error) {
      console.warn("Browser gzip decoder failed, using the compatible decoder", error);
    }
  }
  const { gunzip } = await import("./inflate.js?v=ad3bf9af");
  return gunzip(new Uint8Array(bytes)).slice().buffer;
}

// What the page waits for, in bytes (tests/packed.test.js keeps the list true).
export const FILES = { "dog-rules18.mesh.gz": 968591, "kart-ooli.glb.gz": 67003, "kart-oobi.glb.gz": 73132, "kart-oodi.glb.gz": 65375, "kart-oozi.glb.gz": 70089, "kart-oopi.glb.gz": 70474 };

// A slow connection may take as long as it needs. Only silence ends a download.
async function download(file, cache, patience, arrived = () => {}) {
  const controller = new AbortController();
  let silence;
  const heard = () => { clearTimeout(silence); silence = setTimeout(() => controller.abort(), patience); };
  heard();
  try {
    const response = await fetch(new URL("./assets/packed/" + file, import.meta.url), { cache, signal: controller.signal });
    if (!response.ok) throw new Error("Model download returned HTTP " + response.status);
    const reader = response.body.getReader(), pieces = [];
    for (let size = 0; ;) {
      heard();
      const { done, value } = await reader.read();
      if (done) break;
      pieces.push(value);
      arrived(size += value.length);
    }
    return await new Response(new Blob(pieces)).arrayBuffer();
  } finally {
    clearTimeout(silence);
  }
}

// The page calls this while the rest of the code is still on its way (nothing
// in game.js runs before all of it has arrived): the models are the larger
// half of a first visit, and the two halves can share the connection.
// `report` hears how much of them is in, from 0 to 1.
const begun = new Map();
export function begin(report = () => {}) {
  const here = {}, all = Object.values(FILES).reduce((a, b) => a + b);
  for (const file of Object.keys(FILES)) {
    const bytes = download(file, "default", 20000, size => {
      here[file] = Math.min(size, FILES[file]);
      report(Object.values(here).reduce((a, b) => a + b) / all);
    });
    bytes.catch(() => {}); // loadPacked() deals with a failure
    begun.set(file, bytes);
  }
}

// Retry once with a fresh request after a dropped, stalled or corrupt
// download, then fail with a name the page can explain.
export async function loadPacked(file, read, what) {
  let cause;
  for (const again of [false, true]) {
    try {
      const bytes = await (again ? download(file, "reload", 40000) : begun.get(file) ?? download(file, "default", 20000));
      begun.delete(file);
      return await read(await inflated(bytes));
    } catch (error) {
      begun.delete(file);
      cause = error;
    }
  }
  const error = new Error("Could not load " + what, { cause });
  error.name = "ModelAssetError";
  throw error;
}

// Meshes as whole numbers: positions in units of 1e-5, exactly as they were
// sculpted, unit normals folded on to a square of 4095 steps, and indices
// counted back from the highest one so far. Neighbours are alike, so each
// value is stored as the step from the last one, low, middle and high bytes
// apart, which is what gzip packs best.
export const NORMAL = 2047;
const unzig = v => v & 1 ? -(v + 1) / 2 : v / 2;
export function unpackMeshes(buffer) {
  const bytes = new Uint8Array(buffer), size = bytes[0] | bytes[1] << 8, shapes = {};
  let at = 2 + size;
  const plane = (count, take) => {
    if (at + count * 3 > bytes.length) throw new Error("The model data is incomplete");
    for (let i = 0; i < count; i++) take(unzig(bytes[at + i] | bytes[at + count + i] << 8 | bytes[at + count * 2 + i] << 16), i);
    at += count * 3;
  };
  for (const [name, verts, count] of JSON.parse(new TextDecoder().decode(bytes.subarray(2, at)))) {
    const position = new Float32Array(verts * 3), normal = new Float32Array(verts * 3), index = new (verts > 65535 ? Uint32Array : Uint16Array)(count);
    let sum = 0;
    for (let k = 0; k < 3; k++) { sum = 0; plane(verts, (step, i) => { position[i * 3 + k] = (sum += step) / 1e5; }); }
    for (let k = 0; k < 2; k++) { sum = 0; plane(verts, (step, i) => { normal[i * 3 + k] = (sum += step) / NORMAL; }); }
    for (let i = 0; i < verts * 3; i += 3) {
      let x = normal[i], y = normal[i + 1];
      const z = 1 - Math.abs(x) - Math.abs(y);
      if (z < 0) { const u = x; x = (1 - Math.abs(y)) * (u < 0 ? -1 : 1); y = (1 - Math.abs(u)) * (y < 0 ? -1 : 1); }
      const length = Math.hypot(x, y, z);
      normal[i] = x / length; normal[i + 1] = y / length; normal[i + 2] = z / length;
    }
    let next = 0;
    plane(count, (back, i) => { const v = next - back; index[i] = v; if (v >= next) next = v + 1; });
    shapes[name] = { position, normal, index };
  }
  return shapes;
}
