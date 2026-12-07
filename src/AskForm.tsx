import { useState, type FormEvent } from "react";
import { MAX_CONTEXT_LENGTH, MAX_QUESTION_LENGTH, normaliseContext } from "./lib/prompt";

export interface AskValues {
  question: string;
  context?: string;
}

interface Props {
  onPrepare?: (values: AskValues) => void;
  /** True while the council is answering or its data is not loaded yet. */
  busy?: boolean;
}

export function AskForm({ onPrepare, busy = false }: Props) {
  const [question, setQuestion] = useState("");
  const [context, setContext] = useState("");
  const [status, setStatus] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (busy) return;
    const asked = question.trim();
    if (asked.length === 0) {
      setStatus("Ask a question first.");
      return;
    }
    const extra = normaliseContext(context);
    onPrepare?.(extra ? { question: asked, context: extra } : { question: asked });
    setStatus(
      extra
        ? "Question sent. Your context is for this request only and was not stored."
        : "Question sent. No context was added, and nothing was stored.",
    );
  }

  return (
    <form className="ask-form" onSubmit={handleSubmit} data-testid="ask-form">
      <div className="field">
        <label htmlFor="council-question">Your question</label>
        <textarea
          id="council-question"
          name="question"
          rows={3}
          maxLength={MAX_QUESTION_LENGTH}
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          autoComplete="off"
        />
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
          aria-describedby="council-context-help"
          autoComplete="off"
        />
      </div>
      <button type="submit" className="btn primary" disabled={busy} aria-disabled={busy}>
        Ask the council
      </button>
      {status ? (
        <p className="form-status" role="status" data-testid="ask-status">
          {status}
        </p>
      ) : null}
    </form>
  );
}
