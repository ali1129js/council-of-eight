import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  applyMotion,
  applyScheme,
  applyTheme,
  effectiveMotion,
  THEME_BOOTSTRAP,
} from "../theme/apply";

const yes = () => ({ matches: true });
const no = () => ({ matches: false });

describe("apply", () => {
  it("reduced motion always wins", () => {
    expect(effectiveMotion("animated", yes)).toBe("static");
    expect(effectiveMotion("animated", no)).toBe("animated");
    expect(effectiveMotion("static", no)).toBe("static");
  });

  it("writes data attributes on the root", () => {
    const root = document.createElement("div");
    applyTheme("clay", root);
    applyScheme("light", root);
    applyMotion("animated", root, yes);
    expect(root.dataset.theme).toBe("clay");
    expect(root.dataset.scheme).toBe("light");
    expect(root.dataset.motion).toBe("static");
    expect(root.style.colorScheme).toBe("light");
  });
});

describe("no-flash bootstrap", () => {
  function run(store: Record<string, string>, reduce = false) {
    const dataset: Record<string, string> = {};
    const doc = { documentElement: { dataset, style: { colorScheme: "" } } };
    const ls = {
      getItem: (k: string) => (k in store ? store[k] : null),
      setItem: (k: string, v: string) => {
        store[k] = v;
      },
    };
    const mm = (q: string) => ({ matches: q.includes("prefers-reduced-motion") ? reduce : false });
    new Function("document", "localStorage", "matchMedia", THEME_BOOTSTRAP)(doc, ls, mm);
    return { theme: dataset.theme, scheme: dataset.scheme, motion: dataset.motion, store };
  }

  it("is the same script that index.html runs before paint", () => {
    const html = fs.readFileSync(path.resolve(__dirname, "../../index.html"), "utf8");
    const compact = (value: string) => value.replace(/\s+/g, "");
    expect(compact(html)).toContain(compact(THEME_BOOTSTRAP));
    expect(html).toMatch(/data-theme="gloss"/);
    expect(html).toMatch(/data-scheme="dark"/);
    expect(html).toMatch(/data-motion="static"/);
  });

  it("uses Gloss dark on a first visit, even if the OS is light, and saves nothing", () => {
    const result = run({}, false);
    expect(result).toMatchObject({ theme: "gloss", scheme: "dark", motion: "static", store: {} });
  });

  it("applies a saved theme and scheme without wiping the scheme", () => {
    const result = run({ "council.theme": '"clay"', "council.scheme": '"light"' });
    expect(result).toMatchObject({
      theme: "clay",
      scheme: "light",
      store: { "council.theme": '"clay"', "council.scheme": '"light"' },
    });
  });

  it("keeps a previously saved scheme when no theme has been saved yet", () => {
    const result = run({ "council.scheme": '"light"' });
    expect(result.theme).toBe("gloss");
    expect(result.scheme).toBe("light");
    expect(result.store).toEqual({ "council.scheme": '"light"' });
  });

  it("forces motion to static when the system asks for reduced motion", () => {
    const result = run({ "council.motion": '"animated"' }, true);
    expect(result.motion).toBe("static");
    expect(result.store["council.motion"]).toBe('"animated"');
  });
});
