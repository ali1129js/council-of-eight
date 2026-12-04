import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { MOTION_KEY, SCHEME_KEY, THEME_KEY } from "../lib/prefs";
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
    await userEvent.click(screen.getByRole("button", { name: "Light" }));
    expect(screen.getByRole("contentinfo")).toBeVisible();
  });

  it("has a skip link and one main landmark", () => {
    render(<App />);
    expect(screen.getByRole("link", { name: "Skip to content" })).toHaveAttribute("href", "#main");
    expect(screen.getAllByRole("main")).toHaveLength(1);
  });
});

describe("defaults and migration", () => {
  it("uses Gloss dark on a first visit, even when the operating system is light", () => {
    mockMedia({ dark: false });
    render(<App />);
    expect(document.documentElement.dataset.theme).toBe("gloss");
    expect(document.documentElement.dataset.scheme).toBe("dark");
    expect(screen.getByRole("combobox", { name: "Theme" })).toHaveValue("gloss");
    expect(screen.getByRole("button", { name: "Dark" })).toHaveAttribute("aria-pressed", "true");
    expect(localStorage.getItem(THEME_KEY)).toBeNull();
    expect(localStorage.getItem(SCHEME_KEY)).toBeNull();
  });

  it("keeps a previously saved scheme and does not wipe it", () => {
    localStorage.setItem(SCHEME_KEY, '"light"');
    render(<App />);
    expect(document.documentElement.dataset.theme).toBe("gloss");
    expect(document.documentElement.dataset.scheme).toBe("light");
    expect(localStorage.getItem(SCHEME_KEY)).toBe('"light"');
    expect(localStorage.getItem(THEME_KEY)).toBeNull();
  });

  it("ignores a corrupt saved theme or scheme and falls back to the defaults", () => {
    localStorage.setItem(THEME_KEY, '"khaki"');
    localStorage.setItem(SCHEME_KEY, '"neon"');
    render(<App />);
    expect(document.documentElement.dataset.theme).toBe("gloss");
    expect(document.documentElement.dataset.scheme).toBe("dark");
  });
});

describe("Theme picker", () => {
  it("sits next to the scheme switch and offers Clay, Nordic, Gloss and Neon (optional)", () => {
    render(<App />);
    const picker = screen.getByRole("combobox", { name: "Theme" });
    const group = screen.getByRole("group", { name: "Colour scheme" });
    const toggle = screen.getByRole("button", { name: /Motion: off/ });
    expect(group.parentElement).toContainElement(picker);
    expect(group.parentElement).toContainElement(toggle);
    expect([...picker.querySelectorAll("option")].map((o) => o.textContent)).toEqual([
      "Clay",
      "Nordic",
      "Gloss",
      "Neon (optional)",
    ]);
  });

  it("applies and remembers a theme choice", async () => {
    render(<App />);
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Theme" }), "clay");
    expect(document.documentElement.dataset.theme).toBe("clay");
    expect(localStorage.getItem(THEME_KEY)).toBe('"clay"');
  });

  it("starts on a saved theme", () => {
    localStorage.setItem(THEME_KEY, '"nordic"');
    render(<App />);
    expect(screen.getByRole("combobox", { name: "Theme" })).toHaveValue("nordic");
    expect(document.documentElement.dataset.theme).toBe("nordic");
  });
});

describe("Scheme switch", () => {
  it("applies and remembers a choice", async () => {
    render(<App />);
    await userEvent.click(screen.getByRole("button", { name: "Light" }));
    expect(document.documentElement.dataset.scheme).toBe("light");
    expect(localStorage.getItem(SCHEME_KEY)).toBe('"light"');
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
