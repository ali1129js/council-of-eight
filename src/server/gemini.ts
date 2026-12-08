import type { CallModel } from "./councilHandler.js";

/** Free-tier model (Gemini API pricing page, read 08.12.2026). Override with GEMINI_MODEL. */
export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
export const GEMINI_TIMEOUT_MS = 25_000;

export class ModelHttpError extends Error {
  constructor(readonly status: number) {
    super(`Gemini returned HTTP ${status}`);
    this.name = "ModelHttpError";
  }
}

interface GeminiReply {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
}

/**
 * Calls the Gemini REST API. The key travels in a request header, never in the URL, so it
 * does not end up in access logs. Error bodies are not read, so nothing is echoed back.
 */
export function createGeminiCall(
  model: string = DEFAULT_GEMINI_MODEL,
  fetchImpl: typeof fetch = fetch,
): CallModel {
  return async ({ apiKey, system, turns }) => {
    const res = await fetchImpl(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: turns.map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
          generationConfig: { responseMimeType: "application/json" },
        }),
        signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
      },
    );
    if (!res.ok) throw new ModelHttpError(res.status);
    const data = (await res.json()) as GeminiReply;
    const text = (data.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("");
    if (text.trim().length === 0) throw new Error("Gemini returned no text");
    return text;
  };
}
