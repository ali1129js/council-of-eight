import { describe, expect, it } from "vitest";
import { applyMotion, applyScheme, effectiveMotion, systemScheme } from "../theme/apply";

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
    applyScheme("dark", root);
    applyMotion("animated", root, yes);
    expect(root.dataset.scheme).toBe("dark");
    expect(root.dataset.motion).toBe("static");
  });

  it("reads the system colour scheme", () => {
    expect(systemScheme(yes)).toBe("dark");
    expect(systemScheme(no)).toBe("light");
  });
});
