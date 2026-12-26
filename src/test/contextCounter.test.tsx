import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AskForm } from "../AskForm";
import { MAX_CONTEXT_LENGTH } from "../lib/prompt";
import { evaluateQuestionLength } from "../lib/questionLength";

describe("context length helper (CN-29)", () => {
  it("uses the 1000 character context maximum", () => {
    expect(MAX_CONTEXT_LENGTH).toBe(1000);
    const empty = evaluateQuestionLength("", MAX_CONTEXT_LENGTH);
    expect(empty.hint).toBe("0 / 1000 characters");
    expect(empty.state).toBe("ok");
    expect(evaluateQuestionLength("a".repeat(799), MAX_CONTEXT_LENGTH).state).toBe("ok");
    const near = evaluateQuestionLength("a".repeat(800), MAX_CONTEXT_LENGTH);
    expect(near.state).toBe("near");
    expect(near.hint).toBe("800 / 1000 characters — 200 left.");
    expect(evaluateQuestionLength("a".repeat(1000), MAX_CONTEXT_LENGTH).state).toBe("near");
  });
});

describe("AskForm context counter (CN-29)", () => {
  afterEach(() => {
    localStorage.clear();
  });

  it("shows the context counter under the context box and updates as the user types", () => {
    render(<AskForm />);
    const context = screen.getByLabelText("Your context (optional)");
    const counter = screen.getByTestId("context-counter");
    expect(context.nextElementSibling).toBe(counter);
    expect(counter).toHaveTextContent("0 / 1000 characters");
    expect(counter).toHaveClass("question-counter--ok");
    expect(context.getAttribute("aria-describedby")).toContain("council-context-counter");

    fireEvent.change(context, { target: { value: "Some background." } });
    expect(counter).toHaveTextContent("16 / 1000 characters");
    expect(screen.getByTestId("question-counter")).toHaveTextContent("0 / 500 characters");
  });

  it("uses the same near-limit hint style as the question counter", () => {
    render(<AskForm />);
    const context = screen.getByLabelText("Your context (optional)");
    fireEvent.change(context, { target: { value: "a".repeat(850) } });
    const counter = screen.getByTestId("context-counter");
    expect(counter).toHaveTextContent("850 / 1000 characters — 150 left.");
    expect(counter).toHaveClass("question-counter--near");
  });

  it("announces politely only when the limit state changes, not on every keystroke", () => {
    render(<AskForm />);
    const context = screen.getByLabelText("Your context (optional)");
    const live = screen.getByTestId("context-counter-live");
    expect(live).toHaveAttribute("aria-live", "polite");
    expect(live).toHaveTextContent("");

    fireEvent.change(context, { target: { value: "abc" } });
    expect(live).toHaveTextContent("");

    fireEvent.change(context, { target: { value: "a".repeat(800) } });
    expect(live).toHaveTextContent("Context: 800 / 1000 characters — 200 left.");

    fireEvent.change(context, { target: { value: "a".repeat(810) } });
    expect(live).toHaveTextContent("Context: 800 / 1000 characters — 200 left.");

    fireEvent.change(context, { target: { value: "short" } });
    expect(live).toHaveTextContent("Context: 5 / 1000 characters");
  });

  it("does not store the context", () => {
    render(<AskForm />);
    fireEvent.change(screen.getByLabelText("Your context (optional)"), {
      target: { value: "Private background" },
    });
    const stored = Object.keys(localStorage).map((key) => localStorage.getItem(key) ?? "");
    expect(stored.some((value) => value.includes("Private background"))).toBe(false);
  });
});
