import { useEffect, useRef } from "react";
import { AskForm, type AskValues } from "./AskForm";
import { clearDraftQuestion, saveDraftQuestion } from "./lib/prefs";
import { EXAMPLE_QUESTIONS, HOW_IT_WORKS } from "./lib/examples";

interface Props {
  busy: boolean;
  question: string;
  onQuestionChange: (question: string) => void;
  onAsk: (values: AskValues) => void;
  /** First visit: show the intro and the three steps. Later: only examples and the form. */
  intro: boolean;
  /** Shown under the table after an answer, with a button to fold it away again. */
  onCollapse?: () => void;
  /** Last asked questions, newest first, kept only in this browser. */
  recent?: readonly string[];
  /** Removes the recent questions list. */
  onClearRecent?: () => void;
  /** CN-27: removes only this question from the recent questions list. */
  onRemoveRecent?: (question: string) => void;
}

export function AskPanel({
  busy,
  question,
  onQuestionChange,
  onAsk,
  intro,
  onCollapse,
  recent = [],
  onClearRecent,
  onRemoveRecent,
}: Props) {
  const recentHeading = useRef<HTMLHeadingElement>(null);
  const recentList = useRef<HTMLUListElement>(null);
  const pendingFocus = useRef<{ next: HTMLButtonElement | null; remaining: number } | null>(null);

  // CN-27: after the removed entry is gone, focus the next entry, or the Recent heading.
  useEffect(() => {
    const pending = pendingFocus.current;
    if (!pending) return;
    pendingFocus.current = null;
    if (pending.next && pending.next.isConnected) pending.next.focus();
    else if (pending.remaining > 0) recentHeading.current?.focus();
    // The last entry was removed, so the Recent section is gone: keep focus in the ask panel.
    else document.getElementById("council-question")?.focus();
  });

  function handleRemoveRecent(item: string, index: number) {
    if (!onRemoveRecent) return;
    // Remember the next entry (a DOM node, so it stays valid after the removal) before removing.
    const items = Array.from(
      recentList.current?.querySelectorAll<HTMLButtonElement>("button.recent-item") ?? [],
    );
    pendingFocus.current = { next: items[index + 1] ?? null, remaining: recent.length - 1 };
    onRemoveRecent(item);
  }
  return (
    <section className="panel card-3d" id="ask-panel" aria-labelledby="ask-heading">
      <div className="panel-head">
        <h2 id="ask-heading">{intro ? "Ask the council" : "Ask another question"}</h2>
        {onCollapse ? (
          <button type="button" className="btn btn-quiet" onClick={onCollapse}>
            Hide
          </button>
        ) : null}
      </div>
      {intro ? (
        <>
          <p>
            Ask a money question. Eight famous investors take a seat at a round table, each with a
            vote and a short reason, and the final call sits in the centre. Each vote is an AI
            interpretation of that investor&apos;s published principles. It is not a quote and not
            an endorsement.
          </p>
          <ol className="how-it-works" aria-label="How it works" data-testid="how-it-works">
            {HOW_IT_WORKS.map((step, i) => (
              <li key={step.title}>
                <span className="step-number" aria-hidden="true">
                  {i + 1}
                </span>
                <span>
                  <strong>{step.title}</strong>
                  <span className="step-text">{step.text}</span>
                </span>
              </li>
            ))}
          </ol>
        </>
      ) : null}
      <div className="examples" role="group" aria-labelledby="examples-heading">
        <h3 id="examples-heading">Try an example</h3>
        <ul className="example-list">
          {EXAMPLE_QUESTIONS.map((example) => (
            <li key={example}>
              <button
                type="button"
                className="example-chip"
                disabled={busy}
                onClick={() => {
                  onQuestionChange(example);
                  clearDraftQuestion();
                  onAsk({ question: example });
                }}
              >
                {example}
              </button>
            </li>
          ))}
        </ul>
      </div>
      {recent.length > 0 ? (
        <div className="recent-questions" role="group" aria-labelledby="recent-heading">
          <div className="recent-head">
            <h3 id="recent-heading" ref={recentHeading} tabIndex={-1}>
              Recent questions
            </h3>
            {onClearRecent ? (
              <button type="button" className="btn btn-quiet" onClick={onClearRecent}>
                Clear
              </button>
            ) : null}
          </div>
          <ul className="recent-list" ref={recentList}>
            {recent.map((item, index) => (
              <li key={item} className={onRemoveRecent ? "recent-row" : undefined}>
                <button
                  type="button"
                  className="recent-item"
                  disabled={busy}
                  onClick={() => {
                    onQuestionChange(item);
                    saveDraftQuestion(item);
                    document.getElementById("council-question")?.focus();
                  }}
                >
                  {item}
                </button>
                {onRemoveRecent ? (
                  <button
                    type="button"
                    className="recent-remove"
                    aria-label={`Remove “${item}” from recent questions`}
                    onClick={() => handleRemoveRecent(item, index)}
                  >
                    <span aria-hidden="true">×</span>
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
          <p className="field-help">Saved only in this browser. Click one to put it in the box.</p>
        </div>
      ) : null}
      <AskForm
        busy={busy}
        question={question}
        onQuestionChange={onQuestionChange}
        onPrepare={onAsk}
      />
    </section>
  );
}
