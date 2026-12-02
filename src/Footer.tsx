export const DISCLAIMER = "AI-generated education, not investment advice.";

/** Always rendered, on every screen and state. */
export function Footer() {
  return (
    <footer className="site-footer">
      <p>{DISCLAIMER}</p>
    </footer>
  );
}
