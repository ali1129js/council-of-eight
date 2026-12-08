import { tally, type Answer } from "../lib/answer";
import { SOURCE_LABEL, type AnswerSource } from "../lib/engine";

export type ResultState =
  | { kind: "empty" }
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "done"; answer: Answer; source: AnswerSource; notice?: string };

/** Short sentence for the live region, so screen readers hear the outcome once. */
export function announce(state: ResultState): string {
  switch (state.kind) {
    case "empty":
      return "";
    case "loading":
      return "The council is thinking.";
    case "error":
      return `The council could not answer: ${state.message}`;
    case "done": {
      const c = tally(state.answer.votes);
      const label = SOURCE_LABEL[state.source];
      return `The council answered (${label}). Final call: ${state.answer.decision.verdict}. ${c.For} For, ${c.Against} Against, ${c.Neutral} Neutral.`;
    }
  }
}
