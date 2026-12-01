// Publishes a Themes run's screenshots to the `previews` branch and puts them in one comment
// on the pull request, updated on each run. Runs from main with write access, so everything
// from the run is untrusted: names are checked, only real PNGs are published, and the
// problems it found are quoted as text.
//
// Env: SHOTS, HEAD_SHA, CONCLUSION, RUN_URL, GITHUB_REPOSITORY, GH_TOKEN.

import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, readSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const { SHOTS, HEAD_SHA, CONCLUSION, RUN_URL, GITHUB_REPOSITORY: repo } = process.env;
const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { encoding: "utf8", ...opts }).trim();
const MARK = "<!-- yasp-theme-screenshots -->";

if (!/^[0-9a-f]{40}$/.test(HEAD_SHA)) throw new Error("bad head sha");
const pr = run("gh", ["pr", "list", "--repo", repo, "--state", "open", "--search", HEAD_SHA, "--json", "number,headRefOid", "--jq", `.[] | select(.headRefOid == "${HEAD_SHA}") | .number`]).split("\n")[0];
if (!/^\d+$/.test(pr)) {
  console.log("no open pull request for this commit");
  process.exit(0);
}

const ID = /^[a-z][a-z0-9-]{2,35}$/;
const PICK = [
  ["Operational", "operational"], ["Major outage", "major"], ["Maintenance", "maintenance"],
  ["Incident", "major-incident"], ["40 components", "many"], ["German", "german"],
];
const png = (file) => {
  if (!existsSync(file) || statSync(file).size > 8 * 1024 * 1024) return false;
  const b = Buffer.alloc(8);
  readSync(openSync(file, "r"), b, 0, 8, 0);
  return b.equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
};

const changed = existsSync(join(SHOTS, "changed.txt"))
  ? readFileSync(join(SHOTS, "changed.txt"), "utf8").split(/\s+/).filter((id) => ID.test(id))
  : [];

// copy the chosen screenshots into the previews branch
const work = mkdtempSync(join(tmpdir(), "previews-"));
const dir = `pr-${pr}/${HEAD_SHA.slice(0, 7)}`;
const remote = `https://x-access-token:${process.env.GH_TOKEN}@github.com/${repo}.git`;
const hasBranch = run("git", ["ls-remote", "--heads", remote, "previews"]) !== "";
if (hasBranch) run("git", ["clone", "--quiet", "--depth", "1", "--branch", "previews", remote, work]);
else {
  run("git", ["init", "--quiet", "-b", "previews", work]);
  run("git", ["-C", work, "remote", "add", "origin", remote]);
  writeFileSync(join(work, "README.md"), "Screenshots for pull requests, posted by the Screenshots workflow.\n");
}
const url = (path) => `https://raw.githubusercontent.com/${repo}/previews/${path}`;
const published = new Set();
const put = (theme, name) => {
  const src = join(SHOTS, "chromium", theme, `${name}.png`);
  if (!png(src)) return null;
  const path = `${dir}/${theme}/${name}.png`;
  mkdirSync(join(work, dir, theme), { recursive: true });
  cpSync(src, join(work, path));
  published.add(path);
  return url(path);
};
const img = (u, alt) => (u ? `<img src="${u}" alt="${alt}" width="400">` : "—");

let body = `${MARK}\n## Theme screenshots\n\n`;
body += CONCLUSION === "success"
  ? "Every rendering check passed.\n\n"
  : `Some checks failed; see [the run](${RUN_URL}).\n\n`;
for (const theme of changed) {
  body += `### ${theme}\n\n| | Light | Dark |\n|---|---|---|\n`;
  for (const [label, name] of PICK) {
    body += `| ${label} | ${img(put(theme, `${name}-light-1280`), `${theme} ${label} light`)} | ${img(put(theme, `${name}-dark-1280`), `${theme} ${label} dark`)} |\n`;
  }
  body += `| Phone | ${img(put(theme, "operational-light-390"), `${theme} phone light`)} | ${img(put(theme, "operational-dark-390"), `${theme} phone dark`)} |\n\n`;
  const was = `${theme}-was`;
  if (ID.test(was) && existsSync(join(SHOTS, "chromium", was))) {
    body += `<details><summary>Before and after</summary>\n\n| | Before | After |\n|---|---|---|\n`;
    for (const [label, name] of PICK.slice(0, 3)) {
      for (const mode of ["light", "dark"]) {
        body += `| ${label}, ${mode} | ${img(put(was, `${name}-${mode}-1280`), "before")} | ${img(put(theme, `${name}-${mode}-1280`), "after")} |\n`;
      }
    }
    body += "\n</details>\n\n";
  }
}
let report = null;
try { report = JSON.parse(readFileSync(join(SHOTS, "report.json"), "utf8")); } catch { /* no report */ }
if (report && Array.isArray(report.problems) && report.problems.length) {
  const lines = report.problems.slice(0, 30).map((p) => `${String(p.theme)}: ${String(p.message)} (${Array.isArray(p.where) ? p.where.length : 0} places)`);
  body += `### Problems\n\n\`\`\`text\n${lines.join("\n").replace(/`/g, "'").slice(0, 6000)}\n\`\`\`\n\n`;
}
body += "Every screenshot, in Chromium and Firefox, is in the run's `screenshots` artifact.\n";

if (published.size) {
  run("git", ["-C", work, "add", "-A"]);
  run("git", ["-C", work, "-c", "user.name=github-actions[bot]", "-c", "user.email=41898282+github-actions[bot]@users.noreply.github.com", "commit", "--quiet", "-m", `Screenshots for #${pr} at ${HEAD_SHA.slice(0, 7)}`]);
  run("git", ["-C", work, "push", "--quiet", "origin", "previews"]);
}

const existing = run("gh", ["api", `repos/${repo}/issues/${pr}/comments`, "--paginate", "--jq", `.[] | select(.body | startswith("${MARK}")) | .id`]).split("\n")[0];
const file = join(work, "..", `comment-${pr}.md`);
writeFileSync(file, body);
if (existing) run("gh", ["api", "-X", "PATCH", `repos/${repo}/issues/comments/${existing}`, "-F", `body=@${file}`]);
else run("gh", ["pr", "comment", pr, "--repo", repo, "--body-file", file]);
console.log(`posted ${published.size} screenshots to #${pr}`);
