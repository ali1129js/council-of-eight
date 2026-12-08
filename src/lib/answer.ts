import { z } from "zod";

/** Member ids in council order. A test keeps this list equal to public/council.json. */
export const MEMBER_IDS = [
  "buffett",
  "lynch",
  "bogle",
  "graham",
  "munger",
  "marks",
  "housel",
  "kostolany",
] as const;

export const stanceSchema = z.enum(["For", "Against", "Neutral"]);
export type Stance = z.infer<typeof stanceSchema>;

/** Count sentences by their closing punctuation. "2-3 sentences" is part of the answer contract. */
export function countSentences(text: string): number {
  return text
    .split(/[.!?]+(?:\s+|$)/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0).length;
}

/** Straight and typographic double quotes, plus guillemets. Apostrophes stay allowed. */
export const QUOTE_MARKS = /["\u201C\u201D\u201E\u00AB\u00BB]/;
/** Order wording in English and German: buy, sell, order, kaufen, verkaufen and their forms. */
export const ORDER_WORDING =
  /\b(buy|buys|buying|bought|sell|sells|selling|sold|orders?|ordering|ordered|kaufen|kauf|kauft|verkaufen|verkauf|verkauft)\b/i;

/**
 * CN-12 guardrail check for text shown as the council's own words. Returns the problem, or
 * null when the text is clean. Quotation marks would look like a real quote, and order
 * wording would read like an instruction to trade.
 */
export function guardrailIssue(text: string): string | null {
  if (QUOTE_MARKS.test(text)) return "must not contain quotation marks (votes are not quotes)";
  if (ORDER_WORDING.test(text)) return "must not contain buy, sell or order wording";
  return null;
}

const guardedText = z
  .string()
  .trim()
  .min(1)
  .superRefine((text, ctx) => {
    const issue = guardrailIssue(text);
    if (issue) ctx.addIssue({ code: "custom", message: issue });
  });

const reasonSchema = guardedText.refine((text) => {
  const n = countSentences(text);
  return n >= 2 && n <= 3;
}, "reason must be 2 to 3 sentences");

export const voteSchema = z.object({
  memberId: z.enum(MEMBER_IDS),
  stance: stanceSchema,
  reason: reasonSchema,
  /** Kept in the data and engine output for a future learned-investor mode; hidden in the UI. */
  questionBack: z.string().trim().min(1).endsWith("?", "questionBack must be a question"),
});

export const decisionSchema = z.object({
  verdict: stanceSchema,
  consensus: guardedText,
  keyDissent: guardedText,
  forYou: guardedText,
});

export const answerSchema = z
  .object({
    votes: z.array(voteSchema).length(8),
    decision: decisionSchema,
  })
  .superRefine((answer, ctx) => {
    const seen = new Set(answer.votes.map((v) => v.memberId));
    if (seen.size !== answer.votes.length) {
      ctx.addIssue({ code: "custom", message: "each member votes exactly once", path: ["votes"] });
    }
  });

export type Vote = z.infer<typeof voteSchema>;
export type Decision = z.infer<typeof decisionSchema>;
export type Answer = z.infer<typeof answerSchema>;

export class AnswerFormatError extends Error {
  constructor(detail: string) {
    super(`Council answer is invalid: ${detail}`);
    this.name = "AnswerFormatError";
  }
}

/** Validate a model or mock answer. Throws AnswerFormatError listing the failing paths. */
export function parseAnswer(raw: unknown): Answer {
  const result = answerSchema.safeParse(raw);
  if (!result.success) {
    const detail = result.error.issues
      .map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`)
      .join("; ");
    throw new AnswerFormatError(detail);
  }
  return result.data;
}

/** Tally of stances, used for the decision card and for tests. */
export function tally(votes: readonly Vote[]): Record<Stance, number> {
  const counts: Record<Stance, number> = { For: 0, Against: 0, Neutral: 0 };
  for (const vote of votes) counts[vote.stance] += 1;
  return counts;
}
