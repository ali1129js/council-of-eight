import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { App } from "../App";
import { Results } from "../council/Results";
import { parseCouncil, type Council } from "../lib/council";
import type { AskEngine } from "../lib/engine";
import { mockAnswer } from "../lib/mockEngine";

const council: Council = parseCouncil(
  JSON.parse(readFileSync(resolve(__dirname, "../../public/council.json"), "utf8")),
);
const loadMembers = () => Promise.resolve(council);
const engine: AskEngine = ({ question }) =>
  Promise.resolve({ answer: mockAnswer(question), source: "sample" });

afterEach(() => localStorage.clear());

describe("asked question above the council results (CN-26)", () => {
  it("shows nothing before a question is answered", async () => {
    render(<App loadMembers={loadMembers} engine={engine} />);
    await screen.findByTestId("state-empty");
    expect(screen.queryByTestId("asked-question")).toBeNull();
  });

  it("shows the asked question above the results once the council answers", async () => {
    const user = userEvent.setup();
    render(<App loadMembers={loadMembers} engine={engine} />);
    await screen.findByTestId("state-empty");
    await user.type(screen.getByLabelText("Your question"), "Should I start an ETF savings plan?");
    await user.click(screen.getByRole("button", { name: "Ask the council" }));
    await screen.findAllByTestId("member-card");

    const asked = screen.getByTestId("asked-question");
    expect(asked).toHaveTextContent("Your question:");
    expect(asked).toHaveTextContent("Should I start an ETF savings plan?");
    const heading = screen.getByRole("heading", { level: 2, name: "The council" });
    const table = screen.getByTestId("round-table");
    expect(heading.compareDocumentPosition(asked) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(asked.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("keeps the asked question when the ask box is edited afterwards", async () => {
    const user = userEvent.setup();
    render(<App loadMembers={loadMembers} engine={engine} />);
    await screen.findByTestId("state-empty");
    const box = screen.getByLabelText("Your question");
    await user.type(box, "First question?");
    await user.click(screen.getByRole("button", { name: "Ask the council" }));
    await screen.findAllByTestId("member-card");

    await user.click(screen.getByRole("button", { name: "Ask another question" }));
    await user.clear(screen.getByLabelText("Your question"));
    await user.type(screen.getByLabelText("Your question"), "Something else entirely?");
    expect(screen.getByTestId("asked-question")).toHaveTextContent("First question?");
    expect(screen.getByTestId("asked-question")).not.toHaveTextContent("Something else");

    await user.click(screen.getByRole("button", { name: "Ask the council" }));
    await waitFor(() =>
      expect(screen.getByTestId("asked-question")).toHaveTextContent("Something else entirely?"),
    );
  });

  it("renders the question from the prop when results are already done", () => {
    render(
      <Results
        state={{ kind: "done", answer: mockAnswer("Why?"), source: "sample" }}
        council={council}
        question="Why save at all?"
        onRetry={() => {}}
      />,
    );
    expect(within(screen.getByTestId("results")).getByTestId("asked-question")).toHaveTextContent(
      "Why save at all?",
    );
  });

  it("keeps the asked question visible in print", () => {
    const css = readFileSync(resolve(process.cwd(), "src/index.css"), "utf8");
    const printBlocks = css.split("@media print").slice(1).join("\n");
    expect(printBlocks).toContain(".asked-question");
    expect(printBlocks).not.toMatch(/\.asked-question[^{]*\{[^}]*display:\s*none/);
    expect(css).toMatch(/\.ask-panel,[\s\S]*?display: none !important/);
  });
});
