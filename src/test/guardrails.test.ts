import { describe, expect, it } from "vitest";
import { guardrailIssue, parseAnswer } from "../lib/answer";
import { mockAnswer } from "../lib/mockEngine";
import { SCENARIOS } from "../lib/mockFixtures";

const base = mockAnswer("Should I start an ETF savings plan?");

function withReason(reason: string) {
  const votes = base.votes.map((v, i) => (i === 0 ? { ...v, reason } : v));
  return { ...base, votes };
}

describe("CN-12 guardrail check on answers", () => {
  it("rejects a reason with straight or typographic quotation marks", () => {
    for (const q of ['"', "\u201C", "\u201D", "\u201E", "\u00AB"]) {
      const reason = `He liked ${q}cheap funds${q} a lot. Costs matter most.`;
      expect(() => parseAnswer(withReason(reason))).toThrow(/quotation marks/);
    }
  });

  it("allows apostrophes, so normal English still passes", () => {
    expect(() =>
      parseAnswer(withReason("It's a sound default for most people. Don't overthink it.")),
    ).not.toThrow();
  });

  it.each([
    "Buy now while it is cheap. It will go up.",
    "You should sell now. The market looks weak.",
    "Place an order today. Waiting costs money.",
    "Jetzt kaufen ist klug. Das ist sicher.",
    "Sofort verkaufen. Das ist besser.",
  ])("rejects order wording: %s", (reason) => {
    expect(() => parseAnswer(withReason(reason))).toThrow(/buy, sell or order/);
  });

  it("checks the decision text too", () => {
    const bad = { ...base, decision: { ...base.decision, forYou: "Buy an ETF today." } };
    expect(() => parseAnswer(bad)).toThrow(/decision.forYou/);
  });

  it("does not flag words that only contain the letters, like border or seller-free", () => {
    expect(guardrailIssue("The border between saving and investing is fuzzy.")).toBeNull();
    expect(guardrailIssue("Bonds are boring, and that is fine.")).toBeNull();
  });

  it("every offline fixture still passes", () => {
    for (const s of SCENARIOS) {
      for (const v of Object.values(s.votes)) expect(guardrailIssue(v.reason)).toBeNull();
      expect(guardrailIssue(s.decision.consensus)).toBeNull();
      expect(guardrailIssue(s.decision.keyDissent)).toBeNull();
      expect(guardrailIssue(s.decision.forYou)).toBeNull();
    }
  });
});
