import { z } from "zod";

export const SCHEMES = ["light", "dark"] as const;
export const MOTIONS = ["static", "animated"] as const;
export const THEMES = ["clay", "nordic", "gloss", "neon"] as const;

export const SchemeSchema = z.enum(SCHEMES);
export const MotionSchema = z.enum(MOTIONS);
export const ThemeSchema = z.enum(THEMES);

export type Scheme = z.infer<typeof SchemeSchema>;
export type Motion = z.infer<typeof MotionSchema>;
export type Theme = z.infer<typeof ThemeSchema>;

/** Gloss is the default (in dark). Change this one line to switch. */
export const DEFAULT_THEME: Theme = "gloss";
/** First-time visitors get dark. The operating system is not followed. */
export const DEFAULT_SCHEME: Scheme = "dark";

export const THEME_LABELS: Readonly<Record<Theme, string>> = {
  clay: "Clay",
  nordic: "Nordic",
  gloss: "Gloss",
  neon: "Neon (optional)",
};

export const SCHEME_KEY = "council.scheme";
export const MOTION_KEY = "council.motion";
export const THEME_KEY = "council.theme";
export const DRAFT_QUESTION_KEY = "council.draftQuestion";

/** Reads a saved choice and validates it. Anything unknown or unreadable falls back. */
function read<T>(key: string, schema: z.ZodType<T>, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed = schema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be blocked (private mode); the choice then only lasts for this visit.
  }
}

/** A previously saved light/dark value is kept as it is, never wiped. Default is dark. */
export const loadScheme = (fallback: Scheme = DEFAULT_SCHEME): Scheme =>
  read(SCHEME_KEY, SchemeSchema, fallback);
/** Static is the default: motion is opt-in. */
export const loadMotion = (): Motion => read(MOTION_KEY, MotionSchema, "static");
/** A valid saved theme wins. Otherwise Gloss, and nothing is written on a plain first visit. */
export const loadTheme = (fallback: Theme = DEFAULT_THEME): Theme =>
  read(THEME_KEY, ThemeSchema, fallback);

export const saveScheme = (scheme: Scheme): void => write(SCHEME_KEY, scheme);
export const saveMotion = (motion: Motion): void => write(MOTION_KEY, motion);
export const saveTheme = (theme: Theme): void => write(THEME_KEY, theme);

/** Autosaved draft question only (context is never stored). */
export const loadDraftQuestion = (): string => read(DRAFT_QUESTION_KEY, z.string(), "");
export const saveDraftQuestion = (draft: string): void => {
  if (draft.length === 0) {
    clearDraftQuestion();
  } else {
    write(DRAFT_QUESTION_KEY, draft);
  }
};
export const clearDraftQuestion = (): void => {
  try {
    localStorage.removeItem(DRAFT_QUESTION_KEY);
  } catch {
    // Storage can be blocked; ignore.
  }
};
