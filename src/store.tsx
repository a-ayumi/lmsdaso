import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { createSeed, DEMO_LATER, SCHEMA } from './seed';
import { AI_DELAY_MS, applyChanges, proposeRevision, reviewReport, type ProposalChange } from './mockAi';
import { addDays, bestAttempt, latest } from './logic';
import { toast } from './toast';
import type { Attempt, ContentElement, Feedback, FeedbackKind, L, Lang, State } from './types';

const KEY = 'lmsdaso:state';

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as State;
      if (s.schema === SCHEMA) return s;
    }
  } catch { /* fall through to seed */ }
  return createSeed();
}

/** Clock time inside the fixed demo date, so records read naturally. */
function nowIso(s: State): string {
  const t = new Date();
  return `${s.today}T${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}:${String(t.getSeconds()).padStart(2, '0')}`;
}

type Mutator = (d: State, now: string) => void;

function useStoreImpl() {
  const [state, setState] = useState<State>(load);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    const id = setTimeout(() => localStorage.setItem(KEY, JSON.stringify(state)), 150);
    return () => clearTimeout(id);
  }, [state]);

  const update = useCallback((fn: Mutator) => {
    setState(prev => {
      const d = structuredClone(prev);
      fn(d, nowIso(d));
      return d;
    });
  }, []);

  const nextId = (d: State, prefix: string) => `${prefix}${String(++d.seq).padStart(3, '0')}`;
  const audit = (d: State, now: string, action: L, target: string) =>
    d.audit.unshift({ id: nextId(d, 'AU-'), at: now, actor: d.sessionUserId, action, target });
  const notify = (d: State, now: string, userId: string, text: L, link: string) =>
    d.notifications.unshift({ id: nextId(d, 'N-'), userId, text, link, at: now, read: false });

  // Finish AI jobs that were running when the page was closed.
  useEffect(() => {
    if (state.submissions.some(x => x.ai.status === 'running')) {
      update((d, now) => d.submissions.forEach(x => {
        if (x.ai.status === 'running') x.ai = reviewReport(x.revision, false, now);
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const actions = {
    setLang: (lang: Lang) => update(d => { d.lang = lang; }),
    switchUser: (id: string) => update(d => { d.sessionUserId = id; }),
    reset: () => { localStorage.removeItem(KEY); setState(createSeed()); },
    advanceTime: () => update((d, now) => {
      d.today = DEMO_LATER;
      audit(d, now, { ja: 'デモの日付を進めた', en: 'Advanced the demo date' }, DEMO_LATER);
    }),
    flag: (key: string) => update(d => { d.demoDone[key] = true; }),
    setAiFailNext: (v: boolean) => update(d => { d.aiFailNext = v; }),

    markChapterDone: (userId: string, itemId: string) => update((d, now) => {
      const item = d.items.find(i => i.id === itemId);
      const mat = d.materials.find(m => m.id === item?.materialId);
      const c = d.cohorts.find(x => x.id === d.users.find(u => u.id === userId)?.cohortId);
      const day = c ? Math.max(1, Math.round((Date.parse(d.today) - Date.parse(c.start)) / 86_400_000) + 1) : 1;
      d.progress[userId][itemId] = { status: 'done', doneDay: day, version: mat ? latest(mat).version : 1 };
      audit(d, now, { ja: '章を完了', en: 'Completed a chapter' }, `${userId} ${itemId}`);
    }),
    markChapterStarted: (userId: string, itemId: string) => update(d => {
      const p = d.progress[userId]?.[itemId];
      if (p && p.status === 'not_started') p.status = 'in_progress';
    }),

    addFeedback: (f: { kind: FeedbackKind; materialId: string; chapterId: string; elementId: string; videoSec?: number; text: string }) =>
      update((d, now) => {
        const mat = d.materials.find(m => m.id === f.materialId)!;
        const id = f.kind === 'memo' ? nextId(d, 'MEMO-') : `F1-Q${String(d.feedback.filter(x => x.kind !== 'memo').length).padStart(3, '0')}`;
        const fb: Feedback = { id, ...f, userId: d.sessionUserId, version: latest(mat).version, createdAt: now,
          status: f.kind === 'request' ? 'forwarded' : 'open' };
        d.feedback.unshift(fb);
        if (f.kind === 'question') {
          const t = d.instructorOf[d.sessionUserId];
          if (t) notify(d, now, t, { ja: `新しい質問 ${id}`, en: `New question ${id}` }, '#/questions');
        }
        if (f.kind === 'request') notify(d, now, 'D01', { ja: `修正依頼 ${id}`, en: `Revision request ${id}` }, '#/requests');
      }),
    replyFeedback: (id: string, text: string, forward: boolean) => update((d, now) => {
      const f = d.feedback.find(x => x.id === id);
      if (!f) return;
      if (text.trim()) f.reply = { by: d.sessionUserId, text, at: now };
      f.status = forward ? 'forwarded' : 'answered';
      notify(d, now, f.userId, { ja: `質問 ${id} に返信がありました`, en: `Your question ${id} got a reply` }, `#/learn/${f.materialId}/${f.chapterId}`);
      if (forward) {
        notify(d, now, 'D01', { ja: `修正依頼 ${id}（講師から転送）`, en: `Revision request ${id} (forwarded by instructor)` }, '#/requests');
        audit(d, now, { ja: '質問を教材開発者へ転送', en: 'Forwarded question to content developer' }, id);
      }
    }),

    // ---------- tests
    startOrResume: (testId: string): void => update((d, now) => {
      const uid = d.sessionUserId;
      if (d.attempts.some(a => a.userId === uid && a.testId === testId && a.status === 'in_progress')) return;
      const test = d.tests.find(t => t.id === testId)!;
      const used = d.attempts.filter(a => a.userId === uid && a.testId === testId && a.status === 'submitted').length;
      const extra = ((d.kv.extraAttempts as Record<string, number> | undefined) ?? {})[uid] ?? 0;
      if (used >= test.maxAttempts + extra) return;
      const mat = d.materials.find(m => m.id === 'MAT-000123')!;
      const a: Attempt = { id: nextId(d, 'AT-'), testId, userId: uid, status: 'in_progress', startedAt: now,
        answers: test.questions.map(() => null), current: 0, elapsedSec: 0, materialVersion: latest(mat).version };
      d.attempts.push(a);
      const p = d.progress[uid]?.I05;
      if (p && p.status === 'not_started') p.status = 'in_progress';
    }),
    saveAttempt: (id: string, patch: Partial<Pick<Attempt, 'answers' | 'current' | 'elapsedSec' | 'flags'>>) => update(d => {
      const a = d.attempts.find(x => x.id === id);
      if (a && a.status === 'in_progress') Object.assign(a, patch);
    }),
    submitAttempt: (id: string) => update((d, now) => {
      const a = d.attempts.find(x => x.id === id);
      if (!a || a.status !== 'in_progress') return; // double submit guard
      const test = d.tests.find(t => t.id === a.testId)!;
      const correct = test.questions.filter((q, i) => a.answers[i] === q.answer).length;
      a.score = Math.round((correct / test.questions.length) * 100);
      a.passed = a.score >= test.passScore;
      a.status = 'submitted';
      a.submittedAt = now;
      const best = bestAttempt(d.attempts.filter(x => x.userId === a.userId && x.testId === a.testId));
      if (best?.passed) {
        const c = d.cohorts.find(x => x.id === d.users.find(u => u.id === a.userId)?.cohortId);
        const day = c ? Math.round((Date.parse(d.today) - Date.parse(c.start)) / 86_400_000) + 1 : 1;
        d.progress[a.userId].I05 = { status: 'done', doneDay: day, version: a.materialVersion };
      }
      audit(d, now, { ja: `テスト提出（${a.score}点）`, en: `Submitted test (${a.score} pts)` }, `${a.userId} ${a.testId}`);
    }),

    // ---------- assignment
    submitReport: (assignmentId: string, fileName: string, fileSize: number) => {
      let newId = '';
      update((d, now) => {
        const uid = d.sessionUserId;
        const mine = d.submissions.filter(x => x.userId === uid && x.assignmentId === assignmentId);
        const open = mine.find(x => x.review.status === 'pending');
        if (open) return; // already waiting: no duplicates
        if (mine.some(x => x.review.status === 'approved')) return;
        newId = nextId(d, 'SUB-');
        const fail = d.aiFailNext;
        d.aiFailNext = false;
        d.submissions.unshift({ id: newId, assignmentId, userId: uid, revision: mine.length + 1, fileName, fileSize, submittedAt: now,
          ai: { status: 'running', model: 'demo-ai (mock)', at: now, ...(fail ? { percent: -1 } : {}) },
          review: { status: 'pending' } });
        d.progress[uid].I04 = { status: 'awaiting_review' };
        const t = d.instructorOf[uid];
        if (t) notify(d, now, t, { ja: `提出 ${newId} の確認待ち`, en: `Submission ${newId} is waiting for review` }, '#/reviews');
        audit(d, now, { ja: '成果物を提出', en: 'Submitted a report' }, `${uid} ${newId}`);
      });
      setTimeout(() => update((d, now) => {
        const x = d.submissions.find(y => y.id === newId);
        if (x && x.ai.status === 'running') x.ai = reviewReport(x.revision, x.ai.percent === -1, now);
      }), AI_DELAY_MS);
    },
    reviewReport: (id: string, approve: boolean, comment: string) => update((d, now) => {
      const x = d.submissions.find(y => y.id === id);
      if (!x || x.review.status !== 'pending') return;
      x.review = { status: approve ? 'approved' : 'returned', by: d.sessionUserId, at: now, comment };
      const c = d.cohorts.find(y => y.id === d.users.find(u => u.id === x.userId)?.cohortId);
      const day = c ? Math.round((Date.parse(d.today) - Date.parse(c.start)) / 86_400_000) + 1 : 1;
      d.progress[x.userId].I04 = approve ? { status: 'done', doneDay: day, version: 1 } : { status: 'in_progress' };
      notify(d, now, x.userId, approve
        ? { ja: `提出 ${id} が承認されました`, en: `Submission ${id} was approved` }
        : { ja: `提出 ${id} が差し戻されました：${comment}`, en: `Submission ${id} was returned: ${comment}` }, '#/assignment/F1-P01');
      audit(d, now, approve ? { ja: '成果物を承認', en: 'Approved a report' } : { ja: '成果物を差し戻し', en: 'Returned a report' }, `${x.userId} ${id}`);
    }),

    // ---------- content authoring
    createDraft: (materialId: string) => update((d, now) => {
      const m = d.materials.find(x => x.id === materialId)!;
      if (m.draft) return;
      const base = structuredClone(latest(m));
      m.draft = { ...base, version: base.version + 1, publishedAt: '', publishedBy: d.sessionUserId, note: { ja: '', en: '' } };
      audit(d, now, { ja: '下書きを作成', en: 'Created a draft' }, `${materialId} v${m.draft.version}`);
    }),
    discardDraft: (materialId: string) => update(d => { const m = d.materials.find(x => x.id === materialId)!; delete m.draft; }),
    applyProposal: (materialId: string, changes: ProposalChange[], note: L) => update(d => {
      const m = d.materials.find(x => x.id === materialId)!;
      if (!m.draft) return;
      applyChanges(m.draft, changes);
      m.draft.note = note;
    }),
    proposal: (materialId: string): ProposalChange[] => {
      const m = stateRef.current.materials.find(x => x.id === materialId)!;
      return proposeRevision(latest(m));
    },
    editElement: (materialId: string, chapterId: string, elementId: string, patch: Partial<ContentElement>) => update(d => {
      const el = d.materials.find(x => x.id === materialId)?.draft?.chapters.find(c => c.id === chapterId)?.elements.find(e => e.id === elementId);
      if (el) Object.assign(el, patch);
    }),
    moveElement: (materialId: string, chapterId: string, elementId: string, dir: -1 | 1) => update(d => {
      const els = d.materials.find(x => x.id === materialId)?.draft?.chapters.find(c => c.id === chapterId)?.elements;
      if (!els) return;
      const i = els.findIndex(e => e.id === elementId), j = i + dir;
      if (i < 0 || j < 0 || j >= els.length) return;
      [els[i], els[j]] = [els[j], els[i]];
    }),
    removeElement: (materialId: string, chapterId: string, elementId: string) => update(d => {
      const ch = d.materials.find(x => x.id === materialId)?.draft?.chapters.find(c => c.id === chapterId);
      if (ch) ch.elements = ch.elements.filter(e => e.id !== elementId);
    }),
    addElement: (materialId: string, chapterId: string, el: ContentElement) => update(d => {
      d.materials.find(x => x.id === materialId)?.draft?.chapters.find(c => c.id === chapterId)?.elements.push(el);
    }),
    setDraftNote: (materialId: string, note: L) => update(d => {
      const m = d.materials.find(x => x.id === materialId);
      if (m?.draft) m.draft.note = note;
    }),
    publishDraft: (materialId: string) => update((d, now) => {
      const m = d.materials.find(x => x.id === materialId)!;
      if (!m.draft) return;
      const v = { ...m.draft, publishedAt: now, publishedBy: d.sessionUserId };
      m.versions.push(v);
      delete m.draft;
      // Questions / requests on this material are now reflected. Old positions stay on the old version.
      for (const f of d.feedback) {
        if (f.materialId === materialId && f.kind !== 'memo' && (f.status === 'forwarded')) {
          f.status = 'reflected';
          f.reflectedVersion = v.version;
          notify(d, now, f.userId, { ja: `${f.id} の内容が教材 v${v.version} に反映されました`, en: `${f.id} was reflected in material v${v.version}` }, `#/learn/${materialId}/${f.chapterId}`);
        }
      }
      d.cohorts.forEach(c => { if (Date.parse(c.start) > Date.parse(d.today)) c.materialVersion = v.version; });
      audit(d, now, { ja: `教材 v${v.version} を公開`, en: `Published material v${v.version}` }, materialId);
    }),

    // ---------- extra learning
    assignExtras: (userIds: string[], itemId: string, title: L, dueDays: number) => update((d, now) => {
      const batchId = nextId(d, 'B-');
      const due = addDays(d.today, dueDays);
      for (const uid of userIds) {
        d.extras.push({ id: nextId(d, 'EX-'), userId: uid, itemId, title, due, assignedBy: d.sessionUserId, assignedAt: now, status: 'assigned', batchId });
        notify(d, now, uid, { ja: `追加学習「${title.ja}」が割り当てられました（期限 ${due}）`, en: `Extra learning "${title.en}" assigned (due ${due})` }, '#/home');
      }
      audit(d, now, { ja: `追加学習を ${userIds.length} 名に割当`, en: `Assigned extra learning to ${userIds.length}` }, batchId);
    }),
    cancelBatch: (batchId: string) => update((d, now) => {
      const n = d.extras.filter(x => x.batchId === batchId && x.status === 'assigned').length;
      d.extras = d.extras.filter(x => !(x.batchId === batchId && x.status === 'assigned'));
      audit(d, now, { ja: `一括割当を取消（未完了 ${n} 件）`, en: `Cancelled batch (${n} open)` }, batchId);
    }),
    completeExtra: (id: string) => update((d, now) => {
      const x = d.extras.find(y => y.id === id);
      if (!x || x.status === 'done') return;
      x.status = 'done';
      x.doneAt = now;
      notify(d, now, x.assignedBy, { ja: `${x.userId} が追加学習を完了`, en: `${x.userId} completed extra learning` }, '#/extras');
      audit(d, now, { ja: '追加学習を完了', en: 'Completed extra learning' }, `${x.userId} ${id}`);
    }),

    readNotifications: () => update(d => { d.notifications.forEach(n => { if (n.userId === d.sessionUserId) n.read = true; }); }),
    answerSurvey: (elementId: string, rating: number) => update(d => {
      d.surveys = d.surveys.filter(x => !(x.userId === d.sessionUserId && x.elementId === elementId));
      d.surveys.push({ userId: d.sessionUserId, elementId, rating });
    }),
    grantAttempt: (userId: string, reason: string) => update((d, now) => {
      const m = (d.kv.extraAttempts as Record<string, number> | undefined) ?? {};
      d.kv.extraAttempts = { ...m, [userId]: (m[userId] ?? 0) + 1 };
      notify(d, now, userId, { ja: 'F1 確認テストの受験回数が1回追加されました', en: 'One more attempt was granted for the F1 check test' }, '#/test/F1-T01');
      audit(d, now, { ja: `受験回数を追加：${reason}`, en: `Granted an attempt: ${reason}` }, userId);
    }),
    correctScore: (attemptId: string, score: number, reason: string) => update((d, now) => {
      const a = d.attempts.find(x => x.id === attemptId);
      if (!a) return;
      const before = a.score;
      a.score = score;
      a.passed = score >= (d.tests.find(t => t.id === a.testId)?.passScore ?? 70);
      if (a.passed && d.progress[a.userId]) d.progress[a.userId].I05 = { status: 'done', doneDay: d.progress[a.userId].I05?.doneDay ?? 18, version: a.materialVersion };
      audit(d, now, { ja: `採点訂正 ${before}→${score}：${reason}`, en: `Score corrected ${before}→${score}: ${reason}` }, `${a.userId} ${attemptId}`);
    }),
    setKV: (key: string, value: unknown) => update(d => { d.kv[key] = value; }),
    log: (action: L, target: string) => update((d, now) => audit(d, now, action, target)),
    notifyUser: (userId: string, text: L, link: string) => update((d, now) => notify(d, now, userId, text, link)),
    logExport: (what: string) => update((d, now) => {
      d.demoDone.csv = true;
      audit(d, now, { ja: `CSV出力：${what}`, en: `CSV export: ${what}` }, what);
    }),
  };

  // Confirmations shown as toasts. Kept outside the state updaters, which React may run twice.
  const x = (ja: string, en: string): L => ({ ja, en });
  const s0 = () => stateRef.current;
  const withToasts: typeof actions = {
    ...actions,
    submitAttempt: id => {
      const a = s0().attempts.find(y => y.id === id);
      const test = a && s0().tests.find(y => y.id === a.testId);
      actions.submitAttempt(id);
      if (a && test && a.status === 'in_progress') {
        const sc = Math.round(test.questions.filter((q, i) => a.answers[i] === q.answer).length / test.questions.length * 100);
        toast(sc >= test.passScore ? x(`提出しました：${sc}点・合格`, `Submitted: ${sc} pts, passed`) : x(`提出しました：${sc}点`, `Submitted: ${sc} pts`), sc >= test.passScore ? 'ok' : 'warn');
      }
    },
    submitReport: (...a) => {
      actions.submitReport(...a);
      toast(x('提出しました。AIが下見をしています…', 'Submitted. The AI is pre-checking…'), 'info');
      setTimeout(() => toast(x('AIの下見が終わりました', 'AI pre-check finished')), AI_DELAY_MS + 50);
    },
    reviewReport: (id, approve, comment) => {
      actions.reviewReport(id, approve, comment);
      toast(approve ? x(`${id} を承認し、本人に通知しました`, `Approved ${id}; learner notified`) : x(`${id} を差し戻し、本人に通知しました`, `Returned ${id}; learner notified`), approve ? 'ok' : 'warn');
    },
    addFeedback: f => {
      actions.addFeedback(f);
      toast(f.kind === 'memo' ? x('メモを保存しました', 'Note saved') : x('担当講師に送りました', 'Sent to your instructor'));
    },
    replyFeedback: (id, text, forward) => { actions.replyFeedback(id, text, forward); toast(forward ? x('回答し、教材開発へ回しました', 'Answered and forwarded to content') : x('回答しました', 'Answered')); },
    publishDraft: id => { actions.publishDraft(id); toast(x('新しい版を公開しました。質問者に通知しました', 'New version published; askers notified')); },
    assignExtras: (ids, ...r) => { actions.assignExtras(ids, ...r); toast(x(`${ids.length}名に追加学習を割り当てました`, `Assigned extra learning to ${ids.length}`)); },
    cancelBatch: id => { actions.cancelBatch(id); toast(x('一括割当を取り消しました', 'Batch cancelled'), 'warn'); },
    completeExtra: id => { actions.completeExtra(id); toast(x('追加学習を完了しました', 'Extra learning completed')); },
    markChapterDone: (u, i) => { actions.markChapterDone(u, i); toast(x('章を完了にしました', 'Chapter completed')); },
    grantAttempt: (u, r) => { actions.grantAttempt(u, r); toast(x(`${u} の受験回数を1回追加しました`, `Granted ${u} one more attempt`)); },
    correctScore: (a, sc, r) => { actions.correctScore(a, sc, r); toast(x(`採点を ${sc}点に訂正しました`, `Score corrected to ${sc}`)); },
    logExport: w => { actions.logExport(w); toast(x('CSVを出力しました（操作履歴に記録）', 'CSV exported (logged)')); },
    advanceTime: () => { actions.advanceTime(); toast(x('デモの日付を進めました', 'Demo date advanced'), 'info'); },
  };
  return { state, actions: withToasts };
}

type Store = ReturnType<typeof useStoreImpl>;
const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const store = useStoreImpl();
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

/** Persisted per-module state for the extended screens. */
export function useKV<T>(key: string, initial: T): [T, (v: T | ((p: T) => T)) => void] {
  const { state, actions } = useStore();
  const value = (key in state.kv ? state.kv[key] : initial) as T;
  const set = (v: T | ((p: T) => T)) => actions.setKV(key, typeof v === 'function' ? (v as (p: T) => T)(value) : v);
  return [value, set];
}

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error('StoreProvider missing');
  return s;
}
