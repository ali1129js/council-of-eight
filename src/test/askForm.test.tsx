import { render, screen } from "@testing-library/react";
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
    await user.click(screen.getByRole("button", { name: "Prepare this question" }));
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
    await user.click(screen.getByRole("button", { name: "Prepare this question" }));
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
