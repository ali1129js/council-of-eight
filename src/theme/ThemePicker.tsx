import { THEME_LABELS, THEMES } from "../lib/prefs";
import type { Theme } from "../lib/prefs";

interface Props {
  value: Theme;
  onChange: (theme: Theme) => void;
}

/** Sits next to the scheme switch and the motion toggle. Neon is labelled optional. */
export function ThemePicker({ value, onChange }: Props) {
  return (
    <select
      className="theme-select"
      aria-label="Theme"
      value={value}
      onChange={(event) => {
        const next = event.target.value;
        if ((THEMES as readonly string[]).includes(next)) onChange(next as Theme);
      }}
    >
      {THEMES.map((id) => (
        <option key={id} value={id}>
          {THEME_LABELS[id]}
        </option>
      ))}
    </select>
  );
}
