import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import type { AskEngine } from "../lib/engine";
import { EXAMPLE_QUESTIONS } from "../lib/examples";
import { mockAnswer } from "../lib/mockEngine";
import { DRAFT_QUESTION_KEY, saveScheme, SCHEME_KEY } from "../lib/prefs";
import { MAX_QUESTION_LENGTH } from "../lib/prompt";
import { RECENT_QUESTIONS_KEY } from "../lib/recentQuestions";

const engine: AskEngine = ({ question }) =>
  Promise.resolve({ answer: mockAnswer(question), source: "sample" });

async function open() {
  const view = render(<App engine={engine} />);
  await waitFor(() => expect(screen.queryByTestId("council-loading")).toBeNull());
  return view;
}
const box = () => screen.getByLabelText("Your question");
const type = (value: string) => fireEvent.change(box(), { target: { value } });
function seedRecent(questions: string[]) {
  localStorage.setItem(RECENT_QUESTIONS_KEY, JSON.stringify({ version: 1, questions }));
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("CN-30 restore the saved draft in the full app", () => {
  it("restores an unsent question and its counter, but not the context", async () => {
    await open();
    type("Should I save more this year?");
    fireEvent.change(screen.getByLabelText("Your context (optional)"), {
      target: { value: "Private context for this request" },
    });
    cleanup();
    await open();
    expect(box()).toHaveValue("Should I save more this year?");
    expect(screen.getByTestId("question-counter")).toHaveTextContent(
      "Should I save more this year?".length + " / " + MAX_QUESTION_LENGTH + " characters",
    );
    expect(screen.getByLabelText("Your context (optional)")).toHaveValue("");
    expect(JSON.stringify({ ...localStorage })).not.toContain("Private context for this request");
  });

  it("starts empty after a submitted question", async () => {
    await open();
    type("Should I repay my loan?");
    fireEvent.click(screen.getByRole("button", { name: "Ask the council" }));
    await screen.findByTestId("ask-bar");
    expect(localStorage.getItem(DRAFT_QUESTION_KEY)).toBeNull();
    cleanup();
    await open();
    expect(box()).toHaveValue("");
  });

  it("starts empty after clearing the question", async () => {
    await open();
    type("Discard this draft");
    fireEvent.click(within(screen.getByTestId("ask-form")).getByRole("button", { name: "Clear" }));
    expect(localStorage.getItem(DRAFT_QUESTION_KEY)).toBeNull();
    cleanup();
    await open();
    expect(box()).toHaveValue("");
  });

  it("saves a chosen recent question and keeps other saved preferences", async () => {
    seedRecent(["Recent question?", "Older question?"]);
    saveScheme("light");
    const recent = localStorage.getItem(RECENT_QUESTIONS_KEY);
    const scheme = localStorage.getItem(SCHEME_KEY);
    await open();
    const group = screen.getByRole("group", { name: "Recent questions" });
    fireEvent.click(within(group).getByRole("button", { name: "Recent question?" }));
    expect(localStorage.getItem(DRAFT_QUESTION_KEY)).toBe(JSON.stringify("Recent question?"));
    cleanup();
    await open();
    expect(box()).toHaveValue("Recent question?");
    expect(localStorage.getItem(RECENT_QUESTIONS_KEY)).toBe(recent);
    expect(localStorage.getItem(SCHEME_KEY)).toBe(scheme);
  });

  it("removes an older draft when an example is submitted", async () => {
    await open();
    type("An older unsent draft");
    fireEvent.click(screen.getByRole("button", { name: EXAMPLE_QUESTIONS[0]! }));
    await screen.findByTestId("ask-bar");
    expect(localStorage.getItem(DRAFT_QUESTION_KEY)).toBeNull();
    cleanup();
    await open();
    expect(box()).toHaveValue("");
  });

  it.each(["not json", "42", '{"question":"x"}'])(
    "starts empty for the invalid saved value %s and keeps it",
    async (value) => {
      localStorage.setItem(DRAFT_QUESTION_KEY, value);
      await open();
      expect(box()).toHaveValue("");
      expect(localStorage.getItem(DRAFT_QUESTION_KEY)).toBe(value);
      type("Still usable");
      expect(box()).toHaveValue("Still usable");
    },
  );

  it("remains usable when storage is blocked", async () => {
    const block = () => {
      throw new DOMException("Blocked", "SecurityError");
    };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(block);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(block);
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(block);
    await open();
    expect(box()).toHaveValue("");
    type("Can I still ask this?");
    expect(box()).toHaveValue("Can I still ask this?");
    fireEvent.click(screen.getByRole("button", { name: "Ask the council" }));
    await screen.findByTestId("ask-bar");
  });
});
