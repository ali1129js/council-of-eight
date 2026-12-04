import { describe, expect, it } from "vitest";
import {
  DEFAULT_SCHEME,
  DEFAULT_THEME,
  MOTION_KEY,
  SCHEME_KEY,
  THEME_KEY,
  THEME_LABELS,
  THEMES,
  loadMotion,
  loadScheme,
  loadTheme,
  saveMotion,
  saveScheme,
  saveTheme,
} from "../lib/prefs";

describe("prefs", () => {
  it("falls back when nothing is saved, with Gloss dark and static motion", () => {
    expect(DEFAULT_THEME).toBe("gloss");
    expect(DEFAULT_SCHEME).toBe("dark");
    expect(loadTheme()).toBe("gloss");
    expect(loadScheme()).toBe("dark");
    expect(loadMotion()).toBe("static");
    expect(localStorage.getItem(THEME_KEY)).toBeNull();
    expect(localStorage.getItem(SCHEME_KEY)).toBeNull();
  });

  it("round-trips valid values", () => {
    saveTheme("clay");
    saveScheme("light");
    saveMotion("animated");
    expect(loadTheme()).toBe("clay");
    expect(loadScheme()).toBe("light");
    expect(loadMotion()).toBe("animated");
  });

  it("keeps a previously saved scheme and does not wipe it when a theme is missing", () => {
    saveScheme("light");
    expect(loadTheme()).toBe("gloss");
    expect(loadScheme()).toBe("light");
    expect(localStorage.getItem(SCHEME_KEY)).toBe('"light"');
    expect(localStorage.getItem(THEME_KEY)).toBeNull();
  });

  it("rejects values outside the schema and unparseable text", () => {
    localStorage.setItem(THEME_KEY, '"khaki"');
    localStorage.setItem(SCHEME_KEY, '"sepia"');
    localStorage.setItem(MOTION_KEY, "{not json");
    expect(loadTheme()).toBe("gloss");
    expect(loadScheme()).toBe("dark");
    expect(loadMotion()).toBe("static");
  });

  it("labels Neon as optional and the three main themes as not optional", () => {
    expect([...THEMES]).toEqual(["clay", "nordic", "gloss", "neon"]);
    expect(THEME_LABELS.neon).toBe("Neon (optional)");
    expect(THEME_LABELS.clay).not.toMatch(/optional/);
  });
});
