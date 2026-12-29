import { parseAnswer, type Answer } from "./answer";
import { mockAnswer } from "./mockEngine";

export interface AskRequest {
  question: string;
  context?: string;
}

/** Where an answer came from. The UI labels AI answers and sample answers differently. */
export type AnswerSource = "ai" | "sample";

/** Label on the final call, so a sample answer is never mistaken for an AI one. */
export const SOURCE_LABEL: Readonly<Record<AnswerSource, string>> = {
  ai: "AI interpretation",
  sample: "Sample answer",
};

export interface CouncilReply {
  answer: Answer;
  source: AnswerSource;
  /** Short reason shown when the app fell back to the sample engine. */
  notice?: string;
}

/** Anything that turns a question into a validated council answer. */
export type AskEngine = (request: AskRequest, signal?: AbortSignal) => Promise<CouncilReply>;

/**
 * The deterministic offline mock. It runs on this device, needs no key and ignores the
 * context box.
 */
export const offlineEngine: AskEngine = async ({ question }) => ({
  answer: mockAnswer(question),
  source: "sample",
});

/** The server gives up after 75 s of work (maxDuration 90 s), so the browser waits a little longer. */
export const CLIENT_TIMEOUT_MS = 92_000;

export const NOTICE_NOT_CONFIGURED =
  "AI answers are not switched on yet, so this is a sample answer from this device.";
export const NOTICE_AI_FAILED =
  "The AI could not answer just now, so this is a sample answer from this device.";

/**
 * Default engine: ask the server function (/api/council), which holds the Gemini key. If the
 * key is missing, the call fails, or the reply does not validate, fall back to the offline
 * sample engine and say so. The key is never in the browser; only the question and the
 * optional context are sent.
 */
export function createCouncilEngine(
  fetchImpl: typeof fetch = (...args) => fetch(...args),
  url = "/api/council",
): AskEngine {
  return async (request, signal) => {
    let notice = NOTICE_AI_FAILED;
    const timeout = AbortSignal.timeout(CLIENT_TIMEOUT_MS);
    // CN-32: both the existing timeout and the user's Cancel abort the request.
    const combined = signal ? new AbortController() : null;
    const onTimeout = () => combined?.abort(timeout.reason);
    const onCancel = () => combined?.abort();
    const checkCancelled = () => {
      if (signal?.aborted) throw new DOMException("Question cancelled.", "AbortError");
    };
    try {
      checkCancelled();
      if (combined && signal) {
        timeout.addEventListener("abort", onTimeout, { once: true });
        signal.addEventListener("abort", onCancel, { once: true });
      }
      const res = await fetchImpl(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
        signal: combined ? combined.signal : timeout,
      });
      const body: unknown = await res.json().catch(() => null);
      checkCancelled();
      if (res.ok && body && typeof body === "object" && "answer" in body) {
        return { answer: parseAnswer(body.answer), source: "ai" };
      }
      if (body && typeof body === "object" && "error" in body && body.error === "not_configured") {
        notice = NOTICE_NOT_CONFIGURED;
      }
    } catch {
      // Network error or an answer that failed validation: use the sample engine below.
    } finally {
      if (combined && signal) {
        timeout.removeEventListener("abort", onTimeout);
        signal.removeEventListener("abort", onCancel);
      }
    }
    checkCancelled();
    const sample = await offlineEngine(request);
    checkCancelled();
    return { ...sample, notice };
  };
}

export const councilEngine: AskEngine = createCouncilEngine();

/** Turn any thrown value into a short message for the error state. */
export function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim().length > 0) return error.message;
  return "Something went wrong. Please try again.";
}
