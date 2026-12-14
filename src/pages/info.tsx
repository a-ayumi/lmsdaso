import { useMemo, useState } from 'react';
import { useStore } from '../store';
import { useT } from '../i18n';
import { fmtDate, learners, userById } from '../logic';
import { PhaseTag } from '../components/ui';
import { Icon } from '../components/icons';
import { CATEGORIES, FEATURES, PHASE_LABEL, type Phase } from '../content/features';
import type { L, Role } from '../types';
import { PATHS } from '../analytics';
import { CATALOG } from '../content/curriculum';

/** Which demo persona opens a screen for each role. */
export const ROLE_PERSONA: Record<Role, string> = {
  learner: 'L001', instructor: 'T01', developer: 'D01', admin: 'A01', sales: 'S01', executive: 'E01',
};

export const ROLE_NAME: Record<Role, L> = {
  learner: { ja: '受講生', en: 'Learner' },
  instructor: { ja: '講師', en: 'Instructor' },
  developer: { ja: '教材開発', en: 'Content developer' },
  admin: { ja: 'システム管理', en: 'System admin' },
  sales: { ja: '営業・キャリア支援', en: 'Sales & career' },
  executive: { ja: '部長', en: 'Department head' },
};

function useEnter() {
  const { actions } = useStore();
  return (userId: string, href: string) => {
    actions.switchUser(userId);
    location.hash = '#' + href;
  };
}

// ================================================================ welcome

const CAST: { id: string; href: string; kanji: L; does: L }[] = [
  { id: 'E01', href: '/finance', kanji: { ja: '長岡＝長（おさ）／統＝統べる', en: 'Nagaoka = head / Osamu = to oversee' }, does: { ja: '人材開発部の部長。研修の予算に対して、費用・修了・成績がどう着地するかを見て、投資と打ち手を決める。', en: 'Head of talent development. Watches how spend, completions and scores land against budget, and decides where to invest and act.' } },
  { id: 'L001', href: '/home', kanji: { ja: '睦月＝1月／学＝学ぶ', en: 'Mutsuki = January / Manabu = to learn' }, does: { ja: '1月生の新入社員。ネットワークの動画 03:25 がわからず演習で止まっている。質問し、報告書を出し、追加学習に取り組む。', en: 'January new hire, stuck at the exercise after the 03:25 video. Asks, submits a report, does extra learning.' } },
  { id: 'L051', href: '/home', kanji: { ja: '如月＝2月／芽衣＝芽吹く', en: 'Kisaragi = February / Mei = sprouting' }, does: { ja: '2月生の中途入社。改訂後の教材 v2 で学ぶ。1月生と同じ「開講7日目」で比べられる。', en: 'February mid-career hire on revised v2 — compared with January at the same day 7.' } },
  { id: 'T01', href: '/teach', kanji: { ja: '師岡＝師（先生）／教＝教える', en: 'Morooka = teacher / Kyo = to teach' }, does: { ja: 'F1 の担当講師（L001–L025）。承認待ちと遅れのアラートを毎朝見て、報告書を承認・差し戻し、遅れている人に追加学習を出し、質問を教材開発へ回す。', en: 'F1 instructor for L001–L025. Checks reviews and delay alerts each morning, approves or returns reports, assigns extra learning and forwards questions.' } },
  { id: 'D01', href: '/board', kanji: { ja: '作田＝作る／創＝創る', en: 'Sakuta = make / Hajime = create' }, does: { ja: '教材開発者。レビュー依頼の進み具合をボードで追い、質問をもとにしたAIの修正案に手を入れ、できた教材をそのまま LMS に公開する。', en: 'Content developer. Tracks reviews on a board, edits AI revisions built from questions, and publishes finished content straight to the LMS.' } },
  { id: 'A01', href: '/users', kanji: { ja: '管谷＝管理／守＝守る', en: 'Sugaya = administration / Mamoru = to protect' }, does: { ja: 'システム管理者。研修の実施回を作って直し、ユーザーにタグ（役割・所属・開講回）を付け、権限・セキュリティ・バックアップを守る。', en: 'System admin. Creates and edits training runs, tags users (role, department, cohort) and guards permissions, security and backups.' } },
  { id: 'S01', href: '/accounts', kanji: { ja: '営田＝営業／結＝結ぶ', en: 'Eida = sales / Yui = to connect' }, does: { ja: '営業・キャリアアドバイザー。担当の受講生を一覧・比較して「遅れ気味」「有望」を見つけ、提案資料をつくる。', en: 'Sales and career adviser. Lists and compares assigned learners to spot who is behind or promising, and builds proposals.' } },
];

const STORY: { date: string; who: string; text: L }[] = [
  { date: '2027-01-05', who: 'T01', text: { ja: 'F1 1月生 50名が開講。全7科目・13項目、教材は v1。', en: 'F1 January cohort (50) starts: 7 subjects, 13 items, content v1.' } },
  { date: '2027-01-20', who: 'L001', text: { ja: '睦月さんが動画 03:25 でつまずく。1月生の2割近くが同じ箇所で止まっている。', en: 'Mutsuki gets stuck at 03:25. Nearly a fifth of the cohort stalls at the same spot.' } },
  { date: '2027-02-01', who: 'L001', text: { ja: '【今日】質問を送り、テストを受け、報告書PDFを提出。AIが下見して評価（S〜E）をつける。', en: '[Today] Asks a question, takes the test, submits a report PDF. AI pre-checks and grades it (S–E).' } },
  { date: '2027-02-01', who: 'T01', text: { ja: '師岡講師が差し戻し → 再提出を承認。質問は教材開発へ回す。', en: 'Morooka returns the report, then approves the resubmission and forwards the question.' } },
  { date: '2027-02-01', who: 'D01', text: { ja: '作田さんがAIの修正案を直して v2 を公開。質問した本人に「反映しました」と届く。', en: 'Sakuta edits the AI proposal and publishes v2. The learner who asked is notified.' } },
  { date: '2027-02-01', who: 'T01', text: { ja: '師岡講師が、担当で遅れている受講生に追加学習を割り当てる。講師確認待ちは遅れに数えない。', en: 'Morooka assigns extra learning to their learners who are behind. Waiting for review does not count as delay.' } },
  { date: '2027-02-08', who: 'L051', text: { ja: 'F1 2月生 50名が開講。最初から v2 で学ぶ。', en: 'February cohort (50) starts directly on v2.' } },
  { date: '2027-02-15', who: 'E01', text: { ja: '2月生の7日目。長岡部長が1月生の7日目と比べ、改訂の効果を確かめる。', en: 'Day 7 for February. Nagaoka compares it with January\'s day 7 to see whether the revision worked.' } },
];

export function Welcome({ onStartTour }: { onStartTour: () => void }) {
  const { state: s } = useStore();
  const { L, tt, lang } = useT();
  const enter = useEnter();
  const count = (n: number) => n.toLocaleString();
  const entities: { name: L; n?: number; note: L }[] = [
    { name: { ja: 'キャリアパス・段階', en: 'Career paths & stages' }, n: PATHS.length, note: { ja: '職種ごとに Lv1〜3。段階ごとにラーニングパス（受ける研修）', en: 'Lv1–3 per role; each stage has a learning path of trainings' } },
    { name: { ja: '研修（マスタ）', en: 'Training (master)' }, n: CATALOG.length, note: { ja: '科目と時間を持つ。管理者が作成・修正・休止', en: 'Holds subjects and hours; admins create, edit, deactivate' } },
    { name: { ja: '科目', en: 'Subjects' }, n: CATALOG.reduce((a, c) => a + c.subjects.length, 0), note: { ja: '研修の中の区切り。科目ページに概要・ゴール・教材', en: 'Sections of a training; each has a page with goals and materials' } },
    { name: { ja: '実施回（開講回）', en: 'Runs (cohorts)' }, n: s.cohorts.length, note: { ja: '期間・募集・定員・会場・講師。開講回ごとに教材の版を固定（研修実施画面には他研修の回も）', en: 'Dates, recruiting, seats, venue, instructors; each pins a content version' } },
    { name: { ja: 'タグ', en: 'Tags' }, note: { ja: '役割・所属・開講回・任意。階層なし・複数可。権限は役割タグだけ', en: 'Role, department, cohort, custom; flat and combinable. Only role tags grant permissions' } },
    { name: { ja: '教材', en: 'Material' }, n: s.materials.length, note: { ja: '共通マスター。章は教材の中の区切り', en: 'Shared master; chapters live inside a material' } },
    { name: { ja: '版', en: 'Version' }, n: s.materials.reduce((a, m) => a + m.versions.length, 0), note: { ja: '公開後は書き換えない。旧版の修了・質問位置を保持', en: 'Immutable once published; old completions and question positions are kept' } },
    { name: { ja: '学習項目', en: 'Learning item' }, n: s.items.length, note: { ja: '章・テスト・課題。標準日数つき', en: 'Chapters, tests, assignments with standard days' } },
    { name: { ja: '受講生', en: 'Learners' }, n: learners(s).length, note: { ja: '1月生50名・2月生50名', en: '50 January + 50 February' } },
    { name: { ja: '講師', en: 'Instructors' }, n: s.users.filter(u => u.role === 'instructor').length, note: { ja: 'F1 担当4名・担当外6名', en: '4 on F1, 6 elsewhere' } },
    { name: { ja: 'テストの試行', en: 'Test attempts' }, n: s.attempts.length, note: { ja: '最高点を採用。通信断では回数を消費しない', en: 'Best score counts; a dropped connection does not use an attempt' } },
    { name: { ja: '提出物', en: 'Submissions' }, n: s.submissions.length, note: { ja: 'PDFのみ。AI評価 S/A/B/C/E と講師の承認', en: 'PDF only. AI grade S/A/B/C/E plus instructor approval' } },
    { name: { ja: '質問・修正依頼', en: 'Questions & requests' }, n: s.feedback.length, note: { ja: '教材の版と動画の秒数を記録', en: 'Records content version and video second' } },
    { name: { ja: '追加学習', en: 'Extra learning' }, n: s.extras.length, note: { ja: '割当の一括取り消しも記録', en: 'Batch cancellations are logged too' } },
    { name: { ja: '通知', en: 'Notifications' }, n: s.notifications.length, note: { ja: 'LMS内が基本。メール・Teamsは後段', en: 'In-app first; email and Teams later' } },
    { name: { ja: '予算・費用', en: 'Budget & spend' }, note: { ja: '部長の予実・着地。本番は経理データを取込（デモは架空値）', en: 'Dept head plan/actual/landing; imported from finance in production (fictional here)' } },
    { name: { ja: 'やりとり・共有メモ', en: 'Threads & shared notes' }, note: { ja: '受講生と講師のコメント、講師間メモ、教材の段落コメント', en: 'Learner–instructor comments, instructor notes, paragraph comments' } },
    { name: { ja: '資格', en: 'Certifications' }, note: { ja: '資格の証明書承認、AIランク、スキルマップ（2次開発）', en: 'Certificate approval, AI rank, skill map (phase 2)' } },
    { name: { ja: '操作履歴', en: 'Audit log' }, n: s.audit.length, note: { ja: '承認・出力・例外・訂正を誰がいつ行ったか', en: 'Who approved, exported, granted or corrected what, and when' } },
  ];
  return (
    <div className="welcome">
      <section className="intro">
        <p className="eyebrow">{tt('社内研修 LMS ／ 操作デモ', 'Corporate training LMS / interactive demo')}</p>
        <h1>{tt('研修の遅れと、教材の古さを、受講の記録から直していく LMS', 'An LMS that fixes training delays and stale content from what learners actually do')}</h1>
        <p className="lead">{tt('受講生の質問が教材の改訂につながり、改訂の効果を次の開講回で確かめる。その一連の流れを、6つの役割を切り替えながら操作できます。', 'Learner questions drive content revisions, and the next cohort shows whether they worked. Walk through it by switching between six roles.')}</p>
        <div className="row gap wrap">
          <button onClick={onStartTour}><Icon name="play" size={16} /> {tt('ガイドに沿って体験する（約10分）', 'Start the guided demo (~10 min)')}</button>
          <a className="btn ghost" href="#cast">{tt('登場人物から選ぶ', 'Pick a character')}</a>
          <a className="btn ghost" href="#/architecture">{tt('構成と費用', 'Architecture & cost')}</a>
        </div>
        <dl className="facts">
          <div><dt>{tt('受講生', 'Learners')}</dt><dd>100</dd></div>
          <div><dt>{tt('講師', 'Instructors')}</dt><dd>10</dd></div>
          <div><dt>{tt('機能', 'Features')}</dt><dd>{FEATURES.length}</dd></div>
          <div><dt>{tt('デモの今日', 'Demo date')}</dt><dd>{fmtDate(s.today, lang)}</dd></div>
        </dl>
      </section>

      <section>
        <h2>{tt('この製品でできること', 'What the product does')}</h2>
        <div className="cols3">
          <div><h3>{tt('つまずきが見える', 'See where people get stuck')}</h3><p className="muted">{tt('質問は教材の版と動画の秒数つきで残ります。同じ箇所に質問が集まれば、そこが直す場所です。', 'Questions carry the content version and video second. Where they cluster is where to fix.')}</p></div>
          <div><h3>{tt('AIは下書き、決めるのは人', 'AI drafts, people decide')}</h3><p className="muted">{tt('報告書の下見・教材の修正案はAIが作り、承認と公開は講師と教材開発者が行います。AIが止まっても業務は止まりません。', 'AI pre-checks reports and drafts revisions; instructors and developers approve and publish. If AI is down, work continues.')}</p></div>
          <div><h3>{tt('効果を同じ物差しで比べる', 'Compare on the same yardstick')}</h3><p className="muted">{tt('改訂前の1月生と改訂後の2月生を、同じ「開講から7日目」で比べます。講師確認待ちは遅れに数えません。', 'January (before) and February (after) are compared at the same day 7. Waiting for review is not counted as delay.')}</p></div>
        </div>
      </section>

      <section id="cast">
        <h2>{tt('登場人物', 'Characters')}</h2>
        <p className="muted">{tt('苗字と名前の漢字が、そのまま役割（と1月生・2月生）を表しています。カードを押すと、その人としてログインした画面が開きます。', 'Both family and given names spell out the role (and the cohort month). Click a card to open the demo as that person.')}</p>
        <div className="cast">
          {CAST.map(c => {
            const u = userById(s, c.id)!;
            return (
              <button key={c.id} className={`person r-${u.role}`} onClick={() => enter(c.id, c.href)}>
                <span className="role-strip">{L(ROLE_NAME[u.role])}</span>
                <b className="pname">{L(u.name)}</b>
                <span className="small">{L(u.title)}{u.dept ? ` ／ ${L(u.dept)}` : ''}</span>
                <span className="small kanji">{L(c.kanji)}</span>
                <span className="small">{L(c.does)}</span>
                <span className="enter small">{tt('この人で入る', 'Enter as')} <Icon name="arrow" size={14} /></span>
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <h2>{tt('ストーリー', 'The story')}</h2>
        <ol className="timeline">
          {STORY.map((st, i) => {
            const u = userById(s, st.who)!;
            return (
              <li key={i} className={st.date === s.today ? 'today' : ''}>
                <time>{fmtDate(st.date, lang)}</time>
                <span className={`who r-${u.role}`}>{L(u.name)}</span>
                <p>{L(st.text)}</p>
              </li>
            );
          })}
        </ol>
      </section>

      <section>
        <h2>{tt('管理対象', 'What the system manages')}</h2>
        <p className="hier">{[tt('キャリアパス', 'Career path'), tt('ラーニングパス', 'Learning path'), tt('研修', 'Training'), tt('実施回', 'Run'), tt('科目', 'Subject'), tt('学習項目', 'Item'), tt('教材', 'Material'), tt('版', 'Version'), tt('章', 'Chapter'), tt('要素（テキスト・動画・PDF・HTML・テスト・課題・アンケート）', 'Element (text, video, PDF, HTML, test, assignment, survey)')].map((x, i, a) => <span key={i}>{x}{i < a.length - 1 && <Icon name="arrow" size={12} />}</span>)}</p>
        <table className="entities">
          <thead><tr><th>{tt('対象', 'Entity')}</th><th className="num">{tt('デモ件数', 'In demo')}</th><th>{tt('ポイント', 'Notes')}</th></tr></thead>
          <tbody>{entities.map((e, i) => <tr key={i}><td>{L(e.name)}</td><td className="num">{e.n === undefined ? '—' : count(e.n)}</td><td className="small">{L(e.note)}</td></tr>)}</tbody>
        </table>
      </section>

      <section className="cols2">
        <div>
          <h2>{tt('デモの見方', 'How to use the demo')}</h2>
          <ol className="plain">
            <li>{tt('右上で人物を選ぶと、その人のホームが開きます（PoC だけの動き）。画面はその人の権限に従い、色も役割ごとに変わります。', 'Pick a person at the top right to open their home (PoC only). Screens follow their permissions; colours change by role.')}</li>
            <li>{tt('操作した内容はこのブラウザの中だけに保存され、人物を切り替えても引き継がれます。', 'Everything you do is saved only in this browser and carries over between people.')}</li>
            <li>{tt('デモナビは開いている画面に連動します。画面の説明・タブ・画面内の切り替え・見出しの一覧が出て、押すとその場所へ移動します。機能番号と段階もここに出ます。', 'The demo navigator follows the open screen: description, tabs, switches and headings (click to jump), plus feature numbers and phases.')}</li>
            <li>{tt('右上の ↺ で最初の状態に戻せます。', 'Reset with ↺ at the top right.')}</li>
          </ol>
        </div>
        <div>
          <h2>{tt('関連ページ', 'Related pages')}</h2>
          <ul className="links">
            <li><a href="#/requirements"><Icon name="check" size={16} /> {tt('要件と設計の対応・AWS での実現性・増減のしかた', 'Requirements ↔ design, AWS feasibility, how to change')}</a></li>
            <li><a href="#/catalog"><Icon name="grid" size={16} /> {tt(`機能一覧（${FEATURES.length}件）と、それぞれのデモ画面`, `All ${FEATURES.length} features and their demo screens`)}</a></li>
            <li><a href="#/architecture"><Icon name="layers" size={16} /> {tt('アーキテクチャ（AWS構成）', 'Architecture (AWS)')}</a></li>
            <li><a href="#/cost"><Icon name="yen" size={16} /> {tt('構築費用・運用費用', 'Build and running cost')}</a></li>
            <li><a href="#/roadmap"><Icon name="map" size={16} /> {tt('今後の進め方', 'Next steps')}</a></li>
          </ul>
          <p className="muted small">{tt('登場する人物・組織・数値はすべて架空です。実際の認証・AI・AWSには接続していません。', 'All people, organisations and figures are fictional. No real authentication, AI or AWS is connected.')}</p>
        </div>
      </section>
    </div>
  );
}

// ================================================================ architecture

const LAYERS: { id: string; name: L; svc: string; demo: L; group: 'edge' | 'app' | 'data' | 'ai' | 'ops' }[] = [
  { id: 'L01', group: 'edge', name: { ja: '配信・防御', en: 'Delivery & protection' }, svc: 'CloudFront / WAF / S3 (OAC)', demo: { ja: 'GitHub Pages（静的配信）', en: 'GitHub Pages (static)' } },
  { id: 'L02', group: 'edge', name: { ja: 'API 入口', en: 'API entry' }, svc: 'API Gateway REST / WAF', demo: { ja: 'なし（画面内の関数呼び出し）', en: 'None (in-page function calls)' } },
  { id: 'L03', group: 'edge', name: { ja: '認証', en: 'Authentication' }, svc: 'Entra ID (SSO・MFA) / Lambda authorizer', demo: { ja: '人物切り替え・サインイン画面の模擬', en: 'Persona switch, mock sign-in' } },
  { id: 'L04', group: 'app', name: { ja: '業務処理', en: 'Business logic' }, svc: 'AWS Lambda', demo: { ja: 'store.tsx の操作（同じ判定ルール）', en: 'store.tsx actions (same rules)' } },
  { id: 'L05', group: 'data', name: { ja: 'データベース', en: 'Database' }, svc: 'RDS PostgreSQL (+ Proxy / Multi-AZ when needed)', demo: { ja: 'localStorage（JSON 1件）', en: 'localStorage (one JSON)' } },
  { id: 'L06', group: 'data', name: { ja: 'ファイル・検疫', en: 'Files & scanning' }, svc: 'S3 (isolated) / GuardDuty Malware Protection', demo: { ja: 'ファイル名だけ保存', en: 'File name only' } },
  { id: 'L07', group: 'app', name: { ja: '非同期・予約', en: 'Async & schedules' }, svc: 'SQS + DLQ / EventBridge Scheduler', demo: { ja: 'setTimeout で AI 処理を後追い', en: 'setTimeout for AI jobs' } },
  { id: 'L08', group: 'ai', name: { ja: '生成AI', en: 'Generative AI' }, svc: 'Amazon Bedrock (Claude) / isolated Python', demo: { ja: '固定の回答を返す模擬AI', en: 'Mock AI with fixed answers' } },
  { id: 'L09', group: 'data', name: { ja: '検索・集計', en: 'Search & analytics' }, svc: 'PostgreSQL search & SQL / temp S3; pgvector・OpenSearch when needed', demo: { ja: 'ブラウザ内であいまい検索・集計', en: 'In-browser fuzzy search & aggregates' } },
  { id: 'L10', group: 'app', name: { ja: '通知', en: 'Notifications' }, svc: 'In-app; SES / Teams optional', demo: { ja: 'LMS内通知のみ', en: 'In-app only' } },
  { id: 'L11', group: 'ops', name: { ja: 'ネットワーク・鍵', en: 'Network & keys' }, svc: 'VPC / IAM / KMS / Secrets Manager', demo: { ja: '—', en: '—' } },
  { id: 'L12', group: 'ops', name: { ja: '監視・監査・予算', en: 'Monitoring, audit, budget' }, svc: 'CloudWatch / CloudTrail / Budgets', demo: { ja: '操作履歴画面', en: 'Audit screen' } },
  { id: 'L13', group: 'ops', name: { ja: 'バックアップ', en: 'Backup' }, svc: 'AWS Backup (weekly, 4 generations)', demo: { ja: '復元テストの模擬', en: 'Simulated restore drill' } },
  { id: 'L14', group: 'ops', name: { ja: '構築・移行', en: 'Build & migration' }, svc: 'IaC (CDK / Terraform) / Git / CI', demo: { ja: 'GitHub Actions で自動公開', en: 'GitHub Actions deploy' } },
  { id: 'L15', group: 'app', name: { ja: '在席・実習', en: 'Presence & labs' }, svc: 'Realtime (API GW WebSocket / AppSync) when needed / isolated lab', demo: { ja: '在席表示・ラボの模擬', en: 'Mock presence & labs' } },
  { id: 'L16', group: 'edge', name: { ja: '動画配信', en: 'Video delivery' }, svc: 'S3 + CloudFront signed URL; MediaConvert (HLS) when needed', demo: { ja: '埋め込みの模擬動画', en: 'Mock embedded video' } },
  { id: 'L17', group: 'app', name: { ja: '設定・機能フラグ', en: 'Settings & feature flags' }, svc: 'AWS AppConfig / settings table in RDS', demo: { ja: 'しきい値はコード内の定数', en: 'Thresholds are constants in code' } },
  { id: 'L18', group: 'data', name: { ja: '外部データ取込', en: 'External data import' }, svc: 'S3 drop + Lambda (HR / finance / sales CSV), adapters', demo: { ja: '架空の予算・単価', en: 'Fictional budget and prices' } },
];

export function Architecture() {
  const { L, tt } = useT();
  const by = (g: string) => LAYERS.filter(l => l.group === g);
  const Box = ({ id }: { id: string }) => { const l = LAYERS.find(x => x.id === id)!; return <div className={`abox g-${l.group}`}><span className="fid">{l.id}</span><b>{L(l.name)}</b><span className="small">{l.svc}</span></div>; };
  const flow: L[] = [
    { ja: '受講生がPDFを提出（ブラウザ → CloudFront → API Gateway）', en: 'Learner uploads a PDF (browser → CloudFront → API Gateway)' },
    { ja: 'Lambda が権限を確認し、S3 の隔離領域への一時URLを発行', en: 'Lambda checks permission and issues a pre-signed URL to an isolated S3 area' },
    { ja: 'GuardDuty が検査。アプリは「検査済み・対象の版」だけを利用可能にする', en: 'GuardDuty scans; the app releases only scanned files of the target version' },
    { ja: 'SQS に AI 下見のジョブを積む（再送しても二重登録しない）', en: 'An AI pre-check job is queued in SQS (idempotent on retry)' },
    { ja: '個人情報をマスキングして Bedrock（Claude）へ。評価 S〜E とコメントを保存', en: 'Personal data is masked before Bedrock (Claude); grade S–E and comments are saved' },
    { ja: '講師が承認・差し戻し。RDS に確定し、本人へ LMS 内通知', en: 'Instructor approves or returns; result committed to RDS and learner notified in-app' },
    { ja: 'AI が失敗しても提出は受け付け済み。講師が直接確認する', en: 'If AI fails the submission still stands; the instructor reviews directly' },
  ];
  return (
    <div className="stack doc">
      <header className="page-head"><p className="eyebrow">{tt('説明資料', 'Reference')}</p><h1>{tt('アーキテクチャ', 'Architecture')}</h1>
        <p className="muted">{tt('本番を想定した AWS の論理構成（台帳 L01〜L18）。サーバーを常時動かさない構成を基本にして、使った分だけ費用がかかるようにしています。', 'Logical AWS design for production (register layers L01–L18). Mostly serverless, so cost follows usage.')}</p></header>

      <section className="arch" aria-label={tt('構成図', 'Diagram')}>
        <div className="arch-col"><p className="arch-h">{tt('利用者', 'Users')}</p>
          <div className="abox g-user"><b>{tt('ブラウザ・スマホ（PWA）', 'Browser / phone (PWA)')}</b><span className="small">{tt('受講生・講師・教材開発・管理・営業・部長', 'All roles')}</span></div>
          <div className="abox g-user"><b>Entra ID</b><span className="small">{tt('社内ID・MFA', 'Company ID, MFA')}</span></div>
        </div>
        <div className="arch-arrow" aria-hidden><Icon name="arrow" /></div>
        <div className="arch-col"><p className="arch-h">{tt('入口', 'Edge')}</p>{by('edge').map(l => <Box key={l.id} id={l.id} />)}</div>
        <div className="arch-arrow" aria-hidden><Icon name="arrow" /></div>
        <div className="arch-col"><p className="arch-h">{tt('アプリ', 'Application')}</p>{by('app').map(l => <Box key={l.id} id={l.id} />)}</div>
        <div className="arch-arrow" aria-hidden><Icon name="arrow" /></div>
        <div className="arch-col"><p className="arch-h">{tt('データ・AI', 'Data & AI')}</p>{[...by('data'), ...by('ai')].map(l => <Box key={l.id} id={l.id} />)}</div>
      </section>
      <div className="arch-base">{by('ops').map(l => <Box key={l.id} id={l.id} />)}</div>
      <p className="muted small">{tt('下段は全体を横断する基盤。GuardDuty 自体はファイルを移動しません。アプリが検査結果と対象の版を確認して利用可能にします。', 'The bottom row spans everything. GuardDuty does not move files; the app checks the scan result and version before release.')}</p>

      <section>
        <h2>{tt('デモと本番の対応', 'Demo vs production')}</h2>
        <table><thead><tr><th>ID</th><th>{tt('層', 'Layer')}</th><th>{tt('本番（AWS）', 'Production (AWS)')}</th><th>{tt('このデモ', 'This demo')}</th></tr></thead>
          <tbody>{LAYERS.map(l => <tr key={l.id}><td className="fid">{l.id}</td><td>{L(l.name)}</td><td className="small">{l.svc}</td><td className="small">{L(l.demo)}</td></tr>)}</tbody></table>
      </section>

      <section className="cols2">
        <div>
          <h2>{tt('データの流れ：報告書PDFの提出', 'Data flow: report PDF submission')}</h2>
          <ol className="flow-list">{flow.map((f, i) => <li key={i}>{L(f)}</li>)}</ol>
        </div>
        <div>
          <h2>{tt('設計の約束ごと', 'Design rules')}</h2>
          <ul className="plain">
            <li>{tt('本人ID・教材の版・確定した実績を分けて持つ。集計は後から作る派生データ。', 'Person ID, content version and confirmed results are stored separately; aggregates are derived.')}</li>
            <li>{tt('公開した版は書き換えない。新しい版を出しても、旧版での合格・修了・質問位置は残す。', 'Published versions are immutable; old passes, completions and question positions survive a new version.')}</li>
            <li>{tt('DB制約・トランザクション・送信待ち記録で二重登録を防ぐ。', 'DB constraints, transactions and an outbox prevent duplicates.')}</li>
            <li>{tt('バックアップは週1回・4世代。RTO 5時間・RPO 7日。DBとS3を版・キー・チェックサムで照合。', 'Weekly backup, 4 generations. RTO 5 h, RPO 7 days. DB and S3 reconciled by version, key and checksum.')}</li>
            <li>{tt('外部連携（メール・Teams・人事・営業システム）は任意。なくてもLMS本体は動く。', 'External integrations are optional; the LMS works without them.')}</li>
            <li>{tt('権限は「役割タグ × 操作 × 範囲」の表で判定し、画面・API・検索・出力・AI のすべてで同じ判定を使う。', 'Permissions = role tag × action × scope, applied the same way to screens, APIs, search, exports and AI.')}</li>
            <li>{tt('機能の ON/OFF としきい値は機能フラグと設定テーブルに置き、作り直さずに増減・調整する。', 'Feature toggles and thresholds live in flags and a settings table, so changes need no rebuild.')}</li>
          </ul>
          <p className="muted small">{tt('未決：保存期間、権限表の確定、同時接続の想定、性能の閾値、費用の上限、運用責任者。', 'Open: retention, final permission table, concurrency, performance thresholds, budget cap, owner.')} <a href="#/requirements">{tt('要件との対応・実現性 →', 'Requirements & feasibility →')}</a></p>
        </div>
      </section>
    </div>
  );
}

// ================================================================ cost

const RATE = 150;
type Tier = [number, number, number];
const RUN: { name: L; svc: string; usd: Tier }[] = [
  { name: { ja: '配信（静的ファイル）', en: 'Static delivery' }, svc: 'CloudFront + S3', usd: [1, 3, 8] },
  { name: { ja: 'WAF（画面側・API側）', en: 'WAF (web + API)' }, svc: 'AWS WAF ×2', usd: [22, 26, 34] },
  { name: { ja: 'API', en: 'API' }, svc: 'API Gateway REST', usd: [1, 4, 12] },
  { name: { ja: '業務処理', en: 'Compute' }, svc: 'Lambda', usd: [1, 3, 10] },
  { name: { ja: 'データベース', en: 'Database' }, svc: 'RDS PostgreSQL', usd: [18, 35, 140] },
  { name: { ja: 'ファイル保存', en: 'File storage' }, svc: 'S3', usd: [1, 5, 20] },
  { name: { ja: 'ファイル検疫', en: 'File scanning' }, svc: 'GuardDuty Malware Protection for S3', usd: [1, 3, 8] },
  { name: { ja: '非同期・予約', en: 'Queues & schedules' }, svc: 'SQS / EventBridge', usd: [0, 1, 2] },
  { name: { ja: '生成AI（Claude）', en: 'Generative AI (Claude)' }, svc: 'Bedrock', usd: [5, 15, 60] },
  { name: { ja: '閉域接続', en: 'Private networking' }, svc: 'VPC endpoints', usd: [15, 30, 60] },
  { name: { ja: '鍵・秘密情報', en: 'Keys & secrets' }, svc: 'KMS / Secrets Manager', usd: [3, 4, 6] },
  { name: { ja: '監視・監査', en: 'Monitoring & audit' }, svc: 'CloudWatch / CloudTrail', usd: [5, 12, 30] },
  { name: { ja: 'バックアップ', en: 'Backup' }, svc: 'AWS Backup', usd: [1, 4, 12] },
  { name: { ja: '字幕・音声・意味検索', en: 'Captions, audio, semantic search' }, svc: 'Transcribe / pgvector', usd: [0, 8, 40] },
  { name: { ja: '動画変換（HLS・任意）', en: 'Video transcoding (HLS, optional)' }, svc: 'MediaConvert', usd: [0, 5, 20] },
  { name: { ja: '設定・機能フラグ', en: 'Settings & feature flags' }, svc: 'AppConfig', usd: [0, 1, 2] },
];

const BUILD: { phase: Phase; pm: number; scope: L }[] = [
  { phase: 'P0', pm: 18, scope: { ja: '受講・テスト・PDF提出・講師承認・質問→教材改訂・追加学習・権限・CSV・監査・AWS基盤／受講生ホーム・研修と科目ページ・予実、講師ホーム・成績進捗、改訂の効果', en: 'Learning, tests, PDF submission, approval, question → revision, extra learning, permissions, CSV, audit, AWS base / learner home, training & subject pages, plan vs actual, instructor home, grades, revision effect' } },
  { phase: 'P1', pm: 16, scope: { ja: '応募・研修実施と研修マスタ・出欠・アンケート・資格集計・暗号化・バックアップ・監視・負荷試験・移行／キャリア・ラーニングパス、やりとり・共有メモ、教材レビューとボード・直接公開、部長の予実（データ取込含む）、営業の一覧比較、タグ管理、設定・機能フラグ', en: 'Applications, runs & masters, attendance, surveys, certifications, encryption, backup, monitoring, load test, migration / career & learning paths, threads & notes, review board & direct publish, dept head plan vs actual (with data import), sales compare, tags, settings & flags' } },
  { phase: 'P2', pm: 19, scope: { ja: '問題バンク・予約公開・学習計画・検索・AIチューター・ロールプレイ・ポートフォリオ・通知連携・SCORM/LTI／提案資料（AI推薦文）', en: 'Question bank, scheduled publishing, plans, search, AI tutor, role-play, portfolio, notifications, SCORM/LTI / proposals (AI recommendation)' } },
  { phase: 'P3', pm: 14, scope: { ja: 'スキルギャップ診断・事前診断・コミュニティ・仮想ラボ・分岐演習・クエスト', en: 'Skill-gap diagnosis, pre-assessment, community, virtual labs, branching, quests' } },
];

export function Cost() {
  const { L, tt } = useT();
  const [unit, setUnit] = useState(120);
  const yen = (usd: number) => Math.round(usd * RATE);
  const tot = [0, 1, 2].map(i => RUN.reduce((a, r) => a + r.usd[i], 0));
  const man = (n: number) => tt(`${n.toLocaleString()}万円`, `¥${(n * 10000).toLocaleString()}`);
  const buildTotal = BUILD.reduce((a, b) => a + b.pm, 0);
  const tiers = [tt('PoC（F1・100名）', 'PoC (F1, 100)'), tt('標準（〜300名）', 'Standard (~300)'), tt('拡大（〜1,000名）', 'Expanded (~1,000)')];
  return (
    <div className="stack doc">
      <header className="page-head"><p className="eyebrow">{tt('説明資料', 'Reference')}</p><h1>{tt('構築費用と運用費用', 'Build and running cost')}</h1>
        <p className="muted">{tt('どの数値も判断のための目安です。単価や利用量は仮置きで、正式な見積もりではありません。', 'All figures are rough guides for decision-making. Rates and usage are placeholders, not a quote.')}</p></header>

      <section>
        <div className="row between wrap gap"><h2>{tt('構築費用（段階別）', 'Build cost by phase')}</h2>
          <label className="field inline">{tt('人月単価（仮置き）', 'Rate per person-month (placeholder)')}<select value={unit} onChange={e => setUnit(Number(e.target.value))}>{[100, 120, 150].map(n => <option key={n} value={n}>{man(n)}</option>)}</select></label></div>
        <table>
          <thead><tr><th>{tt('段階', 'Phase')}</th><th>{tt('主な範囲', 'Scope')}</th><th className="num">{tt('人月', 'PM')}</th><th className="num">{tt('金額', 'Amount')}</th></tr></thead>
          <tbody>
            {BUILD.map(b => <tr key={b.phase}><td className="nowrap"><PhaseTag phase={b.phase} /></td><td className="small">{L(b.scope)}</td><td className="num">{b.pm}</td><td className="num">{man(b.pm * unit)}</td></tr>)}
            <tr className="total"><td colSpan={2}>{tt('合計', 'Total')}</td><td className="num">{buildTotal}</td><td className="num">{man(buildTotal * unit)}</td></tr>
          </tbody>
        </table>
        <p className="muted small">{tt('人月は架空の目安（要件定義・設計・開発・試験・移行を含む）。教材制作・講師工数・ライブや録画の運営は含みません。', 'Person-months are fictional guides (incl. requirements, design, build, test, migration). Content production, instructor time and live/recording operations are excluded.')}</p>
      </section>

      <section>
        <h2>{tt('AWS 運用費用（月額・新構成の試算）', 'AWS running cost (monthly, new design estimate)')}</h2>
        <table>
          <thead><tr><th>{tt('項目', 'Item')}</th><th>{tt('サービス', 'Service')}</th>{tiers.map(t => <th key={t} className="num">{t}</th>)}</tr></thead>
          <tbody>
            {RUN.map(r => <tr key={r.svc}><td>{L(r.name)}</td><td className="small">{r.svc}</td>{r.usd.map((u, i) => <td key={i} className="num">¥{yen(u).toLocaleString()}</td>)}</tr>)}
            <tr className="total"><td colSpan={2}>{tt('月額合計', 'Monthly total')}</td>{tot.map((u, i) => <td key={i} className="num">¥{yen(u).toLocaleString()}</td>)}</tr>
            <tr><td colSpan={2} className="muted">{tt('年額', 'Annual')}</td>{tot.map((u, i) => <td key={i} className="num muted">¥{(yen(u) * 12).toLocaleString()}</td>)}</tr>
          </tbody>
        </table>
        <p className="muted small">{tt(`1ドル${RATE}円・税抜・割引なし。本番・検証の2環境のうち本番1環境分。要再見積もり。`, `$1 = ¥${RATE}, tax excluded, no discounts. One production environment (staging extra). To be re-estimated.`)}</p>
      </section>

      <section className="cols2">
        <div>
          <h2>{tt('参考：旧構成 v0.37 の試算', 'Reference: old design v0.37')}</h2>
          <table><tbody>
            <tr><td>{tt('F1 実AI接続 PoC', 'F1 PoC with real AI')}</td><td className="num">¥7,900 / {tt('月', 'mo')}</td></tr>
            <tr><td>{tt('標準', 'Standard')}</td><td className="num">¥26,515 / {tt('月', 'mo')}</td></tr>
            <tr><td className="small muted">　{tt('うち Claude（予備込み）', 'of which Claude (with buffer)')}</td><td className="num small muted">¥2,134</td></tr>
            <tr><td className="small muted">　{tt('うち基盤', 'of which platform')}</td><td className="num small muted">¥23,120</td></tr>
            <tr><td className="small muted">　{tt('うち音声・字幕・意味検索', 'of which audio, captions, search')}</td><td className="num small muted">¥1,261</td></tr>
            <tr><td>{tt('拡大', 'Expanded')}</td><td className="num">¥67,013 / {tt('月', 'mo')}</td></tr>
          </tbody></table>
          <p className="muted small">{tt('旧構成は REST API・両WAF・検疫・VPC・監査・復元を含まない比較値で、新構成の予算ではありません。', 'The old figures exclude REST API, both WAFs, scanning, VPC, audit and restore; they are a comparison, not the new budget.')}</p>
        </div>
        <div>
          <h2>{tt('AWS 以外の運用費用', 'Other running cost')}</h2>
          <table><tbody>
            <tr><td>{tt('システム運用（監視・パッチ・問い合わせ）', 'System ops (monitoring, patches, support)')}</td><td className="num">{tt('0.3 人月／月', '0.3 PM / month')}</td></tr>
            <tr><td>{tt('研修運用業務（割当・集計・応募対応。専任の役割は置かず講師・管理者が担う）', 'Training ops work (assignment, reports, applications — done by instructors and admins, no separate role)')}</td><td className="num">{tt('既存業務の置き換え', 'Replaces current work')}</td></tr>
            <tr><td>{tt('機能の追加（小さな画面1つ）', 'Adding a feature (one small screen)')}</td><td className="num">{tt('0.5〜1 人月（仮置き）', '0.5–1 PM (placeholder)')}</td></tr>
            <tr><td>{tt('脆弱性診断（年1回）', 'Security assessment (yearly)')}</td><td className="num">{tt('別途見積もり', 'Quoted separately')}</td></tr>
            <tr><td>{tt('Entra ID・Microsoft 365', 'Entra ID, Microsoft 365')}</td><td className="num">{tt('既存契約内', 'Existing licence')}</td></tr>
          </tbody></table>
          <p className="muted small">{tt('費用を抑える前提：サーバーを常時動かさない、DB は小さく始めて必要時に Multi-AZ、専用検索基盤は使わず PostgreSQL で始める。', 'Cost assumptions: no always-on servers, start with a small DB (Multi-AZ when needed), use PostgreSQL search before a dedicated search service.')}</p>
        </div>
      </section>
    </div>
  );
}

// ================================================================ catalog

export function Catalog() {
  const { L, tt } = useT();
  const enter = useEnter();
  const [phase, setPhase] = useState<Phase | 'all'>('all');
  const [cat, setCat] = useState(0);
  const [q, setQ] = useState('');
  const list = useMemo(() => FEATURES.filter(f => (phase === 'all' || f.phase === phase) && (!cat || f.cat === cat) && (!q || `${f.id} ${f.name.ja} ${f.name.en}`.toLowerCase().includes(q.toLowerCase()))), [phase, cat, q]);
  const counts = (['P0', 'P1', 'P2', 'P3'] as Phase[]).map(p => [p, FEATURES.filter(f => f.phase === p).length] as const);
  return (
    <div className="stack doc">
      <header className="page-head"><p className="eyebrow">{tt('説明資料', 'Reference')}</p><h1>{tt('機能一覧', 'Feature catalog')}</h1>
        <p className="muted">{tt('2次開発・高度化を含むすべての機能に、操作できるデモ画面があります。「デモで見る」で、その機能を使う役割の人物に切り替えて開きます。', 'Every feature, including phase 2 and advanced, has a working demo screen. "Open demo" switches to the right role.')}</p></header>
      <div className="row gap wrap filters">
        <div className="seg">
          <button className={phase === 'all' ? 'on' : ''} onClick={() => setPhase('all')}>{tt('すべて', 'All')} {FEATURES.length}</button>
          {counts.map(([p, n]) => <button key={p} className={phase === p ? 'on' : ''} onClick={() => setPhase(p)}>{p} {L(PHASE_LABEL[p])} {n}</button>)}
        </div>
        <select value={cat} onChange={e => setCat(Number(e.target.value))} aria-label={tt('分類', 'Category')}>
          <option value={0}>{tt('すべての分類', 'All categories')}</option>
          {CATEGORIES.map((c, i) => i > 0 && <option key={i} value={i}>{String(i).padStart(2, '0')} {L(c)}</option>)}
        </select>
        <input value={q} onChange={e => setQ(e.target.value)} placeholder={tt('ID・機能名で絞り込み', 'Filter by ID or name')} />
      </div>
      <table className="catalog">
        <thead><tr><th>ID</th><th>{tt('機能', 'Feature')}</th><th>{tt('分類', 'Category')}</th><th>{tt('段階', 'Phase')}</th><th>{tt('役割', 'Role')}</th><th /></tr></thead>
        <tbody>{list.map(f => (
          <tr key={f.id}>
            <td className="fid">{f.id}</td><td>{L(f.name)}</td><td className="small muted">{L(CATEGORIES[f.cat])}</td><td><PhaseTag phase={f.phase} /></td>
            <td className="small"><span className={`role-dot r-${f.role}`} />{L(ROLE_NAME[f.role])}</td>
            <td><button className="ghost small" onClick={() => enter(ROLE_PERSONA[f.role], f.route)}>{tt('デモで見る', 'Open demo')}</button></td>
          </tr>
        ))}</tbody>
      </table>
      <p className="muted small">{tt(`${list.length} 件を表示。段階は台帳の案で、後の合意で変わることがあります。`, `${list.length} shown. Phases follow the register and may change.`)}</p>
    </div>
  );
}

// ================================================================ requirements ↔ design

type ReqState = 'demo' | 'decide' | 'decided';
interface Req { role: Role; need: L; screen: string; fids: string; aws: L; state: ReqState; note?: L }
const r = (role: Role, ja: string, en: string, screen: string, fids: string, aja: string, aen: string, state: ReqState = 'demo', nja?: string, nen?: string): Req =>
  ({ role, need: { ja, en }, screen, fids, aws: { ja: aja, en: aen }, state, note: nja ? { ja: nja, en: nen ?? nja } : undefined });

const REQS: Req[] = [
  r('learner', 'いま受けている研修とキャリアパスが分かる', 'See current training and career path', '/home', 'F097 F098', 'RDS（パス・段階・研修マスタ）を Lambda で返す', 'RDS path/stage/training masters via Lambda'),
  r('learner', 'キャリアパス → ラーニングパス → 研修 → 科目 の階層でたどれる', 'Navigate career path → learning path → training → subject', '/path', 'F098', '階層はマスタの親子関係。画面は同じ API を段ごとに呼ぶだけ', 'Parent/child masters; each level calls the same API', 'decide', '各段階の期間目安・進む条件の正式な値', 'Official stage timing and exit conditions'),
  r('learner', '科目一覧は「科目名・進捗・次にやること」だけ。詳細は科目ページ', 'Subject list shows name, progress, next only; details on subject page', '/course', 'F097', '進捗は確定実績テーブルから SQL で集計', 'Progress aggregated by SQL from confirmed records'),
  r('learner', '今やること・次にやること・今週のスケジュール', 'Now, next and this week', '/home', 'F097', '標準日数と実績から Lambda が算出。夜間に EventBridge で遅れ判定', 'Lambda from standard days and records; nightly delay check via EventBridge'),
  r('learner', 'テスト・課題は「やること」の項目程度に見せる', 'Tests and assignments shown as to-dos only', '/home', 'F097', '学習項目の種別で表示を分けるだけ', 'Display by item kind only'),
  r('learner', '進捗・成績の予実差が見えて、頑張りたくなる', 'Plan vs actual that motivates', '/growth', 'F099', '予実・着地は SQL ビュー。励ましの文はルールで生成（AI不要）', 'SQL views for plan/actual/landing; encouragement by rules (no AI)'),
  r('learner', '計画の基準は「研修」か「キャリア/ラーニングパス」を選べる', 'Plan basis: training or career/learning path', '/path', 'F098', '受講生ごとの計画設定テーブル', 'Per-learner plan settings table'),
  r('learner', '新卒と中途を分けない', 'No split between new grads and mid-career', '/home', 'F097 F003', '同じ画面・同じデータ。管理側で必要なら「中途入社」タグで絞り込むだけ', 'Same screens and data; filter by a tag if needed'),
  r('instructor', 'サマリの数字・グラフ・アラートから対象の人・項目へ飛べる', 'Every summary number, chart and alert opens what it counts', '/grades', 'F101 F100', '画面のリンクに絞り込み条件を載せ、一覧 API に同じ条件を渡すだけ（集計と一覧で同じ SQL 条件を共有）', 'Links carry the filter; the list API takes the same condition (shared SQL predicate for count and list)'),
  r('executive', '予実の実績から対象の受講生へ', 'From an actual figure to the learners behind it', '/kpi', 'F094 F105', '同上。部長は担当組織の範囲だけ（権限判定）', 'Same; dept heads see their organisation only (permission check)'),
  r('instructor', '承認待ちを前面に', 'Pending approvals up front', '/teach', 'F100', '提出テーブルの状態で抽出', 'Filtered by submission status'),
  r('instructor', '遅れなどのアラートを受講生ごとに', 'Per-learner alerts (behind etc.)', '/teach', 'F100', '夜間集計＋閾値は設定テーブル', 'Nightly aggregation; thresholds in a settings table', 'decided', '決定：テスト6割未満でアラート（ほか3日遅れ・C/E評価・返却）。数字は設定で変更可', 'Decided: alert below 60% on tests (plus 3 days late, grade C/E, returned); adjustable in settings'),
  r('instructor', '受講生のコメントをつかみやすく・返信・講師間で共有', 'See learner comments, reply, share among instructors', '/learner/L001', 'F102', 'RDS のメッセージ・メモテーブル＋LMS内通知。即時性が要るなら WebSocket', 'RDS messages/notes + in-app notices; WebSocket only if real-time is needed', 'decide', 'やりとりを他の講師にどこまで見せるか', 'How far other instructors may see threads'),
  r('instructor', 'カリキュラムへの修正フィードバック', 'Feedback on curriculum', '/questions', 'F015 F026', '質問に教材の版・秒数を記録し、教材開発へ回送', 'Questions keep version and second; forwarded to developers'),
  r('instructor', '開発中の教材にコメント（レビュー）', 'Comment on draft content', '/draft-review', 'F103', '段落IDつきコメントテーブル', 'Comments keyed by paragraph ID'),
  r('instructor', '全体と個人の成績・進捗を細かく', 'Detailed scores and progress, group and individual', '/grades', 'F101', 'SQL 集計。担当範囲は権限判定で絞る', 'SQL aggregates, scoped by the permission check'),
  r('developer', 'レビュー依頼の進捗', 'Review request progress', '/board', 'F104', '教材の版の状態遷移（下書き→レビュー→承認→公開）', 'Version state machine (draft → review → approved → published)'),
  r('developer', '成績・進捗を同じ粒度で（匿名）', 'Same scores/progress view (anonymous)', '/grades', 'F101', '同じ API を匿名化して返す', 'Same API, anonymised'),
  r('developer', 'できたものをそのまま LMS に', 'Publish finished content straight to the LMS', '/board', 'F104', '公開は Lambda のトランザクション＋S3 に版で保存＋CloudFront の無効化', 'Lambda transaction + versioned S3 + CloudFront invalidation', 'decided', '決定：最終承認・公開は開発責任者', 'Decided: the development lead gives final approval and publishes'),
  r('executive', '費用の予算・実績・読み（着地）', 'Cost budget, actual and landing', '/finance', 'F105', '予算・費用は経理CSVを取込（S3→Lambda→RDS）。着地は実績ペースから算出', 'Budget and spend imported from finance CSV (S3 → Lambda → RDS); landing from pace', 'decided', '決定：読みは自動計算のみ（当面、人の操作は不要）', 'Decided: readings are automatic only (no manual edits for now)'),
  r('executive', '修了・成績・充足・視聴・満足・改善の予実と着地', 'Plan/actual/landing for completion, scores, coverage, viewing, satisfaction, improvement', '/finance', 'F105 F094', '受講記録から SQL で集計。重い集計は夜間に EventBridge で作成', 'SQL from learning records; heavy ones built nightly by EventBridge'),
  r('executive', '投資効果＝配属単価（引き出して見せる程度）', 'ROI = placement unit price (on demand)', '/finance', 'F105', '人事・営業データの CSV 取込。部長だけが見られる', 'HR/sales CSV import; dept heads only', 'decided', '決定：営業システムから週次で CSV 取込', 'Decided: weekly CSV import from the sales system'),
  r('executive', '年次・四半期・月次・週次／部署別・研修別、年度は1月始まり', 'Year/quarter/month/week; by dept/training; FY starts January', '/finance', 'F105', '期間の区切りと年度開始月は設定値', 'Period buckets and FY start are settings'),
  r('sales', '担当の一覧・サマリ・比較（遅れている／良い）', 'Account list, summary, compare (behind / promising)', '/accounts', 'F106', 'SQL 集計＋印の判定ルール（設定値）', 'SQL aggregates + flag rules (settings)'),
  r('sales', '提案資料を厚く', 'Richer proposals', '/proposal/L001', 'F107', '推薦文は Bedrock、印刷はブラウザ印刷（必要ならPDF生成）', 'Recommendation via Bedrock; browser print (PDF later if needed)', 'decide', '提案資料の既定の掲載項目', 'Default items in a proposal'),
  r('admin', '研修実施の管理・作成・修正', 'Manage, create and edit training runs', '/cohorts', 'F031 F108', '研修マスタ・実施回テーブル。講師の重複は SQL で検出、変更通知は SQS', 'Master and run tables; clashes via SQL, change notices via SQS', 'decided', '決定：申込（応募）と実施回は連動させない。申込数は実施回で手入力', 'Decided: applications are not linked to runs; enrolment is entered on the run'),
  r('admin', 'グループ・ロールは階層でなくタグで', 'Groups and roles as tags, not a hierarchy', '/users', 'F003 F059 F091', 'ユーザー×タグの多対多テーブル。権限は役割タグ×操作×範囲の表', 'User–tag many-to-many; permissions = role tag × action × scope', 'decide', '所属・開講回タグを手で外せるようにするか', 'Whether HR/cohort tags may be removed by hand'),
  r('admin', '運用担当は置かず、講師・管理に寄せる', 'No separate operations role', '/roles', 'F059', '役割タグの組み合わせで表現', 'Expressed with role tag combinations'),
];

const FEAS: { area: L; aws: string; level: 'ok' | 'mid' | 'care'; note: L }[] = [
  { area: { ja: '受講・教材・版管理・動画', en: 'Learning, content, versions, video' }, aws: 'S3 / CloudFront (signed URL) / RDS; MediaConvert (HLS) when needed', level: 'ok', note: { ja: '動画を自動変換（HLS）する場合は変換費と配信量で費用が増える', en: 'HLS conversion adds transcoding and delivery cost' } },
  { area: { ja: 'テスト・提出・AI下見', en: 'Tests, submissions, AI pre-check' }, aws: 'Lambda / SQS / Bedrock / GuardDuty', level: 'ok', note: { ja: '一斉受験・締切前提出は負荷試験で確認（受入条件 P06）', en: 'Peak tests and deadline uploads verified by load test (P06)' } },
  { area: { ja: 'ホーム・予実・着地予想・アラート', en: 'Homes, plan vs actual, landing, alerts' }, aws: 'RDS (SQL views) / EventBridge (nightly)', level: 'ok', note: { ja: '計画（標準日数）の定義を確定すれば計算は単純', en: 'Simple once "plan" (standard days) is fixed' } },
  { area: { ja: 'キャリアパス〜科目の階層', en: 'Career path → subject hierarchy' }, aws: 'RDS (masters)', level: 'ok', note: { ja: '誰がパスを保守するかの運用決め', en: 'Decide who maintains paths' } },
  { area: { ja: 'コメント・スレッド・共有メモ', en: 'Comments, threads, shared notes' }, aws: 'RDS + in-app notices; API GW WebSocket if real-time', level: 'ok', note: { ja: '即時表示が必須でなければ WebSocket は不要', en: 'No WebSocket unless instant display is required' } },
  { area: { ja: '教材レビュー・ボード・直接公開', en: 'Content review, board, direct publish' }, aws: 'RDS (state machine) / S3 versioning / CloudFront invalidation', level: 'ok', note: { ja: '公開済みの版は書き換えない原則のまま実現できる', en: 'Fits the immutable-version rule' } },
  { area: { ja: '部長の予実・投資効果', en: 'Dept head plan vs actual, ROI' }, aws: 'RDS + CSV import (S3 → Lambda); QuickSight optional', level: 'mid', note: { ja: '予算・費用は経理 CSV、配属単価は営業システムから週次 CSV（決定）。読みは自動計算のみ', en: 'Budget and spend from finance CSV; placement rates weekly CSV from sales (decided). Readings automatic only' } },
  { area: { ja: '営業の一覧・比較・提案資料', en: 'Sales list, compare, proposals' }, aws: 'RDS / Bedrock / browser print (Lambda PDF optional)', level: 'mid', note: { ja: '社外に出す資料は個人情報のマスキングと承認が必要', en: 'Client-facing output needs masking and approval' } },
  { area: { ja: 'タグ・役割・権限', en: 'Tags, roles, permissions' }, aws: 'RDS (many-to-many) / Lambda authorizer', level: 'ok', note: { ja: '自動付与ルールは日次バッチ（EventBridge）で十分', en: 'Auto-tag rules run fine as a daily batch' } },
  { area: { ja: '研修実施・研修マスタ', en: 'Training runs and masters' }, aws: 'RDS / SQS (notices)', level: 'ok', note: { ja: '申込とは連動させない（決定）。連動させる場合は追加開発', en: 'Not linked to applications (decided); linking would be extra work' } },
  { area: { ja: 'ライブ・在席', en: 'Live sessions, presence' }, aws: 'Teams link (recommended) / API GW WebSocket / Chime SDK', level: 'mid', note: { ja: '自前の映像配信は高コスト。Teams 連携を推奨', en: 'Own video streaming is costly; Teams integration recommended' } },
  { area: { ja: '仮想ラボ（実機演習）', en: 'Virtual labs' }, aws: 'Separate AWS account / time-boxed resources / Budgets', level: 'care', note: { ja: '費用上限と自動片付けが必須。P3 で個別に判断', en: 'Needs hard cost caps and auto clean-up; decide in P3' } },
  { area: { ja: 'SCORM・LTI（外部教材）', en: 'SCORM, LTI (external content)' }, aws: 'Lambda / S3', level: 'mid', note: { ja: '対応する規格と外部教材の範囲次第', en: 'Depends on standards and content in scope' } },
];

const KNOBS: { what: L; how: L; who: L }[] = [
  { what: { ja: '機能の ON/OFF・段階導入', en: 'Turn features on/off, phase in' }, how: { ja: '機能フラグ（AWS AppConfig）。役割・組織・開講回ごとに切り替え。外した機能のデータは残す', en: 'Feature flags (AWS AppConfig) per role, org or cohort; data is kept when a feature is off' }, who: { ja: '管理者（設定画面）', en: 'Admin (settings)' } },
  { what: { ja: 'しきい値・基準', en: 'Thresholds and rules' }, how: { ja: 'アラート日数・低得点・目標点・遅れ判定・S〜E 基準・営業の印・年度開始月などを設定テーブルに。画面から変更、操作履歴に残る', en: 'Alert days, low score, target, delay rule, S–E bands, sales flags, FY start in a settings table; changed on screen and audited' }, who: { ja: '管理者・部長', en: 'Admin, dept head' } },
  { what: { ja: '役割・権限', en: 'Roles and permissions' }, how: { ja: '役割タグ × 操作 × 範囲 の表（データ）。役割の追加はデータ追加だけ', en: 'Role tag × action × scope table; adding a role is data only' }, who: { ja: '管理者（2人目の確認つき）', en: 'Admin (with second approval)' } },
  { what: { ja: '組織・グループ', en: 'Organisation and groups' }, how: { ja: 'タグと自動付与ルール。階層がないので組織変更の影響が小さい', en: 'Tags and auto rules; no hierarchy, so reorganisations are cheap' }, who: { ja: '管理者', en: 'Admin' } },
  { what: { ja: '研修・パス・科目', en: 'Trainings, paths, subjects' }, how: { ja: 'マスタの作成・修正。実施中の回は元の構成を保持', en: 'Edit masters; running runs keep their structure' }, who: { ja: '管理者', en: 'Admin' } },
  { what: { ja: '画面・機能の追加', en: 'Add a screen or feature' }, how: { ja: '「画面＋API（Lambda）＋テーブル」を1セットで追加。DB は後方互換のマイグレーション、IaC で検証環境→本番', en: 'Add screen + API (Lambda) + table as one unit; backward-compatible migrations, IaC from staging to production' }, who: { ja: '開発', en: 'Developers' } },
  { what: { ja: '外部連携の追加・差し替え', en: 'Add or swap integrations' }, how: { ja: '人事・経理・営業・Teams は連携アダプタ層で吸収。無くても本体は動く', en: 'HR, finance, sales and Teams behind an adapter layer; the core works without them' }, who: { ja: '開発', en: 'Developers' } },
  { what: { ja: 'AI のモデル・プロンプト', en: 'AI model and prompts' }, how: { ja: 'Bedrock のモデルを設定で切替、プロンプトは版管理。AI が止まっても業務は続く', en: 'Switch Bedrock models by setting; prompts versioned; work continues if AI is down' }, who: { ja: '開発・管理者', en: 'Developers, admin' } },
];

export function Requirements() {
  const { L, tt } = useT();
  const enter = useEnter();
  const [role, setRole] = useState<Role | 'all'>('all');
  const list = REQS.filter(x => role === 'all' || x.role === role);
  const decide = REQS.filter(x => x.state === 'decide');
  const lv = { ok: tt('◎ 標準構成で可', '◎ Standard'), mid: tt('○ 条件つきで可', '○ With conditions'), care: tt('△ 個別判断', '△ Case by case') };
  return (
    <div className="stack doc">
      <header className="page-head"><p className="eyebrow">{tt('説明資料', 'Reference')}</p><h1>{tt('要件と設計の対応', 'Requirements ↔ design')}</h1>
        <p className="muted">{tt('これまでに出た要件を役割ごとに並べ、どの画面・機能で応えているか、AWS でどう実現するか、決めることが残っているかを一覧にしています。', 'Each requirement raised so far, by role: the screen and feature that answers it, how it runs on AWS, and what is still to decide.')}</p></header>

      <section className="verdict">
        <h2>{tt('結論', 'Bottom line')}</h2>
        <ul className="plain">
          <li>{tt(`いまデモにある機能（${FEATURES.length}件）は、すべて AWS の標準的なサービスの組み合わせで実現できます。特殊な製品や常時稼働のサーバーは不要です。`, `All ${FEATURES.length} features in the demo can be built from standard AWS services, without special products or always-on servers.`)}</li>
          <li>{tt('新しく足した画面（ホーム群・予実・階層・ボード・タグ・研修実施など）は「データの登録と集計」が中心で、月額の AWS 費用はほとんど増えません。増えるのは動画の変換・配信量、AI の呼び出し量、リアルタイム通信、仮想ラボです。', 'The new screens (homes, plan vs actual, hierarchy, board, tags, runs…) are mostly records and aggregates, adding little to the monthly bill. Cost grows with video, AI calls, real-time and virtual labs.')}</li>
          <li>{tt('機能の増減・しきい値の調整は、機能フラグと設定テーブルで「作り直さずに」行える設計にします（下の「増減・調整のしかた」）。', 'Adding/removing features and tuning thresholds is designed to work through feature flags and settings, without rebuilds (see below).')}</li>
          <li>{tt(`残る判断は ${decide.length} 件で、どれも技術ではなく業務・運用のルールです。`, `${decide.length} decisions remain, all business rules rather than technology.`)}</li>
        </ul>
      </section>

      <section>
        <div className="row between wrap gap"><h2>{tt('要件の対応表', 'Requirement map')}</h2>
          <div className="seg">
            <button className={role === 'all' ? 'on' : ''} onClick={() => setRole('all')}>{tt('すべて', 'All')} {REQS.length}</button>
            {(['learner', 'instructor', 'developer', 'executive', 'sales', 'admin'] as Role[]).map(k => <button key={k} className={role === k ? 'on' : ''} onClick={() => setRole(k)}>{L(ROLE_NAME[k])} {REQS.filter(x => x.role === k).length}</button>)}
          </div></div>
        <div className="scroll"><table className="req">
          <thead><tr><th>{tt('役割', 'Role')}</th><th>{tt('要件', 'Requirement')}</th><th>{tt('画面・機能', 'Screen / feature')}</th><th>{tt('AWS での実現', 'On AWS')}</th><th>{tt('状態', 'Status')}</th></tr></thead>
          <tbody>{list.map((x, i) => <tr key={i}>
            <td className="small nowrap"><span className={`role-dot r-${x.role}`} />{L(ROLE_NAME[x.role])}</td>
            <td>{L(x.need)}</td>
            <td className="small"><button className="link" onClick={() => enter(ROLE_PERSONA[x.role], x.screen)}>{x.screen}</button><div className="fid">{x.fids}</div></td>
            <td className="small">{L(x.aws)}</td>
            <td className="small">{x.state === 'demo' ? <span className="ok-text">{tt('デモ済', 'In demo')}</span> : x.state === 'decided' ? <><span className="ok-text">{tt('デモ済・決定済', 'In demo · decided')}</span><div className="muted">{x.note && L(x.note)}</div></> : <><span className="warn-text">{tt('デモ済・要決定', 'In demo · to decide')}</span><div className="muted">{x.note && L(x.note)}</div></>}</td>
          </tr>)}</tbody></table></div>
      </section>

      <section>
        <h2>{tt('機能群ごとの AWS での実現性', 'AWS feasibility by area')}</h2>
        <div className="scroll"><table>
          <thead><tr><th>{tt('機能群', 'Area')}</th><th>{tt('主な AWS サービス', 'Main AWS services')}</th><th>{tt('判定', 'Verdict')}</th><th>{tt('注意点', 'Watch-outs')}</th></tr></thead>
          <tbody>{FEAS.map((f, i) => <tr key={i}><td>{L(f.area)}</td><td className="small">{f.aws}</td><td className={`nowrap small feas-${f.level}`}>{lv[f.level]}</td><td className="small">{L(f.note)}</td></tr>)}</tbody></table></div>
      </section>

      <section>
        <h2>{tt('増減・調整のしかた', 'How features and settings change')}</h2>
        <p className="muted">{tt('「もっと足す」「やっぱり外す」「基準を変える」を前提に、変更の種類ごとに手段と担当を決めておきます。コードの変更が要るのは画面・連携の追加だけです。', 'Built for "add more", "take it out" and "change the rule": each kind of change has a mechanism and an owner. Only new screens and integrations need code.')}</p>
        <table>
          <thead><tr><th>{tt('変えたいもの', 'What changes')}</th><th>{tt('しくみ', 'Mechanism')}</th><th>{tt('誰が', 'Who')}</th></tr></thead>
          <tbody>{KNOBS.map((k, i) => <tr key={i}><td>{L(k.what)}</td><td className="small">{L(k.how)}</td><td className="small nowrap">{L(k.who)}</td></tr>)}</tbody></table>
        <p className="muted small">{tt('目安：設定・フラグの変更は即日、マスタ・権限の変更は管理者の操作のみ、画面1つの追加は小さなもので 0.5〜1 人月（設計・試験込み、仮置き）。', 'Rough guide: settings and flags same day; masters and permissions by admin only; one small new screen 0.5–1 person-month incl. design and test (placeholder).')}</p>
      </section>

      <section>
        <h2>{tt('決めること', 'To decide')}</h2>
        <ol className="plain decide-list">{decide.map((x, i) => <li key={i}><span className={`role-dot r-${x.role}`} /><b>{x.note && L(x.note)}</b> <span className="muted small">— {L(x.need)}</span></li>)}
          <li><b>{tt('デモナビのガイドを登場人物ごとに分けるか', 'Split the demo guide per character')}</b> <span className="muted small">— {tt('PoC のみ', 'PoC only')}</span></li>
          <li><b>{tt('保存期間・同時接続の想定・性能の閾値・費用の上限・運用責任者', 'Retention, concurrency, performance thresholds, budget cap, owner')}</b> <span className="muted small">— {tt('アーキテクチャの未決', 'Open architecture items')}</span></li>
        </ol>
        <h3>{tt('決まったこと', 'Decided')}</h3>
        <ul className="plain decide-list">{REQS.filter(x => x.state === 'decided').map((x, i) => <li key={i}><span className={`role-dot r-${x.role}`} /><b>{x.note && L(x.note).replace(/^決定：|^Decided: /, '')}</b> <span className="muted small">— {L(x.need)}</span></li>)}</ul>
      </section>
    </div>
  );
}
