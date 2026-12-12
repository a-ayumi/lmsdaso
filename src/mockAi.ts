import { rubricFor } from './rubric';
import { gradeOf } from './seed';
import type { AiReview, ContentElement, L, MaterialVersion } from './types';

/**
 * Demo AI. Returns prepared answers after a short delay; nothing leaves the browser.
 * All AI calls go through this file so a real model can be plugged in later.
 */
export const AI_DELAY_MS = 2200;
export const AI_MODEL = 'demo-ai (mock)';

export function reviewReport(revision: number, fail: boolean, now: string): AiReview {
  if (fail) return { status: 'failed', model: AI_MODEL, at: now };
  const percent = revision <= 1 ? 72 : 88;
  return {
    status: 'done', percent, grade: gradeOf(percent), model: AI_MODEL, at: now,
    rubric: rubricFor(revision <= 1 ? [90, 80, 70, 48] : [95, 90, 85, 82]),
    good: revision <= 1
      ? { ja: '確認対象のIPアドレスと実行コマンドが明記されています。', en: 'The target IP address and the command are clearly stated.' }
      : { ja: '確認対象・手順・結果に加え、失敗時の次の確認先まで書けています。', en: 'Target, steps and result are covered, including the next check on failure.' },
    improve: revision <= 1
      ? { ja: '結果の根拠（応答・損失率）と、失敗時の次の確認先を追記してください。', en: 'Add evidence for the result (replies, loss) and the next step if it fails.' }
      : { ja: '実行日時を秒まで記載すると、ログと照合しやすくなります。', en: 'Recording the time to the second makes it easier to match with logs.' },
  };
}

export const PROPOSAL_NOTE: L = {
  ja: '動画 03:25「結果を記録」の具体的な書き方を補足',
  en: 'Clarify how to "record the result" mentioned at video 03:25',
};

export interface ProposalChange {
  kind: 'add' | 'change';
  chapterId: string;
  elementId: string;
  afterElementId?: string;
  title: L;
  before?: L;
  after: L;
}

/** Proposal for the question at video 03:25 (fixed sample, edited by a person before publishing). */
export function proposeRevision(v: MaterialVersion): ProposalChange[] {
  const ch2text = v.chapters.find(c => c.id === 'ch2')?.elements.find(e => e.id === 'e123-3');
  return [
    {
      kind: 'add', chapterId: 'ch1', elementId: 'e123-2b', afterElementId: 'e123-2',
      title: { ja: '補足：疎通確認の報告書に書くこと', en: 'Note: what to write in a connectivity report' },
      after: {
        ja: '報告書には「確認対象」「実行したコマンドと日時」「結果（応答・損失率）」を記載します。失敗したときは、エラー内容と次の確認先も記載します。',
        en: 'A report states the target, the command and time you ran it, and the result (replies, packet loss). If it fails, also write the error and what you will check next.',
      },
    },
    {
      kind: 'change', chapterId: 'ch2', elementId: 'e123-3',
      title: ch2text?.title ?? { ja: '手順', en: 'Steps' },
      before: ch2text?.body,
      after: {
        ja: '下の演習で ping を実行し、疎通を確認してください。結果は「確認対象・コマンドと日時・結果・失敗時の次の確認先」の4点で記録します。',
        en: 'Run ping in the exercise below to check connectivity. Record four things: target, command and time, result, and the next check if it fails.',
      },
    },
  ];
}

export function applyChanges(v: MaterialVersion, changes: ProposalChange[]): void {
  for (const c of changes) {
    const ch = v.chapters.find(x => x.id === c.chapterId);
    if (!ch) continue;
    if (c.kind === 'add') {
      if (ch.elements.some(e => e.id === c.elementId)) continue;
      const el: ContentElement = { id: c.elementId, type: 'text', title: c.title, body: c.after };
      const idx = ch.elements.findIndex(e => e.id === c.afterElementId);
      ch.elements.splice(idx < 0 ? ch.elements.length : idx + 1, 0, el);
    } else {
      const el = ch.elements.find(e => e.id === c.elementId);
      if (el) el.body = c.after;
    }
  }
}
