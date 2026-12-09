import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { App } from "../App";
import { MemberCard } from "../council/MemberCard";
import { PhotoCredits } from "../council/PhotoCredits";
import { THINKING_EXIT_MS } from "../council/Thinking";
import { MEMBER_IDS } from "../lib/answer";
import { parseCouncil, type Council } from "../lib/council";
import type { AskEngine, CouncilReply } from "../lib/engine";
import { mockAnswer } from "../lib/mockEngine";
import { PORTRAITS } from "../lib/portraits";
import { saveMotion } from "../lib/prefs";
import { mockMedia } from "./helpers";

const council: Council = parseCouncil(
  JSON.parse(readFileSync(resolve(__dirname, "../../public/council.json"), "utf8")),
);
const loadMembers = () => Promise.resolve(council);
const reply: CouncilReply = { answer: mockAnswer("Should I buy an index fund?"), source: "sample" };
const css = readFileSync(resolve(__dirname, "../index.css"), "utf8");

function deferred<T>() {
  let resolveFn!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolveFn = res;
  });
  return { promise, resolve: resolveFn };
}

async function askAndWait() {
  const pending = deferred<CouncilReply>();
  const engine: AskEngine = () => pending.promise;
  render(<App loadMembers={loadMembers} engine={engine} />);
  const user = userEvent.setup();
  await screen.findByTestId("state-empty");
  await user.type(screen.getByLabelText("Your question"), "Should I buy an index fund?");
  await user.click(screen.getByRole("button", { name: "Ask the council" }));
  return pending;
}

describe("thinking state, static (the default)", () => {
  it("shows a centred overlay with eight members and the status text, announced once", async () => {
    const pending = await askAndWait();
    const overlay = screen.getByTestId("thinking");
    expect(overlay).toHaveClass("thinking-overlay");
    expect(overlay).not.toHaveClass("is-leaving");
    expect(within(overlay).getAllByTestId("thinking-seat")).toHaveLength(8);
    expect(screen.getByTestId("state-loading")).toHaveTextContent("The council is thinking…");
    // One announcement: the polite live region. The visual overlay is hidden from screen readers.
    expect(overlay).toHaveAttribute("aria-hidden", "true");
    const live = screen.getByTestId("live-region");
    expect(live).toHaveAttribute("role", "status");
    expect(live).toHaveAttribute("aria-live", "polite");
    expect(live).toHaveTextContent("The council is thinking.");
    expect(screen.getByTestId("results")).toHaveAttribute("aria-busy", "true");
    expect(document.documentElement.dataset.motion).toBe("static");
    pending.resolve(reply);
    await screen.findAllByTestId("member-card");
  });

  it("swaps straight to the cards: no overlay left, no fade, focus on the results heading", async () => {
    const pending = await askAndWait();
    pending.resolve(reply);
    expect(await screen.findAllByTestId("member-card")).toHaveLength(8);
    expect(screen.queryByTestId("thinking")).toBeNull();
    expect(screen.queryByTestId("state-loading")).toBeNull();
    await waitFor(() => expect(screen.getByRole("heading", { name: "The council" })).toHaveFocus());
    expect(screen.getByTestId("live-region")).toHaveTextContent("The council answered");
  });

  it("keeps the seat ring the same size and order as the table", async () => {
    const pending = await askAndWait();
    const seats = screen.getAllByTestId("thinking-seat");
    const initialsOrPhotos = seats.map((s) => s.querySelector(".avatar"));
    expect(initialsOrPhotos.every((el) => el !== null)).toBe(true);
    const order = seats.map((s) => s.style.getPropertyValue("--i"));
    expect(order).toEqual(MEMBER_IDS.map((_, i) => String(i)));
    pending.resolve(reply);
    await screen.findAllByTestId("member-card");
  });
});

describe("thinking state, motion on", () => {
  it("fades the overlay out over the new cards, then removes it", async () => {
    mockMedia({});
    saveMotion("animated");
    const pending = await askAndWait();
    expect(document.documentElement.dataset.motion).toBe("animated");
    expect(screen.getByTestId("thinking")).not.toHaveClass("is-leaving");
    await act(async () => {
      pending.resolve(reply);
    });
    expect(await screen.findAllByTestId("member-card")).toHaveLength(8);
    expect(screen.getByTestId("thinking")).toHaveClass("is-leaving");
    await waitFor(() => expect(screen.queryByTestId("thinking")).toBeNull(), {
      timeout: THINKING_EXIT_MS + 1500,
    });
    expect(screen.getByRole("heading", { name: "The council" })).toHaveFocus();
  });
});

describe("thinking state, reduced motion", () => {
  it("forces static even when motion was saved as on: calm overlay, plain swap", async () => {
    mockMedia({ reduceMotion: true });
    saveMotion("animated");
    const pending = await askAndWait();
    expect(document.documentElement.dataset.motion).toBe("static");
    expect(screen.getByTestId("thinking")).toBeInTheDocument();
    await act(async () => {
      pending.resolve(reply);
    });
    expect(await screen.findAllByTestId("member-card")).toHaveLength(8);
    expect(screen.queryByTestId("thinking")).toBeNull();
  });
});

describe("thinking styles", () => {
  const start = css.indexOf("/* ---------- Thinking state");
  const block = css.slice(start);

  it("moves nothing unless data-motion is animated, and never with reduced motion", () => {
    expect(start).toBeGreaterThan(0);
    // Every rule that sets an animation is scoped to the animated attribute.
    const rules = [...block.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
    for (const [, selector, body] of rules) {
      if (/\banimation\s*:/.test(body!) && !/animation:\s*none/.test(body!)) {
        expect(selector, selector).toContain('[data-motion="animated"]');
      }
    }
    expect(block).toMatch(
      /@media \(prefers-reduced-motion: reduce\)[\s\S]*animation: none !important/,
    );
  });

  it("uses theme tokens only: no hard-coded colour except the shared black card shadow", () => {
    const withoutShadow = block.replace(/box-shadow:[^;]*#000;/g, "");
    expect(withoutShadow).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(withoutShadow).not.toMatch(/\brgba?\(/);
    expect(block).toContain("var(--accent)");
    expect(block).toContain("position: fixed");
  });
});

describe("photo credits appear once, in the list under the table", () => {
  it("has no credit line on any member card", async () => {
    const pending = await askAndWait();
    pending.resolve(reply);
    const cards = await screen.findAllByTestId("member-card");
    for (const card of cards) {
      expect(card.querySelector(".photo-credit")).toBeNull();
      expect(card).not.toHaveTextContent(/Photo:|CC BY|Public domain/);
    }
    expect(screen.getAllByTestId("photo-credits")).toHaveLength(1);
  });

  it("renders a card with a photo without a credit line", () => {
    const member = council.members.find((m) => m.id === "buffett")!;
    const vote = mockAnswer("x").votes.find((v) => v.memberId === "buffett")!;
    render(
      <ul>
        <MemberCard member={member} vote={vote} />
      </ul>,
    );
    expect(screen.getByTestId("avatar-photo")).toBeInTheDocument();
    expect(screen.getByTestId("member-card")).not.toHaveTextContent(/Photo:|licen[cs]e/i);
  });

  it("lists every photo with author, licence and source link", () => {
    render(<PhotoCredits />);
    const list = screen.getByTestId("photo-credits");
    const photos = Object.entries(PORTRAITS).filter(([, p]) => p !== null);
    expect(within(list).getAllByRole("listitem")).toHaveLength(photos.length);
    for (const [, p] of photos) {
      const item = within(list)
        .getAllByRole("listitem")
        .find((li) => li.textContent?.includes(p!.commonsTitle));
      expect(item, p!.file).toBeDefined();
      expect(item).toHaveTextContent(p!.author);
      expect(item).toHaveTextContent(p!.licence);
      expect(item!.querySelector(`a[href="${p!.commonsUrl}"]`)).not.toBeNull();
      if (p!.licenceUrl) expect(item!.querySelector(`a[href="${p!.licenceUrl}"]`)).not.toBeNull();
    }
  });

  it("names exactly the members that have no photo, and they show initials", () => {
    render(<PhotoCredits />);
    const note = screen.getByTestId("photo-credits").querySelector("p.muted")?.textContent ?? "";
    for (const m of council.members) {
      const hasPhoto = PORTRAITS[m.id] != null;
      expect(note.includes(m.name), m.name).toBe(!hasPhoto);
    }
  });
});
