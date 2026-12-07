import type { Vote } from "../lib/answer";
import { formatLifeYears, type Member } from "../lib/council";

const STANCE_CLASS = {
  For: "vote-for",
  Against: "vote-against",
  Neutral: "vote-neutral",
} as const;

interface Props {
  member: Member;
  vote: Vote;
}

/** One council member: initials (no photos), life years, the stance, the reason and a question back. */
export function MemberCard({ member, vote }: Props) {
  const headingId = `member-${member.id}`;
  return (
    <li className="member-card card-3d" aria-labelledby={headingId} data-testid="member-card">
      <div className="member-head">
        <span className="initials" aria-hidden="true">
          {member.initials}
        </span>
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
      <p className="question-back">
        <span className="label">Asks you:</span> {vote.questionBack}
      </p>
    </li>
  );
}
