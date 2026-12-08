import { MEMBER_IDS } from "../lib/answer";
import { PORTRAITS } from "../lib/portraits";

/** Full photo credits with links, as the CC BY and CC BY-SA licences ask. */
export function PhotoCredits() {
  return (
    <details className="photo-credits" data-testid="photo-credits">
      <summary>Photo credits</summary>
      <ul>
        {MEMBER_IDS.map((id) => {
          const p = PORTRAITS[id];
          if (!p) return null;
          return (
            <li key={id}>
              <a href={p.commonsUrl}>{p.commonsTitle}</a> by {p.author},{" "}
              {p.licenceUrl ? <a href={p.licenceUrl}>{p.licence}</a> : p.licence}, {p.changes}.
            </li>
          );
        })}
      </ul>
      <p className="muted">
        Peter Lynch and Morgan Housel have no freely licensed photo on Wikimedia Commons, so their
        seats show initials.
      </p>
    </details>
  );
}
