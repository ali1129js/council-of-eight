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

## Live

**https://council-of-eight.vercel.app**

Answers on the live site come from the offline sample engine that runs in your browser. They are
sample answers, not real AI answers: similar questions get the same sample answer. The screen says
so above the question box.

![Empty state in Gloss dark at 1280 px](docs/01-live-empty-gloss-dark.png)
![Eight member cards and the decision card in Gloss dark at 1280 px](docs/02-live-answer-gloss-dark.png)

## Stack

- Vite, React 19 and strict TypeScript.
- Zod for the council data file and the answer schema.
- Vitest and Testing Library for tests, ESLint and Prettier for code quality.
- Hosting: Vercel, free Hobby plan. The project is connected to this GitHub repo, so every push to
  `main` deploys on its own. Build command `npm run build`, output folder `dist`. There is no
  serverless function and no environment variable yet.

## Status

Early scaffold. What exists today:

- Vite, React 19, strict TypeScript, Zod, Vitest, ESLint and Prettier.
- The eight council members in a versioned data file (`public/council.json`), validated with Zod.
- A prompt builder that turns that file into the system prompt, with tested guardrails (votes are
  interpretations, quotation marks only for source text, life years are shown, no buy or sell
  orders). An optional "Your context" box is sent only with that one request and is not stored.
- A deterministic offline mock engine and a Zod answer schema for the eight votes and the decision
  card.
- The card UI: a question box, eight member cards (initials, life years, vote, reason, question
  back), the decision card, and empty, loading and error states with a live region for screen
  readers.
- The shared universal themes: Clay, Nordic and Gloss, plus Neon as an optional fourth, each in
  light and dark. A theme picker sits next to the light/dark switch and the motion toggle.
  First-time visitors land in Gloss dark. A saved light/dark choice is kept. Motion is static by
  default, and `prefers-reduced-motion` always forces static. No high-contrast theme. See
  `LEARN.md` for how the tokens work.
- A leak guard (`scripts/leak-guard.mjs`) that fails on secrets, API-key shapes and private terms.
- GitHub Actions CI: guard, typecheck, lint, tests, build.
- A local browser check, `npm run e2e`: axe, horizontal overflow and keyboard checks in every theme,
  light and dark, at 1280 and 390 px. It uses the installed Chrome via `playwright-core` and is
  not part of CI.
- The disclaimer footer, always visible.
- A free Vercel Hobby deploy of the Vite build (CN-08).

Not built yet: the serverless function (answers come from the offline sample engine for now). That
is card CN-05 and needs a model key that only the repo owner creates.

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
