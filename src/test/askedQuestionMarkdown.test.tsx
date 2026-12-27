import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../App";
import { Results } from "../council/Results";
import { parseCouncil, type Council } from "../lib/council";
import type { AskEngine } from "../lib/engine";
import { EXAMPLE_QUESTIONS } from "../lib/examples";
import { mockAnswer } from "../lib/mockEngine";
import { escapeMarkdownInline } from "../lib/sessionMarkdown";

const council: Council = parseCouncil(
  JSON.parse(readFileSync(resolve(__dirname, "../../public/council.json"), "utf8")),
);
const loadMembers = () => Promise.resolve(council);
const engine: AskEngine = ({ question }) =>
  Promise.resolve({ answer: mockAnswer(question), source: "sample" });

let copied: string[] = [];
let downloaded: Blob[] = [];

beforeEach(() => {
  copied = [];
  downloaded = [];
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: {
      writeText: (text: string) => {
        copied.push(text);
        return Promise.resolve();
      },
    },
  });
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    writable: true,
    value: (blob: Blob) => {
      downloaded.push(blob);
      return "blob:council-md";
    },
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    writable: true,
    value: () => {},
  });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

function blobText(blob: Blob): Promise<string> {
  return new Promise((resolveText, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolveText(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

async function expectExports(question: string) {
  const beforeCopy = copied.length;
  const beforeDownload = downloaded.length;
  const copy = screen.getByRole("button", { name: /^(Copy session as Markdown|Copied)$/ });
  fireEvent.click(copy);
  await waitFor(() => expect(copied.length).toBe(beforeCopy + 1));
  fireEvent.click(screen.getByRole("button", { name: "Download .md" }));
  await waitFor(() => expect(downloaded.length).toBe(beforeDownload + 1));
  const heading = "# " + escapeMarkdownInline(question);
  expect(copied.at(-1)!.split("\n")[0]).toBe(heading);
  expect((await blobText(downloaded.at(-1)!)).split("\n")[0]).toBe(heading);
}

async function start() {
  render(<App loadMembers={loadMembers} engine={engine} />);
  await screen.findByTestId("state-empty");
}

function setBox(value: string) {
  fireEvent.change(screen.getByLabelText("Your question"), { target: { value } });
}

async function ask(question: string) {
  setBox(question);
  fireEvent.click(screen.getByRole("button", { name: "Ask the council" }));
  await waitFor(() => expect(screen.getByTestId("asked-question")).toHaveTextContent(question));
}

function reopen() {
  const button = screen.queryByRole("button", { name: "Ask another question" });
  if (button) fireEvent.click(button);
}

describe("Markdown exports use the asked question (CN-31)", () => {
  it("copies and downloads the asked question after the box is edited", async () => {
    await start();
    await ask("Should I save more money?");
    reopen();
    setBox("A completely different question?");
    await expectExports("Should I save more money?");
  });

  it("keeps the asked question when the box is cleared", async () => {
    await start();
    await ask("Should I save more money?");
    reopen();
    setBox("");
    await expectExports("Should I save more money?");
  });

  it("uses the second question after its answer arrives", async () => {
    await start();
    await ask("First question?");
    reopen();
    await ask("Second question?");
    await expectExports("Second question?");

    reopen();
    const recent = screen.getByRole("group", { name: "Recent questions" });
    fireEvent.click(within(recent).getByRole("button", { name: "First question?" }));
    await expectExports("Second question?");
  });

  it("uses the example question when an example is submitted", async () => {
    await start();
    await ask("First question?");
    reopen();
    const example = EXAMPLE_QUESTIONS[1];
    fireEvent.click(screen.getByRole("button", { name: example }));
    await waitFor(() => expect(screen.getByTestId("asked-question")).toHaveTextContent(example));
    await expectExports(example);
  });

  it("uses the displayed question when results are already done", async () => {
    render(
      <Results
        state={{ kind: "done", answer: mockAnswer("Why?"), source: "sample" }}
        council={council}
        question="Why save at all?"
        onRetry={() => {}}
      />,
    );
    await expectExports("Why save at all?");
  });
});
