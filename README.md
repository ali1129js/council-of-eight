# Council of Eight

Type a money or investing question and get eight cards, one per member of a fictional council
(Buffett, Lynch, Bogle, Graham, Munger, Marks, Housel, Kostolany). Each card shows a vote (For,
Against or Neutral), a short reason and a question the investor would ask back. A final decision
card sums up the verdict, the consensus, the key dissent and what it means for you.

**The votes are AI interpretations of each investor's published principles. They are not quotes and
not endorsements.** Quotation marks are only used for text that appears in the source material.
Some council members have died (life years are shown on the cards); the council is built on
principles, so all eight stay.

> AI-generated education, not investment advice.

## Status

Early scaffold (card CN-01). What exists today:

- Vite, React 19, strict TypeScript, Zod, Vitest, ESLint and Prettier.
- A CSS custom-property token layer with a **neutral placeholder** light and dark theme. The final
  look is not chosen yet; it will be applied through the same tokens later.
- A scheme switch (light or dark, following the system on the first visit) and a motion toggle
  (static by default; `prefers-reduced-motion` always forces static). No high-contrast theme.
- A leak guard (`scripts/leak-guard.mjs`) that fails on secrets, API-key shapes and private terms.
- GitHub Actions CI: guard, typecheck, lint, tests, build.
- The disclaimer footer, always visible.

Not built yet: the council data, the answer engine, the card UI and the serverless function.

## Develop

```bash
npm ci
npm run dev          # local dev server
npm run guard        # leak guard
npm run lint
npm run typecheck
npm test
npm run build
npm run ship:check   # every check above in order; stops at the first failure
```

Copy `.env.example` to `.env` only when the serverless function exists, and fill in your own key
there. `.env` files are ignored by git, and no key may ever be committed.

## Rules for this repo

- Free tiers only. No personal data in the code, the prompts or the commit messages.
- The model key stays on the server and never reaches the browser.
- Every change passes the leak guard, lint, typecheck, tests and build before it is pushed.
