import { SCHEMES } from "../lib/prefs";
import type { Scheme } from "../lib/prefs";

const LABELS: Readonly<Record<Scheme, string>> = { light: "Light", dark: "Dark" };

interface Props {
  value: Scheme;
  onChange: (scheme: Scheme) => void;
}

export function SchemeSwitch({ value, onChange }: Props) {
  return (
    <div role="group" aria-label="Colour scheme" className="segmented">
      {SCHEMES.map((name) => (
        <button
          key={name}
          type="button"
          className="segment"
          aria-pressed={value === name}
          onClick={() => onChange(name)}
        >
          {LABELS[name]}
        </button>
      ))}
    </div>
  );
}
