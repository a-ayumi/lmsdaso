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

## Pages added in v0.2

- `#/welcome` (first page): product and demo guide, characters, story timeline and managed entities
- `#/architecture`: AWS layers L01–L15, demo vs production, and data flow
- `#/cost`: build cost by phase (unit rate is a placeholder) and AWS monthly cost. Old v0.37 figures are shown for reference.
- `#/catalog`: all 96 features with their phase and an "Open demo" link
- Phase 2+ features run as mock screens: `src/pages/ext-learner.tsx` and `src/pages/ext-staff.tsx`. Their bilingual text sits next to the code via `tt(ja, en)`.
- Roles: learner, instructor, content developer, operations, system admin, sales/career, executive. Background and accent colours change per role (`data-role`).

## v0.3 changes

- Character names: both family and given names spell out the role (e.g. 睦月 学 = January cohort / learning, 師岡 教 = instructor).
- F1 expanded to 7 subjects and 13 learning items. The company curriculum (7 trainings) is listed under Courses.
- Navigation: the sidebar lists a few task-based sections per role; the pages of a section appear as tabs at the top of each page.
- The Courses page shows the full training › subject › material › chapter › item tree.

## v0.4 brush-up

- AI review is broken down into four criteria, each with evidence. The overall % is their average.
- Instructor review: oldest-first or lowest-grade-first sorting, waiting-day badges, comment templates, quote the AI note.
- Learning screen: chapter outline, video speed and clickable transcript, "up next" card after completing.
- Test: "review later" flags, pre-submit check, links from wrong answers to the chapter to revisit.
- Learner home: to-do list (overdue / returned / extra / due soon) and progress by subject.
- KPI: overdue rate by subject (heat table) and instructor review backlog.
- App-wide: toast confirmations after actions; Ctrl/Cmd+K palette to jump to screens, chapters (full-text) and feature demos.

## v0.5

- 各画面にあったデモ用の説明・操作（AI失敗の切替、時間を進める、架空値の注記、この画面で見られる機能 など）を、デモナビの「この画面の説明」に集約。閉じているときはボタンに件数を表示。
- ヘッダーに「製品案内 ⇄ デモを開く」の切替ボタン。デモに戻ると直前の画面を再開。
- 製品案内（製品案内・機能一覧・構成・費用）は黒基調にして、デモ画面と見分けやすく。
- 広い画面では、開いたデモナビが右側に固定され、本文に重ならない。
