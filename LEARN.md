# LEARN: Council of Eight — theme tokens

How the look of the app is wired, and why the files are split this way.

## 1. One shared token file, one thin app layer

The colours, fonts and the 3D card effect come from the shared universal set (Clay, Nordic,
Gloss, and Neon labelled optional). `src/theme/universal.css` is a copy of that file. Do not edit
colours in it by hand: change them in the showcase (`/workspace/showcase/universal-themes`) and
re-copy. `src/theme/tokens.css` only adds things this app needs: spacing, aliases for older token
names (`--text-muted` → `--muted`, `--on-accent` → `--primary-fg`, `--danger` →
`--vote-against-fg`, `--font-body` → `--font-sans`, `--radius-pill` → `--pill-radius`), and the
`--motion-duration` used by short UI transitions.

Components must read `var(--token)` and never hard-code a colour. Swapping a theme is then a
token change, not a rewrite of the cards.

## 2. Three attributes on `:root`

The look is chosen with three data attributes, set on the document element:

- `data-theme`: `clay`, `nordic`, `gloss` or `neon`
- `data-scheme`: `light` or `dark` only (there is no high-contrast scheme)
- `data-motion`: `static` by default. `animated` is opt-in. `prefers-reduced-motion: reduce`
  always forces the static state, including the card lift.

A blocking script in `index.html` (`THEME_BOOTSTRAP` in `src/theme/apply.ts`) runs before paint,
so the first frame is already the right theme. First-time visitors get Gloss + dark. The
operating system light/dark setting is not followed. A previously saved `council.scheme` value
is read as it is and never wiped; the theme key (`council.theme`) is only written when the
visitor picks one.

## 3. The 3D card effect

`.card-3d` is defined in the shared file. At rest the shadow is `5px 5px 5px 5px #000`. Hover or
focus adds a 15 px lift (only when motion is animated), a `#375A7F` border and glow in light, or
`#6B85A0` (the same blue, lightened so it meets 3:1) in dark, with a 1 s transition. A 2 px
transparent border is reserved so hover does not shift the layout.

Neon is the exception: its shared `--card-bg` is a KPI gradient that does not keep long text
readable, so this app (like the portfolio) paints Neon cards with the plain `--surface`.

## 4. Fonts

Clay uses Nunito and Nordic uses Figtree. Both are SIL Open Font License fonts, self-hosted in
`public/fonts/` (see `public/fonts/LICENSES.md`). Gloss and Neon use the system stack, so those
files are only downloaded when the active theme names them.

## 5. Prompt rules, kept in code and in tests

The system prompt is built from `public/council.json`, not typed out in the UI. Each member block
carries the name, life years, core rules, typical question, blind spots and source ids. A fixed
list of guardrail lines is always included: votes are interpretations, quotation marks only for
text found in the sources, life years are shown, and the model must not give buy or sell orders.

The optional "Your context" box is a separate user-prompt section. If the box is empty, that
section is omitted. Context is held in memory for that request only: it is not written to
`localStorage` and it does not go into the system prompt. Tests check the guardrail lines, the
context rule, and that the built prompt does not contain personal-data markers.

## 6. The card UI as a small state machine (CN-04)

The results area is one of four states, written as a discriminated union in
`src/council/announce.ts`:

- `empty`: no question yet, a short hint is shown.
- `loading`: the engine is working. The results section has `aria-busy="true"` and the button
  is disabled so a second click cannot start a second request.
- `error`: the engine threw. The message is shown with a "Try again" button that re-sends the
  last request.
- `done`: eight member cards in council order, then the decision card.

Because TypeScript knows which fields exist in each state, `state.answer` can only be read when
`state.kind === "done"`. No `answer?.votes?.` chains are needed.

The council data has its own three states (loading, error with "Reload the council", ready), so
a broken `council.json` never looks like a broken answer.

Two habits worth copying:

- **Inject the slow parts.** `App` takes `loadMembers` and `engine` as props with real defaults.
  Tests pass a promise they control, so the loading state can be checked before it resolves,
  and the error state without a real network failure.
- **Ignore stale answers.** Each request gets an id. When it resolves, it only updates the screen
  if it is still the newest request.

Accessibility: each card is a list item labelled by the member's name, the stance has a hidden
"Vote:" prefix so it is not just a colour, members show initials (no photos), and a visually
hidden `role="status"` live region reads one sentence with the verdict and the tally. The
disclaimer footer is sticky, so it stays on screen in every state. Cards use `.card-3d` and only
token colours.

## 7. Browser checks that CI does not need (CN-07)

jsdom is good for logic, but it has no layout and no real colours, so it cannot tell you about
contrast or horizontal overflow. `npm run e2e` (in `scripts/e2e.mjs`) builds the app, serves
`dist/` with `vite preview`, and drives the Chrome already installed on the machine through
`playwright-core`. That package ships no browser, so the install stays small and free.

For every theme (Gloss, Clay, Nordic, Neon) in light and dark, at 1280 px and 390 px, it:

1. checks the saved theme and scheme were applied and that motion starts static;
2. presses Tab from the top until the motion toggle has focus, presses Enter, and checks that
   `data-motion` became `animated` (then switches it back);
3. runs axe (`wcag2a`, `wcag2aa`, `wcag21aa`, `best-practice`) on the empty screen and on the
   answer screen, and fails on any serious or critical finding;
4. fails if `scrollWidth` is wider than the viewport (horizontal overflow);
5. checks the eight member cards and the decision card appear, and the sticky disclaimer footer
   is inside the viewport;
6. fails on any console error or page error.

The first run found one thing: the browser asks for `/favicon.ico` on its own, and the 404 showed
up as a console error. A small SVG favicon fixed it. Use `THEMES=gloss npm run e2e` for a quicker
pass. Screenshots go to `../council-shots` so they never land in the repo.

CI keeps running `guard`, `typecheck`, `lint`, `test` and `build` only. GitHub's runners could
install a browser, but keeping CI browser-free keeps it fast and avoids a moving dependency; the
e2e check is run by hand before a release.
