import { useStore } from '../store';
import { useT } from '../i18n';
import { bucketOf, earlyCompare, elapsedDay, fmtDate, fmtDateTime, isComplete, latest, learners, pct, type Bucket } from '../logic';
import { Bar, Card, Empty, Stat } from '../components/ui';
import { DEMO_LATER } from '../seed';
import { DemoNote } from '../components/demo';
import type { AiGrade } from '../types';

export function Overview({ onStartTour }: { onStartTour: () => void }) {
  const { t } = useT();
  const steps = ['ov.s1', 'ov.s2', 'ov.s3', 'ov.s4', 'ov.s5', 'ov.s6'] as const;
  return (
    <div className="stack">
      <div className="hero">
        <p className="eyebrow">{t('ov.eyebrow')}</p>
        <h1>{t('ov.title')}</h1>
        <p className="lead">{t('ov.lead')}</p>
        <div className="row gap wrap">
          <button onClick={onStartTour}>▶ {t('ov.start')}</button>
          <a className="btn ghost" href="#/kpi">{t('ov.kpi')}</a>
        </div>
      </div>
      <div className="grid3">
        {(['v1', 'v2', 'v3'] as const).map(k => (
          <div key={k} className="value"><p className="eyebrow">{t(`ov.${k}.n`)}</p><h3>{t(`ov.${k}.h`)}</h3><p className="muted">{t(`ov.${k}.p`)}</p></div>
        ))}
      </div>
      <Card title={t('ov.flow')}>
        <ol className="flow">{steps.map(k => <li key={k}>{t(k)}</li>)}</ol>
      </Card>
      <Card title={t('ov.ask')}>
        <ol><li>{t('ov.ask1')}</li><li>{t('ov.ask2')}</li><li>{t('ov.ask3')}</li></ol>
      </Card>
      <DemoNote>{t('ov.disclaimer')}</DemoNote>
    </div>
  );
}

export function Kpi() {
  const { state: s, actions } = useStore();
  const { t, L, tt, lang } = useT();
  const jan = s.cohorts[0], feb = s.cohorts[1];
  const janL = learners(s, jan.id);
  const all = learners(s);
  const completed = janL.filter(u => isComplete(s, u.id)).length;
  const started = all.filter(u => { const c = s.cohorts.find(x => x.id === u.cohortId)!; return elapsedDay(c, s.today) > 0; });
  const overdueLearners = started.filter(u => s.items.some(i => bucketOf(s, u.id, i).bucket === 'overdue')).length;
  const awaiting = started.filter(u => s.items.some(i => bucketOf(s, u.id, i).bucket === 'awaiting')).length;
  const mat = s.materials.find(m => m.id === 'MAT-000123')!;
  const v2 = mat.versions.find(v => v.version === 2);
  const febDay = elapsedDay(feb, s.today);
  const canCompare = !!v2 && febDay >= 7;
  const a = earlyCompare(s, jan.id), b = earlyCompare(s, feb.id);
  const grades: AiGrade[] = ['S', 'A', 'B', 'C', 'E'];
  const latestSubs = new Map<string, (typeof s.submissions)[number]>();
  s.submissions.forEach(x => { const p = latestSubs.get(x.userId); if (!p || p.revision < x.revision) latestSubs.set(x.userId, x); });
  const gradeCount = grades.map(g => [...latestSubs.values()].filter(x => x.ai.grade === g).length);
  const maxG = Math.max(1, ...gradeCount);
  // overdue rate by subject and cohort
  const subjects: { name: string; items: typeof s.items }[] = [];
  s.items.forEach(i => {
    const n = L(s.materials.find(m => m.id === i.materialId)?.subject);
    const g = subjects.find(x => x.name === n);
    if (g) g.items.push(i); else subjects.push({ name: n, items: [i] });
  });
  const lateRate = (cid: string, items: typeof s.items) => {
    const ls = learners(s, cid);
    const c = s.cohorts.find(x => x.id === cid)!;
    if (elapsedDay(c, s.today) <= 0) return null;
    return pct(ls.filter(u => items.some(i => bucketOf(s, u.id, i).bucket === 'overdue')).length, ls.length);
  };
  const heat = (v: number | null) => v === null ? 'na' : v >= 30 ? 'h3' : v >= 15 ? 'h2' : v > 0 ? 'h1' : 'h0';
  // instructor review backlog
  const backlog = s.users.filter(u => u.role === 'instructor').map(u => {
    const pend = s.submissions.filter(x => x.review.status === 'pending' && s.instructorOf[x.userId] === u.id);
    const oldest = pend.reduce((m, x) => Math.max(m, Math.round((Date.parse(s.today) - Date.parse(x.submittedAt.slice(0, 10))) / 86_400_000)), 0);
    return { u, n: pend.length, oldest };
  }).filter(x => x.n > 0).sort((a2, b2) => b2.oldest - a2.oldest || b2.n - a2.n);

  return (
    <div className="stack">
      <div className="row between wrap">
        <h1>{t('kpi.title')}</h1>
        <span className="muted small">{t('kpi.asOf', { date: fmtDate(s.today, lang) })}</span>
      </div>
      <div className="grid4">
        <Stat label={t('kpi.learners')} value={all.length} sub={t('kpi.learnersSub', { a: janL.length, b: learners(s, feb.id).length })} />
        <Stat label={t('kpi.completion')} value={`${pct(completed, janL.length)}%`} sub={`${completed} / ${janL.length} (${L(jan.name)})`} />
        <Stat label={t('kpi.overdue')} value={overdueLearners} sub={t('kpi.overdueSub')} tone={overdueLearners ? 'warn' : ''} />
        <Stat label={t('kpi.awaiting')} value={awaiting} sub={t('kpi.awaitingSub')} />
      </div>

      <Card title={t('kpi.funnel')} actions={<a href="#/ops" className="small">{t('kpi.drill')} →</a>}>
        <div className="funnel">
          {s.items.map(i => {
            const c: Record<Bucket, number> = { done: 0, awaiting: 0, overdue: 0, in_time: 0, not_open: 0 };
            janL.forEach(u => c[bucketOf(s, u.id, i).bucket]++);
            return (
              <div key={i.id} className="funnel-row">
                <span className="funnel-label">{L(i.title)}</span>
                <div className="stacked" aria-label={`${L(i.title)}: ${c.done}/${janL.length}`}>
                  <span className="seg done" style={{ flex: c.done }} title={`${t('b.done')} ${c.done}`}>{c.done || ''}</span>
                  <span className="seg awaiting" style={{ flex: c.awaiting }} title={`${t('b.awaiting')} ${c.awaiting}`}>{c.awaiting || ''}</span>
                  <span className="seg overdue" style={{ flex: c.overdue }} title={`${t('b.overdue')} ${c.overdue}`}>{c.overdue || ''}</span>
                  <span className="seg rest" style={{ flex: c.in_time + c.not_open }} />
                </div>
              </div>
            );
          })}
        </div>
        <div className="legend small"><span><i className="done" />{t('b.done')}</span><span><i className="awaiting" />{t('b.awaiting')}</span><span><i className="overdue" />{t('b.overdue')}</span></div>
        <p className="muted small">{L(jan.name)} (n={janL.length})</p>
      </Card>

      <div className="grid2">
        <Card title={tt('科目別の遅れ率', 'Overdue rate by subject')}>
          <table className="heat">
            <thead><tr><th>{tt('科目', 'Subject')}</th>{s.cohorts.map(c => <th key={c.id} className="num">{L(c.name).replace(/^F1 /, '')}</th>)}</tr></thead>
            <tbody>{subjects.map(g => (
              <tr key={g.name}><td>{g.name}</td>{s.cohorts.map(c => { const v = lateRate(c.id, g.items); return <td key={c.id} className={`num ${heat(v)}`}>{v === null ? tt('開講前', 'not started') : `${v}%`}</td>; })}</tr>
            ))}</tbody>
          </table>
          <p className="muted small">{tt('その科目に標準日を過ぎた未完了がある受講生の割合。講師確認待ちは含みません。', 'Share of learners with an item past its standard day in that subject. Waiting for review is excluded.')}</p>
        </Card>
        <Card title={tt('講師の確認待ち', 'Instructor review backlog')}>
          {backlog.length ? <table>
            <thead><tr><th>{tt('講師', 'Instructor')}</th><th className="num">{tt('件数', 'Waiting')}</th><th className="num">{tt('最長の待ち', 'Oldest')}</th></tr></thead>
            <tbody>{backlog.map(r => <tr key={r.u.id}><td>{L(r.u.name)} <span className="muted small">{L(r.u.groupLabel)}</span></td><td className="num">{r.n}</td><td className={`num ${r.oldest >= 2 ? 'warn-text' : ''}`}>{tt(`${r.oldest}日`, `${r.oldest}d`)}</td></tr>)}</tbody>
          </table> : <Empty>{tt('確認待ちはありません。', 'Nothing waiting.')}</Empty>}
          <p className="muted small">{tt('目安：提出から2日以内に確認（仮置き）。待ちが長い講師には研修事務局が声をかけます。', 'Target: review within 2 days of submission (placeholder). Operations follows up on long waits.')}</p>
        </Card>
      </div>

      <div className="grid2">
        <Card title={t('kpi.revision')}>
          {!v2 && <Empty>{t('kpi.noRevision')}</Empty>}
          {v2 && !canCompare && (
            <div className="stack">
              <p>{t('kpi.justPublished', { date: fmtDateTime(v2.publishedAt, lang) })}</p>
              <p className="muted small">{t('kpi.waitData', { date: fmtDate(feb.start, lang) })}</p>
              {s.today !== DEMO_LATER && <DemoNote title={tt('2月生のデータを見るには', 'To see the February data')}><button className="small" onClick={actions.advanceTime}>⏩ {t('kpi.advance', { date: fmtDate(DEMO_LATER, lang) })}</button></DemoNote>}
            </div>
          )}
          {canCompare && (
            <>
              <table>
                <thead><tr><th>{t('kpi.metric')}</th><th>v1({L(jan.name)})</th><th>v2({L(feb.name)})</th><th>{t('kpi.diff')}</th></tr></thead>
                <tbody>
                  <tr><td>{t('kpi.qRate')}</td><td>{a.asked}/{a.n}({pct(a.asked, a.n)}%)</td><td>{b.asked}/{b.n}({pct(b.asked, b.n)}%)</td><td className="good nowrap">{(pct(b.asked, b.n) - pct(a.asked, a.n)).toFixed(1)} pt</td></tr>
                  <tr><td>{t('kpi.incomplete')}</td><td>{a.notDone}/{a.n}({pct(a.notDone, a.n)}%)</td><td>{b.notDone}/{b.n}({pct(b.notDone, b.n)}%)</td><td className="good nowrap">{(pct(b.notDone, b.n) - pct(a.notDone, a.n)).toFixed(1)} pt</td></tr>
                </tbody>
              </table>
              <DemoNote>{t('kpi.compareNote')}</DemoNote>
            </>
          )}
        </Card>
        <Card title={t('kpi.aiDist')}>
          <div className="bars">
            {grades.map((g, k) => (
              <div key={g} className="bars-row"><span className={`grade mini g-${g}`}>{g}</span><Bar value={gradeCount[k]} max={maxG} /><span className="num">{gradeCount[k]}</span></div>
            ))}
          </div>
          <p className="muted small">{t('kpi.aiDistNote')}</p>
        </Card>
      </div>

      <div className="grid2">
        <Card title={t('kpi.aiRank')}>
          <Stat label={t('kpi.aiRankLabel')} value="33.2%" sub={t('kpi.aiRankSub')} />
          <p className="muted small">{t('kpi.aiRankNote')}</p>
        </Card>
        <Card title={t('kpi.content')}>
          <ul className="list compact">
            {s.materials.map(m => <li key={m.id}><span>{L(m.title)}</span><span className="muted small">v{latest(m).version} / {t('kpi.openReq', { n: s.feedback.filter(f => f.materialId === m.id && (f.status === 'forwarded' || f.status === 'open') && f.kind !== 'memo').length })}</span></li>)}
          </ul>
        </Card>
      </div>
    </div>
  );
}

export function Roadmap() {
  const { t } = useT();
  const rows = ['P01', 'P02', 'P03', 'P04', 'P05', 'P06'] as const;
  return (
    <div className="stack">
      <h1>{t('rm.title')}</h1>
      <div className="phases">
        {(['p0', 'p1', 'p2'] as const).map(p => (
          <div key={p} className={`phase ${p === 'p0' ? 'now' : ''}`}><p className="eyebrow">{t(`rm.${p}.n`)}</p><h3>{t(`rm.${p}.h`)}</h3><p className="muted">{t(`rm.${p}.p`)}</p></div>
        ))}
      </div>
      <Card title={t('rm.accept')}>
        <table><thead><tr><th>ID</th><th>{t('rm.test')}</th><th>{t('rm.cond')}</th></tr></thead>
          <tbody>{rows.map(r => <tr key={r}><td>{r}</td><td>{t(`rm.${r}.a`)}</td><td>{t(`rm.${r}.b`)}</td></tr>)}</tbody></table>
      </Card>
      <Card title={t('rm.inDemo')}>
        <ul><li>{t('rm.d1')}</li><li>{t('rm.d2')}</li><li>{t('rm.d3')}</li><li>{t('rm.d4')}</li></ul>
      </Card>
    </div>
  );
}

export function Notifications() {
  const { state: s, actions } = useStore();
  const { t, L, lang } = useT();
  const list = s.notifications.filter(n => n.userId === s.sessionUserId);
  return (
    <div className="stack narrow">
      <div className="row between"><h1>{t('nav.notifications')}</h1>{list.some(n => !n.read) && <button className="ghost small" onClick={actions.readNotifications}>{t('nt.readAll')}</button>}</div>
      <p className="muted small">{t('nt.lead')}</p>
      {list.length ? <ul className="list">{list.map(n => (
        <li key={n.id}><a href={n.link}>{!n.read && <span className="dot" />}{L(n.text)}</a><span className="muted small">{fmtDateTime(n.at, lang)}</span></li>
      ))}</ul> : <Empty>{t('common.none')}</Empty>}
    </div>
  );
}
