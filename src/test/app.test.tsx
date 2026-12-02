import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { MOTION_KEY, SCHEME_KEY } from "../lib/prefs";
import { mockMedia } from "./helpers";

afterEach(() => vi.restoreAllMocks());

describe("App shell", () => {
  it("shows the title, the status and the disclaimer footer", () => {
    render(<App />);
    expect(screen.getByRole("heading", { level: 1, name: "Council of Eight" })).toBeInTheDocument();
    expect(screen.getByRole("contentinfo")).toHaveTextContent(
      "AI-generated education, not investment advice.",
    );
  });

  it("keeps the footer when the user switches scheme", async () => {
    render(<App />);
    await userEvent.click(screen.getByRole("button", { name: "Dark" }));
    expect(screen.getByRole("contentinfo")).toBeVisible();
  });

  it("has a skip link and one main landmark", () => {
    render(<App />);
    expect(screen.getByRole("link", { name: "Skip to content" })).toHaveAttribute("href", "#main");
    expect(screen.getAllByRole("main")).toHaveLength(1);
  });
});

describe("Scheme switch", () => {
  it("follows the system on the first visit", () => {
    mockMedia({ dark: true });
    render(<App />);
    expect(document.documentElement.dataset.scheme).toBe("dark");
    expect(screen.getByRole("button", { name: "Dark" })).toHaveAttribute("aria-pressed", "true");
  });

  it("defaults to light when the system has no preference", () => {
    render(<App />);
    expect(document.documentElement.dataset.scheme).toBe("light");
  });

  it("applies and remembers a choice", async () => {
    render(<App />);
    await userEvent.click(screen.getByRole("button", { name: "Dark" }));
    expect(document.documentElement.dataset.scheme).toBe("dark");
    expect(localStorage.getItem(SCHEME_KEY)).toBe('"dark"');
  });

  it("ignores a corrupt saved value", () => {
    localStorage.setItem(SCHEME_KEY, '"neon"');
    render(<App />);
    expect(document.documentElement.dataset.scheme).toBe("light");
  });
});

describe("Motion toggle", () => {
  it("is static by default and sits next to the scheme switch", () => {
    render(<App />);
    const toggle = screen.getByRole("button", { name: /Motion: off/ });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    expect(document.documentElement.dataset.motion).toBe("static");
    const group = screen.getByRole("group", { name: "Colour scheme" });
    expect(group.parentElement).toContainElement(toggle);
  });

  it("turns motion on and remembers it", async () => {
    render(<App />);
    await userEvent.click(screen.getByRole("button", { name: /Motion: off/ }));
    expect(document.documentElement.dataset.motion).toBe("animated");
    expect(localStorage.getItem(MOTION_KEY)).toBe('"animated"');
  });

  it("can be reached and used with the keyboard", async () => {
    render(<App />);
    const toggle = screen.getByRole("button", { name: /Motion: off/ });
    toggle.focus();
    await userEvent.keyboard("{Enter}");
    expect(document.documentElement.dataset.motion).toBe("animated");
  });

  it("is forced to static, and locked, by prefers-reduced-motion", () => {
    localStorage.setItem(MOTION_KEY, '"animated"');
    mockMedia({ reduceMotion: true });
    render(<App />);
    expect(document.documentElement.dataset.motion).toBe("static");
    expect(screen.getByRole("button", { name: /Motion: off/ })).toBeDisabled();
  });
});
