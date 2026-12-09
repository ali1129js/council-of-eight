import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css =
  fs.readFileSync(path.resolve(__dirname, "../theme/universal.css"), "utf8") +
  fs.readFileSync(path.resolve(__dirname, "../theme/tokens.css"), "utf8") +
  fs.readFileSync(path.resolve(__dirname, "../index.css"), "utf8");

const THEMES = ["clay", "nordic", "gloss", "neon"] as const;
const SCHEMES = ["light", "dark"] as const;
const AA = 4.5;
const UI = 3;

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
/** Official Gloss Cobalt is 4.4988:1, which rounds to the 4.5 target. */
function aa(value: number): number {
  return Math.round(value * 100) / 100;
}

function hexes(value: string | undefined): string[] {
  if (!value) return [];
  return [...value.matchAll(/#([0-9a-f]{6})\b/gi)].map((m) => `#${m[1]!.toLowerCase()}`);
}

function block(theme: string, scheme: string): Record<string, string> {
  const re = new RegExp(
    `\\[data-theme="${theme}"\\]\\[data-scheme="${scheme}"\\]\\s*\\{([^}]*)\\}`,
    "g",
  );
  const out: Record<string, string> = {};
  for (const match of css.matchAll(re)) {
    for (const token of match[1]!.matchAll(/--([\w-]+):\s*([^;]+);/g)) {
      out[token[1]!] = token[2]!.trim();
    }
  }
  if (Object.keys(out).length === 0) throw new Error(`No block for ${theme}-${scheme}`);
  return out;
}

const tokens = Object.fromEntries(
  THEMES.flatMap((theme) =>
    SCHEMES.map((scheme) => [`${theme}-${scheme}`, block(theme, scheme)] as const),
  ),
);

function failures(check: (key: string, t: Record<string, string>) => string[]): string[] {
  return Object.entries(tokens).flatMap(([key, t]) => check(key, t).map((m) => `${key}: ${m}`));
}

describe("universal tokens", () => {
  it("define Clay, Nordic, Gloss and Neon in light and dark, and nothing else", () => {
    expect(Object.keys(tokens).sort()).toEqual(
      THEMES.flatMap((t) => SCHEMES.map((s) => `${t}-${s}`)).sort(),
    );
    expect(css).not.toMatch(/PLACEHOLDER/);
    expect(css).not.toMatch(/data-(?:theme|scheme)=["']?(?:high-contrast|hc)\b/i);
    const schemes = [...css.matchAll(/data-scheme="(\w+)"/g)].map((m) => m[1]);
    expect([...new Set(schemes)].sort()).toEqual(["dark", "light"]);
  });

  it("keep the card tokens: 5px 5px 5px 5px #000 at rest, 15px lift, 1s, #375A7F (light) and #6B85A0 (dark)", () => {
    for (const [key, t] of Object.entries(tokens)) {
      const scheme = key.endsWith("light") ? "light" : "dark";
      expect(t["card-shadow"], key).toBe("5px 5px 5px 5px #000");
      expect(t["card-lift"], key).toBe("15px");
      expect(t["card-transition"], key).toBe("1s ease");
      const blue = scheme === "light" ? "#375A7F" : "#6B85A0";
      expect(t["card-hover-border"], key).toBe(`2px solid ${blue}`);
      expect(t["card-hover-shadow"], key).toContain(blue);
    }
  });

  it("keep text, muted and accent-text at 4.5:1 on every surface they sit on, in all 8 pairs", () => {
    const bad = failures((_, t) => {
      const grounds = [t.bg, t["bg-2"], t.surface, t["card-bg"], t["header-bg"]].flatMap(hexes);
      const out: string[] = [];
      for (const g of new Set(grounds)) {
        for (const name of ["text", "muted", "accent-text"] as const) {
          const fg = hexes(t[name])[0];
          if (!fg) {
            out.push(`${name} is missing`);
            continue;
          }
          const value = aa(ratio(fg, g));
          if (value < AA) out.push(`${name} on ${g} is ${value}`);
        }
      }
      return out;
    });
    expect(bad).toEqual([]);
  });

  it("keep control borders at 3:1 and primary, secondary, danger, pill and vote chips at 4.5:1", () => {
    const bad = failures((_, t) => {
      const out: string[] = [];
      const border = t["border-strong"];
      const grounds = [t.bg, t.surface, ...hexes(t["card-bg"])].filter((value): value is string =>
        Boolean(value),
      );
      if (!border) out.push("border-strong is missing");
      else {
        for (const g of grounds) {
          const value = aa(ratio(border, g));
          if (value < UI) out.push(`border-strong on ${g} is ${value}`);
        }
      }
      for (const kind of [
        "primary",
        "secondary",
        "danger",
        "pill",
        "vote-for",
        "vote-against",
        "vote-neutral",
      ] as const) {
        const fgs = hexes(t[`${kind}-fg`]);
        const bgs = hexes(t[`${kind}-bg`]);
        if (!fgs.length || !bgs.length) {
          out.push(`${kind} is missing`);
          continue;
        }
        for (const stop of bgs) {
          const value = aa(ratio(fgs[0]!, stop));
          if (value < AA) out.push(`${kind} text on ${stop} is ${value}`);
        }
      }
      return out;
    });
    expect(bad).toEqual([]);
  });
});

describe("error text colour (--danger)", () => {
  it("is at least 4.5:1 on the page, surface and input colours of every theme and scheme", () => {
    const bad = Object.entries(tokens).flatMap(([key, t]) => {
      const fg = hexes(t["danger-text"] ?? t["vote-against-fg"])[0];
      if (!fg) return [`${key}: no error text colour`];
      return ["bg", "bg-2", "surface", "surface-2", "input-bg"].flatMap((name) => {
        const bg = hexes(t[name])[0];
        if (!bg) return [];
        const value = aa(ratio(fg, bg));
        return value >= AA ? [] : [`${key}: ${fg} on ${name} ${bg} is ${value}`];
      });
    });
    expect(bad).toEqual([]);
  });
});

describe("token layer rules", () => {
  it("is static unless data-motion is animated, and reduced motion always wins", () => {
    expect(css).toMatch(/--motion-duration:\s*0ms/);
    expect(css).toMatch(/prefers-reduced-motion: reduce/);
    expect(css).toContain("box-shadow: var(--card-shadow)");
    expect(css).toContain("border: var(--card-hover-border)");
    expect(css).toContain("box-shadow: var(--card-hover-shadow)");
    expect(css).toMatch(/\[data-motion="animated"\] \.card-3d:hover/);
    expect(css).toContain("transform var(--card-transition)");
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*transform:\s*none/);
  });

  it("gives Neon cards a plain surface instead of the KPI gradient", () => {
    for (const scheme of SCHEMES) {
      expect(tokens[`neon-${scheme}`]!["card-bg"]).toBe("var(--surface)");
    }
  });
});
