import { useEffect, useState } from "react";
import { loadMotion, loadScheme, saveMotion, saveScheme } from "./lib/prefs";
import type { Motion, Scheme } from "./lib/prefs";
import { applyMotion, applyScheme, prefersReducedMotion, systemScheme } from "./theme/apply";
import { MotionToggle } from "./theme/MotionToggle";
import { SchemeSwitch } from "./theme/SchemeSwitch";
import { Footer } from "./Footer";

export function App() {
  const [scheme, setScheme] = useState<Scheme>(() => loadScheme(systemScheme()));
  const [motion, setMotion] = useState<Motion>(() => loadMotion());
  const locked = prefersReducedMotion();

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
          <section className="panel" aria-labelledby="status-heading">
            <h2 id="status-heading">Coming soon</h2>
            <p>
              Ask a money question and get eight cards, one per investor, plus one decision card.
              Each vote is an AI interpretation of that investor&apos;s published principles. It is
              not a quote and not an endorsement.
            </p>
            <p className="muted">
              Status: scaffold only. The council, the answers and the final look are still to come.
            </p>
          </section>
        </main>
      </div>
      <Footer />
    </div>
  );
}
