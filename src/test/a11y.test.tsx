import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { axe } from "vitest-axe";
import { AskForm } from "../AskForm";
import { AskPanel } from "../AskPanel";
import { DecisionCard } from "../council/DecisionCard";
import { Footer } from "../Footer";
import { parseCouncil } from "../lib/council";
import { mockAnswer } from "../lib/mockEngine";

const AXE_OPTIONS = {
  rules: {
    "color-contrast": { enabled: false },
  },
};

const council = parseCouncil(
  JSON.parse(readFileSync(resolve(__dirname, "../../public/council.json"), "utf8")),
);
const sampleAnswer = mockAnswer("Should I start an ETF savings plan?");

describe("CN-18 vitest-axe accessibility suite", () => {
  afterEach(() => {
    cleanup();
    document.documentElement.removeAttribute("data-theme");
  });

  for (const theme of ["light", "dark"] as const) {
    it(`AskForm has no axe violations (${theme})`, async () => {
      document.documentElement.setAttribute("data-theme", theme);
      const { container } = render(
        <main>
          <h1>Council of Eight</h1>
          <AskForm />
        </main>,
      );
      const results = await axe(container, AXE_OPTIONS);
      expect(results.violations).toEqual([]);
    });

    it(`AskPanel has no axe violations (${theme})`, async () => {
      document.documentElement.setAttribute("data-theme", theme);
      const { container } = render(
        <main>
          <h1>Council of Eight</h1>
          <AskPanel
            busy={false}
            question=""
            onQuestionChange={() => {}}
            onAsk={() => {}}
            intro={true}
          />
        </main>,
      );
      const results = await axe(container, AXE_OPTIONS);
      expect(results.violations).toEqual([]);
    });

    it(`DecisionCard has no axe violations (${theme})`, async () => {
      document.documentElement.setAttribute("data-theme", theme);
      const { container } = render(
        <main>
          <h1>Council of Eight</h1>
          <h2>Results</h2>
          <DecisionCard
            answer={sampleAnswer}
            source="sample"
            question="Should I start an ETF savings plan?"
            members={council.members}
          />
        </main>,
      );
      const results = await axe(container, AXE_OPTIONS);
      expect(results.violations).toEqual([]);
    });

    it(`Footer has no axe violations (${theme})`, async () => {
      document.documentElement.setAttribute("data-theme", theme);
      const { container } = render(<Footer />);
      const results = await axe(container, AXE_OPTIONS);
      expect(results.violations).toEqual([]);
    });
  }
});
