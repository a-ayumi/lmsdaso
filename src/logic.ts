import type { Attempt, Cohort, Item, ItemProgress, L, Lang, Material, MaterialVersion, State, User } from './types';

export const DAY = 86_400_000;

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(toIso.slice(0, 10)) - Date.parse(fromIso.slice(0, 10))) / DAY);
}
export function addDays(iso: string, n: number): string {
  return new Date(Date.parse(iso.slice(0, 10)) + n * DAY).toISOString().slice(0, 10);
}

/** Elapsed day of a cohort (day 1 = start day). 0 or less = not started. */
export function elapsedDay(c: Cohort, today: string): number {
  return daysBetween(c.start, today) + 1;
}

export const loc = (l: L | undefined, lang: Lang) => (l ? l[lang] ?? l.ja : '');

export function latest(m: Material): MaterialVersion {
  return m.versions[m.versions.length - 1];
}

export function userById(s: State, id: string): User | undefined {
  return s.users.find(u => u.id === id);
}
export function cohortOf(s: State, userId: string): Cohort | undefined {
  const u = userById(s, userId);
  return s.cohorts.find(c => c.id === u?.cohortId);
}

export type Bucket = 'done' | 'awaiting' | 'overdue' | 'in_time' | 'not_open';

/** Classify an item for a learner. Waiting for review is never counted as the learner's delay. */
export function bucketOf(s: State, userId: string, item: Item): { bucket: Bucket; overdueDays: number; p: ItemProgress } {
  const p = s.progress[userId]?.[item.id] ?? { status: 'not_started' };
  const c = cohortOf(s, userId);
  const day = c ? elapsedDay(c, s.today) : 0;
  if (c && day <= 0) return { bucket: 'not_open', overdueDays: 0, p };
  if (p.status === 'done') return { bucket: 'done', overdueDays: 0, p };
  if (p.status === 'awaiting_review') return { bucket: 'awaiting', overdueDays: 0, p };
  const over = day - item.standardDay;
  return over > 0 ? { bucket: 'overdue', overdueDays: over, p } : { bucket: 'in_time', overdueDays: 0, p };
}

export function learners(s: State, cohortId?: string): User[] {
  return s.users.filter(u => u.role === 'learner' && (!cohortId || u.cohortId === cohortId));
}

export function isComplete(s: State, userId: string): boolean {
  return s.items.every(i => s.progress[userId]?.[i.id]?.status === 'done');
}

export function completedCount(s: State, userId: string): number {
  return s.items.filter(i => s.progress[userId]?.[i.id]?.status === 'done').length;
}

/** Can the viewer see this learner's individual records? */
export function canSeeLearner(s: State, viewerId: string, learnerId: string): boolean {
  const v = userById(s, viewerId);
  if (!v) return false;
  if (v.role === 'learner') return viewerId === learnerId;
  if (v.role === 'instructor') return s.instructorOf[learnerId] === viewerId;
  if (v.role === 'operator') return true;
  return false; // developer & executive see aggregates / anonymised requests only
}

export function bestAttempt(attempts: Attempt[]): Attempt | undefined {
  return attempts.filter(a => a.status === 'submitted').sort((a, b) => (b.score ?? 0) - (a.score ?? 0))[0];
}

export function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function fmtDate(iso: string | undefined, lang: Lang): string {
  if (!iso) return '';
  const d = new Date(iso.length <= 10 ? iso + 'T00:00:00' : iso);
  return d.toLocaleDateString(lang === 'ja' ? 'ja-JP' : 'en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}
export function fmtDateTime(iso: string | undefined, lang: Lang): string {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleString(lang === 'ja' ? 'ja-JP' : 'en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}
export const pct = (n: number, d: number) => (d ? Math.round((n / d) * 1000) / 10 : 0);

/** Cohort comparison at the same elapsed day (7). Uses seeded early stats. */
export function earlyCompare(s: State, cohortId: string, day = 7) {
  const ls = learners(s, cohortId);
  const asked = ls.filter(u => (s.early[u.id]?.askedAtVideoDay ?? 99) <= day).length;
  const notDone = ls.filter(u => (s.early[u.id]?.videoChapterDoneDay ?? 99) > day).length;
  return { n: ls.length, asked, notDone };
}

export function toCsv(rows: (string | number)[][]): string {
  const esc = (v: string | number) => {
    const t = String(v);
    return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  return '﻿' + rows.map(r => r.map(esc).join(',')).join('\r\n');
}

export function download(name: string, text: string) {
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
