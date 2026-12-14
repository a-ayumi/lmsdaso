import { bestAttempt, bucketOf, cohortOf, completedCount, elapsedDay, learners } from './logic';
import type { AiGrade, State } from './types';

/** Last standard day of the training = planned finish (F1: day 40). */
export const planEnd = (s: State) => Math.max(...s.items.map(i => i.standardDay));

/** Items planned to be done by day d (standard schedule). */
export const plannedBy = (s: State, d: number) => s.items.filter(i => i.standardDay <= d).length;

/** Items the learner had finished by day d. */
export function actualBy(s: State, uid: string, d: number) {
  return s.items.filter(i => { const p = s.progress[uid]?.[i.id]; return p?.status === 'done' && (p.doneDay ?? d) <= d; }).length;
}

export interface Pace {
  day: number; end: number; total: number; done: number; plan: number; diff: number;
  /** Forecast finish day at the current pace (null = no pace yet). */
  finishDay: number | null;
  /** Items expected by the planned end at the current pace. */
  landing: number;
}

/** Plan vs actual and a straight-line forecast at the learner's own pace so far. */
export function paceOf(s: State, uid: string): Pace {
  const c = cohortOf(s, uid);
  const day = c ? Math.max(0, elapsedDay(c, s.today)) : 0;
  const end = planEnd(s), total = s.items.length;
  const done = completedCount(s, uid), plan = plannedBy(s, day);
  const rate = day > 0 ? done / day : 0;
  const finishDay = done >= total ? Math.max(...s.items.map(i => s.progress[uid]?.[i.id]?.doneDay ?? 0)) || day : rate > 0 ? Math.ceil(day + (total - done) / rate) : null;
  const landing = Math.min(total, Math.round(done + rate * Math.max(0, end - day)));
  return { day, end, total, done, plan, diff: done - plan, finishDay, landing };
}

export function bestScore(s: State, uid: string): number | undefined {
  return bestAttempt(s.attempts.filter(a => a.userId === uid))?.score;
}
export function lastGrade(s: State, uid: string): { grade?: AiGrade; percent?: number; review?: string } {
  const x = s.submissions.filter(y => y.userId === uid).sort((a, b) => b.revision - a.revision)[0];
  return { grade: x?.ai.grade, percent: x?.ai.percent, review: x?.review.status };
}

/** 0–100: share of the cohort this learner is ahead of (by finished items). */
export function percentile(s: State, uid: string): number {
  const c = cohortOf(s, uid);
  const ls = learners(s, c?.id);
  const mine = completedCount(s, uid);
  const below = ls.filter(u => completedCount(s, u.id) < mine).length;
  return Math.round((below / Math.max(1, ls.length - 1)) * 100);
}

/** Encouraging position: "top N%" when in the upper half, otherwise items to reach the cohort median. */
export function standing(s: State, uid: string): { top?: number; toMedian?: number } {
  const c = cohortOf(s, uid);
  const counts = learners(s, c?.id).map(u => completedCount(s, u.id)).sort((a, b) => a - b);
  const median = counts[Math.floor(counts.length / 2)] ?? 0;
  const p = percentile(s, uid);
  return p >= 50 ? { top: Math.max(1, 100 - p) } : { toMedian: Math.max(1, median - completedCount(s, uid)) };
}

export type AlertKind = 'late' | 'stalled' | 'lowScore' | 'returned' | 'lowGrade';
export interface LearnerAlert { uid: string; kind: AlertKind; days?: number; detail: string }

/** Alerts for an instructor: who needs a word today. */
/** Alert thresholds (production: settings table). Low score = below 60% (decided). */
export const ALERT = { lateDays: 3, lowScore: 60, stalledAfterDay: 7, stalledMaxDone: 3 };

export function alertsFor(s: State, uids: string[]): LearnerAlert[] {
  const out: LearnerAlert[] = [];
  uids.forEach(uid => {
    const late = s.items.map(i => ({ i, b: bucketOf(s, uid, i) })).filter(x => x.b.bucket === 'overdue');
    const worst = late.sort((a, b) => b.b.overdueDays - a.b.overdueDays)[0];
    if (worst && worst.b.overdueDays >= ALERT.lateDays) out.push({ uid, kind: 'late', days: worst.b.overdueDays, detail: worst.i.id });
    const sc = bestScore(s, uid);
    if (sc !== undefined && sc < ALERT.lowScore) out.push({ uid, kind: 'lowScore', detail: String(sc) });
    const g = lastGrade(s, uid);
    if (g.grade === 'C' || g.grade === 'E') out.push({ uid, kind: 'lowGrade', detail: g.grade });
    if (g.review === 'returned') out.push({ uid, kind: 'returned', detail: '' });
    const p = paceOf(s, uid);
    if (p.day > ALERT.stalledAfterDay && p.done <= ALERT.stalledMaxDone && !worst) out.push({ uid, kind: 'stalled', detail: String(p.done) });
  });
  return out;
}

/**
 * Career path → learning path (one per stage) → training → subject.
 * A career path has stages; each stage's learning path is the set of trainings for it.
 */
type LL = { ja: string; en: string };
export interface StageDef { id: string; name: LL; role: LL; trainings: string[]; when: LL; can: LL[]; exit: LL }
export interface PathDef { id: string; name: { ja: string; en: string }; goal: { ja: string; en: string }; stages: StageDef[] }
const WHEN: Record<string, LL> = { lv1: { ja: '入社〜2か月', en: 'Months 0–2' }, lv2: { ja: '配属後〜2年目', en: 'After placement – year 2' }, lv3: { ja: '3年目〜', en: 'Year 3 onward' } };
const EXIT: Record<string, LL> = {
  lv1: { ja: 'F1 修了（全項目完了・確認テスト 70 点以上）→ 配属', en: 'Finish F1 (all items, test ≥ 70) → placement' },
  lv2: { ja: '研修の修了と、現場での担当実績（上長評価）', en: 'Trainings finished plus on-the-job record (manager review)' },
  lv3: { ja: 'リーダー研修の修了と任命', en: 'Leader program finished and appointment' },
};
const CAN: Record<string, LL[]> = {
  'infra:lv1': [{ ja: 'ネットワーク・Linux・DB の基本操作', en: 'Basic networking, Linux and DB work' }, { ja: '報告・連絡・相談', en: 'Reporting and consulting' }],
  'infra:lv2': [{ ja: 'クラウド環境の構築と運用', en: 'Build and run cloud environments' }, { ja: '障害の一次対応', en: 'First-line incident response' }],
  'infra:lv3': [{ ja: '基盤チームの計画と育成', en: 'Plan and grow a platform team' }],
  'app:lv1': [{ ja: 'IT の基礎と開発環境の準備', en: 'IT basics and a dev setup' }, { ja: '報告・連絡・相談', en: 'Reporting and consulting' }],
  'app:lv2': [{ ja: 'Python と Web で業務アプリを作る', en: 'Build business apps with Python and the web' }, { ja: 'テストとレビュー', en: 'Testing and review' }],
  'app:lv3': [{ ja: '開発チームの設計判断と育成', en: 'Design decisions and growing a dev team' }],
  'ai:lv1': [{ ja: 'IT の基礎とデータの扱い', en: 'IT basics and handling data' }, { ja: '報告・連絡・相談', en: 'Reporting and consulting' }],
  'ai:lv2': [{ ja: 'クラウド上で生成AIを業務に組み込む', en: 'Put generative AI to work on the cloud' }],
  'ai:lv3': [{ ja: '部門横断のAI活用を推進する', en: 'Drive AI use across departments' }],
};
let curPath = '';
const st = (id: string, ja: string, en: string, rja: string, ren: string, trainings: string[]): StageDef => ({ id, name: { ja, en }, role: { ja: rja, en: ren }, trainings, when: WHEN[id], can: CAN[`${curPath}:${id}`] ?? [], exit: EXIT[id] });
const P = (id: string) => { curPath = id; return id; };
export const PATHS: PathDef[] = [
  { id: P('infra'), name: { ja: 'インフラエンジニア', en: 'Infrastructure engineer' }, goal: { ja: 'クラウド基盤チームのリーダー', en: 'Lead of a cloud platform team' },
    stages: [st('lv1', 'Lv1 基礎', 'Lv1 Foundations', '配属前の新人', 'New hire before placement', ['BIZ', 'F1']), st('lv2', 'Lv2 クラウド運用', 'Lv2 Cloud operations', '運用・構築の担当', 'Ops & build engineer', ['F2', 'SEC']), st('lv3', 'Lv3 リード', 'Lv3 Lead', 'チームリーダー', 'Team lead', ['LDR'])] },
  { id: P('app'), name: { ja: 'アプリ開発エンジニア', en: 'Application developer' }, goal: { ja: '業務アプリ開発のリーダー', en: 'Lead of a business-app team' },
    stages: [st('lv1', 'Lv1 基礎', 'Lv1 Foundations', '配属前の新人', 'New hire before placement', ['BIZ', 'F1']), st('lv2', 'Lv2 開発', 'Lv2 Development', '開発の担当', 'Developer', ['F3', 'AI1']), st('lv3', 'Lv3 リード', 'Lv3 Lead', 'チームリーダー', 'Team lead', ['LDR'])] },
  { id: P('ai'), name: { ja: 'AI活用エンジニア', en: 'Applied-AI engineer' }, goal: { ja: '社内AI活用の推進役', en: 'Drives AI adoption in the company' },
    stages: [st('lv1', 'Lv1 基礎', 'Lv1 Foundations', '配属前の新人', 'New hire before placement', ['BIZ', 'F1']), st('lv2', 'Lv2 クラウドとAI', 'Lv2 Cloud & AI', 'AI活用の担当', 'AI practitioner', ['F2', 'AI1']), st('lv3', 'Lv3 リード', 'Lv3 Lead', '推進リーダー', 'Programme lead', ['LDR'])] },
];
export type TrainingState = 'done' | 'now' | 'next' | 'later';
/** Where a learner stands on a training (F1 from records; BIZ is finished on entry; the rest follow the path). */
export function trainingState(s: State, uid: string, trainingId: string, path: PathDef): TrainingState {
  if (trainingId === 'BIZ') return 'done';
  if (trainingId === 'F1') return completedCount(s, uid) >= s.items.length ? 'done' : 'now';
  return path.stages[1].trainings.includes(trainingId) ? 'next' : 'later';
}
export const currentStage = (path: PathDef) => path.stages[0];

export interface LearnerPlan { basis: 'training' | 'career'; pathId: string; target: number }
export const defaultPlan = (uid: string): LearnerPlan => ({ basis: 'career', pathId: Number(uid.slice(1)) % 2 ? 'infra' : 'app', target: 80 });

/** Shared comment thread between a learner and instructors. */
export interface Msg { by: string; at: string; text: string }
export const threadKey = (uid: string) => `thread:${uid}`;
export const notesKey = (uid: string) => `inotes:${uid}`;
