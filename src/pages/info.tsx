import { useMemo, useState } from 'react';
import { useStore } from '../store';
import { useT } from '../i18n';
import { fmtDate, learners, userById } from '../logic';
import { PhaseTag } from '../components/ui';
import { Icon } from '../components/icons';
import { CATEGORIES, FEATURES, PHASE_LABEL, type Phase } from '../content/features';
import type { L, Role } from '../types';

/** Which demo persona opens a screen for each role. */
export const ROLE_PERSONA: Record<Role, string> = {
  learner: 'L001', instructor: 'T01', developer: 'D01', operator: 'O01', admin: 'A01', sales: 'S01', executive: 'E01',
};

export const ROLE_NAME: Record<Role, L> = {
  learner: { ja: '受講生', en: 'Learner' },
  instructor: { ja: '講師', en: 'Instructor' },
  developer: { ja: '教材開発', en: 'Content developer' },
  operator: { ja: '研修運用', en: 'Training operations' },
  admin: { ja: 'システム管理', en: 'System admin' },
  sales: { ja: '営業・キャリア支援', en: 'Sales & career' },
  executive: { ja: '経営', en: 'Executive' },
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
  { id: 'E01', href: '/overview', kanji: { ja: '経堂＝経営の座／治＝おさめる', en: 'Kyodo = seat of management / Osamu = to govern' }, does: { ja: '研修への投資を判断する執行役員。見たいのは「遅れが減ったか」「教材改訂が効いたか」の2点。', en: 'Executive deciding on training investment. Wants to know whether delays fell and whether revisions worked.' } },
  { id: 'L001', href: '/home', kanji: { ja: '睦月＝1月／学＝学ぶ', en: 'Mutsuki = January / Manabu = to learn' }, does: { ja: '1月生の新入社員。ネットワークの動画 03:25 がわからず演習で止まっている。質問し、報告書を出し、追加学習に取り組む。', en: 'January new hire, stuck at the exercise after the 03:25 video. Asks, submits a report, does extra learning.' } },
  { id: 'L051', href: '/home', kanji: { ja: '如月＝2月／芽衣＝芽吹く', en: 'Kisaragi = February / Mei = sprouting' }, does: { ja: '2月生の中途入社。改訂後の教材 v2 で学ぶ。1月生と同じ「開講7日目」で比べられる。', en: 'February mid-career hire on revised v2 — compared with January at the same day 7.' } },
  { id: 'T01', href: '/reviews', kanji: { ja: '師岡＝師（先生）／教＝教える', en: 'Morooka = teacher / Kyo = to teach' }, does: { ja: 'F1 の担当講師（L001–L025）。AIの下見を参考に報告書を承認・差し戻し、質問を教材開発へ回す。', en: 'F1 instructor for L001–L025. Approves or returns reports with the AI pre-check and forwards questions.' } },
  { id: 'T05', href: '/progress', kanji: { ja: '余所＝よそ／遠＝遠い', en: 'Yoso = elsewhere / Toru = far' }, does: { ja: 'F1 を担当していない講師。F1 の受講生の記録は見えない（権限の確認用）。', en: 'Teaches other trainings, so cannot see F1 learners (shows access control).' } },
  { id: 'D01', href: '/requests', kanji: { ja: '作田＝作る／創＝創る', en: 'Sakuta = make / Hajime = create' }, does: { ja: '教材開発者。質問をもとにしたAIの修正案を確認し、手を入れて新しい版を公開する。', en: 'Content developer. Reviews the AI revision built from questions, edits it and publishes a new version.' } },
  { id: 'O01', href: '/ops', kanji: { ja: '運野＝運用／回＝回す', en: 'Unno = operations / Mawaru = to run' }, does: { ja: '研修運用担当。遅れている受講生を見つけ、追加学習を一括で割り当て、CSVで報告する。', en: 'Training operations. Finds who is behind, assigns extra learning in bulk, reports by CSV.' } },
  { id: 'A01', href: '/users', kanji: { ja: '管谷＝管理／守＝守る', en: 'Sugaya = administration / Mamoru = to protect' }, does: { ja: 'システム管理者。ユーザー・権限・セキュリティ・バックアップを守る。', en: 'System admin. Guards users, permissions, security and backups.' } },
  { id: 'S01', href: '/sales', kanji: { ja: '営田＝営業／結＝結ぶ', en: 'Eida = sales / Yui = to connect' }, does: { ja: '営業・キャリアアドバイザー。担当組織の研修履歴を、社内用と顧客向けに分けて出す。', en: 'Sales and career adviser. Produces training records for their accounts, internal and client-facing.' } },
];

const STORY: { date: string; who: string; text: L }[] = [
  { date: '2027-01-05', who: 'O01', text: { ja: 'F1 1月生 50名が開講。全7科目・13項目、教材は v1。', en: 'F1 January cohort (50) starts: 7 subjects, 13 items, content v1.' } },
  { date: '2027-01-20', who: 'L001', text: { ja: '睦月さんが動画 03:25 でつまずく。1月生の2割近くが同じ箇所で止まっている。', en: 'Mutsuki gets stuck at 03:25. Nearly a fifth of the cohort stalls at the same spot.' } },
  { date: '2027-02-01', who: 'L001', text: { ja: '【今日】質問を送り、テストを受け、報告書PDFを提出。AIが下見して評価（S〜E）をつける。', en: '[Today] Asks a question, takes the test, submits a report PDF. AI pre-checks and grades it (S–E).' } },
  { date: '2027-02-01', who: 'T01', text: { ja: '師岡講師が差し戻し → 再提出を承認。質問は教材開発へ回す。', en: 'Morooka returns the report, then approves the resubmission and forwards the question.' } },
  { date: '2027-02-01', who: 'D01', text: { ja: '作田さんがAIの修正案を直して v2 を公開。質問した本人に「反映しました」と届く。', en: 'Sakuta edits the AI proposal and publishes v2. The learner who asked is notified.' } },
  { date: '2027-02-01', who: 'O01', text: { ja: '運野さんが遅れている8名に追加学習を割り当てる。講師確認待ちは遅れに数えない。', en: 'Unno assigns extra learning to the 8 who are behind. Waiting for review does not count as delay.' } },
  { date: '2027-02-08', who: 'L051', text: { ja: 'F1 2月生 50名が開講。最初から v2 で学ぶ。', en: 'February cohort (50) starts directly on v2.' } },
  { date: '2027-02-15', who: 'E01', text: { ja: '2月生の7日目。経堂さんが1月生の7日目と比べ、改訂の効果を確かめる。', en: 'Day 7 for February. Kyodo compares it with January\'s day 7 to see whether the revision worked.' } },
];

export function Welcome({ onStartTour }: { onStartTour: () => void }) {
  const { state: s } = useStore();
  const { L, tt, lang } = useT();
  const enter = useEnter();
  const count = (n: number) => n.toLocaleString();
  const entities: { name: L; n?: number; note: L }[] = [
    { name: { ja: '研修', en: 'Training' }, n: 1, note: { ja: 'F1 IT基礎。研修マスターと開講回は別に持つ', en: 'F1 IT basics. Masters and cohorts are kept apart' } },
    { name: { ja: '開講回', en: 'Cohort' }, n: s.cohorts.length, note: { ja: '1月生・2月生。開講回ごとに教材の版を固定', en: 'Jan and Feb. Each cohort pins a content version' } },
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
    { name: { ja: '資格・キャリアパス', en: 'Certifications & career paths' }, note: { ja: '資格の証明書承認、AIランク、スキルマップ（2次開発）', en: 'Certificate approval, AI rank, skill map (phase 2)' } },
    { name: { ja: '操作履歴', en: 'Audit log' }, n: s.audit.length, note: { ja: '承認・出力・例外・訂正を誰がいつ行ったか', en: 'Who approved, exported, granted or corrected what, and when' } },
  ];
  return (
    <div className="welcome">
      <section className="intro">
        <p className="eyebrow">{tt('社内研修 LMS ／ 操作デモ', 'Corporate training LMS / interactive demo')}</p>
        <h1>{tt('研修の遅れと、教材の古さを、受講の記録から直していく LMS', 'An LMS that fixes training delays and stale content from what learners actually do')}</h1>
        <p className="lead">{tt('受講生の質問が教材の改訂につながり、改訂の効果を次の開講回で確かめる。その一連の流れを、7つの役割を切り替えながら操作できます。', 'Learner questions drive content revisions, and the next cohort shows whether they worked. Walk through it by switching between seven roles.')}</p>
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
        <p className="hier">{[tt('研修', 'Training'), tt('開講回', 'Cohort'), tt('学習項目', 'Item'), tt('教材', 'Material'), tt('版', 'Version'), tt('章', 'Chapter'), tt('要素（テキスト・動画・PDF・HTML・テスト・課題・アンケート）', 'Element (text, video, PDF, HTML, test, assignment, survey)')].map((x, i, a) => <span key={i}>{x}{i < a.length - 1 && <Icon name="arrow" size={12} />}</span>)}</p>
        <table className="entities">
          <thead><tr><th>{tt('対象', 'Entity')}</th><th className="num">{tt('デモ件数', 'In demo')}</th><th>{tt('ポイント', 'Notes')}</th></tr></thead>
          <tbody>{entities.map((e, i) => <tr key={i}><td>{L(e.name)}</td><td className="num">{e.n === undefined ? '—' : count(e.n)}</td><td className="small">{L(e.note)}</td></tr>)}</tbody>
        </table>
      </section>

      <section className="cols2">
        <div>
          <h2>{tt('デモの見方', 'How to use the demo')}</h2>
          <ol className="plain">
            <li>{tt('右上で人物を切り替えると、その人の権限で画面が変わります。背景と色も役割ごとに変わります。', 'Switch person at the top right; screens follow that person\'s permissions. Colours change by role.')}</li>
            <li>{tt('操作した内容はこのブラウザの中だけに保存され、人物を切り替えても引き継がれます。', 'Everything you do is saved only in this browser and carries over between people.')}</li>
            <li>{tt('各画面の上に、その画面で見られる機能の番号と段階（初期・本番候補・2次開発・高度化）を表示しています。', 'Each screen header lists the feature IDs it demonstrates and their phase.')}</li>
            <li>{tt('右上の ↺ で最初の状態に戻せます。', 'Reset with ↺ at the top right.')}</li>
          </ol>
        </div>
        <div>
          <h2>{tt('関連ページ', 'Related pages')}</h2>
          <ul className="links">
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
        <p className="muted">{tt('本番を想定した AWS の論理構成（台帳 L01〜L15）。サーバーを常時動かさない構成を基本にして、使った分だけ費用がかかるようにしています。', 'Logical AWS design for production (register layers L01–L15). Mostly serverless, so cost follows usage.')}</p></header>

      <section className="arch" aria-label={tt('構成図', 'Diagram')}>
        <div className="arch-col"><p className="arch-h">{tt('利用者', 'Users')}</p>
          <div className="abox g-user"><b>{tt('ブラウザ・スマホ（PWA）', 'Browser / phone (PWA)')}</b><span className="small">{tt('受講生・講師・運用・管理・経営', 'All roles')}</span></div>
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
          </ul>
          <p className="muted small">{tt('未決：保存期間、権限表の確定、同時接続の想定、性能の閾値、費用の上限、運用責任者。', 'Open: retention, final permission table, concurrency, performance thresholds, budget cap, owner.')}</p>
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
];

const BUILD: { phase: Phase; pm: number; scope: L }[] = [
  { phase: 'P0', pm: 15, scope: { ja: '受講・テスト・PDF提出・講師承認・質問→教材改訂・追加学習・権限・CSV・監査・AWS基盤', en: 'Learning, tests, PDF submission, approval, question → revision, extra learning, permissions, CSV, audit, AWS base' } },
  { phase: 'P1', pm: 10, scope: { ja: '応募・開講回・出欠・アンケート・資格集計・暗号化・バックアップ・監視・負荷試験・移行', en: 'Applications, cohorts, attendance, surveys, certifications, encryption, backup, monitoring, load test, migration' } },
  { phase: 'P2', pm: 18, scope: { ja: '問題バンク・予約公開・学習計画・検索・AIチューター・ロールプレイ・ポートフォリオ・通知連携・SCORM/LTI', en: 'Question bank, scheduled publishing, plans, search, AI tutor, role-play, portfolio, notifications, SCORM/LTI' } },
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
            <tr><td>{tt('研修運用（割当・集計・応募対応）', 'Training ops (assignment, reports, applications)')}</td><td className="num">{tt('既存業務の置き換え', 'Replaces current work')}</td></tr>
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
