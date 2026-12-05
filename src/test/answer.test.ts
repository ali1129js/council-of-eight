import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { AnswerFormatError, MEMBER_IDS, countSentences, parseAnswer, tally } from "../lib/answer";
import { parseCouncil } from "../lib/council";
import { MAX_QUESTION_LENGTH, QuestionError, mockAnswer, pickScenario } from "../lib/mockEngine";
import { SCENARIOS } from "../lib/mockFixtures";

const valid = () => structuredClone(mockAnswer("what about an index fund?"));

describe("member ids", () => {
  it("match the council data file, in order", () => {
    const council = parseCouncil(JSON.parse(readFileSync("public/council.json", "utf8")));
    expect(council.members.map((m) => m.id)).toEqual([...MEMBER_IDS]);
  });
});

describe("countSentences", () => {
  it("counts by closing punctuation", () => {
    expect(countSentences("One. Two.")).toBe(2);
    expect(countSentences("One! Two? Three.")).toBe(3);
    expect(countSentences("Just one")).toBe(1);
    expect(countSentences("Costs 1.5 percent. Fine.")).toBe(2);
  });
});

describe("fixtures", () => {
  it.each(SCENARIOS.map((s) => s.id))("scenario %s validates with all 8 members", (id) => {
    const scenario = SCENARIOS.find((s) => s.id === id)!;
    const answer = mockAnswer(scenario.keywords[0] ?? "something else entirely");
    expect(answer.votes.map((v) => v.memberId)).toEqual([...MEMBER_IDS]);
    expect(pickScenario(scenario.keywords[0] ?? "nothing").id).toBe(id);
    for (const vote of answer.votes) {
      expect(countSentences(vote.reason)).toBeGreaterThanOrEqual(2);
      expect(countSentences(vote.reason)).toBeLessThanOrEqual(3);
      expect(vote.questionBack.endsWith("?")).toBe(true);
    }
  });

  it("never put words in quotation marks (votes are interpretations)", () => {
    for (const s of SCENARIOS) {
      for (const v of Object.values(s.votes)) expect(v.reason).not.toMatch(/["“”]/);
    }
  });

  it("have a decision verdict that matches the vote tally", () => {
    for (const s of SCENARIOS) {
      const counts = tally(MEMBER_IDS.map((id) => ({ memberId: id, ...s.votes[id]! })));
      const top = Math.max(counts.For, counts.Against, counts.Neutral);
      expect(counts[s.decision.verdict]).toBe(top);
    }
  });
});

describe("mock engine", () => {
  it("is deterministic and ignores spacing and case", () => {
    const a = mockAnswer("Should I buy Tesla stock?");
    const b = mockAnswer("  should i   BUY tesla stock? ");
    expect(a).toEqual(b);
    expect(mockAnswer("Should I buy Tesla stock?")).toEqual(a);
  });

  it("answers without network or key", () => {
    const original = globalThis.fetch;
    globalThis.fetch = (() => {
      throw new Error("network used");
    }) as typeof fetch;
    try {
      expect(mockAnswer("Is bitcoin a good idea?").decision.verdict).toBe("Against");
    } finally {
      globalThis.fetch = original;
    }
  });

  it("falls back to the general scenario", () => {
    expect(pickScenario("how should I think about money?").id).toBe("general");
  });

  it("rejects an empty or too long question", () => {
    expect(() => mockAnswer("   ")).toThrow(QuestionError);
    expect(() => mockAnswer("x".repeat(MAX_QUESTION_LENGTH + 1))).toThrow(QuestionError);
  });
});

describe("answer schema", () => {
  it("accepts the mock answer", () => {
    expect(() => parseAnswer(valid())).not.toThrow();
  });

  it("rejects fewer than 8 votes", () => {
    const a = valid();
    a.votes.pop();
    expect(() => parseAnswer(a)).toThrow(AnswerFormatError);
  });

  it("rejects a member voting twice", () => {
    const a = valid();
    a.votes[1]!.memberId = "buffett";
    expect(() => parseAnswer(a)).toThrow(/exactly once/);
  });

  it("rejects an unknown stance and an unknown member", () => {
    const a = valid() as unknown as { votes: Record<string, unknown>[] };
    a.votes[0]!.stance = "Maybe";
    expect(() => parseAnswer(a)).toThrow(AnswerFormatError);
    const b = valid() as unknown as { votes: Record<string, unknown>[] };
    b.votes[0]!.memberId = "madoff";
    expect(() => parseAnswer(b)).toThrow(AnswerFormatError);
  });

  it("rejects a reason that is one or four sentences", () => {
    const a = valid();
    a.votes[0]!.reason = "Only one sentence.";
    expect(() => parseAnswer(a)).toThrow(/2 to 3 sentences/);
    a.votes[0]!.reason = "One. Two. Three. Four.";
    expect(() => parseAnswer(a)).toThrow(/2 to 3 sentences/);
  });

  it("rejects a question back that is not a question", () => {
    const a = valid();
    a.votes[0]!.questionBack = "Think about it.";
    expect(() => parseAnswer(a)).toThrow(/must be a question/);
  });

  it("rejects a missing decision field and non-object input", () => {
    const a = valid() as unknown as { decision: Record<string, unknown> };
    delete a.decision.keyDissent;
    expect(() => parseAnswer(a)).toThrow(/decision.keyDissent/);
    expect(() => parseAnswer("not an answer")).toThrow(AnswerFormatError);
    expect(() => parseAnswer(null)).toThrow(AnswerFormatError);
  });
});
