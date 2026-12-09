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
"Vote:" prefix so it is not just a colour, portraits are decorative (`alt=""`, the name is the
heading), and a visually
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

## 8. Going live on Vercel's free plan (CN-08)

A Vite app builds to plain files in `dist/`, so a static host can serve it. Vercel detects Vite,
runs `npm run build` and publishes `dist/`. I connected the GitHub repo to a Vercel project on the
free Hobby plan, so every push to `main` builds and deploys by itself. No card was entered and no
paid plan was picked. Check that the live site matches what you tested: load the URL, ask a
question, and confirm the footer and the "sample engine" note are there.

## 9. The round table: why a grid and not trigonometry

There are two classic ways to put eight cards in a circle with CSS.

1. **Trig or rotate.** Position every seat absolutely from the centre: either
   `left: calc(50% + sin(var(--angle)) * var(--r))` and `top: calc(50% - cos(var(--angle)) * var(--r))`
   (CSS has `sin()` and `cos()` now), or the older trick
   `transform: rotate(var(--angle)) translateY(calc(-1 * var(--r))) rotate(calc(-1 * var(--angle)))`.
   It gives a perfect circle, but absolute positioning takes the cards out of the flow. The radius
   is fixed, so a long reason or a long final call simply overlaps its neighbours.
2. **A grid shaped like a circle.** This app uses a 3 x 5 grid. Seat 0 sits top centre, seats 1 to
   3 down the right side, seat 4 bottom centre, seats 5 to 7 up the left side. The final call spans
   the three middle rows of the centre column. Side seats in the middle row are pushed outwards
   (`justify-self: end` on the right) and corner seats tucked in, which bends the columns into a
   curve. An oval `::before` element behind everything is the table top.

The grid wins here because the text comes from an AI and its length is unknown. Grid rows grow
with their content, so nothing overlaps, whatever Gemini writes. The seats live in an `<ol>` that
uses `grid-template-rows: subgrid`, so they can share the outer grid with the final call while
staying one list for screen readers.

**DOM order is the reading order.** Placing seats with `grid-row` and `grid-column` moves them
visually but not in the DOM. The `<ol>` lists them top first, then clockwise, which is the order
Tab follows (each seat has `tabindex="0"` so it lifts on focus) and the order a screen reader
reads them. The final call comes after the list, so it is read last, and on phones (below 900 px)
it is shown last too, so sight and sound agree.

**Motion.** Seats fade in one after another (`animation-delay: calc(var(--seat) * 70ms)`), but only
under `[data-motion="animated"]`. The animation uses the `scale` property, not `transform`, so it
does not fight the card lift. Reduced motion turns it off.

## 10. Image licensing

A photo found on the web is not free to use. Wikimedia Commons lists the licence for each file:

- **Public domain** (for example US government works, or old US photos whose copyright was not
  renewed): free to use; a credit is still good practice.
- **CC BY**: free to use and change, but you must credit the author, link the licence and say what
  you changed.
- **CC BY-SA**: like CC BY, and your changed version must carry the same licence.

So each portrait has author, licence, link and "converted to grayscale, cropped" in
`src/lib/portraits.ts`, a short credit under the seat, a full list with links under the table and
in `CREDITS.md`. A test checks every file exists and is credited. If no free photo exists (Lynch,
Housel), the seat shows initials. Faces are never generated: a made-up face of a real person
would be fake.

The leak guard bans image files in general. It now allows exactly one extra pattern, lowercase
`.webp` files directly in `public/portraits/`, with tests that a nested file or a `.jpg` there
still fails.

## 11. Feature flags with types

`src/lib/features.ts` holds `FEATURES: Features` with `showAdvancedQuestions: false`. The interface
documents every flag in one place, and TypeScript catches a typo in a flag name. `MemberCard` reads
the flag as the default of a `showQuestionBack` prop, so tests can render both modes without
changing the global value. The data is not deleted: `questionBack` stays in the schema, the prompt
and the engine output, so turning the flag on later needs no data migration.

## 12. Keys stay on the server (CN-05)

Anything in the browser bundle is public, so a model key can never go there. The browser posts
the question to `/api/council`. The Vercel function (`api/council.ts`) reads
`process.env.GEMINI_API_KEY`, calls Gemini with the key in an `x-goog-api-key` header (not in the
URL, so it never appears in access logs) and returns only the validated answer. The key never gets
a `VITE_` prefix, because Vite copies those into the bundle. A test checks that no client file
mentions the key or imports the server code.

The function itself is thin. All logic sits in `src/server/councilHandler.ts`, which takes the key,
the council and a `callModel` function as arguments. Tests pass a fake model, so they cover the
repair retry, the failures and the logging rule without a network or a key.

Rules it follows:

- Input is limited: the body to 4000 characters, the question to 500, the context to 1000, and
  unknown fields are rejected (`.strict()`).
- The question and the context are never logged. The only log lines are failure kinds such as
  `model call failed (ModelHttpError)`; a test checks the log never contains them.
- The reply is parsed as JSON and checked with the same Zod schema as the sample engine. If it
  fails, the problems are sent back once ("repair retry"). A second failure returns 502.
- Imports in the server path end in `.js` (`../lib/answer.js`), because Vercel runs the function as
  Node ES modules, and Node needs the file extension. TypeScript maps `.js` to the `.ts` file.

The browser side (`createCouncilEngine` in `src/lib/engine.ts`) falls back to the offline sample
engine on any problem: no key (503), a model failure (502), a network error or an invalid answer.
The final call then says **Sample answer**, and a note explains why. Real answers say **AI
interpretation**. A note under the question label tells visitors not to type personal details,
because questions are sent to Google's Gemini.

## 13. Guardrails in the schema (CN-12)

The prompt asks for no quotes and no orders, but a model can still write them, so the schema checks
too. `guardrailIssue()` rejects double quotation marks (straight, curly, German low quotes and
guillemets) and words like buy, sell, order, kaufen and verkaufen as whole words (so "border" is
fine). It runs on every reason and on the final call. Apostrophes stay allowed, so "don't" works.
All offline fixtures pass the same check.

## 14. Making the AI call reliable: retries, backoff and a time budget

Before this change, 8 of 10 live calls fell back to sample answers. The logs showed two causes:
Gemini answered **HTTP 503** (overloaded) in about three calls out of eight, and when the model
did answer, its reply often used the word "order" or "buy" and the CN-12 guardrail rejected it.
The one repair request that followed then hit another 503. One try on one model was too fragile.

What a reliable call needs, in `src/server/reliability.ts`:

- **Know which failures are worth retrying.** 429 (rate limit), 5xx, timeouts and network errors
  are transient: try again. 400 and 404 mean this model cannot take this request: go to the next
  model. 401 and 403 mean the key is wrong: stop at once, because retrying only wastes the budget.
- **Back off, with jitter.** Waiting 0.5 s, then 1 s, then 2 s (capped) gives an overloaded service
  room to recover. Jitter (half fixed, half random) stops many clients from retrying in step.
  A `Retry-After` header is honoured up to the cap.
- **Fall back to another model, then go round again.** Each round tries every usable model once
  with no wait between them, then backs off and starts the next round. In the first measured run the
  fallback list contained a retired model (404) and all models returned 503 in the same ten
  seconds, so three calls still failed after only 13 s of a 48 s budget. Spending the whole budget
  on spaced-out rounds, and dropping a model that answers 404, fixes both.
- **Keep a time budget.** The function may run 90 s (`vercel.json`). The code works for at most
  75 s in total, every call's timeout is cut to the time left, and no call starts with less than
  4 s left. Retries are only safe if the sum of all of them stays under the limit.
- **Repair what the guardrail rejects.** A reply that fails Zod or the guardrail is sent back with
  the problems, up to twice, to the same model. The prompt also tells the model that "in order to"
  trips the checker. Structured output (`responseSchema`) keeps the JSON shape right; it cannot
  express the wording rules, so Zod still checks them.
- **Report what happened.** The response has `meta: { model, attempts, repaired, elapsedMs }`, and
  the logs name the HTTP status and the model for each failed try, never the question or the key.
- **Keep the honest last resort.** If everything fails, the server answers 502 and the browser shows
  the labelled sample answer.

The clock, the sleep and the random source are passed in, so the tests run backoff and budget
cases instantly with a fake clock instead of waiting.

## A thinking state that respects motion

The wait for the AI can take a minute, so the "thinking" view is a fixed, centred panel with the
eight members on a ring. Three habits keep it safe:

- **Static is the base, motion is the add-on.** The layout and every colour are in the plain rules.
  Only `[data-motion="animated"]` rules add the slow orbit and the pulses, and a reduced-motion
  block cancels them again. A test reads the CSS and fails if an animation escapes that scope.
- **Say it once.** The overlay is `aria-hidden`; the one polite live region in `Results` announces
  "The council is thinking." So screen readers do not hear it twice.
- **Reserve the space.** The overlay is `position: fixed`, and a placeholder keeps the page height
  while it shows, so the cards do not make the page jump when they arrive. Focus then moves to the
  results heading.

Credits follow the same rule of one place: the "Photo credits" list under the table is the only
credit, so the cards stay clean.
