import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { App } from "../App";
import { COUNCIL_SHORTCUTS, isTypingTarget, resolveHelpShortcut } from "../lib/shortcuts";

describe("council shortcuts helper", () => {
  it("documents Ctrl/Cmd+Enter and ? and resolves open/close", () => {
    expect(COUNCIL_SHORTCUTS.some((s) => s.keys.includes("Enter"))).toBe(true);
    expect(resolveHelpShortcut({ key: "?", target: document.body }, false)).toBe("open");
    expect(resolveHelpShortcut({ key: "?", target: document.body }, true)).toBe("close");
    expect(resolveHelpShortcut({ key: "Escape", target: document.body }, true)).toBe("close");
    expect(resolveHelpShortcut({ key: "Escape", target: document.body }, false)).toBeNull();
  });

  it("ignores ? while typing in textarea or input", () => {
    const ta = document.createElement("textarea");
    expect(isTypingTarget(ta)).toBe(true);
    expect(resolveHelpShortcut({ key: "?", target: ta }, false)).toBeNull();
  });
});

describe("App shortcuts dialog", () => {
  it("opens on ?, closes on Escape returning focus, and ignores ? inside question textarea", async () => {
    const user = userEvent.setup();
    render(
      <div>
        <App />
        <input aria-label="Typing guard" />
      </div>,
    );
    const btn = screen.getByRole("button", { name: "Keyboard shortcuts (?)" });
    btn.focus();
    await user.keyboard("?");
    expect(screen.getByRole("dialog", { name: "Keyboard shortcuts" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(btn).toHaveFocus();

    const input = screen.getByLabelText("Typing guard");
    await user.click(input);
    await user.keyboard("?");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
