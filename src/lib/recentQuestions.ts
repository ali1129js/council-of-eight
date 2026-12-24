import { z } from "zod";

export const RECENT_QUESTIONS_KEY = "council.recentQuestions.v1";
export const RECENT_QUESTIONS_VERSION = 1 as const;
export const MAX_RECENT_QUESTIONS = 5;

const storedSchema = z.object({
  version: z.literal(RECENT_QUESTIONS_VERSION),
  questions: z.array(z.string()),
});

function clean(questions: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const q of questions) {
    const trimmed = q.trim();
    if (trimmed.length === 0 || seen.has(trimmed)) continue;
    seen.add(trimmed);
    out.push(trimmed);
    if (out.length === MAX_RECENT_QUESTIONS) break;
  }
  return out;
}

/** Last asked questions, newest first. Stored only in this browser. Unreadable data gives an empty list. */
export function loadRecentQuestions(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_QUESTIONS_KEY);
    if (raw === null) return [];
    const parsed = storedSchema.safeParse(JSON.parse(raw));
    return parsed.success ? clean(parsed.data.questions) : [];
  } catch {
    return [];
  }
}

function save(questions: readonly string[]): void {
  try {
    localStorage.setItem(
      RECENT_QUESTIONS_KEY,
      JSON.stringify({ version: RECENT_QUESTIONS_VERSION, questions }),
    );
  } catch {
    // Storage can be blocked (private mode); the list then only lasts for this visit.
  }
}

/** Puts a question at the top (moving it if it was already there) and keeps at most 5. */
export function addRecentQuestion(question: string, current: readonly string[]): string[] {
  const next = clean([question, ...current]);
  save(next);
  return next;
}

export function clearRecentQuestions(): void {
  try {
    localStorage.removeItem(RECENT_QUESTIONS_KEY);
  } catch {
    // Storage can be blocked; ignore.
  }
}

/**
 * CN-27: removes only the given question from the list and saves the new list
 * under the same versioned key. Other entries keep their order.
 */
export function removeRecentQuestion(question: string, current: readonly string[]): string[] {
  const target = question.trim();
  const next = clean(current.filter((q) => q !== target));
  save(next);
  return next;
}
