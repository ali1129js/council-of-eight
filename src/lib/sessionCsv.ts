import type { Answer } from "./answer";
import type { Council } from "./council";

export interface SessionCsvInput {
  answer: Answer | null;
  members?: Council["members"] | undefined;
}

/** RFC 4180 cell escaping with spreadsheet formula neutralization. */
export function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** Formats each member's stance and answer as CSV (header: member,stance,answer). */
export function formatSessionCsv({ answer, members = [] }: SessionCsvInput): string {
  const rows: string[][] = [["member", "stance", "answer"]];
  const nameById = new Map(members.map((m) => [m.id, m.name]));
  for (const vote of answer?.votes ?? []) {
    rows.push([nameById.get(vote.memberId) ?? vote.memberId, vote.stance, vote.reason]);
  }
  return rows.map((r) => r.map(escapeCsvCell).join(",")).join("\r\n") + "\r\n";
}

/** Triggers a browser download of the member answers as a .csv file. */
export function downloadSessionCsv(input: SessionCsvInput, filename = "council-session.csv"): void {
  const blob = new Blob([formatSessionCsv(input)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
