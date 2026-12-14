import { useState } from 'react';
import { useKV, useStore } from '../store';
import { useT } from '../i18n';
import { addDays, bucketOf, canSeeLearner, cohortOf, daysBetween, fmtDate, fmtDateTime, learners, userById } from '../logic';
import { ALERT, alertsFor, bestScore, lastGrade, notesKey, paceOf, threadKey, type AlertKind, type Msg } from '../analytics';
import { Badge, Bar, BucketBadge, Card, Empty, FilterNote, GradeBadge, PageHead, Stat } from '../components/ui';
import { q, to } from '../nav';
import { seedThread, Thread } from '../components/thread';
import { Icon } from '../components/icons';
import { ProgressChart } from './hub-learner';
import { toast } from '../toast';
import type { AiGrade, L, State } from '../types';

const x = (ja: string, en: string): L => ({ ja, en });
/** Where an alert points: the item, the test history or the report under review. */
export function alertHref(s: State, a: { uid: string; kind: AlertKind; detail: string }, instructor: boolean): string {
  if (a.kind === 'late') return to(`/learner/${a.uid}`, { at: `it-${a.detail}` });
  if (a.kind === 'lowScore') return to(`/learner/${a.uid}`, { at: 'tests' });
  if ((a.kind === 'lowGrade' || a.kind === 'returned') && instructor) {
    const sub = s.submissions.filter(z => z.userId === a.uid).sort((x1, x2) => x2.revision - x1.revision)[0];
    return sub ? to('/reviews', { sub: sub.id }) : to(`/learner/${a.uid}`, {});
  }
  return to(`/learner/${a.uid}`, { at: 'items' });
}
const mineOf = (s: State, me: string) => learners(s).filter(u => s.instructorOf[u.id] === me).map(u => u.id);
const ALERT_LABEL: Record<AlertKind, L> = {
  late: x('遅れ', 'Late'), stalled: x('止まっている', 'Stalled'), lowScore: x('テスト6割未満', 'Test below 60%'), lowGrade: x('報告書の評価が低い', 'Low report grade'), returned: x('差し戻し中', 'Returned'),
};

// ================================================================ instructor home

export function TeachHome() {
  const { state: s } = useStore();
  const { L, tt, lang } = useT();
  const me = s.sessionUserId;
  const mine = mineOf(s, me);
  const pending = s.submissions.filter(x2 => mine.includes(x2.userId) && x2.review.status === 'pending')
    .map(x2 => ({ x: x2, wait: Math.max(0, daysBetween(x2.submittedAt, s.today)) })).sort((a, b) => b.wait - a.wait);
  const alerts = alertsFor(s, mine);
  const voices = s.feedback.filter(f => mine.includes(f.userId) && f.status === 'open');
  const threads = mine.map(id => ({ id, last: ((s.kv[threadKey(id)] as Msg[] | undefined) ?? seedThread(id, me)).slice(-1)[0] })).filter(t => t.last && t.last.by === t.id);
  const [board] = useKV<BoardCard[]>(BOARD_KEY, SEED_BOARD);
  const toReview = board.filter(c => c.stage === 'review' && c.reviewers.some(r => r.id === me && !r.done));
  const alertUsers = new Set(alerts.map(a => a.uid));
  if (!mine.length) return (
    <div className="stack"><PageHead title={tt('講師ホーム', 'Instructor home')} route="/teach" /><Empty>{tt('F1 の担当受講生はいません（他研修の担当）。', 'You have no F1 learners (other trainings).')}</Empty></div>
  );
  return (
    <div className="stack">
      <PageHead title={tt('講師ホーム', 'Instructor home')} route="/teach" lead={L(userById(s, me)?.groupLabel)} />
      <div className="grid4">
        <Stat label={tt('承認待ち', 'Awaiting review')} value={pending.length} sub={pending.length ? tt(`最長 ${pending[0].wait}日待ち`, `Longest ${pending[0].wait} d`) : tt('なし', 'None')} tone={pending.some(p => p.wait >= 2) ? 'warn' : ''} href="#/reviews" />
        <Stat label={tt('声をかけたい受講生', 'Need a word')} value={alertUsers.size} sub={tt(`担当 ${mine.length}名中`, `of ${mine.length}`)} tone={alertUsers.size ? 'warn' : ''} href={to('/grades', { f: 'alert', at: 'by-learner' })} />
        <Stat label={tt('未対応の質問・コメント', 'Open questions & comments')} value={voices.length + threads.length} href={to('/teach', { at: 'voices' })} />
        <Stat label={tt('教材レビューの依頼', 'Content to review')} value={toReview.length} href="#/draft-review" />
      </div>

      <Card title={tt('承認待ち', 'Awaiting review')} actions={<a className="small" href="#/reviews">{tt('承認画面へ', 'Open reviews')} →</a>}>
        {pending.length ? <table className="tight"><thead><tr><th>{tt('受講生', 'Learner')}</th><th>{tt('提出', 'Submission')}</th><th>AI</th><th>{tt('待ち', 'Waiting')}</th></tr></thead>
          <tbody>{pending.slice(0, 6).map(({ x: sub, wait }) => <tr key={sub.id}><td><a href={`#/learner/${sub.userId}`}>{L(userById(s, sub.userId)?.name)}</a></td><td className="small"><a className="cell-link" href={to('/reviews', { sub: sub.id })}>{sub.id} ／ {tt(`第${sub.revision}版`, `rev ${sub.revision}`)}</a></td><td><GradeBadge grade={sub.ai.grade} /></td><td>{wait >= 2 ? <Badge tone="red">{tt(`${wait}日`, `${wait} d`)}</Badge> : <span className="small">{tt(`${wait}日`, `${wait} d`)}</span>}</td></tr>)}</tbody></table>
          : <Empty>{tt('承認待ちはありません。', 'Nothing to review.')}</Empty>}
      </Card>

      <div className="grid2">
        <Card title={tt('声をかけたい受講生', 'Learners who need a word')} actions={<a className="small" href="#/grades">{tt('成績・進捗', 'Scores & progress')} →</a>}>
          {alerts.length > 0 && <div className="al-sum">{(Object.keys(ALERT_LABEL) as AlertKind[]).map(k => { const n = alerts.filter(a => a.kind === k).length; return n ? <a key={k} href={to('/grades', { f: `alert:${k}`, at: 'by-learner' })}>{L(ALERT_LABEL[k])} <b>{n}</b></a> : null; })}</div>}
          {alerts.length ? <ul className="alerts">{[...alertUsers].slice(0, 8).map(uid => (
            <li key={uid}><a href={`#/learner/${uid}`}><b>{L(userById(s, uid)?.name)}</b></a>
              <span className="al-tags">{alerts.filter(a => a.uid === uid).map((a, k) => <a key={k} href={alertHref(s, a, true)}><Badge tone={a.kind === 'late' || a.kind === 'lowScore' ? 'red' : 'amber'}>{L(ALERT_LABEL[a.kind])}{a.days ? ` ${a.days}${tt('日', 'd')}` : ''}</Badge></a>)}</span></li>
          ))}</ul> : <Empty>{tt('気になる受講生はいません。', 'Nobody needs attention.')}</Empty>}
          {alertUsers.size > 8 && <a className="small" href={to('/grades', { f: 'alert', at: 'by-learner' })}>{tt(`ほか ${alertUsers.size - 8} 名を見る`, `${alertUsers.size - 8} more`)} →</a>}
        </Card>
        <Card id="voices" title={tt('受講生の声', 'From learners')} actions={<a className="small" href="#/questions">{tt('質問一覧', 'Questions')} →</a>}>
          {voices.length + threads.length ? <ul className="list">
            {threads.map(t => <li key={t.id}><a href={`#/learner/${t.id}`}><Badge tone="blue">{tt('コメント', 'Comment')}</Badge> <b>{L(userById(s, t.id)?.name)}</b> {t.last!.text.slice(0, 40)}</a><span className="muted small">{fmtDateTime(t.last!.at, lang)}</span></li>)}
            {voices.map(f => <li key={f.id}><a href={to('/questions', { at: `q-${f.id}` })}><Badge>{f.kind === 'question' ? tt('質問', 'Question') : f.kind === 'request' ? tt('修正依頼', 'Request') : tt('メモ', 'Memo')}</Badge> <b>{L(userById(s, f.userId)?.name)}</b> {f.text.slice(0, 40)}</a><span className="muted small">{fmtDateTime(f.createdAt, lang)}</span></li>)}
          </ul> : <Empty>{tt('未対応のものはありません。', 'Nothing open.')}</Empty>}
        </Card>
      </div>

      {toReview.length > 0 && <Card title={tt('開発中の教材：レビュー依頼', 'Content in development: review requests')} actions={<a className="small" href="#/draft-review">{tt('レビューする', 'Review')} →</a>}>
        <ul className="list">{toReview.map(c => <li key={c.id}><span><Badge>{c.training}</Badge> {L(c.title)}</span><span className="muted small">{tt('期限', 'Due')} {fmtDate(c.due, lang)}</span></li>)}</ul>
      </Card>}
    </div>
  );
}

// ================================================================ scores & progress (instructor: named; developer: anonymous)

export function Grades() {
  const { state: s } = useStore();
  const { L, tt } = useT();
  const me = userById(s, s.sessionUserId)!;
  const named = me.role === 'instructor';
  const [cohortState, setCohort] = useState('C2701');
  const cohort = q('c') || cohortState;
  const f = q('f');
  const ids = named ? mineOf(s, me.id).filter(id => userById(s, id)?.cohortId === cohort) : learners(s, cohort).map(u => u.id);
  const [sort, setSort] = useState<'diff' | 'score' | 'name'>('diff');
  const rows = ids.map((id, k) => {
    const p = paceOf(s, id); const g = lastGrade(s, id);
    return { id, k, p, best: bestScore(s, id), tries: s.attempts.filter(a => a.userId === id && a.status === 'submitted').length, g, alerts: alertsFor(s, [id]) };
  });
  const go = (filter: string) => { location.hash = to('/grades', { c: cohort, f: filter, at: 'by-learner' }); };
  const keep = (r: typeof rows[0]): boolean => {
    if (!f) return true;
    const [k, v] = f.split(':');
    if (k === 'alert') return v ? r.alerts.some(a => a.kind === v) : r.alerts.length > 0;
    if (k === 'behind') return r.p.diff < 0;
    if (k === 'landing') return r.p.landing < r.p.total;
    if (k === 'tested') return r.best !== undefined;
    if (k === 'score') { const [lo, hi] = v.split('-').map(Number); return r.best !== undefined && r.best >= lo && r.best <= hi; }
    if (k === 'grade') return r.g.grade === v;
    if (k === 'late') return bucketOf(s, r.id, s.items.find(i => i.id === v)!).bucket === 'overdue';
    if (k === 'todo') return bucketOf(s, r.id, s.items.find(i => i.id === v)!).bucket !== 'done';
    return true;
  };
  const fLabel = (): string => {
    const [k, v] = f.split(':');
    const item = (id: string) => L(s.items.find(i => i.id === id)?.title);
    return k === 'alert' ? (v ? tt(`アラート：${L(ALERT_LABEL[v as AlertKind])}`, `Alert: ${L(ALERT_LABEL[v as AlertKind])}`) : tt('アラートのある人', 'People with alerts'))
      : k === 'behind' ? tt('計画より遅れている人', 'Behind plan') : k === 'landing' ? tt('今のペースでは期末に終わらない人', 'Will not finish at current pace')
      : k === 'tested' ? tt('テストを受けた人', 'Tested') : k === 'score' ? tt(`テスト最高点 ${v}`, `Best score ${v}`)
      : k === 'grade' ? tt(`報告書のAI評価 ${v}`, `Report AI grade ${v}`) : k === 'late' ? tt(`「${item(v)}」が遅れている人`, `Late on "${item(v)}"`)
      : k === 'todo' ? tt(`「${item(v)}」が未完了の人`, `Not done "${item(v)}"`) : f;
  };
  rows.sort((a, b) => sort === 'diff' ? a.p.diff - b.p.diff : sort === 'score' ? (a.best ?? -1) - (b.best ?? -1) : a.id.localeCompare(b.id));
  const scored = rows.filter(r => r.best !== undefined);
  const hist = [[0, 59], [60, 69], [70, 79], [80, 89], [90, 100]].map(([lo, hi]) => ({ lo, hi, n: scored.filter(r => r.best! >= lo && r.best! <= hi).length }));
  const grades: AiGrade[] = ['S', 'A', 'B', 'C', 'E'];
  const gcount = grades.map(g => rows.filter(r => r.g.grade === g).length);
  const avg = (f: (r: typeof rows[0]) => number) => rows.length ? Math.round((rows.reduce((t, r) => t + f(r), 0) / rows.length) * 10) / 10 : 0;
  const day = rows[0]?.p.day ?? 0;
  return (
    <div className="stack">
      <PageHead title={tt('成績・進捗', 'Scores & progress')} route="/grades"
        lead={named ? tt('担当受講生の全体と個人。行を押すと個人の詳細が開きます。', 'Your learners as a group and one by one. Click a row for details.') : tt('教材の改善に使う集計です。個人名は表示しません。', 'Aggregates for improving content. Names are hidden.')}
        actions={<select value={cohort} onChange={e => { setCohort(e.target.value); if (q('c')) location.hash = to('/grades', { f }); }} aria-label={tt('開講回', 'Cohort')}>{s.cohorts.map(c => <option key={c.id} value={c.id}>{L(c.name)}</option>)}</select>} />
      {!ids.length ? <Empty>{tt('この開講回に担当受講生はいません。', 'No learners of yours in this cohort.')}</Empty> : day <= 0 ? <Empty>{tt('開講前です。', 'Not started yet.')}</Empty> : <>
        <div className="grid4">
          <Stat label={tt('平均進捗（実績／計画）', 'Avg progress (actual / plan)')} value={`${avg(r => r.p.done)} / ${rows[0].p.plan}`} sub={tt(`${day}日目・遅れている人 ${rows.filter(r => r.p.diff < 0).length}名`, `Day ${day} · ${rows.filter(r => r.p.diff < 0).length} behind`)} href={to('/grades', { c: cohort, f: 'behind', at: 'by-learner' })} />
          <Stat label={tt('期末の修了見込み', 'Expected to finish on time')} value={`${rows.filter(r => r.p.landing >= r.p.total).length} / ${rows.length}`} sub={tt('今のペースが続いた場合', 'At current pace')} href={to('/grades', { c: cohort, f: 'landing', at: 'by-learner' })} />
          <Stat label={tt('テスト平均（最高点）', 'Test average (best)')} value={scored.length ? Math.round(scored.reduce((t, r) => t + r.best!, 0) / scored.length) : '—'} sub={tt(`受験 ${scored.length}名`, `${scored.length} tested`)} href={to('/grades', { c: cohort, f: 'tested', at: 'by-learner' })} />
          <Stat label={tt('声をかけたい人', 'Need a word')} value={rows.filter(r => r.alerts.length).length} tone="warn" href={to('/grades', { c: cohort, f: 'alert', at: 'by-learner' })} />
        </div>
        <div className="grid2">
          <Card title={tt('テスト最高点の分布', 'Best test score distribution')}>
            <div className="hist">{hist.map(h => <div key={h.lo} className={`h-col ${h.n ? 'drill' : ''} ${f === `score:${h.lo}-${h.hi}` ? 'on' : ''}`} role={h.n ? 'button' : undefined} tabIndex={h.n ? 0 : -1} onClick={() => h.n && go(`score:${h.lo}-${h.hi}`)} onKeyDown={e => h.n && e.key === 'Enter' && go(`score:${h.lo}-${h.hi}`)} title={tt(`${h.lo}–${h.hi}点：${h.n}名（押すと一覧に絞り込み）`, `${h.lo}–${h.hi}: ${h.n} (click to filter)`)}><span className="h-n">{h.n}</span><span className={`h-bar ${h.lo < 60 ? 'low' : ''}`} style={{ height: `${(h.n / Math.max(1, ...hist.map(z => z.n))) * 100}%` }} /><span className="h-l">{h.lo}{h.hi === 100 ? '+' : `–${h.hi}`}</span></div>)}</div>
            <p className="muted small">{tt(`合格は70点。赤は不合格帯。${ALERT.lowScore}点（6割）未満はアラート。棒を押すとその点数帯の人に絞り込みます。`, `Pass mark 70; red = below pass. Under ${ALERT.lowScore} raises an alert. Click a bar to filter.`)}</p>
          </Card>
          <Card title={tt('報告書のAI評価', 'Report AI grades')}>
            <ul className="gdist">{grades.map((g, k) => <li key={g} className={`${gcount[k] ? 'drill' : ''} ${f === `grade:${g}` ? 'on' : ''}`} role={gcount[k] ? 'button' : undefined} tabIndex={gcount[k] ? 0 : -1} onClick={() => gcount[k] && go(`grade:${g}`)} onKeyDown={e => gcount[k] && e.key === 'Enter' && go(`grade:${g}`)}><GradeBadge grade={g} /><Bar value={gcount[k]} max={Math.max(1, ...gcount)} /><span className="num">{gcount[k]}</span></li>)}</ul>
          </Card>
        </div>
        <Card title={tt('項目ごとの到達', 'By item')}>
          <table className="tight"><thead><tr><th>{tt('項目', 'Item')}</th><th className="num">{tt('標準日', 'Std day')}</th><th>{tt('完了率', 'Done')}</th><th className="num">{tt('遅れ', 'Late')}</th></tr></thead>
            <tbody>{s.items.map(i => { const b = ids.map(id => bucketOf(s, id, i).bucket); const done = b.filter(z => z === 'done').length; const late = b.filter(z => z === 'overdue').length; return (
              <tr key={i.id}><td>{L(i.title)}</td><td className="num">{i.standardDay}</td><td><button className="cell-link row gap" title={tt('未完了の人を見る', 'Show who has not finished')} onClick={() => go(`todo:${i.id}`)}><Bar value={done} max={ids.length} /><span className="small num">{done}/{ids.length}</span></button></td><td className="num">{late ? <><button className="cell-link" onClick={() => go(`late:${i.id}`)}><Badge tone="red">{late}</Badge></button>{named && <a className="tiny" href={to('/ops', { item: i.id, b: 'overdue' })} title={tt('遅れている人に追加学習を出す', 'Assign extra learning')}> {tt('追加学習', 'Assign')}</a>}</> : 0}</td></tr>); })}</tbody></table>
        </Card>
        <Card id="by-learner" title={named ? tt('受講生ごと', 'By learner') : tt('受講生ごと（匿名）', 'By learner (anonymous)')} actions={<select value={sort} onChange={e => setSort(e.target.value as typeof sort)} aria-label="sort">
          <option value="diff">{tt('遅れている順', 'Most behind')}</option><option value="score">{tt('点数が低い順', 'Lowest score')}</option><option value="name">{tt('番号順', 'By ID')}</option></select>}>
          {f && <FilterNote label={<>{fLabel()} — <b>{rows.filter(keep).length}</b>{tt('名', '')}</>} onClear={() => { location.hash = to('/grades', { c: q('c') }); }} />}
          <div className="scroll"><table className="tight learners-t"><thead><tr><th>{tt('受講生', 'Learner')}</th><th>{tt('進捗 実績/計画', 'Done / plan')}</th><th className="num">{tt('差', 'Diff')}</th><th className="num">{tt('着地', 'Landing')}</th><th className="num">{tt('テスト', 'Test')}</th><th className="num">{tt('回数', 'Tries')}</th><th>AI</th><th>{tt('気になる点', 'Flags')}</th></tr></thead>
            <tbody>{rows.filter(keep).map(r => (
              <tr key={r.id} className={named ? 'click' : ''} onClick={() => { if (named) location.hash = `#/learner/${r.id}`; }}>
                <td className="nowrap">{named ? <><b>{L(userById(s, r.id)?.name)}</b> <span className="muted small">{r.id}</span></> : tt(`受講生 #${r.k + 1}`, `Learner #${r.k + 1}`)}</td>
                <td><span className="small num">{r.p.done}/{r.p.plan}</span> <Bar value={r.p.done} max={r.p.total} tone={r.p.diff < 0 ? 'warn' : 'accent'} /></td>
                <td className={`num ${r.p.diff < 0 ? 'neg' : ''}`}>{r.p.diff > 0 ? '+' : ''}{r.p.diff}</td>
                <td className="num">{r.p.landing}/{r.p.total}</td>
                <td className="num">{r.best ?? '—'}</td><td className="num">{r.tries || '—'}</td>
                <td><GradeBadge grade={r.g.grade} /></td>
                <td>{r.alerts.map((a, k) => <Badge key={k} tone={a.kind === 'late' || a.kind === 'lowScore' ? 'red' : 'amber'}>{L(ALERT_LABEL[a.kind])}</Badge>)}</td>
              </tr>
            ))}</tbody></table></div>
        </Card>
      </>}
    </div>
  );
}

// ================================================================ one learner (instructor)

export function LearnerDetail({ id }: { id: string }) {
  const { state: s } = useStore();
  const { L, tt, lang } = useT();
  const me = s.sessionUserId;
  const u = userById(s, id);
  if (!u || !canSeeLearner(s, me, id)) return <div className="stack narrow"><h1><Icon name="lock" /> {tt('表示できません', 'Not available')}</h1><p>{tt('担当していない受講生の記録は見られません。', 'You cannot see learners you do not teach.')}</p></div>;
  const c = cohortOf(s, id)!;
  const p = paceOf(s, id);
  const tries = s.attempts.filter(a => a.userId === id && a.status === 'submitted');
  const subs = s.submissions.filter(z => z.userId === id).sort((a, b) => b.revision - a.revision);
  const alerts = alertsFor(s, [id]);
  return (
    <div className="stack">
      <PageHead title={<>{L(u.name)} <span className="muted small">{id}</span></>} route="/learner" lead={`${L(c.name)} ／ ${L(u.title)}${u.dept ? ` ／ ${L(u.dept)}` : ''}`} actions={<a className="btn ghost small" href="#/grades">← {tt('一覧', 'List')}</a>} />
      {alerts.length > 0 && <div className="callout warn row gap wrap">{alerts.map((a, k) => <a key={k} href={alertHref(s, a, userById(s, me)?.role === 'instructor')}><Badge tone="red">{L(ALERT_LABEL[a.kind])}{a.days ? ` ${a.days}${tt('日', 'd')}` : ''}{a.kind === 'late' ? `：${L(s.items.find(i => i.id === a.detail)?.title)}` : ''}</Badge></a>)}</div>}
      <div className="grid4">
        <Stat label={tt('進捗 実績／計画', 'Done / plan')} value={`${p.done} / ${p.plan}`} sub={p.diff < 0 ? tt(`${-p.diff} 項目の遅れ`, `${-p.diff} behind`) : tt('計画どおり', 'On plan')} tone={p.diff < 0 ? 'warn' : ''} href={to(`/learner/${id}`, { at: 'items' })} />
        <Stat label={tt('着地予想', 'Landing')} value={`${p.landing} / ${p.total}`} sub={p.finishDay ? tt(`修了見込み ${fmtDate(addDays(c.start, p.finishDay - 1), lang)}`, `Finish ~${fmtDate(addDays(c.start, p.finishDay - 1), lang)}`) : ''} href={to(`/learner/${id}`, { at: 'chart' })} />
        <Stat label={tt('テスト最高点', 'Best test')} value={bestScore(s, id) ?? '—'} sub={tt(`${tries.length} 回受験`, `${tries.length} attempt(s)`)} href={to(`/learner/${id}`, { at: 'tests' })} />
        <Stat label={tt('報告書', 'Report')} value={<GradeBadge grade={lastGrade(s, id).grade} /> } sub={subs[0] ? tt(`第${subs[0].revision}版 ／ ${subs[0].review.status === 'approved' ? '承認済み' : subs[0].review.status === 'returned' ? '差し戻し' : '承認待ち'}`, `rev ${subs[0].revision} / ${subs[0].review.status}`) : tt('未提出', 'Not submitted')} href={subs[0] && userById(s, me)?.role === 'instructor' ? to('/reviews', { sub: subs[0].id }) : undefined} />
      </div>
      <Card id="chart" title={tt('進捗の予実', 'Progress vs plan')}><ProgressChart uid={id} height={200} /></Card>
      <div className="grid2">
        <Card id="items" title={tt('項目ごと', 'By item')}>
          <table className="tight"><thead><tr><th>{tt('項目', 'Item')}</th><th>{tt('予定', 'Plan')}</th><th>{tt('状況', 'Status')}</th><th>{tt('完了', 'Done')}</th></tr></thead>
            <tbody>{s.items.map(i => { const b = bucketOf(s, id, i); const pr = s.progress[id]?.[i.id]; return (
              <tr key={i.id} id={`it-${i.id}`}><td className="small">{L(i.title)}</td><td className="small nowrap">{fmtDate(addDays(c.start, i.standardDay - 1), lang)}</td><td><BucketBadge bucket={b.bucket} days={b.overdueDays} /></td>
                <td className="small nowrap">{pr?.doneDay ? <>{fmtDate(addDays(c.start, pr.doneDay - 1), lang)}{pr.doneDay > i.standardDay && <span className="neg"> +{pr.doneDay - i.standardDay}</span>}</> : ''}</td></tr>); })}</tbody></table>
        </Card>
        <div className="stack">
          <Card id="tests" title={tt('テストの履歴', 'Test attempts')}>
            {tries.length ? <ul className="list compact">{tries.map(a => <li key={a.id}><span>{fmtDateTime(a.submittedAt, lang)}</span><span><b>{a.score}</b> {a.passed ? <Badge tone="green">{tt('合格', 'Pass')}</Badge> : <Badge tone="red">{tt('不合格', 'Fail')}</Badge>}</span></li>)}</ul> : <Empty>{tt('未受験', 'No attempts')}</Empty>}
          </Card>
          <Card title={tt('受講生とのやりとり', 'With the learner')}><Thread learnerId={id} /></Card>
          <SharedNotes learnerId={id} />
        </div>
      </div>
    </div>
  );
}

/** Notes shared between instructors only. Never shown to the learner. */
function SharedNotes({ learnerId }: { learnerId: string }) {
  const { state: s } = useStore();
  const { L, tt, lang } = useT();
  const seed: Msg[] = learnerId === 'L001' ? [{ by: 'T02', at: '2027-01-27T17:00:00', text: 'B班でも ping -c の質問が3件。動画の補足を教材開発に依頼済みです。' }] : [];
  const [notes, setNotes] = useKV<Msg[]>(notesKey(learnerId), seed);
  const [text, setText] = useState('');
  return (
    <Card title={<><Icon name="lock" size={14} /> {tt('講師間の共有メモ', 'Instructor notes')}</>} className="inotes">
      <p className="muted small">{tt('講師どうしだけで共有されます。受講生には表示されません。', 'Shared among instructors only; never shown to the learner.')}</p>
      {notes.length ? <ul className="msgs">{notes.map((m, i) => <li key={i}><span className="m-by">{L(userById(s, m.by)?.name)} <span className="muted tiny">{fmtDateTime(m.at, lang)}</span></span><span className="m-text">{m.text}</span></li>)}</ul> : null}
      <div className="row gap">
        <input className="grow" value={text} onChange={e => setText(e.target.value)} placeholder={tt('引き継ぎ・気づき', 'Hand-over or observation')} aria-label={tt('共有メモ', 'Note')} />
        <button className="ghost" disabled={!text.trim()} onClick={() => { setNotes([...notes, { by: s.sessionUserId, at: new Date().toISOString(), text: text.trim() }]); setText(''); toast(x('共有メモを残しました', 'Note added')); }}>{tt('残す', 'Add')}</button>
      </div>
    </Card>
  );
}

// ================================================================ content in development: board (developer) & review (instructor)

export type Stage = 'request' | 'writing' | 'review' | 'approved' | 'published';
export interface BoardComment { by: string; at: string; para: number; text: string; resolved?: boolean }
export interface BoardCard {
  id: string; training: string; title: L; stage: Stage; due: string; link?: string;
  reviewers: { id: string; done: boolean; since: string }[]; paras: L[]; comments: BoardComment[];
}
export const BOARD_KEY = 'board';
/** Final approver for publishing (decided: the development lead). */
export const DEV_LEAD = 'D01';
export const SEED_BOARD: BoardCard[] = [
  { id: 'B-01', training: 'F2', title: x('仮想ネットワーク 第1章「サブネットの考え方」', 'Virtual networks ch.1: thinking in subnets'), stage: 'review', due: '2027-02-05',
    reviewers: [{ id: 'T01', done: false, since: '2027-01-28' }, { id: 'T02', done: true, since: '2027-01-28' }],
    paras: [x('サブネットは、ひとつのネットワークを用途ごとに区切ったものです。', 'A subnet divides one network by purpose.'), x('CIDR 表記 10.0.1.0/24 の「/24」は、先頭24ビットがネットワーク部であることを表します。', 'In 10.0.1.0/24, "/24" means the first 24 bits are the network part.'), x('公開用と社内用のサブネットを分けると、通信の許可をサブネット単位で決められます。', 'Separating public and internal subnets lets you allow traffic per subnet.')],
    comments: [{ by: 'T02', at: '2027-01-29T10:00:00', para: 1, text: '/24 で使えるアドレス数（256−2）も書くと、演習でつまずきにくいです。' }] },
  { id: 'B-02', training: 'F1', title: x('通信の基本 v2（動画 03:25 の補足）', 'Communication basics v2 (03:25 supplement)'), stage: 'writing', due: '2027-02-03', link: '#/editor/MAT-000123',
    reviewers: [{ id: 'T01', done: false, since: '2027-02-01' }], paras: [x('ping -c 4 は「4回だけ送る」という意味です。', 'ping -c 4 means "send only 4 times".')], comments: [] },
  { id: 'B-03', training: 'SEC', title: x('ログの読み方 第2章「エラーの時系列」', 'Reading logs ch.2: errors over time'), stage: 'request', due: '2027-02-20', reviewers: [], paras: [], comments: [] },
  { id: 'B-04', training: 'F3', title: x('Git とレビュー 第1章「コミットの単位」', 'Git & review ch.1: commit size'), stage: 'approved', due: '2027-02-10',
    reviewers: [{ id: 'T03', done: true, since: '2027-01-25' }], paras: [x('ひとつのコミットには、ひとつの目的だけを入れます。', 'One commit, one purpose.')], comments: [{ by: 'T03', at: '2027-01-26T15:00:00', para: 0, text: '良い例・悪い例の対比があると分かりやすいです。', resolved: true }] },
  { id: 'B-05', training: 'BIZ', title: x('報連相 演習「悪い知らせの伝え方」', 'Reporting exercise: delivering bad news'), stage: 'published', due: '2027-01-20', reviewers: [{ id: 'T02', done: true, since: '2027-01-12' }], paras: [], comments: [] },
];
export const STAGES: [Stage, L][] = [['request', x('依頼', 'Requested')], ['writing', x('作成中', 'Writing')], ['review', x('レビュー中', 'In review')], ['approved', x('承認済み', 'Approved')], ['published', x('LMSに公開', 'Live in LMS')]];

export function Board() {
  const { state: s, actions } = useStore();
  const { L, tt, lang } = useT();
  const [board, setBoard] = useKV<BoardCard[]>(BOARD_KEY, SEED_BOARD);
  const [open, setOpen] = useState<string | null>('B-01');
  const card = board.find(c => c.id === open);
  const upd = (id: string, f: (c: BoardCard) => BoardCard) => setBoard(board.map(c => (c.id === id ? f(c) : c)));
  const move = (c: BoardCard, to: Stage) => {
    upd(c.id, z => ({ ...z, stage: to, reviewers: to === 'review' && !z.reviewers.length ? [{ id: 'T01', done: false, since: s.today }, { id: 'T02', done: false, since: s.today }] : z.reviewers }));
    if (to === 'review') (c.reviewers.length ? c.reviewers.map(r => r.id) : ['T01', 'T02']).forEach(r => actions.notifyUser(r, x(`教材レビューの依頼：${c.title.ja}`, `Review request: ${c.title.en}`), '#/draft-review'));
    if (to === 'published') { actions.log(x(`教材を LMS に公開：${c.title.ja}`, `Published to LMS: ${c.title.en}`), c.id); toast(x(`LMS に公開しました。${c.training} のカリキュラムにそのまま入ります`, `Published. It goes straight into the ${c.training} curriculum`)); }
  };
  const isLead = s.sessionUserId === DEV_LEAD;
  const stuck = board.flatMap(c => c.stage === 'review' ? c.reviewers.filter(r => !r.done && daysBetween(r.since, s.today) >= 3).map(r => ({ c, r })) : []);
  return (
    <div className="stack">
      <PageHead title={tt('制作・レビューの進捗', 'Production & review board')} route="/board" lead={tt('依頼から LMS 公開まで。講師のレビューコメントはここに集まり、承認されたものはそのまま LMS のカリキュラムに公開されます。', 'From request to live. Instructor review comments gather here, and approved content is published straight into the LMS curriculum.')} />
      {stuck.length > 0 && <div className="callout warn row gap wrap"><b>{tt('止まっているレビュー', 'Stalled reviews')}：</b>{stuck.map(({ c, r }) => <button key={c.id + r.id} className="cell-link" onClick={() => { setOpen(c.id); setTimeout(() => document.getElementById('board-card')?.scrollIntoView({ behavior: 'smooth' }), 50); }}>{tt(`${L(userById(s, r.id)?.name)}（${c.id}・${daysBetween(r.since, s.today)}日）`, `${L(userById(s, r.id)?.name)} (${c.id}, ${daysBetween(r.since, s.today)} d)`)}</button>)}</div>}
      <div className="kanban">
        {STAGES.map(([st, label]) => (
          <section key={st} className={`kb-col kb-${st}`}>
            <h3>{L(label)} <span className="muted">{board.filter(c => c.stage === st).length}</span></h3>
            {board.filter(c => c.stage === st).map(c => (
              <button key={c.id} className={`kb-card ${open === c.id ? 'on' : ''}`} onClick={() => setOpen(c.id)}>
                <span className="row between"><Badge>{c.training}</Badge><span className="muted tiny">{c.id}</span></span>
                <span className="kb-title">{L(c.title)}</span>
                {c.reviewers.length > 0 && <span className="kb-rev">{c.reviewers.map(r => <span key={r.id} className={r.done ? 'done' : ''}>{r.done ? '✓' : '…'} {L(userById(s, r.id)?.name).split(' ')[0]}</span>)}</span>}
                <span className="muted tiny">{tt('期限', 'Due')} {fmtDate(c.due, lang)} {c.comments.filter(z => !z.resolved).length > 0 && `・💬 ${c.comments.filter(z => !z.resolved).length}`}</span>
              </button>
            ))}
          </section>
        ))}
      </div>
      {card && <Card id="board-card" title={<><Badge>{card.training}</Badge> {L(card.title)}</>} actions={<>
        {card.link && <a className="btn ghost small" href={card.link}>{tt('エディタで開く', 'Open editor')}</a>}
        {card.stage === 'request' && <button className="small" onClick={() => move(card, 'writing')}>{tt('作成を始める', 'Start writing')}</button>}
        {card.stage === 'writing' && <button className="small" onClick={() => move(card, 'review')}>{tt('講師にレビューを依頼', 'Request review')}</button>}
        {card.stage === 'review' && <button className="small" disabled={!card.reviewers.every(r => r.done)} onClick={() => move(card, 'approved')}>{tt('承認する', 'Approve')}</button>}
        {card.stage === 'approved' && (isLead ? <button className="small" onClick={() => move(card, 'published')}><Icon name="send" size={14} />{tt('開発責任者として LMS に公開', 'Publish to LMS (dev lead)')}</button> : <span className="muted small">{tt('公開は開発責任者が行います', 'The development lead publishes')}</span>)}
      </>}>
        <DraftBody card={card} onComment={(para, text) => upd(card.id, z => ({ ...z, comments: [...z.comments, { by: s.sessionUserId, at: new Date().toISOString(), para, text }] }))}
          onResolve={k => upd(card.id, z => ({ ...z, comments: z.comments.map((cm, j) => (j === k ? { ...cm, resolved: true } : cm)) }))} />
      </Card>}
    </div>
  );
}

/** The draft text with comments anchored to paragraphs (shared by board and instructor review). */
function DraftBody({ card, onComment, onResolve }: { card: BoardCard; onComment: (para: number, text: string) => void; onResolve?: (k: number) => void }) {
  const { state: s } = useStore();
  const { L, tt, lang } = useT();
  const [at, setAt] = useState<number | null>(null);
  const [text, setText] = useState('');
  if (!card.paras.length) return <Empty>{tt('まだ本文がありません。', 'No text yet.')}</Empty>;
  return (
    <ol className="draft">
      {card.paras.map((p, i) => {
        const cms = card.comments.map((c, k) => ({ c, k })).filter(z => z.c.para === i);
        return (
          <li key={i}>
            <div className="d-para"><p>{L(p)}</p><button className="ghost small" onClick={() => setAt(at === i ? null : i)} aria-label={tt('コメント', 'Comment')}><Icon name="message" size={14} /></button></div>
            {cms.map(({ c, k }) => <div key={k} className={`d-cm ${c.resolved ? 'resolved' : ''}`}><b>{L(userById(s, c.by)?.name)}</b> <span className="muted tiny">{fmtDateTime(c.at, lang)}</span><span>{c.text}</span>{!c.resolved && onResolve && <button className="link small" onClick={() => onResolve(k)}>{tt('対応済みにする', 'Resolve')}</button>}{c.resolved && <span className="muted tiny">{tt('対応済み', 'Resolved')}</span>}</div>)}
            {at === i && <div className="row gap"><input className="grow" value={text} onChange={e => setText(e.target.value)} placeholder={tt('この段落へのコメント', 'Comment on this paragraph')} aria-label={tt('コメント', 'Comment')} autoFocus />
              <button className="small" disabled={!text.trim()} onClick={() => { onComment(i, text.trim()); setText(''); setAt(null); toast(x('コメントを付けました', 'Comment added')); }}>{tt('付ける', 'Add')}</button></div>}
          </li>
        );
      })}
    </ol>
  );
}

export function DraftReview() {
  const { state: s, actions } = useStore();
  const { L, tt, lang } = useT();
  const me = s.sessionUserId;
  const [board, setBoard] = useKV<BoardCard[]>(BOARD_KEY, SEED_BOARD);
  const mine = board.filter(c => c.reviewers.some(r => r.id === me) && (c.stage === 'review' || c.stage === 'writing'));
  const [open, setOpen] = useState(mine[0]?.id ?? '');
  const card = board.find(c => c.id === open);
  const upd = (f: (c: BoardCard) => BoardCard) => setBoard(board.map(c => (c.id === open ? f(c) : c)));
  const myRev = card?.reviewers.find(r => r.id === me);
  return (
    <div className="stack">
      <PageHead title={tt('開発中の教材レビュー', 'Review content in development')} route="/draft-review" lead={tt('教材開発から届いた下書きに、段落ごとにコメントします。現場で受講生がつまずく点を先に潰します。', 'Comment paragraph by paragraph on drafts from content development — fix what trips learners before it ships.')} />
      {!mine.length ? <Empty>{tt('レビュー依頼はありません。', 'No review requests.')}</Empty> : (
        <div className="split">
          <ul className="pick">{mine.map(c => <li key={c.id}><button className={open === c.id ? 'on' : ''} onClick={() => setOpen(c.id)}><b>{L(c.title)}</b><span className="muted small">{c.training} ／ {tt('期限', 'Due')} {fmtDate(c.due, lang)} {c.reviewers.find(r => r.id === me)?.done ? '✓' : ''}</span></button></li>)}</ul>
          {card && <Card title={L(card.title)} actions={myRev && (myRev.done ? <Badge tone="green">{tt('レビュー済み', 'Reviewed')}</Badge> :
            <button className="small" disabled={card.stage !== 'review'} onClick={() => { upd(c => ({ ...c, reviewers: c.reviewers.map(r => (r.id === me ? { ...r, done: true } : r)) })); actions.notifyUser('D01', x(`レビュー完了：${card.title.ja}`, `Review done: ${card.title.en}`), '#/board'); toast(x('レビュー完了を教材開発に伝えました', 'Told content development the review is done')); }}>{tt('レビュー完了', 'Mark reviewed')}</button>)}>
            {card.stage === 'writing' && <p className="muted small">{tt('作成中です。レビュー依頼が来たら完了にできます。コメントは今から付けられます。', 'Still being written. You can comment now and mark it reviewed once requested.')}</p>}
            <DraftBody card={card} onComment={(para, text) => upd(c => ({ ...c, comments: [...c.comments, { by: me, at: new Date().toISOString(), para, text }] }))} />
          </Card>}
        </div>
      )}
    </div>
  );
}
