import { AskForm, type AskValues } from "./AskForm";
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
}: Props) {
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
            <h3 id="recent-heading">Recent questions</h3>
            {onClearRecent ? (
              <button type="button" className="btn btn-quiet" onClick={onClearRecent}>
                Clear
              </button>
            ) : null}
          </div>
          <ul className="recent-list">
            {recent.map((item) => (
              <li key={item}>
                <button
                  type="button"
                  className="recent-item"
                  disabled={busy}
                  onClick={() => {
                    onQuestionChange(item);
                    document.getElementById("council-question")?.focus();
                  }}
                >
                  {item}
                </button>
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
