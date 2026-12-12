import { rubricFor, spread } from './rubric';
import type {
  L, Attempt, Cohort, EarlyStats, Item, ItemProgress, Material, State, Submission, Test, User,
} from './types';

/** All people, scores and records below are fictional. */

export const SCHEMA = 6;
export const DEMO_TODAY = '2027-02-01';
export const DEMO_LATER = '2027-02-15'; // "7 days after the Feb cohort started"
export const MAIN_LEARNER = 'L001';

const SURNAMES: [string, string][] = [
  ['青木', 'Aoki'], ['石田', 'Ishida'], ['上野', 'Ueno'], ['江口', 'Eguchi'], ['大西', 'Onishi'],
  ['川村', 'Kawamura'], ['木下', 'Kinoshita'], ['久保', 'Kubo'], ['小島', 'Kojima'], ['坂本', 'Sakamoto'],
  ['杉山', 'Sugiyama'], ['関', 'Seki'], ['高野', 'Takano'], ['千葉', 'Chiba'], ['土屋', 'Tsuchiya'],
  ['永井', 'Nagai'], ['西村', 'Nishimura'], ['野口', 'Noguchi'], ['服部', 'Hattori'], ['平田', 'Hirata'],
  ['藤原', 'Fujiwara'], ['堀', 'Hori'], ['松尾', 'Matsuo'], ['三浦', 'Miura'], ['村上', 'Murakami'],
];
const GIVEN: [string, string][] = [
  ['陽菜', 'Hina'], ['悠真', 'Yuma'], ['結衣', 'Yui'], ['蓮', 'Ren'], ['美咲', 'Misaki'],
  ['大和', 'Yamato'], ['葵', 'Aoi'], ['湊', 'Minato'], ['凛', 'Rin'], ['颯太', 'Sota'],
  ['紗希', 'Saki'], ['陸', 'Riku'], ['杏', 'An'], ['樹', 'Itsuki'], ['芽依', 'Mei'],
  ['奏', 'Kanade'], ['花', 'Hana'], ['航', 'Wataru'], ['詩', 'Uta'], ['拓海', 'Takumi'],
];

const name = (i: number) => {
  const s = SURNAMES[i % SURNAMES.length];
  const g = GIVEN[(i * 7 + Math.floor(i / SURNAMES.length)) % GIVEN.length];
  return { ja: `${s[0]} ${g[0]}`, en: `${g[1]} ${s[1]}` };
};

const pad = (n: number, w = 3) => String(n).padStart(w, '0');

// ---------------------------------------------------------------- content

const VIDEO_SEGMENTS = [
  { from: 0, text: { ja: 'ネットワークとは：機器どうしをつないで情報をやり取りする仕組み', en: 'What is a network: a way for devices to exchange information' } },
  { from: 60, text: { ja: 'IPアドレス：通信先を識別する番号', en: 'IP address: a number that identifies where to send data' } },
  { from: 130, text: { ja: 'ポートとプロトコル：どのサービスと、どんな約束で話すか', en: 'Ports and protocols: which service, and which rules to talk by' } },
  { from: 205, text: { ja: '疎通確認：ping で相手に届くかを確かめ、結果を記録しましょう', en: 'Connectivity check: use ping to see if the host is reachable, and record the result' } },
  { from: 250, text: { ja: 'まとめ：次の章で疎通確認を実際に試します', en: 'Summary: try a connectivity check in the next chapter' } },
];

const PING_HTML = `<!doctype html><html><head><meta charset="utf-8"><style>
body{font:14px/1.5 system-ui,sans-serif;margin:0;padding:12px;background:#0f172a;color:#e2e8f0}
input,button{font:inherit;padding:6px 10px;border-radius:6px;border:1px solid #334155;background:#1e293b;color:#e2e8f0}
button{background:#f97316;border-color:#f97316;color:#111;font-weight:600;cursor:pointer}
pre{background:#020617;padding:10px;border-radius:6px;min-height:90px;white-space:pre-wrap;margin:10px 0 0}
</style></head><body>
<div>ping <input id="h" value="192.0.2.10" aria-label="host"> <button id="b">Run</button> <button id="x" style="background:#334155;color:#e2e8f0;border-color:#334155">Fail case</button></div>
<pre id="o">$ </pre>
<script>
const o=document.getElementById('o'),h=document.getElementById('h');
function run(ok){o.textContent='$ ping -c 3 '+h.value+'\\n';let i=0;const t=setInterval(()=>{i++;
o.textContent+= ok?('64 bytes from '+h.value+': icmp_seq='+i+' ttl=64 time='+(10+i*3)+'.2 ms\\n'):('Request timeout for icmp_seq '+i+'\\n');
if(i===3){clearInterval(t);o.textContent+= ok?'--- 3 packets transmitted, 3 received, 0% packet loss ---':'--- 3 packets transmitted, 0 received, 100% packet loss ---';}},400);}
document.getElementById('b').onclick=()=>run(true);document.getElementById('x').onclick=()=>run(false);
</script></body></html>`;

const DRILL_HTML = `<!doctype html><html><head><meta charset="utf-8"><style>
body{font:14px/1.6 system-ui,sans-serif;margin:0;padding:12px;color:#1e293b}
label{display:block;padding:6px 8px;border:1px solid #e2e8f0;border-radius:6px;margin:6px 0;cursor:pointer}
.ok{color:#15803d;font-weight:600}
</style></head><body>
<b>Checklist / チェックリスト</b>
<label><input type="checkbox"> 確認対象（ホスト名・IP） / Target host and IP</label>
<label><input type="checkbox"> 実行したコマンドと日時 / Command and time</label>
<label><input type="checkbox"> 結果（応答・損失率） / Result (replies, loss)</label>
<label><input type="checkbox"> 失敗時のエラーと次の確認先 / On failure: error and next step</label>
<p id="m"></p>
<script>
const b=[...document.querySelectorAll('input')],m=document.getElementById('m');
b.forEach(x=>x.onchange=()=>{m.innerHTML=b.every(y=>y.checked)?'<span class="ok">✓ All set / すべて確認しました</span>':''});
</script></body></html>`;

export const DRILL = { html: DRILL_HTML };

const PUB = '2026-12-20T09:00:00';
const txt = (id: string, ja: string, en: string) => ({ id, type: 'text' as const, title: { ja: '本文', en: 'Reading' }, body: { ja, en } });
const pdf = (id: string, tj: string, te: string, ja: string, en: string) => ({ id, type: 'pdf' as const, title: { ja: tj, en: te }, body: { ja, en } });
const mat = (id: string, subject: [string, string], title: [string, string], chapters: Material['versions'][number]['chapters']): Material => ({
  id, subject: { ja: subject[0], en: subject[1] }, title: { ja: title[0], en: title[1] },
  versions: [{ version: 1, publishedAt: PUB, publishedBy: 'D01', note: { ja: '初版', en: 'First edition' }, chapters }],
});

function materials(): Material[] {
  const at = '2026-12-20T09:00:00';
  return [
    {
      id: 'MAT-000101',
      subject: { ja: 'IT基礎', en: 'IT Basics' },
      title: { ja: 'コンピュータの基本', en: 'Computer Basics' },
      versions: [{
        version: 1, publishedAt: at, publishedBy: 'D01', note: { ja: '初版', en: 'First edition' },
        chapters: [{
          id: 'ch1', title: { ja: 'ハードウェアとソフトウェア', en: 'Hardware and software' },
          elements: [
            { id: 'e101-1', type: 'text', title: { ja: '本文', en: 'Reading' }, body: {
              ja: 'コンピュータは、目に見える機器（ハードウェア）と、その上で動く命令の集まり（ソフトウェア）でできています。\n業務では、OS・ミドルウェア・アプリケーションの役割の違いを押さえると、障害の切り分けが速くなります。',
              en: 'A computer is made of physical devices (hardware) and the instructions that run on them (software).\nAt work, knowing the roles of the OS, middleware and applications makes troubleshooting much faster.' } },
            { id: 'e101-2', type: 'link', title: { ja: '参考：用語集（架空サイト）', en: 'Reference: glossary (fictional site)' }, url: 'https://example.com/glossary' },
          ],
        }, {
          id: 'ch2', title: { ja: 'OS とファイル', en: 'Operating systems and files' },
          elements: [
            txt('e101-3', 'OS は、アプリとハードウェアの間に立って、メモリ・ファイル・プロセスを管理します。\nファイルはディレクトリ（フォルダ）の木構造で管理され、パスで場所を表します。', 'The OS sits between apps and hardware and manages memory, files and processes.\nFiles live in a tree of directories (folders); a path describes where a file is.'),
            pdf('e101-4', 'パスの書き方.pdf（デモ）', 'Writing paths.pdf (demo)', '絶対パス：/home/user/report.txt\n相対パス：./report.txt\nWindows：C:\\Users\\user\\report.txt', 'Absolute: /home/user/report.txt\nRelative: ./report.txt\nWindows: C:\\Users\\user\\report.txt'),
          ],
        }],
      }],
    },
    {
      id: 'MAT-000123',
      subject: { ja: 'ネットワーク', en: 'Networking' },
      title: { ja: 'ネットワークのしくみ', en: 'How Networks Work' },
      versions: [{
        version: 1, publishedAt: at, publishedBy: 'D01', note: { ja: '初版', en: 'First edition' },
        chapters: [
          {
            id: 'ch1', title: { ja: '通信の基本', en: 'Communication basics' },
            elements: [
              { id: 'e123-1', type: 'text', title: { ja: '本文', en: 'Reading' }, body: {
                ja: 'ネットワークは、複数の機器を接続して情報をやり取りする仕組みです。IPアドレスは通信先を識別するために利用します。\n実務では、接続できない原因を切り分ける際に IPアドレスや接続状態を確認します。',
                en: 'A network connects devices so they can exchange information. An IP address identifies where data should go.\nAt work, you check IP addresses and connection status to find out why something cannot connect.' } },
              { id: 'e123-2', type: 'video', title: { ja: '動画：ネットワーク基礎', en: 'Video: Network fundamentals' }, durationSec: 260, segments: VIDEO_SEGMENTS },
            ],
          },
          {
            id: 'ch2', title: { ja: '疎通確認（演習）', en: 'Connectivity check (exercise)' },
            elements: [
              { id: 'e123-3', type: 'text', title: { ja: '手順', en: 'Steps' }, body: {
                ja: '下の演習で ping を実行し、疎通を確認してください。確認したら結果を記録してください。',
                en: 'Run ping in the exercise below to check connectivity. Then record the result.' } },
              { id: 'e123-4', type: 'html', title: { ja: '演習：ping シミュレーター（HTML埋め込み）', en: 'Exercise: ping simulator (embedded HTML)' }, html: PING_HTML },
              { id: 'e123-5', type: 'assignment', title: { ja: '課題：疎通確認の報告書', en: 'Assignment: connectivity report' }, refId: 'F1-P01' },
            ],
          },
          {
            id: 'ch3', title: { ja: '確認テスト', en: 'Check test' },
            elements: [{ id: 'e123-6', type: 'test', title: { ja: 'F1 確認テスト', en: 'F1 check test' }, refId: 'F1-T01' }],
          },
        ],
      }],
    },
    {
      id: 'MAT-000140',
      subject: { ja: 'セキュリティ', en: 'Security' },
      title: { ja: '情報セキュリティの基本', en: 'Information Security Basics' },
      versions: [{
        version: 1, publishedAt: at, publishedBy: 'D01', note: { ja: '初版', en: 'First edition' },
        chapters: [{
          id: 'ch1', title: { ja: 'パスワードと情報の扱い', en: 'Passwords and handling information' },
          elements: [
            { id: 'e140-1', type: 'text', title: { ja: '本文', en: 'Reading' }, body: {
              ja: 'パスワードは使い回さず、多要素認証を使います。社外に出してよい情報かどうか、送る前に確認しましょう。',
              en: 'Never reuse passwords, and use multi-factor authentication. Before sending information outside, check whether it may leave the company.' } },
            { id: 'e140-2', type: 'pdf', title: { ja: '情報取扱ガイド.pdf（デモ）', en: 'Information handling guide.pdf (demo)' }, body: {
              ja: '1. 機密区分：公開／社内／機密\n2. 社外送信の前に宛先と区分を確認\n3. 迷ったら上長に相談',
              en: '1. Classes: public / internal / confidential\n2. Check recipient and class before sending outside\n3. When unsure, ask your manager' } },
            { id: 'e140-3', type: 'survey', title: { ja: 'アンケート', en: 'Survey' }, body: { ja: 'この章は分かりやすかったですか？', en: 'Was this chapter easy to understand?' } },
          ],
        }, {
          id: 'ch2', title: { ja: '不審なメールを見分ける', en: 'Spotting suspicious email' },
          elements: [
            txt('e140-4', '送信元のドメイン、急がせる文面、添付ファイルやリンクの行き先を確認します。\n開いてしまったら、隠さずすぐに情報システム窓口へ連絡します。', 'Check the sender domain, urgent wording, and where attachments and links lead.\nIf you opened one, report it to the IT desk right away — never hide it.'),
            pdf('e140-5', '見分け方チェックリスト.pdf（デモ）', 'Checklist.pdf (demo)', '□ 送信元ドメインは正しいか\n□ 期限で急がせていないか\n□ リンク先のURLは想定どおりか', '□ Is the sender domain correct?\n□ Is it rushing you with a deadline?\n□ Does the link go where you expect?'),
          ],
        }],
      }],
    },
    mat('MAT-000130', ['Linux', 'Linux'], ['Linux の基本操作', 'Linux Fundamentals'], [
      { id: 'ch1', title: { ja: 'コマンドの基本', en: 'Basic commands' }, elements: [
        txt('e130-1', 'ls で一覧、cd で移動、cat で中身の表示。まずはこの3つで、サーバーの中を「見る」ことから始めます。', 'ls lists, cd moves, cat shows contents. Start by just looking around a server with these three.'),
        pdf('e130-2', 'よく使うコマンド表.pdf（デモ）', 'Command sheet.pdf (demo)', 'ls -l  詳細表示\ncd /var/log  移動\ncat file  表示\ntail -f file  追記を見続ける', 'ls -l  long listing\ncd /var/log  change dir\ncat file  show\ntail -f file  follow appends'),
      ] },
      { id: 'ch2', title: { ja: '権限とプロセス', en: 'Permissions and processes' }, elements: [
        txt('e130-3', 'ファイルには所有者・グループ・その他の3つの権限があります（rwx）。\nps や top で動いているプロセスを確認し、systemctl でサービスを起動・停止します。', 'Files have owner, group and other permissions (rwx).\nUse ps or top to see running processes and systemctl to start or stop services.'),
      ] },
    ]),
    mat('MAT-000150', ['データベース', 'Databases'], ['SQL 入門', 'Introduction to SQL'], [
      { id: 'ch1', title: { ja: 'SELECT で読む', en: 'Reading with SELECT' }, elements: [
        txt('e150-1', 'SELECT 列 FROM 表 WHERE 条件 で、必要な行だけを取り出します。\n本番のデータを触るときは、まず件数（COUNT）を確かめる習慣をつけましょう。', 'SELECT columns FROM table WHERE condition fetches just the rows you need.\nWhen touching production data, check the count (COUNT) first.'),
        pdf('e150-2', 'SQL 早見表.pdf（デモ）', 'SQL cheat sheet.pdf (demo)', 'SELECT name FROM users WHERE dept = \'infra\';\nSELECT COUNT(*) FROM orders;', 'SELECT name FROM users WHERE dept = \'infra\';\nSELECT COUNT(*) FROM orders;'),
      ] },
    ]),
    mat('MAT-000160', ['クラウド', 'Cloud'], ['クラウドの基本', 'Cloud Fundamentals'], [
      { id: 'ch1', title: { ja: 'クラウドで何が変わるか', en: 'What the cloud changes' }, elements: [
        txt('e160-1', 'サーバーを買わずに、必要な分だけ借りて使うのがクラウドです。\n責任共有モデル：建物や機器はクラウド事業者、設定やデータは利用者の責任です。', 'The cloud lets you rent what you need instead of buying servers.\nShared responsibility: the provider runs buildings and hardware; you own configuration and data.'),
        { id: 'e160-2', type: 'video', title: { ja: '動画：クラウドの3つのかたち', en: 'Video: three service models' }, durationSec: 180, segments: [
          { from: 0, text: { ja: 'IaaS：仮想サーバーを借りる', en: 'IaaS: rent virtual servers' } },
          { from: 60, text: { ja: 'PaaS：実行環境を借りる', en: 'PaaS: rent a runtime' } },
          { from: 120, text: { ja: 'SaaS：完成したサービスを使う', en: 'SaaS: use a finished service' } },
        ] },
      ] },
    ]),
    mat('MAT-000170', ['ビジネス基礎', 'Business basics'], ['報告・連絡・相談', 'Reporting and escalation'], [
      { id: 'ch1', title: { ja: '結論から伝える', en: 'Lead with the conclusion' }, elements: [
        txt('e170-1', '報告は「結論 → 理由 → 次の行動」の順に。障害時は、わかっていること・わかっていないこと・次の報告時刻を伝えます。', 'Report as conclusion → reason → next action. During an incident, say what you know, what you don\'t, and when you will update next.'),
        { id: 'e170-2', type: 'survey', title: { ja: 'アンケート', en: 'Survey' }, body: { ja: 'F1 研修全体の満足度は？', en: 'How satisfied are you with F1 overall?' } },
      ] },
    ]),
  ];
}

function tests(): Test[] {
  const q = (id: string, ja: string, en: string, cj: string[], ce: string[], answer: number, xj: string, xe: string) => ({
    id, text: { ja, en }, choices: cj.map((c, i) => ({ ja: c, en: ce[i] })), answer, explanation: { ja: xj, en: xe },
    ref: { materialId: 'MAT-000123', chapterId: id === 'q5' || id === 'q4' ? 'ch2' : 'ch1' },
  });
  return [{
    id: 'F1-T01', title: { ja: 'F1 確認テスト', en: 'F1 check test' }, passScore: 70, maxAttempts: 2, timeLimitSec: 600,
    questions: [
      q('q1', 'IPアドレスの主な役割は？', 'What is the main role of an IP address?',
        ['画面の明るさを調整する', '通信先を識別する', '電源を管理する', 'ファイルを圧縮する'],
        ['Adjust screen brightness', 'Identify the destination', 'Manage power', 'Compress files'], 1,
        'IPアドレスはネットワーク上の通信先を識別します。', 'An IP address identifies a destination on the network.'),
      q('q2', 'ping で主に確認できることは？', 'What does ping mainly check?',
        ['相手に届くか（疎通）', 'ディスク容量', 'CPU温度', 'パスワードの強度'],
        ['Whether the host is reachable', 'Disk space', 'CPU temperature', 'Password strength'], 0,
        'ping は ICMP で応答があるかを確かめます。', 'ping checks whether the host replies over ICMP.'),
      q('q3', 'Webサーバーへの通信でよく使われるポートは？', 'Which port is commonly used for web servers?',
        ['22', '25', '443', '3306'], ['22', '25', '443', '3306'], 2,
        '443 は HTTPS で使われます。', 'Port 443 is used for HTTPS.'),
      q('q4', '「100% packet loss」が示すのは？', 'What does "100% packet loss" mean?',
        ['すべて応答あり', '応答が1つもない', '半分だけ応答', '通信が暗号化された'],
        ['All replies received', 'No replies at all', 'Half the replies', 'Traffic was encrypted'], 1,
        '送ったパケットにまったく応答がない状態です。', 'None of the packets got a reply.'),
      q('q5', '疎通確認の報告に必ず含めるべきものは？', 'What must a connectivity report include?',
        ['自分の感想だけ', '確認対象・手順・結果', '使ったPCの値段', '天気'],
        ['Only your impressions', 'Target, steps and result', 'Price of the PC', 'The weather'], 1,
        '第三者が再現・判断できる情報を書きます。', 'Write what lets someone else reproduce and judge it.'),
    ],
  }];
}

function items(): Item[] {
  return [
    { id: 'I01', kind: 'chapter', materialId: 'MAT-000101', chapterId: 'ch1', title: { ja: 'コンピュータの基本', en: 'Computer basics' }, standardDay: 2 },
    { id: 'I07', kind: 'chapter', materialId: 'MAT-000101', chapterId: 'ch2', title: { ja: 'OS とファイル', en: 'Operating systems and files' }, standardDay: 3 },
    { id: 'I02', kind: 'chapter', materialId: 'MAT-000123', chapterId: 'ch1', title: { ja: '通信の基本（動画）', en: 'Communication basics (video)' }, standardDay: 6 },
    { id: 'I03', kind: 'chapter', materialId: 'MAT-000123', chapterId: 'ch2', title: { ja: '疎通確認（演習）', en: 'Connectivity check (exercise)' }, standardDay: 10 },
    { id: 'I04', kind: 'assignment', refId: 'F1-P01', materialId: 'MAT-000123', chapterId: 'ch2', title: { ja: '課題：疎通確認の報告書', en: 'Assignment: connectivity report' }, standardDay: 14 },
    { id: 'I05', kind: 'test', refId: 'F1-T01', materialId: 'MAT-000123', chapterId: 'ch3', title: { ja: 'F1 確認テスト', en: 'F1 check test' }, standardDay: 18 },
    { id: 'I06', kind: 'chapter', materialId: 'MAT-000140', chapterId: 'ch1', title: { ja: '情報セキュリティの基本', en: 'Information security basics' }, standardDay: 22 },
    { id: 'I08', kind: 'chapter', materialId: 'MAT-000140', chapterId: 'ch2', title: { ja: '不審なメールを見分ける', en: 'Spotting suspicious email' }, standardDay: 24 },
    { id: 'I09', kind: 'chapter', materialId: 'MAT-000130', chapterId: 'ch1', title: { ja: 'Linux コマンドの基本', en: 'Linux basic commands' }, standardDay: 28 },
    { id: 'I10', kind: 'chapter', materialId: 'MAT-000130', chapterId: 'ch2', title: { ja: '権限とプロセス', en: 'Permissions and processes' }, standardDay: 31 },
    { id: 'I11', kind: 'chapter', materialId: 'MAT-000150', chapterId: 'ch1', title: { ja: 'SQL：SELECT で読む', en: 'SQL: reading with SELECT' }, standardDay: 34 },
    { id: 'I12', kind: 'chapter', materialId: 'MAT-000160', chapterId: 'ch1', title: { ja: 'クラウドで何が変わるか', en: 'What the cloud changes' }, standardDay: 37 },
    { id: 'I13', kind: 'chapter', materialId: 'MAT-000170', chapterId: 'ch1', title: { ja: '報告・連絡・相談', en: 'Reporting and escalation' }, standardDay: 40 },
  ];
}

// deterministic pseudo random
function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; };
}

const ORDER = ['I01', 'I07', 'I02', 'I03', 'I04', 'I05', 'I06', 'I08', 'I09', 'I10', 'I11', 'I12', 'I13'];

/**
 * Jan cohort profile on 2027-02-01 (elapsed day 27):
 *  - 29 on schedule (studying Linux, standard day 28); 9 of them already finished all 13 items
 *  - 6 waiting for instructor review of the report (not counted as delay)
 *  - 8 stuck at the exercise I03 (incl. the main learner L001)
 *  - 4 stuck at the test, 3 stuck at the security chapter
 */
function janProfile(i: number): { upTo: number; stuckStatus?: 'not_started' | 'in_progress'; awaiting?: boolean } {
  if (i === 1) return { upTo: 3, stuckStatus: 'in_progress' };
  if ([2, 9, 14, 30, 37, 44, 48].includes(i)) return { upTo: 3, stuckStatus: i % 2 ? 'not_started' : 'in_progress' };
  if ([5, 11, 19, 27, 33, 41].includes(i)) return { upTo: 4, awaiting: true };
  if ([7, 22, 35, 46].includes(i)) return { upTo: 5, stuckStatus: 'in_progress' };
  if ([17, 28, 40].includes(i)) return { upTo: 6, stuckStatus: 'not_started' };
  if ([3, 8, 13, 18, 23, 29, 34, 39, 45].includes(i)) return { upTo: ORDER.length };
  return { upTo: 8, stuckStatus: 'in_progress' };
}

const KEY_LEARNERS: Record<string, { name: L; title: L }> = {
  L001: { name: { ja: '睦月 学', en: 'Manabu Mutsuki' }, title: { ja: '受講生・新入社員（1月生）', en: 'Learner, new hire (Jan)' } },
  L051: { name: { ja: '如月 芽衣', en: 'Mei Kisaragi' }, title: { ja: '受講生・中途入社（2月生）', en: 'Learner, mid-career hire (Feb)' } },
};

export function createSeed(): State {
  const r = rng(20270201);
  const cohorts: Cohort[] = [
    { id: 'C2701', name: { ja: 'F1 2027年1月生', en: 'F1 Jan 2027 cohort' }, start: '2027-01-05', materialVersion: 1 },
    { id: 'C2702', name: { ja: 'F1 2027年2月生', en: 'F1 Feb 2027 cohort' }, start: '2027-02-08', materialVersion: 2 },
  ];
  const users: User[] = [];
  const instructorOf: Record<string, string> = {};
  const progress: State['progress'] = {};
  const early: Record<string, EarlyStats> = {};
  const attempts: Attempt[] = [];
  const submissions: Submission[] = [];

  for (let n = 1; n <= 100; n++) {
    const id = `L${pad(n)}`;
    const jan = n <= 50;
    const special = KEY_LEARNERS[id];
    users.push({ id, name: special?.name ?? name(n - 1), title: special?.title ?? (jan ? { ja: '受講生（1月生）', en: 'Learner (Jan)' } : { ja: '受講生（2月生）', en: 'Learner (Feb)' }),
      dept: { ja: ['インフラ事業部', 'アプリ開発部', 'クラウド推進室', 'サポート部'][n % 4], en: ['Infrastructure', 'App Development', 'Cloud Office', 'Support'][n % 4] },
      role: 'learner', cohortId: jan ? 'C2701' : 'C2702' });
    instructorOf[id] = jan ? (n <= 25 ? 'T01' : 'T02') : (n <= 75 ? 'T03' : 'T04');
    const p: Record<string, ItemProgress> = {};
    if (jan) {
      const prof = janProfile(n);
      const its = items();
      ORDER.forEach((itemId, idx) => {
        const std = its.find(x => x.id === itemId)!.standardDay;
        if (idx < prof.upTo) {
          p[itemId] = { status: 'done', doneDay: Math.min(26, Math.max(1, std - 1 + Math.floor(r() * 4))), version: 1 };
        } else if (idx === prof.upTo && prof.awaiting) {
          p[itemId] = { status: 'awaiting_review' };
        } else if (idx === prof.upTo && prof.stuckStatus) {
          p[itemId] = { status: prof.stuckStatus };
        } else {
          p[itemId] = { status: 'not_started' };
        }
      });
      // early stats (first 7 days, material v1): 20/50 asked at 03:25, 15/50 had not finished the video chapter
      early[id] = {
        askedAtVideoDay: n % 5 === 0 || n % 5 === 3 ? 3 + (n % 5) : undefined,
        videoChapterDoneDay: n % 10 < 3 ? 9 + (n % 3) : 4 + (n % 3),
      };
    } else {
      // Feb cohort state at elapsed day 7 (learned with v2); only visible after the cohort starts
      const k = n - 50;
      ORDER.forEach(itemId => {
        if (itemId === 'I01') p[itemId] = { status: k % 25 === 0 ? 'in_progress' : 'done', doneDay: 1 + (k % 2), version: 1 };
        else if (itemId === 'I07') p[itemId] = k % 25 === 0 ? { status: 'not_started' } : { status: 'done', doneDay: 2 + (k % 3), version: 1 };
        else if (itemId === 'I02') p[itemId] = k % 25 === 0 || k % 9 === 0 ? { status: 'in_progress' } : { status: 'done', doneDay: 5 + (k % 2), version: 2 };
        else if (itemId === 'I03') p[itemId] = { status: k % 3 === 0 ? 'in_progress' : 'not_started' };
        else p[itemId] = { status: 'not_started' };
        if (p[itemId].status !== 'done') delete p[itemId].doneDay;
      });
      // 4/50 asked at 03:25, 6/50 had not finished the video chapter by day 7
      early[id] = {
        askedAtVideoDay: k % 12 === 0 ? 4 : undefined,
        videoChapterDoneDay: k % 25 === 0 || k % 9 === 0 ? undefined : 5 + (k % 2),
      };
    }
    progress[id] = p;
  }

  // seeded test attempts & report submissions for the Jan cohort
  let sub = 100;
  for (const u of users.filter(x => x.cohortId === 'C2701')) {
    const p = progress[u.id];
    if (p.I05.status === 'done') {
      const first = 50 + Math.floor(r() * 50);
      const scores = first >= 70 ? [Math.round(first / 20) * 20 || 80] : [Math.round(first / 20) * 20, 80 + (r() > 0.5 ? 20 : 0)];
      scores.forEach((s, k) => attempts.push({
        id: `AT-${u.id}-${k + 1}`, testId: 'F1-T01', userId: u.id, status: 'submitted',
        startedAt: `2027-01-2${k + 1}T10:00:00`, submittedAt: `2027-01-2${k + 1}T10:0${4 + k}:00`,
        answers: [], current: 0, elapsedSec: 240 + Math.floor(r() * 300), score: s, passed: s >= 70, materialVersion: 1,
      }));
    }
    if (p.I04.status === 'done' || p.I04.status === 'awaiting_review') {
      const pct = 62 + Math.floor(r() * 35);
      const pending = p.I04.status === 'awaiting_review';
      submissions.push({
        id: `SUB-${pad(++sub)}`, assignmentId: 'F1-P01', userId: u.id, revision: 1,
        fileName: `report_${u.id}.pdf`, fileSize: 180_000 + Math.floor(r() * 200_000),
        submittedAt: pending ? '2027-01-30T17:40:00' : '2027-01-19T15:00:00',
        ai: { status: 'done', percent: pct, grade: gradeOf(pct), rubric: rubricFor(spread(pct)), model: 'demo-ai', at: pending ? '2027-01-30T17:41:00' : '2027-01-19T15:01:00',
          good: { ja: '確認対象と結果が表形式で整理されています。', en: 'Targets and results are well organised in a table.' },
          improve: { ja: '失敗時の次の確認先を追記すると良くなります。', en: 'Add the next step to check when it fails.' } },
        review: pending ? { status: 'pending' } : { status: 'approved', by: instructorOf[u.id], at: '2027-01-20T10:00:00' },
      });
    }
  }

  const T_NAMES: [string, string][] = [
    ['師岡 教', 'Kyo Morooka'], ['渡辺 真理', 'Mari Watanabe'], ['中川 翔', 'Sho Nakagawa'], ['山口 彩', 'Aya Yamaguchi'],
    ['余所 遠', 'Toru Yoso'], ['岡田 理恵', 'Rie Okada'], ['長谷川 誠', 'Makoto Hasegawa'], ['吉田 智子', 'Tomoko Yoshida'], ['石井 亮', 'Ryo Ishii'], ['林 由佳', 'Yuka Hayashi'],
  ];
  const staff: User[] = [
    ...T_NAMES.map(([ja, en], k): User => ({
      id: `T${pad(k + 1, 2)}`, role: 'instructor', name: { ja, en },
      title: k < 4 ? { ja: '担当講師（F1）', en: 'Instructor (F1)' } : { ja: '講師（他研修担当）', en: 'Instructor (other trainings)' },
      groupLabel: k === 0 ? { ja: '1月生 A班（L001〜L025）', en: 'Jan cohort group A (L001–L025)' }
        : k === 1 ? { ja: '1月生 B班（L026〜L050）', en: 'Jan cohort group B (L026–L050)' }
        : k === 2 ? { ja: '2月生 A班（L051〜L075）', en: 'Feb cohort group A (L051–L075)' }
        : k === 3 ? { ja: '2月生 B班（L076〜L100）', en: 'Feb cohort group B (L076–L100)' }
        : { ja: '他研修の担当（F1の担当なし）', en: 'Other trainings (no F1 learners)' },
    })),
    { id: 'D01', role: 'developer', name: { ja: '作田 創', en: 'Hajime Sakuta' }, title: { ja: '教材開発者', en: 'Content developer' } },
    { id: 'O01', role: 'operator', name: { ja: '運野 回', en: 'Mawaru Unno' }, title: { ja: '研修運用担当', en: 'Training operations' } },
    { id: 'A01', role: 'admin', name: { ja: '管谷 守', en: 'Mamoru Sugaya' }, title: { ja: 'システム管理者', en: 'System administrator' } },
    { id: 'S01', role: 'sales', name: { ja: '営田 結', en: 'Yui Eida' }, title: { ja: '営業・キャリアアドバイザー', en: 'Sales / career advisor' } },
    { id: 'E01', role: 'executive', name: { ja: '経堂 治', en: 'Osamu Kyodo' }, title: { ja: '執行役員（人材開発担当）', en: 'Executive officer, talent development' } },
  ];

  return {
    schema: SCHEMA,
    today: DEMO_TODAY,
    lang: 'ja',
    sessionUserId: 'E01',
    users: [...users, ...staff],
    cohorts,
    instructorOf,
    items: items(),
    progress,
    early,
    materials: materials(),
    tests: tests(),
    attempts,
    submissions,
    feedback: [
      { id: 'F1-Q000', kind: 'question', userId: 'L026', materialId: 'MAT-000123', version: 1, chapterId: 'ch1', elementId: 'e123-2', videoSec: 70,
        text: 'IPv4 と IPv6 の違いも知りたいです。', createdAt: '2027-01-12T12:00:00', status: 'answered',
        reply: { by: 'T02', text: '次の科目で扱います。先に用語集を見てください。', at: '2027-01-12T15:00:00' } },
    ],
    notifications: [
      { id: 'N0', userId: MAIN_LEARNER, text: { ja: 'F1 確認テストの標準日は開始18日目です。', en: 'The standard day for the F1 check test is day 18.' }, link: '#/learn/MAT-000123/ch3', at: '2027-01-22T09:00:00', read: false },
    ],
    extras: [],
    audit: [],
    surveys: [],
    aiFailNext: false,
    demoDone: {},
    seq: 1,
    kv: {},
  };
}

export function gradeOf(percent: number): 'S' | 'A' | 'B' | 'C' | 'E' {
  if (percent >= 90) return 'S';
  if (percent >= 80) return 'A';
  if (percent >= 70) return 'B';
  if (percent >= 60) return 'C';
  return 'E';
}
