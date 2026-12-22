// The published build must load as one consistent version: every local
// module URL carries the same, current content stamp (see tools/stamp.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { Script } from "node:vm";
import { DIST, buildId, sources } from "../tools/stamp.mjs";

test("every local import and the stylesheet carry the current build stamp", () => {
  const id = buildId(),
    stale = [];
  for (const f of sources()) {
    const text = readFileSync(join(DIST, f), "utf8");
    for (const m of text.matchAll(/(?:from\s*|import\s*\(\s*)["']\.\/((?!vendor\/)[\w-]+\.js)(\?v=[\w]+)?["']/g))
      if (m[2] !== "?v=" + id) stale.push(`${f}: ./${m[1]}${m[2] || ""}`);
    for (const m of text.matchAll(/href=["']style\.css(\?v=[\w]+)?["']/g))
      if (m[1] !== "?v=" + id) stale.push(`${f}: style.css${m[1] || ""}`);
  }
  assert.deepEqual(stale, [], `run "npm run stamp" (build ${id})`);
  assert.match(readFileSync(join(DIST, "index.html"), "utf8"), new RegExp(`<meta name="paw-build" content="${id}">`));
});

test("the version shown in the pause menu and diagnostics comes from the package", () => {
  const version = JSON.parse(readFileSync(join(DIST, "../package.json"), "utf8")).version;
  const index = readFileSync(join(DIST, "index.html"), "utf8");
  assert.deepEqual(index.match(/<meta name="paw-version"[^>]*>/g), ['<meta name="paw-version" content="' + version + '">']);
});

test("the page asks for every module at once, by the exact address its importer uses", () => {
  const id = buildId(), found = ["game.js"];
  for (const file of found) {
    // Imports that only run on demand are fetched on demand.
    const text = readFileSync(join(DIST, file), "utf8").replace(/import\s*\(\s*["'][^"']+["']\s*\)/g, "");
    for (const [, path, query = ""] of text.matchAll(/(?:from|import)\s*["'](\.{1,2}\/[^"'?]+\.js)(\?[^"']*)?["']/g)) {
      const next = join(file, "..", path);
      assert.equal(query, next.startsWith("vendor") ? "" : "?v=" + id, `${file} imports ${path}`);
      if (!found.includes(next)) found.push(next);
    }
  }
  const [, list] = readFileSync(join(DIST, "index.html"), "utf8").match(/\/\* every module \*\/ (\[[^\]]*\])/), links = JSON.parse(list);
  assert.deepEqual([...links].sort(), found.map(f => f + (f.startsWith("vendor") ? "" : "?v=" + id)).sort(), 'run "npm run stamp"');
  assert(!links.some(l => /inflate|steering-practice/.test(l)), "rarely needed modules wait until they are");
});

// Reload the page while a module stands at a top-level "await" and WebKit, the
// engine of every iPhone browser, can resume it in a document that is gone,
// round and round, until the tab is killed. Waiting belongs in functions.
test("no module waits at its top level", () => {
  // Imports and exports taken out, the rest must be allowed inside a class
  // static block, the one place where only an outermost "await" is an error.
  const parse = source => new Script("class Module { static {\n" + source
    .replace(/(^|[;\n])\s*import\s*(?:[\w$\s{},*]+?\bfrom\s*)?["'][^"'\n]+["']/g, "$1")
    .replace(/(^|[;\n}])\s*export\s*(?:\{[^}]*\}|\*)(?:\s*from\s*["'][^"'\n]+["'])?/g, "$1")
    .replace(/(^|[;\n}])\s*export\s+(?:default\s+)?/g, "$1")
    .replaceAll("import.meta", "({})") + "\n} }");
  assert.throws(() => parse('import { a } from "./a.js";\nexport const b = await a();'), SyntaxError);
  assert.throws(() => parse("await (0, 1);"), SyntaxError);
  parse('export { a } from "./a.js"; export const b = async () => { await import("./c.js"); };');
  const files = readdirSync(DIST, { recursive: true }).filter(f => f.endsWith(".js"));
  assert(files.length > 40);
  for (const file of files) assert.doesNotThrow(() => parse(readFileSync(join(DIST, file), "utf8")), file);
});
