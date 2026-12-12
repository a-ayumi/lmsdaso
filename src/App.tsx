import { useEffect, useState } from 'react';
import { useStore } from './store';
import { useT, type Key } from './i18n';
import { fmtDate, userById } from './logic';
import { DEMO_LATER, MAIN_LEARNER } from './seed';
import type { Role, State } from './types';
import { AssignmentPage, Course, ExtraPage, History, Home, Learn, TestPage } from './pages/learner';
import { InstructorProgress, Questions, Reviews } from './pages/instructor';
import { Editor, Requests } from './pages/developer';
import { Audit, Extras, OpsProgress } from './pages/operator';
import { Kpi, Notifications, Overview, Roadmap } from './pages/executive';

function useHash() {
  const [h, setH] = useState(location.hash || '');
  useEffect(() => {
    const f = () => { setH(location.hash); window.scrollTo(0, 0); };
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  return h.replace(/^#/, '') || '';
}

const PERSONAS: { id: string; key: Key }[] = [
  { id: 'E01', key: 'p.exec' },
  { id: MAIN_LEARNER, key: 'p.learner' },
  { id: 'T01', key: 'p.instructor' },
  { id: 'D01', key: 'p.developer' },
  { id: 'O01', key: 'p.operator' },
  { id: 'L051', key: 'p.learnerFeb' },
  { id: 'T05', key: 'p.instructorOther' },
];

const NAV: Record<Role, { href: string; key: Key; icon: string }[]> = {
  learner: [
    { href: '/home', key: 'nav.home', icon: '🏠' }, { href: '/course', key: 'nav.course', icon: '📚' },
    { href: '/test/F1-T01', key: 'nav.test', icon: '📝' }, { href: '/assignment/F1-P01', key: 'nav.assignment', icon: '📄' },
    { href: '/history', key: 'nav.history', icon: '🗂' },
  ],
  instructor: [
    { href: '/reviews', key: 'nav.reviews', icon: '✅' }, { href: '/questions', key: 'nav.questions', icon: '💬' },
    { href: '/progress', key: 'nav.progress', icon: '📊' },
  ],
  developer: [
    { href: '/requests', key: 'nav.requests', icon: '📥' }, { href: '/editor/MAT-000123', key: 'nav.editor', icon: '✏️' },
    { href: '/course', key: 'nav.preview', icon: '👁' },
  ],
  operator: [
    { href: '/ops', key: 'nav.ops', icon: '📊' }, { href: '/extras', key: 'nav.extras', icon: '➕' }, { href: '/audit', key: 'nav.audit', icon: '🧾' },
  ],
  executive: [
    { href: '/overview', key: 'nav.overview', icon: '🎯' }, { href: '/kpi', key: 'nav.kpi', icon: '📈' }, { href: '/roadmap', key: 'nav.roadmap', icon: '🧭' },
  ],
};

const HOME: Record<Role, string> = { learner: '/home', instructor: '/reviews', developer: '/requests', operator: '/ops', executive: '/overview' };

const ALLOWED: Record<Role, RegExp> = {
  learner: /^\/(home|course|learn|test|assignment|extra|history|notifications|roadmap)/,
  instructor: /^\/(reviews|questions|progress|notifications|roadmap|course|learn)/,
  developer: /^\/(requests|editor|course|learn|notifications|roadmap)/,
  operator: /^\/(ops|extras|audit|notifications|roadmap)/,
  executive: /^\/(overview|kpi|roadmap|notifications)/,
};

// ------------------------------------------------------------- guided demo

interface Step { user: string; href: string; key: Key; done?: (s: State) => boolean }
const subs = (s: State) => s.submissions.filter(x => x.userId === MAIN_LEARNER);
const STEPS: Step[] = [
  { user: 'E01', href: '/overview', key: 'tour.1' },
  { user: MAIN_LEARNER, href: '/home', key: 'tour.2' },
  { user: MAIN_LEARNER, href: '/learn/MAT-000123/ch1', key: 'tour.3', done: s => s.feedback.some(f => f.userId === MAIN_LEARNER && f.kind === 'question') },
  { user: MAIN_LEARNER, href: '/test/F1-T01', key: 'tour.4', done: s => s.attempts.some(a => a.userId === MAIN_LEARNER && a.status === 'submitted') },
  { user: MAIN_LEARNER, href: '/assignment/F1-P01', key: 'tour.5', done: s => subs(s).some(x => x.ai.status !== 'running') },
  { user: 'T01', href: '/reviews', key: 'tour.6', done: s => subs(s).some(x => x.review.status === 'returned') },
  { user: MAIN_LEARNER, href: '/assignment/F1-P01', key: 'tour.7', done: s => subs(s).some(x => x.revision >= 2) },
  { user: 'T01', href: '/reviews', key: 'tour.8', done: s => subs(s).some(x => x.review.status === 'approved') },
  { user: 'T01', href: '/questions', key: 'tour.9', done: s => s.feedback.some(f => f.userId === MAIN_LEARNER && (f.status === 'forwarded' || f.status === 'reflected')) },
  { user: 'D01', href: '/requests', key: 'tour.10', done: s => s.materials.some(m => m.versions.length > 1) },
  { user: MAIN_LEARNER, href: '/notifications', key: 'tour.11' },
  { user: 'O01', href: '/ops', key: 'tour.12', done: s => s.extras.some(x => x.userId === MAIN_LEARNER) },
  { user: MAIN_LEARNER, href: '/home', key: 'tour.13', done: s => s.extras.some(x => x.userId === MAIN_LEARNER && x.status === 'done') },
  { user: 'O01', href: '/extras', key: 'tour.14', done: s => !!s.demoDone.csv },
  { user: 'E01', href: '/kpi', key: 'tour.15', done: s => s.today === DEMO_LATER },
  { user: 'T05', href: '/progress', key: 'tour.16' },
];

function Tour({ open, setOpen }: { open: boolean; setOpen: (v: boolean) => void }) {
  const { state: s, actions } = useStore();
  const { t, L } = useT();
  const [i, setI] = useState(() => Number(localStorage.getItem('lmsdaso:tour') ?? 0));
  useEffect(() => localStorage.setItem('lmsdaso:tour', String(i)), [i]);
  const step = STEPS[Math.min(i, STEPS.length - 1)];
  const go = (k: number) => {
    const st = STEPS[k];
    setI(k);
    actions.switchUser(st.user);
    location.hash = '#' + st.href;
  };
  if (!open) return <button className="tour-fab" onClick={() => setOpen(true)} aria-label={t('tour.open')}>▶ {t('tour.short')} {i + 1}/{STEPS.length}</button>;
  const ok = step.done?.(s);
  const here = s.sessionUserId === step.user && location.hash.replace('#', '').startsWith(step.href);
  return (
    <aside className="tour" aria-label={t('tour.title')}>
      <div className="row between">
        <b>{t('tour.title')} {i + 1} / {STEPS.length}</b>
        <button className="ghost small" onClick={() => setOpen(false)} aria-label={t('common.close')}>▾</button>
      </div>
      <div className="tour-dots">{STEPS.map((st, k) => <button key={k} className={`${k === i ? 'on' : ''} ${st.done?.(s) ? 'ok' : ''}`} onClick={() => go(k)} aria-label={`step ${k + 1}`} />)}</div>
      <p className="small muted">{t('tour.as', { who: L(userById(s, step.user)?.name) })}</p>
      <p>{t(step.key)}</p>
      {ok && <p className="ok small">✓ {t('tour.doneStep')}</p>}
      <div className="row gap wrap">
        {!here && <button onClick={() => go(i)}>{t('tour.go')}</button>}
        {i > 0 && <button className="ghost" onClick={() => go(i - 1)}>←</button>}
        {i < STEPS.length - 1 && <button className={here ? '' : 'ghost'} onClick={() => go(i + 1)}>{t('tour.next')} →</button>}
      </div>
    </aside>
  );
}

// ------------------------------------------------------------- shell

export default function App() {
  const { state: s, actions } = useStore();
  const { t, L, lang } = useT();
  const path = useHash();
  const me = userById(s, s.sessionUserId)!;
  const [tourOpen, setTourOpen] = useState(() => { const v = localStorage.getItem('lmsdaso:tourOpen'); return v === null ? innerWidth > 760 : v !== '0'; });
  useEffect(() => localStorage.setItem('lmsdaso:tourOpen', tourOpen ? '1' : '0'), [tourOpen]);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  useEffect(() => { if (!path) location.replace('#' + HOME[me.role]); }, [path, me.role]);
  const unread = s.notifications.filter(n => n.userId === me.id && !n.read).length;

  const switchUser = (id: string) => {
    actions.switchUser(id);
    const role = userById(s, id)!.role;
    if (!ALLOWED[role].test(path)) location.hash = '#' + HOME[role];
  };

  const parts = path.split('/').filter(Boolean);
  let page: React.ReactNode;
  if (!ALLOWED[me.role].test(path)) {
    page = <div className="stack narrow"><h1>🔒 {t('guard.title')}</h1><p>{t('guard.body')}</p><a className="btn" href={'#' + HOME[me.role]}>{t('guard.home')}</a></div>;
  } else {
    switch (parts[0]) {
      case 'home': page = <Home />; break;
      case 'course': page = <Course />; break;
      case 'learn': page = <Learn materialId={parts[1]} chapterId={parts[2]} />; break;
      case 'test': page = <TestPage testId={parts[1]} />; break;
      case 'assignment': page = <AssignmentPage assignmentId={parts[1]} />; break;
      case 'extra': page = <ExtraPage id={parts[1]} />; break;
      case 'history': page = <History />; break;
      case 'notifications': page = <Notifications />; break;
      case 'reviews': page = <Reviews />; break;
      case 'questions': page = <Questions />; break;
      case 'progress': page = <InstructorProgress />; break;
      case 'requests': page = <Requests />; break;
      case 'editor': page = <Editor materialId={parts[1]} />; break;
      case 'ops': page = <OpsProgress />; break;
      case 'extras': page = <Extras />; break;
      case 'audit': page = <Audit />; break;
      case 'overview': page = <Overview onStartTour={() => setTourOpen(true)} />; break;
      case 'kpi': page = <Kpi />; break;
      case 'roadmap': page = <Roadmap />; break;
      default: page = null;
    }
  }

  const nav = NAV[me.role];
  return (
    <div className="app">
      <header className="top">
        <a className="brand" href={'#' + HOME[me.role]}><span className="logo">◆</span> LMS Demo</a>
        <span className="chip" title={t('top.dateTitle')}>📅 {fmtDate(s.today, lang)}</span>
        <div className="top-right">
          <label className="persona">
            <span className="sr">{t('top.switch')}</span>
            <select value={me.id} onChange={e => switchUser(e.target.value)} aria-label={t('top.switch')}>
              {PERSONAS.map(p => <option key={p.id} value={p.id}>{t(p.key)}：{L(userById(s, p.id)?.name)}</option>)}
            </select>
          </label>
          <a className="bell" href="#/notifications" aria-label={t('nav.notifications')}>🔔{unread > 0 && <span className="count">{unread}</span>}</a>
          <button className="ghost small" onClick={() => actions.setLang(lang === 'ja' ? 'en' : 'ja')} aria-label="language">{lang === 'ja' ? 'EN' : 'JA'}</button>
          <button className="ghost small" onClick={() => { if (confirm(t('top.resetConfirm'))) { actions.reset(); localStorage.setItem('lmsdaso:tour', '0'); location.hash = '#/overview'; location.reload(); } }} title={t('top.reset')}>↺</button>
        </div>
      </header>
      <div className="body">
        <nav className="side-nav" aria-label="main">
          <p className="role-label">{t(`role.${me.role}`)}</p>
          {nav.map(n => <a key={n.href} href={'#' + n.href} className={path.startsWith(n.href) ? 'on' : ''}><span aria-hidden>{n.icon}</span>{t(n.key)}</a>)}
          <a href="#/notifications" className={path.startsWith('/notifications') ? 'on' : ''}><span aria-hidden>🔔</span>{t('nav.notifications')}{unread > 0 && <span className="count">{unread}</span>}</a>
          <div className="side-foot">
            <a href="#/roadmap" className="small">{t('nav.roadmap')}</a>
            <p className="muted tiny">{t('top.fictional')}</p>
          </div>
        </nav>
        <main className="main" id="main">{page}</main>
      </div>
      <nav className="bottom-nav" aria-label="main mobile">
        {nav.slice(0, 4).map(n => <a key={n.href} href={'#' + n.href} className={path.startsWith(n.href) ? 'on' : ''}><span aria-hidden>{n.icon}</span><span>{t(n.key)}</span></a>)}
        <a href="#/notifications" className={path.startsWith('/notifications') ? 'on' : ''}><span aria-hidden>🔔</span><span>{t('nav.notifications')}</span></a>
      </nav>
      <Tour open={tourOpen} setOpen={setTourOpen} />
    </div>
  );
}
