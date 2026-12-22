import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AskForm } from "../AskForm";
import {
  clearDraftQuestion,
  DRAFT_QUESTION_KEY,
  loadDraftQuestion,
  saveDraftQuestion,
} from "../lib/prefs";

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("AskForm draft autosave and recovery (CN-20)", () => {
  it("autosaves the question draft, restores it on load, and clears on successful submit", () => {
    const onPrepare = vi.fn();
    const { unmount } = render(<AskForm onPrepare={onPrepare} />);

    const qBox = screen.getByLabelText("Your question");
    fireEvent.change(qBox, { target: { value: "Should I pay off my loan first?" } });
    expect(loadDraftQuestion()).toBe("Should I pay off my loan first?");

    unmount();

    render(<AskForm onPrepare={onPrepare} />);
    expect(screen.getByLabelText("Your question")).toHaveValue("Should I pay off my loan first?");

    fireEvent.click(screen.getByRole("button", { name: "Ask the council" }));
    expect(onPrepare).toHaveBeenCalledWith({ question: "Should I pay off my loan first?" });
    expect(loadDraftQuestion()).toBe("");
    expect(localStorage.getItem(DRAFT_QUESTION_KEY)).toBeNull();
  });

  it("clears the question and saved draft when Clear is clicked", () => {
    saveDraftQuestion("Draft to discard");
    render(<AskForm />);

    expect(screen.getByLabelText("Your question")).toHaveValue("Draft to discard");
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByLabelText("Your question")).toHaveValue("");
    expect(loadDraftQuestion()).toBe("");
  });

  it("falls back safely when localStorage throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("blocked");
    });

    expect(loadDraftQuestion()).toBe("");
    expect(() => saveDraftQuestion("Safe")).not.toThrow();
    expect(() => clearDraftQuestion()).not.toThrow();

    render(<AskForm />);
    const qBox = screen.getByLabelText("Your question");
    fireEvent.change(qBox, { target: { value: "Still works offline" } });
    expect(qBox).toHaveValue("Still works offline");
  });
});
