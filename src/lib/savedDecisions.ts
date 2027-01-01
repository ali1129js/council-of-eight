import { z } from "zod";
import { answerSchema } from "./answer";
import type { AnswerSource } from "./engine";

export const SAVED_DECISIONS_KEY = "council.savedDecisions.v1";
export const MAX_SAVED_DECISIONS = 20;

const contentSchema = z.object({
  question: z.string().min(1),
  answer: answerSchema,
  source: z.enum(["ai", "sample"]),
});

export const savedDecisionSchema = contentSchema.extend({
  id: z.string().min(1),
  savedAt: z.iso.datetime(),
});

const storeSchema = z.object({
  version: z.literal(1),
  decisions: z
    .array(savedDecisionSchema)
    .max(MAX_SAVED_DECISIONS)
    .refine(
      (items) => new Set(items.map((d) => d.id)).size === items.length,
      "saved decision ids must be unique",
    ),
});

export type SavedDecision = z.infer<typeof savedDecisionSchema>;
export type DecisionContent = {
  question: string;
  answer: z.infer<typeof answerSchema>;
  source: AnswerSource;
};

export type SavedLoad =
  | { ok: true; decisions: SavedDecision[] }
  | { ok: false; decisions: SavedDecision[]; message: string };

export type SavedChange =
  | { ok: true; decisions: SavedDecision[]; message: string }
  | { ok: false; decisions: SavedDecision[]; message: string };

export function sameDecision(saved: DecisionContent, current: DecisionContent): boolean {
  return (
    saved.question === current.question &&
    saved.source === current.source &&
    JSON.stringify(saved.answer) === JSON.stringify(current.answer)
  );
}

export function loadSavedDecisions(): SavedLoad {
  let raw: string | null;
  try {
    raw = window.localStorage.getItem(SAVED_DECISIONS_KEY);
  } catch {
    return {
      ok: false,
      decisions: [],
      message: "Browser storage is unavailable, so saved decisions cannot be read or changed.",
    };
  }
  if (raw === null) return { ok: true, decisions: [] };
  try {
    const parsed = storeSchema.safeParse(JSON.parse(raw));
    if (parsed.success) {
      const decisions = [...parsed.data.decisions].sort(
        (a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt),
      );
      return { ok: true, decisions };
    }
  } catch {
    // Leave the original value untouched below.
  }
  return {
    ok: false,
    decisions: [],
    message:
      "Saved decisions in this browser could not be read. The stored data was kept and will not be overwritten.",
  };
}

function write(decisions: SavedDecision[]): boolean {
  try {
    window.localStorage.setItem(SAVED_DECISIONS_KEY, JSON.stringify({ version: 1, decisions }));
    return true;
  } catch {
    return false;
  }
}

export function saveDecision(content: DecisionContent, now: Date = new Date()): SavedChange {
  // Read again before every write so another tab's saved decisions are not lost.
  const loaded = loadSavedDecisions();
  if (!loaded.ok) return loaded;
  const parsed = contentSchema.safeParse(content);
  if (!parsed.success) {
    return { ok: false, decisions: loaded.decisions, message: "This decision could not be saved." };
  }
  if (loaded.decisions.some((d) => sameDecision(d, parsed.data))) {
    return { ok: true, decisions: loaded.decisions, message: "This decision is already saved." };
  }
  if (loaded.decisions.length >= MAX_SAVED_DECISIONS) {
    return {
      ok: false,
      decisions: loaded.decisions,
      message:
        "You have saved 20 decisions, which is the limit. Delete a saved decision before saving another. No saved decision was removed.",
    };
  }
  let id = "";
  do {
    id =
      now.getTime().toString(36) +
      "-" +
      Math.random().toString(36).slice(2) +
      "-" +
      loaded.decisions.length.toString(36);
  } while (loaded.decisions.some((d) => d.id === id));

  const entry: SavedDecision = { ...parsed.data, id, savedAt: now.toISOString() };
  const decisions = [entry, ...loaded.decisions].sort(
    (a, b) => Date.parse(b.savedAt) - Date.parse(a.savedAt),
  );
  if (!write(decisions)) {
    return {
      ok: false,
      decisions: loaded.decisions,
      message:
        "The decision could not be saved because browser storage failed. Existing saved decisions were kept.",
    };
  }
  return {
    ok: true,
    decisions,
    message:
      decisions.length === MAX_SAVED_DECISIONS
        ? "Decision saved. You have reached the limit of 20 saved decisions. Delete one before saving another."
        : "Decision saved.",
  };
}

export function deleteSavedDecision(id: string): SavedChange {
  const loaded = loadSavedDecisions();
  if (!loaded.ok) return loaded;
  const decisions = loaded.decisions.filter((d) => d.id !== id);
  if (!write(decisions)) {
    return {
      ok: false,
      decisions: loaded.decisions,
      message: "The decision could not be deleted because browser storage failed.",
    };
  }
  return { ok: true, decisions, message: "Saved decision deleted." };
}
