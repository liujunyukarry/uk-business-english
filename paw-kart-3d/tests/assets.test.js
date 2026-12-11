import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { DIST } from "../tools/stamp.mjs";
import { CHARACTERS, KARTS, TRACKS } from "../dist/race.js";

test("every driver, body and track ships its own render", () => {
  for (const [dir, ids] of [
    ["garage", [...CHARACTERS.map(c => c.id), ...Object.keys(KARTS)]],
    ["courses", TRACKS.map((_, i) => i)],
  ]) {
    const renders = ids.map(id => {
      const buf = readFileSync(join(DIST, "assets", dir, id + ".webp"));
      assert.equal(buf.toString("ascii", 8, 12), "WEBP");
      assert.equal(buf.length, buf.readUInt32LE(4) + 8);
      return buf.toString("base64");
    });
    assert.equal(new Set(renders).size, ids.length);
  }
});

test("all interchangeable kart bodies contain a driver, four wheels and embedded textures", () => {
  const path = join(DIST, "assets/karts");
  const models = readdirSync(path).filter(f => f.endsWith(".glb"));
  assert.equal(models.length, 5);
  for (const name of models) {
    const data = readFileSync(join(path, name));
    assert.equal(data.toString("ascii", 0, 4), "glTF");
    assert.equal(data.readUInt32LE(8), data.length);
    const gltf = JSON.parse(data.toString("utf8", 20, 20 + data.readUInt32LE(12)));
    assert(gltf.nodes.some(n => n.name === "character"), name);
    assert.equal(gltf.nodes.filter(n => n.name?.startsWith("wheel-")).length, 4, name);
    assert(gltf.images.length && gltf.images.every(i => Number.isInteger(i.bufferView)), name);
  }
});
