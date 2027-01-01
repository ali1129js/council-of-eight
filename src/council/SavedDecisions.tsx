import { useEffect, useRef, useState } from "react";
import { MEMBER_IDS, parseAnswer, tally } from "../lib/answer";
import type { Council } from "../lib/council";
import { SOURCE_LABEL } from "../lib/engine";
import {
  deleteSavedDecision,
  loadSavedDecisions,
  MAX_SAVED_DECISIONS,
  SAVED_DECISIONS_KEY,
  saveDecision,
  sameDecision,
  type DecisionContent,
} from "../lib/savedDecisions";

import { downloadSessionMarkdown } from "../lib/sessionMarkdown";
import { DISCLAIMER } from "../Footer";

export function useSavedDecisions() {
  const [saved, setSaved] = useState(() => loadSavedDecisions());
  const [message, setMessage] = useState<{ text: string; error: boolean } | null>(null);
  const [openedId, setOpenedId] = useState<string | null>(null);

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === null || event.key === SAVED_DECISIONS_KEY) setSaved(loadSavedDecisions());
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  const save = (content: DecisionContent) => {
    const next = saveDecision(content);
    setSaved(loadSavedDecisions());
    setMessage({ text: next.message, error: !next.ok });
  };

  const remove = (id: string) => {
    if (!window.confirm("Delete this saved decision? This cannot be undone.")) return;
    const next = deleteSavedDecision(id);
    setSaved(loadSavedDecisions());
    setMessage({ text: next.message, error: !next.ok });
    if (next.ok && openedId === id) setOpenedId(null);
  };

  return { saved, message, openedId, setOpenedId, save, remove };
}

export type SavedDecisionsState = ReturnType<typeof useSavedDecisions>;

export function SaveDecisionButton({
  content,
  state,
}: {
  content: DecisionContent;
  state: SavedDecisionsState;
}) {
  let normalized = content;
  try {
    normalized = { ...content, answer: parseAnswer(content.answer) };
  } catch {
    // Saving will report the invalid answer.
  }
  const already = state.saved.decisions.some((d) => sameDecision(d, normalized));
  return (
    <div className="save-decision no-print">
      <button type="button" className="btn primary" onClick={() => state.save(content)}>
        Save decision
      </button>
      {already ? <span className="muted">Saved in this browser</span> : null}
    </div>
  );
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(value),
  );
}

export function SavedDecisions({
  state,
  council,
}: {
  state: SavedDecisionsState;
  council: Council | undefined;
}) {
  const { saved, message, openedId, setOpenedId } = state;
  const opened = saved.decisions.find((d) => d.id === openedId);
  const heading = useRef<HTMLHeadingElement>(null);
  const detail = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (openedId) detail.current?.focus();
  }, [openedId]);

  const byId = new Map((council?.members ?? []).map((m) => [m.id, m.name]));
  const counts = opened ? tally(opened.answer.votes) : null;

  return (
    <section className="saved-decisions" aria-labelledby="saved-decisions-heading">
      <h2 id="saved-decisions-heading" ref={heading} tabIndex={-1}>
        Saved decisions
      </h2>
      {!saved.ok ? (
        <p className="state-note state-error" role="alert">
          {saved.message}
        </p>
      ) : null}
      <div aria-live="polite">
        {message && (saved.ok || message.text !== saved.message) ? (
          <p role={message.error ? "alert" : "status"} className="state-note">
            {message.text}
          </p>
        ) : null}
      </div>
      {saved.ok && saved.decisions.length === 0 ? (
        <p className="muted">No saved decisions yet. You can save up to {MAX_SAVED_DECISIONS}.</p>
      ) : null}
      {saved.ok && saved.decisions.length > 0 ? (
        <>
          <p className="muted">
            {saved.decisions.length} of {MAX_SAVED_DECISIONS} saved in this browser.
          </p>
          <ol className="saved-decisions-list">
            {saved.decisions.map((d) => (
              <li key={d.id}>
                <div className="saved-decision-info">
                  <button
                    type="button"
                    className="btn btn-quiet saved-decision-open"
                    aria-expanded={openedId === d.id}
                    aria-label={"Open saved decision: " + d.question}
                    onClick={() => setOpenedId(openedId === d.id ? null : d.id)}
                  >
                    {d.question}
                  </button>
                  <p className="muted">
                    <time dateTime={d.savedAt}>{formatDate(d.savedAt)}</time>
                    {" · "}
                    {d.answer.decision.verdict}
                    {" · "}
                    <span className={"source-badge source-" + d.source}>
                      {SOURCE_LABEL[d.source]}
                    </span>
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-quiet no-print"
                  aria-label={"Delete saved decision: " + d.question}
                  onClick={() => {
                    const existed = saved.decisions.some((x) => x.id === d.id);
                    state.remove(d.id);
                    if (existed) {
                      // Focus is moved only after a successful deletion.
                      const current = loadSavedDecisions();
                      if (!current.decisions.some((x) => x.id === d.id)) heading.current?.focus();
                    }
                  }}
                >
                  Delete
                </button>
              </li>
            ))}
          </ol>
        </>
      ) : null}

      {opened && counts ? (
        <article className="saved-decision-detail" aria-labelledby="saved-decision-detail-heading">
          <div className="saved-detail-header">
            <h3 id="saved-decision-detail-heading" ref={detail} tabIndex={-1}>
              {opened.question}
            </h3>
            <button
              type="button"
              className="btn btn-quiet no-print"
              onClick={() => {
                setOpenedId(null);
                heading.current?.focus();
              }}
            >
              Close saved decision
            </button>
          </div>
          <p>
            <time dateTime={opened.savedAt}>{formatDate(opened.savedAt)}</time>
          </p>
          <p className={"source-badge source-" + opened.source}>{SOURCE_LABEL[opened.source]}</p>
          <p className="muted">{DISCLAIMER}</p>
          <p className="muted">
            Each vote is an AI interpretation of that investor&apos;s published principles. It is
            not a quote and not an endorsement.
          </p>
          <h4>Final call</h4>
          <p>
            <span className="sr-only">Verdict: </span>
            <strong>{opened.answer.decision.verdict}</strong>
            {" · "}
            {counts.For} For, {counts.Against} Against, {counts.Neutral} Neutral
          </p>
          <dl className="decision-list">
            <div>
              <dt>Consensus</dt>
              <dd>{opened.answer.decision.consensus}</dd>
            </div>
            <div>
              <dt>Key dissent</dt>
              <dd>{opened.answer.decision.keyDissent}</dd>
            </div>
            <div>
              <dt>For you</dt>
              <dd>{opened.answer.decision.forYou}</dd>
            </div>
          </dl>
          <h4>Council votes</h4>
          <ol className="saved-votes">
            {MEMBER_IDS.map((id) => {
              const vote = opened.answer.votes.find((v) => v.memberId === id);
              if (!vote) return null;
              return (
                <li key={id}>
                  <strong>{byId.get(id) ?? id}</strong>
                  {": "}
                  {vote.stance}
                  <p>{vote.reason}</p>
                </li>
              );
            })}
          </ol>
          <button
            type="button"
            className="btn no-print"
            onClick={() =>
              downloadSessionMarkdown(
                {
                  question: opened.question,
                  answer: opened.answer,
                  members: council?.members,
                  source: opened.source,
                  savedAt: opened.savedAt,
                },
                "council-saved-decision.md",
              )
            }
          >
            Download saved decision as Markdown
          </button>
        </article>
      ) : null}
    </section>
  );
}
