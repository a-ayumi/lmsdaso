import { useMemo, useState } from 'react';
import { useKV, useStore } from '../store';
import { useT } from '../i18n';
import { addDays, fmtDate, learners, userById } from '../logic';
import { Badge, Bar, Card, Empty, FilterNote, Modal, PageHead, Tabs } from '../components/ui';
import { q } from '../nav';
import { Icon } from '../components/icons';
import { CATALOG, type Training } from '../content/curriculum';
import { toast } from '../toast';
import type { L, State } from '../types';

const x = (ja: string, en: string): L => ({ ja, en });

// ---------------------------------------------------------------- model

type RunStatus = 'draft' | 'open' | 'running' | 'done' | 'cancelled';
type Format = 'online' | 'classroom' | 'self' | 'blended';
interface Change { at: string; by: string; text: string }
export interface Run {
  id: string; trainingId: string; name: string; start: string; end: string;
  applyFrom: string; applyTo: string; format: Format; venue: string; cap: number; enrolled: number;
  instructors: string[]; target: string; materialVersion: number; status: RunStatus; note: string; history: Change[];
}
interface Master { id: string; name: string; target: string; format: string; days: number; subjects: { name: string; hours: number }[]; active: boolean }

const STATUS: Record<RunStatus, { label: L; tone: 'gray' | 'blue' | 'green' | 'amber' | 'red' }> = {
  draft: { label: x('下書き', 'Draft'), tone: 'gray' },
  open: { label: x('募集中', 'Recruiting'), tone: 'blue' },
  running: { label: x('実施中', 'Running'), tone: 'green' },
  done: { label: x('終了', 'Finished'), tone: 'gray' },
  cancelled: { label: x('中止', 'Cancelled'), tone: 'red' },
};
const FORMAT: Record<Format, L> = { online: x('オンライン', 'Online'), classroom: x('集合', 'Classroom'), self: x('自己学習', 'Self-paced'), blended: x('混合', 'Blended') };
const iso = (d: string, n: number) => addDays(d, n).slice(0, 10);
const daysOf = (id: string, masters: Master[]) => masters.find(m => m.id === id)?.days ?? 30;

function seedRuns(s: State): Run[] {
  const h = (text: string): Change[] => [{ at: '2026-12-01T10:00:00', by: 'A01', text }];
  const fromCohort = s.cohorts.map((c, i): Run => ({
    id: c.id, trainingId: 'F1', name: c.name.ja, start: c.start, end: iso(c.start, 39), applyFrom: iso(c.start, -60), applyTo: iso(c.start, -14),
    format: 'online', venue: 'Teams', cap: 50, enrolled: learners(s, c.id).length, instructors: i === 0 ? ['T01', 'T02'] : ['T03', 'T04'],
    target: '新入社員・中途入社（IT未経験）', materialVersion: c.materialVersion, status: c.start <= s.today.slice(0, 10) ? 'running' : 'open', note: '', history: h('作成'),
  }));
  const more: Run[] = [
    { id: 'R-F2-2703', trainingId: 'F2', name: 'F2 2027年3月期', start: '2027-03-01', end: '2027-03-30', applyFrom: '2027-01-10', applyTo: '2027-02-15', format: 'blended', venue: 'オンライン＋東京 研修室A', cap: 30, enrolled: 24, instructors: ['T05', 'T03'], target: 'F1 修了者', materialVersion: 1, status: 'open', note: '', history: h('作成') },
    { id: 'R-AI1-2703', trainingId: 'AI1', name: 'AI活用 実践 2027年3月 東京', start: '2027-03-10', end: '2027-03-19', applyFrom: '2027-01-15', applyTo: '2027-02-20', format: 'classroom', venue: '東京 研修室B', cap: 20, enrolled: 20, instructors: ['T06'], target: '全職種（上長推薦）', materialVersion: 1, status: 'open', note: '満席。待機 3 名', history: h('作成') },
    { id: 'R-SEC-2704', trainingId: 'SEC', name: 'セキュリティ実務 2027年4月期', start: '2027-04-05', end: '2027-04-24', applyFrom: '2027-02-01', applyTo: '2027-03-15', format: 'blended', venue: 'オンライン', cap: 25, enrolled: 9, instructors: [], target: 'インフラ・運用担当', materialVersion: 1, status: 'draft', note: '講師未定', history: h('下書きを作成') },
    { id: 'R-BIZ-2604', trainingId: 'BIZ', name: 'ビジネス基礎 2026年度', start: '2026-04-01', end: '2026-04-07', applyFrom: '2026-03-01', applyTo: '2026-03-20', format: 'classroom', venue: '本社 大会議室', cap: 120, enrolled: 104, instructors: ['T07'], target: '新入社員', materialVersion: 1, status: 'done', note: '', history: h('作成') },
  ];
  return [...fromCohort, ...more];
}
const seedMasters = (): Master[] => CATALOG.map((t: Training) => ({ id: t.id, name: t.name.ja, target: t.target.ja, format: t.format.ja, days: t.days, subjects: t.subjects.map(s2 => ({ name: s2.name.ja, hours: s2.hours })), active: true }));

/** Overlapping runs that share an instructor. */
function clashes(r: Run, runs: Run[]) {
  return runs.filter(o => o.id !== r.id && o.status !== 'cancelled' && o.status !== 'done' && o.start <= r.end && r.start <= o.end && o.instructors.some(i => r.instructors.includes(i)));
}

// ---------------------------------------------------------------- page

export function Runs() {
  const { state: s, actions } = useStore();
  const { L, tt, lang } = useT();
  const me = s.sessionUserId;
  const [tab, setTab] = useState<'runs' | 'masters'>('runs');
  const [runs, setRuns] = useKV<Run[]>('runs', seedRuns(s));
  const [masters, setMasters] = useKV<Master[]>('masters', seedMasters());
  const [st, setSt0] = useState<RunStatus | 'all'>(() => (q('st') as RunStatus) || 'all');
  const [tr, setTr] = useState(() => q('tr') || 'all');
  const [issue, setIssue] = useState<'' | 'clash' | 'noInstr' | 'full'>(() => q('issue') as '' | 'clash' | 'noInstr' | 'full');
  const setSt = (v: RunStatus | 'all') => { setSt0(v); setIssue(''); };
  const [edit, setEdit] = useState<Run | null>(null);
  const [editM, setEditM] = useState<Master | null>(null);
  const instructors = s.users.filter(u => u.role === 'instructor');
  const mName = (id: string) => masters.find(m => m.id === id)?.name ?? id;
  const active = (r: Run) => r.status !== 'cancelled' && r.status !== 'done';
  const ISSUE = {
    clash: { label: tt('講師の日程が重複', 'Instructor clash'), test: (r: Run) => active(r) && clashes(r, runs).length > 0 },
    noInstr: { label: tt('講師が未割当', 'No instructor'), test: (r: Run) => active(r) && !r.instructors.length },
    full: { label: tt('満席', 'Full'), test: (r: Run) => active(r) && r.enrolled >= r.cap },
  };
  const shown = runs.filter(r => (st === 'all' || r.status === st) && (tr === 'all' || r.trainingId === tr) && (!issue || ISSUE[issue].test(r))).sort((a, b) => a.start.localeCompare(b.start));
  const openRun = (id: string) => { const r = runs.find(x => x.id === id); if (r) setEdit({ ...r }); };
  const now = s.today;

  const blank = (trainingId = 'F1'): Run => {
    const start = iso(now, 60);
    return { id: '', trainingId, name: `${mName(trainingId)} ${fmtDate(start, 'ja').replace(/\d+日$/, '')}期`, start, end: iso(start, daysOf(trainingId, masters) - 1), applyFrom: iso(now, 0), applyTo: iso(start, -14), format: 'online', venue: '', cap: 30, enrolled: 0, instructors: [], target: masters.find(m => m.id === trainingId)?.target ?? '', materialVersion: 1, status: 'draft', note: '', history: [] };
  };
  const save = (r: Run, what: string) => {
    const stamp: Change = { at: now, by: me, text: what };
    if (!r.id) {
      const id = `R-${r.trainingId}-${Date.now().toString().slice(-5)}`;
      setRuns([...runs, { ...r, id, history: [stamp] }]);
    } else {
      setRuns(runs.map(o => (o.id === r.id ? { ...r, history: [...o.history, stamp] } : o)));
    }
    r.instructors.forEach(i => actions.notifyUser(i, x(`研修実施「${r.name}」が${what}されました`, `Training run "${r.name}" was updated: ${what}`), '#/teach'));
    toast(x(`「${r.name}」を保存しました`, `Saved "${r.name}"`));
    setEdit(null);
  };

  const counts = (Object.keys(STATUS) as RunStatus[]).map(k => [k, runs.filter(r => r.status === k).length] as const);
  return (
    <div className="stack">
      <PageHead title={tt('研修実施の管理', 'Training runs')} route="/cohorts" lead={tt('研修（マスタ）をもとに、実施回ごとに期間・募集・定員・形式・会場・講師を作成・修正します。中止や講師の重なりもここで扱います。', 'Create and edit each run of a training — dates, recruitment, seats, format, venue and instructors — and handle cancellations and instructor clashes.')}
        actions={tab === 'runs' ? <button onClick={() => setEdit(blank())}><Icon name="plus" size={14} /> {tt('実施回をつくる', 'New run')}</button> : <button onClick={() => setEditM({ id: '', name: '', target: '', format: 'オンライン', days: 10, subjects: [{ name: '', hours: 2 }], active: true })}><Icon name="plus" size={14} /> {tt('研修をつくる', 'New training')}</button>} />
      <Tabs value={tab} onChange={setTab} options={[['runs', tt('実施回', 'Runs')], ['masters', tt('研修（マスタ）', 'Trainings (master)')]]} />

      {tab === 'runs' && <>
        <div className="row gap wrap">
          <div className="seg" role="radiogroup">
            <button className={st === 'all' ? 'on' : ''} onClick={() => setSt('all')}>{tt('すべて', 'All')} {runs.length}</button>
            {counts.map(([k, n]) => <button key={k} className={st === k ? 'on' : ''} onClick={() => setSt(k)}>{L(STATUS[k].label)} {n}</button>)}
          </div>
          <span className="row gap small">{tt('要対応：', 'Needs action: ')}{(Object.keys(ISSUE) as (keyof typeof ISSUE)[]).map(k => { const n = runs.filter(ISSUE[k].test).length; return <button key={k} className={`chip ${issue === k ? 'on' : ''}`} disabled={!n} onClick={() => { setSt0('all'); setIssue(issue === k ? '' : k); }}>{ISSUE[k].label} <b>{n}</b></button>; })}</span>
          <select value={tr} onChange={e => setTr(e.target.value)} aria-label={tt('研修', 'Training')}>
            <option value="all">{tt('すべての研修', 'All trainings')}</option>
            {masters.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </div>
        <Card id="run-list">
          {(issue || tr !== 'all') && <FilterNote label={<>{tr !== 'all' && mName(tr)}{tr !== 'all' && issue && ' ・ '}{issue && ISSUE[issue].label}</>} onClear={() => { setIssue(''); setTr('all'); }} />}
          {shown.length ? <div className="scroll"><table className="runs">
            <thead><tr><th>{tt('実施回', 'Run')}</th><th>{tt('期間', 'Dates')}</th><th>{tt('募集', 'Applications')}</th><th>{tt('形式・会場', 'Format / venue')}</th><th>{tt('申込 / 定員', 'Enrolled')}</th><th>{tt('講師', 'Instructors')}</th><th>{tt('状態', 'Status')}</th><th /></tr></thead>
            <tbody>{shown.map(r => {
              const cl = clashes(r, runs);
              return (
                <tr key={r.id} className={r.status === 'cancelled' ? 'muted' : ''}>
                  <td><b>{r.name}</b><div className="muted tiny">{mName(r.trainingId)} ・ {r.id}</div></td>
                  <td className="nowrap small">{fmtDate(r.start, lang)}<br />〜 {fmtDate(r.end, lang)}</td>
                  <td className="nowrap small">{fmtDate(r.applyFrom, lang)}<br />〜 {fmtDate(r.applyTo, lang)}</td>
                  <td className="small">{L(FORMAT[r.format])}{r.venue && <div className="muted">{r.venue}</div>}</td>
                  <td className="small"><span className="num">{r.enrolled} / {r.cap}</span><Bar value={r.enrolled} max={r.cap} tone={r.enrolled >= r.cap ? 'warn' : 'accent'} /></td>
                  <td className="small">{r.instructors.length ? r.instructors.map(i => L(userById(s, i)?.name)).join('、') : <Badge tone="amber">{tt('未割当', 'None')}</Badge>}{cl.length > 0 && <div><Badge tone="red">{tt('講師の日程が重複', 'Instructor clash')}</Badge> {cl.map(o => <button key={o.id} className="cell-link tiny" onClick={() => openRun(o.id)} title={tt('重なっている実施回を開く', 'Open the clashing run')}>{o.name} →</button>)}</div>}</td>
                  <td><Badge tone={STATUS[r.status].tone}>{L(STATUS[r.status].label)}</Badge></td>
                  <td className="nowrap"><button className="ghost small" onClick={() => setEdit({ ...r })}>{tt('編集', 'Edit')}</button> <button className="ghost small" onClick={() => setEdit({ ...r, id: '', name: `${r.name}（コピー）`, enrolled: 0, status: 'draft', history: [] })}>{tt('複製', 'Copy')}</button></td>
                </tr>
              );
            })}</tbody></table></div> : <Empty>{tt('条件に合う実施回はありません。', 'No runs match.')}</Empty>}
        </Card>
      </>}

      {tab === 'masters' && <div className="master-grid">
        {masters.map(m => {
          const n = runs.filter(r => r.trainingId === m.id && r.status !== 'cancelled').length;
          return (
            <Card key={m.id} title={<span className="row gap">{m.name}{!m.active && <Badge>{tt('休止', 'Inactive')}</Badge>}</span>} actions={<button className="ghost small" onClick={() => setEditM({ ...m, subjects: m.subjects.map(z => ({ ...z })) })}>{tt('編集', 'Edit')}</button>}>
              <p className="small muted">{m.target} ／ {m.format} ／ {tt(`${m.days}日間`, `${m.days} days`)}</p>
              <ol className="small master-subs">{m.subjects.map((z, k) => <li key={k}>{z.name} <span className="muted">{z.hours}h</span></li>)}</ol>
              <div className="row between small"><span className="muted">{tt(`科目 ${m.subjects.length} ・ 計 ${m.subjects.reduce((a, z) => a + z.hours, 0)} 時間`, `${m.subjects.length} subjects · ${m.subjects.reduce((a, z) => a + z.hours, 0)} h`)}</span>
                <span><button className="link" onClick={() => { setTab('runs'); setSt('all'); setTr(m.id); }}>{tt(`実施回 ${n}`, `${n} runs`)}</button> ・ <button className="link" onClick={() => setEdit(blank(m.id))}>{tt('実施回をつくる', 'New run')}</button></span></div>
            </Card>
          );
        })}
      </div>}

      {edit && <RunEditor run={edit} runs={runs} masters={masters} instructors={instructors.map(u => ({ id: u.id, name: L(u.name) }))} onClose={() => setEdit(null)} onSave={save} />}
      {editM && <MasterEditor m={editM} onClose={() => setEditM(null)} onSave={m => {
        const id = m.id || m.name.replace(/\s.*/, '').toUpperCase().slice(0, 6) + '-' + Date.now().toString().slice(-3);
        setMasters(m.id ? masters.map(o => (o.id === m.id ? m : o)) : [...masters, { ...m, id }]);
        toast(x(`研修「${m.name}」を保存しました`, `Saved training "${m.name}"`)); setEditM(null);
      }} />}
    </div>
  );
}

// ---------------------------------------------------------------- run editor

function RunEditor({ run, runs, masters, instructors, onClose, onSave }: { run: Run; runs: Run[]; masters: Master[]; instructors: { id: string; name: string }[]; onClose: () => void; onSave: (r: Run, what: string) => void }) {
  const { state: s } = useStore();
  const { L, tt, lang } = useT();
  const [r, setR] = useState<Run>(run);
  const [reason, setReason] = useState('');
  const [confirmCancel, setConfirmCancel] = useState(false);
  const isNew = !run.id;
  const set = <K extends keyof Run>(k: K, v: Run[K]) => setR(p => ({ ...p, [k]: v }));
  const errs = useMemo(() => {
    const e: string[] = [];
    if (!r.name.trim()) e.push(tt('名称を入れてください', 'Name is required'));
    if (r.end < r.start) e.push(tt('終了日が開始日より前です', 'End is before start'));
    if (r.applyTo > r.start) e.push(tt('募集の締切が開始日より後です', 'Applications close after start'));
    if (r.cap < 1) e.push(tt('定員は 1 以上', 'Seats must be 1+'));
    if (r.cap < r.enrolled) e.push(tt(`定員が申込数（${r.enrolled}）より少ないです`, `Seats below enrolled (${r.enrolled})`));
    if ((r.status === 'open' || r.status === 'running') && !r.instructors.length) e.push(tt('募集・実施には講師が 1 人以上必要です', 'Recruiting or running needs an instructor'));
    return e;
  }, [r, tt]);
  const cl = clashes(r, runs);
  const changed = (Object.keys(r) as (keyof Run)[]).filter(k => k !== 'history' && JSON.stringify(r[k]) !== JSON.stringify(run[k]));
  const FIELD: Partial<Record<keyof Run, string>> = { name: tt('名称', 'name'), start: tt('開始日', 'start'), end: tt('終了日', 'end'), applyFrom: tt('募集開始', 'apply from'), applyTo: tt('募集締切', 'apply to'), format: tt('形式', 'format'), venue: tt('会場', 'venue'), cap: tt('定員', 'seats'), instructors: tt('講師', 'instructors'), target: tt('対象', 'target'), materialVersion: tt('教材の版', 'version'), status: tt('状態', 'status'), note: tt('メモ', 'note'), trainingId: tt('研修', 'training') };
  const what = isNew ? tt('作成', 'created') : tt(`変更（${changed.map(k => FIELD[k] ?? k).join('・')}）`, `changed (${changed.map(k => FIELD[k] ?? k).join(', ')})`);
  const live = run.status === 'running' || run.status === 'open';
  return (
    <Modal title={isNew ? tt('実施回をつくる', 'New run') : tt(`実施回を編集：${run.name}`, `Edit run: ${run.name}`)} onClose={onClose}>
      <div className="form-grid">
        <label className="field">{tt('研修', 'Training')}<select value={r.trainingId} disabled={!isNew} onChange={e => { const id = e.target.value; setR(p => ({ ...p, trainingId: id, end: iso(p.start, daysOf(id, masters) - 1), target: masters.find(m => m.id === id)?.target ?? p.target })); }}>{masters.filter(m => m.active || m.id === r.trainingId).map(m => <option key={m.id} value={m.id}>{m.name}</option>)}</select></label>
        <label className="field">{tt('実施回の名称', 'Run name')}<input value={r.name} onChange={e => set('name', e.target.value)} /></label>
        <label className="field">{tt('開始日', 'Start')}<input type="date" value={r.start} onChange={e => { const v = e.target.value; setR(p => ({ ...p, start: v, end: iso(v, daysOf(p.trainingId, masters) - 1) })); }} /></label>
        <label className="field">{tt('終了日', 'End')}<input type="date" value={r.end} onChange={e => set('end', e.target.value)} /></label>
        <label className="field">{tt('募集開始', 'Applications open')}<input type="date" value={r.applyFrom} onChange={e => set('applyFrom', e.target.value)} /></label>
        <label className="field">{tt('募集締切', 'Applications close')}<input type="date" value={r.applyTo} onChange={e => set('applyTo', e.target.value)} /></label>
        <label className="field">{tt('形式', 'Format')}<select value={r.format} onChange={e => set('format', e.target.value as Format)}>{(Object.keys(FORMAT) as Format[]).map(k => <option key={k} value={k}>{L(FORMAT[k])}</option>)}</select></label>
        <label className="field">{tt('会場・URL', 'Venue / URL')}<input value={r.venue} onChange={e => set('venue', e.target.value)} placeholder={tt('例：東京 研修室A／Teams', 'e.g. Tokyo room A / Teams')} /></label>
        <label className="field">{tt('定員', 'Seats')}<input type="number" min={1} value={r.cap} onChange={e => set('cap', Number(e.target.value))} /></label>
        <label className="field">{tt('対象', 'Target')}<input value={r.target} onChange={e => set('target', e.target.value)} /></label>
        <label className="field">{tt('教材の版', 'Material version')}<input type="number" min={1} value={r.materialVersion} onChange={e => set('materialVersion', Number(e.target.value))} /></label>
        <label className="field">{tt('状態', 'Status')}<select value={r.status} onChange={e => set('status', e.target.value as RunStatus)}>{(Object.keys(STATUS) as RunStatus[]).filter(k => k !== 'cancelled').map(k => <option key={k} value={k}>{L(STATUS[k].label)}</option>)}{r.status === 'cancelled' && <option value="cancelled">{L(STATUS.cancelled.label)}</option>}</select></label>
      </div>
      <fieldset className="inst-pick"><legend className="small">{tt('担当講師', 'Instructors')}</legend>
        {instructors.map(u => <label key={u.id} className="row gap small"><input type="checkbox" checked={r.instructors.includes(u.id)} onChange={e => set('instructors', e.target.checked ? [...r.instructors, u.id] : r.instructors.filter(z => z !== u.id))} />{u.name}</label>)}
      </fieldset>
      <label className="field">{tt('メモ', 'Note')}<textarea rows={2} value={r.note} onChange={e => set('note', e.target.value)} /></label>
      {cl.length > 0 && <p className="callout warn small">{tt('講師の日程が重なっています：', 'Instructor clash with: ')}{cl.map(o => `${o.name}（${o.instructors.filter(i => r.instructors.includes(i)).map(i => L(userById(s, i)?.name)).join('、')}）`).join(' ／ ')}</p>}
      {errs.length > 0 && <ul className="callout warn small plain">{errs.map(e => <li key={e}>{e}</li>)}</ul>}
      {!isNew && live && changed.length > 0 && <p className="callout info small">{tt(`${STATUS[run.status].label.ja}の実施回です。保存すると担当講師${run.enrolled ? `と申込者 ${run.enrolled} 名` : ''}に変更内容を通知します。`, `This run is ${STATUS[run.status].label.en.toLowerCase()}. Saving notifies the instructors${run.enrolled ? ` and ${run.enrolled} enrolled` : ''}.`)}</p>}
      {!isNew && run.history.length > 0 && <details className="small"><summary>{tt(`変更履歴（${run.history.length}）`, `History (${run.history.length})`)}</summary><ul className="plain">{[...run.history].reverse().map((h, k) => <li key={k}><span className="muted">{fmtDate(h.at, lang)} {L(userById(s, h.by)?.name)}</span> — {h.text}</li>)}</ul></details>}
      {confirmCancel && <div className="callout warn small stack">
        <b>{tt('この実施回を中止します', 'Cancel this run')}</b>
        <label className="field">{tt('中止の理由（申込者への通知に入ります）', 'Reason (sent to enrolled)')}<input value={reason} onChange={e => setReason(e.target.value)} /></label>
        <div className="row gap"><button className="danger small" disabled={!reason.trim()} onClick={() => onSave({ ...r, status: 'cancelled', note: `${tt('中止', 'Cancelled')}：${reason}` }, tt(`中止（${reason}）`, `cancelled (${reason})`))}>{tt('中止を確定', 'Confirm')}</button><button className="ghost small" onClick={() => setConfirmCancel(false)}>{tt('やめる', 'Back')}</button></div>
      </div>}
      <div className="row between gap wrap">
        {!isNew && r.status !== 'cancelled' && r.status !== 'done' ? <button className="ghost small danger-text" onClick={() => setConfirmCancel(true)}>{tt('中止する', 'Cancel run')}</button> : <span />}
        <div className="row gap"><button className="ghost" onClick={onClose}>{tt('閉じる', 'Close')}</button><button disabled={errs.length > 0 || (!isNew && !changed.length)} onClick={() => onSave(r, what)}>{isNew ? tt('作成する', 'Create') : tt('保存する', 'Save')}</button></div>
      </div>
    </Modal>
  );
}

// ---------------------------------------------------------------- training master editor

function MasterEditor({ m: init, onClose, onSave }: { m: Master; onClose: () => void; onSave: (m: Master) => void }) {
  const { tt } = useT();
  const [m, setM] = useState<Master>(init);
  const sub = (k: number, v: Partial<Master['subjects'][number]>) => setM({ ...m, subjects: m.subjects.map((z, i) => (i === k ? { ...z, ...v } : z)) });
  const move = (k: number, d: number) => { const a = [...m.subjects]; const [it] = a.splice(k, 1); a.splice(k + d, 0, it); setM({ ...m, subjects: a }); };
  const ok = m.name.trim() && m.days > 0 && m.subjects.length > 0 && m.subjects.every(z => z.name.trim() && z.hours > 0);
  return (
    <Modal title={init.id ? tt(`研修を編集：${init.name}`, `Edit training: ${init.name}`) : tt('研修をつくる', 'New training')} onClose={onClose}>
      <div className="form-grid">
        <label className="field">{tt('研修名', 'Name')}<input value={m.name} onChange={e => setM({ ...m, name: e.target.value })} /></label>
        <label className="field">{tt('対象', 'Target')}<input value={m.target} onChange={e => setM({ ...m, target: e.target.value })} /></label>
        <label className="field">{tt('形式', 'Format')}<input value={m.format} onChange={e => setM({ ...m, format: e.target.value })} /></label>
        <label className="field">{tt('標準の日数', 'Standard days')}<input type="number" min={1} value={m.days} onChange={e => setM({ ...m, days: Number(e.target.value) })} /></label>
      </div>
      <p className="small"><b>{tt('科目', 'Subjects')}</b> <span className="muted">{tt(`計 ${m.subjects.reduce((a, z) => a + z.hours, 0)} 時間`, `${m.subjects.reduce((a, z) => a + z.hours, 0)} h total`)}</span></p>
      <ol className="sub-edit">{m.subjects.map((z, k) => (
        <li key={k} className="row gap">
          <span className="muted small">{k + 1}</span>
          <input className="grow" value={z.name} onChange={e => sub(k, { name: e.target.value })} placeholder={tt('科目名', 'Subject')} aria-label={tt('科目名', 'Subject')} />
          <input type="number" min={1} value={z.hours} onChange={e => sub(k, { hours: Number(e.target.value) })} aria-label={tt('時間', 'Hours')} style={{ width: 70 }} /><span className="small muted">h</span>
          <button className="ghost small" disabled={k === 0} onClick={() => move(k, -1)} aria-label="up">↑</button>
          <button className="ghost small" disabled={k === m.subjects.length - 1} onClick={() => move(k, 1)} aria-label="down">↓</button>
          <button className="ghost small" onClick={() => setM({ ...m, subjects: m.subjects.filter((_, i) => i !== k) })} aria-label={tt('削除', 'Delete')}>✕</button>
        </li>
      ))}</ol>
      <button className="ghost small" onClick={() => setM({ ...m, subjects: [...m.subjects, { name: '', hours: 2 }] })}><Icon name="plus" size={13} /> {tt('科目を追加', 'Add subject')}</button>
      <label className="row gap small"><input type="checkbox" checked={!m.active} onChange={e => setM({ ...m, active: !e.target.checked })} />{tt('休止する（新しい実施回をつくれなくなります。既存の実施回はそのまま）', 'Inactive (no new runs; existing runs stay)')}</label>
      {init.id && <p className="muted small">{tt('科目の変更は、これから作る実施回から反映します。実施中の回は元の構成のままです。', 'Subject changes apply to new runs; running ones keep their structure.')}</p>}
      <div className="row gap" style={{ justifyContent: 'flex-end' }}><button className="ghost" onClick={onClose}>{tt('閉じる', 'Close')}</button><button disabled={!ok} onClick={() => onSave(m)}>{tt('保存する', 'Save')}</button></div>
    </Modal>
  );
}
