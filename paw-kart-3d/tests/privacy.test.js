// Privacy guard: nothing personal ships in this folder. The checks are
// generic patterns only (no personal value is written here): e-mail
// addresses, phone numbers, access tokens and keys, absolute home-directory
// paths, links to personal sites or accounts, ids of private projects and
// chats, and photo metadata in images. Git signs every commit with a name and
// an address too, so the identity in use is checked before anything is pushed.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, extname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
// Third-party code and binary model data are not ours to scan. The tool
// folders may exist on a developer's machine; the last test keeps them out of git.
const PRIVATE_DIRS = [".openai", ".claude", ".codex", ".sites-runtime"];
const SKIP = new Set(["node_modules", ".git", "vendor", "packed", ...PRIVATE_DIRS]);
const TEXT = new Set([".js", ".mjs", ".html", ".css", ".md", ".json", ".txt", ".svg"]);
const files = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else files.push(path);
  }
})(ROOT);

// Owners of third-party repositories credited in docs/ASSET_PROVENANCE.md.
const CREDITED = new Set(["mrdoob", "Jolomolokolo", "KenneyNL"]);
const RULES = [
  ["e-mail address", /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g],
  ["phone number", /(?<![\d.])(\+?86[- ]?)?1[3-9]\d[- ]?\d{4}[- ]?\d{4}(?!\d|\.\d)/g],
  ["access token or key", /\b(ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|xox[abp]-[A-Za-z0-9-]{10,})|-----BEGIN [A-Z ]*PRIVATE KEY-----/g],
  ["home-directory path", /(\/Users\/[^/\s"'`]+\/|\/home\/[a-z][^/\s"'`]*\/|[A-Z]:\\Users\\)/g],
  ["personal site link", /[a-z0-9-]+\.(github\.io|chatgpt\.site|vercel\.app|netlify\.app)\b/gi],
  ["private project or chat id", /\b(appgprj|session)_[A-Za-z0-9]{16,}/g],
];

test("every privacy rule catches a made-up sample", () => {
  // Joined at run time, or this file would report itself.
  const samples = {
    "e-mail address": [["someone", "mail.example.org"].join("@")],
    "phone number": ["138" + "12345678", "+86 138" + "12345678.", "138-" + "1234-" + "5678"],
    "access token or key": ["ghp_" + "a".repeat(36)],
    "home-directory path": ["/Users" + "/someone/", "/home" + "/someone/"],
    "personal site link": ["someone." + "chatgpt.site"],
    "private project or chat id": ["appgprj_" + "0".repeat(32), "session_" + "A1".repeat(12)],
  };
  assert.deepEqual(Object.keys(samples), RULES.map(([what]) => what));
  for (const [what, re] of RULES)
    for (const text of samples[what]) assert.ok(text.match(re), `${what}: missed a sample`);
});

test("no personal details in source, tests, tools or docs", () => {
  const found = [];
  for (const file of files) {
    if (!TEXT.has(extname(file)) || file.endsWith("package-lock.json")) continue;
    const text = readFileSync(file, "utf8"),
      where = relative(ROOT, file);
    for (const [what, re] of RULES)
      for (const m of text.matchAll(re)) found.push(`${where}: ${what} "${m[0]}"`);
    for (const m of text.matchAll(/github\.com\/([A-Za-z0-9-]+)/g))
      if (!CREDITED.has(m[1])) found.push(`${where}: account link "${m[0]}"`);
  }
  assert.deepEqual(found, []);
});

test("images and videos carry no camera, location or author metadata", () => {
  const found = [];
  for (const file of files) {
    const ext = extname(file).toLowerCase(),
      where = relative(ROOT, file);
    if (ext === ".jpg" || ext === ".jpeg") {
      const b = readFileSync(file);
      // An APP1 segment starting "Exif" (camera, GPS, author fields).
      for (let i = 2; i + 10 < b.length && b[i] === 0xff; ) {
        const marker = b[i + 1],
          size = b.readUInt16BE(i + 2);
        if (marker === 0xe1 && b.toString("latin1", i + 4, i + 8) === "Exif") found.push(where + ": EXIF block");
        if (marker === 0xda) break; // image data starts
        i += 2 + size;
      }
    } else if (ext === ".png") {
      const b = readFileSync(file);
      for (let i = 8; i + 8 < b.length; ) {
        const len = b.readUInt32BE(i),
          type = b.toString("latin1", i + 4, i + 8);
        if (["eXIf", "tEXt", "iTXt", "zTXt"].includes(type)) found.push(`${where}: ${type} chunk`);
        i += 12 + len;
      }
    } else if (ext === ".mp4" || ext === ".mov") {
      const text = readFileSync(file).toString("latin1");
      for (const tag of ["©xyz", "©ART", "©aut", "com.apple.quicktime.location"])
        if (text.includes(tag)) found.push(`${where}: ${JSON.stringify(tag)} tag`);
    }
  }
  assert.deepEqual(found, []);
});

const git = (...args) => {
  try {
    return execFileSync("git", ["-C", ROOT, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null; // no git, not a checkout, or nothing set
  }
};

test("git signs as the project and publishes no private tool folder", (t) => {
  const tracked = git("ls-files");
  if (!tracked) return t.skip("not a git checkout");
  assert.deepEqual(
    tracked.split("\n").filter((path) => path.split("/").some((part) => PRIVATE_DIRS.includes(part))),
    [],
    "tool folders hold account ids: keep them out of git",
  );
  // Counted, never printed: a test log can be shared as well. `git var` is what
  // git will really use, environment variables included.
  const published = /^ljy <[^>]+@users\.noreply\.github\.com>/;
  const wrong = (list) => (list ?? "").split("\n").filter((who) => !published.test(who)).length;
  assert.equal(
    wrong(git("var", "GIT_AUTHOR_IDENT")) + wrong(git("var", "GIT_COMMITTER_IDENT")),
    0,
    "the next commit would publish another name or mailbox; run: npm run identity",
  );
  const waiting = git("log", "--format=%an <%ae>%n%cn <%ce>", "origin/main..HEAD");
  assert.equal(
    waiting ? wrong(waiting) : 0,
    0,
    "commits waiting to be pushed carry another name or mailbox; run: npm run identity, then make them again",
  );
});
