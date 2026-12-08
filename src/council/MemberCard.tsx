import type { CSSProperties } from "react";
import type { Vote } from "../lib/answer";
import { formatLifeYears, type Member } from "../lib/council";
import { FEATURES } from "../lib/features";
import { portraitFor, shortCredit } from "../lib/portraits";
import { Avatar } from "./Avatar";

const STANCE_CLASS = {
  For: "vote-for",
  Against: "vote-against",
  Neutral: "vote-neutral",
} as const;

interface Props {
  member: Member;
  vote: Vote;
  /** Seat number around the table, 0 = top, then clockwise. */
  seat?: number;
  /** Learned-investor mode. Defaults to the feature flag, which is off. */
  showQuestionBack?: boolean;
}

/** One seat at the table: portrait, name, life years, the vote and the reason. */
export function MemberCard({
  member,
  vote,
  seat = 0,
  showQuestionBack = FEATURES.showAdvancedQuestions,
}: Props) {
  const headingId = `member-${member.id}`;
  const portrait = portraitFor(member.id);
  const style = { "--seat": seat } as CSSProperties;
  return (
    <li
      className={`member-card seat seat-${seat} card-3d`}
      aria-labelledby={headingId}
      data-testid="member-card"
      tabIndex={0}
      style={style}
    >
      <div className="member-head">
        <Avatar member={member} />
        <div className="member-meta">
          <h3 id={headingId}>{member.name}</h3>
          <p className="life-years">{formatLifeYears(member.lifeYears)}</p>
        </div>
      </div>
      <p className={`pill ${STANCE_CLASS[vote.stance]}`}>
        <span className="sr-only">Vote: </span>
        {vote.stance}
      </p>
      <p className="reason">{vote.reason}</p>
      {showQuestionBack ? (
        <p className="question-back" data-testid="question-back">
          <span className="label">Asks you:</span> {vote.questionBack}
        </p>
      ) : null}
      {portrait ? <p className="photo-credit">{shortCredit(portrait)}</p> : null}
    </li>
  );
}
