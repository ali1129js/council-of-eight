import type { Answer } from "./answer";
import { mockAnswer } from "./mockEngine";

export interface AskRequest {
  question: string;
  context?: string;
}

/** Anything that turns a question into a validated council answer. */
export type AskEngine = (request: AskRequest) => Promise<Answer>;

/**
 * Default engine: the deterministic offline mock. It runs on this device, needs no key and
 * ignores the context box. A real model engine (CN-05) can be swapped in with the same shape.
 */
export const offlineEngine: AskEngine = async ({ question }) => mockAnswer(question);

/** Turn any thrown value into a short message for the error state. */
export function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim().length > 0) return error.message;
  return "Something went wrong. Please try again.";
}
