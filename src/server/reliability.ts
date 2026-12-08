// Retry, backoff and model fallback for the Gemini call. Pure logic: the clock, the sleep and
// the random source are passed in, so tests run instantly and deterministically.
import type { CallModel, ModelCall, ModelResult } from "./councilHandler.js";

/** Free-tier text models, tried in this order. Names read from the Gemini pricing page 08.12.2026. */
export const DEFAULT_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.6-flash",
] as const;

export interface RetryOptions {
  /** Models in the order they are tried. */
  models: readonly string[];
  /** Rounds through the model list before giving up, if the budget lasts that long. */
  maxRounds: number;
  /** Total time for the whole request, below the function's maxDuration. */
  budgetMs: number;
  /** Longest a single call may take. It is also cut to the time left in the budget. */
  attemptTimeoutMs: number;
  /** Not worth starting a call with less time left than this. */
  minAttemptMs: number;
  baseDelayMs: number;
  maxDelayMs: number;
  now: () => number;
  sleep: (ms: number) => Promise<void>;
  random: () => number;
}

/** maxDuration in vercel.json is 60 s. 48 s of work leaves room for parsing and the response. */
export const DEFAULT_RETRY: RetryOptions = {
  models: DEFAULT_MODELS,
  maxRounds: 8,
  budgetMs: 48_000,
  attemptTimeoutMs: 20_000,
  minAttemptMs: 4_000,
  baseDelayMs: 1_000,
  maxDelayMs: 6_000,
  now: () => Date.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  random: () => Math.random(),
};

export class ModelHttpError extends Error {
  constructor(
    readonly status: number,
    /** From the Retry-After header, in milliseconds, when the API sent one. */
    readonly retryAfterMs?: number,
  ) {
    super(`Gemini returned HTTP ${status}`);
    this.name = "ModelHttpError";
  }
}

export class RetriesExhaustedError extends Error {
  constructor(
    readonly attempts: number,
    readonly reason: "budget" | "models",
  ) {
    super(
      reason === "budget"
        ? "The time budget ran out before a model answered"
        : "Every model failed",
    );
    this.name = "RetriesExhaustedError";
  }
}

export class FatalModelError extends Error {
  constructor(
    readonly attempts: number,
    readonly status: number,
  ) {
    super(`Gemini refused the request (HTTP ${status})`);
    this.name = "FatalModelError";
  }
}

export type FailureKind = "retry" | "next-model" | "fatal";

/**
 * 429 and 5xx are transient, and so are timeouts and network errors: retry. A 400 or 404 means
 * this model cannot take this request: go straight to the next model. 401 and 403 mean the key
 * is wrong, and no other model will help: stop.
 */
export function classifyFailure(error: unknown): FailureKind {
  if (error instanceof ModelHttpError) {
    if (error.status === 401 || error.status === 403) return "fatal";
    if (error.status === 400 || error.status === 404) return "next-model";
    return "retry";
  }
  return "retry";
}

/** Exponential backoff with equal jitter: half fixed, half random, so clients do not retry in step. */
export function backoffDelay(tryIndex: number, o: RetryOptions, retryAfterMs?: number): number {
  const exp = Math.min(o.maxDelayMs, o.baseDelayMs * 2 ** tryIndex);
  const jittered = exp / 2 + (o.random() * exp) / 2;
  return Math.max(jittered, Math.min(retryAfterMs ?? 0, o.maxDelayMs));
}

export interface RetryState {
  /** Calls made so far across the whole request (also counts repair calls). */
  attempts: number;
  startedAt: number;
}

/**
 * Send one prompt until a reply arrives or the budget is spent. Each round tries every model
 * that is still usable once, in order, with no wait between models (they have separate
 * capacity). After a round that failed, it waits with exponential backoff and jitter, then
 * goes round again. A model that answers 400 or 404 is dropped for the rest of the request.
 * `state` is shared with the caller, so attempts and the deadline cover repair requests too.
 */
export async function callWithRetry(
  call: ModelCall,
  raw: CallModel,
  options: RetryOptions,
  state: RetryState,
  log: (message: string) => void = () => undefined,
): Promise<ModelResult> {
  const deadline = state.startedAt + options.budgetMs;
  const dropped = new Set<string>();
  for (let round = 0; round < options.maxRounds; round++) {
    let retryAfterMs: number | undefined;
    for (const model of options.models) {
      if (dropped.has(model)) continue;
      const remaining = deadline - options.now();
      if (remaining < options.minAttemptMs)
        throw new RetriesExhaustedError(state.attempts, "budget");
      state.attempts += 1;
      try {
        const text = await raw({
          ...call,
          model,
          timeoutMs: Math.min(options.attemptTimeoutMs, remaining),
        });
        return { text, model };
      } catch (error) {
        const kind = classifyFailure(error);
        const status = error instanceof ModelHttpError ? error.status : undefined;
        log(
          `council: model call failed (${error instanceof Error ? error.name : "unknown"}, status ${String(status)}, ${model}, call ${state.attempts}, ${kind})`,
        );
        if (kind === "fatal") throw new FatalModelError(state.attempts, status ?? 0);
        if (kind === "next-model") dropped.add(model);
        if (error instanceof ModelHttpError && error.retryAfterMs !== undefined) {
          retryAfterMs = Math.max(retryAfterMs ?? 0, error.retryAfterMs);
        }
      }
    }
    if (dropped.size === options.models.length) break;
    const delay = backoffDelay(round, options, retryAfterMs);
    if (deadline - options.now() - delay < options.minAttemptMs) {
      throw new RetriesExhaustedError(state.attempts, "budget");
    }
    await options.sleep(delay);
  }
  throw new RetriesExhaustedError(state.attempts, "models");
}
