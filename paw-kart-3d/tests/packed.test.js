// The small copies the game downloads must hold the same models as the originals.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { begin, FILES, loadPacked, unpackMeshes } from "../dist/packed.js";
import { packMeshes } from "../tools/pack-models.mjs";
import { gunzip } from "../dist/inflate.js";

const at = p => new URL("../dist/assets/" + p, import.meta.url);
const exact = b => new Uint8Array(b).slice().buffer;
const source = JSON.parse(gunzipSync(readFileSync(at("packed/dog-rules18.json.gz"))));

test("the packed characters keep every vertex and face of the sculptures", () => {
  const gz = readFileSync(at("packed/dog-rules18.mesh.gz")), shapes = unpackMeshes(exact(gunzipSync(gz)));
  assert.deepEqual(Object.keys(shapes), Object.keys(source));
  for (const [name, a] of Object.entries(source)) {
    const b = shapes[name];
    assert.deepEqual([b.position.length, b.normal.length, b.index.length], [a.position.length, a.normal.length, a.index.length], name);
    assert.ok(a.position.every((v, i) => Math.fround(v) === b.position[i]), name + ": positions to the last bit");
    assert.ok(a.index.every((v, i) => v === b.index[i]), name + ": faces");
    let worst = 0;
    for (let i = 0; i < a.normal.length; i += 3) {
      const [x, y, z] = a.normal.slice(i, i + 3), l = Math.hypot(x, y, z);
      worst = Math.max(worst, Math.hypot(x / l - b.normal[i], y / l - b.normal[i + 1], z / l - b.normal[i + 2]));
    }
    assert.ok(worst < 1.2e-3, `${name}: a normal turned by ${(worst * 57.3).toFixed(3)} degrees`);
  }
  assert.ok(gz.length < 1.0e6, "the first visit waits for this file");
  // Phones without a built-in gzip decoder read the same bytes.
  assert.equal(Buffer.compare(Buffer.from(gunzip(new Uint8Array(gz))), gunzipSync(gz)), 0);
});

test("the packed karts are the original files", () => {
  const names = readdirSync(at("karts/")).filter(f => f.endsWith(".glb"));
  assert.equal(names.length, 5);
  for (const name of names) assert.equal(Buffer.compare(gunzipSync(readFileSync(at("packed/" + name + ".gz"))), readFileSync(at("karts/" + name))), 0, name);
});

test("a cut-off or empty mesh file is refused, never half drawn", () => {
  const small = { tetra: { position: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1], normal: [-1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, -1], index: [0, 1, 2, 0, 2, 3, 0, 3, 1, 1, 3, 2] } };
  const bytes = packMeshes(small), back = unpackMeshes(exact(bytes)).tetra;
  assert.deepEqual([...back.position], small.tetra.position);
  assert.deepEqual([...back.index], small.tetra.index);
  back.normal.forEach((v, i) => assert.ok(Math.abs(v - small.tetra.normal[i]) < 1e-3));
  for (const n of [0, 1, 12, bytes.length >> 1, bytes.length - 1]) assert.throws(() => unpackMeshes(exact(bytes.slice(0, n))), undefined, n + " bytes");
});

// The kart on the loading screen drives by these numbers.
test("downloads report how far they are, and only silence starts one again", async t => {
  const names = readdirSync(at("packed/")).filter(f => /^(kart-.*\.glb|.*\.mesh)\.gz$/.test(f)).sort();
  assert.deepEqual(Object.keys(FILES).sort(), names);
  for (const name of names) assert.equal(FILES[name], readFileSync(at("packed/" + name)).length, name + ": run tools/pack-models.mjs and correct FILES");

  t.mock.timers.enable({ apis: ["setTimeout"] });
  const settle = async () => { for (let i = 0; i < 60; i++) await new Promise(r => setImmediate(r)); };
  // A slow line: every file comes in five pieces, nine seconds apart. One line goes dead half way.
  const asked = [], lines = [], dead = "kart-oozi.glb.gz";
  t.mock.method(globalThis, "fetch", async (url, { signal }) => {
    const name = String(url).split("/").pop(), data = new Uint8Array(readFileSync(at("packed/" + name))), step = Math.ceil(data.length / 5);
    const again = asked.includes(name);
    asked.push(name);
    let sent = 0;
    return new Response(new ReadableStream({ start(line) {
      signal.addEventListener("abort", () => { try { line.error(signal.reason); } catch {} });
      const send = () => {
        if (signal.aborted || sent >= data.length || (name === dead && !again && sent > data.length / 2)) return;
        line.enqueue(data.slice(sent, sent += step));
        if (sent >= data.length) line.close();
      };
      lines.push(send);
      send();
    } }));
  });
  const heard = [];
  begin(share => heard.push(share));
  const files = names.map(name => loadPacked(name, async bytes => bytes.byteLength, name));
  await settle();
  for (let i = 0; i < 12; i++) { t.mock.timers.tick(9000); for (const send of lines) send(); await settle(); }
  const sizes = await Promise.all(files);
  names.forEach((name, i) => assert.equal(sizes[i], gunzipSync(readFileSync(at("packed/" + name))).length, name));
  assert.deepEqual(asked.filter((name, i) => asked.indexOf(name) !== i), [dead], "36 seconds of steady trickle are no reason to give up");
  assert.ok(heard.length >= 28 && heard.every((share, i) => share <= 1 && share >= (heard[i - 1] ?? 0)), "never backwards");
  assert.ok(heard[0] < .2 && heard.at(-1) > .95);
});

// GitHub Pages sends these files as they are. Another host, or a proxy on the
// way, may label them as compressed, and then the browser has unpacked them
// before the game sees the first byte.
test("a model opens packed or already unpacked, and a wrong page in its place is asked for again", async t => {
  const names = Object.keys(FILES), plain = Object.fromEntries(names.map(name => [name, gunzipSync(readFileSync(at("packed/" + name)))]));
  for (const name of names) assert.notDeepEqual([...plain[name].subarray(0, 2)], [0x1f, 0x8b], name + ": would be unpacked twice");
  let answers = [], asked = [];
  t.mock.method(globalThis, "fetch", async (url, { cache }) => { asked.push(cache); return new Response(answers.shift()); });
  for (const name of names) {
    answers = [plain[name]];
    assert.equal(Buffer.compare(await loadPacked(name, async bytes => Buffer.from(bytes), name), plain[name]), 0, name);
  }
  assert.deepEqual(asked, names.map(() => "default"), "each at the first attempt");

  // The sign-in page of a hotel network answers every address with itself.
  const mesh = "dog-rules18.mesh.gz", page = "<!doctype html><title>Sign in</title>" + " ".repeat(9000);
  const dogs = () => loadPacked(mesh, async bytes => Object.keys(unpackMeshes(bytes)), "characters");
  asked = [];
  answers = [page, readFileSync(at("packed/" + mesh))];
  assert.deepEqual(await dogs(), Object.keys(source));
  assert.deepEqual(asked, ["default", "reload"], "the second time past the browser's own copy");
  answers = [page, page];
  await assert.rejects(dogs(), { name: "ModelAssetError" });
  answers = ["", ""];
  await assert.rejects(dogs(), { name: "ModelAssetError" });
  assert.equal(asked.length, 6);
});
