import { z } from "zod";
import { AnswerFormatError, parseAnswer, type Answer } from "../lib/answer.js";
import type { Council } from "../lib/council.js";
import {
  MAX_CONTEXT_LENGTH,
  MAX_QUESTION_LENGTH,
  buildModelPrompt,
  buildRepairPrompt,
} from "../lib/prompt.js";
import {
  DEFAULT_RETRY,
  FatalModelError,
  RetriesExhaustedError,
  callWithRetry,
  type RetryOptions,
  type RetryState,
} from "./reliability.js";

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

/** One model's reply, and which model wrote it. */
export interface ModelResult {
  text: string;
  model: string;
}

/**
 * One call to one model: the prompt plus the model name and a timeout. It throws on any
 * failure and does not retry; reliability.ts does that. Tests pass a fake.
 */
export type CallModel = (call: ModelCall & { model: string; timeoutMs: number }) => Promise<string>;

/** How many times a reply that fails validation is sent back for correction. */
export const MAX_REPAIRS = 2;

export interface HandlerDeps {
  /** Read from process.env.GEMINI_API_KEY by the route. Never sent back, never logged. */
  apiKey: string | undefined;
  council: Council;
  callModel: CallModel;
  /** Overrides for models, tries, time budget and the clock. Defaults are in DEFAULT_RETRY. */
  retry?: Partial<RetryOptions>;
  /** Optional logger for failure kinds only. The question and context are never passed to it. */
  log?: (message: string) => void;
}

/** Which model answered and how hard it was. No secrets and nothing from the question. */
export interface AnswerMeta {
  model: string;
  /** Model calls made for this request, including retries and repair requests. */
  attempts: number;
  /** True when the first reply failed validation and a corrected one was used. */
  repaired: boolean;
  elapsedMs: number;
}

export type CouncilResponseBody =
  | { source: "ai"; answer: Answer; meta: AnswerMeta }
  | {
      error: "bad_request" | "too_large" | "not_configured" | "model_failed";
      message: string;
      attempts?: number;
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
  const options: RetryOptions = { ...DEFAULT_RETRY, ...deps.retry };
  const state: RetryState = { attempts: 0, startedAt: options.now() };
  const failed = (message: string): HandlerResult => ({
    status: 502,
    body: { error: "model_failed", message, attempts: state.attempts },
  });

  // The model that wrote the last reply goes first, so a repair stays with the same model.
  let models = options.models;
  for (let repair = 0; repair <= MAX_REPAIRS; repair++) {
    let reply;
    try {
      reply = await callWithRetry(
        { apiKey, system: prompt.system, turns },
        deps.callModel,
        { ...options, models },
        state,
        log,
      );
    } catch (error) {
      if (error instanceof RetriesExhaustedError || error instanceof FatalModelError) {
        log(`council: gave up (${error.name}, ${state.attempts} calls)`);
      } else {
        log(`council: model call failed (${error instanceof Error ? error.name : "unknown"})`);
      }
      return failed("The AI could not answer just now.");
    }
    models = [reply.model, ...options.models.filter((m) => m !== reply.model)];
    try {
      return {
        status: 200,
        body: {
          source: "ai",
          answer: parseModelReply(reply.text),
          meta: {
            model: reply.model,
            attempts: state.attempts,
            repaired: repair > 0,
            elapsedMs: options.now() - state.startedAt,
          },
        },
      };
    } catch (error) {
      if (!(error instanceof AnswerFormatError)) throw error;
      log(`council: reply failed validation (${reply.model}): ${error.message.slice(0, 300)}`);
      if (repair === MAX_REPAIRS) break;
      turns.push(
        { role: "model", text: reply.text },
        { role: "user", text: buildRepairPrompt(error.message) },
      );
    }
  }
  log("council: reply failed validation after repairs");
  return failed("The AI reply did not pass the checks.");
}
