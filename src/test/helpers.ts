import { vi } from "vitest";

/** Pretend the operating system has (or has not) these media features. */
export function mockMedia(features: { dark?: boolean; reduceMotion?: boolean }): void {
  vi.spyOn(window, "matchMedia").mockImplementation(
    (query: string) =>
      ({
        matches:
          (query.includes("prefers-color-scheme: dark") && features.dark === true) ||
          (query.includes("prefers-reduced-motion: reduce") && features.reduceMotion === true),
        media: query,
        onchange: null,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        addListener: () => undefined,
        removeListener: () => undefined,
        dispatchEvent: () => false,
      }) as MediaQueryList,
  );
}
