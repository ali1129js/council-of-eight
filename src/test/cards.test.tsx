import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { DecisionCard } from "../council/DecisionCard";
import { MemberCard } from "../council/MemberCard";
import { announce } from "../council/announce";
import { MEMBER_IDS, type Answer } from "../lib/answer";
import { parseCouncil, type Council } from "../lib/council";
import type { AskEngine, CouncilReply } from "../lib/engine";
import { mockAnswer } from "../lib/mockEngine";

const council: Council = parseCouncil(
  JSON.parse(readFileSync(resolve(__dirname, "../../public/council.json"), "utf8")),
);
const loadMembers = () => Promise.resolve(council);
const sample: Answer = mockAnswer("Should I start an ETF savings plan?");
const reply: CouncilReply = { answer: sample, source: "sample" };

function deferred<T>() {
  let resolveFn!: (value: T) => void;
  let rejectFn!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolveFn = res;
    rejectFn = rej;
  });
  return { promise, resolve: resolveFn, reject: rejectFn };
}

async function askQuestion(text = "Should I start an ETF savings plan?") {
  const user = userEvent.setup();
  await screen.findByTestId("state-empty");
  await user.type(screen.getByLabelText("Your question"), text);
  await user.click(screen.getByRole("button", { name: "Ask the council" }));
  return user;
}

describe("Card UI states", () => {
  it("shows the empty state before any question, with the footer visible", async () => {
    render(<App loadMembers={loadMembers} />);
    expect(await screen.findByTestId("state-empty")).toHaveTextContent("No question yet");
    expect(screen.queryAllByTestId("member-card")).toHaveLength(0);
    expect(screen.getByRole("contentinfo")).toHaveTextContent(
      "AI-generated education, not investment advice.",
    );
  });

  it("shows a loading state while the council data loads, and disables asking", () => {
    const pending = deferred<Council>();
    render(<App loadMembers={() => pending.promise} />);
    expect(screen.getByTestId("council-loading")).toHaveTextContent("Loading the council");
    expect(screen.getByRole("button", { name: "Ask the council" })).toBeDisabled();
  });

  it("shows an error with a reload button when the council data fails, then recovers", async () => {
    const load = vi
      .fn<() => Promise<Council>>()
      .mockRejectedValueOnce(new Error("HTTP 500"))
      .mockResolvedValue(council);
    render(<App loadMembers={load} />);
    const alert = await screen.findByTestId("council-error");
    expect(alert).toHaveTextContent("HTTP 500");
    await userEvent.click(within(alert).getByRole("button", { name: "Reload the council" }));
    expect(await screen.findByTestId("state-empty")).toBeInTheDocument();
    expect(screen.getByRole("contentinfo")).toBeVisible();
  });

  it("shows the loading state while the council answers, then eight cards and the decision", async () => {
    const pending = deferred<CouncilReply>();
    const engine: AskEngine = () => pending.promise;
    render(<App loadMembers={loadMembers} engine={engine} />);
    await askQuestion();
    expect(screen.getByTestId("state-loading")).toHaveTextContent("The council is thinking");
    expect(screen.getByTestId("results")).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("button", { name: "Ask the council" })).toBeDisabled();
    pending.resolve(reply);
    const cards = await screen.findAllByTestId("member-card");
    expect(cards).toHaveLength(8);
    expect(screen.getByRole("region", { name: "Final call" })).toBeInTheDocument();
    expect(screen.getByTestId("results")).toHaveAttribute("aria-busy", "false");
  });

  it("renders the seats in council order with portraits or initials and life years", async () => {
    render(<App loadMembers={loadMembers} />);
    await askQuestion();
    const cards = await screen.findAllByTestId("member-card");
    const names = cards.map((c) => within(c).getByRole("heading", { level: 3 }).textContent);
    expect(names).toEqual(
      MEMBER_IDS.map((id) => council.members.find((m) => m.id === id)?.name ?? ""),
    );
    // Portraits are decorative (alt=""), so screen readers hear the name heading only.
    expect(within(screen.getByTestId("results")).queryAllByRole("img")).toHaveLength(0);
    expect(within(cards[0]!).getByTestId("avatar-photo")).toHaveAttribute("alt", "");
    expect(within(cards[1]!).getByTestId("avatar-initials")).toHaveTextContent("PL");
    expect(cards[0]).toHaveTextContent("1930-");
  });

  it("announces the outcome in a polite live region", async () => {
    render(<App loadMembers={loadMembers} />);
    await askQuestion();
    await screen.findAllByTestId("member-card");
    const live = screen.getByTestId("live-region");
    expect(live).toHaveAttribute("aria-live", "polite");
    expect(live).toHaveTextContent(`Final call: ${sample.decision.verdict}`);
  });

  it("shows an error state when the engine fails, and Try again re-asks", async () => {
    const engine = vi
      .fn<AskEngine>()
      .mockRejectedValueOnce(new Error("Network down."))
      .mockResolvedValue(reply);
    render(<App loadMembers={loadMembers} engine={engine} />);
    await askQuestion();
    const error = await screen.findByTestId("state-error");
    expect(error).toHaveTextContent("Network down.");
    await userEvent.click(within(error).getByRole("button", { name: "Try again" }));
    expect(await screen.findAllByTestId("member-card")).toHaveLength(8);
    expect(engine).toHaveBeenCalledTimes(2);
    expect(engine.mock.calls[1]?.[0]).toEqual(engine.mock.calls[0]?.[0]);
  });

  it("works from the keyboard: type, tab to the button, press Enter", async () => {
    const user = userEvent.setup();
    render(<App loadMembers={loadMembers} />);
    await screen.findByTestId("state-empty");
    await user.click(screen.getByLabelText("Your question"));
    await user.keyboard("Should I buy a single stock?");
    await user.tab();
    await user.tab();
    expect(screen.getByRole("button", { name: "Ask the council" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(await screen.findAllByTestId("member-card")).toHaveLength(8);
  });

  it("keeps the main and contentinfo landmarks in every state", async () => {
    render(<App loadMembers={loadMembers} />);
    await askQuestion();
    await screen.findAllByTestId("member-card");
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(screen.getByRole("contentinfo")).toBeVisible();
    expect(screen.getByRole("region", { name: "The council" })).toBeInTheDocument();
  });

  it("loads the real council.json by default", async () => {
    render(<App />);
    expect(await screen.findByTestId("state-empty")).toBeInTheDocument();
  });
});

describe("MemberCard and DecisionCard", () => {
  const member = council.members[0];
  const vote = sample.votes[0];

  it("labels the vote for screen readers and hides the question back by default", () => {
    if (!member || !vote) throw new Error("fixtures missing");
    render(
      <ul>
        <MemberCard member={member} vote={vote} />
      </ul>,
    );
    const card = screen.getByRole("listitem", { name: member.name });
    expect(card).toHaveTextContent(`Vote: ${vote.stance}`);
    expect(card).not.toHaveTextContent(vote.questionBack);
    expect(screen.queryByTestId("question-back")).toBeNull();
    expect(card).toHaveClass("card-3d");
  });

  it("shows the verdict, tally, consensus, dissent and what it means for you", () => {
    render(<DecisionCard answer={sample} />);
    const card = screen.getByRole("region", { name: "Final call" });
    expect(card).toHaveTextContent(`Verdict: ${sample.decision.verdict}`);
    expect(screen.getByTestId("tally")).toHaveTextContent(/\d For, \d Against, \d Neutral/);
    expect(card).toHaveTextContent(sample.decision.consensus);
    expect(card).toHaveTextContent(sample.decision.keyDissent);
    expect(card).toHaveTextContent(sample.decision.forYou);
  });

  it("announce() gives one short sentence per state", () => {
    expect(announce({ kind: "empty" })).toBe("");
    expect(announce({ kind: "loading" })).toMatch(/thinking/);
    expect(announce({ kind: "error", message: "x" })).toMatch(/could not answer: x/);
    expect(announce({ kind: "done", answer: sample, source: "sample" })).toMatch(
      /^The council answered \(Sample answer\)\./,
    );
  });
});
