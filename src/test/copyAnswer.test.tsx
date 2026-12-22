import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DecisionCard } from "../council/DecisionCard";
import type { Answer } from "../lib/answer";
import { copyText, formatDecision } from "../lib/copyText";
import { mockAnswer } from "../lib/mockEngine";

const sample: Answer = mockAnswer("Should I learn TypeScript this year?");

function stubClipboard(writeText: (t: string) => Promise<void>) {
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
}

describe("copy answer", () => {
  afterEach(() => vi.restoreAllMocks());

  it("formats the final call as plain text", () => {
    const text = formatDecision(sample);
    expect(text.split("\n")).toHaveLength(4);
    expect(text).toMatch(/^Final call: (For|Against|Neutral) \(\d For, \d Against, \d Neutral\)/);
    expect(text).toContain(`Consensus: ${sample.decision.consensus}`);
    expect(text).toContain(`For you: ${sample.decision.forYou}`);
  });

  it("copyText resolves false when the clipboard rejects", async () => {
    stubClipboard(() => Promise.reject(new Error("denied")));
    expect(await copyText("hi")).toBe(false);
  });

  it("copies the final call and announces Copied", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    const user = userEvent.setup();
    render(<DecisionCard answer={sample} />);
    stubClipboard(writeText);
    await user.click(screen.getByRole("button", { name: "Copy answer" }));
    expect(writeText).toHaveBeenCalledWith(formatDecision(sample));
    await waitFor(() => expect(screen.getByTestId("copy-status")).toHaveTextContent("Copied"));
    expect(screen.getByRole("status")).toHaveAttribute("aria-live", "polite");
    expect(screen.getByRole("button", { name: "Copied" })).toBeInTheDocument();
  });
});
