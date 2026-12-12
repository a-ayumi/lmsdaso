import { useStore } from '../store';
import { useT } from '../i18n';
import { addDays, bucketOf, cohortOf, fmtDate, latest, userById } from '../logic';
import { currentStage, PATHS, trainingState, type PathDef, type StageDef, type TrainingState } from '../analytics';
import { Badge, Bar, BucketBadge, Card, Empty, PageHead } from '../components/ui';
import { Icon } from '../components/icons';
import { CATALOG, STATUS_LABEL, type Training } from '../content/curriculum';
import { itemLink } from './learner';
import { usePlan } from './hub-learner';
import type { Item, L, Material, State } from '../types';

const x = (ja: string, en: string): L => ({ ja, en });

// ---------------------------------------------------------------- model helpers

/** F1 items of one subject, in curriculum order. */
export function subjectItems(s: State, subjectJa: string): Item[] {
  return s.items.filter(i => s.materials.find(m => m.id === i.materialId)?.subject.ja === subjectJa);
}
export function subjectMaterials(s: State, subjectJa: string): Material[] {
  const ids: string[] = [];
  subjectItems(s, subjectJa).forEach(i => { if (i.materialId && !ids.includes(i.materialId)) ids.push(i.materialId); });
  return ids.map(id => s.materials.find(m => m.id === id)!).filter(Boolean);
}
/** Index (1-based) of the subject the learner is on now: first one with unfinished items. */
export function currentSubject(s: State, uid: string): number {
  const f1 = CATALOG[0];
  const k = f1.subjects.findIndex(sub => subjectItems(s, sub.name.ja).some(i => s.progress[uid]?.[i.id]?.status !== 'done'));
  return k < 0 ? f1.subjects.length : k + 1;
}
function usePath(): { path: PathDef; isLearner: boolean; uid: string } {
  const { state: s } = useStore();
  const uid = s.sessionUserId;
  const [plan] = usePlan(uid);
  return { path: PATHS.find(p => p.id === plan.pathId) ?? PATHS[0], isLearner: userById(s, uid)?.role === 'learner', uid };
}
const stageOf = (path: PathDef, trainingId: string) => path.stages.find(st => st.trainings.includes(trainingId)) ?? path.stages[0];

const SUBJECT_INFO: Record<string, { about: L; goals: L[]; tips?: L }> = {
  'IT基礎': { about: x('コンピュータの構成と、OS・ファイルの基本を押さえます。後の科目すべての土台です。', 'Computer components and OS/file basics — the base for every later subject.'),
    goals: [x('ハードウェアとソフトウェアの役割を説明できる', 'Explain hardware vs software'), x('ファイルとディレクトリを操作できる', 'Work with files and directories')] },
  'ネットワーク': { about: x('IPアドレスと通信の仕組みを学び、ping による疎通確認と報告書の作成までを行います。F1 で一番つまずきが多い科目です。', 'IP addressing and how traffic flows, then a ping connectivity check and a written report. The subject where most learners get stuck.'),
    goals: [x('IPアドレスとサブネットの意味を説明できる', 'Explain IP addresses and subnets'), x('ping の結果から到達可否と遅延を読み取れる', 'Read reachability and latency from ping'), x('確認手順と結果を報告書にまとめられる', 'Write up steps and results in a report')],
    tips: x('動画 03:25 の「-c オプション」で止まる人が多いです。分からなければ、その位置のまま講師に質問できます。', 'Many stall at the "-c option" at 03:25 in the video. Ask your instructor right at that position.') },
  'セキュリティ': { about: x('情報セキュリティの基本と、不審なメールの見分け方を学びます。', 'Security basics and spotting suspicious email.'), goals: [x('機密性・完全性・可用性を例で説明できる', 'Explain CIA with examples'), x('不審なメールの特徴を3つ挙げられる', 'Name three signs of a phishing email')] },
  'Linux': { about: x('コマンド操作、権限とプロセスを扱います。', 'Command line, permissions and processes.'), goals: [x('基本コマンドでファイルを操作できる', 'Use basic commands on files'), x('権限とプロセスを確認・変更できる', 'Inspect and change permissions and processes')] },
  'データベース': { about: x('SQL の SELECT を中心に、表からデータを取り出す考え方を学びます。', 'Pulling data from tables, centred on SQL SELECT.'), goals: [x('条件を付けて行を取り出せる', 'Select rows with conditions'), x('件数を集計できる', 'Count and aggregate')] },
  'クラウド': { about: x('オンプレミスとの違いと、クラウドで何が変わるかを学びます。F2 への入口です。', 'What changes with cloud vs on-premises — the entry point to F2.'), goals: [x('責任共有モデルを説明できる', 'Explain the shared-responsibility model')] },
  'ビジネス基礎': { about: x('報告・連絡・相談の型を学び、配属後のやりとりに備えます。', 'Reporting and consulting habits for life after placement.'), goals: [x('悪い知らせを早く・正確に伝えられる', 'Deliver bad news early and accurately')] },
};

// ---------------------------------------------------------------- breadcrumb across the four levels

export function Crumbs({ trainingId, subjectNo, stageId }: { trainingId?: string; subjectNo?: number; stageId?: string }) {
  const { L, tt } = useT();
  const { path } = usePath();
  const { state: s0 } = useStore();
  const learner = s0.users.find(u => u.id === s0.sessionUserId)?.role === 'learner';
  const tr = trainingId ? CATALOG.find(c => c.id === trainingId) : undefined;
  const stage = stageId ? path.stages.find(s2 => s2.id === stageId) : tr ? stageOf(path, tr.id) : undefined;
  const sub = tr && subjectNo ? tr.subjects[subjectNo - 1] : undefined;
  return (
    <nav className="lvl-crumbs" aria-label={tt('階層', 'Hierarchy')}>
      {learner && <a href="#/path"><span className="lc-k">{tt('キャリアパス', 'Career path')}</span>{L(path.name)}</a>}
      {learner && stage && <><Icon name="chevron" size={12} /><a href={`#/lpath/${stage.id}`}><span className="lc-k">{tt('ラーニングパス', 'Learning path')}</span>{L(stage.name)}</a></>}
      {tr && <>{learner && <Icon name="chevron" size={12} />}<a href={`#/training/${tr.id}`}><span className="lc-k">{tt('研修', 'Training')}</span>{L(tr.name)}</a></>}
      {sub && <><Icon name="chevron" size={12} /><span className="lc-cur"><span className="lc-k">{tt('科目', 'Subject')}</span>{L(sub.name)}</span></>}
    </nav>
  );
}

const STATE_LABEL: Record<TrainingState, L> = { done: x('修了', 'Completed'), now: x('受講中', 'In progress'), next: x('次に受講', 'Up next'), later: x('その先', 'Later') };
const stateTone = (k: TrainingState) => (k === 'done' ? 'green' : k === 'now' ? 'blue' : 'gray') as 'green' | 'blue' | 'gray';

function f1Percent(s: State, uid: string) {
  return Math.round((s.items.filter(i => s.progress[uid]?.[i.id]?.status === 'done').length / s.items.length) * 100);
}

// ---------------------------------------------------------------- career path (plan basis lives here too)

export function CareerPath() {
  const { state: s } = useStore();
  const { L, tt } = useT();
  const uid = s.sessionUserId;
  const [plan, setPlan] = usePlan(uid);
  const path = PATHS.find(p => p.id === plan.pathId) ?? PATHS[0];
  const now = currentStage(path);
  return (
    <div className="stack">
      <PageHead title={tt('キャリアパス', 'Career path')} route="/path" lead={tt('目指す職種までを段階（Lv）に分け、段階ごとのラーニングパス（受ける研修）をつなげています。', 'The way to a target role is split into stages, each with its own learning path of trainings.')} />
      <Crumbs />
      <Card title={tt('目指す職種', 'Target role')}>
        <div className="path-cards">
          {PATHS.map(p => (
            <button key={p.id} className={`path-card ${plan.pathId === p.id ? 'on' : ''}`} onClick={() => setPlan({ ...plan, pathId: p.id })}>
              <b>{L(p.name)}</b>
              <span className="small">{p.stages.map(st2 => L(st2.name)).join(' → ')}</span>
              <span className="muted small">{tt('ゴール：', 'Goal: ')}{L(p.goal)}</span>
            </button>
          ))}
        </div>
      </Card>
      <ol className="stages">
        {path.stages.map((st2, k) => (
          <li key={st2.id} className={st2 === now ? 'now' : k === 0 ? 'done' : ''}>
            <a className="stage" href={`#/lpath/${st2.id}`}>
              <span className="st-head"><b>{L(st2.name)}</b>{st2 === now && <Badge tone="blue">{tt('いまここ', 'You are here')}</Badge>}<span className="go">{tt('ラーニングパス', 'Learning path')} →</span></span>
              <span className="muted small">{tt('この段階の役割：', 'Role at this stage: ')}{L(st2.role)}</span>
              <span className="st-trainings">{st2.trainings.map(id => { const tr = CATALOG.find(c => c.id === id)!; const k2 = trainingState(s, uid, id, path); return <span key={id} className={`st-tr ${k2}`}>{L(tr.name)}{id === 'F1' && k2 === 'now' ? ` ${f1Percent(s, uid)}%` : ''}</span>; })}</span>
            </a>
          </li>
        ))}
        <li className="goal"><div className="stage"><span className="st-head"><Icon name="briefcase" size={14} /><b>{L(path.goal)}</b></span></div></li>
      </ol>
      <Card title={tt('計画の立て方', 'How your plan is measured')}>
        <div className="seg" role="radiogroup">
          <button className={plan.basis === 'training' ? 'on' : ''} onClick={() => setPlan({ ...plan, basis: 'training' })}>{tt('研修（F1 の標準スケジュール）', 'Training (F1 schedule)')}</button>
          <button className={plan.basis === 'career' ? 'on' : ''} onClick={() => setPlan({ ...plan, basis: 'career' })}>{tt('キャリアパス', 'Career path')}</button>
        </div>
        <label className="field inline">{tt('テストの目標点', 'Target test score')}
          <input type="number" min={70} max={100} step={5} value={plan.target} onChange={e => setPlan({ ...plan, target: Math.max(70, Math.min(100, Number(e.target.value) || 70)) })} />
        </label>
      </Card>
    </div>
  );
}

// ---------------------------------------------------------------- learning path (one stage)

export function LearningPath({ stageId }: { stageId: string }) {
  const { state: s } = useStore();
  const { L, tt } = useT();
  const { path, uid, isLearner } = usePath();
  const stage: StageDef = path.stages.find(st2 => st2.id === stageId) ?? path.stages[0];
  const k = path.stages.indexOf(stage);
  return (
    <div className="stack">
      <PageHead title={`${tt('ラーニングパス', 'Learning path')}：${L(stage.name)}`} route="/lpath" lead={tt(`「${L(stage.role)}」になるために受ける研修です。上から順に受けます。`, `Trainings to become "${L(stage.role)}", taken top to bottom.`)} />
      <Crumbs stageId={stage.id} />
      <ol className="lp-list">
        {stage.trainings.map((id, n) => {
          const tr = CATALOG.find(c => c.id === id)!;
          const st2 = isLearner ? trainingState(s, uid, id, path) : 'later';
          return (
            <li key={id}>
              <a className={`lp-item ${st2}`} href={`#/training/${id}`}>
                <span className="lp-no">{n + 1}</span>
                <span className="lp-body">
                  <b>{L(tr.name)}</b>
                  <span className="muted small">{L(tr.format)} ／ {tt(`${tr.days}日間`, `${tr.days} days`)} ／ {tt(`${tr.subjects.length}科目`, `${tr.subjects.length} subjects`)}</span>
                  {id === 'F1' && isLearner && <Bar value={f1Percent(s, uid)} max={100} />}
                </span>
                {isLearner ? <Badge tone={stateTone(st2)}>{L(STATE_LABEL[st2])}{id === 'F1' && st2 === 'now' ? ` ${f1Percent(s, uid)}%` : ''}</Badge> : <Badge>{L(STATUS_LABEL[tr.status])}</Badge>}
              </a>
            </li>
          );
        })}
      </ol>
      <div className="row between">
        {k > 0 ? <a href={`#/lpath/${path.stages[k - 1].id}`}>← {L(path.stages[k - 1].name)}</a> : <span />}
        {k < path.stages.length - 1 && <a href={`#/lpath/${path.stages[k + 1].id}`}>{L(path.stages[k + 1].name)} →</a>}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- training: subjects at a glance

export function TrainingPage({ id }: { id: string }) {
  const { state: s } = useStore();
  const { L, tt, lang } = useT();
  const { uid, isLearner } = usePath();
  const tr: Training = CATALOG.find(c => c.id === id) ?? CATALOG[0];
  const c = cohortOf(s, uid);
  const f1 = tr.id === 'F1';
  const cur = isLearner && f1 ? currentSubject(s, uid) : 0;
  return (
    <div className="stack">
      <PageHead title={L(tr.name)} route="/training" lead={`${L(tr.target)} ／ ${L(tr.format)} ／ ${tt(`${tr.days}日間`, `${tr.days} days`)}${f1 && c ? ` ／ ${L(c.name)}` : ''}`} />
      <Crumbs trainingId={tr.id} />
      {f1 && isLearner && <div className="train-sum"><span>{tt('研修の進捗', 'Progress')}</span><Bar value={f1Percent(s, uid)} max={100} /><b>{f1Percent(s, uid)}%</b></div>}
      <ol className="subj-list">
        {tr.subjects.map((sub, k) => {
          const its = f1 ? subjectItems(s, sub.name.ja) : [];
          const done = its.filter(i => s.progress[uid]?.[i.id]?.status === 'done').length;
          const late = isLearner ? its.filter(i => bucketOf(s, uid, i).bucket === 'overdue').length : 0;
          const next = isLearner ? its.find(i => s.progress[uid]?.[i.id]?.status !== 'done') : undefined;
          const status = !f1 ? <Badge>{L(STATUS_LABEL[tr.status])}</Badge> : !isLearner ? null : done === its.length ? <Badge tone="green">{tt('完了', 'Done')}</Badge> : late ? <Badge tone="red">{tt(`遅れ ${late}`, `${late} late`)}</Badge> : done > 0 ? <Badge tone="blue">{tt('学習中', 'In progress')}</Badge> : <Badge>{tt('未開始', 'Not started')}</Badge>;
          return (
            <li key={k} className={cur === k + 1 ? 'cur' : ''}>
              <a className="subj-row" href={`#/subject/${tr.id}/${k + 1}`}>
                <span className="sr-no">{k + 1}</span>
                <span className="sr-main">
                  <span className="sr-title"><b>{L(sub.name)}</b>{cur === k + 1 && <span className="now-tag">{tt('いまここ', 'Now')}</span>}{status}</span>
                  {f1 && isLearner ? (
                    <span className="sr-prog"><Bar value={done} max={its.length || 1} tone={late ? 'warn' : 'accent'} /><span className="small num">{done}/{its.length}</span></span>
                  ) : <span className="muted small">{tt(`${sub.hours}時間`, `${sub.hours} h`)}{f1 ? ` ／ ${tt(`${its.length}項目`, `${its.length} items`)}` : ''}</span>}
                  {next && <span className="sr-next small"><span className="muted">{tt('次：', 'Next: ')}</span>{L(next.title)}{c && <span className="muted"> ・{fmtDate(addDays(c.start, next.standardDay - 1), lang)}{tt('まで', '')}</span>}</span>}
                </span>
                <Icon name="chevron" size={16} />
              </a>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// ---------------------------------------------------------------- subject: everything about one subject

export function SubjectPage({ trainingId, no }: { trainingId: string; no: number }) {
  const { state: s } = useStore();
  const { t, L, tt, lang } = useT();
  const { uid, isLearner } = usePath();
  const tr = CATALOG.find(c => c.id === trainingId) ?? CATALOG[0];
  const sub = tr.subjects[no - 1];
  if (!sub) return <Empty>{tt('科目が見つかりません。', 'Subject not found.')}</Empty>;
  const f1 = tr.id === 'F1';
  const c = cohortOf(s, uid);
  const info = SUBJECT_INFO[sub.name.ja];
  const its = f1 ? subjectItems(s, sub.name.ja) : [];
  const mats = f1 ? subjectMaterials(s, sub.name.ja) : [];
  const done = its.filter(i => s.progress[uid]?.[i.id]?.status === 'done').length;
  const next = isLearner ? its.find(i => s.progress[uid]?.[i.id]?.status !== 'done') : undefined;
  const due = (i: Item) => (c ? fmtDate(addDays(c.start, i.standardDay - 1), lang) : tt(`${i.standardDay}日目`, `day ${i.standardDay}`));
  const span = its.length ? `${due(its[0])} 〜 ${due(its[its.length - 1])}` : '—';
  const asks = s.feedback.filter(f => mats.some(m => m.id === f.materialId) && (isLearner ? f.userId === uid : true));
  const kindIcon = { chapter: 'book', test: 'test', assignment: 'file', extra: 'plus' } as const;
  const prev = no > 1 ? tr.subjects[no - 2] : undefined, nxt = tr.subjects[no];
  return (
    <div className="stack">
      <PageHead title={L(sub.name)} route="/subject" lead={`${tt(`科目 ${no}`, `Subject ${no}`)} ／ ${L(tr.name)} ／ ${tt(`${sub.hours}時間`, `${sub.hours} h`)}`} />
      <Crumbs trainingId={tr.id} subjectNo={no} />

      <div className="subj-top">
        <Card className="grow">
          <p>{info ? L(info.about) : tt('この研修の開講時に、教材と学習項目が公開されます。', 'Materials and items are published when this training opens.')}</p>
          {info && <><h3>{tt('この科目のゴール', 'Goals')}</h3><ul className="plain">{info.goals.map((g, k) => <li key={k}>{L(g)}</li>)}</ul></>}
          {info?.tips && <p className="callout info small"><b>{tt('ヒント', 'Tip')}：</b>{L(info.tips)}</p>}
        </Card>
        {f1 && <Card className="subj-side">
          <dl className="kv">
            <dt>{tt('期間（標準）', 'Period')}</dt><dd>{span}</dd>
            <dt>{tt('学習項目', 'Items')}</dt><dd>{its.length}</dd>
            {isLearner && <><dt>{tt('進捗', 'Progress')}</dt><dd><Bar value={done} max={its.length || 1} /> {done}/{its.length}</dd></>}
            <dt>{tt('担当講師', 'Instructor')}</dt><dd>{isLearner ? L(userById(s, s.instructorOf[uid])?.name) : '—'}</dd>
          </dl>
          {next && <a className="btn wide" href={itemLink(next)}>{tt('次：', 'Next: ')}{L(next.title)}</a>}
        </Card>}
      </div>

      {f1 && <Card title={tt('教材と学習項目', 'Materials & items')}>
        {mats.map(m => (
          <div key={m.id} className="mat">
            <div className="mat-head"><Icon name="layers" size={14} /><b>{L(m.title)}</b><span className="fid">{m.id} v{latest(m).version}</span></div>
            <ol className="chaps">
              {latest(m).chapters.map((ch, ci) => {
                const own = its.find(i => i.materialId === m.id && i.chapterId === ch.id && i.kind === 'chapter');
                const sub2 = its.filter(i => i.materialId === m.id && i.chapterId === ch.id && i.kind !== 'chapter');
                const ob = own && bucketOf(s, uid, own);
                return (
                  <li key={ch.id}>
                    <div className="chap">
                      <span className="ch-no">{ci + 1}</span>
                      <a href={`#/learn/${m.id}/${ch.id}`}>{L(ch.title)}</a>
                      <span className="muted small types">{ch.elements.map(e => t(`el.${e.type}`)).join(' · ')}</span>
                      {own && <span className="muted small nowrap due">{tt('標準', 'Due')} {due(own)}</span>}
                      {own && ob && isLearner && <BucketBadge bucket={ob.bucket} days={ob.overdueDays} />}
                    </div>
                    {sub2.length > 0 && <ul className="its">{sub2.map(i => { const b = bucketOf(s, uid, i); return (
                      <li key={i.id}><Icon name={kindIcon[i.kind]} size={13} /><a href={itemLink(i)}>{L(i.title)}</a><span className="muted small nowrap">{tt('標準', 'Due')} {due(i)}</span>{isLearner && <BucketBadge bucket={b.bucket} days={b.overdueDays} />}</li>
                    ); })}</ul>}
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
      </Card>}

      {f1 && <Card title={isLearner ? tt('この科目での質問・メモ', 'Your questions & notes here') : tt('この科目への質問', 'Questions on this subject')}>
        {asks.length ? <ul className="list">{asks.map(f => <li key={f.id}><span><Badge>{f.kind === 'question' ? tt('質問', 'Question') : f.kind === 'request' ? tt('修正依頼', 'Request') : tt('メモ', 'Memo')}</Badge> {f.text}</span><span className="muted small">{f.reply ? tt('回答あり', 'Answered') : tt('回答待ち', 'Waiting')}</span></li>)}</ul>
          : <Empty>{tt('まだありません。教材を開いて、気になった位置から質問できます。', 'None yet. Open a material and ask from the exact spot.')}</Empty>}
      </Card>}

      <div className="row between">
        {prev ? <a href={`#/subject/${tr.id}/${no - 1}`}>← {L(prev.name)}</a> : <span />}
        {nxt && <a href={`#/subject/${tr.id}/${no + 1}`}>{L(nxt.name)} →</a>}
      </div>
    </div>
  );
}
