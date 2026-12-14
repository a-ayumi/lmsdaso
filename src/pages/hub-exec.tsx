import { useState } from 'react';
import { useStore } from '../store';
import { useT } from '../i18n';
import { isComplete, learners } from '../logic';
import { bestScore, paceOf } from '../analytics';
import { Card, Modal, PageHead, Tabs } from '../components/ui';
import { PeriodBars } from '../components/charts';
import { DemoNote } from '../components/demo';
import { q, to } from '../nav';
import { CATALOG } from '../content/curriculum';
import type { L, State } from '../types';

const x = (ja: string, en: string): L => ({ ja, en });
type Gran = 'year' | 'quarter' | 'month' | 'week';
type Dim = 'all' | 'dept' | 'training';

/** Fiscal year = calendar year (January start). Monthly weights: heavier around the January/April intakes. */
const W = [10, 10, 9, 12, 9, 8, 7, 7, 8, 7, 7, 6];
const FY = 2027;
const DIM_DEPT: [L, number, number][] = [[x('アプリ開発部', 'App Development'), 0.34, 1.02], [x('インフラ事業部', 'Infrastructure'), 0.28, 1.1], [x('サポート部', 'Support'), 0.22, 0.95], [x('クラウド推進室', 'Cloud Office'), 0.16, 0.9]];
const DIM_TRAINING: [string, number, number][] = [['F1', 0.38, 1.08], ['F2', 0.14, 1], ['F3', 0.12, 0.7], ['SEC', 0.1, 1.05], ['AI1', 0.08, 1.2], ['BIZ', 0.08, 0.96], ['LDR', 0.1, 0.5]];
const COST_CAT: [L, number, number][] = [[x('講師', 'Instructors'), 48000, 1.04], [x('教材開発', 'Content development'), 18000, 1.18], [x('AI・インフラ', 'AI & infrastructure'), 6000, 0.82], [x('外部研修・会場', 'External & venues'), 12000, 0.95]];

interface Flow { annual: number; toDate: number; landing: number }
interface Metric {
  key: string; name: L; unit: L; kind: 'flow' | 'rate'; better: 'high' | 'low';
  flow?: Flow; rate?: { plan: number; actual: number; landing: number };
  read: L; dims?: boolean;
}

/** Elapsed share of each month at "today" (1 = over, 0 = future). */
function elapsed(today: string): number[] {
  const d = new Date(today + 'T00:00:00'); const m = d.getMonth();
  const dim = new Date(FY, m + 1, 0).getDate();
  return W.map((_, i) => (i < m ? 1 : i > m ? 0 : (d.getDate() - 1) / dim));
}
const planToDate = (annual: number, el: number[]) => W.reduce((t, w, i) => t + (annual * w) / 100 * el[i], 0);

/** Monthly series for a flow metric: plan, actual (elapsed part), expected (landing). */
function monthly(f: Flow, el: number[]) {
  const ptd = planToDate(f.annual, el) || 1;
  const remainingPlan = W.reduce((t, w, i) => t + (f.annual * w) / 100 * (1 - el[i]), 0) || 1;
  return W.map((w, i) => {
    const plan = (f.annual * w) / 100;
    const actual = el[i] > 0 ? (f.toDate * plan * el[i]) / ptd : null;
    const rest = (plan * (1 - el[i]) * (f.landing - f.toDate)) / remainingPlan;
    return { plan, actual, landing: (actual ?? 0) + rest };
  });
}

function buckets(g: Gran, today: string, lang: 'ja' | 'en') {
  const mLabel = (i: number) => (lang === 'ja' ? `${i + 1}月` : new Date(FY, i, 1).toLocaleString('en-US', { month: 'short' }));
  if (g === 'year') return [{ label: `FY${FY}`, months: [...Array(12).keys()], share: () => 1 }];
  if (g === 'quarter') return [0, 1, 2, 3].map(q => ({ label: `Q${q + 1}`, months: [q * 3, q * 3 + 1, q * 3 + 2], share: () => 1 }));
  if (g === 'month') return W.map((_, i) => ({ label: mLabel(i), months: [i], share: () => 1 }));
  // weeks: 4 before, this week, 3 after — share of the month a 7-day window covers
  const d = new Date(today + 'T00:00:00');
  const monday = new Date(d); monday.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return [-4, -3, -2, -1, 0, 1, 2, 3].map(k => {
    const st = new Date(monday); st.setDate(monday.getDate() + k * 7);
    const m = st.getMonth(); const dim = new Date(FY, m + 1, 0).getDate();
    return { label: `${st.getMonth() + 1}/${st.getDate()}`, months: [m], share: () => 7 / dim, start: st };
  });
}

export function useMetrics(s: State): Metric[] {
  const el = elapsed(s.today);
  const jan = learners(s, 'C2701').map(u => u.id);
  const f1Done = jan.filter(id => isComplete(s, id)).length;
  const f1OnTime = jan.filter(id => paceOf(s, id).landing >= s.items.length).length;
  const f1Ratio = jan.reduce((t, id) => t + paceOf(s, id).landing / s.items.length, 0) / Math.max(1, jan.length);
  const tested = jan.map(id => bestScore(s, id)).filter((v): v is number => v !== undefined);
  const avgScore = tested.length ? Math.round(tested.reduce((t, v) => t + v, 0) / tested.length) : 0;
  const video = jan.filter(id => (s.early[id]?.videoChapterDoneDay ?? 99) <= 7).length;
  const reflected = s.feedback.filter(f => f.status === 'reflected').length + s.materials.filter(m => m.versions.length > 1).length;
  const boardLive = ((s.kv.board as { stage: string }[] | undefined) ?? []).filter(c => c.stage === 'published').length || 1;
  const sat = s.surveys.length ? s.surveys.reduce((t, a) => t + a.rating, 0) / s.surveys.length : 3.8;

  const budget = COST_CAT.reduce((t, c) => t + c[1], 0) / 10; // 万円
  const costToDate = COST_CAT.reduce((t, c) => t + planToDate(c[1] / 10, el) * c[2], 0);
  const costLanding = COST_CAT.reduce((t, c) => { const ptd = planToDate(c[1] / 10, el); return t + ptd * c[2] + (c[1] / 10 - ptd) * (1 + (c[2] - 1) * 0.5); }, 0);
  const compAnnual = 420, compToDate = 36 + f1Done;
  const compLanding = Math.round(compAnnual * Math.min(1.05, f1Ratio / 0.92));
  const ptdComp = planToDate(compAnnual, el);
  const r1 = (v: number) => Math.round(v * 10) / 10;
  return [
    { key: 'cost', name: x('研修費用', 'Training spend'), unit: x('万円', '×10k JPY'), kind: 'flow', better: 'low', dims: true,
      flow: { annual: budget, toDate: Math.round(costToDate), landing: Math.round(costLanding) },
      read: x('教材開発が予算比 +18%（F1 v2 の改訂を前倒し）。AI・インフラは −18% で一部相殺。改訂の効果が2月生で確認できれば、下期の教材開発費は計画内に戻る読み。', 'Content development is +18% (F1 v2 pulled forward), partly offset by AI/infra at −18%. If the revision proves itself with the February cohort, content spend returns to plan in H2.') },
    { key: 'completion', name: x('修了者数', 'Completions'), unit: x('名', 'people'), kind: 'flow', better: 'high', dims: true,
      flow: { annual: compAnnual, toDate: compToDate, landing: compLanding },
      read: x(`F1 1月生は期末までに平均 ${Math.round(f1Ratio * 100)}% の項目を終える見込み（計画 92%）。期限どおり全項目を終えそうなのは ${f1OnTime}/50 名で、追加学習の効果が着地を左右します。`, `F1 January is on course to finish ${Math.round(f1Ratio * 100)}% of items by the end (plan 92%); ${f1OnTime}/50 will finish everything on time. Extra learning decides the landing.`) },
    { key: 'score', name: x('平均成績（テスト最高点）', 'Average score (best test)'), unit: x('点', 'pts'), kind: 'rate', better: 'high',
      rate: { plan: 75, actual: avgScore, landing: Math.min(100, avgScore + 2) },
      read: x('再受験で最高点を採用するため、期末にかけて 1〜2 点上がるのが通例。', 'Best-of attempts usually lift the average 1–2 points by the end.') },
    { key: 'curriculum', name: x('カリキュラム充足（今年度の新規・改訂公開）', 'Curriculum readiness (new or revised, this FY)'), unit: x('本', 'items'), kind: 'flow', better: 'high',
      flow: { annual: 48, toDate: boardLive + s.materials.filter(m => m.versions.length > 1).length + 2, landing: 44 },
      read: x('F3・LDR の教材が準備中。F3 は開講を Q3 にずらせば計画内。', 'F3 and LDR content is still in preparation. Moving F3 to Q3 keeps it on plan.') },
    { key: 'view', name: x('カリキュラム視聴率（7日以内に動画を最後まで）', 'Viewing rate (video finished within 7 days)'), unit: x('%', '%'), kind: 'rate', better: 'high',
      rate: { plan: 90, actual: Math.round((video / Math.max(1, jan.length)) * 100), landing: Math.min(100, Math.round((video / Math.max(1, jan.length)) * 100) + 4) },
      read: x('動画 03:25 での離脱が主因。v2 で補足を入れた2月生の数字で確認します。', 'Drop-off at 03:25 is the main cause; the February cohort on v2 will confirm the fix.') },
    { key: 'satisfaction', name: x('カリキュラム満足度', 'Satisfaction'), unit: x('/ 5', '/ 5'), kind: 'rate', better: 'high',
      rate: { plan: 4.0, actual: r1(sat), landing: r1(Math.min(5, sat + 0.1)) },
      read: x('「動画が速い」「演習の手順が分からない」が低評価の理由の上位。', 'Top complaints: "video too fast", "exercise steps unclear".') },
    { key: 'improve', name: x('改善の進捗（反映した修正）', 'Improvements shipped'), unit: x('件', 'items'), kind: 'flow', better: 'high',
      flow: { annual: 40, toDate: 4 + reflected, landing: Math.round(40 * Math.min(1.1, (4 + reflected) / Math.max(1, planToDate(40, el)))) },
      read: x('受講生の質問から修正までの平均は 6 日。講師レビュー待ちが一番の滞留。', 'Question-to-fix averages 6 days; waiting for instructor review is the biggest delay.') },
    { key: 'roi', name: x('投資効果：修了者1人あたり費用', 'ROI: spend per completion'), unit: x('万円/名', '×10k/person'), kind: 'rate', better: 'low',
      rate: { plan: r1(budget / compAnnual), actual: r1(costToDate / Math.max(1, compToDate)), landing: r1(costLanding / Math.max(1, compLanding)) },
      read: x(`期初は修了者が少ないため高く出ます（計画の同時点では ${r1(planToDate(budget, el) / Math.max(1, ptdComp))} 万円）。見るべきは着地。`, `Early in the year few have completed, so it reads high (plan at the same point: ${r1(planToDate(budget, el) / Math.max(1, ptdComp))}). Watch the landing.`) },
  ];
}

/** Where an actual figure drills down to (the people behind it, on the KPI page). */
const DRILL: Record<string, string> = {
  completion: to('/kpi', { f: 'done', at: 'kpi-who' }),
  score: to('/kpi', { at: 'kpi-ai' }),
  view: to('/kpi', { at: 'kpi-funnel' }),
};

export function Finance() {
  const { state: s } = useStore();
  const { L, tt, lang } = useT();
  const [gran, setGran] = useState<Gran>('year');
  const [dim, setDim] = useState<Dim>('all');
  const [sel, setSel] = useState(() => q('m') || 'cost');
  const [price, setPrice] = useState(false);
  const metrics = useMetrics(s);
  const el = elapsed(s.today);
  const bs = buckets(gran, s.today, lang);
  const curIdx = gran === 'week' ? 4 : gran === 'year' ? 0 : gran === 'quarter' ? Math.floor(new Date(s.today).getMonth() / 3) : new Date(s.today).getMonth();
  const fmt = (v: number, m: Metric) => (m.unit.ja === '/ 5' || m.key === 'roi' ? v.toFixed(1) : Math.round(v).toLocaleString());

  /** Current-period numbers for a metric. */
  const period = (m: Metric) => {
    if (m.rate) return { plan: m.rate.plan, ptd: m.rate.plan, actual: m.rate.actual, landing: m.rate.landing };
    const ser = monthly(m.flow!, el); const b = bs[curIdx];
    const sum = (f: (r: typeof ser[0], i: number) => number) => b.months.reduce((t, i) => t + f(ser[i], i) * b.share(), 0);
    const weekPast = gran === 'week' ? 1 : 0;
    return {
      plan: sum(r => r.plan),
      ptd: sum((r, i) => r.plan * (weekPast ? el[i] > 0 ? 1 : 0 : el[i])),
      actual: sum(r => r.actual ?? 0),
      landing: sum(r => r.landing),
    };
  };
  const cur = metrics.find(m => m.key === sel)!;
  const chartRows = cur.flow ? (() => {
    const ser = monthly(cur.flow, el);
    if (gran === 'year') {
      return [
        { label: `FY${FY - 2}`, plan: cur.flow.annual * 0.82, actual: cur.flow.annual * 0.8, forecast: null },
        { label: `FY${FY - 1}`, plan: cur.flow.annual * 0.9, actual: cur.flow.annual * 0.93, forecast: null },
        { label: `FY${FY}`, plan: cur.flow.annual, actual: null, forecast: cur.flow.landing },
      ];
    }
    return bs.map((b, k) => {
      const plan = b.months.reduce((t, i) => t + ser[i].plan * b.share(), 0);
      const past = gran === 'week' ? k < 4 : b.months.every(i => el[i] === 1);
      const now = gran === 'week' ? k === 4 : b.months.some(i => el[i] > 0 && el[i] < 1);
      const act = b.months.reduce((t, i) => t + (ser[i].actual ?? 0) * b.share(), 0);
      const land = b.months.reduce((t, i) => t + ser[i].landing * b.share(), 0);
      return { label: b.label, plan: Math.round(plan), actual: past || now ? Math.round(act) : null, forecast: past ? null : Math.round(land) };
    });
  })() : null;

  const dimRows = (() => {
    if (!cur.dims || dim === 'all') {
      if (cur.key !== 'cost') return null;
      return COST_CAT.map(([n, b, f]) => { const ptd = planToDate(b / 10, el); return { name: L(n), plan: b / 10, actual: ptd * f, landing: ptd * f + (b / 10 - ptd) * (1 + (f - 1) * 0.5), ptd }; });
    }
    const p = cur.flow!;
    const list: [string, number, number][] = dim === 'dept' ? DIM_DEPT.map(([n, sh, f]) => [L(n), sh, f]) : DIM_TRAINING.map(([id, sh, f]) => [L(CATALOG.find(c => c.id === id)!.name), sh, f]);
    const ptd = planToDate(p.annual, el);
    return list.map(([name, sh, f]) => ({ name, plan: p.annual * sh, ptd: ptd * sh, actual: p.toDate * sh * (cur.better === 'low' ? f : 2 - f), landing: p.landing * sh * (cur.better === 'low' ? (1 + f) / 2 : (3 - f) / 2) }));
  })();

  const verdict = (m: Metric, landing: number, plan: number) => {
    const ratio = m.better === 'high' ? landing / plan : plan / landing;
    return ratio >= 0.98 ? 'good' : ratio >= 0.9 ? 'warn' : 'bad';
  };
  const gLabel: Record<Gran, string> = { year: tt('年次', 'Year'), quarter: tt('四半期', 'Quarter'), month: tt('月次', 'Month'), week: tt('週次', 'Week') };

  return (
    <div className="stack">
      <PageHead title={tt('お金と成果', 'Money & results')} route="/finance" lead={tt(`${FY}年度（1月始まり）。どの指標も「計画・実績・達成率・着地予想」を同じ形で並べます。着地予想は今のペースを延ばした値です。`, `FY${FY} (January start). Every metric shows plan, actual, achievement and landing in the same shape. Landing extends the current pace.`)} />
      <div className="filters-row">
        <Tabs value={gran} onChange={setGran} options={(['year', 'quarter', 'month', 'week'] as Gran[]).map(g => [g, gLabel[g]])} />
        <Tabs value={dim} onChange={setDim} options={[['all', tt('全体', 'All')], ['dept', tt('部署別', 'By department')], ['training', tt('研修別', 'By training')]]} />
        <span className="muted small">{tt('対象期間：', 'Period: ')}<b>{bs[curIdx].label}</b></span>
      </div>

      <Card title={tt('指標の予実（行を押すと下のグラフと内訳が切り替わります）', 'Metrics vs plan (click a row to chart it)')}>
        <div className="scroll"><table className="pa-table">
          <thead><tr><th>{tt('指標', 'Metric')}</th><th className="num">{tt('計画', 'Plan')}</th><th className="num">{tt('実績', 'Actual')}</th><th className="num">{tt('達成率', 'vs plan to date')}</th><th className="num">{tt('着地予想', 'Landing')}</th><th className="num">{tt('計画差', 'Gap')}</th><th>{tt('読み', 'Reading')}</th></tr></thead>
          <tbody>{metrics.map(m => {
            const p = period(m);
            const ach = p.ptd ? (m.better === 'high' ? p.actual / p.ptd : p.ptd / Math.max(0.0001, p.actual)) * 100 : 0;
            const gap = p.landing - p.plan;
            const v = verdict(m, p.landing, p.plan);
            return (
              <tr key={m.key} className={`click ${sel === m.key ? 'sel' : ''}`} onClick={() => setSel(m.key)}>
                <td><b>{L(m.name)}</b> <span className="muted small">{L(m.unit)}</span>{m.kind === 'rate' && gran !== 'year' && <span className="muted tiny"> {tt('（年度）', '(FY)')}</span>}</td>
                <td className="num">{fmt(p.plan, m)}</td>
                <td className="num">{DRILL[m.key] ? <a className="cell-link" href={DRILL[m.key]} onClick={e => e.stopPropagation()} title={tt('対象の受講生を見る', 'See the learners')}>{fmt(p.actual, m)}</a> : fmt(p.actual, m)}</td>
                <td className="num">{p.ptd > 0.01 * p.plan ? <span className={`pill ${v}`}>{Math.round(ach)}%</span> : <span className="muted small">{tt('期間の始め', 'Just started')}</span>}</td>
                <td className="num"><b>{fmt(p.landing, m)}</b></td>
                <td className={`num ${(m.better === 'high' ? gap < 0 : gap > 0) ? 'neg' : 'pos'}`}>{gap > 0 ? '+' : ''}{fmt(gap, m)}</td>
                <td className="small read">{L(m.read)}</td>
              </tr>
            );
          })}</tbody>
        </table></div>
        <p className="muted small">{tt('実績に下線がある指標は、押すとその数に含まれる受講生を「改訂の効果」画面で見られます。読みは数字から自動で作られます。', 'Underlined actuals open the learners behind them on the Revision effect page. Readings are generated from the numbers.')}</p>
        <p className="muted small">{tt('達成率＝同じ時点までの計画に対する実績。費用・1人あたり費用は少ないほど良いので、計画÷実績で計算します。', 'Achievement = actual vs plan up to the same point. For spend and cost per completion lower is better, so it is plan ÷ actual.')}</p>
      </Card>

      <div className="grid2">
        <Card title={`${L(cur.name)} — ${gLabel[gran]}`}>
          {chartRows ? <PeriodBars rows={chartRows} unit={L(cur.unit)} labels={{ plan: tt('計画', 'Plan'), actual: tt('実績', 'Actual'), forecast: tt('着地予想', 'Landing') }} />
            : <div className="rate-box"><p>{tt('この指標は割合のため、期間で積み上げず年度の値で見ます。', 'A rate — shown for the fiscal year rather than per period.')}</p>
              <dl className="facts small-facts"><div><dt>{tt('計画', 'Plan')}</dt><dd>{fmt(cur.rate!.plan, cur)}</dd></div><div><dt>{tt('実績', 'Actual')}</dt><dd>{fmt(cur.rate!.actual, cur)}</dd></div><div><dt>{tt('着地予想', 'Landing')}</dt><dd>{fmt(cur.rate!.landing, cur)}</dd></div></dl></div>}
        </Card>
        <Card title={dim === 'all' ? tt('内訳（費目別）', 'Breakdown (by category)') : dim === 'dept' ? tt('部署別', 'By department') : tt('研修別', 'By training')}
          actions={cur.key === 'roi' || cur.key === 'completion' ? <button className="ghost small" onClick={() => setPrice(true)}>{tt('参考：配属単価を見る', 'Reference: placement rates')}</button> : undefined}>
          {dimRows ? <table className="tight"><thead><tr><th /><th className="num">{tt('年間計画', 'FY plan')}</th><th className="num">{tt('実績', 'Actual')}</th><th className="num">{tt('着地', 'Landing')}</th><th className="num">{tt('差', 'Gap')}</th></tr></thead>
            <tbody>{dimRows.map(r => { const g = r.landing - r.plan; return <tr key={r.name}><td>{r.name}</td><td className="num">{fmt(r.plan, cur)}</td><td className="num">{fmt(r.actual, cur)}</td><td className="num"><b>{fmt(r.landing, cur)}</b></td><td className={`num ${(cur.better === 'high' ? g < 0 : g > 0) ? 'neg' : 'pos'}`}>{g > 0 ? '+' : ''}{fmt(g, cur)}</td></tr>; })}</tbody></table>
            : <p className="muted">{tt('この指標は部署・研修別の内訳がありません。費用か修了者数を選ぶと内訳が出ます。', 'No breakdown for this metric. Pick spend or completions.')}</p>}
        </Card>
      </div>
      <DemoNote>{tt('金額・部署別の配分・過年度の値は架空です。修了・成績・視聴は画面内の受講記録から計算しています。', 'Amounts, department splits and prior years are fictional. Completion, scores and viewing are computed from the demo records.')}</DemoNote>
      {price && <Modal title={tt('参考：修了者の初回配属単価', 'Reference: first placement rate of graduates')} onClose={() => setPrice(false)}>
        <p className="muted small">{tt('営業システムから週次の CSV で取り込む参考値です（毎週月曜に更新）。単価は研修以外の要因でも変わるため、研修の効果そのものとしては扱いません。', 'Imported weekly by CSV from the sales system (updated every Monday), for reference. Rates depend on much more than training, so they are not treated as the training\'s effect.')}</p>
        <table className="tight"><thead><tr><th>{tt('研修', 'Training')}</th><th className="num">{tt('修了者', 'Graduates')}</th><th className="num">{tt('平均単価（月額・万円）', 'Avg monthly rate (×10k)')}</th><th className="num">{tt('未修了者との差', 'vs non-graduates')}</th></tr></thead>
          <tbody>{([['F1', 46, 52, 6], ['F2', 18, 61, 8], ['SEC', 11, 66, 9], ['AI1', 9, 63, 5]] as const).map(([id, n, p, d]) => <tr key={id}><td>{L(CATALOG.find(c => c.id === id)!.name)}</td><td className="num">{n}</td><td className="num">{p}</td><td className="num pos">+{d}</td></tr>)}</tbody></table>
        <DemoNote>{tt('配属単価は架空の値です。', 'Placement rates are fictional.')}</DemoNote>
      </Modal>}
    </div>
  );
}
