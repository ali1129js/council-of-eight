import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { MemberCard } from "../council/MemberCard";
import type { Vote } from "../lib/answer";
import { formatMemberVote } from "../lib/copyText";
import { parseCouncil, type Council } from "../lib/council";
import type { AskEngine } from "../lib/engine";
import { mockAnswer } from "../lib/mockEngine";

const council: Council = parseCouncil(
  JSON.parse(readFileSync(resolve(__dirname, "../../public/council.json"), "utf8")),
);
const loadMembers = () => Promise.resolve(council);
const engine: AskEngine = ({ question }) =>
  Promise.resolve({ answer: mockAnswer(question), source: "sample" });
const buffett = council.members.find((m) => m.id === "buffett")!;
const vote: Vote = {
  memberId: "buffett",
  stance: "Against",
  reason: "Price matters more than the story. Wait for a margin of safety.",
  questionBack: "What would change your mind?",
};

function stubClipboard(writeText: (t: string) => Promise<void>) {
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
}

function renderCard() {
  return render(
    <ul>
      <MemberCard member={buffett} vote={vote} />
    </ul>,
  );
}

const copyButton = () => screen.getByRole("button", { name: "Copy Warren Buffett's vote" });

describe("formatMemberVote (CN-28)", () => {
  it("puts name and stance on the first line, then the reason", () => {
    expect(formatMemberVote(buffett, vote)).toBe(
      "Warren Buffett: Against\nPrice matters more than the story. Wait for a margin of safety.",
    );
  });

  it("keeps the stance exactly as voted", () => {
    expect(formatMemberVote({ name: "Peter Lynch" }, { stance: "For", reason: "Know it." })).toBe(
      "Peter Lynch: For\nKnow it.",
    );
    expect(formatMemberVote({ name: "John Bogle" }, { stance: "Neutral", reason: "Costs." })).toBe(
      "John Bogle: Neutral\nCosts.",
    );
  });
});

describe("Copy vote on the MemberCard (CN-28)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("names the button with the member name and hides it in print", () => {
    renderCard();
    expect(copyButton()).toHaveTextContent("Copy vote");
    expect(copyButton().closest(".member-actions")).toHaveClass("no-print");
  });

  it("copies the member's vote and reason, shows Copied and announces it politely", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    const user = userEvent.setup();
    renderCard();
    stubClipboard(writeText);

    await user.click(copyButton());

    expect(writeText).toHaveBeenCalledWith(formatMemberVote(buffett, vote));
    await waitFor(() =>
      expect(screen.getByTestId("copy-vote-status")).toHaveTextContent(
        "Copied Warren Buffett's vote",
      ),
    );
    const status = screen.getByTestId("copy-vote-status");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(status).toHaveAttribute("role", "status");
    expect(copyButton()).toHaveTextContent("Copied");
  });

  it("returns the button label to Copy vote after 2 seconds", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    renderCard();
    stubClipboard(() => Promise.resolve());

    await user.click(copyButton());
    await waitFor(() => expect(copyButton()).toHaveTextContent("Copied"));
    act(() => {
      vi.advanceTimersByTime(2100);
    });
    expect(copyButton()).toHaveTextContent("Copy vote");
  });

  it("announces a short failure note when the clipboard rejects", async () => {
    const user = userEvent.setup();
    renderCard();
    stubClipboard(() => Promise.reject(new Error("denied")));

    await user.click(copyButton());

    await waitFor(() =>
      expect(screen.getByTestId("copy-vote-status")).toHaveTextContent(
        "Could not copy Warren Buffett's vote.",
      ),
    );
    expect(copyButton()).toHaveTextContent("Copy vote");
  });

  it("gives every council seat its own Copy vote button", async () => {
    const user = userEvent.setup();
    render(<App loadMembers={loadMembers} engine={engine} />);
    await user.type(
      await screen.findByLabelText(/question/i),
      "Should I learn TypeScript this year?",
    );
    await user.click(screen.getByRole("button", { name: "Ask the council" }));
    const cards = await screen.findAllByTestId("member-card");
    expect(cards).toHaveLength(8);
    for (const card of cards) {
      const name = within(card).getByRole("heading", { level: 3 }).textContent ?? "";
      expect(within(card).getByRole("button", { name: `Copy ${name}'s vote` })).toBeInTheDocument();
    }
  });
});
