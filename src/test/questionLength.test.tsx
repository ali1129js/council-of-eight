import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AskForm } from "../AskForm";
import { evaluateQuestionLength } from "../lib/questionLength";

describe("evaluateQuestionLength", () => {
  it("classifies ok, near, and over states accurately", () => {
    expect(evaluateQuestionLength("hello", 100).state).toBe("ok");
    expect(evaluateQuestionLength("a".repeat(80), 100).state).toBe("near");
    expect(evaluateQuestionLength("a".repeat(100), 100).state).toBe("near");
    const over = evaluateQuestionLength("a".repeat(105), 100);
    expect(over.state).toBe("over");
    expect(over.remaining).toBe(-5);
    expect(over.hint).toContain("5 over");
  });
});

describe("AskForm character counter", () => {
  afterEach(() => {
    localStorage.clear();
  });

  it("updates politely as the user types and resets on Clear", () => {
    render(<AskForm />);
    const textarea = screen.getByLabelText("Your question");
    const counter = screen.getByTestId("question-counter");
    expect(counter).toHaveTextContent(/^0 \//);

    fireEvent.change(textarea, { target: { value: "Should we adopt TypeScript?" } });
    expect(counter).toHaveTextContent("27 /");

    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(counter).toHaveTextContent(/^0 \//);
  });
});
