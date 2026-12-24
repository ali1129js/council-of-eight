import { useEffect, useState, type CSSProperties } from "react";
import { copyText, formatMemberVote } from "../lib/copyText";
import type { Vote } from "../lib/answer";
import { formatLifeYears, type Member } from "../lib/council";
import { FEATURES } from "../lib/features";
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
  const style = { "--seat": seat } as CSSProperties;
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">("idle");

  useEffect(() => {
    if (copyState === "idle") return;
    const timer = setTimeout(() => setCopyState("idle"), 2000);
    return () => clearTimeout(timer);
  }, [copyState]);

  async function handleCopyVote() {
    const ok = await copyText(formatMemberVote(member, vote));
    setCopyState(ok ? "copied" : "failed");
  }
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
      <div className="member-actions no-print">
        <button
          type="button"
          className="btn btn-quiet copy-vote-btn"
          aria-label={`Copy ${member.name}'s vote`}
          onClick={() => void handleCopyVote()}
        >
          {copyState === "copied" ? "Copied" : "Copy vote"}
        </button>
        <span className="sr-only" role="status" aria-live="polite" data-testid="copy-vote-status">
          {copyState === "copied"
            ? `Copied ${member.name}'s vote`
            : copyState === "failed"
              ? `Could not copy ${member.name}'s vote. Please copy the text by hand.`
              : ""}
        </span>
      </div>
      {showQuestionBack ? (
        <p className="question-back" data-testid="question-back">
          <span className="label">Asks you:</span> {vote.questionBack}
        </p>
      ) : null}
    </li>
  );
}
