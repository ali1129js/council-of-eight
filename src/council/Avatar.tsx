import type { Member } from "../lib/council";
import { portraitFor } from "../lib/portraits";

/**
 * Round black-and-white portrait, or an initials monogram when no freely licensed photo
 * exists. The image is decorative (alt=""), because the member's name is the card heading.
 */
export function Avatar({ member }: { member: Member }) {
  const portrait = portraitFor(member.id);
  if (!portrait) {
    return (
      <span className="avatar avatar-initials" aria-hidden="true" data-testid="avatar-initials">
        {member.initials}
      </span>
    );
  }
  return (
    <img
      className="avatar avatar-photo"
      src={`${import.meta.env.BASE_URL}portraits/${portrait.file}`}
      alt=""
      width={72}
      height={72}
      decoding="async"
      data-testid="avatar-photo"
    />
  );
}
