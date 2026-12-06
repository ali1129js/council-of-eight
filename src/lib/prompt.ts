import { formatLifeYears, type Council, type Member } from "./council";

/** Lines that must appear in every system prompt. */
export const GUARDRAIL_LINES = [
  "Each vote is an interpretation of that member's published principles. It is not a quote and not an endorsement.",
  "Use quotation marks only for text that appears in the source material listed for that member.",
  "Show each member's life years on the card.",
  "Do not give buy or sell orders, and do not tell the reader to buy, sell or place an order.",
  "This is AI-generated education, not investment advice.",
  "Do not ask for or use personal identifiers, tax ids, account numbers or salary.",
  "If the user adds context, use it for this request only. Do not store it or log it.",
] as const;

export const CONTEXT_HEADING = "User context (this request only; do not store it):";
export const MAX_CONTEXT_LENGTH = 1000;
export const MAX_QUESTION_LENGTH = 500;

export interface PromptRequest {
  question: string;
  context?: string;
}

export interface BuiltPrompt {
  system: string;
  user: string;
}

export function formatMemberBlock(member: Member): string {
  const rules = member.coreRules.map((rule) => `- ${rule}`).join("\n");
  return [
    `## ${member.name} (${member.initials}) - ${formatLifeYears(member.lifeYears)}`,
    `Tagline: ${member.tagline}`,
    "Core rules:",
    rules,
    `Typical question: ${member.typicalQuestion}`,
    `Blind spots: ${member.blindSpots}`,
    `Source ids: ${member.sourceIds.join(", ")}`,
  ].join("\n");
}

/** Build the system prompt from the council data file. No user text belongs here. */
export function buildSystemPrompt(council: Council): string {
  const members = council.members.map(formatMemberBlock).join("\n\n");
  return [
    "You are the Council of Eight. For one money or investing question, write eight votes and one decision card.",
    ...GUARDRAIL_LINES,
    council.note ? `Data note: ${council.note}` : "",
    "The eight members, from the council data file:",
    members,
  ]
    .filter((line) => line.length > 0)
    .join("\n\n");
}

export function normaliseContext(context: string | undefined): string | undefined {
  if (context === undefined) return undefined;
  const trimmed = context.trim().replace(/\s+/g, " ");
  if (trimmed.length === 0) return undefined;
  return trimmed.slice(0, MAX_CONTEXT_LENGTH);
}

/** The user message. Context is included only when the visitor actually wrote some. */
export function buildUserPrompt(question: string, context?: string): string {
  const asked = question.trim().replace(/\s+/g, " ");
  const extra = normaliseContext(context);
  if (!extra) return `Question: ${asked}`;
  return `Question: ${asked}\n\n${CONTEXT_HEADING}\n${extra}`;
}

export function buildPrompt(council: Council, request: PromptRequest): BuiltPrompt {
  return {
    system: buildSystemPrompt(council),
    user: buildUserPrompt(request.question, request.context),
  };
}
