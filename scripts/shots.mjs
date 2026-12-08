// README screenshots into docs/ (and a copy in OUT). Run after `npm run build`:
//   node scripts/shots.mjs
// The viewport is stretched to the page height so the sticky footer sits at the bottom.
import { spawn } from "node:child_process";
import { copyFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright-core");
const PORT = 4188;
const BASE = `http://localhost:${PORT}/`;
const OUT = process.env.OUT ?? path.resolve("..", "council-shots", "round-table");
mkdirSync(OUT, { recursive: true });

const server = spawn(
  "node_modules/.bin/vite",
  ["preview", "--port", String(PORT), "--strictPort"],
  {
    stdio: "ignore",
  },
);
for (let i = 0; i < 50; i++) {
  try {
    if ((await fetch(BASE)).ok) break;
  } catch {
    /* not up yet */
  }
  await new Promise((r) => setTimeout(r, 200));
}
const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? "/usr/bin/google-chrome",
  args: ["--no-sandbox"],
});

const SHOTS = [
  {
    file: "03-round-table-empty-gloss-dark-1280.png",
    theme: "gloss",
    scheme: "dark",
    width: 1280,
    answer: false,
  },
  {
    file: "04-round-table-answer-gloss-dark-1280.png",
    theme: "gloss",
    scheme: "dark",
    width: 1280,
    answer: true,
  },
  {
    file: "05-round-table-answer-nordic-light-1280.png",
    theme: "nordic",
    scheme: "light",
    width: 1280,
    answer: true,
  },
  {
    file: "06-round-table-answer-gloss-dark-390.png",
    theme: "gloss",
    scheme: "dark",
    width: 390,
    answer: true,
  },
];

try {
  for (const s of SHOTS) {
    const ctx = await browser.newContext({ viewport: { width: s.width, height: 900 } });
    await ctx.addInitScript(
      ([t, sc]) => {
        localStorage.setItem("council.theme", JSON.stringify(t));
        localStorage.setItem("council.scheme", JSON.stringify(sc));
      },
      [s.theme, s.scheme],
    );
    const page = await ctx.newPage();
    // Same answer a deployment without a key gives: the labelled sample fallback.
    await page.route("**/api/council", (route) =>
      route.fulfill({ status: 503, json: { error: "not_configured", message: "off" } }),
    );
    await page.goto(BASE, { waitUntil: "networkidle" });
    await page.getByText("No question yet").waitFor();
    if (s.answer) {
      await page.getByRole("button", { name: /ETF savings plan/ }).click();
      await page.getByRole("region", { name: "Final call" }).waitFor();
      await page.evaluate(() => document.activeElement?.blur());
      await page.mouse.move(0, 0);
    }
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.setViewportSize({ width: s.width, height });
    const target = path.join("docs", s.file);
    await page.screenshot({ path: target });
    copyFileSync(target, path.join(OUT, s.file));
    console.log(`wrote ${target}`);
    await ctx.close();
  }
} finally {
  await browser.close();
  server.kill();
}
