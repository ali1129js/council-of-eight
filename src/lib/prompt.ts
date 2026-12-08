import { formatLifeYears, type Council, type Member } from "./council.js";

/** Lines that must appear in every system prompt. */
export const GUARDRAIL_LINES = [
  "Each vote is an interpretation of that member's published principles. It is not a quote and not an endorsement.",
  "Never put quotation marks in a reason or in the decision. Write every vote in your own words, as an interpretation, never as a quote.",
  "Show each member's life years on the card.",
  "Do not give buy or sell orders. Do not use the words buy, sell or order (or kaufen, verkaufen) in reasons or in the decision.",
  "A checker rejects the whole reply if a reason or the decision contains the words buy, sell or order, even in phrases like 'in order to' or 'order of magnitude'. Write 'to' instead of 'in order to', and use words like own, hold, add, reduce or exit instead of buy and sell.",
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

/** Shape of one vote in the JSON reply. */
const VOTE_SHAPE = `{"memberId": string, "stance": "For" | "Against" | "Neutral", "reason": string, "questionBack": string}`;

/** Output contract for the model. The server validates the reply against the Zod answer schema. */
export function buildOutputFormat(council: Council): string {
  const ids = council.members.map((m) => m.id).join(", ");
  return [
    "Reply with JSON only, no markdown, in exactly this shape:",
    `{"votes": [${VOTE_SHAPE}, ... eight votes ...], "decision": {"verdict": "For" | "Against" | "Neutral", "consensus": string, "keyDissent": string, "forYou": string}}`,
    `Give exactly one vote per member, in this order of memberId: ${ids}.`,
    "Each reason is 2 to 3 short sentences that a beginner understands. Each questionBack is one question ending with a question mark.",
    "The decision verdict follows the majority. consensus, keyDissent and forYou are one or two plain sentences each.",
  ].join("\n");
}

/** The full prompt the server sends to the model: guardrails, member data and output format. */
export function buildModelPrompt(council: Council, request: PromptRequest): BuiltPrompt {
  const base = buildPrompt(council, request);
  return { system: `${base.system}\n\n${buildOutputFormat(council)}`, user: base.user };
}

/** Second attempt after a reply failed validation. The problems are listed, the question is not repeated in logs. */
export function buildRepairPrompt(problems: string): string {
  return [
    "Your previous reply did not pass validation:",
    problems,
    "Rewrite only the fields named above, avoiding the words or marks they mention, and keep every other field. Return the complete corrected JSON only, in the same shape, following every rule above.",
  ].join("\n");
}
