import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DecisionCard } from "../council/DecisionCard";
import type { Answer } from "../lib/answer";
import { mockAnswer } from "../lib/mockEngine";
import { escapeCsvCell, formatSessionCsv } from "../lib/sessionCsv";

const sample: Answer = mockAnswer("Should I learn TypeScript this year?");

describe("sessionCsv (CN-22)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("escapes quotes, commas and newlines per RFC 4180", () => {
    expect(escapeCsvCell("plain")).toBe("plain");
    expect(escapeCsvCell('a "b", c')).toBe('"a ""b"", c"');
    expect(escapeCsvCell("line1\nline2")).toBe('"line1\nline2"');
  });

  it("neutralizes formula-leading cells", () => {
    expect(escapeCsvCell("=SUM(A1)")).toBe("'=SUM(A1)");
    expect(escapeCsvCell("+1")).toBe("'+1");
    expect(escapeCsvCell("-1")).toBe("'-1");
    expect(escapeCsvCell("@cmd")).toBe("'@cmd");
  });

  it("formats a header plus one row per member", () => {
    const csv = formatSessionCsv({ answer: sample });
    const lines = csv.trimEnd().split("\r\n");
    expect(lines[0]).toBe("member,stance,answer");
    expect(lines).toHaveLength(sample.votes.length + 1);
    const first = sample.votes[0]!;
    expect(lines[1]!.startsWith(`${first.memberId},${first.stance},`)).toBe(true);
    expect(formatSessionCsv({ answer: null })).toBe("member,stance,answer\r\n");
  });

  it("downloads a .csv file from DecisionCard", () => {
    const createObjectURL = vi.fn().mockReturnValue("blob:council-csv");
    const revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", { ...URL, createObjectURL, revokeObjectURL });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    render(<DecisionCard answer={sample} question="Test question?" />);
    fireEvent.click(screen.getByRole("button", { name: "Download CSV" }));

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:council-csv");
  });
});
