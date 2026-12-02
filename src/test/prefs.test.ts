import { describe, expect, it } from "vitest";
import {
  MOTION_KEY,
  SCHEME_KEY,
  loadMotion,
  loadScheme,
  saveMotion,
  saveScheme,
} from "../lib/prefs";

describe("prefs", () => {
  it("falls back when nothing is saved", () => {
    expect(loadScheme("dark")).toBe("dark");
    expect(loadMotion()).toBe("static");
  });

  it("round-trips valid values", () => {
    saveScheme("dark");
    saveMotion("animated");
    expect(loadScheme("light")).toBe("dark");
    expect(loadMotion()).toBe("animated");
  });

  it("rejects values outside the schema and unparseable text", () => {
    localStorage.setItem(SCHEME_KEY, '"sepia"');
    localStorage.setItem(MOTION_KEY, "{not json");
    expect(loadScheme("light")).toBe("light");
    expect(loadMotion()).toBe("static");
  });
});
