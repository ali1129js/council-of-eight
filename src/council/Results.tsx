import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import type { DecisionContent } from "../lib/savedDecisions";
import { MEMBER_IDS } from "../lib/answer";
import { announce, type ResultState } from "./announce";
export type { ResultState } from "./announce";
import type { Council } from "../lib/council";
import { DecisionCard } from "./DecisionCard";
import { MemberCard } from "./MemberCard";
import { PhotoCredits } from "./PhotoCredits";
import { Thinking, THINKING_EXIT_MS } from "./Thinking";

interface Props {
  state: ResultState;
  council: Council;
  question?: string | undefined;
  onRetry: () => void;
  onCancel?: () => void;
  /** Set when a pending question was cancelled, to bring back the earlier question label. */
  restored?: { question: string };
  /** The heading gets focus after an answer arrives, so keyboard users land on the table. */
  headingRef?: Ref<HTMLHeadingElement>;
  renderSave?: (content: DecisionContent) => ReactNode;
}

/**
 * True while the thinking overlay is fading out after the answer arrived. Only happens with
 * motion on: static and reduced motion swap straight to the cards.
 */
function useThinkingExit(thinking: boolean): boolean {
  const [was, setWas] = useState(thinking);
  const [leaving, setLeaving] = useState(false);
  if (was !== thinking) {
    setWas(thinking);
    setLeaving(!thinking && document.documentElement.dataset.motion === "animated");
  }
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => setLeaving(false), THINKING_EXIT_MS);
    return () => clearTimeout(timer);
  }, [leaving]);
  return leaving;
}

export function Results({
  state,
  council,
  question,
  onRetry,
  headingRef,
  onCancel,
  restored,
  renderSave,
}: Props) {
  const byId = new Map(council.members.map((m) => [m.id, m]));
  const thinking = state.kind === "loading";
  const leaving = useThinkingExit(thinking);
  const ring = MEMBER_IDS.flatMap((id) => byId.get(id) ?? []);
  // CN-26: remember the question as it was when the council started answering, so editing the
  // ask box afterwards does not relabel the results on screen or in print.
  const current = question?.trim() ?? "";
  const [asked, setAsked] = useState(current);
  const [wasThinking, setWasThinking] = useState(thinking);
  if (wasThinking !== thinking) {
    setWasThinking(thinking);
    if (thinking && current) setAsked(current);
  }
  const [seenRestore, setSeenRestore] = useState(restored);
  if (restored !== seenRestore) {
    setSeenRestore(restored);
    if (restored) setAsked(restored.question);
  }
  const askedQuestion = asked || current;
  const cancelRef = useRef<HTMLButtonElement>(null);
  const canCancel = thinking && onCancel !== undefined;
  useEffect(() => {
    if (canCancel) cancelRef.current?.focus();
  }, [canCancel]);
  return (
    <section
      className="results"
      aria-labelledby="results-heading"
      aria-busy={state.kind === "loading"}
      data-testid="results"
    >
      <h2 id="results-heading" ref={headingRef} tabIndex={-1}>
        The council
      </h2>
      <p className="sr-only" role="status" aria-live="polite" data-testid="live-region">
        {restored ? "" : announce(state)}
      </p>

      {state.kind === "empty" ? (
        <p className="state-note" data-testid="state-empty">
          No question yet. Ask one above, and eight members take their seats around the table with
          the final call in the centre.
        </p>
      ) : null}

      {thinking || leaving ? <Thinking members={ring} leaving={leaving && !thinking} /> : null}
      {canCancel ? (
        <div className="thinking-cancel">
          <button ref={cancelRef} type="button" className="btn primary" onClick={onCancel}>
            Cancel
          </button>
        </div>
      ) : null}
      {thinking ? <div className="thinking-hold" aria-hidden="true" /> : null}

      {state.kind === "error" ? (
        <div className="state-note state-error" data-testid="state-error">
          <p>The council could not answer. {state.message}</p>
          <button type="button" className="btn" onClick={onRetry}>
            Try again
          </button>
        </div>
      ) : null}

      {state.kind === "done" && askedQuestion ? (
        <p className="asked-question" data-testid="asked-question">
          <span className="asked-question-label">Your question: </span>
          <q>{askedQuestion}</q>
        </p>
      ) : null}

      {state.kind === "done" ? (
        <>
          <p className="muted">
            Each vote is an AI interpretation of that investor&apos;s published principles. It is
            not a quote and not an endorsement.
          </p>
          {state.notice ? (
            <p className="fallback-note" data-testid="fallback-note">
              {state.notice}
            </p>
          ) : null}
          <div className="round-table" data-testid="round-table">
            <ol className="seats" aria-label="Council members, clockwise from the top of the table">
              {MEMBER_IDS.map((id, seat) => {
                const member = byId.get(id);
                const vote = state.answer.votes.find((v) => v.memberId === id);
                if (!member || !vote) return null;
                return <MemberCard key={id} member={member} vote={vote} seat={seat} />;
              })}
            </ol>
            <DecisionCard
              answer={state.answer}
              source={state.source}
              question={askedQuestion}
              members={council.members}
            />
          </div>
          {renderSave && askedQuestion
            ? renderSave({ question: askedQuestion, answer: state.answer, source: state.source })
            : null}
          <PhotoCredits />
        </>
      ) : null}
    </section>
  );
}
