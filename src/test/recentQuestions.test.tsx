import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../App";
import { parseCouncil, type Council } from "../lib/council";
import type { AskEngine } from "../lib/engine";
import { mockAnswer } from "../lib/mockEngine";
import {
  addRecentQuestion,
  clearRecentQuestions,
  loadRecentQuestions,
  MAX_RECENT_QUESTIONS,
  RECENT_QUESTIONS_KEY,
} from "../lib/recentQuestions";

const council: Council = parseCouncil(
  JSON.parse(readFileSync(resolve(__dirname, "../../public/council.json"), "utf8")),
);
const loadMembers = () => Promise.resolve(council);
const engine: AskEngine = ({ question }) =>
  Promise.resolve({ answer: mockAnswer(question), source: "sample" });

afterEach(() => localStorage.clear());

describe("recentQuestions storage (CN-25)", () => {
  it("starts empty and ignores unreadable or wrong-version data", () => {
    expect(loadRecentQuestions()).toEqual([]);
    localStorage.setItem(RECENT_QUESTIONS_KEY, "{not json");
    expect(loadRecentQuestions()).toEqual([]);
    localStorage.setItem(RECENT_QUESTIONS_KEY, JSON.stringify({ version: 99, questions: ["a"] }));
    expect(loadRecentQuestions()).toEqual([]);
    localStorage.setItem(RECENT_QUESTIONS_KEY, JSON.stringify(["a", "b"]));
    expect(loadRecentQuestions()).toEqual([]);
  });

  it("keeps the newest first, moves repeats to the top and keeps at most 5", () => {
    let list: string[] = [];
    for (const q of ["Q1?", "Q2?", "Q3?", "Q4?", "Q5?", "Q6?"]) list = addRecentQuestion(q, list);
    expect(MAX_RECENT_QUESTIONS).toBe(5);
    expect(list).toEqual(["Q6?", "Q5?", "Q4?", "Q3?", "Q2?"]);
    list = addRecentQuestion("  Q4?  ", list);
    expect(list).toEqual(["Q4?", "Q6?", "Q5?", "Q3?", "Q2?"]);
    expect(loadRecentQuestions()).toEqual(list);
    expect(JSON.parse(localStorage.getItem(RECENT_QUESTIONS_KEY) ?? "{}")).toMatchObject({
      version: 1,
    });
  });

  it("clears the stored list", () => {
    addRecentQuestion("Q1?", []);
    clearRecentQuestions();
    expect(localStorage.getItem(RECENT_QUESTIONS_KEY)).toBeNull();
    expect(loadRecentQuestions()).toEqual([]);
  });
});

describe("Recent questions in the app (CN-25)", () => {
  async function ask(user: ReturnType<typeof userEvent.setup>, text: string) {
    const reopen = screen.queryByRole("button", { name: "Ask another question" });
    if (reopen) await user.click(reopen);
    const box = screen.getByLabelText("Your question");
    await user.clear(box);
    await user.type(box, text);
    await user.click(screen.getByRole("button", { name: "Ask the council" }));
    await waitFor(() => expect(screen.queryByTestId("state-loading")).toBeNull());
  }

  it("lists asked questions, fills the box on click, and clears the list", async () => {
    const user = userEvent.setup();
    render(<App loadMembers={loadMembers} engine={engine} />);
    await screen.findByTestId("state-empty");
    expect(screen.queryByRole("group", { name: "Recent questions" })).toBeNull();

    await ask(user, "Should I buy an index fund?");
    await ask(user, "Should I pay off my loan first?");

    await user.click(screen.getByRole("button", { name: "Ask another question" }));
    const group = await screen.findByRole("group", { name: "Recent questions" });
    const items = within(group)
      .getAllByRole("button")
      .filter((b) => b.classList.contains("recent-item"));
    expect(items.map((b) => b.textContent)).toEqual([
      "Should I pay off my loan first?",
      "Should I buy an index fund?",
    ]);

    await user.click(within(group).getByRole("button", { name: "Should I buy an index fund?" }));
    expect(screen.getByLabelText("Your question")).toHaveValue("Should I buy an index fund?");
    expect(screen.getByLabelText("Your question")).toHaveFocus();

    await user.click(within(group).getByRole("button", { name: "Clear" }));
    expect(screen.queryByRole("group", { name: "Recent questions" })).toBeNull();
    expect(loadRecentQuestions()).toEqual([]);
  });

  it("restores the saved list on the next visit", async () => {
    localStorage.setItem(
      RECENT_QUESTIONS_KEY,
      JSON.stringify({ version: 1, questions: ["Saved question?"] }),
    );
    render(<App loadMembers={loadMembers} engine={engine} />);
    const group = await screen.findByRole("group", { name: "Recent questions" });
    expect(within(group).getByRole("button", { name: "Saved question?" })).toBeInTheDocument();
  });
});
