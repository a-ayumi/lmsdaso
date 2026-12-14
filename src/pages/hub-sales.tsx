import { useState } from 'react';
import { useKV, useStore } from '../store';
import { useT } from '../i18n';
import { download, fmtDate, isComplete, learners, toCsv, userById } from '../logic';
import { bestScore, lastGrade, paceOf, standing } from '../analytics';
import { Badge, Bar, Card, FilterNote, GradeBadge, PageHead } from '../components/ui';
import { flashTo, q } from '../nav';
import { Radar } from './ext-learner';
import { Icon } from '../components/icons';
import { DemoNote } from '../components/demo';
import { toast } from '../toast';
import type { L, State } from '../types';

const x = (ja: string, en: string): L => ({ ja, en });
const DEPTS: [string, string][] = [['インフラ事業部', 'Infrastructure'], ['アプリ開発部', 'App Development'], ['クラウド推進室', 'Cloud Office'], ['サポート部', 'Support']];

/** Skill estimate (1–5) from records: knowledge ← test, output ← report, hands-on ← exercise, attendance ← pace. */
function skills(s: State, id: string): number[] {
  const best = bestScore(s, id) ?? 50, g = lastGrade(s, id).percent ?? 55, p = paceOf(s, id);
  const pace = Math.max(1, Math.min(5, 3 + p.diff / 2));
  const k = Number(id.slice(1));
  const c = (v: number) => Math.max(1, Math.min(5, Math.round(v * 2) / 2));
  return [c(2.5 + (k % 3) / 2), c(g / 22), c(g / 20), c(best / 20), c(s.progress[id]?.I03?.status === 'done' ? 4 : 2.5), c(3 + (k % 2) / 2), c(2.5 + (k % 4) / 3), c(3.5), c(pace)];
}
function flagOf(s: State, id: string): 'late' | 'strong' | null {
  const p = paceOf(s, id), b = bestScore(s, id), g = lastGrade(s, id).grade;
  if (p.diff <= -2) return 'late';
  if (p.diff >= 0 && ((b ?? 0) >= 85 || g === 'S' || g === 'A')) return 'strong';
  return null;
}

export function Accounts() {
  const { state: s, actions } = useStore();
  const { L, tt } = useT();
  const [dept, setDept0] = useState(() => q('d') || 'all');
  const [flag, setFlag] = useState<'' | 'late' | 'strong' | 'done'>(() => (q('flag') as '' | 'late' | 'strong' | 'done'));
  const setDept = (d: string) => { setDept0(d); setFlag(''); };
  const pick = (d: string, f: '' | 'late' | 'strong' | 'done') => { setDept0(d); setFlag(f); setTimeout(() => flashTo('acct-list'), 30); };
  const [cmp, setCmp] = useState<string[]>([]);
  const ids = learners(s, 'C2701').filter(u => dept === 'all' || u.dept?.ja === dept).map(u => u.id);
  const rows = ids.map(id => ({ id, p: paceOf(s, id), best: bestScore(s, id), g: lastGrade(s, id).grade, flag: flagOf(s, id), done: isComplete(s, id) }))
    .filter(r => !flag || (flag === 'done' ? r.done : r.flag === flag));
  const flagName = { late: tt('遅れ気味', 'Behind'), strong: tt('有望', 'Promising'), done: tt('修了', 'Done') };
  const byDept = DEPTS.map(([ja, en]) => { const r = learners(s, 'C2701').filter(u => u.dept?.ja === ja).map(u => u.id); return { ja, en, n: r.length, late: r.filter(id => flagOf(s, id) === 'late').length, strong: r.filter(id => flagOf(s, id) === 'strong').length, avg: Math.round(r.reduce((t, id) => t + paceOf(s, id).done, 0) / Math.max(1, r.length) * 10) / 10 }; });
  const toggle = (id: string) => setCmp(cmp.includes(id) ? cmp.filter(z => z !== id) : cmp.length >= 3 ? [...cmp.slice(1), id] : [...cmp, id]);
  const exportCsv = () => {
    download(`accounts_${dept}.csv`, toCsv([[tt('氏名', 'Name'), tt('部署', 'Dept'), tt('進捗', 'Done'), tt('計画差', 'Gap'), tt('テスト', 'Test'), 'AI'], ...rows.map(r => [L(userById(s, r.id)?.name), L(userById(s, r.id)?.dept), r.p.done, r.p.diff, r.best ?? '', r.g ?? ''])]));
    actions.logExport('accounts');
  };
  return (
    <div className="stack">
      <PageHead title={tt('担当の受講生', 'My accounts')} route="/accounts" lead={tt('担当組織の受講生だけを表示します。「遅れ気味」「有望」の印は記録から自動で付きます。最大3名まで並べて比べられます。', 'Only learners in your accounts. "Behind" and "Promising" flags come from the records. Compare up to 3 side by side.')}
        actions={<><select value={dept} onChange={e => setDept(e.target.value)} aria-label="dept"><option value="all">{tt('すべての担当組織', 'All accounts')}</option>{DEPTS.map(([ja, en]) => <option key={ja} value={ja}>{tt(ja, en)}</option>)}</select><button className="ghost small" onClick={exportCsv}>CSV</button></>} />
      <div className="grid4">{byDept.map(d => (
        <div key={d.ja} className={`stat acct ${dept === d.ja ? 'on' : ''}`}>
          <button className="acct-main" onClick={() => pick(dept === d.ja && !flag ? 'all' : d.ja, '')}>
            <span className="stat-label">{tt(d.ja, d.en)}<span className="stat-go" aria-hidden>→</span></span><span className="stat-value">{d.n}<span className="muted small"> {tt('名', '')}</span></span>
          </button>
          <span className="stat-sub">{tt(`平均 ${d.avg} 項目`, `avg ${d.avg} items`)} ・ <button className="cell-link neg" disabled={!d.late} onClick={() => pick(d.ja, 'late')}>{tt(`遅れ ${d.late}`, `${d.late} behind`)}</button> ・ <button className="cell-link pos" disabled={!d.strong} onClick={() => pick(d.ja, 'strong')}>{tt(`有望 ${d.strong}`, `${d.strong} promising`)}</button></span>
        </div>
      ))}</div>
      {cmp.length > 0 && <Card title={tt(`比較（${cmp.length}名）`, `Compare (${cmp.length})`)} actions={<button className="ghost small" onClick={() => setCmp([])}>{tt('クリア', 'Clear')}</button>}>
        <div className="cmp" style={{ gridTemplateColumns: `repeat(${cmp.length}, minmax(0, 1fr))` }}>{cmp.map(id => { const p = paceOf(s, id); return (
          <div key={id} className="cmp-col">
            <b>{L(userById(s, id)?.name)}</b><span className="muted small">{L(userById(s, id)?.dept)}</span>
            <Radar values={skills(s, id)} />
            <dl className="kv"><dt>{tt('進捗', 'Done')}</dt><dd>{p.done}/{p.total}（{p.diff >= 0 ? '+' : ''}{p.diff}）</dd><dt>{tt('テスト', 'Test')}</dt><dd>{bestScore(s, id) ?? '—'}</dd><dt>AI</dt><dd><GradeBadge grade={lastGrade(s, id).grade} /></dd><dt>{tt('同期内', 'Cohort')}</dt><dd>{(() => { const st = standing(s, id); return st.top ? tt(`上位 ${st.top}%`, `Top ${st.top}%`) : tt(`中央まであと ${st.toMedian} 項目`, `${st.toMedian} to median`); })()}</dd></dl>
            <a className="btn small" href={`#/proposal/${id}`}>{tt('提案資料を作る', 'Make proposal')}</a>
          </div>); })}</div>
      </Card>}
      <Card id="acct-list" title={tt(`一覧（${rows.length}名）`, `List (${rows.length})`)}>
        {(flag || dept !== 'all') && <FilterNote label={<>{dept !== 'all' ? tt(dept, DEPTS.find(([j]) => j === dept)?.[1] ?? dept) : tt('すべての担当組織', 'All accounts')}{flag && <> ・ {flagName[flag]}</>}</>} onClear={() => pick('all', '')} />}
        <div className="scroll"><table className="tight">
          <thead><tr><th>{tt('比較', 'Cmp')}</th><th>{tt('受講生', 'Learner')}</th><th>{tt('部署', 'Dept')}</th><th>{tt('進捗', 'Done')}</th><th className="num">{tt('計画差', 'Gap')}</th><th className="num">{tt('テスト', 'Test')}</th><th>AI</th><th>{tt('印', 'Flag')}</th><th /></tr></thead>
          <tbody>{rows.sort((a, b) => (a.flag === 'strong' ? -1 : 0) - (b.flag === 'strong' ? -1 : 0) || a.p.diff - b.p.diff).map(r => (
            <tr key={r.id} className={cmp.includes(r.id) ? 'sel' : ''}>
              <td><input type="checkbox" checked={cmp.includes(r.id)} onChange={() => toggle(r.id)} aria-label={r.id} /></td>
              <td className="nowrap"><b>{L(userById(s, r.id)?.name)}</b></td><td className="small">{L(userById(s, r.id)?.dept)}</td>
              <td><Bar value={r.p.done} max={r.p.total} tone={r.p.diff < 0 ? 'warn' : 'accent'} /></td>
              <td className={`num ${r.p.diff < 0 ? 'neg' : ''}`}>{r.p.diff > 0 ? '+' : ''}{r.p.diff}</td><td className="num">{r.best ?? '—'}</td><td><GradeBadge grade={r.g} /></td>
              <td>{r.flag === 'late' ? <button className="cell-link" onClick={() => pick(dept, 'late')}><Badge tone="red">{flagName.late}</Badge></button> : r.flag === 'strong' ? <button className="cell-link" onClick={() => pick(dept, 'strong')}><Badge tone="green">{flagName.strong}</Badge></button> : r.done ? <button className="cell-link" onClick={() => pick(dept, 'done')}><Badge tone="blue">{flagName.done}</Badge></button> : null}</td>
              <td><a className="small" href={`#/proposal/${r.id}`}>{tt('提案資料', 'Proposal')} →</a></td>
            </tr>
          ))}</tbody>
        </table></div>
      </Card>
    </div>
  );
}

export function Proposal({ id }: { id: string }) {
  const { state: s } = useStore();
  const { L, tt, lang } = useT();
  const u = userById(s, id);
  const [client, setClient] = useKV<string>(`prop:client:${id}`, tt('株式会社サンプル商事 情報システム部', 'Sample Trading Co., IT department'));
  const [shown, setShown] = useKV<Record<string, boolean>>(`prop:show:${id}`, { skills: true, trainings: true, scores: false, remark: true, certs: true });
  const [rec, setRec] = useKV<string>(`prop:rec:${id}`, '');
  if (!u || u.role !== 'learner') return <p>{tt('見つかりません。', 'Not found.')}</p>;
  const p = paceOf(s, id);
  const sk = skills(s, id);
  const draft = () => {
    const strong = sk[3] >= 4 ? tt('ネットワークの基礎知識が確かで', 'solid networking knowledge') : tt('基礎を着実に身につけており', 'steadily built fundamentals');
    setRec(tt(`${L(u.name)}は F1 IT基礎で${strong}、疎通確認の報告書では確認手順と結果を表に整理して説明できています。障害時の切り分けを手順どおりに進められるため、運用・監視の補助から参画し、半年でインフラ構築の一部を担えると考えます。`,
      `${u.name.en} has ${strong} from F1 IT fundamentals and wrote a clear, tabulated connectivity-check report. They follow troubleshooting steps reliably, so they can start in operations support and take on parts of infrastructure build within six months.`));
    toast(x('AIが推薦文の下書きを作りました。確認して直してください', 'AI drafted the recommendation — review and edit it'));
  };
  const opt = (k: string, label: string) => <label className="row gap small"><input type="checkbox" checked={!!shown[k]} onChange={e => setShown({ ...shown, [k]: e.target.checked })} />{label}</label>;
  return (
    <div className="stack">
      <PageHead title={tt('提案資料', 'Proposal')} route="/proposal" lead={tt('顧客に出す人材の紹介資料です。載せる項目を選び、AIの下書きをもとに推薦文を書きます。点数は既定で非表示です。', 'A profile to send to a client. Choose what to include and write the recommendation from an AI draft. Scores are hidden by default.')}
        actions={<><a className="btn ghost small" href="#/accounts">← {tt('一覧', 'List')}</a><button className="small" onClick={() => window.print()}><Icon name="file" size={14} />{tt('印刷・PDF', 'Print / PDF')}</button></>} />
      <div className="prop-layout">
        <Card title={tt('載せる内容', 'Include')} className="prop-side">
          <label className="field">{tt('提出先', 'Client')}<input value={client} onChange={e => setClient(e.target.value)} /></label>
          {opt('skills', tt('スキルの図', 'Skill map'))}{opt('trainings', tt('研修の履歴', 'Training history'))}{opt('certs', tt('資格', 'Certifications'))}{opt('remark', tt('講師の所見', 'Instructor remark'))}{opt('scores', tt('点数・評価（社内向け情報）', 'Scores & grades (internal)'))}
          <button className="ghost" onClick={draft}><Icon name="cpu" size={14} />{tt('推薦文をAIで下書き', 'Draft recommendation with AI')}</button>
          <p className="muted tiny">{tt('研修の修了を実務経験と同じには書きません。', 'Training is never presented as work experience.')}</p>
        </Card>
        <article className="proposal">
          <header><p className="eyebrow">{tt('人材のご紹介', 'Candidate profile')}</p><h2>{L(u.name)}</h2><p className="muted">{client} {tt('御中', '')} ／ {fmtDate(s.today, lang)}</p></header>
          <section className="prop-sum">
            <div><dt>{tt('所属', 'Unit')}</dt><dd>{L(u.dept)}</dd></div>
            <div><dt>{tt('受講中の研修', 'Training')}</dt><dd>F1 IT基礎 {p.done >= p.total ? tt('（修了）', '(completed)') : tt(`（${Math.round(p.done / p.total * 100)}%）`, `(${Math.round(p.done / p.total * 100)}%)`)}</dd></div>
            <div><dt>{tt('想定する役割', 'Suggested role')}</dt><dd>{tt('運用・監視の補助 → インフラ構築', 'Ops support → infrastructure build')}</dd></div>
          </section>
          <section><h3>{tt('推薦文', 'Recommendation')}</h3>
            <textarea rows={5} value={rec} onChange={e => setRec(e.target.value)} placeholder={tt('「推薦文をAIで下書き」を押すか、直接書いてください。', 'Press "Draft with AI" or write directly.')} /></section>
          {shown.skills && <section className="prop-skill"><h3>{tt('スキル（記録にもとづく5段階）', 'Skills (1–5, from records)')}</h3><Radar values={sk} /></section>}
          {shown.trainings && <section><h3>{tt('研修の履歴', 'Training history')}</h3>
            <table className="tight"><tbody>
              <tr><td>F1 IT基礎</td><td>{tt('ネットワーク・セキュリティ・Linux・DB・クラウドの基礎', 'Networking, security, Linux, DB and cloud basics')}</td><td>{p.done >= p.total ? tt('修了', 'Completed') : tt('受講中', 'In progress')}</td></tr>
              <tr><td>{tt('ビジネス基礎（新人）', 'Business basics')}</td><td>{tt('報連相・文書・コンプライアンス', 'Reporting, documents, compliance')}</td><td>{tt('修了', 'Completed')}</td></tr>
            </tbody></table></section>}
          {shown.certs && <section><h3>{tt('資格', 'Certifications')}</h3><p>{tt('基本情報技術者（取得見込み 2027年4月）', 'Fundamental IT Engineer (expected April 2027)')}</p></section>}
          {shown.remark && <section><h3>{tt('講師の所見', 'Instructor remark')}</h3><p>{tt('質問の仕方が具体的で、つまずいた箇所を自分で特定できる。差し戻しへの対応が早い。', 'Asks specific questions and pinpoints where they are stuck. Responds quickly to feedback.')}</p></section>}
          {shown.scores && <section className="internal"><h3>{tt('点数・評価', 'Scores')} <Badge tone="amber">{tt('社内向け', 'Internal')}</Badge></h3><p>{tt('確認テスト', 'Test')} {bestScore(s, id) ?? '—'} ／ {tt('報告書AI評価', 'Report')} {lastGrade(s, id).grade ?? '—'}</p></section>}
        </article>
      </div>
      <DemoNote>{tt('提出先・資格・講師の所見は架空です。', 'Client, certifications and remarks are fictional.')}</DemoNote>
    </div>
  );
}
