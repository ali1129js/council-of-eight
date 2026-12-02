import { z } from "zod";

export const SCHEMES = ["light", "dark"] as const;
export const MOTIONS = ["static", "animated"] as const;

export const SchemeSchema = z.enum(SCHEMES);
export const MotionSchema = z.enum(MOTIONS);

export type Scheme = z.infer<typeof SchemeSchema>;
export type Motion = z.infer<typeof MotionSchema>;

export const SCHEME_KEY = "council.scheme";
export const MOTION_KEY = "council.motion";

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

export const loadScheme = (fallback: Scheme): Scheme => read(SCHEME_KEY, SchemeSchema, fallback);
/** Static is the default: motion is opt-in. */
export const loadMotion = (): Motion => read(MOTION_KEY, MotionSchema, "static");
export const saveScheme = (scheme: Scheme): void => write(SCHEME_KEY, scheme);
export const saveMotion = (motion: Motion): void => write(MOTION_KEY, motion);
