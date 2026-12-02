import type { Motion, Scheme } from "../lib/prefs";

const DARK = "(prefers-color-scheme: dark)";
const REDUCE = "(prefers-reduced-motion: reduce)";

type Match = (query: string) => { matches: boolean };
const browserMatch: Match = (q) => window.matchMedia(q);

/** First visit: follow the operating system. */
export function systemScheme(match: Match = browserMatch): Scheme {
  return match(DARK).matches ? "dark" : "light";
}

/** True when the operating system asks for reduced motion. */
export function prefersReducedMotion(match: Match = browserMatch): boolean {
  return match(REDUCE).matches;
}

/** Reduced motion always wins over the saved choice. */
export function effectiveMotion(stored: Motion, match: Match = browserMatch): Motion {
  return prefersReducedMotion(match) ? "static" : stored;
}

export function applyScheme(scheme: Scheme, root: HTMLElement = document.documentElement): void {
  root.dataset.scheme = scheme;
}

/** Motion is only on when the page says so: data-motion="animated" on the root element. */
export function applyMotion(
  stored: Motion,
  root: HTMLElement = document.documentElement,
  match: Match = browserMatch,
): void {
  root.dataset.motion = effectiveMotion(stored, match);
}
