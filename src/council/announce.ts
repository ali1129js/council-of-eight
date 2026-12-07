import { tally, type Answer } from "../lib/answer";

export type ResultState =
  | { kind: "empty" }
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "done"; answer: Answer };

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
      return `The council answered. Verdict: ${state.answer.decision.verdict}. ${c.For} For, ${c.Against} Against, ${c.Neutral} Neutral.`;
    }
  }
}
