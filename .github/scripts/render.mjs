// Renders themes against the sample pages (SPEC.md 11.3) and checks what a browser shows.
//
// yasp must be running with `yasp theme-fixtures fixtures --themes <ids>` seeded. For every
// theme, fixture, browser, mode and width it takes a screenshot and checks that:
// - every protected part is visible, inside the window and not covered by something else;
// - nothing scrolls sideways;
// - the page loads nothing from anywhere but yasp, and breaks no Content Security Policy rule.
//
// Usage: node render.mjs <base url> "<theme ids>" <out dir>
//   BROWSERS: "chromium firefox" by default. PLAYWRIGHT: the module to load (default playwright).
//   FIXTURES: only these sample pages. WIDTHS: only these widths ("1280"). FULL=0: screenshot
//   the window, not the whole page (for the gallery).
// Writes <out>/<browser>/<theme>/<page>-<mode>-<width>.png and <out>/report.json, and exits 1
// on any problem.

import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const pw = await import(process.env.PLAYWRIGHT || "playwright");
const [base, themesArg, out] = process.argv.slice(2);
const themes = themesArg.split(" ").filter(Boolean);
const browsers = (process.env.BROWSERS || "chromium firefox").split(" ").filter(Boolean);
const only = (process.env.FIXTURES || "").split(" ").filter(Boolean);
const fixtures = readdirSync("fixtures").filter((f) => f.endsWith(".toml")).map((f) => f.slice(0, -5))
  .filter((f) => !only.length || only.includes(f)).sort();
const sizes = (process.env.WIDTHS || "").split(" ").filter(Boolean).map(Number);
const widths = [[1280, 900], [390, 844]].filter(([w]) => !sizes.length || sizes.includes(w));
const fullPage = process.env.FULL !== "0";
const origin = new URL(base).origin;

// SPEC.md 6.3: parts a theme may never hide
const PARTS = [
  "y-banner", "y-banner-title", "y-meta", "y-cards", "y-card", "y-incident", "y-incident-head",
  "y-incident-title", "y-when", "y-incident-body", "y-incident-affects", "y-updates", "y-update",
  "y-badge", "y-status", "y-impact", "y-components", "y-component", "y-component-text",
  "y-component-name", "y-section", "y-section-title", "y-nav", "y-group", "y-group-body",
];

if (!themes.length) {
  console.log("no themes to render");
  process.exit(0);
}

// manual statuses reach the page on the engine's first pass after start
async function settled() {
  if (!fixtures.includes("degraded")) return new Promise((r) => setTimeout(r, 5000));
  for (let i = 0; i < 120; i++) {
    const html = await fetch(`${base}/p/${themes[0]}--degraded`).then((r) => r.text()).catch(() => "");
    if (/y-banner[^"]*" data-status="degraded"/.test(html)) return;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("the sample pages never showed their statuses; is yasp running and seeded?");
}

// runs in the page
function inspect(parts) {
  const html = document.documentElement;
  const vw = html.clientWidth;
  const found = [];
  if (html.scrollWidth > vw + 1) found.push(`scrolls sideways (${html.scrollWidth}px of content in a ${vw}px window)`);
  for (const part of parts) {
    const els = [...document.querySelectorAll(`.${part}`)];
    for (const [i, el] of els.slice(0, 20).entries()) {
      // tooltips show on hover, and collapsed groups hide their contents by design
      if (el.closest(".y-tooltip, [hidden], [aria-hidden=true]")) continue;
      const shut = el.closest("details:not([open])");
      if (shut && !shut.querySelector(":scope > summary")?.contains(el)) continue;
      const cs = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      if (cs.display === "contents") continue;
      if (r.width < 1 || r.height < 1 || cs.visibility === "hidden" || Number(cs.opacity) < 0.1) {
        found.push(`.${part} is hidden`);
        break;
      }
      if (r.left < -1 || r.right > vw + 1) {
        found.push(`.${part} sticks out of the window`);
        break;
      }
      if (i < 3) {
        el.scrollIntoView({ block: "center", inline: "nearest" });
        const b = el.getBoundingClientRect();
        const x = Math.min(Math.max(b.left + Math.min(b.width / 2, 40), 0), vw - 1);
        const y = Math.min(Math.max(b.top + b.height / 2, 0), innerHeight - 1);
        const hit = document.elementFromPoint(x, y);
        if (hit && !el.contains(hit) && !hit.contains(el)) {
          found.push(`.${part} is covered by <${hit.tagName.toLowerCase()} class="${hit.className}">`);
          break;
        }
      }
    }
  }
  scrollTo(0, 0);
  return found;
}

await settled();
const problems = [];
const shots = [];
for (const name of browsers) {
  const browser = await pw[name].launch();
  for (const scheme of ["light", "dark"]) {
    for (const [w, h] of widths) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: scheme, reducedMotion: "reduce" });
      for (const theme of themes) {
        const page = await ctx.newPage();
        let where = "";
        page.on("request", (r) => {
          const u = r.url();
          if (!u.startsWith(origin) && !u.startsWith("data:") && !u.startsWith("blob:")) {
            problems.push({ theme, browser: name, scheme, width: w, page: where, message: `loads ${u}` });
          }
        });
        page.on("console", (m) => {
          if (m.type() === "error" && /content.security.policy/i.test(m.text())) {
            problems.push({ theme, browser: name, scheme, width: w, page: where, message: m.text() });
          }
        });
        for (const fixture of fixtures) {
          const root = `${base}/p/${theme}--${fixture}`;
          const screens = [["index", root]];
          if (fixture === "major") {
            screens.push(["history", `${root}/history`]);
            await page.goto(root);
            const inc = await page.locator(".y-incident-title a").first().getAttribute("href").catch(() => null);
            if (inc) screens.push(["incident", new URL(inc, base).href]);
          }
          if (fixture === "operational") screens.push(["subscribe", `${root}/subscribe`]);
          for (const [screen, url] of screens) {
            where = `${fixture}${screen === "index" ? "" : ` ${screen}`}`;
            const res = await page.goto(url, { waitUntil: "networkidle" });
            if (!res || res.status() !== 200) {
              problems.push({ theme, browser: name, scheme, width: w, page: where, message: `answered ${res?.status()}` });
              continue;
            }
            await page.evaluate(() => document.fonts.ready);
            for (const message of await page.evaluate(inspect, PARTS)) {
              problems.push({ theme, browser: name, scheme, width: w, page: where, message });
            }
            const dir = join(out, name, theme);
            mkdirSync(dir, { recursive: true });
            const file = join(dir, `${fixture}${screen === "index" ? "" : `-${screen}`}-${scheme}-${w}.png`);
            await page.screenshot({ path: file, fullPage, animations: "disabled" });
            shots.push(file);
          }
        }
        await page.close();
      }
      await ctx.close();
    }
  }
  await browser.close();
}

// one line per theme and problem, with where it happens
const grouped = new Map();
for (const p of problems) {
  const key = `${p.theme}\u0000${p.message}`;
  if (!grouped.has(key)) grouped.set(key, { theme: p.theme, message: p.message, where: new Set() });
  grouped.get(key).where.add(`${p.page}, ${p.browser} ${p.scheme} ${p.width}px`);
}
const report = [...grouped.values()].map((g) => ({ theme: g.theme, message: g.message, where: [...g.where] }));
writeFileSync(join(out, "report.json"), JSON.stringify({ themes, fixtures, browsers, problems: report }, null, 2));
for (const r of report) {
  console.log(`${r.theme}: ${r.message}\n  ${r.where.slice(0, 6).join("\n  ")}${r.where.length > 6 ? `\n  …and ${r.where.length - 6} more` : ""}`);
}
console.log(`${shots.length} screenshots of ${themes.join(", ")}; ${report.length} problems`);
process.exit(report.length ? 1 : 0);
