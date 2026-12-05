import { MEMBER_IDS, parseAnswer, type Answer } from "./answer";
import { SCENARIOS, type Scenario } from "./mockFixtures";

export const MAX_QUESTION_LENGTH = 500;

export class QuestionError extends Error {
  constructor(detail: string) {
    super(detail);
    this.name = "QuestionError";
  }
}

/** Lowercase, trim and collapse spaces so equal questions give equal answers. */
export function normaliseQuestion(question: string): string {
  return question.trim().replace(/\s+/g, " ").toLowerCase();
}

/** Pick the scenario by keyword in a fixed order. The last scenario is the fallback. */
export function pickScenario(question: string): Scenario {
  const text = normaliseQuestion(question);
  const hit = SCENARIOS.find((s) => s.keywords.some((k) => text.includes(k)));
  const fallback = SCENARIOS[SCENARIOS.length - 1];
  if (!hit && !fallback) throw new Error("no fixture scenarios defined");
  return (hit ?? fallback) as Scenario;
}

/**
 * Deterministic offline answer: no network, no key, no clock, no randomness.
 */
export function mockAnswer(question: string): Answer {
  const text = normaliseQuestion(question);
  if (text.length === 0) throw new QuestionError("Ask a question first.");
  if (text.length > MAX_QUESTION_LENGTH) {
    throw new QuestionError(`Keep the question under ${MAX_QUESTION_LENGTH} characters.`);
  }
  const scenario = pickScenario(text);
  const votes = MEMBER_IDS.map((memberId) => {
    const v = scenario.votes[memberId];
    if (!v) throw new Error(`fixture ${scenario.id} has no vote for ${memberId}`);
    return { memberId, ...v };
  });
  return parseAnswer({ votes, decision: scenario.decision });
}
