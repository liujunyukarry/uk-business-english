// Stamp every local module and the stylesheet with a content hash:
//   import ... from "./art.js?v=1a2b3c4d"
// Run `npm run stamp` after changing anything in dist/ (npm test fails when
// the stamp is stale). Why: static hosts such as GitHub Pages let browsers
// cache files for minutes; without versioned URLs a reload right after an
// update can mix old and new modules and fail to load. Music and WebGL previews are also versioned.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { join, posix } from "node:path";

export const DIST = fileURLToPath(new URL("../dist/", import.meta.url));
const version = JSON.parse(readFileSync(join(DIST, "../package.json"), "utf8")).version;
const LOCAL = /((?:from\s*|import\s*\(\s*)["'])\.\/((?!vendor\/)[\w-]+\.js)(\?v=[\w]+)?(["'])/g;
const STYLE = /(href=["'])(style\.css)(\?v=[\w]+)?(["'])/g;
const META = /\s*<meta name="paw-(?:build|version)" content="[\w.-]*">/g;
const PRELOAD = /(\/\* every module \*\/ \[)[^\]]*(\])/g;

export const sources = () => [
  "index.html",
  "style.css",
  ...readdirSync(DIST)
    .filter((f) => f.endsWith(".js"))
    .sort(),
];
// The content with every stamp removed: what the hash is computed from.
export const normalise = (text) =>
  text.replace(LOCAL, "$1./$2$4").replace(STYLE, "$1$2$4").replace(META, "").replace(PRELOAD, "$1$2");
// game.js and everything it imports, directly or not. Listed in the page, the
// modules download side by side; found by reading one another they would take a
// round trip per level of imports, which is felt on a phone far from the server.
// (inflate.js is only for browsers without a gzip decoder: a dynamic import.)
export function modules() {
  const found = ["game.js"];
  for (const file of found)
    for (const [, path] of readFileSync(join(DIST, file), "utf8").matchAll(/^\s*(?:import|export)\b[^;"']*?["'](\.{1,2}\/[^"'?]+\.js)(?:\?[^"']*)?["']|^\s*\}\s*from\s*["'](\.{1,2}\/[^"'?]+\.js)(?:\?[^"']*)?["']/gm)) {
      const next = posix.join(posix.dirname(file), path);
      if (!found.includes(next)) found.push(next);
    }
  // packed.js leads: as soon as it is here it asks for the models.
  return found.sort((a, b) => (b === "packed.js") - (a === "packed.js"));
}
export function buildId() {
  const h = createHash("sha256").update("version " + version + "\n");
  for (const f of sources()) h.update(f + "\n" + normalise(readFileSync(join(DIST, f), "utf8")) + "\n");
  for (const dir of ["assets/audio", "assets/garage", "assets/courses", "assets/lines"]) {
    for (const file of readdirSync(join(DIST, dir)).filter(f => /\.(mp3|webp|json)$/.test(f)).sort()) {
      h.update(dir + "/" + file + "\n");
      h.update(readFileSync(join(DIST, dir, file)));
    }
  }
  return h.digest("hex").slice(0, 8);
}
export function stamp(id = buildId()) {
  for (const f of sources()) {
    const path = join(DIST, f),
      before = readFileSync(path, "utf8");
    let after = normalise(before)
      .replace(LOCAL, `$1./$2?v=${id}$4`)
      .replace(STYLE, `$1$2?v=${id}$4`);
    if (f === "index.html") after = after
      .replace(/(<meta charset="utf-8">)/, `$1<meta name="paw-build" content="${id}"><meta name="paw-version" content="${version}">`)
      .replace(PRELOAD, (_, open, close) => open + modules().map(m => `"${m}${m.startsWith("vendor/") ? "" : "?v=" + id}"`).join(",") + close);
    if (after !== before) writeFileSync(path, after);
  }
  return id;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) console.log("build " + stamp());
