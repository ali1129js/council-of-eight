import { z } from "zod";

/** Years of life. `born` is null when no reliable source is checked; `died` is null for living people. */
export const lifeYearsSchema = z
  .object({
    born: z.number().int().min(1800).max(2100).nullable(),
    died: z.number().int().min(1800).max(2100).nullable(),
  })
  .refine((y) => y.born === null || y.died === null || y.died >= y.born, {
    message: "died must not be before born",
  });

export const memberSchema = z.object({
  id: z.string().regex(/^[a-z]+$/, "id must be lowercase letters"),
  name: z.string().min(1),
  initials: z.string().regex(/^[A-ZÀ-Ý]{2}$/, "initials must be two capital letters"),
  lifeYears: lifeYearsSchema,
  tagline: z.string().min(1),
  coreRules: z.array(z.string().min(1)).min(3),
  typicalQuestion: z.string().min(1),
  blindSpots: z.string().min(1),
  sourceIds: z.array(z.string().min(1)).min(1),
});

export const councilSchema = z
  .object({
    version: z.number().int().positive(),
    updated: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    note: z.string().optional(),
    members: z.array(memberSchema).length(8),
  })
  .refine((c) => new Set(c.members.map((m) => m.id)).size === c.members.length, {
    message: "member ids must be unique",
  });

export type Member = z.infer<typeof memberSchema>;
export type Council = z.infer<typeof councilSchema>;

export class CouncilDataError extends Error {
  constructor(detail: string) {
    super(`Council data is invalid: ${detail}`);
    this.name = "CouncilDataError";
  }
}

/** Validate already-parsed JSON. Throws CouncilDataError with the failing paths. */
export function parseCouncil(raw: unknown): Council {
  const result = councilSchema.safeParse(raw);
  if (!result.success) {
    const detail = result.error.issues
      .map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`)
      .join("; ");
    throw new CouncilDataError(detail);
  }
  return result.data;
}

/**
 * Load the versioned data file at runtime (served from /council.json). The app is served from
 * the site root. No import.meta.env here, so the server function can import this file too.
 */
export async function loadCouncil(url = "/council.json"): Promise<Council> {
  const res = await fetch(url);
  if (!res.ok) throw new CouncilDataError(`could not load ${url} (HTTP ${res.status})`);
  let raw: unknown;
  try {
    raw = await res.json();
  } catch {
    throw new CouncilDataError(`${url} is not valid JSON`);
  }
  return parseCouncil(raw);
}

/** Text for a card, e.g. "1930-2026", "b. 1944" or "life years not verified". */
export function formatLifeYears({ born, died }: Member["lifeYears"]): string {
  if (born === null) return died === null ? "life years not verified" : `d. ${died}`;
  return died === null ? `b. ${born}` : `${born}-${died}`;
}
