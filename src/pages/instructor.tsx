import { useState } from 'react';
import { useStore } from '../store';
import { useT } from '../i18n';
import { bucketOf, canSeeLearner, fmtDateTime, fmtTime, learners, userById } from '../logic';
import { Badge, BucketBadge, Card, Empty, Tabs } from '../components/ui';
import { Icon } from '../components/icons';
import { AiPanel } from './learner';

export function Reviews() {
  const { state: s, actions } = useStore();
  const { t, L, lang } = useT();
  const me = s.sessionUserId;
  const [tab, setTab] = useState<'pending' | 'done'>('pending');
  const [sel, setSel] = useState<string | null>(null);
  const [comment, setComment] = useState('');
  const mine = s.submissions.filter(x => s.instructorOf[x.userId] === me);
  const list = mine.filter(x => (tab === 'pending' ? x.review.status === 'pending' : x.review.status !== 'pending'))
    .sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  const cur = s.submissions.find(x => x.id === sel && s.instructorOf[x.userId] === me) ?? list[0];

  return (
    <div className="stack">
      <h1>{t('rev.title')}</h1>
      <p className="muted">{t('rev.lead')}</p>
      <Tabs value={tab} onChange={v => { setTab(v); setSel(null); }} options={[['pending', `${t('rev.pending')} (${mine.filter(x => x.review.status === 'pending').length})`], ['done', t('rev.done')]]} />
      {!mine.length && <Empty>{t('rev.noneInCharge')}</Empty>}
      <div className="split">
        <ul className="pick">
          {list.map(x => (
            <li key={x.id}><button className={cur?.id === x.id ? 'on' : ''} onClick={() => { setSel(x.id); setComment(''); }}>
              <b>{L(userById(s, x.userId)?.name)}</b> <span className="muted small">{x.userId} / {x.id} / {t('as.rev', { n: x.revision })}</span>
              <span className="row gap small">{x.ai.grade && <span className={`grade mini g-${x.ai.grade}`}>{x.ai.grade}</span>}{x.ai.status === 'failed' && <Badge tone="red">{t('ai.failedShort')}</Badge>}<span className="muted">{fmtDateTime(x.submittedAt, lang)}</span></span>
            </button></li>
          ))}
          {mine.length > 0 && !list.length && <Empty>{t('common.none')}</Empty>}
        </ul>
        {cur && (
          <Card title={<>{cur.id} <span className="muted small">{cur.fileName}</span></>} actions={<Badge tone={cur.review.status === 'approved' ? 'green' : cur.review.status === 'returned' ? 'amber' : 'blue'}>{t(`rv.${cur.review.status}`)}</Badge>}>
            <p>{L(userById(s, cur.userId)?.name)} <span className="muted small">{cur.userId} / {t('as.rev', { n: cur.revision })}</span></p>
            <div className="pdfmock"><Icon name="file" size={14} /> {cur.fileName} <span className="muted small">{Math.round(cur.fileSize / 1000)} KB / {t('rev.scanned')}</span></div>
            <AiPanel ai={cur.ai} />
            {cur.review.status === 'pending' ? (
              <>
                <label className="field">{t('rev.comment')}
                  <textarea rows={2} value={comment} onChange={e => setComment(e.target.value)} placeholder={t('rev.commentPh')} />
                </label>
                <div className="row gap wrap">
                  <button onClick={() => { actions.reviewReport(cur.id, true, comment); setComment(''); }}>{t('rev.approve')}</button>
                  <button className="ghost" onClick={() => { actions.reviewReport(cur.id, false, comment || t('rev.defaultReturn')); setComment(''); }}>{t('rev.return')}</button>
                </div>
                <p className="muted small">{t('rev.rule')}</p>
              </>
            ) : <p className="small">{t('as.instructor')}：{L(userById(s, cur.review.by ?? '')?.name)} / {fmtDateTime(cur.review.at, lang)} {cur.review.comment && ` /  ${cur.review.comment}`}</p>}
          </Card>
        )}
      </div>
    </div>
  );
}

export function Questions() {
  const { state: s, actions } = useStore();
  const { t, L, lang } = useT();
  const me = s.sessionUserId;
  const list = s.feedback.filter(f => f.kind === 'question' && s.instructorOf[f.userId] === me);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [fwd, setFwd] = useState<Record<string, boolean>>({});
  return (
    <div className="stack">
      <h1>{t('q.title')}</h1>
      <p className="muted">{t('q.lead')}</p>
      {!list.length && <Empty>{t('common.none')}</Empty>}
      {list.map(f => {
        const m = s.materials.find(x => x.id === f.materialId);
        return (
          <Card key={f.id} title={<>{f.id} <span className="muted small">{L(userById(s, f.userId)?.name)} / {fmtDateTime(f.createdAt, lang)}</span></>} actions={<Badge tone={f.status === 'open' ? 'amber' : f.status === 'reflected' ? 'green' : 'gray'}>{t(`fbs.${f.status}`)}{f.reflectedVersion && ` v${f.reflectedVersion}`}</Badge>}>
            <p className="small muted">{f.materialId} {L(m?.title)} / v{f.version} / {f.chapterId}{f.videoSec !== undefined && <> / ⏱ {fmtTime(f.videoSec)}</>}</p>
            <p className="quote">{f.text}</p>
            {f.reply && <p className="reply">↳ {f.reply.text}</p>}
            {f.status === 'open' && (
              <>
                <textarea rows={2} value={drafts[f.id] ?? ''} onChange={e => setDrafts({ ...drafts, [f.id]: e.target.value })} placeholder={t('q.replyPh')} />
                <label className="row gap small"><input type="checkbox" checked={!!fwd[f.id]} onChange={e => setFwd({ ...fwd, [f.id]: e.target.checked })} /> {t('q.forward')}</label>
                <button onClick={() => actions.replyFeedback(f.id, drafts[f.id] ?? '', !!fwd[f.id])} disabled={!(drafts[f.id] ?? '').trim() && !fwd[f.id]}>{t('q.send')}</button>
              </>
            )}
          </Card>
        );
      })}
    </div>
  );
}

export function InstructorProgress() {
  const { state: s } = useStore();
  const { t, L } = useT();
  const me = s.sessionUserId;
  const mine = learners(s).filter(u => s.instructorOf[u.id] === me);
  const [lookup, setLookup] = useState('');
  const [result, setResult] = useState<null | boolean>(null);
  return (
    <div className="stack">
      <h1>{t('ip.title')}</h1>
      <p className="muted">{L(userById(s, me)?.groupLabel)}</p>
      <Card title={t('ip.lookup')}>
        <div className="row gap wrap">
          <input value={lookup} onChange={e => { setLookup(e.target.value.toUpperCase()); setResult(null); }} placeholder="L030" aria-label={t('ip.lookup')} />
          <button className="ghost" onClick={() => setResult(canSeeLearner(s, me, lookup.trim()))}>{t('ip.open')}</button>
        </div>
        {result === false && <p className="err" role="alert"><Icon name="lock" size={14} /> {t('ip.denied')}</p>}
        {result === true && <p className="ok">✓ {t('ip.allowed')}</p>}
      </Card>
      {mine.length ? <Matrix ids={mine.map(u => u.id)} /> : <Empty>{t('ip.none')}</Empty>}
    </div>
  );
}

export function Matrix({ ids, selectable, selected, onToggle }: { ids: string[]; selectable?: boolean; selected?: Set<string>; onToggle?: (id: string) => void }) {
  const { state: s } = useStore();
  const { t, L } = useT();
  return (
    <div className="scroll">
      <table className="matrix">
        <thead><tr>{selectable && <th />}<th>{t('m.learner')}</th>{s.items.map(i => <th key={i.id} title={L(i.title)}>{i.id}<div className="muted small">{L(i.title)}</div></th>)}<th>{t('m.extra')}</th></tr></thead>
        <tbody>{ids.map(id => {
          const ex = s.extras.filter(x => x.userId === id);
          return (
            <tr key={id}>
              {selectable && <td><input type="checkbox" checked={selected?.has(id)} onChange={() => onToggle?.(id)} aria-label={id} /></td>}
              <td className="nowrap"><b>{L(userById(s, id)?.name)}</b> <span className="muted small">{id}</span></td>
              {s.items.map(i => { const b = bucketOf(s, id, i); return <td key={i.id}><BucketBadge bucket={b.bucket} days={b.overdueDays} /></td>; })}
              <td>{ex.map(x => <Badge key={x.id} tone={x.status === 'done' ? 'green' : 'amber'}>{x.status === 'done' ? '✓' : '…'} {x.itemId}</Badge>)}</td>
            </tr>
          );
        })}</tbody>
      </table>
    </div>
  );
}
