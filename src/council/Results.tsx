import { MEMBER_IDS } from "../lib/answer";
import { announce, type ResultState } from "./announce";
export type { ResultState } from "./announce";
import type { Council } from "../lib/council";
import { DecisionCard } from "./DecisionCard";
import { MemberCard } from "./MemberCard";

interface Props {
  state: ResultState;
  council: Council;
  onRetry: () => void;
}

export function Results({ state, council, onRetry }: Props) {
  const byId = new Map(council.members.map((m) => [m.id, m]));
  return (
    <section
      className="results"
      aria-labelledby="results-heading"
      aria-busy={state.kind === "loading"}
      data-testid="results"
    >
      <h2 id="results-heading">The council</h2>
      <p className="sr-only" role="status" aria-live="polite" data-testid="live-region">
        {announce(state)}
      </p>

      {state.kind === "empty" ? (
        <p className="state-note" data-testid="state-empty">
          No question yet. Ask one above and eight cards appear here, one per member, plus a
          decision card.
        </p>
      ) : null}

      {state.kind === "loading" ? (
        <p className="state-note" data-testid="state-loading">
          The council is thinking…
        </p>
      ) : null}

      {state.kind === "error" ? (
        <div className="state-note state-error" data-testid="state-error">
          <p>The council could not answer. {state.message}</p>
          <button type="button" className="btn" onClick={onRetry}>
            Try again
          </button>
        </div>
      ) : null}

      {state.kind === "done" ? (
        <>
          <p className="muted">
            Each vote is an AI interpretation of that investor&apos;s published principles. It is
            not a quote and not an endorsement.
          </p>
          <ol className="member-grid">
            {MEMBER_IDS.map((id) => {
              const member = byId.get(id);
              const vote = state.answer.votes.find((v) => v.memberId === id);
              if (!member || !vote) return null;
              return <MemberCard key={id} member={member} vote={vote} />;
            })}
          </ol>
          <DecisionCard answer={state.answer} />
        </>
      ) : null}
    </section>
  );
}
