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

const reasonSchema = z
  .string()
  .trim()
  .min(1)
  .refine((text) => {
    const n = countSentences(text);
    return n >= 2 && n <= 3;
  }, "reason must be 2 to 3 sentences");

export const voteSchema = z.object({
  memberId: z.enum(MEMBER_IDS),
  stance: stanceSchema,
  reason: reasonSchema,
  questionBack: z.string().trim().min(1).endsWith("?", "questionBack must be a question"),
});

export const decisionSchema = z.object({
  verdict: stanceSchema,
  consensus: z.string().trim().min(1),
  keyDissent: z.string().trim().min(1),
  forYou: z.string().trim().min(1),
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
