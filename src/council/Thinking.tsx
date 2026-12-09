import type { CSSProperties } from "react";
import type { Member } from "../lib/council";
import { Avatar } from "./Avatar";

interface Props {
  /** The eight members, in table order. They take their places around the ring. */
  members: readonly Member[];
  /** The answer has arrived and the overlay is fading out (animated mode only). */
  leaving?: boolean;
}

export const THINKING_TEXT = "The council is thinking…";
/** How long the fade-out lasts when motion is on. Keep in sync with --thinking-out in index.css. */
export const THINKING_EXIT_MS = 320;

/**
 * Centred thinking state, shown while the council waits for the AI answer. Eight member
 * avatars sit on a ring around a calm core. With motion on, the ring turns slowly and the
 * members pulse one after another. Static (the default, and always with reduced motion)
 * keeps the same layout with nothing moving. The words are announced once by the live region
 * in Results, so this overlay is hidden from assistive technology.
 */
export function Thinking({ members, leaving = false }: Props) {
  return (
    <div
      className={leaving ? "thinking-overlay is-leaving" : "thinking-overlay"}
      aria-hidden="true"
      data-testid="thinking"
    >
      <div className="thinking-panel">
        <div className="thinking-stage">
          <div className="thinking-core" />
          <div className="thinking-ring">
            {members.map((member, i) => (
              <span
                key={member.id}
                className="thinking-seat"
                data-testid="thinking-seat"
                style={{ "--i": i } as CSSProperties}
              >
                <span className="thinking-seat-inner">
                  <Avatar member={member} />
                </span>
              </span>
            ))}
          </div>
        </div>
        <p className="thinking-text" data-testid="state-loading">
          {THINKING_TEXT}
        </p>
        <p className="thinking-sub">
          Eight members are weighing your question. This can take up to a minute.
        </p>
      </div>
    </div>
  );
}
