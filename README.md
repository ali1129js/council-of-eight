# Council of Eight

Ask a money or investing question, and eight famous investors take their seats at a round table
(Buffett, Lynch, Bogle, Graham, Munger, Marks, Housel, Kostolany). Each seat shows a black-and-white
portrait (or initials), a vote (For, Against or Neutral) and a short reason. The final call sits in
the centre of the table: the verdict, the tally, the consensus, the key dissent and what it means
for you.

**The votes are AI interpretations of each investor's published principles. They are not quotes and
not endorsements.** Answers never contain quotation marks or buy, sell or order wording; the answer
check rejects them. Some council members have died (life years are shown on each seat); the council
is built on principles, so all eight stay.

> AI-generated education, not investment advice.

## Live

**https://council-of-eight.vercel.app**

## What's new: the round table

- **Saved decisions.** Save up to 20 completed answers in this browser, reopen them without asking
  the council again, download them as Markdown, or delete them. Optional context is not saved
  separately. When the list is full, delete a saved decision to make room.

- **Examples and How it works.** Five beginner questions you can click (it fills the box and asks
  at once) and a three-step strip: ask, the council votes, the final call.
- **The question box gets out of the way.** After an answer it folds into an "Ask another question"
  bar under the table. The bar opens the full form again and moves focus into the question box.
- **Faces.** Freely licensed Wikimedia Commons portraits, round and in grayscale, credited once in the
  "Photo credits" list under the table and in [CREDITS.md](CREDITS.md). Peter Lynch and Morgan Housel have no free photo, so they
  get an initials monogram. No face is generated.
- **Round table.** On screens 900 px and wider the eight seats sit around an oval table, top first,
  then clockwise, with the final call in the centre. Below 900 px the seats stack in one column and
  the final call comes last.
- **Real AI answers (CN-05).** A Vercel function at `/api/council` asks a free-tier Gemini model and
  validates the reply with the Zod answer schema, with one repair retry. Answers are labelled
  **AI interpretation**. If the key is missing or the call fails, the app falls back to the offline
  sample engine and labels the answer **Sample answer**, with a short note why.
- **Guardrail check (CN-12).** Reasons and the final call are rejected if they contain quotation
  marks or buy, sell or order wording (also kaufen and verkaufen).
- **Advanced questions kept for later.** Each member's "question back" is still in the data and the
  engine output, but hidden behind `FEATURES.showAdvancedQuestions = false` (in
  `src/lib/features.ts`) for a future learned-investor mode.

![Empty state with examples, Gloss dark, 1280 px](docs/03-round-table-empty-gloss-dark-1280.png)
![Answered round table, Gloss dark, 1280 px](docs/04-round-table-answer-gloss-dark-1280.png)
![Answered round table, Nordic light, 1280 px](docs/05-round-table-answer-nordic-light-1280.png)
![Answered, stacked on a 390 px phone](docs/06-round-table-answer-gloss-dark-390.png)

## Turning on AI answers

The key lives only in Vercel, never in the repo or the browser.

1. Create a free Gemini API key in Google AI Studio.
2. In Vercel: project **council-of-eight** → **Settings** → **Environment Variables** → add
   `GEMINI_API_KEY` with the key as its value, for **Production** and **Preview**, and mark it
   **Sensitive**.
3. Redeploy: **Deployments** → latest deployment → **⋯** → **Redeploy** (environment variables only
   reach new builds).
4. Ask a question. The final call should say **AI interpretation**. If it says **Sample answer**,
   the note above the table says why.

Optional: `GEMINI_MODEL` goes first in the model list. The free-tier fallbacks are `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite` and `gemini-3.8-flash`. A failed call tries each model in turn, then waits with backoff and goes round again, within 75 s (the function limit is 90 s). Answers include `meta` with the model and the number of attempts.

## Stack

- Vite, React 19 and strict TypeScript.
- Zod for the council data file, the request body and the answer schema.
- Vitest and Testing Library for tests, ESLint and Prettier for code quality.
- Hosting: Vercel, free Hobby plan, connected to this repo: every push to `main` deploys, and every
  pull request gets a preview. `api/council.ts` is a Node serverless function; `vercel.json` bundles
  `public/council.json` with it.

## Develop

```bash
npm ci
npm run dev          # local dev server (no /api: answers fall back to sample answers)
npm run guard        # leak guard
npm run lint
npm run typecheck
npm test
npm run build
npm run ship:check   # every check above in order; stops at the first failure
npm run e2e          # local browser checks (axe, overflow, keyboard, round-table layout)
node scripts/shots.mjs   # README screenshots into docs/ (after a build)
```

`.env` files are ignored by git, and no key may ever be committed. `.env.example` lists the
variable name only.

## Rules for this repo

- Free tiers only. No personal data in the code, the prompts or the commit messages.
- The model key stays on the server and never reaches the browser. The question is never logged.
- Only freely licensed images, credited with author, licence and changes.
- Every change passes the leak guard, lint, typecheck, tests and build before it is pushed.
