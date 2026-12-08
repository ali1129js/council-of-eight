import { describe, expect, it, vi } from "vitest";
import {
  NOTICE_AI_FAILED,
  NOTICE_NOT_CONFIGURED,
  createCouncilEngine,
  offlineEngine,
} from "../lib/engine";
import { mockAnswer } from "../lib/mockEngine";

const answer = mockAnswer("Should I start an ETF savings plan?");
const ask = { question: "Should I start an ETF savings plan?" };

describe("client engine with fallback", () => {
  it("labels a valid server answer as AI", async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValue(Response.json({ source: "ai", answer }));
    const reply = await createCouncilEngine(fetchImpl)(ask);
    expect(reply.source).toBe("ai");
    expect(reply.notice).toBeUndefined();
    const [url, init] = fetchImpl.mock.calls[0]!;
    expect(url).toBe("/api/council");
    expect(JSON.parse(String(init?.body))).toEqual(ask);
  });

  it("falls back to a labelled sample answer when the key is missing", async () => {
    const fetchImpl = vi
      .fn<typeof fetch>()
      .mockResolvedValue(Response.json({ error: "not_configured" }, { status: 503 }));
    const reply = await createCouncilEngine(fetchImpl)(ask);
    expect(reply.source).toBe("sample");
    expect(reply.notice).toBe(NOTICE_NOT_CONFIGURED);
    expect(reply.answer).toEqual((await offlineEngine(ask)).answer);
  });

  it("falls back on a network error, an HTTP error, or an invalid answer", async () => {
    const cases: (() => Promise<Response>)[] = [
      () => Promise.reject(new TypeError("offline")),
      () => Promise.resolve(Response.json({ error: "model_failed" }, { status: 502 })),
      () => Promise.resolve(new Response("<html>", { status: 404 })),
      () => Promise.resolve(Response.json({ source: "ai", answer: { votes: [] } })),
    ];
    for (const make of cases) {
      const reply = await createCouncilEngine(() => make())(ask);
      expect(reply.source).toBe("sample");
      expect(reply.notice).toBe(NOTICE_AI_FAILED);
    }
  });
});
