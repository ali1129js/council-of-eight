import { tally, type Answer } from "./answer";

/** Copy plain text with the async Clipboard API. Resolves false when unavailable or denied. */
export async function copyText(text: string): Promise<boolean> {
  if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) return false;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/** The council's final call as plain text, ready to paste anywhere. */
export function formatDecision(answer: Answer): string {
  const { decision } = answer;
  const c = tally(answer.votes);
  return [
    `Final call: ${decision.verdict} (${c.For} For, ${c.Against} Against, ${c.Neutral} Neutral)`,
    `Consensus: ${decision.consensus}`,
    `Key dissent: ${decision.keyDissent}`,
    `For you: ${decision.forYou}`,
  ].join("\n");
}
