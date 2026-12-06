import { useEffect, useState } from "react";
import { loadMotion, loadScheme, loadTheme, saveMotion, saveScheme, saveTheme } from "./lib/prefs";
import type { Motion, Scheme, Theme } from "./lib/prefs";
import { applyMotion, applyScheme, applyTheme, prefersReducedMotion } from "./theme/apply";
import { MotionToggle } from "./theme/MotionToggle";
import { SchemeSwitch } from "./theme/SchemeSwitch";
import { ThemePicker } from "./theme/ThemePicker";
import { AskForm } from "./AskForm";
import { Footer } from "./Footer";

const PREVIEW = [
  {
    vote: "For",
    kind: "vote-for",
    body: "A short reason sits on the card surface so you can check contrast.",
  },
  {
    vote: "Against",
    kind: "vote-against",
    body: "The same card in the Against colour, still on a plain surface.",
  },
  {
    vote: "Neutral",
    kind: "vote-neutral",
    body: "Neutral uses its own chip; the card itself stays readable.",
  },
] as const;

export function App() {
  const [theme, setTheme] = useState<Theme>(() => loadTheme());
  const [scheme, setScheme] = useState<Scheme>(() => loadScheme());
  const [motion, setMotion] = useState<Motion>(() => loadMotion());
  const locked = prefersReducedMotion();

  useEffect(() => applyTheme(theme), [theme]);
  useEffect(() => applyScheme(scheme), [scheme]);
  useEffect(() => applyMotion(motion), [motion]);

  return (
    <div className="shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <div className="app">
        <header className="app-header">
          <h1 className="app-title">Council of Eight</h1>
          <div className="controls">
            <ThemePicker
              value={theme}
              onChange={(next) => {
                setTheme(next);
                saveTheme(next);
              }}
            />
            <SchemeSwitch
              value={scheme}
              onChange={(next) => {
                setScheme(next);
                saveScheme(next);
              }}
            />
            <MotionToggle
              value={motion}
              locked={locked}
              onChange={(next) => {
                setMotion(next);
                saveMotion(next);
              }}
            />
          </div>
        </header>
        <main id="main">
          <section className="panel card-3d" aria-labelledby="status-heading">
            <h2 id="status-heading">Coming soon</h2>
            <p>
              Ask a money question and get eight cards, one per investor, plus one decision card.
              Each vote is an AI interpretation of that investor&apos;s published principles. It is
              not a quote and not an endorsement.
            </p>
            <p className="muted">
              Status: the council data, the offline mock answers and the prompt rules are in place.
              The card UI is still to come. The look is the shared theme set: Clay, Nordic and
              Gloss, with Neon optional.
            </p>
            <AskForm />
          </section>
          <ul className="preview-grid">
            {PREVIEW.map((card) => (
              <li key={card.vote} className="preview-card card-3d">
                <span className={`pill ${card.kind}`}>{card.vote}</span>
                <h3>Sample card</h3>
                <p>{card.body}</p>
              </li>
            ))}
          </ul>
        </main>
      </div>
      <Footer />
    </div>
  );
}
