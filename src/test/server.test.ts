import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { parseCouncil } from "../lib/council";
import { GUARDRAIL_LINES } from "../lib/prompt";
import { mockAnswer } from "../lib/mockEngine";
import {
  MAX_BODY_CHARS,
  handleCouncil,
  parseModelReply,
  type CallModel,
  type ModelCall,
} from "../server/councilHandler";
import { RESPONSE_SCHEMA, createGeminiCall } from "../server/gemini";
import { DEFAULT_MODELS, ModelHttpError } from "../server/reliability";

const council = parseCouncil(
  JSON.parse(readFileSync(resolve(__dirname, "../../public/council.json"), "utf8")),
);
const good = JSON.stringify(mockAnswer("Should I start an ETF savings plan?"));
const body = (question: string, context?: string) =>
  JSON.stringify(context === undefined ? { question } : { question, context });
// A fake key, assembled so the leak guard never sees a key-shaped string.
const KEY = ["test", "key", "value"].join("-");

function deps(callModel: CallModel, log = vi.fn()) {
  return { apiKey: KEY, council, callModel, log, retry: { sleep: async () => undefined } };
}

describe("/api/council handler (mocked model)", () => {
  it("returns a validated AI answer and sends the guarded prompt", async () => {
    const callModel = vi.fn<CallModel>().mockResolvedValue(good);
    const r = await handleCouncil(body("Should I start an ETF?"), deps(callModel));
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ source: "ai" });
    const call = callModel.mock.calls[0]![0] as ModelCall;
    expect(r.body).toMatchObject({
      meta: { model: DEFAULT_MODELS[0], attempts: 1, repaired: false },
    });
    for (const line of GUARDRAIL_LINES) expect(call.system).toContain(line);
    expect(call.system).toContain("Reply with JSON only");
    expect(call.turns).toEqual([{ role: "user", text: "Question: Should I start an ETF?" }]);
    expect(call.apiKey).toBe(KEY);
  });

  it("accepts a reply wrapped in a ```json fence", () => {
    expect(() => parseModelReply("```json\n" + good + "\n```")).not.toThrow();
  });

  it("retries once with the validation problems, then succeeds", async () => {
    const callModel = vi
      .fn<CallModel>()
      .mockResolvedValueOnce('{"votes": []}')
      .mockResolvedValueOnce(good);
    const r = await handleCouncil(body("Is gold safe?"), deps(callModel));
    expect(r.status).toBe(200);
    expect(callModel).toHaveBeenCalledTimes(2);
    const second = callModel.mock.calls[1]![0] as ModelCall;
    expect(second.turns).toHaveLength(3);
    expect(second.turns[1]).toEqual({ role: "model", text: '{"votes": []}' });
    expect(second.turns[2]!.text).toMatch(/did not pass validation/);
  });

  it("gives up after two repair retries, so the client can fall back", async () => {
    const callModel = vi.fn<CallModel>().mockResolvedValue("not json");
    const r = await handleCouncil(body("Is gold safe?"), deps(callModel));
    expect(r.status).toBe(502);
    expect(r.body).toMatchObject({ error: "model_failed", attempts: 3 });
    expect(callModel).toHaveBeenCalledTimes(3);
  });

  it("rejects an AI reply that breaks the CN-12 guardrails", async () => {
    const quoted = JSON.parse(good) as { votes: { reason: string }[] };
    quoted.votes[0]!.reason = "Buy now. It is cheap.";
    const callModel = vi.fn<CallModel>().mockResolvedValue(JSON.stringify(quoted));
    const r = await handleCouncil(body("Is gold safe?"), deps(callModel));
    expect(r.status).toBe(502);
  });

  it("returns not_configured without calling the model when the key is missing", async () => {
    const callModel = vi.fn<CallModel>();
    for (const apiKey of [undefined, "", "   "]) {
      const r = await handleCouncil(body("Hi?"), { apiKey, council, callModel });
      expect(r.status).toBe(503);
      expect(r.body).toMatchObject({ error: "not_configured" });
    }
    expect(callModel).not.toHaveBeenCalled();
  });

  it("limits input length and shape", async () => {
    const callModel = vi.fn<CallModel>();
    const d = deps(callModel);
    expect((await handleCouncil("x".repeat(MAX_BODY_CHARS + 1), d)).status).toBe(413);
    expect((await handleCouncil(body("q".repeat(501)), d)).status).toBe(400);
    expect((await handleCouncil(body("   "), d)).status).toBe(400);
    expect((await handleCouncil("{not json", d)).status).toBe(400);
    expect((await handleCouncil(JSON.stringify({ question: "Hi?", extra: 1 }), d)).status).toBe(
      400,
    );
    expect(callModel).not.toHaveBeenCalled();
  });

  it("never logs the question, the context or the key", async () => {
    const log = vi.fn();
    const failing = vi.fn<CallModel>().mockRejectedValue(new ModelHttpError(429));
    await handleCouncil(body("My secret question?", "my private note"), deps(failing, log));
    const invalid = vi.fn<CallModel>().mockResolvedValue("nope");
    await handleCouncil(body("My secret question?", "my private note"), deps(invalid, log));
    const logged = log.mock.calls.map((c) => String(c[0])).join("\n");
    expect(logged.length).toBeGreaterThan(0);
    expect(logged).not.toContain("secret question");
    expect(logged).not.toContain("private note");
    expect(logged).not.toContain(KEY);
  });
});

describe("Gemini call", () => {
  it("sends the key in a header, not in the URL, and returns the text", async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValue(Response.json({ candidates: [{ content: { parts: [{ text: good }] } }] }));
    const call = createGeminiCall(fetchImpl);
    const text = await call({
      apiKey: KEY,
      system: "S",
      turns: [{ role: "user", text: "Q" }],
      model: "some-model",
      timeoutMs: 5000,
    });
    expect(text).toBe(good);
    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(String(url)).toContain("/models/some-model:generateContent");
    expect(String(url)).not.toContain(KEY);
    expect((init?.headers as Record<string, string>)["x-goog-api-key"]).toBe(KEY);
    const sent = JSON.parse(String(init?.body)) as {
      systemInstruction: unknown;
      generationConfig: { responseMimeType: string; responseSchema: unknown };
    };
    expect(sent.systemInstruction).toEqual({ parts: [{ text: "S" }] });
    expect(sent.generationConfig.responseMimeType).toBe("application/json");
    expect(sent.generationConfig.responseSchema).toEqual(
      JSON.parse(JSON.stringify(RESPONSE_SCHEMA)),
    );
  });

  it("throws on an HTTP error without reading the body", async () => {
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(new Response("x", { status: 403 }));
    await expect(
      createGeminiCall(fetchImpl)({
        apiKey: KEY,
        system: "S",
        turns: [],
        model: "m",
        timeoutMs: 1000,
      }),
    ).rejects.toThrow(ModelHttpError);
  });

  it("reads Retry-After from the headers", async () => {
    const res = new Response("x", { status: 429, headers: { "retry-after": "3" } });
    const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(res);
    await expect(
      createGeminiCall(fetchImpl)({
        apiKey: KEY,
        system: "S",
        turns: [],
        model: "m",
        timeoutMs: 1000,
      }),
    ).rejects.toMatchObject({ status: 429, retryAfterMs: 3000 });
  });

  it("the response schema lists exactly the eight member ids", () => {
    const ids = RESPONSE_SCHEMA.properties.votes.items.properties.memberId.enum;
    expect([...ids]).toEqual(council.members.map((m) => m.id));
  });
});

describe("the key stays on the server", () => {
  it("no client file reads GEMINI_API_KEY or imports the server code", () => {
    const files = [
      "../App.tsx",
      "../AskForm.tsx",
      "../AskPanel.tsx",
      "../lib/engine.ts",
      "../council/Results.tsx",
    ];
    for (const f of files) {
      const text = readFileSync(resolve(__dirname, f), "utf8");
      expect(text).not.toContain("GEMINI_API_KEY");
      expect(text).not.toContain("server/");
    }
  });
});
