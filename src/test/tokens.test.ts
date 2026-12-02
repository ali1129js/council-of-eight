import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = fs.readFileSync(path.resolve(__dirname, "../theme/tokens.css"), "utf8");

function block(selector: string): Record<string, string> {
  const start = css.indexOf(selector);
  if (start < 0) throw new Error(`No block for ${selector}`);
  const body = css.slice(css.indexOf("{", start) + 1, css.indexOf("}", start));
  return Object.fromEntries(
    [...body.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map((m) => [m[1]!, m[2]!]),
  );
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const schemes = {
  light: block(':root[data-scheme="light"]'),
  dark: block(':root[data-scheme="dark"]'),
};

describe.each(Object.entries(schemes))("%s placeholder tokens", (_name, t) => {
  it("defines every colour token", () => {
    for (const key of [
      "bg",
      "surface",
      "text",
      "text-muted",
      "border",
      "accent",
      "on-accent",
      "focus",
      "danger",
    ])
      expect(t[key], key).toBeDefined();
  });

  it.each([
    ["text", "bg"],
    ["text", "surface"],
    ["text-muted", "bg"],
    ["text-muted", "surface"],
    ["on-accent", "accent"],
    ["danger", "surface"],
    ["danger", "bg"],
  ])("%s on %s meets 4.5:1 (WCAG AA text)", (fg, bg) => {
    expect(ratio(t[fg]!, t[bg]!)).toBeGreaterThanOrEqual(4.5);
  });

  it.each([
    ["border", "bg"],
    ["border", "surface"],
    ["focus", "bg"],
    ["focus", "surface"],
    ["accent", "surface"],
  ])("%s against %s meets 3:1 (graphics and focus rings)", (fg, bg) => {
    expect(ratio(t[fg]!, t[bg]!)).toBeGreaterThanOrEqual(3);
  });
});

describe("token layer rules", () => {
  it("is marked as a placeholder until the universal themes are chosen", () => {
    expect(css).toMatch(/PLACEHOLDER/);
  });
  it("has exactly two schemes: no high-contrast theme", () => {
    const rules = css.replace(/\/\*[\s\S]*?\*\//g, "");
    expect(rules).not.toMatch(/contrast|data-scheme="hc"/i);
    expect([...rules.matchAll(/data-scheme="(\w+)"/g)].map((m) => m[1])).toEqual(["light", "dark"]);
  });
  it("is static unless data-motion is animated", () => {
    expect(css).toMatch(/--motion-duration:\s*0ms/);
    expect(css).toMatch(/prefers-reduced-motion: reduce/);
  });
});
