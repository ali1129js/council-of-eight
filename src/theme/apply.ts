import { DEFAULT_SCHEME, DEFAULT_THEME } from "../lib/prefs";
import type { Motion, Scheme, Theme } from "../lib/prefs";

const REDUCE = "(prefers-reduced-motion: reduce)";

type Match = (query: string) => { matches: boolean };
const browserMatch: Match = (q) => window.matchMedia(q);

/** True when the operating system asks for reduced motion. */
export function prefersReducedMotion(match: Match = browserMatch): boolean {
  return match(REDUCE).matches;
}

/** Reduced motion always wins over the saved choice. */
export function effectiveMotion(stored: Motion, match: Match = browserMatch): Motion {
  return prefersReducedMotion(match) ? "static" : stored;
}

export function applyTheme(theme: Theme, root: HTMLElement = document.documentElement): void {
  root.dataset.theme = theme;
}

export function applyScheme(scheme: Scheme, root: HTMLElement = document.documentElement): void {
  root.dataset.scheme = scheme;
  root.style.colorScheme = scheme;
}

/** Motion is only on when the page says so: data-motion="animated" on the root element. */
export function applyMotion(
  stored: Motion,
  root: HTMLElement = document.documentElement,
  match: Match = browserMatch,
): void {
  root.dataset.motion = effectiveMotion(stored, match);
}

/**
 * Inline bootstrap for index.html, run before paint so the first frame is already Gloss dark
 * (or the visitor's saved choices). Keep in sync with loadTheme / loadScheme / loadMotion:
 * values are JSON strings under council.theme, council.scheme and council.motion. A saved
 * scheme is read as it is, never wiped. First visit writes nothing.
 */
export const THEME_BOOTSTRAP = `(function(){function read(key,list,fallback){try{var raw=localStorage.getItem(key);if(raw==null)return fallback;var value=JSON.parse(raw);return list.indexOf(value)>=0?value:fallback;}catch(e){return fallback;}}var theme=read("council.theme",["clay","nordic","gloss","neon"],"${DEFAULT_THEME}");var scheme=read("council.scheme",["light","dark"],"${DEFAULT_SCHEME}");var motion=read("council.motion",["static","animated"],"static");try{if(matchMedia("(prefers-reduced-motion: reduce)").matches)motion="static";}catch(e){motion="static";}var root=document.documentElement;root.dataset.theme=theme;root.dataset.scheme=scheme;root.dataset.motion=motion;root.style.colorScheme=scheme;})();`;
