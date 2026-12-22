import { MAX_QUESTION_LENGTH } from "./prompt";

export type QuestionLengthState = "ok" | "near" | "over";

export interface QuestionLengthInfo {
  length: number;
  limit: number;
  remaining: number;
  state: QuestionLengthState;
  hint: string;
}

export const SOFT_NEAR_RATIO = 0.8;

export function evaluateQuestionLength(
  text: string,
  limit: number = MAX_QUESTION_LENGTH,
): QuestionLengthInfo {
  const length = text.length;
  const remaining = limit - length;
  let state: QuestionLengthState = "ok";
  if (length > limit) {
    state = "over";
  } else if (length >= Math.floor(limit * SOFT_NEAR_RATIO)) {
    state = "near";
  }

  const hint =
    state === "over"
      ? `${length} / ${limit} characters — ${Math.abs(remaining)} over the suggested limit.`
      : state === "near"
        ? `${length} / ${limit} characters — ${remaining} left.`
        : `${length} / ${limit} characters`;

  return { length, limit, remaining, state, hint };
}
