import { useMemo, useState } from 'react';
import { flashTo, q } from '../nav';
import { useStore } from '../store';
import { useT } from '../i18n';
import { addDays, bucketOf, download, fmtDate, fmtDateTime, learners, toCsv, userById, type Bucket } from '../logic';
import { Badge, Card, Empty, Modal, Stat } from '../components/ui';
import { Matrix } from './instructor';
import type { L } from '../types';

const EXTRA_TITLE: L = { ja: '追加演習：疎通確認ドリル', en: 'Extra drill: connectivity check' };

export function OpsProgress() {
  const { state: s, actions } = useStore();
  const { t, L, lang } = useT();
  const [cohort, setCohort] = useState('C2701');
  const [itemId, setItemId] = useState(() => q('item') || 'I03');
  const [bucket, setBucket] = useState<Bucket | 'all'>(() => (q('b') as Bucket) || 'overdue');
  const pick = (id: string, b: Bucket | 'all') => { setItemId(id); setBucket(b); setSel(new Set()); setTimeout(() => flashTo('ops-list'), 30); };
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [preview, setPreview] = useState(false);
  const [due, setDue] = useState(7);
  const [done, setDone] = useState('');

  const meU = userById(s, s.sessionUserId);
  const all = learners(s, cohort).filter(u => meU?.role !== 'instructor' || s.instructorOf[u.id] === meU.id);
  const item = s.items.find(i => i.id === itemId)!;
  const summary = useMemo(() => s.items.map(i => {
    const c: Record<Bucket, number> = { done: 0, awaiting: 0, overdue: 0, in_time: 0, not_open: 0 };
    all.forEach(u => c[bucketOf(s, u.id, i).bucket]++);
    return { i, c };
  }), [s, cohort]); // eslint-disable-line
  const filtered = all.filter(u => bucket === 'all' || bucketOf(s, u.id, item).bucket === bucket);
  const toggle = (id: string) => { const n = new Set(sel); if (n.has(id)) n.delete(id); else n.add(id); setSel(n); };

  // preview: target / excluded / duplicates
  const chosen = [...sel];
  const excluded = chosen.filter(id => { const b = bucketOf(s, id, item).bucket; return b === 'done' || b === 'awaiting'; });
  const dup = chosen.filter(id => !excluded.includes(id) && s.extras.some(x => x.userId === id && x.itemId === itemId && x.status === 'assigned'));
  const target = chosen.filter(id => !excluded.includes(id) && !dup.includes(id));

  const exportCsv = (ids: string[], name: string) => {
    const rows: (string | number)[][] = [[t('m.learnerId'), t('m.name'), t('m.cohort'), t('m.instructor'), ...s.items.map(i => `${i.id} ${L(i.title)}`), t('m.extra')]];
    ids.forEach(id => {
      const u = userById(s, id)!;
      rows.push([id, L(u.name), L(s.cohorts.find(c => c.id === u.cohortId)?.name), L(userById(s, s.instructorOf[id])?.name),
        ...s.items.map(i => t(`b.${bucketKey(bucketOf(s, id, i).bucket)}`)),
        s.extras.filter(x => x.userId === id).map(x => `${x.itemId}:${x.status}`).join(' ')]);
    });
    download(`${name}_${s.today}.csv`, toCsv(rows));
    actions.logExport(name);
  };

  return (
    <div className="stack">
      <h1>{t('ops.title')}</h1>
      <div className="row gap wrap">
        <label className="field inline">{t('m.cohort')}
          <select value={cohort} onChange={e => { setCohort(e.target.value); setSel(new Set()); }}>
            {s.cohorts.map(c => <option key={c.id} value={c.id}>{L(c.name)}</option>)}
          </select>
        </label>
        <span className="muted small">{t('ops.today', { date: fmtDate(s.today, lang) })}</span>
      </div>

      <Card title={t('ops.byItem')}>
        <div className="scroll">
          <table>
            <thead><tr><th>{t('hist.item')}</th><th>{t('ops.std')}</th><th>{t('b.done')}</th><th>{t('b.awaiting')}</th><th>{t('b.overdue')}</th><th>{t('b.inTime')}</th><th /></tr></thead>
            <tbody>{summary.map(({ i, c }) => (
              <tr key={i.id} className={i.id === itemId ? 'sel' : ''}>
                <td><b>{i.id}</b> {L(i.title)}</td><td>{t('ops.day', { n: i.standardDay })}</td>
                <td><button className="cell-link" onClick={() => pick(i.id, 'done')}>{c.done}</button></td><td><button className="cell-link" onClick={() => pick(i.id, 'awaiting')}>{c.awaiting}</button></td><td className={c.overdue ? 'red-text' : ''}><button className="cell-link" onClick={() => pick(i.id, 'overdue')}>{c.overdue}</button></td><td><button className="cell-link" onClick={() => pick(i.id, 'in_time')}>{c.in_time + c.not_open}</button></td>
                <td><button className="ghost small" onClick={() => { setItemId(i.id); setBucket('overdue'); setSel(new Set()); }}>{t('ops.show')}</button></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        <p className="muted small">{t('ops.awaitingNote')}</p>
      </Card>

      <Card id="ops-list" title={<>{itemId} {L(item.title)}</>} actions={
        <select value={bucket} onChange={e => { setBucket(e.target.value as Bucket | 'all'); setSel(new Set()); }} aria-label={t('ops.filter')}>
          <option value="all">{t('common.all')}</option>
          {(['overdue', 'awaiting', 'in_time', 'done'] as Bucket[]).map(b => <option key={b} value={b}>{t(`b.${bucketKey(b)}`)}</option>)}
        </select>}>
        <div className="row gap wrap toolbar">
          <span className="muted small">{t('ops.count', { n: filtered.length, sel: sel.size })}</span>
          <button className="ghost small" onClick={() => setSel(new Set(filtered.map(u => u.id)))}>{t('ops.selectAll')}</button>
          <button className="ghost small" onClick={() => setSel(new Set())}>{t('ops.clear')}</button>
          <button className="small" disabled={!sel.size} onClick={() => { setPreview(true); setDone(''); }}>{t('ops.assign')}</button>
          <button className="ghost small" disabled={!filtered.length} onClick={() => exportCsv(sel.size ? chosen : filtered.map(u => u.id), sel.size ? 'selected' : 'filtered')}>⬇ CSV {sel.size ? t('ops.selected') : t('ops.filtered')}</button>
        </div>
        {done && <p className="ok" role="status">{done}</p>}
        {filtered.length ? <Matrix ids={filtered.map(u => u.id)} selectable selected={sel} onToggle={toggle} /> : <Empty>{t('common.none')}</Empty>}
      </Card>

      {preview && (
        <Modal title={t('ops.preview')} onClose={() => setPreview(false)}>
          <p><b>{L(EXTRA_TITLE)}</b> / {t('ops.for', { item: `${itemId} ${L(item.title)}` })}</p>
          <label className="field inline">{t('common.due')}
            <select value={due} onChange={e => setDue(Number(e.target.value))}>{[3, 7, 14].map(n => <option key={n} value={n}>{t('ops.dueIn', { n })} ({fmtDate(addDays(s.today, n), lang)})</option>)}</select>
          </label>
          <div className="grid3">
            <Stat label={t('ops.target')} value={target.length} tone="accent" />
            <Stat label={t('ops.excluded')} value={excluded.length} sub={t('ops.excludedSub')} />
            <Stat label={t('ops.dup')} value={dup.length} sub={t('ops.dupSub')} />
          </div>
          <p className="small muted">{target.map(id => `${id} ${L(userById(s, id)?.name)}`).join(lang === 'ja' ? '、' : ', ')}</p>
          <p className="small muted">{t('ops.noRetro')}</p>
          <div className="row gap">
            <button disabled={!target.length} onClick={() => { actions.assignExtras(target, itemId, EXTRA_TITLE, due); setPreview(false); setDone(t('ops.assigned', { n: target.length })); setSel(new Set()); }}>{t('ops.confirm', { n: target.length })}</button>
            <button className="ghost" onClick={() => setPreview(false)}>{t('common.cancel')}</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function bucketKey(b: Bucket): 'done' | 'awaiting' | 'overdue' | 'inTime' | 'notOpen' {
  return b === 'in_time' ? 'inTime' : b === 'not_open' ? 'notOpen' : b;
}

export function Extras() {
  const { state: s, actions } = useStore();
  const { t, L, lang } = useT();
  const batches = [...new Set(s.extras.map(x => x.batchId))];
  const exportCsv = () => {
    const rows: (string | number)[][] = [[t('ex.batch'), t('m.learnerId'), t('m.name'), t('hist.item'), t('common.due'), t('hist.status'), t('ex.doneAt')]];
    s.extras.forEach(x => rows.push([x.batchId, x.userId, L(userById(s, x.userId)?.name), x.itemId, x.due, t(`exs.${x.status}`), x.doneAt ?? '']));
    download(`extra_learning_${s.today}.csv`, toCsv(rows));
    actions.logExport('extra_learning');
  };
  return (
    <div className="stack">
      <div className="row between wrap"><h1>{t('ex.title')}</h1>{s.extras.length > 0 && <button className="ghost" onClick={exportCsv}>⬇ CSV</button>}</div>
      <p className="muted">{t('ex.lead')}</p>
      {!batches.length && <Empty>{t('ex.none')}</Empty>}
      {batches.map(b => {
        const xs = s.extras.filter(x => x.batchId === b);
        const dn = xs.filter(x => x.status === 'done').length;
        return (
          <Card key={b} title={<>{b} <span className="muted small">{L(xs[0].title)} / {fmtDateTime(xs[0].assignedAt, lang)}</span></>}
            actions={<>{dn < xs.length && <button className="ghost small" onClick={() => confirm(t('ex.cancelConfirm')) && actions.cancelBatch(b)}>{t('ex.cancel')}</button>}<Badge tone={dn === xs.length ? 'green' : 'amber'}>{dn} / {xs.length} {t('ex.doneShort')}</Badge></>}>
            <ul className="list compact">{xs.map(x => (
              <li key={x.id}><span>{x.userId} {L(userById(s, x.userId)?.name)}</span><span className="row gap"><span className="muted small">{t('common.due')} {fmtDate(x.due, lang)}</span><Badge tone={x.status === 'done' ? 'green' : 'gray'}>{t(`exs.${x.status}`)}</Badge></span></li>
            ))}</ul>
          </Card>
        );
      })}
    </div>
  );
}

export function Audit() {
  const { state: s } = useStore();
  const { t, L, lang } = useT();
  return (
    <div className="stack">
      <h1>{t('nav.audit')}</h1>
      <p className="muted">{t('au.lead')}</p>
      <Card>
        {s.audit.length ? (
          <table><thead><tr><th>{t('au.at')}</th><th>{t('au.actor')}</th><th>{t('au.action')}</th><th>{t('au.target')}</th></tr></thead>
            <tbody>{s.audit.map(a => <tr key={a.id}><td className="nowrap">{fmtDateTime(a.at, lang)}</td><td>{L(userById(s, a.actor)?.name)}</td><td>{L(a.action)}</td><td className="muted">{a.target}</td></tr>)}</tbody></table>
        ) : <Empty>{t('au.none')}</Empty>}
      </Card>
    </div>
  );
}
