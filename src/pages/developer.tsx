import { useState } from 'react';
import { useStore } from '../store';
import { useT } from '../i18n';
import { fmtDate, fmtDateTime, fmtTime, latest } from '../logic';
import { PROPOSAL_NOTE, type ProposalChange } from '../mockAi';
import { Badge, Card, Empty, HtmlEmbed } from '../components/ui';
import { Icon } from '../components/icons';
import type { ContentElement, ElementType } from '../types';

export function Requests() {
  const { state: s } = useStore();
  const { t, L, lang } = useT();
  const list = s.feedback.filter(f => f.kind === 'request' || f.status === 'forwarded' || f.status === 'reflected');
  return (
    <div className="stack">
      <h1>{t('req.title')}</h1>
      <p className="muted">{t('req.lead')}</p>
      {!list.length && <Empty>{t('common.none')}</Empty>}
      {list.map(f => {
        const m = s.materials.find(x => x.id === f.materialId);
        const ch = m?.versions.find(v => v.version === f.version)?.chapters.find(c => c.id === f.chapterId);
        const el = ch?.elements.find(e => e.id === f.elementId);
        return (
          <Card key={f.id} title={<>{f.id} <Badge tone={f.kind === 'request' ? 'violet' : 'blue'}>{t(`fb.${f.kind}`)}</Badge></>}
            actions={<Badge tone={f.status === 'reflected' ? 'green' : 'amber'}>{t(`fbs.${f.status}`)}{f.reflectedVersion && ` v${f.reflectedVersion}`}</Badge>}>
            <dl className="kv">
              <dt>{t('req.where')}</dt><dd>{f.materialId} {L(m?.title)} / <b>v{f.version}</b> / {L(ch?.title)} / {L(el?.title)}{f.videoSec !== undefined && <> / @  <b>{fmtTime(f.videoSec)}</b></>}</dd>
              <dt>{t('req.when')}</dt><dd>{fmtDateTime(f.createdAt, lang)}</dd>
              <dt>{t('req.text')}</dt><dd className="quote">{f.text}</dd>
              {f.reply && <><dt>{t('req.reply')}</dt><dd>{f.reply.text}</dd></>}
            </dl>
            <p className="muted small">{t('req.oldPos')}</p>
            {f.status !== 'reflected' && <a className="btn" href={`#/editor/${f.materialId}`}>{t('req.edit')}</a>}
          </Card>
        );
      })}
    </div>
  );
}

const ADDABLE: ElementType[] = ['text', 'html', 'pdf', 'link', 'survey'];

export function Editor({ materialId }: { materialId: string }) {
  const { state: s, actions } = useStore();
  const { t, L, lang } = useT();
  const m = s.materials.find(x => x.id === materialId);
  const [proposal, setProposal] = useState<ProposalChange[] | null>(null);
  const [thinking, setThinking] = useState(false);
  const [confirmPub, setConfirmPub] = useState(false);
  if (!m) return <Empty>{t('common.notFound')}</Empty>;
  const cur = latest(m);
  const d = m.draft;
  const pending = s.feedback.filter(f => f.materialId === materialId && f.status === 'forwarded');

  const askAi = () => {
    setThinking(true);
    setTimeout(() => { setProposal(actions.proposal(materialId)); setThinking(false); }, 1600);
  };

  return (
    <div className="stack">
      <nav className="crumbs"><a href="#/requests">{t('nav.requests')}</a> › {m.id}</nav>
      <h1>{L(m.title)} <span className="muted small">{t('ed.current', { v: cur.version })}</span></h1>

      <Card title={t('ed.versions')}>
        <ul className="list compact">{m.versions.map(v => (
          <li key={v.version}><span><b>v{v.version}</b> {L(v.note)}</span><span className="muted small">{fmtDate(v.publishedAt, lang)}</span></li>
        ))}</ul>
        <p className="muted small">{t('ed.keep')}</p>
      </Card>

      {!d ? (
        <Card title={t('ed.noDraft')}>
          <p>{pending.length ? t('ed.pendingReq', { n: pending.length }) : t('ed.noReq')}</p>
          <button onClick={() => actions.createDraft(materialId)}>{t('ed.createDraft', { v: cur.version + 1 })}</button>
        </Card>
      ) : (
        <>
          <Card title={t('ed.ai')} className="ai-card">
            {pending.map(f => <p key={f.id} className="small"><Icon name="chat" size={13} /> <b>{f.id}</b> v{f.version} {f.videoSec !== undefined && `@  ${fmtTime(f.videoSec)}`} — {f.text}</p>)}
            {!proposal && <button onClick={askAi} disabled={thinking}>{thinking ? <><span className="spinner" /> {t('ai.running')}</> : t('ed.askAi')}</button>}
            {proposal && (
              <div className="stack">
                {proposal.map(c => (
                  <div key={c.elementId} className="diff">
                    <p className="small"><Badge tone={c.kind === 'add' ? 'green' : 'amber'}>{c.kind === 'add' ? t('ed.add') : t('ed.change')}</Badge> {c.chapterId} / {L(c.title)}</p>
                    {c.before && <p className="del">− {L(c.before)}</p>}
                    <label className="field">{t('ed.editBefore')}
                      <textarea rows={3} value={L(c.after)} onChange={e => setProposal(proposal.map(x => x === c ? { ...x, after: { ...x.after, [lang]: e.target.value } } : x))} />
                    </label>
                  </div>
                ))}
                <div className="row gap wrap">
                  <button onClick={() => { actions.applyProposal(materialId, proposal, PROPOSAL_NOTE); setProposal(null); }}>{t('ed.apply')}</button>
                  <button className="ghost" onClick={() => setProposal(null)}>{t('ed.discardAi')}</button>
                </div>
                <p className="muted small">{t('ed.aiNote')}</p>
              </div>
            )}
          </Card>

          <Card title={t('ed.draft', { v: d.version })} actions={<button className="ghost small" onClick={() => actions.discardDraft(materialId)}>{t('ed.discard')}</button>}>
            <p className="muted small">{t('ed.freeLayout')}</p>
            {d.chapters.map(ch => (
              <div key={ch.id} className="ed-ch">
                <h3>{L(ch.title)}</h3>
                {ch.elements.map((el, i) => <ElementEditor key={el.id} materialId={materialId} chapterId={ch.id} el={el} first={i === 0} last={i === ch.elements.length - 1} changed={isChanged(cur, ch.id, el)} />)}
                <AddElement onAdd={type => actions.addElement(materialId, ch.id, newElement(type, s.seq))} />
              </div>
            ))}
            <label className="field">{t('ed.note')}
              <input value={L(d.note)} onChange={e => actions.setDraftNote(materialId, { ...d.note, [lang]: e.target.value })} placeholder={t('ed.notePh')} />
            </label>
            {!confirmPub
              ? <button onClick={() => setConfirmPub(true)}>{t('ed.publish', { v: d.version })}</button>
              : <div className="callout warn">
                  <p>{t('ed.confirm', { v: d.version })}</p>
                  <div className="row gap"><button onClick={() => { actions.publishDraft(materialId); setConfirmPub(false); }}>{t('ed.publishNow')}</button><button className="ghost" onClick={() => setConfirmPub(false)}>{t('common.cancel')}</button></div>
                </div>}
          </Card>
        </>
      )}
    </div>
  );
}

function isChanged(cur: ReturnType<typeof latest>, chapterId: string, el: ContentElement): 'new' | 'changed' | null {
  const old = cur.chapters.find(c => c.id === chapterId)?.elements.find(e => e.id === el.id);
  if (!old) return 'new';
  return JSON.stringify(old) === JSON.stringify(el) ? null : 'changed';
}

function newElement(type: ElementType, n: number): ContentElement {
  const id = `new-${n}-${Math.random().toString(36).slice(2, 6)}`;
  const base = { id, type, title: { ja: '新しい要素', en: 'New element' } };
  if (type === 'html') return { ...base, html: '<!doctype html><html><body style="font:14px system-ui;padding:12px"><h3>Hello</h3><p>埋め込みHTML / Embedded HTML</p></body></html>' };
  if (type === 'link') return { ...base, url: 'https://example.com/' };
  return { ...base, body: { ja: '', en: '' } };
}

function ElementEditor({ materialId, chapterId, el, first, last, changed }: { materialId: string; chapterId: string; el: ContentElement; first: boolean; last: boolean; changed: 'new' | 'changed' | null }) {
  const { actions } = useStore();
  const { t, L, lang } = useT();
  const [preview, setPreview] = useState(false);
  const edit = (patch: Partial<ContentElement>) => actions.editElement(materialId, chapterId, el.id, patch);
  return (
    <div className={`ed-el ${changed ?? ''}`}>
      <div className="row between wrap gap">
        <span className="row gap"><span className="el-type">{t(`el.${el.type}`)}</span>{changed && <Badge tone={changed === 'new' ? 'green' : 'amber'}>{changed === 'new' ? t('ed.add') : t('ed.change')}</Badge>}</span>
        <span className="row gap">
          <button className="ghost small" disabled={first} onClick={() => actions.moveElement(materialId, chapterId, el.id, -1)} aria-label="up">↑</button>
          <button className="ghost small" disabled={last} onClick={() => actions.moveElement(materialId, chapterId, el.id, 1)} aria-label="down">↓</button>
          <button className="ghost small" onClick={() => actions.removeElement(materialId, chapterId, el.id)} aria-label="delete">×</button>
        </span>
      </div>
      <input value={L(el.title)} onChange={e => edit({ title: { ...el.title, [lang]: e.target.value } })} aria-label={t('ed.elTitle')} />
      {(el.type === 'text' || el.type === 'pdf' || el.type === 'survey') && (
        <textarea rows={3} value={L(el.body)} onChange={e => edit({ body: { ...(el.body ?? { ja: '', en: '' }), [lang]: e.target.value } })} aria-label={t('ed.elBody')} />
      )}
      {el.type === 'link' && <input value={el.url ?? ''} onChange={e => edit({ url: e.target.value })} aria-label="URL" />}
      {el.type === 'html' && (
        <>
          <textarea rows={4} className="mono" value={el.html ?? ''} onChange={e => edit({ html: e.target.value })} aria-label="HTML" />
          <button className="ghost small" onClick={() => setPreview(p => !p)}>{preview ? t('common.close') : t('ed.preview')}</button>
          {preview && <HtmlEmbed html={el.html ?? ''} title="preview" height={160} />}
          <p className="muted small">{t('ed.sandbox')}</p>
        </>
      )}
    </div>
  );
}

function AddElement({ onAdd }: { onAdd: (t: ElementType) => void }) {
  const { t } = useT();
  const [type, setType] = useState<ElementType>('text');
  return (
    <div className="row gap add-el">
      <select value={type} onChange={e => setType(e.target.value as ElementType)} aria-label={t('ed.addEl')}>
        {ADDABLE.map(x => <option key={x} value={x}>{t(`el.${x}`)}</option>)}
      </select>
      <button className="ghost small" onClick={() => onAdd(type)}>＋ {t('ed.addEl')}</button>
    </div>
  );
}
