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
  loadRecentQuestions,
  RECENT_QUESTIONS_KEY,
  removeRecentQuestion,
} from "../lib/recentQuestions";

const council: Council = parseCouncil(
  JSON.parse(readFileSync(resolve(__dirname, "../../public/council.json"), "utf8")),
);
const loadMembers = () => Promise.resolve(council);
const engine: AskEngine = ({ question }) =>
  Promise.resolve({ answer: mockAnswer(question), source: "sample" });

afterEach(() => localStorage.clear());

describe("removeRecentQuestion (CN-27)", () => {
  it("removes only the given question, keeps the order and saves the versioned list", () => {
    let list: string[] = [];
    for (const q of ["Q1?", "Q2?", "Q3?"]) list = addRecentQuestion(q, list);
    const next = removeRecentQuestion("Q2?", list);
    expect(next).toEqual(["Q3?", "Q1?"]);
    expect(loadRecentQuestions()).toEqual(["Q3?", "Q1?"]);
    expect(JSON.parse(localStorage.getItem(RECENT_QUESTIONS_KEY) ?? "{}")).toEqual({
      version: 1,
      questions: ["Q3?", "Q1?"],
    });
  });

  it("leaves the list unchanged when the question is not in it", () => {
    const list = addRecentQuestion("Q1?", []);
    expect(removeRecentQuestion("Other?", list)).toEqual(["Q1?"]);
    expect(loadRecentQuestions()).toEqual(["Q1?"]);
  });

  it("can empty the list", () => {
    const list = addRecentQuestion("Q1?", []);
    expect(removeRecentQuestion("Q1?", list)).toEqual([]);
    expect(loadRecentQuestions()).toEqual([]);
  });
});

describe("Remove one recent question in the app (CN-27)", () => {
  function seed(questions: string[]) {
    localStorage.setItem(RECENT_QUESTIONS_KEY, JSON.stringify({ version: 1, questions }));
  }

  const entries = (group: HTMLElement) =>
    within(group)
      .getAllByRole("button")
      .filter((b) => b.classList.contains("recent-item"))
      .map((b) => b.textContent);

  it("gives each entry a named remove button that removes only that entry", async () => {
    seed(["Q3?", "Q2?", "Q1?"]);
    const user = userEvent.setup();
    render(<App loadMembers={loadMembers} engine={engine} />);
    const group = await screen.findByRole("group", { name: "Recent questions" });
    for (const q of ["Q3?", "Q2?", "Q1?"]) {
      expect(
        within(group).getByRole("button", { name: "Remove “" + q + "” from recent questions" }),
      ).toBeInTheDocument();
    }

    await user.click(
      within(group).getByRole("button", { name: "Remove “Q2?” from recent questions" }),
    );
    expect(entries(group)).toEqual(["Q3?", "Q1?"]);
    expect(loadRecentQuestions()).toEqual(["Q3?", "Q1?"]);
    // Focus moves to the entry that followed the removed one.
    expect(within(group).getByRole("button", { name: "Q1?" })).toHaveFocus();
  });

  it("moves focus to the Recent heading when the last entry is removed", async () => {
    seed(["Q3?", "Q2?", "Q1?"]);
    const user = userEvent.setup();
    render(<App loadMembers={loadMembers} engine={engine} />);
    const group = await screen.findByRole("group", { name: "Recent questions" });
    await user.click(
      within(group).getByRole("button", { name: "Remove “Q1?” from recent questions" }),
    );
    expect(entries(group)).toEqual(["Q3?", "Q2?"]);
    expect(within(group).getByRole("heading", { name: "Recent questions" })).toHaveFocus();
  });

  it("moves focus to the question box when the only entry is removed", async () => {
    seed(["Only?"]);
    const user = userEvent.setup();
    render(<App loadMembers={loadMembers} engine={engine} />);
    const group = await screen.findByRole("group", { name: "Recent questions" });
    await user.click(
      within(group).getByRole("button", { name: "Remove “Only?” from recent questions" }),
    );
    await waitFor(() =>
      expect(screen.queryByRole("group", { name: "Recent questions" })).toBeNull(),
    );
    expect(loadRecentQuestions()).toEqual([]);
    expect(screen.getByLabelText("Your question")).toHaveFocus();
  });

  it("can be used with the keyboard", async () => {
    seed(["Q2?", "Q1?"]);
    const user = userEvent.setup();
    render(<App loadMembers={loadMembers} engine={engine} />);
    const group = await screen.findByRole("group", { name: "Recent questions" });
    within(group).getByRole("button", { name: "Remove “Q2?” from recent questions" }).focus();
    await user.keyboard("{Enter}");
    expect(entries(group)).toEqual(["Q1?"]);
    expect(within(group).getByRole("button", { name: "Q1?" })).toHaveFocus();
  });
});
