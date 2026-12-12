# LMS Demo

A browser-only LMS demo for executive walkthroughs (about 7 minutes). Everything is fictional: people, scores, records and the AI.

- No server, no database: data is kept in the browser (`localStorage`), with a reset button.
- Roles: learner, instructor, content developer, operations, executive. Switch at the top right.
- Japanese / English. More languages: add a file in `src/locales/` and register it in `src/i18n.ts`.
- Works on phones and can be added to the home screen (PWA).
- The demo guide (bottom right) walks through 16 steps across roles.

## What it shows

1. Learner asks a question at video 03:25 (material, version and position are recorded).
2. Test: pause and resume without using an attempt; best score is adopted.
3. PDF report → demo AI grade (S ≥90%, A ≥80%, B ≥70%, C ≥60%, E below) → instructor returns / approves.
4. Content developer: AI revision proposal → human edit → publish v2. Old completions and question positions stay on v1.
5. Operations: delays by item (awaiting review is not counted as a delay) → bulk extra learning with preview → CSV.
6. Executive KPIs: v1 vs v2 at the same elapsed day, AI grade distribution.

## Develop

```sh
npm install
npm run dev      # http://localhost:5173/lmsdaso/
npm run build    # output in dist/
```

## Structure

| Path | Purpose |
|---|---|
| `src/seed.ts` | Fictional data: 100 learners (Jan/Feb cohorts), 10 instructors, materials, test |
| `src/store.tsx` | State, actions, persistence. Swap for API calls in the AWS phase |
| `src/logic.ts` | Business rules: delay buckets, access checks, best score, CSV |
| `src/mockAi.ts` | Demo AI (fixed answers). Single place to plug in a real model |
| `src/pages/` | Screens per role |
| `src/locales/` | UI text (ja / en) |
| `public/sw.js` | Offline support |

## Deploy

Pushing to `main` builds and publishes to GitHub Pages via `.github/workflows/deploy.yml`
(Settings → Pages → Source: GitHub Actions).
