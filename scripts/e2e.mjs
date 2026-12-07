// Browser e2e: axe, horizontal overflow and keyboard checks in light and dark, at 1280 and 390 px.
// Not part of CI (CI has no browser). Run locally with:  npm run e2e
// It builds, serves dist/ with `vite preview`, and drives Chrome (CHROME, default
// /usr/bin/google-chrome). THEMES (comma list, default all four) picks the themes to check.
// Screenshots go to OUT (default ../council-shots, outside the repo).
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright-core");
const axeSource = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const PORT = 4187;
const BASE = process.env.APP_URL ?? `http://localhost:${PORT}/`;
const OUT = process.env.OUT ?? path.resolve("..", "council-shots");
const THEMES = (process.env.THEMES ?? "gloss,clay,nordic,neon").split(",");
const SCHEMES = ["light", "dark"];
const WIDTHS = [1280, 390];
mkdirSync(OUT, { recursive: true });

let server;
if (!process.env.APP_URL) {
  server = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort"], {
    stdio: "ignore",
  });
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(BASE)).ok) break;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 200));
  }
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? "/usr/bin/google-chrome",
  args: ["--no-sandbox"],
});
const problems = [];

/** Serious and critical axe violations fail; the rest are listed as notes. */
async function check(page, label) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  if (overflow > 0) problems.push(`${label}: horizontal overflow ${overflow}px`);
  await page.evaluate(axeSource);
  const result = await page.evaluate(() =>
    axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "best-practice"] }),
  );
  const bad = result.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  for (const v of bad) {
    const where = v.nodes
      .slice(0, 3)
      .map((n) => n.target.join(" "))
      .join(" | ");
    problems.push(`${label}: axe ${v.id} (${v.impact}) x${v.nodes.length} at ${where}`);
  }
  const minor = result.violations.filter((v) => !bad.includes(v)).map((v) => v.id);
  console.log(
    `${label.padEnd(30)} overflow ${overflow}px, serious/critical ${bad.length}` +
      (minor.length ? `, minor: ${minor.join(" ")}` : ""),
  );
}

async function run(theme, scheme, width) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 } });
  await ctx.addInitScript(
    ([t, s]) => {
      localStorage.setItem("council.theme", JSON.stringify(t));
      localStorage.setItem("council.scheme", JSON.stringify(s));
    },
    [theme, scheme],
  );
  const page = await ctx.newPage();
  const tag = `${theme}-${scheme}-${width}`;
  page.on("pageerror", (e) => problems.push(`${tag}: pageerror ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error") problems.push(`${tag}: console ${m.text()}`);
  });

  await page.goto(BASE, { waitUntil: "networkidle" });
  const root = await page.evaluate(() => ({ ...document.documentElement.dataset }));
  if (root.theme !== theme || root.scheme !== scheme)
    problems.push(`${tag}: theme or scheme not applied (${root.theme}/${root.scheme})`);
  if (root.motion !== "static") problems.push(`${tag}: motion is not static by default`);
  await page.getByText("No question yet").waitFor();

  // Keyboard: Tab from the top must reach the motion toggle, and Enter must switch it.
  let reached = false;
  for (let i = 0; i < 15 && !reached; i++) {
    await page.keyboard.press("Tab");
    reached = await page.evaluate(() => /^Motion:/.test(document.activeElement?.textContent ?? ""));
  }
  if (!reached) problems.push(`${tag}: motion toggle not reachable by Tab`);
  else {
    await page.keyboard.press("Enter");
    if ((await page.evaluate(() => document.documentElement.dataset.motion)) !== "animated")
      problems.push(`${tag}: Enter did not switch the motion toggle`);
    await page.keyboard.press("Enter");
  }
  await check(page, `${tag} empty`);
  await page.screenshot({ path: `${OUT}/${tag}-empty.png`, fullPage: true });

  // Ask a question with the keyboard and check the eight cards plus the decision card.
  await page.getByLabel("Your question").fill("Should I start an ETF savings plan?");
  await page.getByRole("button", { name: "Ask the council" }).focus();
  await page.keyboard.press("Enter");
  await page.getByRole("region", { name: "Decision" }).waitFor();
  const cards = await page.getByTestId("member-card").count();
  if (cards !== 8) problems.push(`${tag}: expected 8 member cards, got ${cards}`);
  const footer = await page.getByRole("contentinfo").boundingBox();
  if (!footer || footer.y + footer.height > 900 + 1 || footer.y < 0)
    problems.push(`${tag}: disclaimer footer is not on screen`);
  await check(page, `${tag} answer`);
  await page.screenshot({ path: `${OUT}/${tag}-answer.png`, fullPage: true });
  await ctx.close();
}

try {
  for (const theme of THEMES)
    for (const scheme of SCHEMES) for (const width of WIDTHS) await run(theme, scheme, width);
} catch (e) {
  problems.push(`run failed: ${e.message}`);
} finally {
  await browser.close();
  server?.kill();
}
if (problems.length) {
  console.error(`\nE2E: ${problems.length} problem(s)\n` + problems.join("\n"));
  process.exit(1);
}
console.log(`\nE2E: clean. Screenshots in ${OUT}`);
