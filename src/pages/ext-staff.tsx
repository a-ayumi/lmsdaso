import { useMemo, useState } from 'react';
import { useKV, useStore } from '../store';
import { useT } from '../i18n';
import { addDays, bucketOf, download, fmtDate, fmtDateTime, isComplete, latest, learners, toCsv, userById } from '../logic';
import { Badge, Bar, Card, Empty, Modal, PageHead, Stat, Tabs } from '../components/ui';
import { Icon } from '../components/icons';
import { DemoNote } from '../components/demo';
import { APPS_KEY, QUALS_KEY, Radar, SEED_APPS, SEED_QUALS, TRAININGS, type Application } from './ext-learner';
import type { L, Role } from '../types';
import { toast } from '../toast';

const x = (ja: string, en: string): L => ({ ja, en });

// ================================================================ instructor

export function Attendance() {
  const { state: s } = useStore();
  const { L, tt } = useT();
  const me = s.sessionUserId;
  const mine = learners(s).filter(u => s.instructorOf[u.id] === me).slice(0, 12);
  const [att, setAtt] = useKV<Record<string, string>>(`att:${me}`, {});
  const [wait, setWait] = useKV<string[]>(`wait:${me}`, ['L088', 'L093']);
  const opts: [string, string][] = [['present', tt('出席', 'Present')], ['late', tt('遅刻', 'Late')], ['absent', tt('欠席', 'Absent')], ['transfer', tt('振替', 'Transfer')]];
  return (
    <div className="stack">
      <PageHead title={tt('出欠・振替', 'Attendance & transfers')} route="/attendance" lead={tt('集合研修・ライブの出欠。欠席者は別の回へ振替、空きが出たら待機者を繰り上げます。', 'Attendance for classroom and live sessions. Transfer absentees; move waitlisted learners up when seats free.')} />
      {!mine.length ? <Empty>{tt('担当する受講生はいません（権限により表示されません）。', 'No learners in your charge (hidden by access control).')}</Empty> : (
        <Card title={tt('2/10 ライブ：疎通確認の勘所', 'Feb 10 live: connectivity tips')}>
          <table><thead><tr><th>{tt('受講生', 'Learner')}</th><th>{tt('出欠', 'Attendance')}</th></tr></thead>
            <tbody>{mine.map(u => (
              <tr key={u.id}><td>{L(u.name)} <span className="muted small">{u.id}</span></td>
                <td><div className="seg small-seg">{opts.map(([k, t]) => <button key={k} className={(att[u.id] ?? 'present') === k ? 'on' : ''} onClick={() => setAtt({ ...att, [u.id]: k })}>{t}</button>)}</div></td></tr>
            ))}</tbody></table>
          <p className="muted small">{tt(`出席 ${mine.filter(u => (att[u.id] ?? 'present') === 'present').length} ／ 欠席 ${Object.values(att).filter(v => v === 'absent').length} ／ 振替 ${Object.values(att).filter(v => v === 'transfer').length}`, `Present ${mine.filter(u => (att[u.id] ?? 'present') === 'present').length} / Absent ${Object.values(att).filter(v => v === 'absent').length} / Transfer ${Object.values(att).filter(v => v === 'transfer').length}`)}</p>
        </Card>
      )}
      <Card title={tt('待機者', 'Waitlist')}>
        {wait.length ? <ul className="list compact">{wait.map(id => <li key={id}><span>{L(userById(s, id)?.name)} {id}</span><button className="ghost small" onClick={() => setWait(wait.filter(w => w !== id))}>{tt('繰り上げる', 'Move up')}</button></li>)}</ul> : <Empty>{tt('待機者はいません。', 'Nobody waiting.')}</Empty>}
      </Card>
    </div>
  );
}

export function Exceptions() {
  const { state: s, actions } = useStore();
  const { L, tt, lang } = useT();
  const me = s.sessionUserId;
  const mineIds = new Set(learners(s).filter(u => s.instructorOf[u.id] === me).map(u => u.id));
  const out = learners(s).filter(u => mineIds.has(u.id) && s.attempts.filter(a => a.userId === u.id && a.status === 'submitted').length >= 2 && !s.attempts.some(a => a.userId === u.id && a.passed));
  const atts = s.attempts.filter(a => mineIds.has(a.userId) && a.status === 'submitted').slice(-8).reverse();
  const [fix, setFix] = useState<{ id: string; score: number; reason: string } | null>(null);
  const [reason, setReason] = useState(tt('通信障害による救済', 'Relief for a network outage'));
  return (
    <div className="stack">
      <PageHead title={tt('受験の例外・採点訂正', 'Test exceptions & corrections')} route="/exceptions" lead={tt('回数の追加や採点の訂正は、理由と確定者を必ず記録します（操作履歴に残ります）。', 'Extra attempts and corrections always record a reason and who confirmed them (kept in the activity log).')} />
      <Card title={tt('回数を使い切った受講生', 'Learners out of attempts')}>
        <label className="field">{tt('理由', 'Reason')}<input value={reason} onChange={e => setReason(e.target.value)} /></label>
        {out.length ? <ul className="list compact">{out.map(u => <li key={u.id}><span>{L(u.name)} {u.id}</span><button className="small" onClick={() => actions.grantAttempt(u.id, reason)}>{tt('1回追加', '+1 attempt')}</button></li>)}</ul>
          : <Empty>{tt('該当者はいません。下の一覧から個別に追加することもできます。', 'Nobody. You can also grant individually below.')}</Empty>}
      </Card>
      <Card title={tt('最近の受験', 'Recent attempts')}>
        {atts.length ? <table><thead><tr><th>{tt('受講生', 'Learner')}</th><th>{tt('提出', 'Submitted')}</th><th>{tt('得点', 'Score')}</th><th /></tr></thead>
          <tbody>{atts.map(a => <tr key={a.id}><td>{L(userById(s, a.userId)?.name)}</td><td>{fmtDateTime(a.submittedAt, lang)}</td><td>{a.score}</td>
            <td className="row gap"><button className="ghost small" onClick={() => setFix({ id: a.id, score: a.score ?? 0, reason: '' })}>{tt('採点訂正', 'Correct')}</button><button className="ghost small" onClick={() => actions.grantAttempt(a.userId, reason)}>{tt('回数追加', '+1')}</button></td></tr>)}</tbody></table>
          : <Empty>{tt('担当する受講生の受験はありません。', 'No attempts from your learners.')}</Empty>}
      </Card>
      {fix && (
        <Modal title={tt('採点訂正', 'Correct score')} onClose={() => setFix(null)}>
          <label className="field">{tt('訂正後の得点', 'New score')}<input type="number" min={0} max={100} value={fix.score} onChange={e => setFix({ ...fix, score: Number(e.target.value) })} /></label>
          <label className="field">{tt('理由（必須）', 'Reason (required)')}<input value={fix.reason} onChange={e => setFix({ ...fix, reason: e.target.value })} placeholder={tt('例：設問3の正答設定の誤り', 'e.g. wrong key for Q3')} /></label>
          <button disabled={!fix.reason.trim()} onClick={() => { actions.correctScore(fix.id, fix.score, fix.reason); setFix(null); }}>{tt('訂正する', 'Correct')}</button>
        </Modal>
      )}
    </div>
  );
}

// ================================================================ developer

export function Bank() {
  const { state: s } = useStore();
  const { L, tt } = useT();
  const base = s.tests[0].questions.map(q => ({ id: q.id, text: L(q.text), tag: 'network', ai: false }));
  const [extra, setExtra] = useKV<{ id: string; text: string; tag: string; ai: boolean }[]>('bank', []);
  const [cfg, setCfg] = useKV('bankcfg', { random: true, count: 5 });
  const [busy, setBusy] = useState(false);
  const gen = () => {
    setBusy(true);
    setTimeout(() => {
      setExtra([...extra,
        { id: `g${extra.length + 1}`, text: tt('ping は通るが Web が開けない。まず確認するのは？', 'Ping works but the web page does not open. What do you check first?'), tag: 'network', ai: true },
        { id: `g${extra.length + 2}`, text: tt('疎通確認の報告で「次の確認先」を書く理由は？', 'Why include the "next check" in a connectivity report?'), tag: 'report', ai: true }]);
      setBusy(false);
    }, 1300);
  };
  const all = [...base, ...extra];
  return (
    <div className="stack">
      <PageHead title={tt('問題バンク', 'Question bank')} route="/bank" lead={tt('設問をためておき、テストごとに出題数とランダム出題を設定します。AIの下書きは人が確認してから使います。', 'Keep questions in a bank; set count and random order per test. AI drafts are reviewed by a person before use.')} />
      <Card title={tt('F1 確認テストの出題設定', 'F1 check test settings')}>
        <div className="row gap wrap">
          <label className="row gap"><input type="checkbox" checked={cfg.random} onChange={e => setCfg({ ...cfg, random: e.target.checked })} />{tt('ランダムに出題', 'Random order')}</label>
          <label className="field inline">{tt('出題数', 'Questions')}<select value={cfg.count} onChange={e => setCfg({ ...cfg, count: Number(e.target.value) })}>{[5, 6, 7].map(n => <option key={n}>{n}</option>)}</select></label>
          <span className="muted small">{tt(`バンク ${all.length} 問から出題`, `Drawn from ${all.length} in the bank`)}</span>
        </div>
      </Card>
      <Card title={tt('設問', 'Questions')} actions={<button className="small" onClick={gen} disabled={busy}>{busy ? <span className="spinner" /> : tt('AIで設問の下書きを作る', 'Draft questions with AI')}</button>}>
        <table><thead><tr><th>ID</th><th>{tt('設問', 'Question')}</th><th>{tt('分類', 'Tag')}</th><th /></tr></thead>
          <tbody>{all.map(q => <tr key={q.id}><td>{q.id}</td><td>{q.text}</td><td>{q.tag}</td><td>{q.ai && <Badge tone="violet">{tt('AI下書き・要確認', 'AI draft')}</Badge>}</td></tr>)}</tbody></table>
      </Card>
    </div>
  );
}

export function Authoring() {
  const { state: s, actions } = useStore();
  const { L, tt, lang } = useT();
  const [wf, setWf] = useKV<Record<string, { state: 'draft' | 'review' | 'approved' | 'scheduled'; at?: string }>>('wf', {});
  const [archived, setArchived] = useKV<string[]>('archived', ['MAT-000090']);
  const [copies, setCopies] = useKV<string[]>('copies', []);
  const [importRows, setImportRows] = useState<string[][] | null>(null);
  const flow = ['draft', 'review', 'approved', 'scheduled'] as const;
  const label = { draft: tt('下書き', 'Draft'), review: tt('レビュー中', 'In review'), approved: tt('承認済み', 'Approved'), scheduled: tt('予約公開', 'Scheduled') };
  return (
    <div className="stack">
      <PageHead title={tt('教材の管理', 'Content management')} route="/authoring" lead={tt('レビュー・承認・予約公開・巻き戻し、テンプレートからの作成、一括取り込み、アーカイブ。', 'Review, approval, scheduled publishing, rollback, templates, bulk import and archive.')} />
      <Card title={tt('教材一覧', 'Materials')}>
        <table><thead><tr><th>{tt('教材', 'Material')}</th><th>{tt('公開版', 'Live')}</th><th>{tt('次の版の状態', 'Next version')}</th><th /></tr></thead>
          <tbody>{s.materials.map(m => {
            const w = wf[m.id] ?? { state: 'draft' as const };
            const i = flow.indexOf(w.state);
            return (
              <tr key={m.id}><td><b>{L(m.title)}</b><div className="muted small">{m.id}</div></td><td>v{latest(m).version}</td>
                <td><ol className="steps">{flow.map((f, k) => <li key={f} className={k <= i ? 'on' : ''}>{label[f]}</li>)}</ol>{w.at && <span className="muted small">{fmtDate(w.at, lang)}</span>}</td>
                <td className="row gap wrap">
                  {i < 3 && <button className="ghost small" onClick={() => setWf({ ...wf, [m.id]: { state: flow[i + 1], at: flow[i + 1] === 'scheduled' ? addDays(s.today, 7) : undefined } })}>{tt('次へ進める', 'Advance')}</button>}
                  {m.versions.length > 1 && <button className="ghost small" onClick={() => { if (confirm(tt('1つ前の版に戻しますか？（新しい版として公開し直します）', 'Roll back to the previous version? (republished as a new version)'))) actions.log(x(`${m.id} を v${m.versions.length - 1} に巻き戻し`, `Rolled ${m.id} back to v${m.versions.length - 1}`), m.id); }}>{tt('巻き戻し', 'Roll back')}</button>}
                  <button className="ghost small" onClick={() => setCopies([...copies, `${m.id}-copy${copies.length + 1}`])}>{tt('複製', 'Duplicate')}</button>
                  <button className="ghost small" onClick={() => setArchived([...archived, m.id])} disabled={archived.includes(m.id)}>{tt('アーカイブ', 'Archive')}</button>
                </td></tr>
            );
          })}</tbody></table>
        {copies.length > 0 && <p className="small">{tt('複製した下書き：', 'Duplicated drafts: ')}{copies.join(', ')}</p>}
      </Card>
      <div className="grid2">
        <Card title={tt('テンプレートから作成', 'Create from template')}>
          <ul className="list compact">{[x('講義＋確認テスト', 'Lecture + check test'), x('演習＋報告書提出', 'Exercise + report'), x('動画＋アンケート', 'Video + survey')].map((t, i) => <li key={i}><span>{L(t)}</span><button className="ghost small" onClick={() => setCopies([...copies, `TPL-${i + 1}-${copies.length + 1}`])}>{tt('作成', 'Create')}</button></li>)}</ul>
        </Card>
        <Card title={tt('一括取り込み（CSV）', 'Bulk import (CSV)')}>
          <button className="ghost" onClick={() => setImportRows([['MAT-000201', 'Linux 入門', 'ch1-3', 'OK'], ['MAT-000202', 'SQL 入門', 'ch1-2', 'OK'], ['MAT-000123', 'ネットワークのしくみ', '-', tt('重複：既存', 'Duplicate')]])}>{tt('サンプルCSVを読み込む', 'Load sample CSV')}</button>
          {importRows && <><table><tbody>{importRows.map((r, i) => <tr key={i}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>)}</tbody></table><p className="small">{tt('取り込み 2件 ／ 除外 1件（重複）', 'Import 2 / skip 1 (duplicate)')}</p></>}
        </Card>
      </div>
      <Card title={tt('アーカイブ', 'Archive')}>
        <ul className="list compact">{archived.map(a => <li key={a}><span>{a}</span><button className="ghost small" onClick={() => setArchived(archived.filter(y => y !== a))}>{tt('復元', 'Restore')}</button></li>)}</ul>
        <p className="muted small">{tt('アーカイブしても受講履歴は残ります。', 'Archiving keeps learning history.')}</p>
      </Card>
    </div>
  );
}

export function ContentAnalytics() {
  const { state: s } = useStore();
  const { L, tt } = useT();
  const [misses] = useKV<string[]>('searchMiss', ['VLAN', 'DNS 設定']);
  const qs = s.tests[0].questions;
  const rates = [92, 81, 64, 47, 88];
  return (
    <div className="stack">
      <PageHead title={tt('教材の品質分析', 'Content quality')} route="/content-analytics" lead={tt('設問の正答率、章ごとの離脱、検索で見つからなかった語から、直すべき箇所を見つけます。', 'Find what to fix from item correctness, chapter drop-off and failed searches.')} />
      <div className="grid2">
        <Card title={tt('設問別の正答率（F1 確認テスト）', 'Correct rate by question (F1 test)')}>
          <div className="bars">{qs.map((q, i) => <div key={q.id} className="bars-row"><span className="bar-label" title={L(q.text)}>{q.id}</span><Bar value={rates[i]} /><span className="num">{rates[i]}%</span></div>)}</div>
          <p className="small">{tt('q4 は正答率が低めです。「packet loss」の説明を教材に追加する候補です。', 'q4 is low. Consider explaining "packet loss" in the material.')}</p>
        </Card>
        <Card title={tt('章ごとの離脱', 'Drop-off by chapter')}>
          <div className="bars">{s.items.filter(i => i.kind === 'chapter').map((it, k) => <div key={it.id} className="bars-row"><span className="bar-label">{L(it.title)}</span><Bar value={[4, 12, 22, 9][k] ?? 5} max={30} /><span className="num">{[4, 12, 22, 9][k] ?? 5}%</span></div>)}</div>
          <p className="muted small">{tt('章を開いたまま7日以上進まなかった割合（1月生）', 'Share who opened a chapter but did not move on for 7+ days (Jan cohort)')}</p>
        </Card>
      </div>
      <Card title={tt('検索で見つからなかった語', 'Failed searches')}>
        <div className="row gap wrap">{misses.map(m => <Badge key={m}>{m}</Badge>)}</div>
        <p className="muted small">{tt('受講生が検索して結果ゼロだった語です。教材の追加候補になります。', 'Terms learners searched with zero results — candidates for new content.')}</p>
      </Card>
    </div>
  );
}

// ================================================================ operator

export function Applications() {
  const { state: s, actions } = useStore();
  const { L, tt } = useT();
  const [apps, setApps] = useKV<Application[]>(APPS_KEY, SEED_APPS);
  const [reply, setReply] = useState<Record<string, string>>({});
  const upd = (id: string, p: Partial<Application>, note?: L) => {
    setApps(apps.map(a => a.id === id ? { ...a, ...p } : a));
    const a = apps.find(y => y.id === id)!;
    if (note) actions.notifyUser(a.user, note, '#/trainings');
  };
  const iv: Record<Application['interview'], string> = { none: tt('なし', 'None'), link_sent: tt('予約リンク送付済み', 'Link sent'), booked: tt('予約済み', 'Booked'), held: tt('実施済み', 'Held') };
  return (
    <div className="stack">
      <PageHead title={tt('応募・承認', 'Applications')} route="/applications" lead={tt('研修ごとに承認の要否・参加条件を設定。応募と受講は別の状態で管理し、面談は「予約リンク送付・予約済み・実施済み」を分けて記録します。', 'Approval and requirements per training. Applications and enrolments are separate states; interviews track link sent / booked / held.')} />
      {apps.map(a => {
        const t = TRAININGS.find(tr => tr.id === a.training)!;
        return (
          <Card key={a.id} title={<>{a.id} {L(userById(s, a.user)?.name)} → {L(t.name)}</>} actions={<Badge tone={a.status === 'approved' ? 'green' : a.status === 'rejected' ? 'red' : a.status === 'waitlist' ? 'amber' : 'blue'}>{a.status}</Badge>}>
            <dl className="kv small"><dt>{tt('志望理由', 'Reason')}</dt><dd>{a.reason}</dd><dt>{tt('推薦', 'Recommended by')}</dt><dd>{a.manager || '—'}</dd><dt>{tt('定員', 'Seats')}</dt><dd>{t.taken} / {t.cap}</dd>
              <dt>{tt('面談', 'Interview')}</dt><dd>{iv[a.interview]} {a.interview !== 'held' && <button className="ghost small" onClick={() => upd(a.id, { interview: a.interview === 'none' ? 'link_sent' : a.interview === 'link_sent' ? 'booked' : 'held' })}>{tt('次へ', 'Next')}</button>}</dd>
              {a.skip && <><dt>{tt('事前診断', 'Pre-assessment')}</dt><dd>{tt('一部免除', 'Partial skip')}</dd></>}</dl>
            {a.thread.map((m, i) => <p key={i} className="reply">↳ {L(userById(s, m.by)?.name)}：{m.text}</p>)}
            <div className="row gap wrap">
              <button className="small" onClick={() => upd(a.id, { status: 'approved' }, x(`${a.id} が承認されました`, `${a.id} was approved`))} disabled={a.status === 'approved'}>{tt('承認', 'Approve')}</button>
              <button className="ghost small" onClick={() => upd(a.id, { status: 'waitlist' }, x(`${a.id} は待機になりました`, `${a.id} is waitlisted`))}>{tt('待機', 'Waitlist')}</button>
              <button className="ghost small" onClick={() => upd(a.id, { status: 'rejected' }, x(`${a.id} は見送りになりました`, `${a.id} was declined`))}>{tt('見送り', 'Decline')}</button>
              <input className="grow" value={reply[a.id] ?? ''} onChange={e => setReply({ ...reply, [a.id]: e.target.value })} placeholder={tt('返信（応募者に届きます）', 'Reply (sent to the applicant)')} />
              <button className="ghost small" disabled={!(reply[a.id] ?? '').trim()} onClick={() => { upd(a.id, { thread: [...a.thread, { by: s.sessionUserId, text: reply[a.id] }] }, x(`${a.id} に返信があります`, `Reply on ${a.id}`)); setReply({ ...reply, [a.id]: '' }); }}>{tt('送信', 'Send')}</button>
            </div>
          </Card>
        );
      })}
    </div>
  );
}

export function Cohorts() {
  const { state: s } = useStore();
  const { L, tt, lang } = useT();
  const [extra, setExtra] = useKV<{ name: string; start: string; format: string; cap: number }[]>('cohorts', []);
  const [f, setF] = useState({ name: tt('F1 2027年4月生', 'F1 Apr 2027 cohort'), start: '2027-04-05', format: 'online', cap: 50 });
  const fmt: Record<string, string> = { online: tt('オンライン', 'Online'), classroom: tt('集合', 'Classroom'), self: tt('自己学習', 'Self-paced'), blended: tt('混合', 'Blended') };
  return (
    <div className="stack">
      <PageHead title={tt('開講回・講師割当', 'Cohorts & instructors')} route="/cohorts" lead={tt('研修マスターと開講回を分けて管理します。開講回ごとに募集・定員・形式・担当講師を設定します。', 'Training masters and cohorts are separate. Each cohort has its own recruitment, seats, format and instructors.')} />
      <Card title={tt('研修 F1 の開講回', 'F1 cohorts')}>
        <table><thead><tr><th>{tt('開講回', 'Cohort')}</th><th>{tt('開始', 'Start')}</th><th>{tt('形式', 'Format')}</th><th>{tt('受講生', 'Learners')}</th><th>{tt('担当講師', 'Instructors')}</th><th>{tt('教材の版', 'Version')}</th></tr></thead>
          <tbody>
            {s.cohorts.map((c, i) => <tr key={c.id}><td>{L(c.name)}</td><td>{fmtDate(c.start, lang)}</td><td>{fmt.online}</td><td>{learners(s, c.id).length} / 50</td><td>{[0, 1].map(k => L(userById(s, `T0${i * 2 + k + 1}`)?.name)).join(', ')}</td><td>v{c.materialVersion}</td></tr>)}
            {extra.map((c, i) => <tr key={i}><td>{c.name}</td><td>{fmtDate(c.start, lang)}</td><td>{fmt[c.format]}</td><td>0 / {c.cap}</td><td className="muted">{tt('未割当', 'Not assigned')}</td><td>v{latest(s.materials[1]).version}</td></tr>)}
          </tbody></table>
      </Card>
      <Card title={tt('開講回を追加', 'Add a cohort')}>
        <div className="form-grid">
          <label className="field">{tt('名称', 'Name')}<input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></label>
          <label className="field">{tt('開始日', 'Start')}<input type="date" value={f.start} onChange={e => setF({ ...f, start: e.target.value })} /></label>
          <label className="field">{tt('形式', 'Format')}<select value={f.format} onChange={e => setF({ ...f, format: e.target.value })}>{Object.entries(fmt).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label className="field">{tt('定員', 'Seats')}<input type="number" value={f.cap} onChange={e => setF({ ...f, cap: Number(e.target.value) })} /></label>
        </div>
        <button onClick={() => setExtra([...extra, f])}>{tt('追加', 'Add')}</button>
      </Card>
    </div>
  );
}

export function Surveys() {
  const { state: s } = useStore();
  const { tt } = useT();
  const [anon, setAnon] = useKV('surveyAnon', true);
  const live = s.surveys.filter(v => v.elementId === 'e140-3');
  const dist = [2, 4, 9, 21, 14];
  live.forEach(v => dist[v.rating - 1]++);
  const n = dist.reduce((a, b) => a + b, 0);
  const avg = (dist.reduce((a, b, i) => a + b * (i + 1), 0) / n).toFixed(2);
  return (
    <div className="stack">
      <PageHead title={tt('アンケート集計', 'Survey results')} route="/surveys" />
      <Card title={tt('情報セキュリティの基本 —「この章は分かりやすかったですか？」', 'Information security basics — "Was this chapter easy to understand?"')} actions={<label className="row gap small"><input type="checkbox" checked={anon} onChange={e => setAnon(e.target.checked)} />{tt('匿名で集計', 'Anonymous')}</label>}>
        <div className="grid3"><Stat label={tt('回答数', 'Responses')} value={n} /><Stat label={tt('平均', 'Average')} value={avg} sub="/ 5" /></div>
        <div className="bars">{dist.map((d, i) => <div key={i} className="bars-row"><span className="bar-label">{i + 1}</span><Bar value={d} max={Math.max(...dist)} /><span className="num">{d}</span></div>)}</div>
        {!anon && <p className="small">{tt('回答者：', 'Respondents: ')}{live.map(v => v.userId).join(', ') || '—'}</p>}
        <p className="muted small">{tt('全コース共通のアンケートは既存の Forms を使う案もあります（未決）。', 'Using existing Forms for company-wide surveys is still an option (open).')}</p>
      </Card>
    </div>
  );
}

export function Reports() {
  const { state: s, actions } = useStore();
  const { L, tt } = useT();
  const [sched, setSched] = useKV<{ name: string; freq: string; to: string }[]>('reports', [{ name: tt('週次 進捗レポート', 'Weekly progress'), freq: 'weekly', to: tt('研修運用チーム', 'Training ops team') }]);
  const run = () => {
    const rows: (string | number)[][] = [[tt('開講回', 'Cohort'), tt('受講生', 'Learners'), tt('修了', 'Completed'), tt('遅れ', 'Behind'), tt('講師確認待ち', 'Awaiting review')]];
    s.cohorts.forEach(c => {
      const ls = learners(s, c.id);
      rows.push([L(c.name), ls.length, ls.filter(u => isComplete(s, u.id)).length,
        ls.filter(u => s.items.some(i => bucketOf(s, u.id, i).bucket === 'overdue')).length,
        ls.filter(u => s.items.some(i => bucketOf(s, u.id, i).bucket === 'awaiting')).length]);
    });
    download(`report_${s.today}.csv`, toCsv(rows));
    actions.logExport('report');
  };
  return (
    <div className="stack">
      <PageHead title={tt('レポート', 'Reports')} route="/reports" lead={tt('開講・進捗・テスト・教材品質・資格・応募・利用状況など。定期出力を登録すると、指定日に自動で作られます。', 'Cohorts, progress, tests, content quality, certifications, applications and usage. Scheduled reports run automatically.')} />
      <DemoNote>{tt('定期出力は「今すぐ実行」で結果を確認できます。', 'Use "Run now" to see a scheduled report.')}</DemoNote>
      <Card title={tt('定期レポート', 'Scheduled reports')}>
        <table><thead><tr><th>{tt('名称', 'Name')}</th><th>{tt('頻度', 'Frequency')}</th><th>{tt('送り先', 'To')}</th><th /></tr></thead>
          <tbody>{sched.map((r, i) => <tr key={i}><td>{r.name}</td><td>{r.freq}</td><td>{r.to}</td><td><button className="ghost small" onClick={run}>{tt('今すぐ実行（CSV）', 'Run now (CSV)')}</button></td></tr>)}</tbody></table>
        <button className="ghost small" onClick={() => setSched([...sched, { name: tt('月次 資格・AIランク', 'Monthly certifications & AI rank'), freq: 'monthly', to: tt('人材開発部', 'Talent development') }])}>{tt('＋ 追加', '+ Add')}</button>
      </Card>
    </div>
  );
}

export function Articles() {
  const { state: s } = useStore();
  const { tt, lang } = useT();
  const [posts, setPosts] = useKV<{ title: string; status: 'draft' | 'review' | 'scheduled' | 'published'; at: string }[]>('articles', [
    { title: tt('2月生のみなさんへ：研修の進め方', 'To the February cohort: how the training works'), status: 'published', at: '2027-01-30' },
    { title: tt('先輩インタビュー：インフラ1年目の1日', 'Interview: a day in the first year of infrastructure'), status: 'scheduled', at: '2027-02-05' },
  ]);
  const [title, setTitle] = useState('');
  const next = { draft: 'review', review: 'scheduled', scheduled: 'published', published: 'published' } as const;
  return (
    <div className="stack">
      <PageHead title={tt('お知らせ・記事', 'News & articles')} route="/articles" />
      <Card>
        <table><tbody>{posts.map((p, i) => <tr key={i}><td>{p.title}</td><td><Badge tone={p.status === 'published' ? 'green' : 'blue'}>{p.status}</Badge></td><td>{fmtDate(p.at, lang)}</td>
          <td>{p.status !== 'published' && <button className="ghost small" onClick={() => setPosts(posts.map(q => q === p ? { ...q, status: next[q.status] } : q))}>{tt('次へ', 'Advance')}</button>}</td></tr>)}</tbody></table>
        <div className="row gap"><input className="grow" value={title} onChange={e => setTitle(e.target.value)} placeholder={tt('記事のタイトル', 'Title')} /><button disabled={!title.trim()} onClick={() => { setPosts([...posts, { title, status: 'draft', at: addDays(s.today, 3) }]); setTitle(''); }}>{tt('下書き作成', 'Create draft')}</button></div>
        <p className="muted small">{tt('下書き → レビュー → 予約公開 → 公開。AIによる文案作成は拡張候補。', 'Draft → review → scheduled → published. AI drafting is an extension candidate.')}</p>
      </Card>
    </div>
  );
}

// ================================================================ admin

// ---------------------------------------------------------------- users & tags (flat tags, no hierarchy)

type TagCat = 'role' | 'dept' | 'cohort' | 'free';
interface TagDef { id: string; cat: TagCat; name: L; rule?: L }
const TAG_CAT: Record<TagCat, L> = { role: x('役割', 'Role'), dept: x('所属', 'Department'), cohort: x('開講回', 'Cohort'), free: x('任意', 'Custom') };
const ROLE_TAG: Record<Role, L> = { learner: x('受講生', 'Learner'), instructor: x('講師', 'Instructor'), developer: x('教材開発', 'Content'), admin: x('システム管理', 'Admin'), sales: x('営業・CA', 'Sales'), executive: x('部長', 'Dept head') };
const SEED_FREE: TagDef[] = [
  { id: 'free:ai', cat: 'free', name: x('AI活用 勉強会', 'AI study group'), rule: x('AIランク Lv1 以上で自動で付く', 'Added automatically at AI rank Lv1+') },
  { id: 'free:mid', cat: 'free', name: x('中途入社', 'Mid-career hire') },
  { id: 'free:mentor', cat: 'free', name: x('メンター', 'Mentor') },
];
const SEED_USER_TAGS: Record<string, string[]> = {
  L001: ['free:ai'], L004: ['free:mid'], L009: ['free:mid', 'free:ai'], L013: ['free:ai'], L021: ['free:mid'], L033: ['free:ai'], L047: ['free:mid'], L051: ['free:mid'], L062: ['free:ai'],
  T01: ['free:mentor', 'role:developer'], D01: ['free:mentor'],
};
/** Tags that come from HR / cohort data, plus the ones people added. */
function tagsOf(u: { id: string; role: Role; dept?: L; cohortId?: string }, manual: Record<string, string[]>): { id: string; auto: boolean }[] {
  const auto = [`role:${u.role}`, ...(u.dept ? [`dept:${u.dept.ja}`] : []), ...(u.cohortId ? [`cohort:${u.cohortId}`] : [])];
  return [...auto.map(id => ({ id, auto: true })), ...(manual[u.id] ?? []).filter(id => !auto.includes(id)).map(id => ({ id, auto: false }))];
}

export function Users() {
  const { state: s, actions } = useStore();
  const { L, tt } = useT();
  const [tab, setTab] = useState<'users' | 'tags' | 'bulk' | 'quals' | 'moves'>('users');
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState<string[]>([]);
  const [sel, setSel] = useState<string[]>([]);
  const [pick, setPick] = useState('');
  const [manual, setManual] = useKV<Record<string, string[]>>('tags:user', SEED_USER_TAGS);
  const [free, setFree] = useKV<TagDef[]>('tags:defs', SEED_FREE);
  const [newName, setNewName] = useState('');
  const [newRule, setNewRule] = useState('');
  const [quals, setQuals] = useKV(QUALS_KEY, SEED_QUALS);
  const [moves, setMoves] = useKV<{ id: string; type: string; to: string }[]>('moves', [{ id: 'L041', type: tt('異動', 'Transfer'), to: tt('アプリ開発部', 'App Development') }]);
  const [bulk, setBulk] = useState(false);

  const defs: TagDef[] = useMemo(() => {
    const d: TagDef[] = (Object.keys(ROLE_TAG) as Role[]).map(r => ({ id: `role:${r}`, cat: 'role', name: ROLE_TAG[r] }));
    const depts = new Map<string, L>(); s.users.forEach(u => u.dept && depts.set(u.dept.ja, u.dept));
    depts.forEach((n, ja) => d.push({ id: `dept:${ja}`, cat: 'dept', name: n }));
    s.cohorts.forEach(c => d.push({ id: `cohort:${c.id}`, cat: 'cohort', name: c.name }));
    return [...d, ...free];
  }, [s.users, s.cohorts, free]);
  const def = (id: string) => defs.find(d => d.id === id);
  const tagged = useMemo(() => s.users.map(u => ({ u, tags: tagsOf(u, manual) })), [s.users, manual]);
  const count = (id: string) => tagged.filter(r => r.tags.some(g => g.id === id)).length;
  const rows = tagged.filter(({ u, tags }) => (!q || `${u.id} ${L(u.name)} ${L(u.title)}`.toLowerCase().includes(q.toLowerCase())) && filter.every(f => tags.some(g => g.id === f)));
  const addFilter = (id: string) => !filter.includes(id) && setFilter([...filter, id]);
  const setTag = (uids: string[], id: string, on: boolean) => {
    const m = { ...manual };
    uids.forEach(uid => { const cur = m[uid] ?? []; m[uid] = on ? (cur.includes(id) ? cur : [...cur, id]) : cur.filter(z => z !== id); });
    setManual(m);
  };
  const Chip = ({ id, auto, uid }: { id: string; auto?: boolean; uid?: string }) => {
    const d = def(id); if (!d) return null;
    return <span className={`tag ${d.cat}`} role="button" tabIndex={0} title={auto ? tt('人事・開講回のデータから自動で付いています', 'Set from HR / cohort data') : TAG_CAT[d.cat] && L(TAG_CAT[d.cat])} onClick={() => { addFilter(id); setTab('users'); }} onKeyDown={e => e.key === 'Enter' && addFilter(id)}>
      {L(d.name)}{uid && !auto && <button className="x" aria-label={tt('外す', 'Remove')} onClick={e => { e.stopPropagation(); setTag([uid], id, false); }}>×</button>}
    </span>;
  };
  const manualDefs = defs.filter(d => d.cat === 'free' || d.cat === 'role');
  const shown = rows.slice(0, 40);
  return (
    <div className="stack">
      <PageHead title={tt('ユーザー・タグ', 'Users & tags')} route="/users" lead={tt('所属・開講回・役割・任意のまとまりは、すべてタグです。階層はなく、1人に何個でも付けられます。権限を持つのは役割タグだけです。', 'Department, cohort, role and any other grouping are all tags — flat, as many per person as needed. Only role tags grant permissions.')} />
      <Tabs value={tab} onChange={setTab} options={[['users', tt('ユーザー', 'Users')], ['tags', tt('タグ', 'Tags')], ['bulk', tt('一括登録', 'Bulk import')], ['quals', tt('資格の承認', 'Certification approval')], ['moves', tt('異動・退職', 'Transfers')]]} />
      {tab === 'users' && <Card>
        <div className="row gap wrap">
          <input className="grow" value={q} onChange={e => setQ(e.target.value)} placeholder={tt('ID・氏名で絞り込み', 'Filter by ID or name')} />
          <select value="" onChange={e => e.target.value && addFilter(e.target.value)} aria-label={tt('タグで絞り込み', 'Filter by tag')}>
            <option value="">{tt('＋ タグで絞り込み', '+ Filter by tag')}</option>
            {(Object.keys(TAG_CAT) as TagCat[]).map(c => <optgroup key={c} label={L(TAG_CAT[c])}>{defs.filter(d => d.cat === c).map(d => <option key={d.id} value={d.id}>{L(d.name)}（{count(d.id)}）</option>)}</optgroup>)}
          </select>
        </div>
        {filter.length > 0 && <div className="tag-filter"><span className="small muted">{tt('すべてを満たす人：', 'Matching all:')}</span>{filter.map(f => <span key={f} className={`tag ${def(f)?.cat}`}>{L(def(f)?.name)}<button className="x" aria-label={tt('条件を外す', 'Remove filter')} onClick={() => setFilter(filter.filter(z => z !== f))}>×</button></span>)}<button className="ghost small" onClick={() => setFilter([])}>{tt('クリア', 'Clear')}</button></div>}
        {sel.length > 0 && <div className="callout info row gap wrap">
          <b>{tt(`${sel.length} 人を選択中`, `${sel.length} selected`)}</b>
          <select value={pick} onChange={e => setPick(e.target.value)} aria-label={tt('付けるタグ', 'Tag')}>
            <option value="">{tt('タグを選ぶ', 'Choose a tag')}</option>
            {manualDefs.map(d => <option key={d.id} value={d.id}>{L(TAG_CAT[d.cat])}：{L(d.name)}</option>)}
          </select>
          <button className="small" disabled={!pick} onClick={() => { setTag(sel, pick, true); toast(x(`${sel.length} 人にタグを付けました`, `Tagged ${sel.length}`)); }}>{tt('付ける', 'Add')}</button>
          <button className="ghost small" disabled={!pick} onClick={() => setTag(sel, pick, false)}>{tt('外す', 'Remove')}</button>
          <button className="ghost small" onClick={() => setSel([])}>{tt('選択を解除', 'Clear selection')}</button>
        </div>}
        <table><thead><tr><th><input type="checkbox" aria-label={tt('すべて選択', 'Select all')} checked={shown.length > 0 && shown.every(r => sel.includes(r.u.id))} onChange={e => setSel(e.target.checked ? shown.map(r => r.u.id) : [])} /></th><th>ID</th><th>{tt('氏名', 'Name')}</th><th>{tt('タグ', 'Tags')}</th></tr></thead>
          <tbody>{shown.map(({ u, tags }) => <tr key={u.id}>
            <td><input type="checkbox" checked={sel.includes(u.id)} onChange={e => setSel(e.target.checked ? [...sel, u.id] : sel.filter(z => z !== u.id))} aria-label={L(u.name)} /></td>
            <td>{u.id}</td><td className="nowrap">{L(u.name)}</td>
            <td><div className="tag-list">{tags.map(g => <Chip key={g.id} id={g.id} auto={g.auto} uid={u.id} />)}</div></td>
          </tr>)}</tbody></table>
        <p className="muted small">{tt(`該当 ${rows.length} 名（全 ${s.users.length} 名）${rows.length > shown.length ? `・先頭 ${shown.length} 名を表示` : ''}`, `${rows.length} match of ${s.users.length}${rows.length > shown.length ? ` · showing ${shown.length}` : ''}`)}</p>
      </Card>}
      {tab === 'tags' && <>
        <div className="tag-cats">
          {(Object.keys(TAG_CAT) as TagCat[]).map(c => (
            <Card key={c} title={L(TAG_CAT[c])}>
              <ul>{defs.filter(d => d.cat === c).map(d => <li key={d.id}><span className="col"><Chip id={d.id} />{d.rule && <span className="muted tiny">{L(d.rule)}</span>}</span><span className="muted small num">{tt(`${count(d.id)}名`, `${count(d.id)}`)}</span></li>)}</ul>
              <p className="muted tiny">{c === 'role' ? tt('権限は付いている役割タグの合計。1人に複数付けられます。', 'Permissions are the sum of role tags; several per person is fine.') : c === 'free' ? tt('権限は持ちません。絞り込み・通知・割当の対象に使います。', 'No permissions; use for filters, notices and assignments.') : tt('人事データ・開講回から自動で付きます。', 'Set automatically from HR / cohort data.')}</p>
            </Card>
          ))}
        </div>
        <Card title={tt('任意タグをつくる', 'New custom tag')}>
          <div className="row gap wrap">
            <input value={newName} onChange={e => setNewName(e.target.value)} placeholder={tt('タグ名（例：Python 経験者）', 'Name (e.g. Has Python)')} />
            <input className="grow" value={newRule} onChange={e => setNewRule(e.target.value)} placeholder={tt('自動で付ける条件（任意）', 'Auto-add condition (optional)')} />
            <button disabled={!newName.trim()} onClick={() => { setFree([...free, { id: `free:${Date.now()}`, cat: 'free', name: x(newName.trim(), newName.trim()), rule: newRule.trim() ? x(newRule.trim(), newRule.trim()) : undefined }]); setNewName(''); setNewRule(''); }}>{tt('つくる', 'Create')}</button>
          </div>
          <p className="muted small">{tt('タグをクリックすると、そのタグの人に絞り込んだユーザー一覧に移ります。', 'Click a tag to list the people who have it.')}</p>
        </Card>
      </>}
      {tab === 'bulk' && <Card>
        <button className="ghost" onClick={() => setBulk(true)}>{tt('サンプルCSVを読み込む', 'Load sample CSV')}</button>
        {bulk && <><table><thead><tr><th>{tt('社員番号', 'Emp. ID')}</th><th>{tt('氏名', 'Name')}</th><th>{tt('タグ', 'Tags')}</th><th>{tt('判定', 'Check')}</th></tr></thead><tbody>
          <tr><td>E2027-101</td><td>睦月 学</td><td className="small">受講生, インフラ事業部</td><td><Badge tone="amber">{tt('重複（既存）', 'Duplicate')}</Badge></td></tr>
          <tr><td>E2027-151</td><td>山本 光</td><td className="small">受講生, アプリ開発部, 中途入社</td><td><Badge tone="green">{tt('新規', 'New')}</Badge></td></tr>
          <tr><td>—</td><td>佐藤 —</td><td className="small">—</td><td><Badge tone="red">{tt('エラー：社員番号なし', 'Error: no ID')}</Badge></td></tr></tbody></table>
          <p className="small">{tt('登録 1 ／ 除外 1 ／ エラー 1。タグ列はカンマ区切りで、無いタグは確認のうえ作成します。', 'Register 1 / skip 1 / error 1. Tags are comma-separated; unknown tags are created after confirmation.')}</p></>}
      </Card>}
      {tab === 'quals' && <Card>
        <table><tbody>{quals.map(qq => <tr key={qq.id}><td>{qq.id}</td><td>{L(userById(s, qq.user)?.name)}</td><td>{qq.name}</td><td>{qq.file}</td><td>{qq.status === 'pending' ? <span className="row gap">
          <button className="small" onClick={() => { setQuals(quals.map(y => y === qq ? { ...y, status: 'approved' as const } : y)); actions.notifyUser(qq.user, x(`資格「${qq.name}」を確認しました`, `Certification "${qq.name}" verified`), '#/qualifications'); }}>{tt('承認', 'Approve')}</button>
          <button className="ghost small" onClick={() => setQuals(quals.map(y => y === qq ? { ...y, status: 'rejected' as const } : y))}>{tt('差し戻し', 'Return')}</button></span> : <Badge tone={qq.status === 'approved' ? 'green' : 'red'}>{qq.status}</Badge>}</td></tr>)}</tbody></table>
      </Card>}
      {tab === 'moves' && <Card>
        <ul className="list compact">{moves.map((m, i) => <li key={i}><span>{L(userById(s, m.id)?.name)} — {m.type} → {m.to}</span><span className="muted small">{tt('所属タグを付け替え。学習履歴・修了・資格は引き継ぎ', 'Department tag swapped; history, completions and certifications carried over')}</span></li>)}</ul>
        <button className="ghost small" onClick={() => setMoves([...moves, { id: 'L047', type: tt('退職', 'Leaving'), to: '—' }])}>{tt('退職を登録', 'Register leaving')}</button>
        <p className="muted small">{tt('退職者は閲覧不可にし、記録は保持期間まで残します。', 'Leavers lose access; records are kept for the retention period.')}</p>
      </Card>}
    </div>
  );
}

export function Roles() {
  const { state: s } = useStore();
  const { L, tt } = useT();
  const [manual] = useKV<Record<string, string[]>>('tags:user', SEED_USER_TAGS);
  const cols = [tt('閲覧', 'View'), tt('出力', 'Export'), tt('教材編集', 'Edit'), tt('公開', 'Publish'), tt('承認・認定', 'Approve'), tt('割当', 'Assign'), tt('AI利用', 'AI')];
  const rows: [Role, string, string[]][] = [
    ['learner', tt('本人のみ', 'Self'), ['○', '—', '—', '—', '—', '—', '○']],
    ['instructor', tt('担当開講回', 'Own cohorts'), ['○', '○', '依頼', '—', '○', '○', '○']],
    ['developer', tt('担当教材', 'Own materials'), ['教材', '—', '○', '○', '—', '—', '○']],
    ['sales', tt('担当組織', 'Own accounts'), ['○', '○', '—', '—', '—', '—', '—']],
    ['executive', tt('全体（集計のみ）', 'All (aggregates)'), ['集計', '集計', '—', '—', '—', '—', '—']],
    ['admin', tt('全体', 'All'), ['○', '○', '—', '—', '—', '—', '設定']],
  ];
  const n = (r: Role) => s.users.filter(u => tagsOf(u, manual).some(g => g.id === `role:${r}`)).length;
  const multi = s.users.filter(u => tagsOf(u, manual).filter(g => g.id.startsWith('role:')).length > 1);
  return (
    <div className="stack">
      <PageHead title={tt('役割タグと権限', 'Role tags & permissions')} route="/roles" lead={tt('役割はユーザーに付けるタグです。1人に複数付けられ、権限はその合計になります。範囲は担当開講回・組織・教材で絞り、署名URL・検索・出力・AIにも同じ判定を使います。', 'Roles are tags on users. Several can be combined; permissions add up. Scope is limited by cohort, organisation and material, and the same check applies to signed URLs, search, exports and AI.')} />
      <Card>
        <div className="scroll"><table className="perm"><thead><tr><th>{tt('役割タグ', 'Role tag')}</th><th>{tt('人数', 'People')}</th><th>{tt('範囲', 'Scope')}</th>{cols.map(c => <th key={c}>{c}</th>)}</tr></thead>
          <tbody>{rows.map(([r, sc, v]) => <tr key={r}><td><span className="tag role">{L(ROLE_TAG[r])}</span></td><td className="num">{n(r)}</td><td className="small">{sc}</td>{v.map((c, i) => <td key={i} className={c === '○' ? 'yes' : c === '—' ? 'no' : 'part'}>{c}</td>)}</tr>)}</tbody></table></div>
        <p className="muted small">{tt('広い範囲への必須割当や、複数人に効く例外ルールは、別の担当者の確認を必須にします。', 'Wide mandatory assignments and exception rules affecting many people require a second person to confirm.')}</p>
      </Card>
      {multi.length > 0 && <Card title={tt('複数の役割タグを持つ人', 'People with several role tags')}>
        <ul className="list compact">{multi.map(u => <li key={u.id}><span>{L(u.name)}</span><span className="tag-list">{tagsOf(u, manual).filter(g => g.id.startsWith('role:')).map(g => <span key={g.id} className="tag role">{L(ROLE_TAG[g.id.slice(5) as Role])}</span>)}</span></li>)}</ul>
      </Card>}
    </div>
  );
}

export function NotifyAdmin() {
  const { state: s } = useStore();
  const { L, tt, lang } = useT();
  const [ch, setCh] = useKV('channels', { lms: true, mail: false, teams: false });
  const [tpl, setTpl] = useKV('tpl', tt('{name} さん、{item} の期限は {due} です。', 'Hi {name}, {item} is due {due}.'));
  const log = s.notifications.slice(0, 12);
  return (
    <div className="stack">
      <PageHead title={tt('通知の管理', 'Notification settings')} route="/notify-admin" lead={tt('LMS内の通知が基本。メール・Teams は2次開発で追加し、未連携でもLMS本体は動きます。同じ通知の重複送信を防ぎます。', 'In-app notifications first; email and Teams come in phase 2, and the LMS works without them. Duplicate sends are prevented.')} />
      <DemoNote>{tt('メール・Teams は切り替えの表示だけで、実際には送信しません。', 'Email and Teams only change the display; nothing is actually sent.')}</DemoNote>
      <div className="grid2">
        <Card title={tt('配信チャネル', 'Channels')}>
          <label className="row gap"><input type="checkbox" checked disabled />LMS {tt('内通知（常に有効）', 'in-app (always on)')}</label>
          <label className="row gap"><input type="checkbox" checked={ch.mail} onChange={e => setCh({ ...ch, mail: e.target.checked })} />{tt('メール（社内メール経由）', 'Email (company mail)')}</label>
          <label className="row gap"><input type="checkbox" checked={ch.teams} onChange={e => setCh({ ...ch, teams: e.target.checked })} />Microsoft Teams</label>
        </Card>
        <Card title={tt('テンプレート：期限のお知らせ', 'Template: deadline reminder')}>
          <textarea rows={3} value={tpl} onChange={e => setTpl(e.target.value)} />
          <p className="small muted">{tt('プレビュー：', 'Preview: ')}{tpl.replace('{name}', L(userById(s, 'L001')?.name)).replace('{item}', tt('F1 確認テスト', 'F1 check test')).replace('{due}', fmtDate(addDays(s.today, 3), lang))}</p>
        </Card>
      </div>
      <Card title={tt('配信履歴', 'Delivery log')}>
        <table><thead><tr><th>{tt('日時', 'When')}</th><th>{tt('宛先', 'To')}</th><th>{tt('内容', 'Message')}</th><th>{tt('チャネル', 'Channels')}</th></tr></thead>
          <tbody>{log.map(n => <tr key={n.id}><td className="nowrap">{fmtDateTime(n.at, lang)}</td><td>{L(userById(s, n.userId)?.name)}</td><td>{L(n.text)}</td><td className="small">LMS{ch.mail ? ' / Mail' : ''}{ch.teams ? ' / Teams' : ''}</td></tr>)}</tbody></table>
      </Card>
    </div>
  );
}

export function Security() {
  const { tt } = useT();
  const [ips, setIps] = useKV('ips', ['203.0.113.0/24', '198.51.100.10/32']);
  const [ip, setIp] = useState('');
  const [mfa, setMfa] = useKV('mfa', true);
  const [mask, setMask] = useState(false);
  const [load, setLoad] = useState<null | number>(null);
  const checks: [string, string, 'ok' | 'warn'][] = [
    [tt('通信の暗号化', 'Encryption in transit'), 'TLS 1.2+', 'ok'], [tt('保存データの暗号化', 'Encryption at rest'), 'KMS (DB / S3 / Backup)', 'ok'],
    [tt('ファイル検疫', 'File scanning'), tt('検査済みの版だけ閲覧・AI送信', 'Only scanned versions viewable / sent to AI'), 'ok'], [tt('アップロード制限', 'Upload limits'), 'PDF ≤ 10MB', 'ok'],
    [tt('脆弱性スキャン', 'Vulnerability scan'), tt('最終 2027-01-28：重大 0 ／ 中 2（対応中）', 'Last 2027-01-28: critical 0 / medium 2 (in progress)'), 'warn'],
    [tt('監視・障害通知', 'Monitoring & alerts'), tt('エラー率・応答時間・DB接続・費用', 'Errors, latency, DB connections, cost'), 'ok'],
    [tt('個人情報の保持期間', 'Retention'), tt('原本・文字起こし・結果・監査ログを別々に設定（期間は未決）', 'Set separately for originals, transcripts, results, audit (periods open)'), 'warn'],
  ];
  const sample = '睦月 学（E2027-101, mutsuki@example.com）の報告書：192.0.2.10 に ping…';
  return (
    <div className="stack">
      <PageHead title={tt('セキュリティ・運用', 'Security & operations')} route="/security" />
      <DemoNote>{tt('負荷試験などの結果は架空の値です。', 'Load-test and similar results are fictional.')}</DemoNote>
      <div className="grid2">
        <Card title={tt('アクセス制限（指定IP）', 'IP allow-list')}>
          <ul className="list compact">{ips.map(a => <li key={a}><code>{a}</code><button className="ghost small" onClick={() => setIps(ips.filter(y => y !== a))}>{tt('削除', 'Remove')}</button></li>)}</ul>
          <div className="row gap"><input className="grow" value={ip} onChange={e => setIp(e.target.value)} placeholder="192.0.2.0/24" /><button className="ghost small" onClick={() => { if (/^\d+\.\d+\.\d+\.\d+(\/\d+)?$/.test(ip)) { setIps([...ips, ip]); setIp(''); } }}>{tt('追加', 'Add')}</button></div>
          <p className="muted small">{tt('画面とAPIの両方に適用。指定外のIPからは拒否します。', 'Applied to both screens and API; other IPs are rejected.')}</p>
        </Card>
        <Card title={tt('認証', 'Authentication')}>
          <p className="small">{tt('社内ID（Entra ID）でのシングルサインオン。パスワードはLMSで持ちません。', 'Single sign-on with the company ID (Entra ID). The LMS stores no passwords.')}</p>
          <label className="row gap"><input type="checkbox" checked={mfa} onChange={e => setMfa(e.target.checked)} />{tt('多要素認証（MFA）を必須にする', 'Require MFA')}</label>
          <a className="small" href="#/login">{tt('サインイン画面を見る', 'See the sign-in screen')} →</a>
        </Card>
      </div>
      <Card title={tt('対策の状況', 'Controls')}>
        <table><tbody>{checks.map(([a, b, st]) => <tr key={a}><td>{a}</td><td className="small">{b}</td><td><Badge tone={st === 'ok' ? 'green' : 'amber'}>{st === 'ok' ? tt('適用済み', 'In place') : tt('要対応', 'Action')}</Badge></td></tr>)}</tbody></table>
      </Card>
      <div className="grid2">
        <Card title={tt('AIに送る前のマスキング', 'Masking before AI')}>
          <p className="mono small">{mask ? sample.replace('睦月 学', '［氏名］').replace('E2027-101', '［社員番号］').replace('mutsuki@example.com', '［メール］') : sample}</p>
          <button className="ghost small" onClick={() => setMask(m => !m)}>{mask ? tt('元に戻す', 'Show original') : tt('マスキングを適用', 'Apply masking')}</button>
          <p className="muted small">{tt('個人メモ・試験の正答はAIに渡しません。送った内容は版・モデル・トークン数だけを記録し、本文はログに残しません。', 'Private notes and test answers are never sent. Only version, model and token counts are logged, not the text.')}</p>
        </Card>
        <Card title={tt('負荷試験（シミュレーション）', 'Load test (simulated)')}>
          <p className="small">{tt('一斉受験 300名・締切前の提出集中・一括出力・AI集中を同時に。', '300 simultaneous tests, deadline rush, bulk export and AI peak together.')}</p>
          <button className="ghost small" onClick={() => setLoad(0)}>{tt('実行', 'Run')}</button>
          {load !== null && <LoadResult />}
        </Card>
      </div>
    </div>
  );
}

function LoadResult() {
  const { tt } = useT();
  return (
    <table className="small"><tbody>
      <tr><td>{tt('画面応答 p95', 'Page p95')}</td><td>420 ms</td></tr><tr><td>{tt('提出受付 p95', 'Submit p95')}</td><td>610 ms</td></tr>
      <tr><td>{tt('失敗率', 'Failure rate')}</td><td>0.08%</td></tr><tr><td>{tt('AI待ち時間 p95', 'AI wait p95')}</td><td>14 s</td></tr>
      <tr><td>{tt('DB接続 最大', 'Max DB connections')}</td><td>62 / 100</td></tr>
      <tr><td colSpan={2} className="muted">{tt('目標値は未決（AWS技術検証 P06 で計測）。', 'Targets are open (measured in AWS PoC P06).')}</td></tr>
    </tbody></table>
  );
}

export function Backup() {
  const { tt, lang } = useT();
  const [step, setStep] = useState(-1);
  const steps = [tt('復元先を隔離環境に作成', 'Create an isolated restore target'), tt('DB を週次バックアップから復元', 'Restore DB from the weekly backup'), tt('ファイル（S3）をバージョンで復元', 'Restore files (S3) by version'), tt('DB とファイルを照合（キー・版・チェックサム）', 'Reconcile DB and files (key, version, checksum)'), tt('主要業務の再開を確認', 'Confirm key operations resume')];
  const run = () => { setStep(0); steps.forEach((_, i) => setTimeout(() => setStep(i + 1), (i + 1) * 700)); };
  const list = ['2027-01-31', '2027-01-24', '2027-01-17', '2027-01-10'];
  return (
    <div className="stack">
      <PageHead title={tt('バックアップ・復元', 'Backup & restore')} route="/backup" lead={tt('週1回・4世代。目標は RTO 5時間・RPO 7日。復旧点が古くなりすぎていないか監視します。', 'Weekly, 4 generations. Targets RTO 5 h, RPO 7 days. The age of the latest restore point is monitored.')} />
      <DemoNote>{tt('復元訓練の所要時間・結果は架空の値です。', 'Restore drill times and results are fictional.')}</DemoNote>
      <div className="grid3"><Stat label="RTO" value={tt('5時間', '5 h')} /><Stat label="RPO" value={tt('7日', '7 days')} /><Stat label={tt('最新の復旧点', 'Latest restore point')} value={fmtDate(list[0], lang)} sub={tt('1日前', '1 day ago')} /></div>
      <Card title={tt('バックアップ', 'Backups')}>
        <table><tbody>{list.map(d => <tr key={d}><td>{fmtDate(d, lang)}</td><td>DB + S3</td><td><Badge tone="green">{tt('成功', 'OK')}</Badge></td></tr>)}</tbody></table>
      </Card>
      <Card title={tt('復元テスト（シミュレーション）', 'Restore drill (simulated)')} actions={<button className="small" onClick={run} disabled={step >= 0 && step < steps.length}>{tt('開始', 'Start')}</button>}>
        <ol className="checklist">{steps.map((st, i) => <li key={i} className={step > i ? 'done' : step === i ? 'now' : ''}>{step > i ? <Icon name="check" size={14} /> : step === i ? <span className="spinner" /> : '○'} {st}</li>)}</ol>
        {step >= steps.length && <p className="ok">{tt('完了：所要 3時間40分。不一致 0 件。再提出・期限延長などの手動復旧手順も確認済み。', 'Done: 3 h 40 min. 0 mismatches. Manual recovery (resubmission, deadline extension) also checked.')}</p>}
      </Card>
    </div>
  );
}

export function Integrations() {
  const { tt } = useT();
  const [run, setRun] = useState<'none' | 'dry' | 'done'>('none');
  const [hooks, setHooks] = useKV<string[]>('hooks', ['https://hr.example.com/hooks/lms (completion)']);
  return (
    <div className="stack">
      <PageHead title={tt('連携・移行', 'Integrations & migration')} route="/integrations" />
      <DemoNote>{tt('取り込みの結果は架空です。実際のファイルは読み込みません。', 'Import results are fictional; no real file is read.')}</DemoNote>
      <Card title={tt('現行LMSからの移行', 'Migration from the current LMS')}>
        <p className="small">{tt('本人・所属・受講登録を対応づけ、合格・修了・資格を優先して移します。元のシステム・元ID・時点を保存します。', 'Map people, departments and enrolments; move passes, completions and certifications first, keeping source system, source ID and timestamp.')}</p>
        <div className="row gap"><button className="ghost" onClick={() => setRun('dry')}>{tt('試行（照合のみ）', 'Dry run (reconcile)')}</button><button disabled={run !== 'dry'} onClick={() => setRun('done')}>{tt('本取り込み', 'Import')}</button></div>
        {run !== 'none' && <table className="small"><tbody>
          <tr><td>{tt('対象', 'Rows')}</td><td>1,240</td></tr><tr><td>{tt('一致', 'Matched')}</td><td>1,198</td></tr>
          <tr><td>{tt('保留（本人を特定できない）', 'Held (person not identified)')}</td><td>31</td></tr><tr><td>{tt('重複', 'Duplicates')}</td><td>11</td></tr>
          <tr><td>{tt('状態', 'Status')}</td><td>{run === 'dry' ? tt('試行完了。保留分は担当者が確認', 'Dry run done; held rows reviewed by staff') : tt('取り込み完了', 'Imported')}</td></tr></tbody></table>}
        <p className="muted small">{tt('新しい開講回から切り替え、進行中の研修は原則いまのLMSで完了させます。正本は常に1つ。', 'Switch from new cohorts; running ones finish on the current LMS. One source of truth.')}</p>
      </Card>
      <div className="grid2">
        <Card title={tt('外部教材（SCORM・LTI）', 'External content (SCORM, LTI)')}>
          <ul className="list compact"><li><span>SCORM 1.2 {tt('パッケージ', 'package')}「{tt('ビジネスマナー基礎', 'Business manners')}」</span><Badge tone="green">{tt('取り込み済み', 'Imported')}</Badge></li><li><span>LTI 1.3 {tt('外部演習ツール', 'external lab tool')}</span><Badge>{tt('設定のみ', 'Configured')}</Badge></li></ul>
        </Card>
        <Card title={tt('API・Webhook', 'API & webhooks')}>
          <ul className="list compact">{hooks.map(h => <li key={h}><code className="small">{h}</code></li>)}</ul>
          <button className="ghost small" onClick={() => setHooks([...hooks, 'https://sales.example.com/hooks/lms (certification)'])}>{tt('＋ Webhook を追加', '+ Add webhook')}</button>
          <p className="muted small">{tt('配属・工程・単価などの外部連携は任意。未連携でも基本機能は動き、欠けている値は0として扱いません。', 'Assignment, project and rate integrations are optional. The LMS works without them and never treats missing values as zero.')}</p>
        </Card>
      </div>
    </div>
  );
}

// ================================================================ sales / CA (F089 F095)

export function Sales() {
  const { state: s, actions } = useStore();
  const { L, tt } = useT();
  const [dept, setDept] = useState('インフラ事業部');
  const [view, setView] = useState<'internal' | 'customer'>('internal');
  const [sel, setSel] = useState('L001');
  const ls = learners(s, 'C2701').filter(u => u.dept?.ja === dept);
  const u = userById(s, sel) ?? ls[0];
  const exportCsv = () => {
    const rows: (string | number)[][] = [[tt('氏名', 'Name'), tt('研修', 'Training'), tt('完了項目', 'Done'), tt('テスト最高点', 'Best score'), tt('AI評価', 'AI grade')]];
    ls.forEach(l => rows.push([L(l.name), 'F1', s.items.filter(i => s.progress[l.id]?.[i.id]?.status === 'done').length, Math.max(0, ...s.attempts.filter(a => a.userId === l.id).map(a => a.score ?? 0)), s.submissions.filter(x2 => x2.userId === l.id).slice(-1)[0]?.ai.grade ?? '']));
    download(`training_history_${dept}.csv`, toCsv(rows));
    actions.logExport('sales');
  };
  const evals = useMemo(() => [3, 3, 2, 3, 2, 2, 3, 4, 5], []);
  return (
    <div className="stack">
      <PageHead title={tt('営業・キャリア支援', 'Sales & career support')} route="/sales" lead={tt('担当する組織の受講生だけを表示します。顧客向けの表示は社内用と分け、研修の修了を実務経験とは同じに扱いません。', 'Only learners in your accounts are shown. The customer view is separate from the internal view, and training is not presented as work experience.')}
        actions={<><select value={dept} onChange={e => setDept(e.target.value)} aria-label="dept">{([['インフラ事業部', 'Infrastructure'], ['アプリ開発部', 'App Development'], ['クラウド推進室', 'Cloud Office'], ['サポート部', 'Support']] as const).map(([d, e]) => <option key={d} value={d}>{tt(d, e)}</option>)}</select><button className="ghost small" onClick={exportCsv}>Excel / CSV</button></>} />
      <Tabs value={view} onChange={setView} options={[['internal', tt('社内用', 'Internal')], ['customer', tt('顧客向け', 'Customer-facing')]]} />
      <div className="split">
        <ul className="pick">{ls.map(l => <li key={l.id}><button className={u?.id === l.id ? 'on' : ''} onClick={() => setSel(l.id)}><b>{L(l.name)}</b><span className="muted small">{l.id}</span></button></li>)}</ul>
        {u && (
          <Card title={L(u.name)}>
            {view === 'internal' ? (
              <div className="grid2">
                <div>
                  <h3>{tt('研修履歴', 'Training history')}</h3>
                  <ul className="list compact">{s.items.map(i => <li key={i.id}><span>{L(i.title)}</span><span className="small">{s.progress[u.id]?.[i.id]?.status === 'done' ? '✓' : '—'}</span></li>)}</ul>
                </div>
                <div>
                  <h3>{tt('評価項目（確認根拠つき）', 'Evaluation (with evidence)')}</h3>
                  <Radar values={evals} />
                  <p className="muted small">{tt('知識：F1 確認テスト 80点 ／ アウトプット力：報告書 AI評価 A・講師承認 ／ 勤怠：在籍記録', 'Knowledge: F1 test 80 / Output: report AI grade A, instructor-approved / Attendance: HR record')}</p>
                </div>
              </div>
            ) : (
              <div className="customer">
                <p className="eyebrow">{tt('研修受講証明（顧客提出用）', 'Training record (for clients)')}</p>
                <h3>{L(u.name)}</h3>
                <table className="small"><tbody>
                  <tr><td>{tt('受講研修', 'Training')}</td><td>{tt('F1 IT基礎（ネットワーク・セキュリティ）', 'F1 IT basics (network, security)')}</td></tr>
                  <tr><td>{tt('修了状況', 'Status')}</td><td>{isComplete(s, u.id) ? tt('修了', 'Completed') : tt('受講中', 'In progress')}</td></tr>
                  <tr><td>{tt('保有資格', 'Certifications')}</td><td>{tt('基本情報技術者', 'Fundamental IT Engineer')}</td></tr>
                </tbody></table>
                <p className="muted small">{tt('点数・講師コメント・社内評価は顧客向けには表示しません。', 'Scores, instructor comments and internal ratings are not shown to clients.')}</p>
              </div>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}

// ================================================================ sign-in (F002 F069 F079)

export function Login({ onDone }: { onDone: () => void }) {
  const { tt } = useT();
  const [step, setStep] = useState<'start' | 'mfa' | 'reset' | 'resetSent'>('start');
  const [code, setCode] = useState('');
  return (
    <div className="login">
      <div className="login-box">
        <p className="eyebrow">LMS Demo</p>
        <h1>{tt('サインイン', 'Sign in')}</h1>
        {step === 'start' && <>
          <button className="wide" onClick={() => setStep('mfa')}><Icon name="lock" size={16} /> {tt('社内アカウント（Entra ID）でサインイン', 'Sign in with company account (Entra ID)')}</button>
          <p className="muted small">{tt('社外の講師など、社内アカウントがない人は：', 'For external instructors without a company account:')} <button className="link" onClick={() => setStep('reset')}>{tt('パスワードを忘れた', 'Forgot password')}</button></p>
        </>}
        {step === 'mfa' && <>
          <p className="small">{tt('認証アプリに表示された6桁のコードを入力してください（デモ：何でも可）。', 'Enter the 6-digit code from your authenticator app (demo: any digits).')}</p>
          <input className="wide big code" inputMode="numeric" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} aria-label="code" autoFocus />
          <button className="wide" disabled={code.length < 6} onClick={onDone}>{tt('確認', 'Verify')}</button>
        </>}
        {step === 'reset' && <>
          <label className="field">{tt('メールアドレス', 'Email')}<input type="email" placeholder="instructor@example.com" /></label>
          <button className="wide" onClick={() => setStep('resetSent')}>{tt('再設定リンクを送る', 'Send reset link')}</button>
        </>}
        {step === 'resetSent' && <p className="ok">{tt('再設定用のリンクを送りました（デモ）。', 'Reset link sent (demo).')} <button className="link" onClick={() => setStep('start')}>{tt('戻る', 'Back')}</button></p>}
        <p className="muted tiny">{tt('デモのため実際の認証は行いません。', 'No real authentication happens in this demo.')}</p>
      </div>
    </div>
  );
}
