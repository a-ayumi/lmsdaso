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

## v0.11 — 数字から対象へ飛べる（ドリルダウン）／5つの決定を反映
- サマリの数字・グラフ・アラート件数を押すと、その数に含まれる人や項目に移動します。行き先では絞り込みが表示され、「絞り込みを解除」で元に戻せます。URL は `#/grades?f=alert:late&at=by-learner` の形です。
- 講師：ホームの数字とアラートの種類から成績・進捗の一覧へ、アラートの印から受講生詳細の該当項目へ。成績・進捗のヒストグラム、評価分布、遅れ・未完了の件数からも絞り込めます。進捗マトリクスと追加学習の件数も同様です。
- 開発者：滞留しているレビュアーを押すとそのカードを開きます。
- 受講生：予実グラフの計画・実績・差・着地、成績、科目別の棒、キャリア・スキルの数字から、それぞれの画面へ移動します。
- 部長：予実表の実績（修了・成績・視聴）から「改訂の効果」の対象受講生一覧へ。KPI の数字、到達状況の帯、遅れ率のセル、確認待ちの件数、AI 評価分布からも対象者が出ます。
- 営業：部署カードの遅れ・有望の件数、一覧の印から絞り込めます。
- 管理者：研修実施の「要対応」（講師の重複・未割当・満席）で絞り込めます。重複の印から相手の実施回を開けます。役割タグの人数からユーザー一覧へ移動します。
- 決定事項：
  - 読みは自動計算のみ
  - 配属単価は営業システムから週次で CSV 取込
  - テストのアラートは6割未満
  - 申込と実施回は連動させない
  - 公開の最終承認は開発責任者（作田）

  決定事項は「要件と設計」にも反映しました。データ形式を SCHEMA 9 に上げたため、保存データは初期化されます。

## v0.10 — 製品案内の見直し（要件と設計の対応・AWS 実現性・増減のしかた）

- 製品案内に「要件と設計」（`#/requirements`）を追加：役割別の要件 → 画面・機能ID → AWS での実現 → 状態（デモ済／要決定）、機能群ごとの AWS 実現性、機能・しきい値の増減のしかた、決めること一覧
- 構成：L16 動画配信・L17 設定と機能フラグ（AppConfig）・L18 外部データ取込を追加。設計の約束ごとに権限表と設定の扱いを追記
- 費用：構築範囲に v0.6〜v0.9 の画面を反映（P0 18・P1 16・P2 19 人月、仮置き）、MediaConvert・AppConfig を追加
- 製品案内トップ：登場人物の説明・入口、管理対象（キャリアパス〜科目・実施回・タグ・予算）、デモの見方を現状に合わせて修正。進め方の古い記述（担当外講師）を修正

## v0.9 — 研修実施の管理（管理者）

- 管理者の「研修実施・募集 › 研修実施」（`#/cohorts`）で、実施回を作成・編集・複製・中止できる（期間・募集期間・形式・会場・定員・対象・教材の版・状態・担当講師・メモ）
- 入力チェック（日付の前後・定員と申込数・募集/実施時の講師必須）、講師の日程重複の警告、変更項目つきの履歴、実施中・募集中の変更は講師に通知
- 研修（マスタ）タブで研修そのものを作成・編集（科目の追加・並べ替え・時間、休止）

## v0.8 — デモナビが画面に連動／ペルソナ切替でホームへ／タグ管理

- デモナビが「いま見ている画面」に連動：区画のタブ・画面内の切り替え・画面の中身（見出し）を自動で拾って表示。押すと切り替え・該当箇所へスクロール＆強調、スクロール位置も追従。ガイドの手順も開いている画面に合わせて進む
- 登場人物を選ぶと、その人のホームへ移動（PoC専用の動き）
- ユーザーのまとまりを階層からタグに変更（役割・所属・開講回・任意）。複数付与、AND 絞り込み、一括付け外し、任意タグの作成。権限を持つのは役割タグだけ

## v0.7 — キャリアパス → ラーニングパス → 研修 → 科目

- 4階層を画面とパンくずでつないだ：`#/path`（キャリアパス）→ `#/lpath/:lv`（ラーニングパス）→ `#/training/:id`（研修）→ `#/subject/:id/:no`（科目）
- 研修ページの科目一覧は「科目名・進捗・次にやること」だけに絞った
- 科目ページを新設（概要・ゴール・ヒント・教材と学習項目・質問メモ・前後の科目）
- ホームの道すじ帯から各階層へ移動できる
- v0.7.1：階層ごとに見せ方を変えた（キャリアパス＝年単位の役割とできること・進む条件／ラーニングパス＝月単位の研修の順番と期間／研修＝科目ごとの進捗と次／科目＝項目）。研修・科目名をすべてリンクにし、テスト・課題・追加学習・教材・成長ページからも上の階層へ戻れる

## v0.6 — 登場人物ごとの要件を反映

- 運用担当を廃止。遅れの把握・追加学習・アンケートは講師へ、募集・開講回・お知らせ・レポート・操作履歴は管理者へ移動。
- 受講生（最重点）：ホームを刷新（ラーニングパス上の現在地／今やること／次にやること／今週のスケジュール／進捗と成績の予実・着地予想／講師とのやりとり）。テスト・課題は「やること」の項目として表示。計画の基準は「研修」か「キャリアパス」を選択（/path）、予実の詳細は /growth。
- 講師：講師ホーム（承認待ち・声をかけたい受講生のアラート・受講生の声・教材レビュー依頼）、成績・進捗（担当の全体と個人、分布・項目別・受講生別）、受講生詳細（予実グラフ・項目別・テスト履歴・受講生とのコメント・講師間の共有メモ）、開発中教材への段落コメント。
- 教材開発：制作・レビュー進捗ボード（依頼→作成中→レビュー中→承認→LMSに公開）、止まっているレビューの表示、承認後そのまま LMS に公開。成績・進捗は匿名の集計で閲覧。
- 営業：担当の受講生一覧（部署別サマリ・「遅れ気味」「有望」の印・最大3名の比較）、提案資料（載せる項目の選択・AIの推薦文下書き・印刷/PDF）。
- 経営：お金と成果（2027年度・1月始まり）。費用・修了者数・成績・カリキュラム充足・視聴率・満足度・改善・修了者1人あたり費用を「計画・実績・達成率・着地予想・計画差・読み」で表示。年次/四半期/月次/週次、全体/部署別/研修別で切替。配属単価は参考として引き出して見るだけ。
