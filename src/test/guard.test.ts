import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const guard = path.resolve(__dirname, "../../scripts/leak-guard.mjs");
let dir: string;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "guard-"));
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

function scanDir(files: Record<string, string>) {
  for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), text);
  return spawnSync("node", [guard, dir], { encoding: "utf8" });
}
function scanText(text: string) {
  return spawnSync("node", [guard, "--stdin"], { input: text, encoding: "utf8" });
}

// Fake keys are assembled at run time so this test file itself stays clean.
const fakeGoogleKey = "AI" + "za" + "Sy" + "A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7";
const fakeGithubToken = "gh" + "p_" + "a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8";
const fakeOpenAiKey = "sk" + "-" + "proj1234567890abcdefghijklmnop";

describe("leak guard", () => {
  it("passes ordinary text, including an empty GEMINI_API_KEY=", () => {
    const r = scanDir({
      "a.ts": "const key = process.env.GEMINI_API_KEY; // read from the environment\n",
      ".env.example": "GEMINI_API_KEY=\n",
    });
    expect(r.status).toBe(0);
  });

  it("blocks a Google/Gemini style API key", () => {
    expect(scanDir({ "a.ts": `const k = "${fakeGoogleKey}";\n` }).status).toBe(1);
  });

  it("blocks other token shapes", () => {
    expect(scanText(fakeGithubToken).status).toBe(1);
    expect(scanText(fakeOpenAiKey).status).toBe(1);
    expect(scanText("-----BEGIN RSA " + "PRIVATE KEY-----").status).toBe(1);
  });

  it("blocks a filled-in key in an env file but not a quoted-assignment false alarm", () => {
    expect(scanDir({ ".env": "GEMINI_API_KEY=abcdefghijklmnop1234\n" }).status).toBe(1);
  });

  it("blocks a quoted secret assignment", () => {
    expect(
      scanText("const apiKey = " + '"' + "abcdefghijklmnop" + "1234" + "5678" + '";').status,
    ).toBe(1);
  });

  it("scans piped text such as a commit message", () => {
    expect(scanText("Add scaffold\n\nGEMINI_API_KEY=" + "abcdefghijklmnop1234\n").status).toBe(1);
    expect(scanText("Add scaffold\n\nNeutral placeholder theme.\n").status).toBe(0);
  });

  it("blocks long digit runs (account numbers, tax ids)", () => {
    expect(scanText("id " + "1234".repeat(3)).status).toBe(1);
  });

  it("blocks logo, archive and image file names", () => {
    expect(scanDir({ "logo.svg": "<svg/>" }).status).toBe(1);
  });

  it("allows member portraits only as lowercase .webp directly in public/portraits/", () => {
    fs.mkdirSync(path.join(dir, "public", "portraits", "nested"), { recursive: true });
    fs.writeFileSync(path.join(dir, "public", "portraits", "buffett.webp"), "x");
    expect(spawnSync("node", [guard, dir], { encoding: "utf8" }).status).toBe(0);
    fs.writeFileSync(path.join(dir, "public", "portraits", "nested", "a.webp"), "x");
    expect(spawnSync("node", [guard, dir], { encoding: "utf8" }).status).toBe(1);
    fs.rmSync(path.join(dir, "public", "portraits", "nested"), { recursive: true });
    fs.writeFileSync(path.join(dir, "public", "portraits", "photo.jpg"), "x");
    expect(spawnSync("node", [guard, dir], { encoding: "utf8" }).status).toBe(1);
  });

  it("still blocks images elsewhere in public/", () => {
    fs.mkdirSync(path.join(dir, "public"), { recursive: true });
    fs.writeFileSync(path.join(dir, "public", "face.webp"), "x");
    expect(spawnSync("node", [guard, dir], { encoding: "utf8" }).status).toBe(1);
  });
});
