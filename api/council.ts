// Vercel serverless function: POST /api/council
// Reads GEMINI_API_KEY from the environment only. The key never reaches the browser,
// and the question and context are never logged.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseCouncil, type Council } from "../src/lib/council.js";
import { handleCouncil } from "../src/server/councilHandler.js";
import { createGeminiCall } from "../src/server/gemini.js";
import { DEFAULT_MODELS } from "../src/server/reliability.js";

let council: Council | undefined;

function loadCouncilFile(): Council {
  council ??= parseCouncil(
    JSON.parse(readFileSync(join(process.cwd(), "public", "council.json"), "utf8")),
  );
  return council;
}

/** GEMINI_MODEL, when set, goes first. The free-tier fallbacks follow. */
function modelChain(): readonly string[] {
  const first = process.env.GEMINI_MODEL?.trim();
  return first ? [first, ...DEFAULT_MODELS.filter((m) => m !== first)] : DEFAULT_MODELS;
}

const headers = { "Cache-Control": "no-store" };

export async function POST(request: Request): Promise<Response> {
  const body = await request.text();
  const result = await handleCouncil(body, {
    apiKey: process.env.GEMINI_API_KEY,
    council: loadCouncilFile(),
    callModel: createGeminiCall(),
    retry: { models: modelChain() },
    log: (message) => console.warn(message),
  });
  return Response.json(result.body, { status: result.status, headers });
}

export function GET(): Response {
  return Response.json(
    { error: "method_not_allowed", message: "Use POST." },
    { status: 405, headers: { ...headers, Allow: "POST" } },
  );
}
