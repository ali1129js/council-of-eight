import { useEffect, useState } from "react";
import { tally, type Answer } from "../lib/answer";
import { copyText, formatDecision } from "../lib/copyText";
import type { Council } from "../lib/council";
import { SOURCE_LABEL, type AnswerSource } from "../lib/engine";
import { downloadSessionCsv } from "../lib/sessionCsv";
import { downloadSessionMarkdown, formatSessionMarkdown } from "../lib/sessionMarkdown";

const STANCE_CLASS = {
  For: "vote-for",
  Against: "vote-against",
  Neutral: "vote-neutral",
} as const;

interface Props {
  answer: Answer;
  source?: AnswerSource;
  question?: string | undefined;
  members?: Council["members"] | undefined;
}

/** The final call, shown in the centre of the table. */
export function DecisionCard({ answer, source = "sample", question, members }: Props) {
  const { decision } = answer;
  const counts = tally(answer.votes);
  const [copied, setCopied] = useState(false);
  const [mdCopied, setMdCopied] = useState(false);
  const [mdCopyFailed, setMdCopyFailed] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  async function handleCopy() {
    if (await copyText(formatDecision(answer))) setCopied(true);
  }

  useEffect(() => {
    if (!mdCopied && !mdCopyFailed) return;
    const timer = setTimeout(() => {
      setMdCopied(false);
      setMdCopyFailed(false);
    }, 2000);
    return () => clearTimeout(timer);
  }, [mdCopied, mdCopyFailed]);

  async function handleCopyMarkdown() {
    const ok = await copyText(formatSessionMarkdown({ question, answer, members }));
    setMdCopied(ok);
    setMdCopyFailed(!ok);
  }

  return (
    <section className="decision-card card-3d" aria-labelledby="decision-heading">
      <p className={`source-badge source-${source}`} data-testid="source-label">
        {SOURCE_LABEL[source]}
      </p>
      <h3 id="decision-heading">Final call</h3>
      <p className={`pill ${STANCE_CLASS[decision.verdict]}`}>
        <span className="sr-only">Verdict: </span>
        {decision.verdict}
      </p>
      <p className="tally" data-testid="tally">
        {counts.For} For, {counts.Against} Against, {counts.Neutral} Neutral
      </p>
      <dl className="decision-list">
        <div>
          <dt>Consensus</dt>
          <dd>{decision.consensus}</dd>
        </div>
        <div>
          <dt>Key dissent</dt>
          <dd>{decision.keyDissent}</dd>
        </div>
        <div>
          <dt>For you</dt>
          <dd>{decision.forYou}</dd>
        </div>
      </dl>
      <div className="card-actions">
        <button
          type="button"
          className="btn btn-quiet copy-answer-btn"
          onClick={() => void handleCopy()}
        >
          {copied ? "Copied" : "Copy answer"}
        </button>
        <button
          type="button"
          className="btn btn-quiet download-md-btn"
          onClick={() => downloadSessionMarkdown({ question, answer, members })}
        >
          Download .md
        </button>
        <button
          type="button"
          className="btn btn-quiet download-csv-btn"
          onClick={() => downloadSessionCsv({ answer, members })}
        >
          Download CSV
        </button>
        <button
          type="button"
          className="btn btn-quiet copy-session-md-btn"
          onClick={() => void handleCopyMarkdown()}
        >
          {mdCopied ? "Copied" : "Copy session as Markdown"}
        </button>
        <button
          type="button"
          className="btn btn-quiet print-decision-btn"
          onClick={() => window.print()}
        >
          Print
        </button>
        <span className="sr-only" role="status" aria-live="polite" data-testid="copy-status">
          {copied
            ? "Copied"
            : mdCopied
              ? "Session copied as Markdown"
              : mdCopyFailed
                ? "Could not copy the session. Use Download .md instead."
                : ""}
        </span>
      </div>
    </section>
  );
}
