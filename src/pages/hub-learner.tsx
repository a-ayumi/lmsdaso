import { useKV, useStore } from '../store';
import { useT } from '../i18n';
import { addDays, bucketOf, cohortOf, fmtDate, userById } from '../logic';
import { actualBy, bestScore, defaultPlan, lastGrade, paceOf, PATHS, percentile, plannedBy, standing, type LearnerPlan, type Pace } from '../analytics';
import { Badge, Bar, Card, Empty, GradeBadge, PageHead, Stat } from '../components/ui';
import { PlanActualChart } from '../components/charts';
import { Thread } from '../components/thread';
import { Icon } from '../components/icons';
import { CATALOG } from '../content/curriculum';
import { itemLink } from './learner';
import type { Item, State } from '../types';

export const planKey = (uid: string) => `plan:${uid}`;
export function usePlan(uid: string) { return useKV<LearnerPlan>(planKey(uid), defaultPlan(uid)); }

const dueOf = (s: State, uid: string, i: Item) => { const c = cohortOf(s, uid); return c ? addDays(c.start, i.standardDay - 1) : ''; };

// ================================================================ home

export function Home() {
  const { state: s } = useStore();
  const { t, L, tt, lang } = useT();
  const uid = s.sessionUserId;
  const me = userById(s, uid)!;
  const c = cohortOf(s, uid);
  const pace = paceOf(s, uid);
  const [plan] = usePlan(uid);
  const extras = s.extras.filter(x => x.userId === uid && x.status === 'assigned');

  // today: what is late, returned or due within 7 days (tests and assignments are just items here)
  type Todo = { tag: string; text: string; when: string; href: string; tone: string; k: number; kind?: Item['kind'] };
  const todos: Todo[] = [];
  s.items.forEach(i => {
    const b = bucketOf(s, uid, i);
    const left = c ? Math.round((Date.parse(dueOf(s, uid, i)) - Date.parse(s.today)) / 86_400_000) : 99;
    if (b.bucket === 'overdue') todos.push({ tag: tt('遅れ', 'Late'), text: L(i.title), when: tt(`${b.overdueDays}日超過`, `${b.overdueDays}d over`), href: itemLink(i), tone: 'late', k: -b.overdueDays, kind: i.kind });
    else if (b.bucket === 'in_time' && left <= 7) todos.push({ tag: tt('今週', 'This week'), text: L(i.title), when: left <= 0 ? tt('今日まで', 'due today') : tt(`あと${left}日`, `in ${left}d`), href: itemLink(i), tone: 'soon', k: 100 + left, kind: i.kind });
  });
  extras.forEach(x => todos.push({ tag: tt('追加学習', 'Extra'), text: L(x.title), when: fmtDate(x.due, lang), href: `#/extra/${x.id}`, tone: 'extra', k: 50 }));
  s.submissions.filter(x => x.userId === uid && x.review.status === 'returned' && !s.submissions.some(y => y.userId === uid && y.revision > x.revision))
    .forEach(x => todos.push({ tag: tt('差し戻し', 'Returned'), text: tt(`報告書 ${x.id} を直して再提出`, `Fix and resubmit ${x.id}`), when: '', href: '#/assignment/F1-P01', tone: 'late', k: -1000 }));
  todos.sort((a, b) => a.k - b.k);
  const inTodo = new Set(todos.map(x => x.text));
  const nextUp = s.items.filter(i => s.progress[uid]?.[i.id]?.status !== 'done' && !inTodo.has(L(i.title))).slice(0, 3);
  const kindLabel = (k?: Item['kind']) => k === 'test' ? tt('テスト', 'Test') : k === 'assignment' ? tt('課題', 'Assignment') : null;

  return (
    <div className="stack">
      <div className="home-head">
        <div>
          <p className="eyebrow">{L(c?.name)}</p>
          <h1>{t('home.hello', { name: L(me.name) })}</h1>
          <p className="muted">{pace.day > 0 ? tt(`研修 ${pace.day}日目 ／ 全${pace.end}日`, `Day ${pace.day} of ${pace.end}`) : t('home.notOpen', { date: fmtDate(c?.start, lang) })}</p>
        </div>
        <Cheer pace={pace} uid={uid} />
      </div>

      <PathStrip plan={plan} pace={pace} />

      {extras.map(x => (
        <a key={x.id} className="callout warn" href={`#/extra/${x.id}`}>
          <b>{t('home.extraAssigned')}</b> {L(x.title)} <span className="muted">— {t('common.due')} {fmtDate(x.due, lang)}</span> <span className="go">→</span>
        </a>
      ))}

      <div className="grid2 home-do">
        <Card title={tt('今やること', 'Do now')} actions={<span className="muted small">{tt('急ぐ順', 'Most urgent first')}</span>}>
          {todos.length ? <ul className="todo">{todos.slice(0, 6).map((x, i) => (
            <li key={i} className={x.tone}><a href={x.href}><span className="todo-tag">{x.tag}</span><span className="grow">{x.text}{kindLabel(x.kind) && <span className="kind-tag">{kindLabel(x.kind)}</span>}</span><span className="muted small nowrap">{x.when}</span></a></li>
          ))}</ul> : <Empty>{tt('今やることはありません。次の項目へ進みましょう。', 'Nothing urgent. Move on to the next item.')}</Empty>}
        </Card>
        <Card title={tt('次にやること', 'Up next')} actions={<a className="small" href="#/course">{tt('カリキュラム', 'Curriculum')} →</a>}>
          {nextUp.length ? <ol className="upnext">{nextUp.map(i => (
            <li key={i.id}><a href={itemLink(i)}><span className="grow">{L(i.title)}{kindLabel(i.kind) && <span className="kind-tag">{kindLabel(i.kind)}</span>}</span><span className="muted small nowrap">{tt('予定', 'Plan')} {fmtDate(dueOf(s, uid, i), lang)}</span></a></li>
          ))}</ol> : <Empty>{tt('すべて完了しています。', 'All done.')}</Empty>}
        </Card>
      </div>

      <WeekSchedule />

      <div className="grid2">
        <Card title={tt('進捗の予実', 'Progress: plan vs actual')} actions={<a className="small" href="#/growth">{tt('くわしく', 'Details')} →</a>}>
          <ProgressChart uid={uid} />
        </Card>
        <Card title={tt('成績の予実', 'Scores: target vs actual')} actions={<a className="small" href="#/growth">{tt('くわしく', 'Details')} →</a>}>
          <ScoreSummary uid={uid} target={plan.target} />
        </Card>
      </div>

      <Card title={tt('講師とのやりとり', 'With your instructor')} actions={<span className="muted small">{L(userById(s, s.instructorOf[uid])?.name)}</span>}>
        <Thread learnerId={uid} compact />
      </Card>
    </div>
  );
}

/** One line of encouragement, based on pace and position in the cohort. */
function Cheer({ pace, uid }: { pace: Pace; uid: string }) {
  const { state: s } = useStore();
  const { tt, lang } = useT();
  if (pace.day <= 0) return <p className="cheer neutral">{tt('開講までに「研修を探す」で全体像を見ておきましょう。', 'Before it starts, look over the training in "Find trainings".')}</p>;
  const c = cohortOf(s, uid)!;
  const p = percentile(s, uid);
  const finish = pace.finishDay ? fmtDate(addDays(c.start, pace.finishDay - 1), lang) : '—';
  if (pace.done >= pace.total) return <p className="cheer good"><Icon name="award" size={16} />{tt('修了おめでとうございます！ 次の研修へ進めます。', 'Completed — congratulations! You can move to the next training.')}</p>;
  if (pace.diff >= 0) return <p className="cheer good"><Icon name="check" size={16} />{tt(`計画どおりです。このペースなら ${finish} に修了見込み。同期の上位 ${Math.max(1, 100 - p)}%`, `On plan. At this pace you finish on ${finish}. Top ${Math.max(1, 100 - p)}% of your cohort.`)}</p>;
  if (pace.diff >= -2) return <p className="cheer warn"><Icon name="chart" size={16} />{tt(`あと ${-pace.diff} 項目で計画に追いつきます。今週がんばれば挽回できます。`, `${-pace.diff} more item(s) and you are back on plan. This week can fix it.`)}</p>;
  const next2 = Math.min(2, -pace.diff);
  return <p className="cheer warn"><Icon name="chart" size={16} />{tt(`計画まであと ${-pace.diff} 項目。今やることの一番上から1つずつ。今週 ${next2} 項目進めれば差は ${-pace.diff - next2} に縮まります。困ったら講師に相談を。`, `${-pace.diff} items to catch up. Take "Do now" from the top; ${next2} this week brings the gap to ${-pace.diff - next2}. Ask your instructor if stuck.`)}</p>;
}

/** Where the learner is on their learning path (training or career path). */
export function PathStrip({ plan, pace }: { plan: LearnerPlan; pace: Pace }) {
  const { state: s } = useStore();
  const { L, tt } = useT();
  const path = PATHS.find(p => p.id === plan.pathId) ?? PATHS[0];
  const f1 = CATALOG[0];
  const steps = plan.basis === 'career'
    ? path.steps.map((id, k) => { const tr = CATALOG.find(x => x.id === id)!; return { key: id, name: L(tr.name), sub: k === 0 ? `${Math.round((pace.done / pace.total) * 100)}%` : tt(`${tr.days}日`, `${tr.days} d`), state: k === 0 ? (pace.done >= pace.total ? 'done' : 'now') : 'later' }; })
    : f1.subjects.map((sub, k) => {
      const its = s.items.filter(i => L(s.materials.find(m => m.id === i.materialId)?.subject) === L(sub.name));
      const done = its.filter(i => s.progress[s.sessionUserId]?.[i.id]?.status === 'done').length;
      const st = its.length && done === its.length ? 'done' : done > 0 || (k === 0) ? 'now' : 'later';
      return { key: String(k), name: L(sub.name), sub: its.length ? `${done}/${its.length}` : '—', state: st };
    });
  return (
    <section className="path-strip" aria-label={tt('ラーニングパス', 'Learning path')}>
      <div className="ps-head">
        <span className="eyebrow">{plan.basis === 'career' ? tt('キャリアパス', 'Career path') : tt('研修の計画', 'Training plan')}</span>
        <b>{plan.basis === 'career' ? L(path.name) : L(f1.name)}</b>
        <a className="small" href="#/path">{tt('計画を変える', 'Change plan')}</a>
      </div>
      <ol className="ps-steps">
        {steps.map(x => <li key={x.key} className={x.state}><span className="ps-name">{x.name}</span><span className="ps-sub">{x.sub}</span></li>)}
        {plan.basis === 'career' && <li className="goal"><span className="ps-name"><Icon name="briefcase" size={14} /> {L(path.goal)}</span><span className="ps-sub">{tt('目標', 'Goal')}</span></li>}
      </ol>
    </section>
  );
}

function WeekSchedule() {
  const { state: s } = useStore();
  const { L, tt, lang } = useT();
  const uid = s.sessionUserId;
  const dow = new Date(s.today + 'T00:00:00').getDay();
  const monday = addDays(s.today, -((dow + 6) % 7));
  const days = Array.from({ length: 7 }, (_, k) => addDays(monday, k));
  const live: Record<number, { ja: string; en: string }> = { 2: { ja: '19:00 ライブ質問会', en: '19:00 Live Q&A' }, 4: { ja: '12:15 ランチ勉強会', en: '12:15 Lunch study' } };
  const wd = (d: string) => new Date(d + 'T00:00:00').toLocaleDateString(lang === 'ja' ? 'ja-JP' : 'en-US', { weekday: 'short', day: 'numeric' });
  return (
    <Card title={tt('今週のスケジュール', 'This week')} actions={<a className="small" href="#/calendar">{tt('カレンダー', 'Calendar')} →</a>}>
      <ol className="week">
        {days.map((d, k) => {
          const its = s.items.filter(i => dueOf(s, uid, i) === d);
          const ex = s.extras.filter(x => x.userId === uid && x.status === 'assigned' && x.due === d);
          return (
            <li key={d} className={`${d === s.today ? 'today' : ''} ${k >= 5 ? 'weekend' : ''}`}>
              <span className="wk-day">{wd(d)}</span>
              {its.map(i => <a key={i.id} href={itemLink(i)} className={`wk-ev ${s.progress[uid]?.[i.id]?.status === 'done' ? 'done' : ''}`}>{L(i.title)}</a>)}
              {ex.map(x => <a key={x.id} href={`#/extra/${x.id}`} className="wk-ev extra">{L(x.title)}</a>)}
              {live[k] && <span className="wk-ev live">{L(live[k])}</span>}
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

export function ProgressChart({ uid, height = 170 }: { uid: string; height?: number }) {
  const { state: s } = useStore();
  const { tt, lang } = useT();
  const c = cohortOf(s, uid);
  const p = paceOf(s, uid);
  if (!c || p.day <= 0) return <Empty>{tt('開講後に表示されます。', 'Shown after the training starts.')}</Empty>;
  const days = Array.from({ length: p.end + 1 }, (_, d) => d);
  const rate = p.done / Math.max(1, p.day);
  return (
    <>
      <div className="pa-stats">
        <span>{tt('計画', 'Plan')} <b>{p.plan}</b></span>
        <span>{tt('実績', 'Actual')} <b>{p.done}</b></span>
        <span className={p.diff < 0 ? 'neg' : 'pos'}>{tt('差', 'Diff')} <b>{p.diff > 0 ? '+' : ''}{p.diff}</b></span>
        <span>{tt('着地予想', 'Landing')} <b>{p.landing}/{p.total}</b></span>
      </div>
      <PlanActualChart height={height}
        plan={days.map(d => plannedBy(s, d))}
        actual={days.map(d => (d <= p.day ? actualBy(s, uid, d) : null))}
        forecast={days.map(d => (d < p.day ? null : Math.min(p.total, Math.round((p.done + rate * (d - p.day)) * 10) / 10)))}
        xLabel={i => (i === 0 ? tt('開始', 'Start') : fmtDate(addDays(c.start, i - 1), lang).replace(/^\d{4}年|, \d{4}$/, ''))}
        unit={tt('項目', ' items')}
        labels={{ plan: tt('計画', 'Plan'), actual: tt('実績', 'Actual'), forecast: tt('このペースの予想', 'Forecast at this pace') }} />
    </>
  );
}

export function ScoreSummary({ uid, target }: { uid: string; target: number }) {
  const { state: s } = useStore();
  const { tt } = useT();
  const best = bestScore(s, uid);
  const g = lastGrade(s, uid);
  const tries = s.attempts.filter(a => a.userId === uid && a.status === 'submitted');
  return (
    <div className="score-sum">
      <div className="ss-row">
        <span className="ss-label">{tt('確認テスト', 'Check test')}</span>
        <span className="ss-bar"><span className="ss-target" style={{ left: `${target}%` }} title={tt(`目標 ${target}点`, `Target ${target}`)} /><Bar value={best ?? 0} max={100} /></span>
        <span className="ss-val">{best ?? '—'}<span className="muted small"> / {tt('目標', 'target')} {target}</span></span>
        {best !== undefined && <Badge tone={best >= target ? 'green' : 'amber'}>{best >= target ? tt('達成', 'Met') : tt(`あと${target - best}点`, `${target - best} to go`)}</Badge>}
      </div>
      <div className="ss-row">
        <span className="ss-label">{tt('報告書（AI評価）', 'Report (AI grade)')}</span>
        <span className="ss-bar"><span className="ss-target" style={{ left: `${target}%` }} /><Bar value={g.percent ?? 0} max={100} /></span>
        <span className="ss-val">{g.percent !== undefined ? `${g.percent}%` : '—'}</span>
        <GradeBadge grade={g.grade} />
      </div>
      <p className="muted small">{tries.length ? tt(`テストは ${tries.length} 回受験。最高点を採用します。`, `${tries.length} attempt(s); the best score counts.`) : tt('テストはまだ受けていません。', 'No test attempts yet.')}</p>
    </div>
  );
}

// ================================================================ path / plan basis

export function PathPage() {
  const { state: s } = useStore();
  const { L, tt } = useT();
  const uid = s.sessionUserId;
  const [plan, setPlan] = usePlan(uid);
  const pace = paceOf(s, uid);
  return (
    <div className="stack">
      <PageHead title={tt('ラーニングパス・計画', 'Learning path & plan')} route="/path" lead={tt('予実の「計画」を、今の研修の標準スケジュールにするか、キャリアパス（研修のつながり）にするかを選びます。', 'Choose whether your plan follows the current training\'s schedule or a career path that chains trainings.')} />
      <Card title={tt('計画の基準', 'Plan basis')}>
        <div className="seg" role="radiogroup">
          <button className={plan.basis === 'training' ? 'on' : ''} onClick={() => setPlan({ ...plan, basis: 'training' })}>{tt('研修（F1 の標準スケジュール）', 'Training (F1 standard schedule)')}</button>
          <button className={plan.basis === 'career' ? 'on' : ''} onClick={() => setPlan({ ...plan, basis: 'career' })}>{tt('キャリアパス', 'Career path')}</button>
        </div>
        {plan.basis === 'career' && <div className="path-cards">
          {PATHS.map(p => (
            <button key={p.id} className={`path-card ${plan.pathId === p.id ? 'on' : ''}`} onClick={() => setPlan({ ...plan, pathId: p.id })}>
              <b>{L(p.name)}</b>
              <span className="small">{p.steps.map(id => L(CATALOG.find(x => x.id === id)!.name)).join(' → ')}</span>
              <span className="muted small">{tt('ゴール：', 'Goal: ')}{L(p.goal)}</span>
            </button>
          ))}
        </div>}
        <label className="field inline">{tt('テストの目標点', 'Target test score')}
          <input type="number" min={70} max={100} step={5} value={plan.target} onChange={e => setPlan({ ...plan, target: Math.max(70, Math.min(100, Number(e.target.value) || 70)) })} />
        </label>
      </Card>
      <PathStrip plan={plan} pace={pace} />
      {plan.basis === 'career' && <Card title={tt('パスの見通し', 'Outlook')}>
        <table><thead><tr><th>{tt('研修', 'Training')}</th><th>{tt('期間', 'Length')}</th><th>{tt('状況', 'Status')}</th></tr></thead>
          <tbody>{(PATHS.find(p => p.id === plan.pathId) ?? PATHS[0]).steps.map((id, k) => { const tr = CATALOG.find(x => x.id === id)!; return (
            <tr key={id}><td>{L(tr.name)}</td><td>{tt(`${tr.days}日`, `${tr.days} days`)}</td><td>{k === 0 ? <Badge tone="blue">{tt(`受講中 ${Math.round(pace.done / pace.total * 100)}%`, `In progress ${Math.round(pace.done / pace.total * 100)}%`)}</Badge> : <Badge>{tt('修了後に応募', 'Apply after completion')}</Badge>}</td></tr>
          ); })}</tbody></table>
      </Card>}
    </div>
  );
}

// ================================================================ growth: plan vs actual in detail

export function Growth() {
  const { state: s } = useStore();
  const { L, tt } = useT();
  const uid = s.sessionUserId;
  const [plan] = usePlan(uid);
  const pace = paceOf(s, uid);
  const st = standing(s, uid);
  const subjects: { name: string; done: number; total: number; plan: number }[] = [];
  s.items.forEach(i => {
    const name = L(s.materials.find(x => x.id === i.materialId)?.subject);
    let g = subjects.find(x => x.name === name);
    if (!g) { g = { name, done: 0, total: 0, plan: 0 }; subjects.push(g); }
    g.total++;
    if (s.progress[uid]?.[i.id]?.status === 'done') g.done++;
    if (i.standardDay <= pace.day) g.plan++;
  });
  return (
    <div className="stack">
      <PageHead title={tt('成績・進捗の予実', 'Progress & scores vs plan')} route="/growth" />
      <div className="grid4">
        <Stat label={tt('進捗（実績／計画）', 'Progress (actual / plan)')} value={`${pace.done} / ${pace.plan}`} sub={pace.diff >= 0 ? tt('計画どおり', 'On plan') : tt(`${-pace.diff} 項目の遅れ`, `${-pace.diff} behind`)} tone={pace.diff < 0 ? 'warn' : ''} />
        <Stat label={tt('着地予想（期末）', 'Landing (end)')} value={`${pace.landing} / ${pace.total}`} sub={tt('今のペースが続いた場合', 'If the current pace holds')} />
        <Stat label={tt('テスト（最高点／目標）', 'Test (best / target)')} value={`${bestScore(s, uid) ?? '—'} / ${plan.target}`} />
        <Stat label={tt('同期の中の位置', 'Within cohort')} value={st.top ? tt(`上位 ${st.top}%`, `Top ${st.top}%`) : tt(`中央まであと ${st.toMedian}`, `${st.toMedian} to median`)} sub={st.top ? tt('名前は出ません', 'Anonymous') : tt('項目。名前は出ません', 'items. Anonymous')} />
      </div>
      <Card title={tt('進捗の予実と着地予想', 'Progress vs plan, with forecast')}><ProgressChart uid={uid} height={220} /></Card>
      <div className="grid2">
        <Card title={tt('成績', 'Scores')}><ScoreSummary uid={uid} target={plan.target} /></Card>
        <Card title={tt('科目ごとの予実', 'By subject')}>
          <table className="subj-pa"><thead><tr><th>{tt('科目', 'Subject')}</th><th className="num">{tt('計画', 'Plan')}</th><th className="num">{tt('実績', 'Actual')}</th><th>{tt('進み', 'Progress')}</th></tr></thead>
            <tbody>{subjects.map(g => <tr key={g.name}><td>{g.name}</td><td className="num">{g.plan}</td><td className="num">{g.done}</td><td><Bar value={g.done} max={g.total} tone={g.done < g.plan ? 'warn' : 'accent'} /></td></tr>)}</tbody></table>
        </Card>
      </div>
    </div>
  );
}
