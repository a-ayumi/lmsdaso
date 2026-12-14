import { useMemo, useState } from 'react';
import { useKV, useStore } from '../store';
import { useT } from '../i18n';
import { addDays, bucketOf, cohortOf, completedCount, fmtDate, isComplete, latest, userById } from '../logic';
import { Badge, Bar, Card, Empty, HtmlEmbed, PageHead, Stat, Tabs } from '../components/ui';
import { Icon } from '../components/icons';
import { DemoNote } from '../components/demo';
import type { L } from '../types';

const x = (ja: string, en: string): L => ({ ja, en });

// ------------------------------------------------------------ my page (F001 F007 F008 F026)

export function MyPage() {
  const { state: s } = useStore();
  const { L, tt, lang } = useT();
  const me = userById(s, s.sessionUserId)!;
  const c = cohortOf(s, me.id);
  const [bookmarks, setBookmarks] = useKV<string[]>(`bm:${me.id}`, []);
  const done = completedCount(s, me.id);
  const complete = isComplete(s, me.id);
  const [cert, setCert] = useState<string | null>(null);
  const certs = [
    { id: 'CERT-PRE', title: x('入社前 eラーニング', 'Pre-joining e-learning'), date: '2026-12-15' },
    ...(complete ? [{ id: 'CERT-F1', title: x('研修 F1 修了', 'Training F1 completed'), date: s.today }] : []),
  ];
  const badges = [
    { k: 'first', on: true, t: x('はじめての学習', 'First lesson') },
    { k: 'q', on: s.feedback.some(f => f.userId === me.id && f.kind === 'question'), t: x('質問で教材を改善', 'Improved content by asking') },
    { k: 't', on: s.attempts.some(a => a.userId === me.id && a.passed), t: x('確認テスト合格', 'Passed the check test') },
    { k: 'r', on: s.submissions.some(a => a.userId === me.id && a.review.status === 'approved'), t: x('報告書 承認', 'Report approved') },
    { k: 'all', on: complete, t: x('F1 修了', 'F1 completed') },
  ];
  return (
    <div className="stack">
      <PageHead title={tt('マイページ', 'My page')} route="/mypage" />
      <div className="grid2">
        <Card title={tt('プロフィール', 'Profile')}>
          <dl className="kv">
            <dt>{tt('社員番号', 'Employee ID')}</dt><dd>{me.id.replace('L', 'E2027-')}</dd>
            <dt>{tt('氏名', 'Name')}</dt><dd>{L(me.name)}</dd>
            <dt>{tt('立場', 'Position')}</dt><dd>{L(me.title)}</dd>
            <dt>{tt('所属', 'Department')}</dt><dd>{L(me.dept)}</dd>
            <dt>{tt('開講回', 'Cohort')}</dt><dd>{L(c?.name)}</dd>
            <dt>{tt('担当講師', 'Instructor')}</dt><dd>{L(userById(s, s.instructorOf[me.id])?.name)}</dd>
          </dl>
          <p className="muted small">{tt('本人ID・社員番号・SSOアカウント・所属は別々に管理し、異動しても学習履歴は引き継がれます。', 'Person ID, employee number, SSO account and department are kept separately, so history survives transfers.')}</p>
        </Card>
        <Card title={tt('学習の状況', 'Learning status')}>
          <Stat href="#/course" label={tt('研修 F1', 'Training F1')} value={`${done} / ${s.items.length}`} sub={<Bar value={done} max={s.items.length} />} />
          <h3 className="mt">{tt('バッジ', 'Badges')}</h3>
          <ul className="badges">{badges.map(b => <li key={b.k} className={b.on ? 'on' : ''}><Icon name="award" size={16} /> {L(b.t)}</li>)}</ul>
        </Card>
      </div>
      <div className="grid2">
        <Card title={tt('修了証', 'Certificates')}>
          <ul className="list">{certs.map(ct => (
            <li key={ct.id}><span>{L(ct.title)} <span className="muted small">{fmtDate(ct.date, lang)}</span></span><button className="ghost small" onClick={() => setCert(ct.id)}>{tt('表示', 'View')}</button></li>
          ))}</ul>
          {!complete && <p className="muted small">{tt('F1 をすべて完了すると修了証が発行されます。', 'A certificate is issued when F1 is complete.')}</p>}
        </Card>
        <Card title={tt('ブックマーク', 'Bookmarks')}>
          {bookmarks.length ? <ul className="list compact">{bookmarks.map(b => {
            const [mid, ch] = b.split('/');
            const m = s.materials.find(mm => mm.id === mid);
            return <li key={b}><a href={`#/learn/${b}`}>{L(m?.title)} — {L(latest(m!).chapters.find(cc => cc.id === ch)?.title)}</a><button className="ghost small" onClick={() => setBookmarks(bookmarks.filter(y => y !== b))}>{tt('外す', 'Remove')}</button></li>;
          })}</ul> : <Empty>{tt('教材の章タイトル横の「ブックマーク」で追加できます。', 'Use "Bookmark" next to a chapter title to add one.')}</Empty>}
        </Card>
      </div>
      {cert && (
        <div className="certificate" role="dialog" aria-label="certificate">
          <p className="eyebrow">{tt('修了証', 'Certificate of completion')}</p>
          <h2>{L(me.name)}</h2>
          <p>{L(certs.find(c2 => c2.id === cert)?.title)}</p>
          <p className="muted small">{cert} ／ {fmtDate(certs.find(c2 => c2.id === cert)?.date, lang)} </p><DemoNote>{tt('修了証は架空のものです。', 'The certificate is fictional.')}</DemoNote>
          <div className="row gap"><button onClick={() => print()}>{tt('印刷', 'Print')}</button><button className="ghost" onClick={() => setCert(null)}>{tt('閉じる', 'Close')}</button></div>
        </div>
      )}
    </div>
  );
}

export function BookmarkButton({ materialId, chapterId }: { materialId: string; chapterId: string }) {
  const { state: s } = useStore();
  const { tt } = useT();
  const [bm, setBm] = useKV<string[]>(`bm:${s.sessionUserId}`, []);
  const k = `${materialId}/${chapterId}`;
  const on = bm.includes(k);
  return <button className={`ghost small ${on ? 'pressed' : ''}`} aria-pressed={on} onClick={() => setBm(on ? bm.filter(y => y !== k) : [...bm, k])}><Icon name="star" size={14} /> {on ? tt('ブックマーク済み', 'Bookmarked') : tt('ブックマーク', 'Bookmark')}</button>;
}

// ------------------------------------------------------------ qualifications (F025 F027)

interface Qual { id: string; name: string; acquired: string; expires?: string; status: 'pending' | 'approved' | 'rejected'; file: string; user: string }
export const QUALS_KEY = 'quals';
export const SEED_QUALS: Qual[] = [
  { id: 'Q-01', user: 'L001', name: '基本情報技術者', acquired: '2026-10-20', status: 'approved', file: 'fe_cert.pdf' },
  { id: 'Q-02', user: 'L001', name: 'AWS Certified Cloud Practitioner', acquired: '2024-03-01', expires: '2027-03-01', status: 'approved', file: 'aws_ccp.pdf' },
  { id: 'Q-03', user: 'L026', name: 'LPIC-1', acquired: '2026-11-02', expires: '2031-11-02', status: 'pending', file: 'lpic1.pdf' },
];

export function Qualifications() {
  const { state: s, actions } = useStore();
  const { tt, lang } = useT();
  const [quals, setQuals] = useKV<Qual[]>(QUALS_KEY, SEED_QUALS);
  const mine = quals.filter(q => q.user === s.sessionUserId);
  const [form, setForm] = useState({ name: '', acquired: s.today, expires: '' });
  const soon = (q: Qual) => q.expires && q.expires <= addDays(s.today, 60);
  const submit = () => {
    if (!form.name.trim()) return;
    const id = `Q-${String(quals.length + 1).padStart(2, '0')}`;
    setQuals([...quals, { id, user: s.sessionUserId, name: form.name, acquired: form.acquired, expires: form.expires || undefined, status: 'pending', file: 'certificate.pdf' }]);
    actions.notifyUser('A01', x(`資格の承認依頼 ${id}`, `Certification approval request ${id}`), '#/users');
    setForm({ name: '', acquired: s.today, expires: '' });
  };
  return (
    <div className="stack">
      <PageHead title={tt('資格', 'Certifications')} route="/qualifications" lead={tt('資格対策の合格と、資格そのものの取得は別に記録します。期限が切れても取得履歴は残ります。', 'Passing a prep course and holding the certification are recorded separately. History is kept after expiry.')} />
      <Card title={tt('登録済みの資格', 'My certifications')}>
        {mine.length ? (
          <table><thead><tr><th>{tt('資格', 'Certification')}</th><th>{tt('取得日', 'Acquired')}</th><th>{tt('有効期限', 'Expires')}</th><th>{tt('状態', 'Status')}</th></tr></thead>
            <tbody>{mine.map(q => (
              <tr key={q.id}><td>{q.name}</td><td>{fmtDate(q.acquired, lang)}</td>
                <td>{q.expires ? fmtDate(q.expires, lang) : '—'} {soon(q) && <Badge tone="amber">{tt('更新が近い', 'Renew soon')}</Badge>}</td>
                <td><Badge tone={q.status === 'approved' ? 'green' : q.status === 'pending' ? 'blue' : 'red'}>{q.status === 'approved' ? tt('確認済み', 'Verified') : q.status === 'pending' ? tt('確認待ち', 'Pending') : tt('差し戻し', 'Returned')}</Badge></td></tr>
            ))}</tbody></table>
        ) : <Empty>{tt('まだありません。', 'None yet.')}</Empty>}
        {mine.some(soon) && <p className="small warn-text">{tt('有効期限の60日前から、更新の案内を通知します。', 'A renewal reminder is sent 60 days before expiry.')}</p>}
      </Card>
      <Card title={tt('資格を申請する', 'Register a certification')}>
        <div className="form-grid">
          <label className="field">{tt('資格名', 'Name')}<input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="ITIL 4 Foundation" /></label>
          <label className="field">{tt('取得日', 'Acquired')}<input type="date" value={form.acquired} onChange={e => setForm({ ...form, acquired: e.target.value })} /></label>
          <label className="field">{tt('有効期限（任意）', 'Expires (optional)')}<input type="date" value={form.expires} onChange={e => setForm({ ...form, expires: e.target.value })} /></label>
          <label className="field">{tt('証明書', 'Certificate')}<input type="file" accept=".pdf,image/*" /></label>
        </div>
        <button onClick={submit} disabled={!form.name.trim()}>{tt('申請する', 'Submit')}</button>
        <p className="muted small">{tt('システム管理者が証明書を確認して承認します（ユーザー管理画面）。', 'A system administrator checks the certificate and approves it (User management).')}</p>
      </Card>
    </div>
  );
}

// ------------------------------------------------------------ weekly plan (F039)

export function Plan() {
  const { state: s } = useStore();
  const { L, tt, lang } = useT();
  const uid = s.sessionUserId;
  const open = s.items.filter(i => s.progress[uid]?.[i.id]?.status !== 'done');
  const [goal, setGoal] = useKV(`goal:${uid}`, tt('F1 を今月中に修了する', 'Finish F1 this month'));
  const [plan, setPlan] = useKV<{ day: number; item: string; done: boolean }[]>(`plan:${uid}`, []);
  const [hours, setHours] = useState(5);
  const make = () => setPlan(open.slice(0, Math.max(1, Math.min(open.length, Math.round(hours / 1.5)))).map((i, k) => ({ day: k % 5, item: i.id, done: false })));
  const days = [0, 1, 2, 3, 4].map(d => addDays(s.today, d));
  return (
    <div className="stack">
      <PageHead title={tt('学習計画', 'Study plan')} route="/plan" lead={tt('未完了の項目から今週の計画を提案します。必須の期限は変えません。', 'A weekly plan is proposed from open items. Mandatory deadlines never move.')} />
      <Card title={tt('目標', 'Goal')}>
        <input className="wide" value={goal} onChange={e => setGoal(e.target.value)} aria-label="goal" />
      </Card>
      <Card title={tt('今週の計画', 'This week')} actions={<>
        <label className="field inline">{tt('使える時間', 'Hours')}<select value={hours} onChange={e => setHours(Number(e.target.value))}>{[3, 5, 8].map(h => <option key={h} value={h}>{h}h</option>)}</select></label>
        <button className="small" onClick={make}>{plan.length ? tt('再計画', 'Re-plan') : tt('AIに計画を作ってもらう', 'Ask AI for a plan')}</button></>}>
        {plan.length ? (
          <div className="week">
            {days.map((d, k) => (
              <div key={d} className="week-day">
                <p className="small muted">{fmtDate(d, lang)}</p>
                {plan.filter(p => p.day === k).map(p => {
                  const it = s.items.find(i => i.id === p.item);
                  return <label key={p.item} className={`plan-item ${p.done ? 'done' : ''}`}><input type="checkbox" checked={p.done} onChange={() => setPlan(plan.map(q => q === p ? { ...q, done: !q.done } : q))} /> {L(it?.title)}</label>;
                })}
              </div>
            ))}
          </div>
        ) : <Empty>{tt('ボタンを押すと、遅れている項目を優先して計画を作ります。', 'Press the button to plan, prioritising overdue items.')}</Empty>}
        <p className="muted small">{tt('遅れ：', 'Behind: ')}{open.filter(i => bucketOf(s, uid, i).bucket === 'overdue').map(i => L(i.title)).join(', ') || '—'}</p>
      </Card>
    </div>
  );
}

// ------------------------------------------------------------ micro-learning (F044)

export function Review() {
  const { state: s } = useStore();
  const { L, tt } = useT();
  const qs = s.tests[0].questions;
  const [box, setBox] = useKV<Record<string, number>>(`srs:${s.sessionUserId}`, {});
  const [k, setK] = useState(0);
  const [show, setShow] = useState(false);
  const due = qs.filter(q => (box[q.id] ?? 0) < 3);
  const q = due[k % Math.max(1, due.length)];
  const grade = (ok: boolean) => { setBox({ ...box, [q.id]: ok ? (box[q.id] ?? 0) + 1 : 0 }); setShow(false); setK(k + 1); };
  return (
    <div className="stack narrow">
      <PageHead title={tt('今日の復習', 'Daily review')} route="/review" lead={tt('1問1分の小さな復習。覚えた問題は間隔をあけて出題します（1日→3日→7日）。', 'Short one-minute reviews. Known cards come back at growing intervals (1 → 3 → 7 days).')} />
      {q ? (
        <Card title={`${tt('カード', 'Card')} ${(k % due.length) + 1} / ${due.length}`}>
          <p className="flash">{L(q.text)}</p>
          {show ? <><p className="flash-answer">{L(q.choices[q.answer])}</p><p className="muted small">{L(q.explanation)}</p>
            <div className="row gap"><button onClick={() => grade(true)}>{tt('覚えた', 'Got it')}</button><button className="ghost" onClick={() => grade(false)}>{tt('もう一度', 'Again')}</button></div></>
            : <button onClick={() => setShow(true)}>{tt('答えを見る', 'Show answer')}</button>}
        </Card>
      ) : <Card><p>{tt('今日の復習は完了です。', 'All done for today.')}</p><button className="ghost" onClick={() => setBox({})}>{tt('最初からやり直す', 'Start over')}</button></Card>}
      <p className="muted small">{tt('次回の出題：', 'Next review: ')}{qs.map(qq => `${qq.id} ${['今日', '1日後', '3日後', '7日後'][Math.min(3, box[qq.id] ?? 0)]}`).join(' / ')}</p>
    </div>
  );
}

// ------------------------------------------------------------ career path, skill map, AI rank (F026 F040 F043)

const SKILLS = [x('チームワーク', 'Teamwork'), x('課題発見解決', 'Problem solving'), x('アウトプット力', 'Output'), x('知識', 'Knowledge'), x('実践・実技', 'Hands-on'), x('業務対応', 'Job handling'), x('業務理解', 'Business understanding'), x('ビジネスマナー', 'Business manners'), x('勤怠', 'Attendance')];

export function Radar({ values, target }: { values: number[]; target?: number[] }) {
  const { L } = useT();
  const n = values.length, R = 90, cx = 130, cy = 115;
  const pt = (v: number, i: number) => { const a = (Math.PI * 2 * i) / n - Math.PI / 2; return [cx + Math.cos(a) * R * v / 5, cy + Math.sin(a) * R * v / 5]; };
  const poly = (vs: number[]) => vs.map((v, i) => pt(v, i).join(',')).join(' ');
  return (
    <svg viewBox="0 0 260 235" className="radar" role="img" aria-label="skill map">
      {[1, 2, 3, 4, 5].map(r => <polygon key={r} points={poly(Array(n).fill(r))} className="radar-grid" />)}
      {target && <polygon points={poly(target)} className="radar-target" />}
      <polygon points={poly(values)} className="radar-value" />
      {SKILLS.slice(0, n).map((sk, i) => { const [px, py] = pt(6.1, i); return <text key={i} x={px} y={py} textAnchor="middle" dominantBaseline="middle" className="radar-label">{L(sk)}</text>; })}
    </svg>
  );
}

export function Career() {
  const { state: s } = useStore();
  const { tt, lang } = useT();
  const uid = s.sessionUserId;
  const f1 = isComplete(s, uid);
  const done = completedCount(s, uid);
  const [target, setTarget] = useState<'infra' | 'cloud'>('cloud');
  const mine = [3, 3, 2, 3, 2, 2, 3, 4, 5];
  const targets = { infra: [3, 3, 3, 4, 4, 3, 3, 3, 4], cloud: [3, 4, 3, 4, 4, 4, 4, 3, 4] };
  const gap = SKILLS.map((sk, i) => ({ sk, d: targets[target][i] - mine[i] })).filter(g => g.d > 0).sort((a, b) => b.d - a.d);
  const stages = [
    { n: x('段階1 基礎', 'Stage 1 Foundation'), items: [x(`研修 F1（${done}/${s.items.length}）`, `Training F1 (${done}/${s.items.length})`), x('基本情報技術者（取得済み）', 'Fundamental IT Engineer (held)')], st: f1 ? 'done' : 'now' },
    { n: x('段階2 応用', 'Stage 2 Applied'), items: [x('研修 F2 クラウド基礎', 'Training F2 Cloud basics'), x('AWS SAA 対策', 'AWS SAA prep')], st: f1 ? 'now' : 'next' },
    { n: x('段階3 実践', 'Stage 3 Practice'), items: [x('案件参画・振り返り', 'Project & reflection'), x('AI活用 Lv2', 'AI usage Lv2')], st: 'next' },
  ];
  return (
    <div className="stack">
      <PageHead title={tt('キャリアパス・スキル', 'Career path & skills')} route="/career" lead={tt('キャリアパスと研修は独立して管理し、タグで結びつけます。資格は科目と同じ粒度で配置します。', 'Career paths and trainings are managed separately and linked by tags.')} />
      <div className="grid3">
        <Stat label={tt('AIランク', 'AI rank')} value={f1 ? 'Lv1' : 'Lv0'} sub={tt('該当コース（F1）の達成で自動認定。別審査なし。', 'Granted automatically on completing the course (F1).')} />
        <Stat href="#/career?at=career-path" label={tt('キャリアパス', 'Career path')} value={tt('インフラ → クラウド', 'Infra → Cloud')} sub={tt('段階1 / 3', 'Stage 1 of 3')} />
        <Stat href="#/career?at=skill-map" label={tt('目標との差が大きい力', 'Largest gap')} value={gap[0] ? `${gap[0].sk[lang]}` : '—'} sub={tt('下のスキルマップ参照', 'See skill map below')} />
      </div>
      <Card id="career-path" title={tt('キャリアパス', 'Career path')}>
        <ol className="path">{stages.map((st, i) => (
          <li key={i} className={st.st}><b>{st.n[lang]}</b><ul>{st.items.map((it, k) => <li key={k}>{it[lang]}</li>)}</ul></li>
        ))}</ol>
      </Card>
      <div className="grid2">
        <Card id="skill-map" title={tt('スキルマップ（評価項目9種）', 'Skill map (nine items)')} actions={
          <select value={target} onChange={e => setTarget(e.target.value as 'infra' | 'cloud')} aria-label="target"><option value="infra">{tt('目標：インフラエンジニア', 'Target: infrastructure engineer')}</option><option value="cloud">{tt('目標：クラウドエンジニア', 'Target: cloud engineer')}</option></select>}>
          <Radar values={mine} target={targets[target]} />
          <p className="legend small"><span><i className="lg-value" />{tt('現在', 'Now')}</span><span><i className="lg-target" />{tt('目標', 'Target')}</span></p>
        </Card>
        <Card title={tt('スキルギャップ診断', 'Skill-gap diagnosis')}>
          <ul className="list compact">{gap.map(g => <li key={g.sk.ja}><span>{g.sk[lang]}</span><span className="muted small">+{g.d}</span></li>)}</ul>
          <p className="small">{tt('おすすめの学習経路：', 'Suggested path: ')}<b>{target === 'cloud' ? tt('F2 クラウド基礎 → 仮想ラボ（障害対応）', 'F2 Cloud basics → virtual lab (incident)') : tt('Linux 演習 → 仮想ラボ', 'Linux exercises → virtual lab')}</b></p>
          <p className="muted small">{tt('未確認・対象外の項目は「未達」と区別して表示します。', '"Not assessed" is shown separately from "not reached".')}</p>
        </Card>
      </div>
    </div>
  );
}

// ------------------------------------------------------------ AI chat (F051 F052)

interface Msg { from: 'me' | 'ai'; text: string; cite?: string }

function Chat({ storageKey, intro, answer, placeholder }: { storageKey: string; intro: string; answer: (q: string, n: number) => { text: string; cite?: string }; placeholder: string }) {
  const { tt } = useT();
  const [msgs, setMsgs] = useKV<Msg[]>(storageKey, []);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const send = () => {
    if (!q.trim() || busy) return;
    const next = [...msgs, { from: 'me' as const, text: q.trim() }];
    setMsgs(next); setQ(''); setBusy(true);
    setTimeout(() => { setMsgs([...next, { from: 'ai', ...answer(q.trim(), next.filter(m => m.from === 'me').length) }]); setBusy(false); }, 1200);
  };
  return (
    <div className="chat">
      <div className="chat-log" aria-live="polite">
        <div className="msg ai">{intro}</div>
        {msgs.map((m, i) => <div key={i} className={`msg ${m.from}`}>{m.text}{m.cite && <span className="cite"><Icon name="book" size={12} /> {m.cite}</span>}</div>)}
        {busy && <div className="msg ai"><span className="spinner" /></div>}
      </div>
      <div className="chat-input">
        <input value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === 'Enter' && !e.nativeEvent.isComposing && send()} placeholder={placeholder} aria-label={placeholder} />
        <button onClick={send} disabled={!q.trim() || busy} aria-label="send"><Icon name="send" size={16} /></button>
        {msgs.length > 0 && <button className="ghost small" onClick={() => setMsgs([])}>{tt('クリア', 'Clear')}</button>}
      </div>
    </div>
  );
}

export function Tutor() {
  const { state: s } = useStore();
  const { tt, lang } = useT();
  const v = latest(s.materials.find(m => m.id === 'MAT-000123')!).version;
  const answer = (q: string) => {
    if (/正解|答え|answer|テスト/i.test(q)) return { text: tt('テストの正答はお伝えできません。代わりに、関係する教材の箇所を案内します：「通信の基本」の IP アドレスの説明を読み直してみてください。', 'I cannot give test answers. Instead, re-read the IP address part of "Communication basics".'), cite: `MAT-000123 v${v} ch1` };
    if (/ping|疎通|報告/i.test(q)) return { text: tt('疎通確認の報告書には「確認対象」「実行したコマンドと日時」「結果（応答・損失率）」「失敗時の次の確認先」を書きます。', 'A connectivity report states the target, the command and time, the result (replies, loss) and the next check on failure.'), cite: `MAT-000123 v${v} ch2 ${tt('手順', 'Steps')}` };
    if (/ポート|port|443/i.test(q)) return { text: tt('ポートは、同じ機器の中でどのサービスと通信するかを区別する番号です。HTTPS は通常 443 を使います。', 'A port number tells which service on a host you talk to. HTTPS usually uses 443.'), cite: `MAT-000123 v${v} ch1 ${tt('動画 02:10', 'video 02:10')}` };
    return { text: tt('公開中の教材の中では、はっきりした答えが見つかりませんでした。講師への質問として送ることもできます。', 'I could not find a clear answer in the published content. You can send it to your instructor as a question.') };
  };
  return (
    <div className="stack narrow">
      <PageHead title={tt('AIチューター', 'AI tutor')} route="/tutor" lead={tt('公開中の教材だけを根拠に答えます。根拠の箇所と版を必ず示し、試験の正答や個人メモは使いません。', 'Answers only from published content, always citing the place and version. Never uses test answers or private notes.')} />
      <Chat key={lang} storageKey={`tutor:${s.sessionUserId}`} intro={tt('こんにちは。教材の内容について質問してください。例：「疎通確認の報告書には何を書く？」', 'Hi. Ask about the course content, e.g. "What goes into a connectivity report?"')} answer={answer} placeholder={tt('質問を入力', 'Type a question')} />
      <p className="muted small">{tt('AIが停止しても学習・受験は続けられます。', 'Learning and tests continue even if the AI is down.')}</p>
      <DemoNote>{tt('AIはデモ用の固定回答です。本番は国内リージョンのモデルを使います。', 'The AI gives fixed demo answers. Production uses an in-country model.')}</DemoNote>
    </div>
  );
}

export function Roleplay() {
  const { state: s } = useStore();
  const { tt, lang } = useT();
  const [sc, setSc] = useState<'interview' | 'sales'>('interview');
  const lines = {
    interview: [tt('これまでの業務で、障害対応をした経験を教えてください。', 'Tell me about an incident you handled.'), tt('その時、最初に何を確認しましたか？', 'What did you check first?'), tt('ありがとうございます。最後に、今後伸ばしたい力は何ですか？', 'Thanks. Lastly, what skill do you want to grow?')],
    sales: [tt('当社のサーバーが時々つながらなくなります。何から始めますか？', 'Our server sometimes drops. Where would you start?'), tt('費用はどれくらいかかりますか？', 'How much would it cost?'), tt('検討します。今日の提案をまとめて送ってもらえますか？', 'We will consider it. Could you send a summary?')],
  }[sc];
  const answer = (_q: string, n: number) => n <= lines.length - 1
    ? { text: lines[n] }
    : { text: tt(`評価：B（74%）\n良い点：結論から話せています。\n改善点：確認した事実と推測を分けて伝えましょう。`, `Grade: B (74%)\nGood: you lead with the conclusion.\nImprove: separate facts from guesses.`) };
  return (
    <div className="stack narrow">
      <PageHead title={tt('AIロールプレイ', 'AI role-play')} route="/roleplay" lead={tt('科目内の面談・商談練習。応募時のAIヒアリングとは用途・権限・保存先を分けます。', 'Interview and sales practice inside a subject. Kept separate from AI hearing at application time.')} />
      <Tabs value={sc} onChange={setSc} options={[['interview', tt('面談練習', 'Interview')], ['sales', tt('商談練習', 'Sales call')]]} />
      <Chat key={sc + lang} storageKey={`rp:${sc}:${s.sessionUserId}`} intro={lines[0]} answer={answer} placeholder={tt('回答を入力', 'Your answer')} />
      <p className="muted small">{tt('保存の方式（原本あり／文字起こし＋結果／結果のみ）は用途ごとに選べます。', 'Storage (full / transcript + result / result only) is chosen per use.')}</p>
      <DemoNote>{tt('このデモは文字のやりとりのみ保存します。', 'This demo stores text only.')}</DemoNote>
    </div>
  );
}

// ------------------------------------------------------------ labs (F054 F055 F056)

const TERMINAL = `<!doctype html><html><head><meta charset="utf-8"><style>
body{margin:0;background:#0b0f14;color:#d1d5db;font:13px/1.5 ui-monospace,Menlo,monospace;padding:10px}
#o{white-space:pre-wrap}input{background:none;border:0;color:#e5e7eb;font:inherit;outline:none;width:80%}
.p{color:#86efac}</style></head><body><div id="o">Practice shell (simulated). Try: ls, cat app.log, ping db01, SELECT * FROM users;, python3 -c "print(1+1)", help
</div><span class="p">learner@lab:~$ </span><input id="i" autofocus aria-label="command">
<script>
const o=document.getElementById('o'),i=document.getElementById('i');
const fs={'app.log':'2027-02-01 09:00:01 INFO start\\n2027-02-01 09:00:05 ERROR cannot connect to db01:5432'};
function run(c){c=c.trim();if(!c)return'';
if(c==='help')return'ls, cat <file>, ping <host>, SQL (SELECT ...), python3 -c "...", clear';
if(c==='ls')return Object.keys(fs).join('  ');
if(c.startsWith('cat '))return fs[c.slice(4)]||'No such file';
if(c.startsWith('ping '))return c.includes('db01')?'Request timeout (x3)\\n100% packet loss  -> check network / security group':'64 bytes: time=12 ms (x3)\\n0% packet loss';
if(/^select/i.test(c))return' id | name\\n----+-------\\n  1 | arai\\n  2 | haruno\\n(2 rows)';
if(c.startsWith('python3 -c')){try{return String(eval(c.match(/print\\((.*)\\)/)[1]))}catch(e){return'SyntaxError'}}
if(c==='clear'){o.textContent='';return null}
return c.split(' ')[0]+': command not found';}
i.addEventListener('keydown',e=>{if(e.key!=='Enter')return;const r=run(i.value);if(r!==null)o.textContent+='\\n$ '+i.value+(r?'\\n'+r:'');i.value='';window.scrollTo(0,1e6)});
</script></body></html>`;

export function Lab() {
  const { tt } = useT();
  const [tab, setTab] = useState<'term' | 'branch' | 'sim'>('term');
  const [node, setNode] = useState('start');
  const [svc, setSvc] = useState({ web: true, db: false, restarted: false });
  const tree: Record<string, { q: string; opts: [string, string][]; end?: string }> = {
    start: { q: tt('朝9時、「システムに入れない」と連絡が来ました。最初にどうしますか？', '9 a.m.: "I cannot log in." What do you do first?'), opts: [['scope', tt('影響範囲（誰が・どこから）を確認する', 'Check the scope (who, from where)')], ['reboot', tt('すぐにサーバーを再起動する', 'Reboot the server right away')]] },
    scope: { q: tt('全員が入れません。次は？', 'Nobody can log in. Next?'), opts: [['logs', tt('ログとDBへの疎通を確認する', 'Check logs and DB connectivity')], ['wait', tt('しばらく様子を見る', 'Wait and see')]] },
    reboot: { q: '', opts: [], end: tt('再起動で一時的に直りましたが、原因が分からず翌日も再発しました。まず影響範囲と事実を確認しましょう。', 'The reboot helped briefly, but with no cause found it recurred. Confirm scope and facts first.') },
    wait: { q: '', opts: [], end: tt('問い合わせが増えました。全員に影響がある時は、すぐ原因の切り分けと報告を。', 'Calls piled up. When everyone is affected, isolate the cause and report at once.') },
    logs: { q: '', opts: [], end: tt('正解の流れです。DB への接続失敗を見つけ、報告書に「対象・手順・結果・次の確認先」を記録できました。', 'Well done. You found the DB connection failure and recorded target, steps, result and next check.') },
  };
  const n = tree[node];
  return (
    <div className="stack">
      <PageHead title={tt('実践ラボ', 'Practice lab')} route="/lab" lead={tt('本番とは別の隔離環境で動く想定。ここではブラウザ内の模擬環境です。', 'Assumed to run in an isolated environment separate from production. Here it is simulated in the browser.')} />
      <Tabs value={tab} onChange={setTab} options={[['term', tt('コマンド演習', 'Command practice')], ['branch', tt('分岐演習', 'Branching scenario')], ['sim', tt('仮想ラボ', 'Virtual lab')]]} />
      {tab === 'term' && <Card title="Linux / SQL / Python"><HtmlEmbed html={TERMINAL} title="terminal" height={300} /></Card>}
      {tab === 'branch' && (
        <Card title={tt('障害対応のシナリオ', 'Incident scenario')}>
          {n.end ? <><p className="quote">{n.end}</p><button className="ghost" onClick={() => setNode('start')}>{tt('最初から', 'Restart')}</button></>
            : <><p>{n.q}</p><div className="stack-sm">{n.opts.map(([k, t]) => <button key={k} className="ghost left" onClick={() => setNode(k)}>{t}</button>)}</div></>}
        </Card>
      )}
      {tab === 'sim' && (
        <Card title={tt('仮想ラボ：Web と DB', 'Virtual lab: web and DB')}>
          <div className="lab-grid">
            <div className={`node ${svc.web ? 'up' : 'down'}`}>web01<br /><span className="small">{svc.web ? 'running' : 'stopped'}</span></div>
            <div className="edge">→ 5432</div>
            <div className={`node ${svc.db ? 'up' : 'down'}`}>db01<br /><span className="small">{svc.db ? 'running' : 'stopped'}</span></div>
          </div>
          <div className="row gap wrap">
            <button className="ghost" onClick={() => setSvc({ ...svc, db: true, restarted: true })} disabled={svc.db}>{tt('db01 を起動', 'Start db01')}</button>
            <button className="ghost" onClick={() => setSvc({ web: true, db: false, restarted: false })}>{tt('リセット', 'Reset')}</button>
          </div>
          <p className={svc.db ? 'ok' : 'muted'}>{svc.db ? tt('復旧しました。報告書に原因と対応を記録しましょう。', 'Recovered. Record cause and action in your report.') : tt('db01 が停止しています。原因を確かめて復旧してください。', 'db01 is stopped. Find out why and recover it.')}</p>
        </Card>
      )}
    </div>
  );
}

// ------------------------------------------------------------ quests (F057)

export function Quest() {
  const { state: s } = useStore();
  const { L, tt } = useT();
  const uid = s.sessionUserId;
  const [optIn, setOptIn] = useKV(`rank:${uid}`, false);
  const quests = [
    { t: x('教材を1章完了する', 'Complete one chapter'), xp: 50, ok: completedCount(s, uid) > 0 },
    { t: x('質問して教材を良くする', 'Improve content by asking'), xp: 80, ok: s.feedback.some(f => f.userId === uid && f.kind === 'question') },
    { t: x('確認テストに合格する', 'Pass the check test'), xp: 120, ok: s.attempts.some(a => a.userId === uid && a.passed) },
    { t: x('報告書が承認される', 'Get the report approved'), xp: 150, ok: s.submissions.some(a => a.userId === uid && a.review.status === 'approved') },
    { t: x('追加学習をやり切る', 'Finish extra learning'), xp: 60, ok: s.extras.some(e => e.userId === uid && e.status === 'done') },
  ];
  const xp = quests.filter(q => q.ok).reduce((a, q) => a + q.xp, 0) + completedCount(s, uid) * 30;
  const board = useMemo(() => s.users.filter(u => u.cohortId === 'C2701').slice(1, 8).map((u, i) => ({ u, xp: 520 - i * 45 })), [s.users]);
  const rows = [...board, ...(optIn ? [{ u: userById(s, uid)!, xp }] : [])].sort((a, b) => b.xp - a.xp);
  return (
    <div className="stack">
      <PageHead title={tt('クエスト・実績', 'Quests & achievements')} route="/quest" lead={tt('学習の後押しのための任意機能。ランキングへの参加は本人が選びます。', 'Optional motivation. Joining the ranking is your choice.')} />
      <div className="grid3"><Stat label="XP" value={xp} sub={`Lv ${1 + Math.floor(xp / 200)}`} /><Stat label={tt('達成', 'Done')} value={`${quests.filter(q => q.ok).length} / ${quests.length}`} /></div>
      <div className="grid2">
        <Card title={tt('今週のクエスト', 'This week')}>
          <ul className="list compact">{quests.map((q, i) => <li key={i}><span>{q.ok ? <Icon name="check" size={14} className="ok" /> : '○'} {L(q.t)}</span><span className="muted small">+{q.xp} XP</span></li>)}</ul>
        </Card>
        <Card title={tt('ランキング（1月生・任意参加）', 'Ranking (Jan cohort, opt-in)')} actions={<label className="row gap small"><input type="checkbox" checked={optIn} onChange={e => setOptIn(e.target.checked)} />{tt('参加する', 'Join')}</label>}>
          <ol className="rank">{rows.map(r => <li key={r.u.id} className={r.u.id === uid ? 'me' : ''}><span>{L(r.u.name)}</span><span className="muted small">{r.xp} XP</span></li>)}</ol>
        </Card>
      </div>
    </div>
  );
}

// ------------------------------------------------------------ community & presence (F046 F088)

export function Community() {
  const { state: s } = useStore();
  const { L, tt } = useT();
  const me = s.sessionUserId;
  const [posts, setPosts] = useKV<{ id: number; by: string; text: string; likes: number; reviews: string[] }[]>('community', [
    { id: 1, by: 'L014', text: '疎通確認、ping は通るのに Web が開けない時は何を見ればいい？', likes: 4, reviews: ['L030: ポート（443）と FW の設定を見てみて！'] },
    { id: 2, by: 'L026', text: '報告書のテンプレートを作ったので共有します（確認対象・手順・結果・次の確認先）。', likes: 9, reviews: [] },
  ]);
  const [text, setText] = useState('');
  const [rv, setRv] = useState<Record<number, string>>({});
  const online = s.users.filter((u, i) => u.role === 'learner' && u.cohortId === 'C2701' && i % 6 === 1).slice(0, 7);
  return (
    <div className="stack">
      <PageHead title={tt('コミュニティ', 'Community')} route="/community" lead={tt('受講生どうしの質問・共有・ピアレビュー。在席表示は短時間だけの情報で、勤怠や成績には使いません。', 'Peer questions, sharing and review. Presence is short-lived and never used for attendance or grades.')} />
      <div className="learn">
        <div className="stack">
          <Card title={tt('投稿する', 'Post')}>
            <textarea rows={2} value={text} onChange={e => setText(e.target.value)} placeholder={tt('質問や共有したいこと', 'A question or something to share')} />
            <button onClick={() => { setPosts([{ id: Date.now(), by: me, text, likes: 0, reviews: [] }, ...posts]); setText(''); }} disabled={!text.trim()}>{tt('投稿', 'Post')}</button>
          </Card>
          {posts.map(p => (
            <Card key={p.id}>
              <p className="small muted">{L(userById(s, p.by)?.name)}</p>
              <p>{p.text}</p>
              {p.reviews.map((r, i) => <p key={i} className="reply">↳ {r}</p>)}
              <div className="row gap wrap">
                <button className="ghost small" onClick={() => setPosts(posts.map(q => q === p ? { ...q, likes: q.likes + 1 } : q))}>{tt('参考になった', 'Helpful')} {p.likes}</button>
                <input className="grow" value={rv[p.id] ?? ''} onChange={e => setRv({ ...rv, [p.id]: e.target.value })} placeholder={tt('コメント・レビュー', 'Comment or review')} />
                <button className="ghost small" disabled={!(rv[p.id] ?? '').trim()} onClick={() => { setPosts(posts.map(q => q === p ? { ...q, reviews: [...q.reviews, `${L(userById(s, me)?.name)}: ${rv[p.id]}`] } : q)); setRv({ ...rv, [p.id]: '' }); }}>{tt('送信', 'Send')}</button>
              </div>
            </Card>
          ))}
        </div>
        <aside className="side">
          <Card title={tt(`オンライン ${online.length + 1}名`, `Online ${online.length + 1}`)}>
            <ul className="list compact presence">{[userById(s, me)!, ...online].map(u => <li key={u.id}><span><i className="online" />{L(u.name)}</span><span className="muted small">{u.id === me ? tt('あなた', 'you') : tt('学習中', 'studying')}</span></li>)}</ul>
            <p className="muted small">{tt('バーチャル自習室・通話は拡張候補です。', 'Virtual study room and calls are extension candidates.')}</p>
          </Card>
        </aside>
      </div>
    </div>
  );
}

// ------------------------------------------------------------ portfolio, skill sheet, reflection (F048 F050 F058)

export function Portfolio() {
  const { state: s } = useStore();
  const { tt, lang } = useT();
  const uid = s.sessionUserId;
  const [sheet, setSheet] = useKV(`sheet:${uid}`, tt('2026年 社内ヘルプデスク。PCの設定をした。', '2026 internal help desk. Set up PCs.'));
  const [check, setCheck] = useState<null | { pct: number; notes: string[] }>(null);
  const [busy, setBusy] = useState(false);
  const [refl, setRefl] = useKV<{ at: string; did: string; learned: string; next: string }[]>(`refl:${uid}`, []);
  const [r, setR] = useState({ did: '', learned: '', next: '' });
  const subs = s.submissions.filter(x2 => x2.userId === uid && x2.review.status === 'approved');
  const run = () => {
    setBusy(true);
    setTimeout(() => {
      const long = sheet.length > 80;
      setCheck({ pct: long ? 84 : 61, notes: long ? [tt('役割と成果が書けています。', 'Role and results are stated.'), tt('使った技術のバージョンを添えると伝わりやすくなります。', 'Add versions of the tools you used.')]
        : [tt('期間・規模・役割を追記してください。', 'Add period, scale and your role.'), tt('「何をして、どう良くなったか」を1文ずつ。', 'One line each: what you did and what improved.'), tt('個人情報・顧客名は書かないでください。', 'Do not include personal or client names.')] });
      setBusy(false);
    }, 1200);
  };
  return (
    <div className="stack">
      <PageHead title={tt('ポートフォリオ', 'Portfolio')} route="/portfolio" lead={tt('承認された成果物、スキルシート、振り返りを1か所に。研修の修了は実務経験と同じには扱いません。', 'Approved work, skill sheet and reflections in one place. Training completion is not treated as work experience.')} />
      <Card title={tt('承認された成果物', 'Approved work')}>
        {subs.length ? <ul className="list compact">{subs.map(x2 => <li key={x2.id}><span>{x2.fileName}</span><span className="muted small">AI {x2.ai.grade} ／ {fmtDate(x2.review.at, lang)}</span></li>)}</ul> : <Empty>{tt('課題が承認されるとここに並びます。', 'Approved assignments appear here.')}</Empty>}
      </Card>
      <div className="grid2">
        <Card title={tt('スキルシート（AIチェック）', 'Skill sheet (AI check)')}>
          <textarea rows={5} value={sheet} onChange={e => setSheet(e.target.value)} />
          <button onClick={run} disabled={busy}>{busy ? <span className="spinner" /> : tt('AIでチェック', 'Check with AI')}</button>
          {check && <div className="ai"><b>{tt('充実度', 'Completeness')} {check.pct}%</b><ul>{check.notes.map((nn, i) => <li key={i}>{nn}</li>)}</ul></div>}
        </Card>
        <Card title={tt('振り返り', 'Reflection')}>
          <div className="stack-sm">
            <input value={r.did} onChange={e => setR({ ...r, did: e.target.value })} placeholder={tt('やったこと', 'What I did')} />
            <input value={r.learned} onChange={e => setR({ ...r, learned: e.target.value })} placeholder={tt('学んだこと', 'What I learned')} />
            <input value={r.next} onChange={e => setR({ ...r, next: e.target.value })} placeholder={tt('次に挑戦すること', 'What I will try next')} />
            <button onClick={() => { setRefl([{ at: s.today, ...r }, ...refl]); setR({ did: '', learned: '', next: '' }); }} disabled={!r.did.trim()}>{tt('記録', 'Save')}</button>
          </div>
          <ul className="list compact">{refl.map((e, i) => <li key={i} className="col"><span className="muted small">{fmtDate(e.at, lang)}</span><span>{e.did} → {e.learned} → <b>{e.next}</b></span></li>)}</ul>
        </Card>
      </div>
    </div>
  );
}

// ------------------------------------------------------------ trainings & applications (F028 F045)

export interface Application { id: string; user: string; training: string; reason: string; manager: string; status: 'applied' | 'approved' | 'waitlist' | 'rejected'; thread: { by: string; text: string }[]; interview: 'none' | 'link_sent' | 'booked' | 'held'; skip?: boolean }
export const APPS_KEY = 'apps';
export const TRAININGS = [
  { id: 'F2', name: x('F2 クラウド基礎', 'F2 Cloud basics'), format: x('オンライン＋自己学習', 'Online + self-paced'), start: '2027-03-01', cap: 30, taken: 24, cond: x('F1 修了', 'F1 completed') },
  { id: 'AI1', name: x('AI活用 実践', 'Applied AI'), format: x('集合（東京）', 'Classroom (Tokyo)'), start: '2027-03-10', cap: 20, taken: 20, cond: x('上長の推薦', 'Manager recommendation') },
  { id: 'SEC', name: x('セキュリティ実務', 'Security in practice'), format: x('混合', 'Blended'), start: '2027-04-05', cap: 25, taken: 9, cond: x('なし', 'None') },
];
export const SEED_APPS: Application[] = [
  { id: 'AP-01', user: 'L014', training: 'F2', reason: 'クラウド案件に入りたい', manager: '課長 田村', status: 'applied', thread: [], interview: 'none' },
  { id: 'AP-02', user: 'L030', training: 'AI1', reason: '業務の自動化に活かしたい', manager: '部長 小林', status: 'applied', thread: [{ by: 'A01', text: '定員に達しているため、待機の扱いになります。' }], interview: 'link_sent' },
];

export function Trainings() {
  const { state: s, actions } = useStore();
  const { L, tt, lang } = useT();
  const uid = s.sessionUserId;
  const [apps, setApps] = useKV<Application[]>(APPS_KEY, SEED_APPS);
  const [open, setOpen] = useState<string | null>(null);
  const [form, setForm] = useState({ reason: '', manager: '' });
  const [diag, setDiag] = useState<null | number>(null);
  const mine = apps.filter(a => a.user === uid);
  const apply = (tid: string) => {
    const id = `AP-${String(apps.length + 1).padStart(2, '0')}`;
    setApps([...apps, { id, user: uid, training: tid, reason: form.reason, manager: form.manager, status: 'applied', thread: [], interview: 'none', skip: diag !== null && diag >= 80 }]);
    actions.notifyUser('A01', x(`新しい応募 ${id}`, `New application ${id}`), '#/applications');
    setOpen(null); setForm({ reason: '', manager: '' }); setDiag(null);
  };
  return (
    <div className="stack">
      <PageHead title={tt('研修を探す・応募する', 'Find and apply for trainings')} route="/trainings" lead={tt('本人応募のほか、上長・営業の推薦、研修事務局の直接登録、必須割当にも対応します。応募の状態と受講の状態は別に管理します。', 'Besides self-application: manager/sales recommendation, direct enrolment and mandatory assignment. Application and enrolment status are separate.')} />
      <div className="grid3">
        {TRAININGS.map(t => {
          const full = t.taken >= t.cap;
          const a = mine.find(m => m.training === t.id);
          return (
            <Card key={t.id} title={L(t.name)}>
              <dl className="kv small"><dt>{tt('形式', 'Format')}</dt><dd>{L(t.format)}</dd><dt>{tt('開講', 'Starts')}</dt><dd>{fmtDate(t.start, lang)}</dd><dt>{tt('定員', 'Seats')}</dt><dd>{t.taken} / {t.cap}</dd><dt>{tt('参加条件', 'Requirement')}</dt><dd>{L(t.cond)}</dd></dl>
              <Bar value={t.taken} max={t.cap} />
              {a ? <Badge tone="blue">{tt('応募済み', 'Applied')}：{a.status}</Badge>
                : <button className={full ? 'ghost' : ''} onClick={() => setOpen(t.id)}>{full ? tt('待機で応募', 'Join waitlist') : tt('応募する', 'Apply')}</button>}
            </Card>
          );
        })}
      </div>
      {open && (
        <Card title={tt('応募フォーム', 'Application')}>
          <label className="field">{tt('志望理由', 'Why')}<textarea rows={2} value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })} /></label>
          <label className="field">{tt('推薦する上長', 'Recommending manager')}<input value={form.manager} onChange={e => setForm({ ...form, manager: e.target.value })} placeholder={tt('例：課長 田村', 'e.g. Manager Tamura')} /></label>
          <div className="callout info small">
            {tt('事前診断（任意）：経験がある人は、診断の結果で一部の章を免除できます。', 'Optional pre-assessment: experienced learners can skip some chapters.')}
            {diag === null ? <button className="ghost small" onClick={() => setDiag(85)}>{tt('診断を受ける', 'Take it')}</button> : <b> {diag}% — {tt('「通信の基本」を免除', 'skip "Communication basics"')}</b>}
          </div>
          <div className="row gap"><button onClick={() => apply(open)} disabled={!form.reason.trim()}>{tt('応募する', 'Apply')}</button><button className="ghost" onClick={() => setOpen(null)}>{tt('キャンセル', 'Cancel')}</button></div>
        </Card>
      )}
      <Card title={tt('自分の応募', 'My applications')}>
        {mine.length ? <ul className="list">{mine.map(a => (
          <li key={a.id} className="col"><span><b>{a.id}</b> {L(TRAININGS.find(t => t.id === a.training)?.name)} <Badge tone={a.status === 'approved' ? 'green' : a.status === 'rejected' ? 'red' : 'blue'}>{a.status}</Badge></span>
            {a.thread.map((m, i) => <span key={i} className="reply">↳ {L(userById(s, m.by)?.name)}：{m.text}</span>)}</li>
        ))}</ul> : <Empty>{tt('まだ応募していません。', 'No applications yet.')}</Empty>}
      </Card>
    </div>
  );
}

// ------------------------------------------------------------ calendar (F034)

export function Calendar() {
  const { state: s } = useStore();
  const { L, tt } = useT();
  const uid = s.sessionUserId;
  const c = cohortOf(s, uid);
  const month = s.today.slice(0, 7);
  const first = new Date(month + '-01T00:00:00');
  const daysIn = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const events: { d: string; t: string; k: string }[] = [];
  if (c) s.items.forEach(i => events.push({ d: addDays(c.start, i.standardDay - 1), t: L(i.title), k: i.kind === 'test' ? 'test' : i.kind === 'assignment' ? 'due' : 'study' }));
  s.extras.filter(e => e.userId === uid).forEach(e => events.push({ d: e.due, t: L(e.title), k: 'due' }));
  events.push({ d: `${month}-10`, t: tt('ライブ：疎通確認の勘所', 'Live: connectivity tips'), k: 'live' }, { d: '2027-02-08', t: tt('2月生 開講', 'Feb cohort starts'), k: 'study' });
  const cells = [...Array(first.getDay()).fill(null), ...Array.from({ length: daysIn }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)];
  return (
    <div className="stack">
      <PageHead title={tt('カレンダー', 'Calendar')} route="/calendar" lead={tt('研修の予定、テスト・提出・必須学習の期限をまとめて表示します。Outlook との同期は拡張候補です。', 'Trainings, test/submission/mandatory deadlines together. Outlook sync is an extension candidate.')} />
      <div className="cal">
        {(tt('日,月,火,水,木,金,土', 'Sun,Mon,Tue,Wed,Thu,Fri,Sat')).split(',').map(d => <div key={d} className="cal-h">{d}</div>)}
        {cells.map((d, i) => (
          <div key={i} className={`cal-d ${d === s.today ? 'today' : ''} ${d ? '' : 'pad'}`}>
            {d && <span className="cal-n">{Number(d.slice(8))}</span>}
            {d && events.filter(e => e.d === d).map((e, k) => <span key={k} className={`ev ${e.k}`}>{e.t}</span>)}
          </div>
        ))}
      </div>
    </div>
  );
}

// ------------------------------------------------------------ live (F037)

export function Live() {
  const { state: s } = useStore();
  const { tt } = useT();
  const [joined, setJoined] = useState(false);
  const [qs, setQs] = useKV<{ t: string; v: number }[]>('liveqa', [{ t: 'ping の -c オプションの意味は？', v: 5 }, { t: '社内から外に ping できない時は？', v: 3 }]);
  const [q, setQ] = useState('');
  return (
    <div className="stack">
      <PageHead title={tt('ライブ・録画', 'Live & recordings')} route="/live" />
      <div className="grid2">
        <Card title={tt('次のライブ：疎通確認の勘所（2/10 19:00）', 'Next live: connectivity tips (Feb 10, 19:00)')}>
          <div className="video-screen">{joined ? <span className="video-slide">{tt('● 配信中', '● Live')}</span> : <span className="video-slide">{tt('開始前', 'Not started')}</span>}</div>
          <button onClick={() => setJoined(j => !j)}>{joined ? tt('退出', 'Leave') : tt('参加する', 'Join')}</button>
          <p className="muted small">{tt('出欠は参加記録から自動で付きます（講師が修正可）。', 'Attendance is recorded automatically (instructors can adjust).')}</p>
        </Card>
        <Card title="Q&A">
          <ul className="list compact">{[...qs].sort((a, b) => b.v - a.v).map((x2, i) => <li key={i}><span>{x2.t}</span><button className="ghost small" onClick={() => setQs(qs.map(y => y === x2 ? { ...y, v: y.v + 1 } : y))}>▲ {x2.v}</button></li>)}</ul>
          <div className="row gap"><input className="grow" value={q} onChange={e => setQ(e.target.value)} placeholder={tt('質問を投稿', 'Ask a question')} /><button disabled={!q.trim()} onClick={() => { setQs([...qs, { t: q, v: 0 }]); setQ(''); }}>{tt('投稿', 'Post')}</button></div>
        </Card>
      </div>
      <Card title={tt('録画', 'Recordings')}>
        <ul className="list compact">
          <li><span>{tt('1/20 ネットワークの基本 Q&A（52分）', 'Jan 20 Network basics Q&A (52 min)')}</span><span className="muted small">{tt('チャプター：IP 05:10 ／ ポート 18:40 ／ 質疑 31:00', 'Chapters: IP 05:10 / Ports 18:40 / Q&A 31:00')}</span></li>
          <li><span>{tt('1/27 報告書の書き方（35分）', 'Jan 27 Writing reports (35 min)')}</span><span className="muted small">{s.lang === 'ja' ? '字幕あり' : 'Captions'}</span></li>
        </ul>
      </Card>
    </div>
  );
}

// ------------------------------------------------------------ settings (F005 F006 F081 F082 F083)

export function Settings() {
  const { state: s, actions } = useStore();
  const { tt } = useT();
  const [pref, setPref] = useKV(`pref:${s.sessionUserId}`, { remind: 'daily', mute: false, captions: true, large: false, consent: false });
  const set = (p: Partial<typeof pref>) => setPref({ ...pref, ...p });
  return (
    <div className="stack narrow">
      <PageHead title={tt('設定', 'Settings')} route="/settings" />
      <Card title={tt('表示', 'Display')}>
        <div className="row gap wrap"><span>{tt('言語', 'Language')}</span><button className={s.lang === 'ja' ? '' : 'ghost'} onClick={() => actions.setLang('ja')}>日本語</button><button className={s.lang === 'en' ? '' : 'ghost'} onClick={() => actions.setLang('en')}>English</button><span className="muted small">{tt('他の言語は辞書の追加で対応', 'More languages by adding a dictionary')}</span></div>
        <label className="row gap"><input type="checkbox" checked={pref.captions} onChange={e => set({ captions: e.target.checked })} />{tt('動画の字幕を表示', 'Show video captions')}</label>
        <label className="row gap"><input type="checkbox" checked={pref.large} onChange={e => { set({ large: e.target.checked }); document.documentElement.style.fontSize = e.target.checked ? '17px' : ''; }} />{tt('文字を大きくする', 'Larger text')}</label>
      </Card>
      <Card title={tt('通知', 'Notifications')}>
        <label className="field inline">{tt('リマインド', 'Reminders')}<select value={pref.remind} onChange={e => set({ remind: e.target.value })}><option value="daily">{tt('毎日', 'Daily')}</option><option value="weekly">{tt('週1回', 'Weekly')}</option><option value="due">{tt('期限の前日だけ', 'Day before due')}</option></select></label>
        <label className="row gap"><input type="checkbox" checked={pref.mute} onChange={e => set({ mute: e.target.checked })} />{tt('お知らせを一時停止（必須の期限通知は届きます）', 'Pause announcements (mandatory deadline notices still arrive)')}</label>
      </Card>
      <Card title={tt('スマホ・オフライン', 'Mobile & offline')}>
        <p className="small">{tt('ブラウザのメニューから「ホーム画面に追加」でアプリのように使えます。一度開いた画面は電波がなくても表示できます。', 'Use "Add to Home Screen" from the browser menu to use it like an app. Pages you opened once work offline.')}</p>
      </Card>
      <Card title={tt('同意・プライバシー', 'Consent & privacy')}>
        <p className="small">{tt('学習記録は研修の運営と改善に使います。個人メモはあなただけが見られ、AIの分析には使いません。AIに送る内容から個人情報は除きます。', 'Learning records are used to run and improve trainings. Private notes are yours only and never used for AI analysis. Personal data is removed before anything is sent to AI.')}</p>
        <label className="row gap"><input type="checkbox" checked={pref.consent} onChange={e => set({ consent: e.target.checked })} />{tt('内容を確認しました', 'I have read this')}</label>
      </Card>
    </div>
  );
}

// ------------------------------------------------------------ help (F078)

export function Help() {
  const { actions } = useStore();
  const { tt } = useT();
  const [sent, setSent] = useState(false);
  const [msg, setMsg] = useState('');
  const faq = [
    [tt('テストの途中で通信が切れたら？', 'What if I lose connection during a test?'), tt('回答は保存され、受験回数も減りません。もう一度開くと続きから再開できます。', 'Answers are saved and no attempt is used. Open the test again to continue.')],
    [tt('教材が改訂されたら、修了は取り消される？', 'Does a revision cancel my completion?'), tt('取り消されません。どの版で完了したかが記録されます。', 'No. The version you completed on is recorded.')],
    [tt('AIの評価が低かったら不合格？', 'Does a low AI grade mean I fail?'), tt('いいえ。AIの評価は参考で、合否は担当講師が決めます。', 'No. AI grades are a reference; your instructor decides.')],
    [tt('質問は誰に届く？', 'Who receives my question?'), tt('担当講師に届きます。教材の直しが必要なときは教材開発者に回ります。', 'Your instructor. If the content needs fixing it goes to the content developer.')],
  ];
  return (
    <div className="stack narrow">
      <PageHead title={tt('ヘルプ', 'Help')} route="/help" />
      <Card title={tt('よくある質問', 'FAQ')}>{faq.map(([q, a], i) => <details key={i} className="faq"><summary>{q}</summary><p>{a}</p></details>)}</Card>
      <Card title={tt('問い合わせ', 'Contact')}>
        {sent ? <p className="ok">{tt('受け付けました。研修事務局から LMS 内で返信します。', 'Received. The training office will reply inside the LMS.')}</p> : <>
          <textarea rows={3} value={msg} onChange={e => setMsg(e.target.value)} />
          <button disabled={!msg.trim()} onClick={() => { actions.notifyUser('A01', x('問い合わせが届きました', 'New support request'), '#/notifications'); setSent(true); }}>{tt('送信', 'Send')}</button></>}
      </Card>
    </div>
  );
}

// ------------------------------------------------------------ search (F041 F042)

export function Search() {
  const { state: s } = useStore();
  const { L, tt } = useT();
  const [q, setQ] = useState('');
  const [misses, setMisses] = useKV<string[]>('searchMiss', ['VLAN', 'DNS 設定']);
  const norm = (t: string) => t.toLowerCase().normalize('NFKC').replace(/\s/g, '');
  const hits = useMemo(() => {
    if (!q.trim()) return [];
    const n = norm(q);
    const out: { href: string; title: string; where: string }[] = [];
    s.materials.forEach(m => latest(m).chapters.forEach(ch => ch.elements.forEach(el => {
      const hay = norm(`${L(m.title)} ${L(ch.title)} ${L(el.title)} ${L(el.body)} ${(el.segments ?? []).map(sg => L(sg.text)).join(' ')}`);
      if (hay.includes(n) || (n.length > 2 && hay.includes(n.slice(0, -1)))) out.push({ href: `#/learn/${m.id}/${ch.id}`, title: `${L(ch.title)} — ${L(el.title)}`, where: L(m.title) });
    })));
    return out;
  }, [q, s.materials, s.lang]); // eslint-disable-line
  const recos = [x('ネットワークのしくみ — 疎通確認（演習）', 'How Networks Work — Connectivity check'), x('今日の復習（5問）', 'Daily review (5 cards)'), x('ライブ録画：報告書の書き方', 'Recording: writing reports')];
  return (
    <div className="stack narrow">
      <PageHead title={tt('検索', 'Search')} route="/search" />
      <input className="wide big" value={q} onChange={e => setQ(e.target.value)} onBlur={() => q.trim() && !hits.length && !misses.includes(q.trim()) && setMisses([...misses, q.trim()])} placeholder={tt('例：ping、ポート、報告書', 'e.g. ping, port, report')} aria-label="search" autoFocus />
      {q.trim() && (hits.length ? <ul className="list">{hits.map((h, i) => <li key={i}><a href={h.href}>{h.title}</a><span className="muted small">{h.where}</span></li>)}</ul>
        : <Empty>{tt('見つかりませんでした。この語は「検索失敗」として教材改善に使われます。', 'No results. This term is logged as a failed search to improve content.')}</Empty>)}
      <Card title={tt('あなたへのおすすめ（AI）', 'Recommended for you (AI)')}>
        <ul className="list compact">{recos.map((r, i) => <li key={i}>{L(r)}</li>)}</ul>
        <p className="muted small">{tt('遅れている項目と過去の質問から選んでいます。', 'Chosen from items you are behind on and your questions.')}</p>
      </Card>
    </div>
  );
}
