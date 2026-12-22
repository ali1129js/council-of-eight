import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DecisionCard } from "../council/DecisionCard";
import type { Answer } from "../lib/answer";
import { mockAnswer } from "../lib/mockEngine";
import { escapeMarkdownInline, formatSessionMarkdown } from "../lib/sessionMarkdown";

const sample: Answer = mockAnswer("Should I learn TypeScript this year?");

describe("sessionMarkdown (CN-17)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("escapes markdown control characters and newlines in inline headings", () => {
    expect(escapeMarkdownInline("# Heading *bold*\nnext [link]")).toBe(
      "\\# Heading \\*bold\\* next \\[link\\]",
    );
  });

  it("formats an empty session gracefully", () => {
    expect(formatSessionMarkdown({ question: "", answer: null })).toBe(
      "# Council Session\n\n_No council response yet._\n",
    );
  });

  it("formats the question, final call, and all 8 seat responses", () => {
    const md = formatSessionMarkdown({
      question: "Should I learn TypeScript?",
      answer: sample,
      members: [
        {
          id: "buffett",
          name: "Warren Buffett",
          role: "Value investor",
          style: "Long-term",
          quote: "",
          bio: "",
          portrait: "",
          credit: "",
        } as never,
      ],
    });

    expect(md).toContain("# Should I learn TypeScript?");
    expect(md).toContain("## Final call");
    expect(md).toContain(`- **Verdict:** ${sample.decision.verdict}`);
    expect(md).toContain(`- **Consensus:** ${sample.decision.consensus}`);
    expect(md).toContain(`- **Key dissent:** ${sample.decision.keyDissent}`);
    expect(md).toContain(`- **For you:** ${sample.decision.forYou}`);
    expect(md).toContain("## Council seats");
    expect(md).toContain("### Warren Buffett — ");
    expect(md).toContain("### munger — ");
  });

  it("downloads a .md file when clicking Download .md on DecisionCard", () => {
    const createObjectURL = vi.fn().mockReturnValue("blob:council-md");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", { ...URL, createObjectURL, revokeObjectURL });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    render(<DecisionCard answer={sample} question="Test question?" />);
    fireEvent.click(screen.getByRole("button", { name: "Download .md" }));

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:council-md");
  });
});
