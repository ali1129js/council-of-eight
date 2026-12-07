import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(__dirname, "../..");
const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8")) as {
  scripts: Record<string, string>;
  devDependencies: Record<string, string>;
  dependencies: Record<string, string>;
};
const ci = readFileSync(resolve(root, ".github/workflows/ci.yml"), "utf8");

describe("browser e2e stays out of CI", () => {
  it("has an e2e script that uses playwright-core and axe-core as dev dependencies only", () => {
    expect(pkg.scripts.e2e).toContain("scripts/e2e.mjs");
    expect(pkg.devDependencies["playwright-core"]).toBeDefined();
    expect(pkg.devDependencies["axe-core"]).toBeDefined();
    expect(pkg.dependencies["playwright-core"]).toBeUndefined();
    expect(pkg.devDependencies["playwright"]).toBeUndefined();
  });

  it("CI does not run the browser check or install a browser", () => {
    expect(ci).not.toMatch(/npm run e2e|playwright install/);
    expect(ci).toMatch(/npm test/);
  });

  it("the e2e script checks light and dark at 1280 and 390 px", () => {
    const script = readFileSync(resolve(root, "scripts/e2e.mjs"), "utf8");
    expect(script).toContain('const SCHEMES = ["light", "dark"]');
    expect(script).toContain("const WIDTHS = [1280, 390]");
    expect(script).toMatch(/impact === "serious" \|\| v\.impact === "critical"/);
  });
});
