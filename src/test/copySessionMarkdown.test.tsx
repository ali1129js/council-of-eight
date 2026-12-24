import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DecisionCard } from "../council/DecisionCard";
import type { Answer } from "../lib/answer";
import { mockAnswer } from "../lib/mockEngine";
import { formatSessionMarkdown } from "../lib/sessionMarkdown";

const question = "Should I learn TypeScript this year?";
const sample: Answer = mockAnswer(question);

function stubClipboard(writeText: (t: string) => Promise<void>) {
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
}

describe("copy session as Markdown (CN-24)", () => {
  afterEach(() => vi.restoreAllMocks());

  it("reuses the pure session Markdown formatter for the copied text", () => {
    const md = formatSessionMarkdown({ question, answer: sample });
    expect(md.startsWith(`# ${question}`)).toBe(true);
    expect(md).toContain("## Final call");
    expect(md).toContain("## Council seats");
  });

  it("shows a Copy session as Markdown button on the DecisionCard", () => {
    render(<DecisionCard answer={sample} question={question} />);
    expect(screen.getByRole("button", { name: "Copy session as Markdown" })).toBeInTheDocument();
  });

  it("copies the session Markdown and announces it politely", async () => {
    const writeText = vi.fn(() => Promise.resolve());
    const user = userEvent.setup();
    render(<DecisionCard answer={sample} question={question} />);
    stubClipboard(writeText);

    await user.click(screen.getByRole("button", { name: "Copy session as Markdown" }));

    expect(writeText).toHaveBeenCalledWith(formatSessionMarkdown({ question, answer: sample }));
    await waitFor(() =>
      expect(screen.getByTestId("copy-status")).toHaveTextContent("Session copied as Markdown"),
    );
    expect(screen.getByTestId("copy-status")).toHaveAttribute("aria-live", "polite");
    expect(screen.getByRole("button", { name: "Copied" })).toBeInTheDocument();
  });

  it("announces a fallback hint when the clipboard is unavailable", async () => {
    const user = userEvent.setup();
    render(<DecisionCard answer={sample} question={question} />);
    stubClipboard(() => Promise.reject(new Error("denied")));

    await user.click(screen.getByRole("button", { name: "Copy session as Markdown" }));

    await waitFor(() =>
      expect(screen.getByTestId("copy-status")).toHaveTextContent(
        "Could not copy the session. Use Download .md instead.",
      ),
    );
    expect(screen.getByRole("button", { name: "Copy session as Markdown" })).toBeInTheDocument();
  });
});
