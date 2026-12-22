export interface ShortcutItem {
  keys: string;
  description: string;
}

export const COUNCIL_SHORTCUTS: readonly ShortcutItem[] = [
  { keys: "Ctrl / Cmd + Enter", description: "Submit your question to the council" },
  { keys: "?", description: "Open or close keyboard shortcuts" },
  { keys: "Esc", description: "Close this dialog" },
];

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return target.isContentEditable;
}

export function resolveHelpShortcut(
  event: {
    key: string;
    ctrlKey?: boolean;
    metaKey?: boolean;
    altKey?: boolean;
    defaultPrevented?: boolean;
    target: EventTarget | null;
  },
  isOpen: boolean,
): "open" | "close" | null {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return null;
  if (event.key === "Escape") return isOpen ? "close" : null;
  if (isTypingTarget(event.target)) return null;
  if (event.key === "?") return isOpen ? "close" : "open";
  return null;
}
