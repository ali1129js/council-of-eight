import { useCallback, useEffect, useRef, useState } from "react";
import { COUNCIL_SHORTCUTS, resolveHelpShortcut } from "./lib/shortcuts";
import {
  loadDraftQuestion,
  saveDraftQuestion,
  loadMotion,
  loadScheme,
  loadTheme,
  saveMotion,
  saveScheme,
  saveTheme,
} from "./lib/prefs";
import type { Motion, Scheme, Theme } from "./lib/prefs";
import { loadCouncil, type Council } from "./lib/council";
import { councilEngine, errorMessage, type AskEngine, type AskRequest } from "./lib/engine";
import { applyMotion, applyScheme, applyTheme, prefersReducedMotion } from "./theme/apply";
import { MotionToggle } from "./theme/MotionToggle";
import { SchemeSwitch } from "./theme/SchemeSwitch";
import { ThemePicker } from "./theme/ThemePicker";
import { AskPanel } from "./AskPanel";
import {
  addRecentQuestion,
  clearRecentQuestions,
  loadRecentQuestions,
  removeRecentQuestion,
} from "./lib/recentQuestions";
import { Footer } from "./Footer";
import { Results, type ResultState } from "./council/Results";
import { SaveDecisionButton, SavedDecisions, useSavedDecisions } from "./council/SavedDecisions";

type CouncilState =
  { kind: "loading" } | { kind: "error"; message: string } | { kind: "ready"; council: Council };

interface Props {
  /** Loads the council data. Defaults to fetching public/council.json. */
  loadMembers?: () => Promise<Council>;
  /** Answers a question. Defaults to /api/council with the offline sample engine as fallback. */
  engine?: AskEngine;
}

export function App({ loadMembers = loadCouncil, engine = councilEngine }: Props) {
  const [theme, setTheme] = useState<Theme>(() => loadTheme());
  const [scheme, setScheme] = useState<Scheme>(() => loadScheme());
  const [motion, setMotion] = useState<Motion>(() => loadMotion());
  const [councilState, setCouncilState] = useState<CouncilState>({ kind: "loading" });
  const [result, setResult] = useState<ResultState>({ kind: "empty" });
  const [question, setQuestion] = useState(() => loadDraftQuestion());
  const [recent, setRecent] = useState<string[]>(() => loadRecentQuestions());
  const savedDecisions = useSavedDecisions();
  /** After the first answer, the ask panel moves under the table and folds into a bar. */
  const [answered, setAnswered] = useState(false);
  const [askOpen, setAskOpen] = useState(true);
  const focusTarget = useRef<"results" | "question" | null>(null);
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const helpBtnRef = useRef<HTMLButtonElement>(null);
  const closeHelpRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);

  const openHelp = useCallback((opener?: HTMLElement | null) => {
    returnFocusRef.current =
      opener ??
      (document.activeElement instanceof HTMLElement ? document.activeElement : helpBtnRef.current);
    setHelpOpen(true);
  }, []);

  const closeHelp = useCallback(() => {
    setHelpOpen(false);
    const target = returnFocusRef.current ?? helpBtnRef.current;
    returnFocusRef.current = null;
    if (target && target.isConnected) {
      target.focus();
    }
  }, []);

  useEffect(() => {
    if (helpOpen) closeHelpRef.current?.focus();
  }, [helpOpen]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const action = resolveHelpShortcut(event, helpOpen);
      if (action === "open") {
        event.preventDefault();
        openHelp();
      } else if (action === "close") {
        event.preventDefault();
        closeHelp();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [helpOpen, openHelp, closeHelp]);
  const lastRequest = useRef<AskRequest | null>(null);
  const requestId = useRef(0);
  /** CN-32: the pending request and what was on screen before it started. */
  const pending = useRef<{
    controller: AbortController;
    request: AskRequest;
    previous: ResultState;
    previousRequest: AskRequest | null;
  } | null>(null);
  const settled = useRef<{ result: ResultState; question: string }>({
    result: { kind: "empty" },
    question: "",
  });
  const [restored, setRestored] = useState<{ question: string } | undefined>(undefined);
  const [cancelled, setCancelled] = useState(false);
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
      setRecent((current) => addRecentQuestion(request.question, current));
      const previousRequest = lastRequest.current;
      lastRequest.current = request;
      const id = ++requestId.current;
      const controller = new AbortController();
      pending.current = {
        controller,
        request,
        previous: pending.current ? pending.current.previous : settled.current.result,
        previousRequest: pending.current ? pending.current.previousRequest : previousRequest,
      };
      setCancelled(false);
      setRestored(undefined);
      setResult({ kind: "loading" });
      engine(request, controller.signal).then(
        (reply) => {
          if (id !== requestId.current) return;
          pending.current = null;
          const done: ResultState = reply.notice
            ? { kind: "done", answer: reply.answer, source: reply.source, notice: reply.notice }
            : { kind: "done", answer: reply.answer, source: reply.source };
          settled.current = { result: done, question: request.question.trim() };
          setResult(done);
          setAnswered(true);
          setAskOpen(false);
          focusTarget.current = "results";
        },
        (error: unknown) => {
          if (id !== requestId.current) return;
          pending.current = null;
          const failed: ResultState = { kind: "error", message: errorMessage(error) };
          settled.current = { ...settled.current, result: failed };
          setResult(failed);
        },
      );
    },
    [engine],
  );

  const cancel = useCallback(() => {
    const current = pending.current;
    if (!current) return;
    pending.current = null;
    // Invalidate this request before aborting, so even a synchronous reply is ignored.
    requestId.current += 1;
    current.controller.abort();
    lastRequest.current = current.previousRequest;
    setResult(current.previous);
    setRestored({ question: settled.current.question });
    setQuestion(current.request.question);
    saveDraftQuestion(current.request.question);
    setAskOpen(true);
    setCancelled(true);
    focusTarget.current = "question";
  }, []);

  // Move focus after the layout changed: to the table after an answer, to the box on expand.
  useEffect(() => {
    if (focusTarget.current === "results") resultsHeading.current?.focus();
    if (focusTarget.current === "question") document.getElementById("council-question")?.focus();
    focusTarget.current = null;
  });

  const busy = councilState.kind !== "ready" || result.kind === "loading";
  const panel = (
    <AskPanel
      busy={busy}
      question={question}
      onQuestionChange={setQuestion}
      onAsk={ask}
      intro={!answered}
      {...(answered ? { onCollapse: () => setAskOpen(false) } : {})}
      recent={recent}
      onClearRecent={() => {
        clearRecentQuestions();
        setRecent([]);
      }}
      onRemoveRecent={(item) => {
        setRecent((current) => removeRecentQuestion(item, current));
      }}
    />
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
            <button
              ref={helpBtnRef}
              type="button"
              className="btn"
              aria-label="Keyboard shortcuts (?)"
              aria-haspopup="dialog"
              aria-expanded={helpOpen}
              onClick={() => openHelp(helpBtnRef.current)}
            >
              ?
            </button>
          </div>
        </header>
        <main id="main">
          {answered ? null : panel}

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
            <Results
              state={result}
              council={councilState.council}
              question={question}
              onRetry={retry}
              onCancel={cancel}
              {...(restored ? { restored } : {})}
              headingRef={resultsHeading}
              renderSave={(content) => (
                <SaveDecisionButton content={content} state={savedDecisions} />
              )}
            />
          ) : null}

          {answered && askOpen ? panel : null}
          {answered && !askOpen ? (
            <div className="ask-bar card-3d" data-testid="ask-bar">
              <button
                type="button"
                className="btn primary"
                aria-expanded="false"
                aria-controls="ask-panel"
                onClick={() => {
                  focusTarget.current = "question";
                  setAskOpen(true);
                }}
              >
                Ask another question
              </button>
              <span className="muted">Examples and the full form open here.</span>
            </div>
          ) : null}
          <SavedDecisions
            state={savedDecisions}
            council={councilState.kind === "ready" ? councilState.council : undefined}
          />
        </main>
      </div>
      <p className="sr-only" role="status" aria-live="polite" data-testid="cancel-status">
        {cancelled ? "Question cancelled." : ""}
      </p>
      <Footer />
      {helpOpen ? (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0, 0, 0, 0.45)",
            display: "grid",
            placeItems: "center",
            zIndex: 100,
            padding: "1rem",
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) closeHelp();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="council-shortcuts-title"
            className="card-3d"
            style={{
              maxWidth: 420,
              width: "100%",
              padding: "1.25rem",
              background: "var(--surface, #1e2329)",
              borderRadius: "12px",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "0.75rem",
                marginBottom: "0.75rem",
              }}
            >
              <h2 id="council-shortcuts-title" style={{ margin: 0 }}>
                Keyboard shortcuts
              </h2>
              <button ref={closeHelpRef} type="button" className="btn" onClick={closeHelp}>
                Close
              </button>
            </div>
            <dl
              style={{
                display: "grid",
                gridTemplateColumns: "auto 1fr",
                gap: "0.5rem 1rem",
                margin: 0,
              }}
            >
              {COUNCIL_SHORTCUTS.map((item) => (
                <div key={item.keys} style={{ display: "contents" }}>
                  <dt>
                    <kbd>{item.keys}</kbd>
                  </dt>
                  <dd style={{ margin: 0 }}>{item.description}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      ) : null}
    </div>
  );
}
