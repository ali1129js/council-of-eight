import { tally, type Answer } from "../lib/answer";

const STANCE_CLASS = {
  For: "vote-for",
  Against: "vote-against",
  Neutral: "vote-neutral",
} as const;

interface Props {
  answer: Answer;
}

export function DecisionCard({ answer }: Props) {
  const { decision } = answer;
  const counts = tally(answer.votes);
  return (
    <section className="decision-card card-3d" aria-labelledby="decision-heading">
      <h3 id="decision-heading">Decision</h3>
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
    </section>
  );
}
