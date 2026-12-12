import type { L } from '../types';

const x = (ja: string, en: string): L => ({ ja, en });

/** One or two lines per screen, shown in the demo navigator for whatever screen is open. */
export const SCREENS: [RegExp, L][] = [
  [/^\/home/, x('受講生が毎日最初に開く画面。今やること・次にやること・今週の予定と、計画との差を一目で見ます。', 'The learner\'s daily start: what to do now and next, this week, and the gap to plan.')],
  [/^\/path/, x('年単位の見通し。目指す職種までの段階と、各段階で受ける研修をつないでいます。', 'The view in years: stages to a target role and the trainings for each.')],
  [/^\/lpath/, x('月単位の見通し。この段階で受ける研修の順番・期間・終える条件です。', 'The view in months: order, timing and exit condition of this stage\'s trainings.')],
  [/^\/(course|training)/, x('研修の科目一覧。科目ごとに進捗と次にやることだけを出し、詳しくは科目ページで見ます。', 'Subjects of a training: progress and the next step only; details live on each subject page.')],
  [/^\/subject/, x('科目ページ。概要・ゴール・教材と学習項目・質問をまとめています。', 'Subject page: overview, goals, materials and items, and questions.')],
  [/^\/learn/, x('教材を読む画面。気になった位置からそのまま講師に質問できます。', 'Reading a material; ask the instructor right from the spot.')],
  [/^\/test/, x('確認テスト。中断・通信切断では受験回数が減りません。', 'Check test; a dropped connection does not use up an attempt.')],
  [/^\/assignment/, x('課題の提出。AI の一次評価のあと、講師が承認か差し戻しをします。', 'Assignment upload; AI pre-grades, then the instructor approves or returns it.')],
  [/^\/growth/, x('進捗と成績の計画と実績。科目ごとの差も見られます。', 'Progress and scores against plan, per subject too.')],
  [/^\/teach/, x('講師のホーム。承認待ち・遅れのアラート・受講生の声を最初に出します。', 'Instructor home: pending approvals, delay alerts and learner voices up front.')],
  [/^\/reviews/, x('課題の承認待ち。AI の一次評価を見ながら承認・差し戻しします。', 'Pending assignments, with the AI pre-grade alongside.')],
  [/^\/questions/, x('受講生からの質問と修正依頼。教材の修正依頼は教材開発へ回せます。', 'Learner questions and fix requests; forward fixes to content developers.')],
  [/^\/(grades|learner\/)/, x('開講回全体と受講生一人ひとりの成績・進捗。', 'Scores and progress for the cohort and for each learner.')],
  [/^\/draft-review/, x('開発中の教材に段落単位でコメントします。', 'Comment paragraph by paragraph on drafts in development.')],
  [/^\/board/, x('教材開発の進捗ボード。レビュー依頼の状況と、そのまま LMS に公開する操作です。', 'Content board: review status, and publishing straight into the LMS.')],
  [/^\/requests/, x('講師から回ってきた修正依頼。直して新しい版を公開します。', 'Fix requests from instructors; fix and publish a new version.')],
  [/^\/finance/, x('部長の画面。費用と成果を予算・実績・着地予想で、期間と部署・研修の切り口で見ます。', 'Department head: cost and results as budget, actual and landing, by period, department or training.')],
  [/^\/kpi/, x('教材を改訂した効果を、改訂前後の開講回で比べます。', 'Effect of a revision, comparing cohorts before and after.')],
  [/^\/(accounts|proposal)/, x('営業の画面。担当受講生のサマリと比較、提案資料づくりです。', 'Sales: summary and comparison of assigned learners, and proposals.')],
  [/^\/users/, x('ユーザーとタグ。所属・開講回・役割・任意のまとまりは、すべてタグで付け外しします。', 'Users and tags: department, cohort, role and any other grouping are tags.')],
  [/^\/roles/, x('役割タグごとの権限。権限を持つのは役割タグだけです。', 'Permissions per role tag; only role tags grant permissions.')],
  [/^\/ops/, x('遅れている受講生への追加学習の割り当て。', 'Assign extra learning to learners who are behind.')],
  [/^\/extras/, x('追加学習の状況と CSV 出力。', 'Extra-learning status and CSV export.')],
  [/^\/notifications/, x('自分宛ての通知。', 'Your notifications.')],
];

export const screenAbout = (path: string) => SCREENS.find(([re]) => re.test(path))?.[1];
