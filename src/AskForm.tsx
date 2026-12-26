import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { clearDraftQuestion, loadDraftQuestion, saveDraftQuestion } from "./lib/prefs";
import { MAX_CONTEXT_LENGTH, MAX_QUESTION_LENGTH, normaliseContext } from "./lib/prompt";
import { evaluateQuestionLength } from "./lib/questionLength";

export interface AskValues {
  question: string;
  context?: string;
}

interface Props {
  onPrepare?: (values: AskValues) => void;
  /** True while the council is answering or its data is not loaded yet. */
  busy?: boolean;
  /** Optional controlled question, so an example can fill the box. */
  question?: string;
  onQuestionChange?: (question: string) => void;
}

export const PRIVACY_NOTE = "Don't type personal details; questions are sent to Google's Gemini.";

export function AskForm({
  onPrepare,
  busy = false,
  question: controlled,
  onQuestionChange,
}: Props) {
  const [own, setOwn] = useState(() => loadDraftQuestion());
  const question = controlled ?? own;
  const setQuestion = (next: string) => {
    if (controlled === undefined) setOwn(next);
    onQuestionChange?.(next);
    saveDraftQuestion(next);
  };
  const [context, setContext] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const lengthInfo = evaluateQuestionLength(question);
  const contextLengthInfo = evaluateQuestionLength(context, MAX_CONTEXT_LENGTH);
  // CN-29: announce the context counter politely only when it crosses into or out of the
  // near-limit or over-limit state, never on every keystroke.
  const [contextAnnouncement, setContextAnnouncement] = useState("");
  const contextState = useRef(contextLengthInfo.state);
  useEffect(() => {
    if (contextState.current === contextLengthInfo.state) return;
    contextState.current = contextLengthInfo.state;
    setContextAnnouncement(`Context: ${contextLengthInfo.hint}`);
  }, [contextLengthInfo.state, contextLengthInfo.hint]);

  function submitQuestion(): void {
    if (busy) return;
    const asked = question.trim();
    if (asked.length === 0) {
      setStatus("Ask a question first.");
      return;
    }
    const extra = normaliseContext(context);
    onPrepare?.(extra ? { question: asked, context: extra } : { question: asked });
    clearDraftQuestion();
    setStatus(
      extra
        ? "Question sent. Your context is for this request only and was not stored."
        : "Question sent. No context was added, and nothing was stored.",
    );
  }

  function handleClear(): void {
    setQuestion("");
    clearDraftQuestion();
    setStatus(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    submitQuestion();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>): void {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      submitQuestion();
    }
  }

  return (
    <form className="ask-form" onSubmit={handleSubmit} data-testid="ask-form">
      <div className="field">
        <label htmlFor="council-question">Your question</label>
        <p className="field-help" id="council-question-help" data-testid="privacy-note">
          {PRIVACY_NOTE}
        </p>
        <textarea
          id="council-question"
          name="question"
          rows={3}
          maxLength={MAX_QUESTION_LENGTH}
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          onKeyDown={handleKeyDown}
          aria-describedby="council-question-help"
          autoComplete="off"
        />
        <p
          id="council-question-counter"
          className={`field-help question-counter question-counter--${lengthInfo.state}`}
          data-testid="question-counter"
          aria-live="polite"
        >
          {lengthInfo.hint}
        </p>
      </div>
      <div className="field">
        <label htmlFor="council-context">Your context (optional)</label>
        <p className="field-help" id="council-context-help">
          Sent only with this one request, and never stored on a server or in this browser.
        </p>
        <textarea
          id="council-context"
          name="context"
          rows={4}
          maxLength={MAX_CONTEXT_LENGTH}
          value={context}
          onChange={(event) => setContext(event.target.value)}
          onKeyDown={handleKeyDown}
          aria-describedby="council-context-help council-context-counter"
          autoComplete="off"
        />
        <p
          id="council-context-counter"
          className={`field-help question-counter question-counter--${contextLengthInfo.state}`}
          data-testid="context-counter"
        >
          {contextLengthInfo.hint}
        </p>
        <p className="sr-only" aria-live="polite" data-testid="context-counter-live">
          {contextAnnouncement}
        </p>
      </div>
      <div className="ask-actions">
        <button type="submit" className="btn primary" disabled={busy} aria-disabled={busy}>
          Ask the council
        </button>
        <button
          type="button"
          className="btn btn-quiet"
          disabled={busy || question.length === 0}
          onClick={handleClear}
        >
          Clear
        </button>
      </div>
      <p className="field-help">Tip: press Ctrl+Enter (or Cmd+Enter) to submit.</p>
      {status ? (
        <p className="form-status" role="status" data-testid="ask-status">
          {status}
        </p>
      ) : null}
    </form>
  );
}
