import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  CONTEXT_HEADING,
  GUARDRAIL_LINES,
  buildPrompt,
  buildSystemPrompt,
  buildUserPrompt,
  formatMemberBlock,
  normaliseContext,
} from "../lib/prompt";
import { formatLifeYears, parseCouncil } from "../lib/council";

const council = parseCouncil(
  JSON.parse(readFileSync(resolve("public/council.json"), "utf8")) as unknown,
);

const PERSONAL_MARKERS = ["Steuer-ID", "Steuer-IdNr", "IBAN", "Gehalt", "ali1129"];

describe("system prompt, from the data file", () => {
  const system = buildSystemPrompt(council);

  it("includes every guardrail line", () => {
    for (const line of GUARDRAIL_LINES) {
      expect(system).toContain(line);
    }
  });

  it("includes all eight members, their life years, rules and source ids", () => {
    expect(council.members).toHaveLength(8);
    for (const member of council.members) {
      expect(system).toContain(member.name);
      expect(system).toContain(formatLifeYears(member.lifeYears));
      expect(system).toContain(member.coreRules[0]);
      expect(system).toContain(member.sourceIds[0]);
      expect(system).toContain(formatMemberBlock(member));
    }
  });

  it("includes the data-file note and does not include a user question", () => {
    expect(council.note).toBeTruthy();
    expect(system).toContain(council.note!);
    expect(system).not.toContain("Question:");
    expect(system).not.toContain(CONTEXT_HEADING);
  });
});

describe("user prompt and context", () => {
  it("omits the context block when no context is given, including blank text", () => {
    expect(buildUserPrompt("  Should I buy an index fund?  ")).toBe(
      "Question: Should I buy an index fund?",
    );
    expect(buildUserPrompt("Should I buy an index fund?", "   ")).toBe(
      "Question: Should I buy an index fund?",
    );
    expect(buildUserPrompt("Should I buy an index fund?")).not.toContain(CONTEXT_HEADING);
  });

  it("includes context only when the visitor wrote some", () => {
    const user = buildUserPrompt("Should I buy an index fund?", "  I already hold a world ETF.  ");
    expect(user).toContain("Question: Should I buy an index fund?");
    expect(user).toContain(CONTEXT_HEADING);
    expect(user).toContain("I already hold a world ETF.");
    expect(user.indexOf(CONTEXT_HEADING)).toBeGreaterThan(user.indexOf("Question:"));
  });

  it("treats whitespace-only context as absent and trims real context", () => {
    expect(normaliseContext(undefined)).toBeUndefined();
    expect(normaliseContext("   \n\t  ")).toBeUndefined();
    expect(normaliseContext("  cash  buffer  ")).toBe("cash buffer");
  });
});

describe("built prompts stay free of personal data", () => {
  it("does not put personal-data markers into the system or user prompt", () => {
    const prompt = buildPrompt(council, {
      question: "Should I add more to a global index fund?",
      context: "I already invest a set amount each month.",
    });
    const text = `${prompt.system}\n${prompt.user}`;
    for (const marker of PERSONAL_MARKERS) {
      expect(text.toLowerCase()).not.toContain(marker.toLowerCase());
    }
  });
});
