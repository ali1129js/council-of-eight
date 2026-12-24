import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { App } from "../App";
import { MemberCard } from "../council/MemberCard";
import { MEMBER_IDS } from "../lib/answer";
import { parseCouncil, type Council } from "../lib/council";
import type { AskEngine } from "../lib/engine";
import { EXAMPLE_QUESTIONS, HOW_IT_WORKS } from "../lib/examples";
import { FEATURES } from "../lib/features";
import { mockAnswer } from "../lib/mockEngine";
import { PORTRAITS } from "../lib/portraits";

const council: Council = parseCouncil(
  JSON.parse(readFileSync(resolve(__dirname, "../../public/council.json"), "utf8")),
);
const loadMembers = () => Promise.resolve(council);
const sampleEngine: AskEngine = async ({ question }) => ({
  answer: mockAnswer(question),
  source: "sample",
  notice: "AI answers are not switched on yet, so this is a sample answer from this device.",
});
const aiEngine: AskEngine = async ({ question }) => ({
  answer: mockAnswer(question),
  source: "ai",
});

describe("examples and how it works", () => {
  it("shows 4 to 6 beginner examples and three steps", async () => {
    render(<App loadMembers={loadMembers} engine={sampleEngine} />);
    await screen.findByTestId("state-empty");
    expect(EXAMPLE_QUESTIONS.length).toBeGreaterThanOrEqual(4);
    expect(EXAMPLE_QUESTIONS.length).toBeLessThanOrEqual(6);
    for (const q of EXAMPLE_QUESTIONS)
      expect(screen.getByRole("button", { name: q })).toBeVisible();
    const steps = within(screen.getByTestId("how-it-works")).getAllByRole("listitem");
    expect(steps).toHaveLength(HOW_IT_WORKS.length);
    expect(steps.map((s) => s.textContent)).toEqual([
      expect.stringMatching(/^1?Ask/),
      expect.stringMatching(/council votes/),
      expect.stringMatching(/final call/),
    ]);
  });

  it("clicking an example fills the question and asks it", async () => {
    const user = userEvent.setup();
    render(<App loadMembers={loadMembers} engine={sampleEngine} />);
    await screen.findByTestId("state-empty");
    await user.click(screen.getByRole("button", { name: EXAMPLE_QUESTIONS[0] }));
    expect(await screen.findAllByTestId("member-card")).toHaveLength(8);
    await user.click(screen.getByRole("button", { name: "Ask another question" }));
    expect(screen.getByLabelText("Your question")).toHaveValue(EXAMPLE_QUESTIONS[0]);
  });

  it("shows the Gemini privacy note next to the question box", async () => {
    render(<App loadMembers={loadMembers} engine={sampleEngine} />);
    const box = await screen.findByLabelText("Your question");
    expect(box).toHaveAccessibleDescription(
      "Don't type personal details; questions are sent to Google's Gemini.",
    );
  });
});

describe("question box after an answer", () => {
  it("collapses into an Ask another question bar under the table and moves focus", async () => {
    const user = userEvent.setup();
    render(<App loadMembers={loadMembers} engine={sampleEngine} />);
    await screen.findByTestId("state-empty");
    await user.type(screen.getByLabelText("Your question"), "Should I start an ETF?");
    await user.click(screen.getByRole("button", { name: "Ask the council" }));
    await screen.findAllByTestId("member-card");

    expect(screen.queryByLabelText("Your question")).toBeNull();
    const bar = screen.getByTestId("ask-bar");
    const table = screen.getByTestId("round-table");
    expect(table.compareDocumentPosition(bar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "The council" })).toHaveFocus();

    const toggle = within(bar).getByRole("button", { name: "Ask another question" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await user.click(toggle);
    const box = screen.getByLabelText("Your question");
    expect(box).toHaveFocus();
    expect(box).toHaveValue("Should I start an ETF?");
    const panel = screen.getByRole("region", { name: "Ask another question" });
    expect(table.compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    await user.click(within(panel).getByRole("button", { name: "Hide" }));
    expect(screen.getByTestId("ask-bar")).toBeInTheDocument();
  });

  it("works from the keyboard: Enter on the bar opens the form", async () => {
    const user = userEvent.setup();
    render(<App loadMembers={loadMembers} engine={sampleEngine} />);
    await screen.findByTestId("state-empty");
    await user.click(screen.getByRole("button", { name: EXAMPLE_QUESTIONS[1] }));
    await screen.findAllByTestId("member-card");
    screen.getByRole("button", { name: "Ask another question" }).focus();
    await user.keyboard("{Enter}");
    expect(screen.getByLabelText("Your question")).toHaveFocus();
  });
});

describe("round table", () => {
  it("lists the seats clockwise in DOM order, then the final call in the centre", async () => {
    const user = userEvent.setup();
    render(<App loadMembers={loadMembers} engine={sampleEngine} />);
    await screen.findByTestId("state-empty");
    await user.click(screen.getByRole("button", { name: EXAMPLE_QUESTIONS[0] }));
    const seats = await screen.findAllByTestId("member-card");
    expect(seats.map((s) => s.className)).toEqual(
      MEMBER_IDS.map((_, i) => expect.stringContaining(`seat-${i}`)),
    );
    // Every seat is reachable with Tab, in circle order.
    for (const s of seats) expect(s).toHaveAttribute("tabindex", "0");
    const table = screen.getByTestId("round-table");
    const list = within(table).getByRole("list", { name: /clockwise/ });
    const decision = within(table).getByRole("region", { name: "Final call" });
    expect(list.compareDocumentPosition(decision) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await user.tab();
    expect(seats[0]).toHaveFocus();
    // CN-28: each seat now holds its own Copy vote button, so Tab visits it before the next seat.
    await user.tab();
    expect(within(seats[0]!).getByRole("button", { name: /^Copy .*'s vote$/ })).toHaveFocus();
    await user.tab();
    expect(seats[1]).toHaveFocus();
  });

  it("labels sample answers and shows why AI was not used", async () => {
    const user = userEvent.setup();
    render(<App loadMembers={loadMembers} engine={sampleEngine} />);
    await screen.findByTestId("state-empty");
    await user.click(screen.getByRole("button", { name: EXAMPLE_QUESTIONS[0] }));
    expect(await screen.findByTestId("source-label")).toHaveTextContent("Sample answer");
    expect(screen.getByTestId("fallback-note")).toHaveTextContent("not switched on yet");
  });

  it("labels real AI answers as AI interpretation", async () => {
    const user = userEvent.setup();
    render(<App loadMembers={loadMembers} engine={aiEngine} />);
    await screen.findByTestId("state-empty");
    await user.click(screen.getByRole("button", { name: EXAMPLE_QUESTIONS[0] }));
    expect(await screen.findByTestId("source-label")).toHaveTextContent("AI interpretation");
    expect(screen.queryByTestId("fallback-note")).toBeNull();
    expect(screen.getByRole("contentinfo")).toHaveTextContent(
      "AI-generated education, not investment advice.",
    );
  });
});

describe("advanced questions flag", () => {
  const member = council.members[0]!;
  const vote = mockAnswer("Should I start an ETF?").votes[0]!;

  it("is off by default", () => {
    expect(FEATURES.showAdvancedQuestions).toBe(false);
  });

  it("hides the question back by default but keeps it in the engine output", () => {
    render(
      <ul>
        <MemberCard member={member} vote={vote} />
      </ul>,
    );
    expect(screen.queryByTestId("question-back")).toBeNull();
    expect(vote.questionBack).toMatch(/\?$/);
  });

  it("shows it when learned-investor mode is switched on", () => {
    render(
      <ul>
        <MemberCard member={member} vote={vote} showQuestionBack />
      </ul>,
    );
    expect(screen.getByTestId("question-back")).toHaveTextContent(vote.questionBack);
  });
});

describe("portraits and credits", () => {
  it("covers every member, and each photo file exists and is credited", () => {
    const credits = readFileSync(resolve(__dirname, "../../CREDITS.md"), "utf8");
    expect(Object.keys(PORTRAITS).sort()).toEqual([...MEMBER_IDS].sort());
    for (const [id, p] of Object.entries(PORTRAITS)) {
      if (!p) continue;
      expect(p.file).toBe(`${id}.webp`);
      expect(existsSync(resolve(__dirname, "../../public/portraits", p.file))).toBe(true);
      expect(p.commonsUrl).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
      expect(p.licence).toMatch(/^(CC BY 2\.0|CC BY-SA 4\.0|CC0 1\.0|Public domain)$/);
      expect(p.changes).toMatch(/grayscale/);
      expect(credits).toContain(p.commonsUrl);
    }
  });

  it("uses initials for members with no free photo", () => {
    expect(PORTRAITS.lynch).toBeNull();
    expect(PORTRAITS.housel).toBeNull();
  });
});
