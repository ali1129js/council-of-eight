import { MEMBER_IDS } from "../lib/answer.js";
import type { CallModel } from "./councilHandler.js";
import { ModelHttpError } from "./reliability.js";

export { ModelHttpError } from "./reliability.js";

interface GeminiReply {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
}

const text = { type: "STRING" } as const;
const stance = { type: "STRING", enum: ["For", "Against", "Neutral"] } as const;

/**
 * Gemini structured output. The model is held to this shape, so a reply is far less likely to
 * be missing a field or to use a wrong member id. Wording rules (no quotes, no order words,
 * 2 to 3 sentences) cannot be expressed here; the Zod schema still checks them.
 */
export const RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    votes: {
      type: "ARRAY",
      minItems: 8,
      maxItems: 8,
      items: {
        type: "OBJECT",
        properties: {
          memberId: { type: "STRING", enum: [...MEMBER_IDS] },
          stance,
          reason: text,
          questionBack: text,
        },
        required: ["memberId", "stance", "reason", "questionBack"],
        propertyOrdering: ["memberId", "stance", "reason", "questionBack"],
      },
    },
    decision: {
      type: "OBJECT",
      properties: { verdict: stance, consensus: text, keyDissent: text, forYou: text },
      required: ["verdict", "consensus", "keyDissent", "forYou"],
      propertyOrdering: ["verdict", "consensus", "keyDissent", "forYou"],
    },
  },
  required: ["votes", "decision"],
  propertyOrdering: ["votes", "decision"],
} as const;

/** Read Retry-After (seconds) from the headers. The error body is never read. */
function retryAfterMs(res: Response): number | undefined {
  const seconds = Number(res.headers.get("retry-after"));
  return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : undefined;
}

/**
 * Calls the Gemini REST API once, with the model and timeout it is given. The key travels in a
 * request header, never in the URL, so it does not end up in access logs. Error bodies are
 * not read, so nothing is echoed back. Retries and fallback live in reliability.ts.
 */
export function createGeminiCall(fetchImpl: typeof fetch = fetch): CallModel {
  return async ({ apiKey, system, turns, model, timeoutMs }) => {
    const res = await fetchImpl(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: turns.map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
          generationConfig: {
            responseMimeType: "application/json",
            responseSchema: RESPONSE_SCHEMA,
          },
        }),
        signal: AbortSignal.timeout(timeoutMs),
      },
    );
    if (!res.ok) throw new ModelHttpError(res.status, retryAfterMs(res));
    const data = (await res.json()) as GeminiReply;
    const out = (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("");
    if (out.trim().length === 0) throw new Error("Gemini returned no text");
    return out;
  };
}
