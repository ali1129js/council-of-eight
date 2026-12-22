import { afterEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "../../api/council";
import { MAX_BODY_CHARS } from "../server/councilHandler";

function makePost(body: string): Request {
  return new Request("http://localhost/api/council", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
  });
}

describe("api/council route error paths (no live API calls)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("rejects GET with 405 method_not_allowed and Allow: POST", async () => {
    const res = GET();
    expect(res.status).toBe(405);
    expect(res.headers.get("Allow")).toBe("POST");
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toEqual({
      error: "method_not_allowed",
      message: "Use POST.",
    });
  });

  it("returns 400 bad_request for malformed JSON without calling upstream fetch", async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("GEMINI_API_KEY", "test-only-key");

    const res = await POST(makePost("{not valid json"));
    expect(res.status).toBe(400);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toMatchObject({ error: "bad_request" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 400 bad_request for an empty or whitespace-only question", async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("GEMINI_API_KEY", "test-only-key");

    for (const payload of [{ question: "" }, { question: "   \t\n  " }, {}]) {
      const res = await POST(makePost(JSON.stringify(payload)));
      expect(res.status).toBe(400);
      expect(await res.json()).toMatchObject({ error: "bad_request" });
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 400 bad_request when unknown fields are sent", async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("GEMINI_API_KEY", "test-only-key");

    const res = await POST(makePost(JSON.stringify({ question: "Should I save?", extra: 1 })));
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: "bad_request" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 413 too_large when the raw request body exceeds MAX_BODY_CHARS", async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("GEMINI_API_KEY", "test-only-key");

    const res = await POST(makePost("a".repeat(MAX_BODY_CHARS + 1)));
    expect(res.status).toBe(413);
    expect(await res.json()).toMatchObject({ error: "too_large" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 503 not_configured when GEMINI_API_KEY is unset", async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("GEMINI_API_KEY", "");

    const res = await POST(makePost(JSON.stringify({ question: "Should I pay off debt?" })));
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ error: "not_configured" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns 502 model_failed when upstream refuses the request (HTTP 401)", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("unauthorized", { status: 401 }));
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("GEMINI_API_KEY", "test-only-key");
    vi.spyOn(console, "warn").mockImplementation(() => undefined);

    const res = await POST(makePost(JSON.stringify({ question: "Should I buy an index fund?" })));
    expect(res.status).toBe(502);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toMatchObject({ error: "model_failed", attempts: 1 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns 502 model_failed when every upstream model returns HTTP 404", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockImplementation(() => Promise.resolve(new Response("not found", { status: 404 })));
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("GEMINI_API_KEY", "test-only-key");
    vi.spyOn(console, "warn").mockImplementation(() => undefined);

    const res = await POST(
      makePost(JSON.stringify({ question: "Should I keep an emergency fund?" })),
    );
    expect(res.status).toBe(502);
    expect(await res.json()).toMatchObject({ error: "model_failed", attempts: 3 });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
