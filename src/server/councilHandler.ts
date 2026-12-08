import { z } from "zod";
import { AnswerFormatError, parseAnswer, type Answer } from "../lib/answer.js";
import type { Council } from "../lib/council.js";
import {
  MAX_CONTEXT_LENGTH,
  MAX_QUESTION_LENGTH,
  buildModelPrompt,
  buildRepairPrompt,
} from "../lib/prompt.js";

/** Hard cap on the raw request body, checked before JSON parsing. */
export const MAX_BODY_CHARS = 4000;

export const councilRequestSchema = z
  .object({
    question: z.string().trim().min(1).max(MAX_QUESTION_LENGTH),
    context: z.string().max(MAX_CONTEXT_LENGTH).optional(),
  })
  .strict();

export interface ModelTurn {
  role: "user" | "model";
  text: string;
}

export interface ModelCall {
  apiKey: string;
  system: string;
  turns: readonly ModelTurn[];
}

/** Anything that sends a prompt to a model and returns its raw text. Tests pass a fake. */
export type CallModel = (call: ModelCall) => Promise<string>;

export interface HandlerDeps {
  /** Read from process.env.GEMINI_API_KEY by the route. Never sent back, never logged. */
  apiKey: string | undefined;
  council: Council;
  callModel: CallModel;
  /** Optional logger for failure kinds only. The question and context are never passed to it. */
  log?: (message: string) => void;
}

export type CouncilResponseBody =
  | { source: "ai"; answer: Answer }
  | {
      error: "bad_request" | "too_large" | "not_configured" | "model_failed";
      message: string;
    };

export interface HandlerResult {
  status: number;
  body: CouncilResponseBody;
}

/** Strip an optional ```json fence, parse, and validate against the answer schema. */
export function parseModelReply(text: string): Answer {
  const trimmed = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  let raw: unknown;
  try {
    raw = JSON.parse(trimmed);
  } catch {
    throw new AnswerFormatError("(root): reply is not valid JSON");
  }
  return parseAnswer(raw);
}

/**
 * The whole /api/council flow, free of HTTP details so it can be tested with a mocked model:
 * validate input, build the guarded prompt, call the model, validate, and retry once with
 * the validation problems if the first reply fails.
 */
export async function handleCouncil(rawBody: string, deps: HandlerDeps): Promise<HandlerResult> {
  const log = deps.log ?? (() => undefined);
  if (rawBody.length > MAX_BODY_CHARS) {
    return { status: 413, body: { error: "too_large", message: "The request is too long." } };
  }
  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return { status: 400, body: { error: "bad_request", message: "Send JSON." } };
  }
  const parsed = councilRequestSchema.safeParse(json);
  if (!parsed.success) {
    return {
      status: 400,
      body: {
        error: "bad_request",
        message: `Ask a question of 1 to ${MAX_QUESTION_LENGTH} characters.`,
      },
    };
  }
  const apiKey = deps.apiKey?.trim();
  if (!apiKey) {
    return {
      status: 503,
      body: { error: "not_configured", message: "AI answers are not switched on." },
    };
  }

  const { question, context } = parsed.data;
  const prompt = buildModelPrompt(
    deps.council,
    context === undefined ? { question } : { question, context },
  );
  const turns: ModelTurn[] = [{ role: "user", text: prompt.user }];

  for (let attempt = 1; attempt <= 2; attempt++) {
    let text: string;
    try {
      text = await deps.callModel({ apiKey, system: prompt.system, turns });
    } catch (error) {
      const status = (error as { status?: unknown }).status;
      log(
        `council: model call failed (${error instanceof Error ? error.name : "unknown"}, status ${String(status)}, attempt ${attempt})`,
      );
      return {
        status: 502,
        body: { error: "model_failed", message: "The AI could not answer just now." },
      };
    }
    try {
      return { status: 200, body: { source: "ai", answer: parseModelReply(text) } };
    } catch (error) {
      if (!(error instanceof AnswerFormatError) || attempt === 2) break;
      log(`council: reply failed validation: ${error.message.slice(0, 300)}`);
      turns.push({ role: "model", text }, { role: "user", text: buildRepairPrompt(error.message) });
    }
  }
  log("council: reply failed validation twice");
  return {
    status: 502,
    body: { error: "model_failed", message: "The AI reply did not pass the checks." },
  };
}
