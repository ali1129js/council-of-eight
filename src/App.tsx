import { useCallback, useEffect, useRef, useState } from "react";
import { loadMotion, loadScheme, loadTheme, saveMotion, saveScheme, saveTheme } from "./lib/prefs";
import type { Motion, Scheme, Theme } from "./lib/prefs";
import { loadCouncil, type Council } from "./lib/council";
import { errorMessage, offlineEngine, type AskEngine, type AskRequest } from "./lib/engine";
import { applyMotion, applyScheme, applyTheme, prefersReducedMotion } from "./theme/apply";
import { MotionToggle } from "./theme/MotionToggle";
import { SchemeSwitch } from "./theme/SchemeSwitch";
import { ThemePicker } from "./theme/ThemePicker";
import { AskForm } from "./AskForm";
import { Footer } from "./Footer";
import { Results, type ResultState } from "./council/Results";

type CouncilState =
  { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; council: Council };

interface Props {
  /** Loads the council data. Defaults to fetching public/council.json. */
  loadMembers?: () => Promise<Council>;
  /** Answers a question. Defaults to the offline mock engine. */
  engine?: AskEngine;
}

export function App({ loadMembers = loadCouncil, engine = offlineEngine }: Props) {
  const [theme, setTheme] = useState<Theme>(() => loadTheme());
  const [scheme, setScheme] = useState<Scheme>(() => loadScheme());
  const [motion, setMotion] = useState<Motion>(() => loadMotion());
  const [councilState, setCouncilState] = useState<CouncilState>({ kind: "loading" });
  const [result, setResult] = useState<ResultState>({ kind: "empty" });
  const lastRequest = useRef<AskRequest | null>(null);
  const requestId = useRef(0);
  const locked = prefersReducedMotion();

  useEffect(() => applyTheme(theme), [theme]);
  useEffect(() => applyScheme(scheme), [scheme]);
  useEffect(() => applyMotion(motion), [motion]);

  const [councilLoad, setCouncilLoad] = useState(0);

  useEffect(() => {
    let live = true;
    loadMembers().then(
      (council) => {
        if (live) setCouncilState({ kind: "ready", council });
      },
      (error: unknown) => {
        if (live) setCouncilState({ kind: "error", message: errorMessage(error) });
      },
    );
    return () => {
      live = false;
    };
  }, [loadMembers, councilLoad]);

  const reloadCouncil = useCallback(() => {
    setCouncilState({ kind: "loading" });
    setCouncilLoad((n) => n + 1);
  }, []);

  const ask = useCallback(
    (request: AskRequest) => {
      lastRequest.current = request;
      const id = ++requestId.current;
      setResult({ kind: "loading" });
      engine(request).then(
        (answer) => id === requestId.current && setResult({ kind: "done", answer }),
        (error: unknown) =>
          id === requestId.current && setResult({ kind: "error", message: errorMessage(error) }),
      );
    },
    [engine],
  );

  const retry = useCallback(() => {
    if (lastRequest.current) ask(lastRequest.current);
  }, [ask]);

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
          <section className="panel card-3d" aria-labelledby="ask-heading">
            <h2 id="ask-heading">Ask the council</h2>
            <p>
              Ask a money question and get eight cards, one per investor, plus one decision card.
              Each vote is an AI interpretation of that investor&apos;s published principles. It is
              not a quote and not an endorsement.
            </p>
            <p className="muted">
              Answers come from an offline sample engine on this device, so similar questions get
              the same sample answer.
            </p>
            <AskForm
              busy={councilState.kind !== "ready" || result.kind === "loading"}
              onPrepare={ask}
            />
          </section>

          {councilState.kind === "loading" ? (
            <p className="state-note" role="status" data-testid="council-loading">
              Loading the council…
            </p>
          ) : null}

          {councilState.kind === "error" ? (
            <div className="state-note state-error" role="alert" data-testid="council-error">
              <p>The council data could not be loaded. {councilState.message}</p>
              <button type="button" className="btn" onClick={reloadCouncil}>
                Reload the council
              </button>
            </div>
          ) : null}

          {councilState.kind === "ready" ? (
            <Results state={result} council={councilState.council} onRetry={retry} />
          ) : null}
        </main>
      </div>
      <Footer />
    </div>
  );
}
