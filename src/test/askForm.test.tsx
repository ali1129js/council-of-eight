import { render, screen } from "@testing-library/react";
import { fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { AskForm } from "../AskForm";

describe("Your context box", () => {
  it("is optional and explains that it is not stored", () => {
    render(<AskForm />);
    const box = screen.getByLabelText("Your context (optional)");
    expect(box).toHaveValue("");
    expect(screen.getByText(/never stored on a server or in this browser/i)).toBeInTheDocument();
    expect(screen.getByLabelText("Your question")).toBeInTheDocument();
  });

  it("prepares a question with context in memory only, and does not write it to storage", async () => {
    const onPrepare = vi.fn();
    const user = userEvent.setup();
    localStorage.setItem("probe", "keep");
    render(<AskForm onPrepare={onPrepare} />);
    await user.type(screen.getByLabelText("Your question"), "Should I add to an index fund?");
    await user.type(
      screen.getByLabelText("Your context (optional)"),
      "I already hold a world ETF.",
    );
    await user.click(screen.getByRole("button", { name: "Ask the council" }));
    expect(onPrepare).toHaveBeenCalledTimes(1);
    expect(onPrepare).toHaveBeenCalledWith({
      question: "Should I add to an index fund?",
      context: "I already hold a world ETF.",
    });
    expect(screen.getByTestId("ask-status")).toHaveTextContent(
      "Your context is for this request only and was not stored.",
    );
    expect(localStorage.getItem("probe")).toBe("keep");
    const stored = Object.keys(localStorage)
      .filter((key) => key !== "probe")
      .map((key) => localStorage.getItem(key) ?? "");
    expect(stored.join(" ")).not.toContain("I already hold a world ETF.");
  });

  it("omits context from the request when the box is left blank", async () => {
    const onPrepare = vi.fn();
    const user = userEvent.setup();
    render(<AskForm onPrepare={onPrepare} />);
    await user.type(screen.getByLabelText("Your question"), "Should I add to an index fund?");
    await user.click(screen.getByRole("button", { name: "Ask the council" }));
    expect(onPrepare).toHaveBeenCalledWith({ question: "Should I add to an index fund?" });
    expect(screen.getByTestId("ask-status")).toHaveTextContent("No context was added");
  });

  it("starts empty again after a remount, so context is not persisted", async () => {
    const user = userEvent.setup();
    const { unmount } = render(<AskForm />);
    await user.type(screen.getByLabelText("Your context (optional)"), "A private note.");
    unmount();
    render(<AskForm />);
    expect(screen.getByLabelText("Your context (optional)")).toHaveValue("");
    const stored = Object.keys(localStorage).map((key) => localStorage.getItem(key) ?? "");
    expect(stored.join(" ")).not.toContain("A private note.");
  });
});

describe("AskForm Ctrl/Cmd+Enter shortcut (CN-15)", () => {
  it("submits with Ctrl+Enter from question and Cmd+Enter from context", () => {
    const onPrepare = vi.fn();
    render(<AskForm onPrepare={onPrepare} />);
    const qBox = screen.getByLabelText("Your question");
    const cBox = screen.getByLabelText("Your context (optional)");

    fireEvent.change(qBox, { target: { value: "Should I switch roles?" } });
    fireEvent.keyDown(qBox, { key: "Enter", ctrlKey: true });
    expect(onPrepare).toHaveBeenCalledTimes(1);
    expect(onPrepare).toHaveBeenLastCalledWith({ question: "Should I switch roles?" });

    fireEvent.change(cBox, { target: { value: "Three years in ops" } });
    fireEvent.keyDown(cBox, { key: "Enter", metaKey: true });
    expect(onPrepare).toHaveBeenCalledTimes(2);
    expect(onPrepare).toHaveBeenLastCalledWith({
      question: "Should I switch roles?",
      context: "Three years in ops",
    });
  });

  it("respects busy state and empty-question validation on Ctrl+Enter", () => {
    const onPrepare = vi.fn();
    const { rerender } = render(<AskForm onPrepare={onPrepare} />);
    const qBox = screen.getByLabelText("Your question");

    fireEvent.keyDown(qBox, { key: "Enter", ctrlKey: true });
    expect(onPrepare).not.toHaveBeenCalled();
    expect(screen.getByTestId("ask-status").textContent).toBe("Ask a question first.");

    fireEvent.change(qBox, { target: { value: "Wait for busy" } });
    rerender(<AskForm onPrepare={onPrepare} busy />);
    fireEvent.keyDown(qBox, { key: "Enter", ctrlKey: true });
    expect(onPrepare).not.toHaveBeenCalled();
  });
});
