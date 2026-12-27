import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { CouncilDataError, formatLifeYears, loadCouncil, parseCouncil } from "../lib/council";

const raw = JSON.parse(readFileSync("public/council.json", "utf8"));
const NAMES = [
  "Warren Buffett",
  "Peter Lynch",
  "John Bogle",
  "Benjamin Graham",
  "Charlie Munger",
  "Howard Marks",
  "Morgan Housel",
  "André Kostolany",
];

describe("council data file", () => {
  it("is valid and holds all 8 members in order", () => {
    const council = parseCouncil(raw);
    expect(council.members.map((m) => m.name)).toEqual(NAMES);
  });

  it.each(NAMES)("%s has every required field", (name) => {
    const m = parseCouncil(raw).members.find((x) => x.name === name)!;
    expect(m.coreRules.length).toBeGreaterThanOrEqual(3);
    expect(m.typicalQuestion.length).toBeGreaterThan(10);
    expect(m.blindSpots.length).toBeGreaterThan(10);
    expect(m.sourceIds.length).toBeGreaterThan(0);
    expect(m.initials).toHaveLength(2);
  });

  it("has Buffett as 1930-2026 per Berkshire's release of 01.12.2026", () => {
    const b = parseCouncil(raw).members[0]!;
    expect(formatLifeYears(b.lifeYears)).toBe("1930-2026");
  });

  it("has Housel as born in 1983, inferred from dated ages", () => {
    const h = parseCouncil(raw).members.find((m) => m.id === "housel")!;
    expect(h.lifeYears).toEqual({ born: 1983, died: null });
    expect(formatLifeYears(h.lifeYears)).toBe("b. 1983");
    expect(raw.note).toContain("Housel's birth year, 1983, is inferred from dated ages");
  });

  it("never guesses years: unverified birth years stay null", () => {
    expect(formatLifeYears({ born: null, died: null })).toBe("life years not verified");
  });

  it("formats living and deceased members", () => {
    expect(formatLifeYears({ born: 1944, died: null })).toBe("b. 1944");
    expect(formatLifeYears({ born: 1894, died: 1976 })).toBe("1894-1976");
  });
});

describe("council validation", () => {
  it("rejects a broken fixture with a clear error naming the path", () => {
    const broken = structuredClone(raw);
    broken.members[2].sourceIds = [];
    broken.members[3].initials = "x";
    expect(() => parseCouncil(broken)).toThrow(CouncilDataError);
    expect(() => parseCouncil(broken)).toThrow(/members\.2\.sourceIds/);
    expect(() => parseCouncil(broken)).toThrow(/members\.3\.initials/);
  });

  it("rejects the wrong member count and duplicate ids", () => {
    const short = structuredClone(raw);
    short.members.pop();
    expect(() => parseCouncil(short)).toThrow(CouncilDataError);
    const dup = structuredClone(raw);
    dup.members[1].id = dup.members[0].id;
    expect(() => parseCouncil(dup)).toThrow(/unique/);
  });

  it("rejects a death year before the birth year", () => {
    const bad = structuredClone(raw);
    bad.members[0].lifeYears = { born: 2000, died: 1990 };
    expect(() => parseCouncil(bad)).toThrow(/died must not be before born/);
  });
});

describe("loadCouncil", () => {
  it("loads and validates fetched JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify(raw))),
    );
    expect((await loadCouncil("/council.json")).members).toHaveLength(8);
  });

  it("rejects HTTP errors and non-JSON bodies", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("no", { status: 404 })),
    );
    await expect(loadCouncil("/x.json")).rejects.toThrow(/HTTP 404/);
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("<html>")),
    );
    await expect(loadCouncil("/x.json")).rejects.toThrow(/not valid JSON/);
  });

  it("rejects a file that fails the schema", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ version: 1 }))),
    );
    await expect(loadCouncil("/x.json")).rejects.toThrow(CouncilDataError);
  });
});
