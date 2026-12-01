// Puts this checkout's themes into a yasp checkout so one build of yasp can render them:
// the built-in themes, each changed theme (built in for the run, if it isn't already), and the
// version of each changed theme before this pull request as `<id>-was`, for before/after
// screenshots.
//
// yasp can't compile in a theme with files in assets/ yet (fonts and images arrive with
// installing, rollout step 5), so those are left out of rendering; the checks still run.
//
// Usage: node prepare.mjs <yasp checkout> <base ref> "<changed ids>" "<ids that existed>"
// Prints the themes to render, space-separated.

import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { builtin } from "./lib.mjs";

const [yasp, base, changedArg = "", existedArg = ""] = process.argv.slice(2);
const existed = existedArg.split(" ").filter(Boolean);
const hasAssets = (dir) => existsSync(join(dir, "assets")) && readdirSync(join(dir, "assets")).length > 0;
const skip = (id) => {
  console.error(`${id} has files in assets/, which yasp can't compile in yet, so it isn't rendered`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    writeFileSync(process.env.GITHUB_STEP_SUMMARY, `- **${id}** isn't rendered: it has files in \`assets/\`, which yasp can't compile in yet.\n`, { flag: "a" });
  }
  return false;
};
const changed = changedArg.split(" ").filter(Boolean).filter((id) => !hasAssets(join("themes", id)) || skip(id));

const dest = join(yasp, "themes");
rmSync(dest, { recursive: true, force: true });
mkdirSync(dest);
const list = builtin(readFileSync("catalogue.toml", "utf8"));
const current = [...list, ...changed.filter((id) => !list.includes(id))];
for (const id of current) cpSync(join("themes", id), join(dest, id), { recursive: true });

// the versions before this pull request, from the base commit
const tmp = mkdtempSync(join(tmpdir(), "was-"));
const before = [];
for (const id of existed.filter((id) => changed.includes(id))) {
  const was = `${id}-was`;
  if (was.length > 32) continue; // ids are at most 32 characters
  execFileSync("tar", ["-x", "-C", tmp], { input: execFileSync("git", ["archive", base, `themes/${id}`]) });
  if (hasAssets(join(tmp, "themes", id))) continue;
  cpSync(join(tmp, "themes", id), join(dest, was), { recursive: true });
  before.push(was);
}

const all = [...current, ...before];
writeFileSync(
  join(dest, "catalogue.toml"),
  `# Written by the themes repository's CI for one run.\nbuiltin = [\n${all.map((id) => `    "${id}",\n`).join("")}]\n`,
);
writeFileSync(join(dest, "SOURCE"), "themes repository CI\n");
console.log([...changed, ...before].join(" "));
