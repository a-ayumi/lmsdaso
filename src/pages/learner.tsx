import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import { useT } from '../i18n';
import { addDays, bestAttempt, bucketOf, cohortOf, completedCount, elapsedDay, fmtDate, fmtDateTime, fmtTime, latest, userById } from '../logic';
import { Badge, Bar, BucketBadge, Card, Empty, GradeBadge, HtmlEmbed, Modal, PageHead, Stat, VideoPlayer } from '../components/ui';
import { CATALOG, STATUS_LABEL } from '../content/curriculum';
import { DemoNote } from '../components/demo';
import { Icon } from '../components/icons';
import { DRILL } from '../seed';
import { BookmarkButton } from './ext-learner';
import type { ContentElement, FeedbackKind, Item } from '../types';

export function Home() {
  const { state: s } = useStore();
  const { t, L, tt, lang } = useT();
  const uid = s.sessionUserId;
  const me = userById(s, uid)!;
  const c = cohortOf(s, uid);
  const day = c ? elapsedDay(c, s.today) : 0;
  const done = completedCount(s, uid);
  const next = s.items.find(i => s.progress[uid]?.[i.id]?.status !== 'done');
  const extras = s.extras.filter(x => x.userId === uid);
  const notes = s.notifications.filter(n => n.userId === uid).slice(0, 4);
  const best = bestAttempt(s.attempts.filter(a => a.userId === uid));
  // to-do list: overdue first, then extra learning, returned reports, and items due within 7 days
  type Todo = { tag: string; text: string; when: string; href: string; tone: string; k: number };
  const todos: Todo[] = [];
  s.items.forEach(i => {
    const b = bucketOf(s, uid, i);
    const due = c ? addDays(c.start, i.standardDay - 1) : '';
    const left = c ? Math.round((Date.parse(due) - Date.parse(s.today)) / 86_400_000) : 99;
    if (b.bucket === 'overdue') todos.push({ tag: tt('遅れ', 'Late'), text: L(i.title), when: tt(`${b.overdueDays}日超過`, `${b.overdueDays}d over`), href: itemLink(i), tone: 'late', k: -b.overdueDays });
    else if (b.bucket === 'in_time' && left <= 7) todos.push({ tag: tt('もうすぐ', 'Soon'), text: L(i.title), when: left <= 0 ? tt('今日まで', 'due today') : tt(`あと${left}日`, `in ${left}d`), href: itemLink(i), tone: 'soon', k: 100 + left });
  });
  extras.filter(x => x.status === 'assigned').forEach(x => todos.push({ tag: tt('追加学習', 'Extra'), text: L(x.title), when: fmtDate(x.due, lang), href: `#/extra/${x.id}`, tone: 'extra', k: 50 }));
  s.submissions.filter(x => x.userId === uid && x.review.status === 'returned' && !s.submissions.some(y => y.userId === uid && y.revision > x.revision))
    .forEach(x => todos.push({ tag: tt('差し戻し', 'Returned'), text: tt(`報告書 ${x.id} を直して再提出`, `Fix and resubmit ${x.id}`), when: '', href: '#/assignment/F1-P01', tone: 'late', k: -1000 }));
  todos.sort((a, b) => a.k - b.k);
  const subjects: { name: string; done: number; total: number; over: number }[] = [];
  s.items.forEach(i => {
    const m = s.materials.find(x => x.id === i.materialId);
    const name = L(m?.subject);
    let g = subjects.find(x => x.name === name);
    if (!g) { g = { name, done: 0, total: 0, over: 0 }; subjects.push(g); }
    g.total++;
    const b = bucketOf(s, uid, i);
    if (b.bucket === 'done') g.done++;
    if (b.bucket === 'overdue') g.over++;
  });

  return (
    <div className="stack">
      <div className="hero small">
        <div>
          <p className="eyebrow">{L(c?.name)}</p>
          <h1>{t('home.hello', { name: L(me.name) })}</h1>
          <p className="muted">{day > 0 ? t('home.day', { day }) : t('home.notOpen', { date: fmtDate(c?.start, lang) })}</p>
        </div>
      </div>
      <div className="grid3">
        <Stat label={t('home.progress')} value={`${Math.round((done / s.items.length) * 100)}%`} sub={<><Bar value={done} max={s.items.length} /> {done} / {s.items.length}</>} />
        <Stat label={t('home.best')} value={best ? `${best.score}` : '—'} sub={t('home.passLine')} />
        <Stat label={t('home.extras')} value={extras.filter(x => x.status === 'assigned').length} sub={t('home.extrasSub')} />
      </div>

      {extras.filter(x => x.status === 'assigned').map(x => (
        <a key={x.id} className="callout warn" href={`#/extra/${x.id}`}>
          <b>{t('home.extraAssigned')}</b> {L(x.title)} <span className="muted">— {t('common.due')} {fmtDate(x.due, lang)}</span> <span className="go">→</span>
        </a>
      ))}

      {next && <NextCard item={next} />}

      <Card title={tt('やること', 'To do')} actions={<span className="muted small">{tt('期限が近い順', 'By urgency')}</span>}>
        {todos.length ? <ul className="todo">{todos.slice(0, 6).map((x, i) => (
          <li key={i} className={x.tone}><a href={x.href}><span className="todo-tag">{x.tag}</span><span className="grow">{x.text}</span><span className="muted small nowrap">{x.when}</span></a></li>
        ))}</ul> : <Empty>{tt('今やることはありません。', 'Nothing to do right now.')}</Empty>}
      </Card>

      <div className="grid2">
        <Card title={tt('科目ごとの進み具合', 'Progress by subject')} actions={<a href="#/course" className="small">{tt('すべての章', 'All chapters')} →</a>}>
          <ul className="list compact subj-prog">
            {subjects.map(g => (
              <li key={g.name}>
                <span className="sp-name">{g.name}</span>
                <span className="sp-bar"><Bar value={g.done} max={g.total} /></span>
                <span className="muted small num">{g.done}/{g.total}</span>
                {g.over > 0 && <Badge tone="red">{tt(`遅れ ${g.over}`, `${g.over} late`)}</Badge>}
              </li>
            ))}
          </ul>
        </Card>
        <Card title={t('nav.notifications')} actions={<a href="#/notifications">{t('common.all')}</a>}>
          {notes.length ? <ul className="list">{notes.map(n => <li key={n.id}><a href={n.link}>{!n.read && <span className="dot" />}{L(n.text)}</a><span className="muted small">{fmtDateTime(n.at, lang)}</span></li>)}</ul> : <Empty>{t('common.none')}</Empty>}
        </Card>
      </div>
    </div>
  );
}

function itemLink(i: Item) {
  if (i.kind === 'test') return `#/test/${i.refId}`;
  if (i.kind === 'assignment') return `#/assignment/${i.refId}`;
  return `#/learn/${i.materialId}/${i.chapterId}`;
}

function NextCard({ item }: { item: Item }) {
  const { state: s } = useStore();
  const { t, L } = useT();
  const mat = s.materials.find(m => m.id === item.materialId);
  return (
    <a className="next" href={itemLink(item)}>
      <div>
        <p className="eyebrow">{t('home.next')}</p>
        <h2>{L(item.title)}</h2>
        <p className="muted">{L(mat?.subject)} / {L(mat?.title)}</p>
      </div>
      <span className="btn">{s.progress[s.sessionUserId]?.[item.id]?.status === 'not_started' ? t('home.start') : t('home.resume')}</span>
    </a>
  );
}

export function Course() {
  const { state: s } = useStore();
  const { t, L, tt, lang } = useT();
  const uid = s.sessionUserId;
  const c = cohortOf(s, uid);
  const isLearner = userById(s, uid)?.role === 'learner';
  // subjects in curriculum order (order of first learning item)
  const order: string[] = [];
  s.items.forEach(i => { if (i.materialId && !order.includes(i.materialId)) order.push(i.materialId); });
  const mats = order.map(id => s.materials.find(m => m.id === id)!).filter(Boolean);
  const subjects: { name: string; mats: typeof mats }[] = [];
  mats.forEach(m => { const k = L(m.subject); const g = subjects.find(x => x.name === k); if (g) g.mats.push(m); else subjects.push({ name: k, mats: [m] }); });
  const done = completedCount(s, uid);
  const f1 = CATALOG[0];
  const kindIcon = { chapter: 'book', test: 'test', assignment: 'file', extra: 'plus' } as const;
  return (
    <div className="stack">
      <PageHead title={t('course.title')} route="/course" lead={t('course.lead')} />
      <section className="training-head">
        <div>
          <p className="eyebrow">{tt('研修', 'Training')}</p>
          <h2>{L(f1.name)}</h2>
          <p className="muted small">{L(f1.target)} ／ {L(f1.format)} ／ {tt(`${f1.days}日間`, `${f1.days} days`)}</p>
        </div>
        <dl className="facts compact">
          <div><dt>{tt('開講回', 'Cohort')}</dt><dd>{c ? L(c.name).replace(/^F1 /, '') : '—'}</dd></div>
          <div><dt>{tt('科目', 'Subjects')}</dt><dd>{subjects.length}</dd></div>
          <div><dt>{tt('学習項目', 'Items')}</dt><dd>{s.items.length}</dd></div>
          {isLearner && <div><dt>{tt('完了', 'Done')}</dt><dd>{done} / {s.items.length}</dd></div>}
        </dl>
      </section>
      <ol className="curri">
        {subjects.map((g, gi) => (
          <li key={g.name} className="subj">
            <div className="subj-head"><span className="num-tag">{tt('科目', 'Subject')} {gi + 1}</span><h3>{g.name}</h3></div>
            {g.mats.map(m => (
              <div key={m.id} className="mat">
                <div className="mat-head"><Icon name="layers" size={14} /><b>{L(m.title)}</b><span className="fid">{m.id} v{latest(m).version}</span></div>
                <ol className="chaps">
                  {latest(m).chapters.map((ch, ci) => {
                    const its = s.items.filter(i => i.materialId === m.id && i.chapterId === ch.id && i.kind !== 'chapter');
                    const own = s.items.find(i => i.materialId === m.id && i.chapterId === ch.id && i.kind === 'chapter');
                    const ob = own && bucketOf(s, uid, own);
                    return (
                      <li key={ch.id}>
                        <div className="chap">
                          <span className="ch-no">{ci + 1}</span>
                          <a href={`#/learn/${m.id}/${ch.id}`}>{L(ch.title)}</a>
                          <span className="muted small types">{ch.elements.map(e => t(`el.${e.type}`)).join(' · ')}</span>
                          {own && <span className="muted small nowrap due">{tt('標準', 'Due')} {c ? fmtDate(addDays(c.start, own.standardDay - 1), lang) : tt(`${own.standardDay}日目`, `day ${own.standardDay}`)}</span>}
                          {own && ob && isLearner && <BucketBadge bucket={ob.bucket} days={ob.overdueDays} />}
                        </div>
                        {its.length > 0 && (
                          <ul className="its">
                            {its.map(i => {
                              const b = bucketOf(s, uid, i);
                              return (
                                <li key={i.id}>
                                  <Icon name={kindIcon[i.kind]} size={13} />
                                  <a href={itemLink(i)}>{L(i.title)}</a>
                                  <span className="muted small nowrap">{tt('標準', 'Due')} {c ? fmtDate(addDays(c.start, i.standardDay - 1), lang) : tt(`${i.standardDay}日目`, `day ${i.standardDay}`)}</span>
                                  {isLearner && <BucketBadge bucket={b.bucket} days={b.overdueDays} />}
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </div>
            ))}
          </li>
        ))}
      </ol>

      <section>
        <h2>{tt('全社の研修カリキュラム', 'Company training curriculum')}</h2>
        <DemoNote>{tt('F1 以外の研修は、科目構成のみを表示しています。', 'Trainings other than F1 show their subject structure only.')}</DemoNote>
        <table className="catalog-table">
          <thead><tr><th>{tt('研修', 'Training')}</th><th>{tt('対象', 'For')}</th><th>{tt('形式・期間', 'Format · length')}</th><th>{tt('科目', 'Subjects')}</th><th className="num">{tt('時間', 'Hours')}</th><th>{tt('状態', 'Status')}</th></tr></thead>
          <tbody>{CATALOG.map(tr => (
            <tr key={tr.id}>
              <td><b>{L(tr.name)}</b></td><td className="small">{L(tr.target)}</td><td className="small nowrap">{L(tr.format)}<br />{tt(`${tr.days}日間`, `${tr.days} days`)}</td>
              <td className="small">{tr.subjects.map(x => L(x.name)).join(' / ')}</td>
              <td className="num">{tr.subjects.reduce((a, x) => a + x.hours, 0)}</td>
              <td><Badge tone={tr.status === 'running' ? 'green' : tr.status === 'open' ? 'blue' : 'gray'}>{L(STATUS_LABEL[tr.status])}</Badge></td>
            </tr>
          ))}</tbody>
        </table>
        {isLearner && <a href="#/trainings" className="small">{tt('募集中の研修に応募する', 'Apply for open trainings')} →</a>}
      </section>
    </div>
  );
}

export function Learn({ materialId, chapterId }: { materialId: string; chapterId: string }) {
  const { state: s, actions } = useStore();
  const { t, L, tt, lang } = useT();
  const uid = s.sessionUserId;
  const m = s.materials.find(x => x.id === materialId);
  const v = m && latest(m);
  const ch = v?.chapters.find(c => c.id === chapterId);
  const item = s.items.find(i => i.materialId === materialId && i.chapterId === chapterId && i.kind === 'chapter');
  const p = item ? s.progress[uid]?.[item.id] : undefined;
  const [videoSec, setVideoSec] = useState(0);
  const [target, setTarget] = useState<string>('');
  const isLearner = userById(s, uid)?.role === 'learner';

  useEffect(() => { if (item && isLearner) actions.markChapterStarted(uid, item.id); }, [item?.id, uid]); // eslint-disable-line

  if (!m || !v || !ch) return <Empty>{t('common.notFound')}</Empty>;
  const idx = v.chapters.findIndex(c => c.id === chapterId);
  const prev = v.chapters[idx - 1], next = v.chapters[idx + 1];
  const mine = s.feedback.filter(f => f.userId === uid && f.materialId === materialId && f.chapterId === chapterId);
  const nextItem = s.items.find(i => s.progress[uid]?.[i.id]?.status !== 'done' && i.id !== item?.id);
  const cohort = cohortOf(s, uid);

  return (
    <div className="learn">
      <div className="stack">
        <nav className="crumbs"><a href="#/course">{t('nav.course')}</a> › {L(m.subject)} › {L(m.title)}</nav>
        <div className="row between gap wrap"><h1>{L(ch.title)}</h1>{isLearner && <BookmarkButton materialId={m.id} chapterId={ch.id} />}</div>
        <p className="muted small">{m.id} / v{v.version} / {t('learn.published')} {fmtDate(v.publishedAt, lang)}</p>
        {v.version > 1 && <div className="callout info">{t('learn.revised', { v: v.version, note: L(v.note) })}{p?.status === 'done' && p.version && p.version < v.version && <> {t('learn.keptDone', { v: p.version })}</>}</div>}
        {ch.elements.map(el => (
          <Element key={el.id} el={el} onVideoTime={setVideoSec} onAsk={() => setTarget(el.id)} />
        ))}
        {item && isLearner && (
          <div className="row gap wrap">
            {p?.status === 'done'
              ? <Badge tone="green">✓ {t('learn.done')} (v{p.version})</Badge>
              : <button onClick={() => actions.markChapterDone(uid, item.id)}>{t('learn.complete')}</button>}
          </div>
        )}
        {item && isLearner && p?.status === 'done' && nextItem && (
          <a className="next" href={itemLink(nextItem)}>
            <div><p className="eyebrow">{tt('次はこれ', 'Up next')}</p><h2>{L(nextItem.title)}</h2>
              <p className="muted small">{tt('標準の期限', 'Standard due')} {cohort ? fmtDate(addDays(cohort.start, nextItem.standardDay - 1), lang) : `day ${nextItem.standardDay}`}</p></div>
            <span className="btn">{tt('進む', 'Go')} →</span>
          </a>
        )}
        <div className="row between">
          {prev ? <a href={`#/learn/${m.id}/${prev.id}`}>← {L(prev.title)}</a> : <span />}
          {next && <a href={`#/learn/${m.id}/${next.id}`}>{L(next.title)} →</a>}
        </div>
      </div>
      <aside className="side">
        <Card title={<><span className="muted small">{L(m.subject)} ›</span> {L(m.title)}</>}>
          <ol className="outline">{v.chapters.map((c2, i) => {
            const it = s.items.find(x => x.materialId === m.id && x.chapterId === c2.id && x.kind === 'chapter') ?? s.items.find(x => x.materialId === m.id && x.chapterId === c2.id);
            const st = it ? s.progress[uid]?.[it.id]?.status : undefined;
            return (
              <li key={c2.id} className={c2.id === ch.id ? 'on' : ''}>
                <span className={`mark ${st === 'done' ? 'done' : st === 'in_progress' || st === 'awaiting_review' ? 'doing' : ''}`} aria-hidden>{st === 'done' ? '✓' : i + 1}</span>
                <a href={`#/learn/${m.id}/${c2.id}`}>{L(c2.title)}</a>
              </li>
            );
          })}</ol>
        </Card>
      {isLearner && (
        <>
          <FeedbackBox materialId={m.id} chapterId={ch.id} elements={ch.elements} videoSec={videoSec} target={target} setTarget={setTarget} />
          <Card title={t('fb.mine')}>
            {mine.length ? <ul className="list compact">{mine.map(f => (
              <li key={f.id} className="col">
                <span><Badge tone={f.kind === 'memo' ? 'gray' : f.kind === 'question' ? 'blue' : 'violet'}>{t(`fb.${f.kind}`)}</Badge> <b>{f.kind !== 'memo' && f.id}</b> <span className="muted small">v{f.version}{f.videoSec !== undefined && ` / ${fmtTime(f.videoSec)}`}</span></span>
                <span>{f.text}</span>
                {f.reply && <span className="reply">↳ {f.reply.text}</span>}
                {f.kind !== 'memo' && <span className="small"><Badge tone={f.status === 'reflected' ? 'green' : 'gray'}>{t(`fbs.${f.status}`)}{f.reflectedVersion && ` v${f.reflectedVersion}`}</Badge></span>}
              </li>))}</ul> : <Empty>{t('common.none')}</Empty>}
          </Card>
        </>
      )}
      </aside>
    </div>
  );
}

function Element({ el, onVideoTime, onAsk }: { el: ContentElement; onVideoTime: (s: number) => void; onAsk: () => void }) {
  const { state: s, actions } = useStore();
  const { t, L } = useT();
  const [open, setOpen] = useState(false);
  const rating = s.surveys.find(x => x.userId === s.sessionUserId && x.elementId === el.id)?.rating;
  return (
    <section className="element" id={el.id}>
      <div className="el-head"><span className="el-type">{t(`el.${el.type}`)}</span><h3>{L(el.title)}</h3><button className="ghost small" onClick={onAsk} title={t('fb.here')} aria-label={t('fb.here')}><Icon name="chat" size={14} /></button></div>
      {el.type === 'text' && L(el.body).split('\n').map((p, i) => <p key={i}>{p}</p>)}
      {el.type === 'video' && <VideoPlayer el={el} onTime={onVideoTime} />}
      {el.type === 'html' && el.html && <HtmlEmbed html={el.html} title={L(el.title)} />}
      {el.type === 'pdf' && (
        <div>
          <button className="ghost" onClick={() => setOpen(o => !o)}><Icon name="file" size={14} /> {open ? t('common.close') : t('el.openPdf')}</button>
          {open && <pre className="pdf">{L(el.body)}</pre>}
        </div>
      )}
      {el.type === 'link' && <a href={el.url} target="_blank" rel="noreferrer noopener">{el.url} ↗</a>}
      {el.type === 'test' && <a className="btn" href={`#/test/${el.refId}`}>{t('el.goTest')}</a>}
      {el.type === 'assignment' && <a className="btn" href={`#/assignment/${el.refId}`}>{t('el.goAssignment')}</a>}
      {el.type === 'survey' && (
        <div className="row gap wrap"><span>{L(el.body)}</span>
          {[1, 2, 3, 4, 5].map(n => <button key={n} className={rating === n ? '' : 'ghost'} onClick={() => actions.answerSurvey(el.id, n)} aria-pressed={rating === n}>{n}</button>)}
        </div>
      )}
    </section>
  );
}

function FeedbackBox({ materialId, chapterId, elements, videoSec, target, setTarget }: {
  materialId: string; chapterId: string; elements: ContentElement[]; videoSec: number; target: string; setTarget: (v: string) => void;
}) {
  const { actions } = useStore();
  const { t, L } = useT();
  const [kind, setKind] = useState<FeedbackKind>('question');
  const [text, setText] = useState('');
  const [sent, setSent] = useState('');
  const el = elements.find(e => e.id === target) ?? elements.find(e => e.type === 'video') ?? elements[0];
  const isVideo = el?.type === 'video';
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (target) ref.current?.focus(); }, [target]);
  const send = () => {
    if (!text.trim() || !el) return;
    actions.addFeedback({ kind, materialId, chapterId, elementId: el.id, videoSec: isVideo ? videoSec : undefined, text: text.trim() });
    setText('');
    setSent(t(`fb.sent.${kind}`));
  };
  return (
    <Card title={t('fb.title')}>
      <div className="seg" role="radiogroup">
        {(['memo', 'question', 'request'] as FeedbackKind[]).map(k => (
          <button key={k} role="radio" aria-checked={kind === k} className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{t(`fb.${k}`)}</button>
        ))}
      </div>
      <p className="muted small">{t(`fb.desc.${kind}`)}</p>
      <label className="field">{t('fb.position')}
        <select value={el?.id} onChange={e => setTarget(e.target.value)}>
          {elements.map(e => <option key={e.id} value={e.id}>{L(e.title)}</option>)}
        </select>
      </label>
      {isVideo && <p className="small">⏱ {t('fb.videoAt')} <b>{fmtTime(videoSec)}</b></p>}
      <textarea ref={ref} rows={3} value={text} onChange={e => setText(e.target.value)} placeholder={t(`fb.ph.${kind}`)} maxLength={600} />
      <button onClick={send} disabled={!text.trim()}>{t('fb.send')}</button>
      {sent && <p className="ok small" role="status">{sent}</p>}
    </Card>
  );
}

// ------------------------------------------------------------ test

export function TestPage({ testId }: { testId: string }) {
  const { state: s, actions } = useStore();
  const { t, L, tt, lang } = useT();
  const uid = s.sessionUserId;
  const test = s.tests.find(x => x.id === testId);
  const mine = s.attempts.filter(a => a.userId === uid && a.testId === testId);
  const active = mine.find(a => a.status === 'in_progress');
  const submitted = mine.filter(a => a.status === 'submitted');
  const best = bestAttempt(mine);
  const [showResult, setShowResult] = useState<string | null>(null);
  if (!test) return <Empty>{t('common.notFound')}</Empty>;
  const extra = ((s.kv.extraAttempts as Record<string, number> | undefined) ?? {})[uid] ?? 0;
  const left = test.maxAttempts + extra - submitted.length;
  const last = showResult ? s.attempts.find(a => a.id === showResult) : undefined;

  if (active) return <TestRunner attemptId={active.id} onDone={id => setShowResult(id)} />;

  return (
    <div className="stack narrow">
      <h1>{L(test.title)}</h1>
      <div className="grid3">
        <Stat label={t('test.pass')} value={`${test.passScore}`} sub={t('test.points')} />
        <Stat label={t('test.attemptsLeft')} value={`${left} / ${test.maxAttempts + extra}`} sub={t('test.noCountOnPause')} />
        <Stat label={t('test.limit')} value={fmtTime(test.timeLimitSec)} sub={t('test.limitSub')} />
      </div>
      {last && (
        <div className={`callout ${last.passed ? 'okbox' : 'warn'}`} role="status">
          <b>{t('test.result', { score: last.score ?? 0 })} — {last.passed ? t('test.passed') : t('test.failed')}</b>
          <ol className="explain">{test.questions.map((q, i) => (
            <li key={q.id}>{last.answers[i] === q.answer ? '✓' : '✗'} {L(q.text)} <span className="muted small">{L(q.explanation)}</span>
              {last.answers[i] !== q.answer && q.ref && <> <a className="small" href={`#/learn/${q.ref.materialId}/${q.ref.chapterId}`}>{tt('この章を復習', 'Review this chapter')} →</a></>}</li>
          ))}</ol>
        </div>
      )}
      <div className="row gap wrap">
        {left > 0 && !best?.passed && <button onClick={() => actions.startOrResume(testId)}>{submitted.length ? t('test.retake') : t('test.start')}</button>}
        {best?.passed && <Badge tone="green">✓ {t('test.passedBest', { score: best.score ?? 0 })}</Badge>}
        {left <= 0 && !best?.passed && <Badge tone="red">{t('test.noAttempts')}</Badge>}
      </div>
      <Card title={t('test.history')}>
        {submitted.length ? (
          <table><thead><tr><th>#</th><th>{t('test.submittedAt')}</th><th>{t('test.time')}</th><th>{t('test.score')}</th><th></th></tr></thead>
            <tbody>{submitted.map((a, i) => (
              <tr key={a.id}><td>{i + 1}</td><td>{fmtDateTime(a.submittedAt, lang)}</td><td>{fmtTime(a.elapsedSec)}</td><td>{a.score} {a.passed ? '✓' : ''}</td><td>{a.id === best?.id && <Badge tone="green">{t('test.adopted')}</Badge>}</td></tr>
            ))}</tbody></table>
        ) : <Empty>{t('test.noHistory')}</Empty>}
        <p className="muted small">{t('test.ruleBest')}</p>
      </Card>
    </div>
  );
}

function TestRunner({ attemptId, onDone }: { attemptId: string; onDone: (id: string) => void }) {
  const { state: s, actions } = useStore();
  const { t, L, tt } = useT();
  const [review, setReview] = useState(false);
  const a = s.attempts.find(x => x.id === attemptId)!;
  const test = s.tests.find(x => x.id === a.testId)!;
  const [elapsed, setElapsed] = useState(a.elapsedSec);
  const [resumed] = useState(() => a.elapsedSec > 0 || a.answers.some(x => x !== null));
  const elapsedRef = useRef(elapsed);
  elapsedRef.current = elapsed;
  // Time only runs while the test is on screen; saved every few seconds and on leave.
  useEffect(() => {
    const id = setInterval(() => setElapsed(e => e + 1), 1000);
    const save = setInterval(() => actions.saveAttempt(attemptId, { elapsedSec: elapsedRef.current }), 3000);
    return () => { clearInterval(id); clearInterval(save); actions.saveAttempt(attemptId, { elapsedSec: elapsedRef.current }); };
  }, [attemptId]); // eslint-disable-line
  const remaining = test.timeLimitSec - elapsed;
  useEffect(() => { if (remaining <= 0) { actions.submitAttempt(attemptId); onDone(attemptId); } }, [remaining <= 0]); // eslint-disable-line
  const q = test.questions[a.current];
  const answered = a.answers.filter(x => x !== null).length;
  const setAnswer = (i: number) => { const ans = [...a.answers]; ans[a.current] = i; actions.saveAttempt(attemptId, { answers: ans }); };
  const flags = a.flags ?? [];
  const flagged = flags.includes(a.current);
  const toggleFlag = () => actions.saveAttempt(attemptId, { flags: flagged ? flags.filter(f => f !== a.current) : [...flags, a.current] });
  const go = (i: number) => { setReview(false); actions.saveAttempt(attemptId, { current: i }); };
  const submit = () => { actions.submitAttempt(attemptId); onDone(attemptId); };
  return (
    <div className="stack narrow">
      <div className="row between wrap">
        <h1>{L(test.title)}</h1>
        <span className={`timer ${remaining < 60 ? 'red' : ''}`}>⏱ {fmtTime(Math.max(0, remaining))}</span>
      </div>
      {resumed && <div className="callout info">{t('test.resumed')}</div>}
      <div className="qnav">{test.questions.map((_, i) => (
        <button key={i} className={`${i === a.current ? 'on' : ''} ${a.answers[i] !== null ? 'answered' : ''} ${flags.includes(i) ? 'flagged' : ''}`} onClick={() => go(i)} aria-label={`Q${i + 1}`}>{i + 1}</button>
      ))}<span className="muted small qcount">{tt(`回答 ${answered}/${test.questions.length}`, `Answered ${answered}/${test.questions.length}`)}</span></div>
      <Card title={`Q${a.current + 1}. ${L(q.text)}`} actions={<button className={`ghost small ${flagged ? 'pressed' : ''}`} onClick={toggleFlag} aria-pressed={flagged}><Icon name="star" size={13} /> {tt('後で見直す', 'Review later')}</button>}>
        <div className="choices" role="radiogroup">
          {q.choices.map((c, i) => (
            <label key={i} className={`choice ${a.answers[a.current] === i ? 'on' : ''}`}>
              <input type="radio" name={q.id} checked={a.answers[a.current] === i} onChange={() => setAnswer(i)} /> {L(c)}
            </label>
          ))}
        </div>
      </Card>
      <div className="row between wrap gap">
        <button className="ghost" onClick={() => { location.hash = '#/home'; }}>{t('test.pause')}</button>
        <div className="row gap">
          {a.current > 0 && <button className="ghost" onClick={() => actions.saveAttempt(attemptId, { current: a.current - 1 })}>←</button>}
          {a.current < test.questions.length - 1
            ? <button onClick={() => actions.saveAttempt(attemptId, { current: a.current + 1 })}>{t('test.next')} →</button>
            : <button onClick={() => setReview(true)}>{tt('見直して提出', 'Review & submit')}</button>}
        </div>
      </div>
      {review && (
        <Modal title={tt('提出前の確認', 'Before you submit')} onClose={() => setReview(false)}>
          <table className="small"><tbody>{test.questions.map((qq, i) => (
            <tr key={qq.id}><td>Q{i + 1}</td><td>{L(qq.text)}</td>
              <td className="nowrap">{a.answers[i] === null ? <Badge tone="red">{tt('未回答', 'Blank')}</Badge> : <Badge tone="green">{tt('回答済み', 'Answered')}</Badge>} {flags.includes(i) && <Badge tone="amber">{tt('見直し', 'Flagged')}</Badge>}</td>
              <td><button className="ghost small" onClick={() => go(i)}>{tt('戻る', 'Go')}</button></td></tr>
          ))}</tbody></table>
          {answered < test.questions.length && <p className="warn-text small">{t('test.confirmUnanswered')}</p>}
          <div className="row gap"><button onClick={submit}>{t('test.submit')}</button><button className="ghost" onClick={() => setReview(false)}>{tt('続けて解く', 'Keep working')}</button></div>
          <p className="muted small">{tt('提出すると採点されます。回数は提出時に1回消費します。', 'Submitting scores the test and uses one attempt.')}</p>
        </Modal>
      )}
      <p className="muted small">{t('test.pauseHint')}</p>
    </div>
  );
}

// ------------------------------------------------------------ assignment

export function AssignmentPage({ assignmentId }: { assignmentId: string }) {
  const { state: s, actions } = useStore();
  const { t, L, tt, lang } = useT();
  const uid = s.sessionUserId;
  const mine = s.submissions.filter(x => x.userId === uid && x.assignmentId === assignmentId).sort((a, b) => b.revision - a.revision);
  const latestSub = mine[0];
  const canSubmit = !latestSub || latestSub.review.status === 'returned';
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const submit = (name: string, size: number) => {
    if (busy || !canSubmit) return;
    setBusy(true);
    actions.submitReport(assignmentId, name, size);
    setTimeout(() => setBusy(false), 800);
  };
  const onFile = (f?: File) => {
    setErr('');
    if (!f) return;
    if (f.type !== 'application/pdf' && !f.name.toLowerCase().endsWith('.pdf')) return setErr(t('as.onlyPdf'));
    if (f.size > 10 * 1024 * 1024) return setErr(t('as.tooBig'));
    submit(f.name, f.size);
  };

  return (
    <div className="stack narrow">
      <nav className="crumbs"><a href="#/learn/MAT-000123/ch2">{t('as.back')}</a></nav>
      <h1>{t('as.title')} <span className="muted small">F1-P01</span></h1>
      <p>{t('as.lead')}</p>
      <ul className="small muted"><li>{t('as.rule1')}</li><li>{t('as.rule2')}</li><li>{t('as.rule3')}</li></ul>

      {canSubmit ? (
        <Card title={latestSub ? t('as.resubmit') : t('as.submit')}>
          {latestSub?.review.status === 'returned' && <div className="callout warn">{t('as.returned')}：{latestSub.review.comment}</div>}
          <div className="row gap wrap">
            <button onClick={() => submit(`connectivity_report_v${mine.length + 1}.pdf`, 214_000 + mine.length * 9000)} disabled={busy}>
              {t('as.sample', { n: mine.length + 1 })}
            </button>
            <button className="ghost" onClick={() => fileRef.current?.click()} disabled={busy}>{t('as.choose')}</button>
            <input ref={fileRef} type="file" accept="application/pdf,.pdf" hidden onChange={e => onFile(e.target.files?.[0])} />
          </div>
          {err && <p className="err" role="alert">{err}</p>}
          <DemoNote title={tt('AIが止まったときの動き', 'When the AI is down')}><label className="row gap small"><input type="checkbox" checked={s.aiFailNext} onChange={e => actions.setAiFailNext(e.target.checked)} /> {t('as.failNext')}</label></DemoNote>
        </Card>
      ) : (
        <div className={`callout ${latestSub.review.status === 'approved' ? 'okbox' : 'info'}`}>
          {latestSub.review.status === 'approved' ? t('as.approved') : t('as.waiting')}
        </div>
      )}

      {mine.map(x => (
        <Card key={x.id} title={<>{x.id} <span className="muted small">{t('as.rev', { n: x.revision })} / {x.fileName}</span></>}
          actions={<Badge tone={x.review.status === 'approved' ? 'green' : x.review.status === 'returned' ? 'amber' : 'blue'}>{t(`rv.${x.review.status}`)}</Badge>}>
          <AiPanel ai={x.ai} />
          {x.review.at && <p className="small"><b>{t('as.instructor')}</b>：{L(userById(s, x.review.by ?? '')?.name)} / {fmtDateTime(x.review.at, lang)}{x.review.comment && ` / ${x.review.comment}`}</p>}
          <p className="muted small">{t('as.submittedAt')} {fmtDateTime(x.submittedAt, lang)}</p>
        </Card>
      ))}
    </div>
  );
}

export function AiPanel({ ai }: { ai: import('../types').AiReview }) {
  const { t, L, tt } = useT();
  if (ai.status === 'running') return <div className="ai running" role="status"><span className="spinner" /> {t('ai.running')}</div>;
  if (ai.status === 'failed') return <div className="ai failed">{t('ai.failed')}</div>;
  return (
    <div className="ai">
      <div className="row gap"><GradeBadge grade={ai.grade} /><div><b>{t('ai.grade')} {ai.grade}</b> <span className="muted">({ai.percent}%)</span><div className="muted small">{t('ai.scale')}</div></div></div>
      {ai.rubric && (
        <table className="rubric">
          <tbody>{ai.rubric.map(r => (
            <tr key={r.key} className={r.percent < 70 ? 'low' : ''}>
              <th scope="row">{L(r.name)}</th>
              <td className="rb-bar"><span className="bar"><span className={`bar-fill ${r.percent < 70 ? 'warn' : ''}`} style={{ width: `${r.percent}%` }} /></span></td>
              <td className="num">{r.percent}</td>
              <td className="small">{L(r.note)}<span className="muted"> — {tt('根拠', 'evidence')}: {L(r.evidence)}</span></td>
            </tr>
          ))}</tbody>
        </table>
      )}
      <p><b>{t('ai.good')}</b> {L(ai.good)}</p>
      <p><b>{t('ai.improve')}</b> {L(ai.improve)}</p>
      <p className="muted small">{t('ai.note')}</p>
      <DemoNote>{tt('AIはデモ用の固定回答です（1回目 B 72%、再提出 A 88%）。', 'The AI gives fixed demo answers (1st: B 72%, resubmission: A 88%).')}</DemoNote>
    </div>
  );
}

export function ExtraPage({ id }: { id: string }) {
  const { state: s, actions } = useStore();
  const { t, L, lang } = useT();
  const x = s.extras.find(e => e.id === id && e.userId === s.sessionUserId);
  if (!x) return <Empty>{t('common.notFound')}</Empty>;
  return (
    <div className="stack narrow">
      <p className="eyebrow">{t('extra.eyebrow')}</p>
      <h1>{L(x.title)}</h1>
      <p className="muted">{t('common.due')} {fmtDate(x.due, lang)} / {t('extra.assignedBy', { name: L(userById(s, x.assignedBy)?.name) })}</p>
      <div className="callout info">{t('extra.note')}</div>
      <HtmlEmbed html={DRILL.html} title={L(x.title)} height={260} />
      <p><a href="#/learn/MAT-000123/ch2">{t('extra.backToChapter')}</a></p>
      {x.status === 'done' ? <Badge tone="green">✓ {t('extra.done')}</Badge> : <button onClick={() => actions.completeExtra(x.id)}>{t('extra.complete')}</button>}
    </div>
  );
}

export function History() {
  const { state: s } = useStore();
  const { t, L } = useT();
  const uid = s.sessionUserId;
  return (
    <div className="stack">
      <h1>{t('nav.history')}</h1>
      <Card title={t('hist.items')}>
        <table><thead><tr><th>{t('hist.item')}</th><th>{t('hist.status')}</th><th>{t('hist.version')}</th><th>{t('hist.day')}</th></tr></thead>
          <tbody>{s.items.map(i => {
            const b = bucketOf(s, uid, i);
            return <tr key={i.id}><td>{L(i.title)}</td><td><BucketBadge bucket={b.bucket} days={b.overdueDays} /></td><td>{b.p.version ? `v${b.p.version}` : ''}</td><td>{b.p.doneDay ?? ''}</td></tr>;
          })}</tbody></table>
        <p className="muted small">{t('hist.note')}</p>
      </Card>
    </div>
  );
}
