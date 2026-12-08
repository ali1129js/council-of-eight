// Browser e2e: axe, horizontal overflow, keyboard and round-table layout checks in light and
// dark, at 1280 and 390 px.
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
  server = spawn("node_modules/.bin/vite", ["preview", "--port", String(PORT), "--strictPort"], {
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
    // The stubbed 503 from /api/council below is expected; the browser logs it as an error.
    if (m.type() === "error" && !m.location().url.includes("/api/council"))
      problems.push(`${tag}: console ${m.text()}`);
  });
  // No Vercel function runs under vite preview. Answer like a deployment without a key, so
  // the run checks the fallback to labelled sample answers.
  await page.route("**/api/council", (route) =>
    route.fulfill({
      status: 503,
      json: { error: "not_configured", message: "AI answers are not switched on." },
    }),
  );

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
  await page.getByRole("region", { name: "Final call" }).waitFor();
  const cards = await page.getByTestId("member-card").count();
  if (cards !== 8) problems.push(`${tag}: expected 8 member cards, got ${cards}`);
  // Round table at 1280: the final call sits in the middle, seat 0 above it, seat 4 below.
  // At 390 the seats stack in one column and the final call comes last.
  const box = async (sel) => page.locator(sel).first().boundingBox();
  const table = await box(".round-table");
  const centre = await box(".round-table .decision-card");
  const top = await box(".seat-0");
  const bottom = await box(".seat-4");
  const right = await box(".seat-2");
  if (table && centre && top && bottom && right) {
    const mid = (b) => b.x + b.width / 2;
    if (width >= 900) {
      if (Math.abs(mid(centre) - mid(table)) > 4) problems.push(`${tag}: final call not centred`);
      if (!(top.y + top.height <= centre.y + 1 && bottom.y >= centre.y + centre.height - 1))
        problems.push(`${tag}: seats 0 and 4 are not above and below the final call`);
      if (right.x < centre.x + centre.width) problems.push(`${tag}: seat 2 overlaps the centre`);
    } else if (!(centre.y > bottom.y && Math.abs(top.x - right.x) < 2)) {
      problems.push(`${tag}: phone layout is not a single stacked column with the call last`);
    }
  } else problems.push(`${tag}: round table parts missing`);
  const label = await page.getByTestId("source-label").textContent();
  if (label !== "Sample answer") problems.push(`${tag}: fallback answer not labelled (${label})`);
  if (!(await page.getByTestId("fallback-note").textContent())?.includes("not switched on"))
    problems.push(`${tag}: no note explaining the sample answer`);
  // The question box folded into a bar under the table, and the heading got focus.
  const bar = page.getByRole("button", { name: "Ask another question" });
  if (!(await bar.isVisible())) problems.push(`${tag}: no Ask another question bar`);
  if ((await page.evaluate(() => document.activeElement?.id)) !== "results-heading")
    problems.push(`${tag}: focus did not move to the council heading`);
  // Tab from the heading reaches seat 0 first (circle order).
  await page.keyboard.press("Tab");
  const first = await page.evaluate(() => document.activeElement?.className ?? "");
  if (!first.includes("seat-0")) problems.push(`${tag}: Tab after an answer did not reach seat 0`);
  await page.mouse.move(0, 0);
  const footer = await page.getByRole("contentinfo").boundingBox();
  if (!footer || footer.y + footer.height > 900 + 1 || footer.y < 0)
    problems.push(`${tag}: disclaimer footer is not on screen`);
  await check(page, `${tag} answer`);
  await page.evaluate(() => document.activeElement?.blur());
  await page.screenshot({ path: `${OUT}/${tag}-answer.png`, fullPage: true });
  // Expand the bar again: the full form opens under the table with focus in the box.
  await bar.click();
  if ((await page.evaluate(() => document.activeElement?.id)) !== "council-question")
    problems.push(`${tag}: expanding the bar did not focus the question box`);
  await check(page, `${tag} expanded`);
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
