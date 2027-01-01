import { tally, type Answer } from "./answer";
import type { Council } from "./council";
import { SOURCE_LABEL, type AnswerSource } from "./engine";

export interface SessionMarkdownInput {
  question?: string | undefined;
  answer: Answer | null;
  members?: Council["members"] | undefined;
  /** Added by saved decisions, so the export keeps the source and the education disclaimer. */
  source?: AnswerSource;
  savedAt?: string;
}

/** Escapes heading-breaking newlines and leading markdown control characters in inline text. */
export function escapeMarkdownInline(text: string): string {
  return text
    .replace(/\r?\n+/g, " ")
    .replace(/([\\`*_{}[\]()#+!|])/g, "\\$1")
    .trim();
}

/** Formats a council session (question, seat responses, final decision) as Markdown. */
export function formatSessionMarkdown({
  question,
  answer,
  members = [],
  source,
  savedAt,
}: SessionMarkdownInput): string {
  const cleanQuestion = question?.trim() ? escapeMarkdownInline(question) : "Council Session";
  if (!answer) {
    return `# ${cleanQuestion}\n\n_No council response yet._\n`;
  }

  const nameById = new Map(members.map((m) => [m.id, m.name]));
  const counts = tally(answer.votes);
  const { decision } = answer;

  const lines: string[] = [
    `# ${cleanQuestion}`,
    "",
    "## Final call",
    "",
    `- **Verdict:** ${decision.verdict} (${counts.For} For, ${counts.Against} Against, ${counts.Neutral} Neutral)`,
    `- **Consensus:** ${decision.consensus}`,
    `- **Key dissent:** ${decision.keyDissent}`,
    `- **For you:** ${decision.forYou}`,
    "",
    "## Council seats",
    "",
  ];

  for (const vote of answer.votes) {
    const label = nameById.get(vote.memberId) ?? vote.memberId;
    lines.push(`### ${label} — ${vote.stance}`, "", vote.reason, "");
  }

  if (source) {
    if (savedAt) lines.push("Saved: " + savedAt, "");
    lines.push("Source: " + SOURCE_LABEL[source], "");
    lines.push(
      "Each vote is an AI interpretation of that investor's published principles. It is not a quote and not an endorsement.",
      "",
      "AI-generated education, not investment advice.",
      "",
    );
  }
  return lines.join("\n");
}

/** Triggers a browser download of the council session as a .md file. */
export function downloadSessionMarkdown(
  input: SessionMarkdownInput,
  filename = "council-session.md",
): void {
  const md = formatSessionMarkdown(input);
  const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
