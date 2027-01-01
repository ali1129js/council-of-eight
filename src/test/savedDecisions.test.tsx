import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { parseCouncil, type Council } from "../lib/council";
import type { AskEngine } from "../lib/engine";
import { mockAnswer } from "../lib/mockEngine";
import {
  loadSavedDecisions,
  SAVED_DECISIONS_KEY,
  saveDecision,
  type DecisionContent,
} from "../lib/savedDecisions";
import { downloadSessionMarkdown, formatSessionMarkdown } from "../lib/sessionMarkdown";
import { DISCLAIMER } from "../Footer";

vi.mock("../lib/sessionMarkdown", async (importOriginal) => {
  const original = await importOriginal<typeof import("../lib/sessionMarkdown")>();
  return { ...original, downloadSessionMarkdown: vi.fn() };
});

const council: Council = parseCouncil(
  JSON.parse(readFileSync(resolve(__dirname, "../../public/council.json"), "utf8")),
);
const loadMembers = () => Promise.resolve(council);
const question = "Should I start a monthly savings plan?";
const content = (n = 0, source: "ai" | "sample" = "sample"): DecisionContent => ({
  question: "Fictional question " + n + "?",
  answer: mockAnswer(question),
  source,
});
const engine = vi.fn<AskEngine>(({ question: q }) =>
  Promise.resolve({ answer: mockAnswer(q), source: "sample" }),
);

beforeEach(() => {
  localStorage.clear();
  engine.mockClear();
  vi.mocked(downloadSessionMarkdown).mockClear();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

const panel = () => screen.getByRole("region", { name: "Saved decisions" });

async function setup(customEngine: AskEngine = engine) {
  const user = userEvent.setup();
  const view = render(<App loadMembers={loadMembers} engine={customEngine} />);
  await screen.findByTestId("state-empty");
  return { user, view };
}

async function ask(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Your question"), question);
  await user.type(screen.getByLabelText("Your context (optional)"), "Private fictional context");
  await user.click(screen.getByRole("button", { name: "Ask the council" }));
  await screen.findByRole("button", { name: "Save decision" });
}

describe("saved decisions (CN-33)", () => {
  it("saves, reloads, reopens and exports without another request", async () => {
    const { user, view } = await setup();
    expect(screen.queryByRole("button", { name: "Save decision" })).toBeNull();
    await ask(user);
    await user.click(screen.getByRole("button", { name: "Ask another question" }));
    await user.clear(screen.getByLabelText("Your question"));
    await user.type(screen.getByLabelText("Your question"), "An unfinished draft?");

    const snapshot = () =>
      Object.fromEntries(
        Object.keys(localStorage)
          .filter((k) => k !== SAVED_DECISIONS_KEY)
          .map((k) => [k, localStorage.getItem(k)]),
      );
    const before = snapshot();
    await user.click(screen.getByRole("button", { name: "Save decision" }));
    await user.click(screen.getByRole("button", { name: "Save decision" }));
    expect(within(panel()).getByText("This decision is already saved.")).toBeInTheDocument();
    const raw = localStorage.getItem(SAVED_DECISIONS_KEY) ?? "";
    expect(raw).not.toContain("Private fictional context");
    const stored = JSON.parse(raw) as { version: number; decisions: Record<string, unknown>[] };
    expect(stored.version).toBe(1);
    expect(stored.decisions).toHaveLength(1);
    expect(stored.decisions[0]).toMatchObject({
      question,
      answer: mockAnswer(question),
      source: "sample",
    });
    expect(typeof stored.decisions[0]?.savedAt).toBe("string");
    expect(snapshot()).toEqual(before);

    view.unmount();
    engine.mockClear();
    await setup();
    const user2 = userEvent.setup();
    await user2.click(
      within(panel()).getByRole("button", { name: "Open saved decision: " + question }),
    );
    expect(engine).not.toHaveBeenCalled();
    const detail = within(panel()).getByRole("article", { name: question });
    const answer = mockAnswer(question);
    expect(within(detail).getByText("Sample answer")).toBeInTheDocument();
    expect(within(detail).getByText(DISCLAIMER)).toBeInTheDocument();
    expect(within(detail).getByText(answer.decision.consensus)).toBeInTheDocument();
    for (const vote of answer.votes) {
      expect(within(detail).getAllByText(vote.reason).length).toBeGreaterThan(0);
    }
    await user2.click(
      within(detail).getByRole("button", { name: "Download saved decision as Markdown" }),
    );
    const exported = vi.mocked(downloadSessionMarkdown).mock.calls[0]?.[0];
    expect(exported).toBeDefined();
    const md = formatSessionMarkdown(exported!);
    expect(md).toContain(question);
    expect(md).toContain("Source: Sample answer");
    expect(md).toContain(DISCLAIMER);
    expect(engine).not.toHaveBeenCalled();

    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const remove = within(panel()).getByRole("button", {
      name: "Delete saved decision: " + question,
    });
    await user2.click(remove);
    expect(localStorage.getItem(SAVED_DECISIONS_KEY)).toBe(raw);
    confirm.mockReturnValue(true);
    await user2.click(remove);
    expect(within(panel()).queryByRole("article")).toBeNull();
    expect(loadSavedDecisions()).toEqual({ ok: true, decisions: [] });
    expect(snapshot()).toEqual(before);
  });

  it("stores AI answers and lists the newest decision first", async () => {
    const ai = vi.fn<AskEngine>(({ question: q }) =>
      Promise.resolve({ answer: mockAnswer(q), source: "ai" }),
    );
    saveDecision(content(1), new Date("2026-12-01T10:00:00.000Z"));
    const { user } = await setup(ai);
    await ask(user);
    await user.click(screen.getByRole("button", { name: "Save decision" }));
    const loaded = loadSavedDecisions();
    expect(loaded.decisions.map((d) => d.question)).toEqual([question, content(1).question]);
    expect(loaded.decisions[0]?.source).toBe("ai");
    const open = within(panel()).getAllByRole("button", { name: /Open saved decision:/ });
    expect(open[0]).toHaveTextContent(question);
    await user.click(open[0]!);
    expect(
      within(within(panel()).getByRole("article")).getByText("AI interpretation"),
    ).toBeInTheDocument();
  });

  it("keeps all 20 decisions when the limit is reached", async () => {
    for (let i = 0; i < 20; i++) {
      expect(saveDecision(content(i), new Date(Date.UTC(2026, 11, 1, 0, i))).ok).toBe(true);
    }
    const { user } = await setup();
    await ask(user);
    const raw = localStorage.getItem(SAVED_DECISIONS_KEY);
    await user.click(screen.getByRole("button", { name: "Save decision" }));
    expect(within(panel()).getByRole("alert")).toHaveTextContent("which is the limit");
    expect(localStorage.getItem(SAVED_DECISIONS_KEY)).toBe(raw);
    expect(loadSavedDecisions().decisions).toHaveLength(20);
    expect(saveDecision(content(0)).ok).toBe(true);
  });

  it("reports failed writes and keeps existing decisions", async () => {
    saveDecision(content(1));
    const { user } = await setup();
    await ask(user);
    const raw = localStorage.getItem(SAVED_DECISIONS_KEY);
    const original = Storage.prototype.setItem;
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (
      this: Storage,
      key: string,
      value: string,
    ) {
      if (key === SAVED_DECISIONS_KEY) throw new DOMException("Full", "QuotaExceededError");
      original.call(this, key, value);
    });
    await user.click(screen.getByRole("button", { name: "Save decision" }));
    expect(within(panel()).getByRole("alert")).toHaveTextContent("browser storage failed");
    expect(localStorage.getItem(SAVED_DECISIONS_KEY)).toBe(raw);
    vi.spyOn(window, "confirm").mockReturnValue(true);
    await user.click(
      within(panel()).getByRole("button", {
        name: "Delete saved decision: " + content(1).question,
      }),
    );
    expect(within(panel()).getByRole("alert")).toHaveTextContent("could not be deleted");
    expect(localStorage.getItem(SAVED_DECISIONS_KEY)).toBe(raw);
  });

  it.each(["broken json", JSON.stringify({ version: 2, decisions: [] })])(
    "keeps unreadable stored data: %s",
    async (raw) => {
      localStorage.setItem(SAVED_DECISIONS_KEY, raw);
      const { user } = await setup();
      expect(within(panel()).getByRole("alert")).toHaveTextContent("could not be read");
      await ask(user);
      await user.click(screen.getByRole("button", { name: "Save decision" }));
      await waitFor(() => expect(localStorage.getItem(SAVED_DECISIONS_KEY)).toBe(raw));
      expect(within(panel()).getAllByRole("alert").length).toBeGreaterThan(0);
    },
  );
});
