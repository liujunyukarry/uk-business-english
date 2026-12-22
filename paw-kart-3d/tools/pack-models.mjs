// Write the small, gzipped copies of the character and kart models that the
// game downloads. The originals stay next to them, untouched:
//   assets/packed/dog-rules18.json.gz  ->  assets/packed/dog-rules18.mesh.gz
//   assets/karts/kart-*.glb            ->  assets/packed/kart-*.glb.gz
// Run after changing an original: node tools/pack-models.mjs
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { gunzipSync, gzipSync } from "node:zlib";
import { NORMAL } from "../dist/packed.js";

// The layout is described, and read back, in dist/packed.js.
const zigzag = v => v < 0 ? -v * 2 - 1 : v * 2, steps = values => values.map((v, i) => v - (i ? values[i - 1] : 0));
export function packMeshes(shapes) {
  const names = Object.keys(shapes), out = [];
  const planes = values => { for (const shift of [0, 8, 16]) for (const v of values) out.push(zigzag(v) >>> shift & 255); };
  const head = new TextEncoder().encode(JSON.stringify(names.map(n => [n, shapes[n].position.length / 3, shapes[n].index.length])));
  out.push(head.length & 255, head.length >> 8, ...head);
  for (const n of names) {
    const { position, normal, index } = shapes[n], verts = position.length / 3;
    for (let k = 0; k < 3; k++) planes(steps(Array.from({ length: verts }, (_, i) => Math.round(position[i * 3 + k] * 1e5))));
    const flat = Array.from({ length: verts }, (_, i) => {
      const [x, y, z] = normal.slice(i * 3, i * 3 + 3), s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1, u = x / s, v = y / s;
      return (z >= 0 ? [u, v] : [(1 - Math.abs(v)) * (u < 0 ? -1 : 1), (1 - Math.abs(u)) * (v < 0 ? -1 : 1)]).map(w => Math.round(w * NORMAL));
    });
    for (let k = 0; k < 2; k++) planes(steps(flat.map(f => f[k])));
    let next = 0;
    planes(index.map(i => { const back = next - i; next = Math.max(next, i + 1); return back; }));
  }
  return Uint8Array.from(out);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const at = p => new URL("../dist/assets/" + p, import.meta.url);
  const save = (name, before, data) => {
    const gz = gzipSync(data, { level: 9 });
    writeFileSync(at("packed/" + name), gz);
    console.log(name, before, "->", gz.length);
  };
  const archive = readFileSync(at("packed/dog-rules18.json.gz"));
  save("dog-rules18.mesh.gz", archive.length, packMeshes(JSON.parse(gunzipSync(archive))));
  for (const file of readdirSync(at("karts/")).filter(f => f.endsWith(".glb")).sort()) {
    const glb = readFileSync(at("karts/" + file));
    save(file + ".gz", glb.length, glb);
  }
}
