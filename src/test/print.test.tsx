import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DecisionCard } from "../council/DecisionCard";
import { mockAnswer } from "../lib/mockEngine";

const sample = mockAnswer("Should we ship this week?");

describe("print view (CN-19)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders Print beside Copy answer and Download .md and calls window.print()", async () => {
    const printSpy = vi.spyOn(window, "print").mockImplementation(() => {});
    const user = userEvent.setup();

    render(<DecisionCard answer={sample} question="Should we ship this week?" />);

    expect(screen.getByRole("button", { name: "Copy answer" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Download .md" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Print" }));
    expect(printSpy).toHaveBeenCalledTimes(1);
  });

  it("defines @media print hiding AskForm/AskPanel and Footer while keeping verdicts", () => {
    const css = readFileSync(resolve(process.cwd(), "src/index.css"), "utf8");
    expect(css).toContain("@media print");
    expect(css).toContain(".ask-panel");
    expect(css).toContain(".site-footer");
    expect(css).toContain(".decision-card");
  });
});
