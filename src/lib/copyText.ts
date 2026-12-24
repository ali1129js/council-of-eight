import { tally, type Answer, type Vote } from "./answer";
import type { Member } from "./council";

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

/** CN-28: one member's vote and reason as plain text: "{name}: {stance}", then the reason. */
export function formatMemberVote(
  member: Pick<Member, "name">,
  vote: Pick<Vote, "stance" | "reason">,
): string {
  return `${member.name}: ${vote.stance}\n${vote.reason}`;
}
