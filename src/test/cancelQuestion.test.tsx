import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { parseCouncil, type Council } from "../lib/council";
import {
  CLIENT_TIMEOUT_MS,
  createCouncilEngine,
  type AskEngine,
  type CouncilReply,
} from "../lib/engine";
import { mockAnswer } from "../lib/mockEngine";
import * as mockEngine from "../lib/mockEngine";
import { loadDraftQuestion, MOTION_KEY } from "../lib/prefs";

const council: Council = parseCouncil(
  JSON.parse(readFileSync(resolve(__dirname, "../../public/council.json"), "utf8")),
);
const loadMembers = () => Promise.resolve(council);

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

interface Call {
  question: string;
  signal: AbortSignal | undefined;
  resolve: (reply: CouncilReply) => void;
  reject: (error: Error) => void;
}

function controlledEngine() {
  const calls: Call[] = [];
  // Ignores the abort signal on purpose, like a custom engine might.
  const engine: AskEngine = (request, signal) =>
    new Promise((resolve, reject) => {
      calls.push({ question: request.question, signal, resolve, reject });
    });
  return { calls, engine };
}

async function reply(call: Call) {
  await act(async () => {
    call.resolve({ answer: mockAnswer(call.question), source: "ai" });
  });
}

async function start(engine?: AskEngine) {
  render(<App loadMembers={loadMembers} {...(engine ? { engine } : {})} />);
  await screen.findByTestId("state-empty");
}

function submit(question: string, context?: string) {
  const reopen = screen.queryByRole("button", { name: "Ask another question" });
  if (reopen) fireEvent.click(reopen);
  fireEvent.change(screen.getByLabelText("Your question"), { target: { value: question } });
  if (context !== undefined) {
    fireEvent.change(screen.getByLabelText("Your context (optional)"), {
      target: { value: context },
    });
  }
  fireEvent.click(screen.getByRole("button", { name: "Ask the council" }));
}

const cancelButton = () => screen.getByRole("button", { name: "Cancel" });

describe("cancel a pending question (CN-32)", () => {
  it("cancels the first question, restores the empty state and saves only the question as a draft", async () => {
    const { calls, engine } = controlledEngine();
    await start(engine);
    submit("Should I save more money?", "Private context for this request");

    const cancel = cancelButton();
    expect(cancel.tagName).toBe("BUTTON");
    expect(cancel).toHaveAttribute("type", "button");
    expect(cancel).toHaveFocus();
    expect(cancel.closest('[aria-hidden="true"]')).toBeNull();

    fireEvent.click(cancel);
    expect(calls[0]!.signal?.aborted).toBe(true);
    expect(screen.getByTestId("state-empty")).toBeInTheDocument();
    expect(screen.queryByTestId("thinking")).toBeNull();
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
    const box = screen.getByLabelText("Your question");
    expect(box).toHaveValue("Should I save more money?");
    expect(box).toHaveFocus();
    expect(loadDraftQuestion()).toBe("Should I save more money?");
    expect(JSON.stringify({ ...localStorage })).not.toContain("Private context for this request");
    expect(JSON.stringify({ ...sessionStorage })).not.toContain("Private context for this request");

    const recent = screen.getByRole("group", { name: "Recent questions" });
    expect(within(recent).getByRole("button", { name: "Should I save more money?" })).toBeEnabled();
    const status = screen.getByText("Question cancelled.");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(screen.getByRole("button", { name: "Ask the council" })).toBeEnabled();
  });

  it("restores the previous answer and its original question in results and exports", async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>(() => Promise.resolve());
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    const { calls, engine } = controlledEngine();
    await start(engine);
    submit("Should I start an ETF savings plan?");
    await reply(calls[0]!);
    const before = screen.getByTestId("results").innerHTML;

    submit("Should I pay off my debt?");
    fireEvent.click(cancelButton());

    expect(screen.getByTestId("asked-question")).toHaveTextContent(
      "Should I start an ETF savings plan?",
    );
    expect(screen.getByTestId("asked-question")).not.toHaveTextContent("Should I pay off my debt?");
    expect(screen.getByTestId("round-table")).toBeInTheDocument();
    const stripLive = (html: string) =>
      html.replace(/<p class="sr-only" role="status"[^>]*>.*?<\/p>/, "");
    expect(stripLive(screen.getByTestId("results").innerHTML)).toBe(stripLive(before));
    expect(screen.getByLabelText("Your question")).toHaveValue("Should I pay off my debt?");
    expect(screen.getByLabelText("Your question")).toHaveFocus();

    fireEvent.click(screen.getByRole("button", { name: "Copy session as Markdown" }));
    await waitFor(() => expect(writeText).toHaveBeenCalled());
    const exported = writeText.mock.calls[0]![0];
    expect(exported).toContain("Should I start an ETF savings plan?");
    expect(exported).not.toContain("Should I pay off my debt?");
  });

  it.each(["reply", "error"] as const)(
    "ignores a late %s from a cancelled custom engine",
    async (kind) => {
      const { calls, engine } = controlledEngine();
      await start(engine);
      submit("First question?");
      await reply(calls[0]!);
      submit("Cancelled question?");
      fireEvent.click(cancelButton());

      async function finishLate() {
        if (kind === "reply") await reply(calls[1]!);
        else
          await act(async () => {
            calls[1]!.reject(new Error("Late failure"));
          });
      }
      await finishLate();
      expect(screen.getByTestId("asked-question")).toHaveTextContent("First question?");
      expect(screen.queryByText(/Late failure/)).toBeNull();
      expect(screen.getByLabelText("Your question")).toHaveValue("Cancelled question?");
      expect(screen.getByLabelText("Your question")).toHaveFocus();
    },
  );

  it("can ask again immediately and keeps the new request when the old one finishes late", async () => {
    const { calls, engine } = controlledEngine();
    await start(engine);
    submit("First question?");
    fireEvent.click(cancelButton());
    submit("Second question?");
    expect(calls).toHaveLength(2);
    expect(cancelButton()).toHaveFocus();
    expect(screen.queryByText("Question cancelled.")).toBeNull();

    await reply(calls[0]!);
    expect(screen.getByTestId("thinking")).toBeInTheDocument();
    expect(cancelButton()).toBeInTheDocument();

    await reply(calls[1]!);
    expect(screen.getByTestId("asked-question")).toHaveTextContent("Second question?");
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
  });

  it("hides Cancel while the overlay fades out after an answer", async () => {
    localStorage.setItem(MOTION_KEY, JSON.stringify("animated"));
    const { calls, engine } = controlledEngine();
    await start(engine);
    submit("First question?");
    await reply(calls[0]!);
    expect(screen.getByTestId("thinking")).toHaveClass("is-leaving");
    expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
    await waitFor(() => expect(screen.queryByTestId("thinking")).toBeNull());
  });

  it("aborts the browser request to /api/council without producing a sample answer", async () => {
    const original = globalThis.fetch;
    let signal: AbortSignal | undefined;
    const fetchMock = vi.fn<typeof fetch>((input, init) => {
      if (input === "/api/council") {
        signal = init?.signal ?? undefined;
        return new Promise((_, reject) => {
          signal?.addEventListener("abort", () =>
            reject(new DOMException("Aborted", "AbortError")),
          );
        });
      }
      return original(input, init);
    });
    vi.stubGlobal("fetch", fetchMock);
    const spy = vi.spyOn(mockEngine, "mockAnswer");
    await start();
    submit("Should I save more money?");
    expect(signal?.aborted).toBe(false);
    await act(async () => {
      fireEvent.click(cancelButton());
    });
    expect(signal?.aborted).toBe(true);
    expect(screen.getByTestId("state-empty")).toBeInTheDocument();
    expect(screen.queryByText(/Sample answer/)).toBeNull();
    expect(spy).not.toHaveBeenCalled();
  });

  it("rejects a cancelled engine request even if the response arrives anyway, and keeps the normal fallback", async () => {
    const controller = new AbortController();
    const fetchImpl = vi.fn<typeof fetch>(async () => {
      controller.abort();
      return Response.json({ answer: mockAnswer("Why save?") });
    });
    await expect(
      createCouncilEngine(fetchImpl)({ question: "Why save?" }, controller.signal),
    ).rejects.toMatchObject({ name: "AbortError" });

    const timeout = new AbortController();
    const timeoutSpy = vi.spyOn(AbortSignal, "timeout").mockReturnValue(timeout.signal);
    const failing = vi.fn<typeof fetch>((_, init) => {
      return new Promise((_, reject) => {
        init?.signal?.addEventListener("abort", () =>
          reject(new DOMException("Timed out", "TimeoutError")),
        );
      });
    });
    const pending = createCouncilEngine(failing)(
      { question: "Why save?" },
      new AbortController().signal,
    );
    timeout.abort(new DOMException("Timed out", "TimeoutError"));
    await expect(pending).resolves.toMatchObject({ source: "sample" });
    expect(timeoutSpy).toHaveBeenCalledWith(CLIENT_TIMEOUT_MS);
  });
});
