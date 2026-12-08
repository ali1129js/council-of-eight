import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { parseCouncil } from "../lib/council";
import { mockAnswer } from "../lib/mockEngine";
import { handleCouncil, type CallModel } from "../server/councilHandler";
import {
  DEFAULT_RETRY,
  ModelHttpError,
  backoffDelay,
  callWithRetry,
  classifyFailure,
  type RetryOptions,
} from "../server/reliability";

const council = parseCouncil(
  JSON.parse(readFileSync(resolve(__dirname, "../../public/council.json"), "utf8")),
);
const good = JSON.stringify(mockAnswer("Should I start an ETF savings plan?"));
const KEY = ["test", "key", "value"].join("-");
const MODELS = ["primary", "backup", "last"] as const;

/** A fake clock: sleeping moves time forward, and each model call can cost some time. */
function fakeClock(callCostMs = 1000) {
  let t = 0;
  const sleeps: number[] = [];
  const retry: Partial<RetryOptions> = {
    models: MODELS,
    now: () => t,
    sleep: async (ms) => {
      sleeps.push(ms);
      t += ms;
    },
    random: () => 0.5,
  };
  const spend = () => {
    t += callCostMs;
  };
  return { retry, sleeps, spend, time: () => t };
}

function ask(callModel: CallModel, retry: Partial<RetryOptions>) {
  return handleCouncil(JSON.stringify({ question: "Is gold safe?" }), {
    apiKey: KEY,
    council,
    callModel,
    retry,
    log: vi.fn(),
  });
}

describe("classifyFailure", () => {
  it("retries rate limits, server errors and timeouts", () => {
    for (const status of [429, 500, 502, 503, 504]) {
      expect(classifyFailure(new ModelHttpError(status))).toBe("retry");
    }
    expect(classifyFailure(new DOMException("timed out", "TimeoutError"))).toBe("retry");
    expect(classifyFailure(new TypeError("fetch failed"))).toBe("retry");
  });
  it("moves on from a model that rejects the request, and stops on a bad key", () => {
    expect(classifyFailure(new ModelHttpError(400))).toBe("next-model");
    expect(classifyFailure(new ModelHttpError(404))).toBe("next-model");
    expect(classifyFailure(new ModelHttpError(401))).toBe("fatal");
    expect(classifyFailure(new ModelHttpError(403))).toBe("fatal");
  });
});

describe("backoffDelay", () => {
  const o = { ...DEFAULT_RETRY, baseDelayMs: 500, maxDelayMs: 4000 };
  it("doubles each try, with jitter between half and the full step", () => {
    expect(backoffDelay(0, { ...o, random: () => 0 })).toBe(250);
    expect(backoffDelay(0, { ...o, random: () => 1 })).toBe(500);
    expect(backoffDelay(2, { ...o, random: () => 1 })).toBe(2000);
  });
  it("is capped, and honours Retry-After up to the cap", () => {
    expect(backoffDelay(10, { ...o, random: () => 1 })).toBe(4000);
    expect(backoffDelay(0, { ...o, random: () => 0 }, 3000)).toBe(3000);
    expect(backoffDelay(0, { ...o, random: () => 0 }, 60_000)).toBe(4000);
  });
});

describe("retry and fallback through the handler (mocked model)", () => {
  it("429 then success: retries the same model after a backoff", async () => {
    const clock = fakeClock();
    const callModel = vi
      .fn<CallModel>()
      .mockRejectedValueOnce(new ModelHttpError(429))
      .mockResolvedValueOnce(good);
    const r = await ask(callModel, clock.retry);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ meta: { model: "primary", attempts: 2, repaired: false } });
    expect(callModel.mock.calls.map((c) => c[0].model)).toEqual(["primary", "primary"]);
    expect(clock.sleeps).toEqual([375]); // 500 ms step, jitter 0.5 gives 250 + 125
  });

  it("503 twice then the fallback model answers", async () => {
    const clock = fakeClock();
    const callModel = vi
      .fn<CallModel>()
      .mockRejectedValueOnce(new ModelHttpError(503))
      .mockRejectedValueOnce(new ModelHttpError(503))
      .mockResolvedValueOnce(good);
    const r = await ask(callModel, clock.retry);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ meta: { model: "backup", attempts: 3 } });
    expect(callModel.mock.calls.map((c) => c[0].model)).toEqual(["primary", "primary", "backup"]);
    expect(clock.sleeps).toHaveLength(1); // no wait when switching models
  });

  it("a 400 skips straight to the next model without a retry", async () => {
    const clock = fakeClock();
    const callModel = vi
      .fn<CallModel>()
      .mockRejectedValueOnce(new ModelHttpError(400))
      .mockResolvedValueOnce(good);
    const r = await ask(callModel, clock.retry);
    expect(r.body).toMatchObject({ meta: { model: "backup", attempts: 2 } });
    expect(clock.sleeps).toEqual([]);
  });

  it("a 403 stops at once: another model cannot fix a bad key", async () => {
    const clock = fakeClock();
    const callModel = vi.fn<CallModel>().mockRejectedValue(new ModelHttpError(403));
    const r = await ask(callModel, clock.retry);
    expect(r.status).toBe(502);
    expect(callModel).toHaveBeenCalledTimes(1);
  });

  it("a reply that fails validation is repaired, on the same model", async () => {
    const clock = fakeClock();
    const bad = JSON.parse(good) as { decision: { forYou: string } };
    bad.decision.forYou = "In order to start, do it slowly.";
    const callModel = vi
      .fn<CallModel>()
      .mockResolvedValueOnce(JSON.stringify(bad))
      .mockResolvedValueOnce(good);
    const r = await ask(callModel, clock.retry);
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ meta: { model: "primary", attempts: 2, repaired: true } });
    const repairTurns = callModel.mock.calls[1]![0].turns;
    expect(repairTurns[2]!.text).toMatch(/decision\.forYou/);
  });

  it("a repair after a fallback stays with the model that answered", async () => {
    const clock = fakeClock();
    const callModel = vi
      .fn<CallModel>()
      .mockRejectedValueOnce(new ModelHttpError(503))
      .mockRejectedValueOnce(new ModelHttpError(503))
      .mockResolvedValueOnce("not json")
      .mockResolvedValueOnce(good);
    const r = await ask(callModel, clock.retry);
    expect(r.body).toMatchObject({ meta: { model: "backup", attempts: 4, repaired: true } });
    expect(callModel.mock.calls[3]![0].model).toBe("backup");
  });

  it("budget exhausted: gives up with 502 so the client shows the sample answer", async () => {
    const clock = fakeClock(10_000);
    const callModel = vi.fn<CallModel>().mockImplementation(async () => {
      clock.spend();
      throw new ModelHttpError(503);
    });
    const r = await ask(callModel, { ...clock.retry, budgetMs: 25_000 });
    expect(r.status).toBe(502);
    expect(r.body).toMatchObject({ error: "model_failed" });
    // 10 s per call and a 25 s budget: it must stop before a 4th call and never overrun.
    expect(callModel.mock.calls.length).toBeLessThanOrEqual(3);
    expect(clock.time()).toBeLessThanOrEqual(25_000 + 10_000);
  });

  it("each call's timeout is cut to the time left in the budget", async () => {
    const clock = fakeClock(9_000);
    const callModel = vi.fn<CallModel>().mockImplementation(async () => {
      clock.spend();
      throw new ModelHttpError(503);
    });
    await ask(callModel, { ...clock.retry, budgetMs: 20_000, attemptTimeoutMs: 15_000 });
    const timeouts = callModel.mock.calls.map((c) => c[0].timeoutMs);
    expect(timeouts[0]).toBe(15_000);
    expect(timeouts[1]).toBeLessThan(15_000);
  });

  it("every model failing returns 502 with the attempt count", async () => {
    const clock = fakeClock();
    const callModel = vi.fn<CallModel>().mockRejectedValue(new ModelHttpError(503));
    const r = await ask(callModel, clock.retry);
    expect(r.status).toBe(502);
    expect(r.body).toMatchObject({ attempts: 6 });
  });
});

describe("callWithRetry", () => {
  it("shares the attempt counter and the deadline with the caller", async () => {
    const clock = fakeClock();
    const state = { attempts: 5, startedAt: 0 };
    const raw = vi.fn<CallModel>().mockResolvedValue("ok");
    const out = await callWithRetry(
      { apiKey: KEY, system: "S", turns: [] },
      raw,
      { ...DEFAULT_RETRY, ...clock.retry } as RetryOptions,
      state,
    );
    expect(out).toEqual({ text: "ok", model: "primary" });
    expect(state.attempts).toBe(6);
  });
});
