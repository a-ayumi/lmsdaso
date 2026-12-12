import { useEffect, useState, type ReactNode } from 'react';
import { useStore } from './store';
import { useT, type Key } from './i18n';
import { fmtDate, userById } from './logic';
import { DEMO_LATER, MAIN_LEARNER } from './seed';
import type { L, Role, State } from './types';
import { Icon, type IconName } from './components/icons';
import { AssignmentPage, Course, ExtraPage, History, Home, Learn, TestPage } from './pages/learner';
import { InstructorProgress, Questions, Reviews } from './pages/instructor';
import { Editor, Requests } from './pages/developer';
import { Audit, Extras, OpsProgress } from './pages/operator';
import { Kpi, Notifications, Overview, Roadmap } from './pages/executive';
import * as XL from './pages/ext-learner';
import * as XS from './pages/ext-staff';
import { Architecture, Catalog, Cost, ROLE_NAME, Welcome } from './pages/info';

function useHash() {
  const [h, setH] = useState(location.hash || '');
  useEffect(() => {
    const f = () => { setH(location.hash); window.scrollTo(0, 0); };
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  return h.replace(/^#/, '') || '';
}

const PERSONAS = ['E01', MAIN_LEARNER, 'L051', 'T01', 'T05', 'D01', 'O01', 'A01', 'S01'];

interface NavItem { href: string; label: L; icon: IconName; sec?: L }
const n = (href: string, ja: string, en: string, icon: IconName, sec?: L): NavItem => ({ href, label: { ja, en }, icon, sec });
const EXT: L = { ja: '2次開発以降', en: 'Phase 2+' };

const NAV: Record<Role, NavItem[]> = {
  learner: [
    n('/home', 'ホーム', 'Home', 'home'), n('/course', '研修・教材', 'Courses', 'book'), n('/test/F1-T01', 'テスト', 'Test', 'test'),
    n('/assignment/F1-P01', '課題', 'Assignment', 'file'), n('/history', '学習履歴', 'History', 'history'),
    n('/mypage', 'マイページ', 'My page', 'users', EXT), n('/plan', '学習計画', 'Study plan', 'calendar', EXT), n('/review', '復習', 'Review', 'star', EXT),
    n('/career', 'キャリア・スキル', 'Career & skills', 'award', EXT), n('/qualifications', '資格', 'Certifications', 'shield', EXT),
    n('/trainings', '研修を探す', 'Find trainings', 'search', EXT), n('/calendar', 'カレンダー', 'Calendar', 'calendar', EXT), n('/live', 'ライブ', 'Live', 'video', EXT),
    n('/tutor', 'AIチューター', 'AI tutor', 'cpu', EXT), n('/roleplay', 'ロールプレイ', 'Role-play', 'chat', EXT), n('/lab', '演習ラボ', 'Labs', 'terminal', EXT),
    n('/quest', 'クエスト', 'Quests', 'play', EXT), n('/community', 'コミュニティ', 'Community', 'users', EXT), n('/portfolio', 'ポートフォリオ', 'Portfolio', 'layers', EXT),
  ],
  instructor: [
    n('/reviews', '承認待ち', 'Reviews', 'check'), n('/questions', '質問', 'Questions', 'chat'), n('/progress', '受講生の進捗', 'Learner progress', 'chart'),
    n('/attendance', '出欠・振替', 'Attendance', 'calendar', EXT), n('/exceptions', '受験の例外', 'Test exceptions', 'test', EXT), n('/live', 'ライブ', 'Live', 'video', EXT),
  ],
  developer: [
    n('/requests', '修正依頼', 'Requests', 'send'), n('/editor/MAT-000123', '教材編集', 'Editor', 'edit'), n('/course', '教材プレビュー', 'Preview', 'eye'),
    n('/authoring', '教材の管理', 'Content mgmt', 'layers', EXT), n('/bank', '問題バンク', 'Question bank', 'database', EXT), n('/content-analytics', '品質分析', 'Quality', 'chart', EXT),
  ],
  operator: [
    n('/ops', '進捗・滞留', 'Progress', 'chart'), n('/extras', '追加学習', 'Extra learning', 'plus'), n('/audit', '操作履歴', 'Audit log', 'log'),
    n('/applications', '応募・承認', 'Applications', 'briefcase', EXT), n('/cohorts', '開講回', 'Cohorts', 'calendar', EXT), n('/surveys', 'アンケート', 'Surveys', 'star', EXT),
    n('/reports', 'レポート', 'Reports', 'file', EXT), n('/articles', 'お知らせ・記事', 'Articles', 'edit', EXT),
  ],
  admin: [
    n('/users', 'ユーザー・グループ', 'Users & groups', 'users'), n('/roles', '役割と権限', 'Roles', 'lock'), n('/security', 'セキュリティ', 'Security', 'shield'),
    n('/audit', '操作履歴', 'Audit log', 'log'),
    n('/backup', 'バックアップ', 'Backup', 'database', EXT), n('/notify-admin', '通知の管理', 'Notifications', 'bell', EXT), n('/integrations', '連携・移行', 'Integrations', 'link', EXT),
  ],
  sales: [n('/sales', '研修履歴レポート', 'Training reports', 'briefcase')],
  executive: [
    n('/overview', '概要', 'Overview', 'home'), n('/kpi', 'KPI', 'KPI', 'chart'), n('/roadmap', '今後の進め方', 'Next steps', 'map'),
  ],
};

const HOME: Record<Role, string> = { learner: '/home', instructor: '/reviews', developer: '/requests', operator: '/ops', admin: '/users', sales: '/sales', executive: '/overview' };

const COMMON = 'welcome|catalog|architecture|cost|roadmap|help|search|settings|login|notifications';
const ALLOWED: Record<Role, RegExp> = {
  learner: /^\/(home|mypage|course|learn|test|assignment|extra|history|plan|review|career|qualifications|trainings|calendar|live|tutor|roleplay|lab|quest|community|portfolio)/,
  instructor: /^\/(reviews|questions|progress|attendance|exceptions|course|learn|calendar|live)/,
  developer: /^\/(requests|editor|course|learn|authoring|bank|content-analytics)/,
  operator: /^\/(ops|extras|audit|applications|cohorts|surveys|reports|articles|calendar)/,
  admin: /^\/(users|roles|security|backup|notify-admin|integrations|audit)/,
  sales: /^\/(sales)/,
  executive: /^\/(overview|kpi|reports)/,
};
const allowed = (role: Role, path: string) => new RegExp(`^/(${COMMON})`).test(path) || ALLOWED[role].test(path);
const INFO = /^\/(welcome|architecture|cost|catalog)/;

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
  if (!open) return <button className="tour-fab" onClick={() => setOpen(true)} aria-label={t('tour.open')}><Icon name="play" size={14} /> {t('tour.short')} {i + 1}/{STEPS.length}</button>;
  const ok = step.done?.(s);
  const here = s.sessionUserId === step.user && location.hash.replace('#', '').startsWith(step.href);
  const who = userById(s, step.user)!;
  return (
    <aside className="tour" aria-label={t('tour.title')}>
      <div className="row between">
        <b>{t('tour.title')} <span className="muted">{i + 1} / {STEPS.length}</span></b>
        <button className="ghost small" onClick={() => setOpen(false)} aria-label={t('common.close')}>—</button>
      </div>
      <div className="tour-dots">{STEPS.map((st, k) => <button key={k} className={`${k === i ? 'on' : ''} ${st.done?.(s) ? 'ok' : ''}`} onClick={() => go(k)} aria-label={`step ${k + 1}`} />)}</div>
      <p className="small"><span className={`role-dot r-${who.role}`} />{t('tour.as', { who: L(who.name) })}</p>
      <p>{t(step.key)}</p>
      {ok && <p className="ok small"><Icon name="check" size={14} /> {t('tour.doneStep')}</p>}
      <div className="row gap wrap">
        {!here && <button onClick={() => go(i)}>{t('tour.go')}</button>}
        {i > 0 && <button className="ghost" onClick={() => go(i - 1)} aria-label="previous">←</button>}
        {i < STEPS.length - 1 && <button className={here ? '' : 'ghost'} onClick={() => go(i + 1)}>{t('tour.next')} →</button>}
      </div>
    </aside>
  );
}

// ------------------------------------------------------------- shell

export default function App() {
  const { state: s, actions } = useStore();
  const { t, L, tt, lang } = useT();
  const path = useHash();
  const me = userById(s, s.sessionUserId)!;
  const [tourOpen, setTourOpen] = useState(() => { const v = localStorage.getItem('lmsdaso:tourOpen'); return v === null ? false : v !== '0'; });
  useEffect(() => localStorage.setItem('lmsdaso:tourOpen', tourOpen ? '1' : '0'), [tourOpen]);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  useEffect(() => { document.documentElement.dataset.role = me.role; }, [me.role]);
  useEffect(() => { if (!path) location.replace('#/welcome'); }, [path]);
  const unread = s.notifications.filter(x => x.userId === me.id && !x.read).length;
  const startTour = () => { setTourOpen(true); };

  const switchUser = (id: string) => {
    actions.switchUser(id);
    const role = userById(s, id)!.role;
    if (!allowed(role, path)) location.hash = '#' + HOME[role];
  };

  const parts = path.split('/').filter(Boolean);
  if (parts[0] === 'login') return <XS.Login onDone={() => { location.hash = '#' + HOME[me.role]; }} />;

  let page: ReactNode;
  if (path && !allowed(me.role, path)) {
    page = <div className="stack narrow"><h1><Icon name="lock" /> {t('guard.title')}</h1><p>{t('guard.body')}</p><a className="btn" href={'#' + HOME[me.role]}>{t('guard.home')}</a></div>;
  } else {
    const r: Record<string, () => ReactNode> = {
      welcome: () => <Welcome onStartTour={() => { startTour(); location.hash = '#/overview'; actions.switchUser('E01'); }} />,
      architecture: () => <Architecture />, cost: () => <Cost />, catalog: () => <Catalog />,
      home: () => <Home />, course: () => <Course />, learn: () => <Learn materialId={parts[1]} chapterId={parts[2]} />,
      test: () => <TestPage testId={parts[1]} />, assignment: () => <AssignmentPage assignmentId={parts[1]} />,
      extra: () => <ExtraPage id={parts[1]} />, history: () => <History />, notifications: () => <Notifications />,
      reviews: () => <Reviews />, questions: () => <Questions />, progress: () => <InstructorProgress />,
      requests: () => <Requests />, editor: () => <Editor materialId={parts[1]} />,
      ops: () => <OpsProgress />, extras: () => <Extras />, audit: () => <Audit />,
      overview: () => <Overview onStartTour={startTour} />, kpi: () => <Kpi />, roadmap: () => <Roadmap />,
      mypage: () => <XL.MyPage />, qualifications: () => <XL.Qualifications />, plan: () => <XL.Plan />, review: () => <XL.Review />,
      career: () => <XL.Career />, tutor: () => <XL.Tutor />, roleplay: () => <XL.Roleplay />, lab: () => <XL.Lab />, quest: () => <XL.Quest />,
      community: () => <XL.Community />, portfolio: () => <XL.Portfolio />, trainings: () => <XL.Trainings />, calendar: () => <XL.Calendar />,
      live: () => <XL.Live />, settings: () => <XL.Settings />, help: () => <XL.Help />, search: () => <XL.Search />,
      attendance: () => <XS.Attendance />, exceptions: () => <XS.Exceptions />, bank: () => <XS.Bank />, authoring: () => <XS.Authoring />,
      'content-analytics': () => <XS.ContentAnalytics />, applications: () => <XS.Applications />, cohorts: () => <XS.Cohorts />,
      surveys: () => <XS.Surveys />, reports: () => <XS.Reports />, articles: () => <XS.Articles />, users: () => <XS.Users />,
      roles: () => <XS.Roles />, 'notify-admin': () => <XS.NotifyAdmin />, security: () => <XS.Security />, backup: () => <XS.Backup />,
      integrations: () => <XS.Integrations />, sales: () => <XS.Sales />,
    };
    page = r[parts[0]]?.() ?? null;
  }

  const nav = NAV[me.role];
  const info = INFO.test(path);
  const core = nav.filter(x => !x.sec);
  const ext = nav.filter(x => x.sec);
  const link = (x: NavItem) => <a key={x.href} href={'#' + x.href} className={path.startsWith(x.href) ? 'on' : ''}><Icon name={x.icon} size={16} /><span>{L(x.label)}</span></a>;
  const online = 14 + (s.today === DEMO_LATER ? 9 : 0);

  return (
    <div className={`app ${info ? 'is-info' : ''}`} data-role={me.role}>
      <header className="top">
        <a className="brand" href="#/welcome"><span className="logo" aria-hidden>LMS</span><span className="brand-name">{tt('研修LMS デモ', 'Training LMS demo')}</span></a>
        <nav className="top-links" aria-label="reference">
          <a href="#/welcome" className={path.startsWith('/welcome') ? 'on' : ''}>{tt('製品案内', 'Product')}</a>
          <a href="#/catalog" className={path.startsWith('/catalog') ? 'on' : ''}>{tt('機能一覧', 'Features')}</a>
          <a href="#/architecture" className={path.startsWith('/architecture') ? 'on' : ''}>{tt('構成', 'Architecture')}</a>
          <a href="#/cost" className={path.startsWith('/cost') ? 'on' : ''}>{tt('費用', 'Cost')}</a>
        </nav>
        <div className="top-right">
          <span className="chip date" title={t('top.dateTitle')}><Icon name="calendar" size={14} /> {fmtDate(s.today, lang)}</span>
          <span className="chip presence" title={tt('いまオンラインの人数（架空）', 'People online now (fictional)')}><span className="dot-online" />{online}</span>
          <label className="persona">
            <span className="sr">{t('top.switch')}</span>
            <span className={`role-dot r-${me.role}`} aria-hidden />
            <select value={me.id} onChange={e => switchUser(e.target.value)} aria-label={t('top.switch')}>
              {PERSONAS.map(id => { const u = userById(s, id)!; return <option key={id} value={id}>{L(ROLE_NAME[u.role])}：{L(u.name)}</option>; })}
            </select>
          </label>
          <a className="bell" href="#/notifications" aria-label={t('nav.notifications')}><Icon name="bell" size={18} />{unread > 0 && <span className="count">{unread}</span>}</a>
          <button className="ghost small" onClick={() => actions.setLang(lang === 'ja' ? 'en' : 'ja')} aria-label="language">{lang === 'ja' ? 'EN' : 'JA'}</button>
          <button className="ghost small" onClick={() => { if (confirm(t('top.resetConfirm'))) { actions.reset(); localStorage.setItem('lmsdaso:tour', '0'); location.hash = '#/welcome'; location.reload(); } }} title={t('top.reset')} aria-label={t('top.reset')}>↺</button>
        </div>
      </header>
      <div className="body">
        {!info && (
          <nav className="side-nav" aria-label="main">
            <div className="who">
              <span className="role-label">{L(ROLE_NAME[me.role])}</span>
              <b>{L(me.name)}</b>
              <span className="tiny muted">{L(me.title)}</span>
            </div>
            {core.map(link)}
            <a href="#/notifications" className={path.startsWith('/notifications') ? 'on' : ''}><Icon name="bell" size={16} /><span>{t('nav.notifications')}</span>{unread > 0 && <span className="count">{unread}</span>}</a>
            {ext.length > 0 && <p className="nav-sec">{L(EXT)}</p>}
            {ext.map(link)}
            <p className="nav-sec">{tt('共通', 'Common')}</p>
            <a href="#/search" className={path.startsWith('/search') ? 'on' : ''}><Icon name="search" size={16} /><span>{tt('検索', 'Search')}</span></a>
            <a href="#/settings" className={path.startsWith('/settings') ? 'on' : ''}><Icon name="settings" size={16} /><span>{tt('設定', 'Settings')}</span></a>
            <a href="#/help" className={path.startsWith('/help') ? 'on' : ''}><Icon name="help" size={16} /><span>{tt('ヘルプ', 'Help')}</span></a>
            <a href="#/login"><Icon name="lock" size={16} /><span>{tt('サインイン画面', 'Sign-in screen')}</span></a>
            <div className="side-foot"><p className="muted tiny">{t('top.fictional')}</p></div>
          </nav>
        )}
        <main className="main" id="main">{page}</main>
      </div>
      {!info && (
        <nav className="bottom-nav" aria-label="main mobile">
          {core.slice(0, 4).map(x => <a key={x.href} href={'#' + x.href} className={path.startsWith(x.href) ? 'on' : ''}><Icon name={x.icon} size={18} /><span>{L(x.label)}</span></a>)}
          <a href="#/notifications" className={path.startsWith('/notifications') ? 'on' : ''}><Icon name="bell" size={18} /><span>{t('nav.notifications')}</span></a>
        </nav>
      )}
      <Tour open={tourOpen} setOpen={setTourOpen} />
    </div>
  );
}
