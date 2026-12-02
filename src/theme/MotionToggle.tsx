import type { Motion } from "../lib/prefs";

interface Props {
  value: Motion;
  onChange: (motion: Motion) => void;
  /** True when the operating system asks for reduced motion: the toggle is then locked to static. */
  locked?: boolean;
}

/** Sits next to the scheme switch. Static by default; locked off by prefers-reduced-motion. */
export function MotionToggle({ value, onChange, locked = false }: Props) {
  const on = value === "animated" && !locked;
  return (
    <button
      type="button"
      className="segment toggle"
      aria-pressed={on}
      disabled={locked}
      title={locked ? "Motion is off because your system asks for reduced motion" : undefined}
      onClick={() => onChange(on ? "static" : "animated")}
    >
      Motion: {on ? "on" : "off"}
      {locked ? " (system setting)" : ""}
    </button>
  );
}
