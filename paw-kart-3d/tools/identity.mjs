// Sets who signs commits in this clone: node tools/identity.mjs (npm run identity)
// A fresh clone starts with whatever name and mailbox the machine has. The
// public identity is read from the project's own history, so no address is
// written in any file. Only this clone's settings change.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../", import.meta.url));
const NAME = "ljy";
const git = (...args) => {
  try {
    return execFileSync("git", ["-C", ROOT, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
};
const stop = (why) => {
  console.error(why);
  process.exit(1);
};

if (!git("rev-parse", "--git-dir")) stop("Not a git checkout.");
const mail = git("log", "--all", "-1", "--format=%ae", "--extended-regexp", `--author=^${NAME} <[^>]+@users[.]noreply[.]github[.]com>$`);
if (!mail) stop(`No earlier commit by ${NAME} here. Fetch the full history first: git fetch --unshallow origin`);
git("config", "--local", "user.name", NAME);
git("config", "--local", "user.email", mail);

// Environment variables win over the settings, so look at what git will really use.
for (const who of ["GIT_AUTHOR_IDENT", "GIT_COMMITTER_IDENT"])
  if (!git("var", who).startsWith(`${NAME} <${mail}>`))
    stop(`${who.replace("_IDENT", "_NAME")} or ${who.replace("_IDENT", "_EMAIL")} is set in the environment and overrides this. Unset it, then run again.`);
console.log(`Commits in this clone are signed by ${NAME} with the GitHub no-reply address.`);
