// Checks run on every push and pull request (SPEC.md 11.3), apart from rendering:
//
// - `yasp-theme check` on every theme;
// - every theme in catalogue.toml exists, once;
// - on a pull request: each changed theme that already existed bumps its version, and only
//   one theme changes (a maintainer can allow more with the `several-themes` label).
//
// Usage: node check.mjs [base-ref]   (YASP_THEME: the validator, default `yasp-theme`)
// Writes the changed themes, space-separated, to $GITHUB_OUTPUT as `changed` and `existed`.

import { execFileSync } from "node:child_process";
import { appendFileSync, existsSync, readdirSync, readFileSync } from "node:fs";
import { builtin, version } from "./lib.mjs";

const base = process.argv[2];
const validator = process.env.YASP_THEME || "yasp-theme";
const labels = (process.env.PR_LABELS || "").split(",");
const problems = [];
const run = (cmd, args) => execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

// 1.2.10 > 1.2.9; pre-release and build parts aren't used by themes
const newer = (a, b) => {
  const [x, y] = [a, b].map((v) => v.split(".").map(Number));
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
};

const themes = readdirSync("themes", { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();

for (const id of themes) {
  try {
    run(validator, ["check", `themes/${id}`]);
    console.log(`ok      ${id}`);
  } catch (e) {
    console.log(`FAILED  ${id}`);
    problems.push(`${id} fails the checks:\n${(e.stdout || "") + (e.stderr || "")}`.trimEnd());
  }
}

const listed = builtin(readFileSync("catalogue.toml", "utf8"));
for (const id of listed) if (!themes.includes(id)) problems.push(`catalogue.toml lists ${id}, but themes/${id} doesn't exist`);
for (const id of new Set(listed)) if (listed.filter((x) => x === id).length > 1) problems.push(`catalogue.toml lists ${id} twice`);

let changed = [], existed = [];
if (base) {
  const files = run("git", ["diff", "--name-only", `${base}...HEAD`]).split("\n").filter(Boolean);
  changed = [...new Set(files.filter((f) => f.startsWith("themes/")).map((f) => f.split("/")[1]))].sort();
  for (const id of changed) {
    if (!existsSync(`themes/${id}`)) continue; // removed
    let before;
    try { before = version(run("git", ["show", `${base}:themes/${id}/theme.toml`])); } catch { continue; } // new
    existed.push(id);
    const now = version(readFileSync(`themes/${id}/theme.toml`, "utf8"));
    if (before && now && !newer(now, before)) problems.push(`${id} changed, so its version must go up from ${before} (it's ${now})`);
  }
  if (changed.length > 1 && !labels.includes("several-themes")) {
    problems.push(`this pull request changes ${changed.length} themes (${changed.join(", ")}); one theme per pull request, please`);
  }
  changed = changed.filter((id) => existsSync(`themes/${id}`));
}

if (process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed.join(" ")}\nexisted=${existed.join(" ")}\n`);
}
if (problems.length) {
  console.error(`\n${problems.join("\n\n")}`);
  process.exit(1);
}
console.log(`\nall ${themes.length} themes pass${changed.length ? `; changed: ${changed.join(", ")}` : ""}`);
