import { tally, type Answer } from "../lib/answer";
import { SOURCE_LABEL, type AnswerSource } from "../lib/engine";

const STANCE_CLASS = {
  For: "vote-for",
  Against: "vote-against",
  Neutral: "vote-neutral",
} as const;

interface Props {
  answer: Answer;
  source?: AnswerSource;
}

/** The final call, shown in the centre of the table. */
export function DecisionCard({ answer, source = "sample" }: Props) {
  const { decision } = answer;
  const counts = tally(answer.votes);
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
    </section>
  );
}
