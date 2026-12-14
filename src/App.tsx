import { useEffect, useState, type ReactNode } from 'react';
import { useStore } from './store';
import { useT, type Key } from './i18n';
import { fmtDate, userById } from './logic';
import { DEMO_LATER, MAIN_LEARNER } from './seed';
import type { L, Role, State } from './types';
import { Icon, type IconName } from './components/icons';
import { AssignmentPage, ExtraPage, History, Learn, TestPage } from './pages/learner';
import { Growth, Home } from './pages/hub-learner';
import { CareerPath, LearningPath, SubjectPage, TrainingPage } from './pages/hub-curri';
import { Board, DraftReview, Grades, LearnerDetail, TeachHome } from './pages/hub-staff';
import { Finance } from './pages/hub-exec';
import { Runs } from './pages/admin-runs';
import { Accounts, Proposal } from './pages/hub-sales';
import { InstructorProgress, Questions, Reviews } from './pages/instructor';
import { Editor, Requests } from './pages/developer';
import { Audit, Extras, OpsProgress } from './pages/operator';
import { Kpi, Notifications, Roadmap } from './pages/executive';
import * as XL from './pages/ext-learner';
import * as XS from './pages/ext-staff';
import { Architecture, Catalog, Cost, Requirements, ROLE_NAME, Welcome } from './pages/info';
import { DEMO_NOTES_ID } from './components/demo';
import { Palette, type PaletteEntry } from './components/palette';
import { Badge } from './components/ui';
import { screenAbout } from './content/screens';
import { Toaster } from './toast';
import { flashTo } from './nav';

function useHash() {
  const [h, setH] = useState(location.hash || '');
  useEffect(() => {
    const f = () => { setH(location.hash); window.scrollTo(0, 0); };
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  return h.replace(/^#/, '') || '';
}

const PERSONAS = ['E01', MAIN_LEARNER, 'L051', 'T01', 'D01', 'A01', 'S01'];

interface Page { href: string; label: L; match?: RegExp }
interface Section { label: L; icon: IconName; pages: Page[] }
const pg = (href: string, ja: string, en: string, match?: RegExp): Page => ({ href, label: { ja, en }, match });
const sec = (ja: string, en: string, icon: IconName, pages: Page[]): Section => ({ label: { ja, en }, icon, pages });

/** Sidebar = a few task-based sections; the pages of a section appear as tabs at the top of the page. */
const NAV: Record<Role, Section[]> = {
  learner: [
    sec('ホーム', 'Home', 'home', [pg('/home', 'ホーム', 'Home'), pg('/mypage', 'マイページ', 'My page'), pg('/notifications', '通知', 'Notifications')]),
    sec('カリキュラム・計画', 'Curriculum & plan', 'book', [pg('/path', 'キャリア・ラーニングパス', 'Career & learning path', /^\/lpath/), pg('/course', '研修・科目', 'Training & subjects', /^\/(training|subject|learn|extra|test|assignment)/), pg('/plan', '学習計画（AI）', 'Study plan (AI)'), pg('/calendar', 'スケジュール', 'Schedule'), pg('/review', '復習', 'Review'), pg('/live', 'ライブ', 'Live')]),
    sec('成績・成長', 'Scores & growth', 'award', [pg('/growth', '成績・進捗の予実', 'Plan vs actual'), pg('/history', '学習履歴', 'History'), pg('/career', 'キャリア・スキル', 'Career & skills'), pg('/qualifications', '資格', 'Certifications'), pg('/portfolio', 'ポートフォリオ', 'Portfolio'), pg('/quest', 'クエスト', 'Quests')]),
    sec('AIで練習', 'Practice with AI', 'cpu', [pg('/tutor', 'AIチューター', 'AI tutor'), pg('/roleplay', 'ロールプレイ', 'Role-play'), pg('/lab', '演習ラボ', 'Labs')]),
    sec('研修・仲間', 'Trainings & peers', 'users', [pg('/trainings', '研修を探す', 'Find trainings'), pg('/community', 'コミュニティ', 'Community')]),
  ],
  instructor: [
    sec('ホーム', 'Home', 'home', [pg('/teach', 'ホーム', 'Home'), pg('/reviews', '承認待ち', 'Reviews'), pg('/questions', '質問・声', 'Questions')]),
    sec('受講生', 'Learners', 'users', [pg('/grades', '成績・進捗', 'Scores & progress', /^\/learner\//), pg('/progress', '進捗マトリクス', 'Matrix'), pg('/ops', '遅れ・追加学習', 'Delays & extra'), pg('/extras', '追加学習の状況', 'Extra learning'), pg('/attendance', '出欠・振替', 'Attendance'), pg('/exceptions', '受験の例外', 'Test exceptions')]),
    sec('教材', 'Content', 'book', [pg('/draft-review', '開発中のレビュー', 'Draft review'), pg('/course', '研修・科目', 'Training & subjects', /^\/(training|subject|learn)/), pg('/surveys', 'アンケート', 'Surveys')]),
    sec('授業', 'Classes', 'video', [pg('/live', 'ライブ', 'Live'), pg('/calendar', 'カレンダー', 'Calendar')]),
  ],
  developer: [
    sec('制作・レビュー', 'Production', 'edit', [pg('/board', '進捗ボード', 'Board'), pg('/editor/MAT-000123', '教材編集', 'Editor'), pg('/authoring', '教材の管理', 'Content mgmt'), pg('/bank', '問題バンク', 'Question bank')]),
    sec('改善', 'Improve', 'send', [pg('/requests', '修正依頼', 'Requests'), pg('/grades', '成績・進捗（匿名）', 'Scores (anonymous)'), pg('/content-analytics', '品質分析', 'Quality'), pg('/course', 'プレビュー', 'Preview', /^\/(training|subject|learn)/)]),
  ],
  admin: [
    sec('ユーザー・権限', 'Users & roles', 'users', [pg('/users', 'ユーザー・タグ', 'Users & tags'), pg('/roles', '役割タグと権限', 'Role tags')]),
    sec('研修実施・募集', 'Runs & recruiting', 'briefcase', [pg('/cohorts', '研修実施', 'Training runs'), pg('/applications', '応募・承認', 'Applications'), pg('/articles', 'お知らせ・記事', 'Articles'), pg('/reports', 'レポート', 'Reports')]),
    sec('安全・運用', 'Security & ops', 'shield', [pg('/security', 'セキュリティ', 'Security'), pg('/backup', 'バックアップ', 'Backup'), pg('/audit', '操作履歴', 'Audit log')]),
    sec('通知・連携', 'Notifications & integrations', 'link', [pg('/notify-admin', '通知の管理', 'Notifications'), pg('/integrations', '連携・移行', 'Integrations')]),
  ],
  sales: [sec('担当・提案', 'Accounts & proposals', 'briefcase', [pg('/accounts', '担当の受講生', 'My accounts', /^\/proposal\//), pg('/sales', '研修履歴レポート', 'Training reports')])],
  executive: [
    sec('お金と成果', 'Money & results', 'yen', [pg('/finance', '予実と着地', 'Plan vs actual')]),
    sec('研修の効果', 'Training effect', 'chart', [pg('/kpi', '改訂の効果', 'Revision effect'), pg('/reports', 'レポート', 'Reports')]),
  ],
};
const hit = (p: Page, path: string) => path.startsWith(p.href) || !!p.match?.test(path);

const HOME: Record<Role, string> = { learner: '/home', instructor: '/teach', developer: '/board', admin: '/users', sales: '/accounts', executive: '/finance' };

const COMMON = 'welcome|catalog|architecture|cost|roadmap|requirements|help|search|settings|login|notifications';
const ALLOWED: Record<Role, RegExp> = {
  learner: /^\/(home|mypage|course|training|subject|lpath|learn|test|assignment|extra|history|plan|path|growth|review|career|qualifications|trainings|calendar|live|tutor|roleplay|lab|quest|community|portfolio)/,
  instructor: /^\/(teach|reviews|questions|grades|learner\/|progress|ops|extras|attendance|exceptions|draft-review|course|training|subject|learn|surveys|calendar|live)/,
  developer: /^\/(board|requests|editor|grades|course|training|subject|learn|authoring|bank|content-analytics)/,
  admin: /^\/(users|roles|applications|cohorts|articles|reports|security|backup|notify-admin|integrations|audit|calendar)/,
  sales: /^\/(accounts|proposal|sales)/,
  executive: /^\/(finance|kpi|reports)/,
};
const allowed = (role: Role, path: string) => new RegExp(`^/(${COMMON})`).test(path) || ALLOWED[role].test(path);
const INFO = /^\/(welcome|architecture|cost|catalog|roadmap|requirements)/;

// ------------------------------------------------------------- guided demo

interface Step { user: string; href: string; key: Key; done?: (s: State) => boolean }
const subs = (s: State) => s.submissions.filter(x => x.userId === MAIN_LEARNER);
const STEPS: Step[] = [
  { user: 'E01', href: '/finance', key: 'tour.17' },
  { user: MAIN_LEARNER, href: '/home', key: 'tour.2' },
  { user: MAIN_LEARNER, href: '/learn/MAT-000123/ch1', key: 'tour.3', done: s => s.feedback.some(f => f.userId === MAIN_LEARNER && f.kind === 'question') },
  { user: MAIN_LEARNER, href: '/test/F1-T01', key: 'tour.4', done: s => s.attempts.some(a => a.userId === MAIN_LEARNER && a.status === 'submitted') },
  { user: MAIN_LEARNER, href: '/assignment/F1-P01', key: 'tour.5', done: s => subs(s).some(x => x.ai.status !== 'running') },
  { user: 'T01', href: '/teach', key: 'tour.18' },
  { user: 'T01', href: '/reviews', key: 'tour.6', done: s => subs(s).some(x => x.review.status === 'returned') },
  { user: MAIN_LEARNER, href: '/assignment/F1-P01', key: 'tour.7', done: s => subs(s).some(x => x.revision >= 2) },
  { user: 'T01', href: '/reviews', key: 'tour.8', done: s => subs(s).some(x => x.review.status === 'approved') },
  { user: 'T01', href: '/questions', key: 'tour.9', done: s => s.feedback.some(f => f.userId === MAIN_LEARNER && (f.status === 'forwarded' || f.status === 'reflected')) },
  { user: 'D01', href: '/requests', key: 'tour.10', done: s => s.materials.some(m => m.versions.length > 1) },
  { user: 'D01', href: '/board', key: 'tour.19' },
  { user: MAIN_LEARNER, href: '/notifications', key: 'tour.11' },
  { user: 'T01', href: '/ops', key: 'tour.12', done: s => s.extras.some(x => x.userId === MAIN_LEARNER) },
  { user: MAIN_LEARNER, href: '/home', key: 'tour.13', done: s => s.extras.some(x => x.userId === MAIN_LEARNER && x.status === 'done') },
  { user: 'T01', href: '/extras', key: 'tour.14', done: s => !!s.demoDone.csv },
  { user: 'E01', href: '/kpi', key: 'tour.15', done: s => s.today === DEMO_LATER },
  { user: 'S01', href: '/accounts', key: 'tour.20' },
];

/** What the demo navigator reads off the visible screen: in-page tabs and section headings. */
interface Spot { label: string; on?: boolean }
const TAB_SEL = '.tabs [role=tab], .seg > button';
const SEC_SEL = 'h2';
function useScreenScan(path: string) {
  const [tabs, setTabs] = useState<Spot[]>([]);
  const [secs, setSecs] = useState<Spot[]>([]);
  const [title, setTitle] = useState('');
  useEffect(() => {
    const main = document.getElementById('main');
    if (!main) return;
    let raf = 0;
    let io: IntersectionObserver | undefined;
    const vis = new Set<Element>();
    const scan = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        setTitle(main.querySelector('h1')?.textContent?.trim() ?? '');
        setTabs(Array.from(main.querySelectorAll<HTMLElement>(TAB_SEL)).map(el => ({ label: el.textContent?.trim() ?? '', on: el.getAttribute('aria-selected') === 'true' || el.classList.contains('on') })));
        const hs = Array.from(main.querySelectorAll<HTMLElement>(SEC_SEL));
        io?.disconnect();
        io = new IntersectionObserver(es => {
          es.forEach(e => (e.isIntersecting ? vis.add(e.target) : vis.delete(e.target)));
          setSecs(hs.map(h => ({ label: h.textContent?.trim() ?? '', on: vis.has(h.closest('.card, section') ?? h) })));
        }, { rootMargin: '-64px 0px -30% 0px' });
        hs.forEach(h => io!.observe(h.closest('.card, section') ?? h));
        setSecs(hs.map(h => ({ label: h.textContent?.trim() ?? '' })));
      });
    };
    scan();
    const mo = new MutationObserver(scan);
    mo.observe(main, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-selected', 'class'] });
    return () => { mo.disconnect(); io?.disconnect(); cancelAnimationFrame(raf); };
  }, [path]);
  return { tabs, secs, title };
}
const spotEl = (sel: string, k: number) => document.getElementById('main')?.querySelectorAll<HTMLElement>(sel)[k];
const spotBox = (el?: HTMLElement) => (el ? (el.closest('.card, section') as HTMLElement | null) ?? el : undefined);
function flash(el?: HTMLElement) {
  if (!el) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  el.classList.add('dn-flash');
  setTimeout(() => el.classList.remove('dn-flash'), 1400);
}
const hover = (el: HTMLElement | undefined, on: boolean) => el?.classList.toggle('dn-hover', on);

function Tour({ open, setOpen, path, section, page, blocked }: { open: boolean; setOpen: (v: boolean) => void; path: string; section?: Section; page?: Page; blocked?: boolean }) {
  const { state: s, actions } = useStore();
  const { t, L, tt } = useT();
  const [i, setI] = useState(() => Number(localStorage.getItem('lmsdaso:tour') ?? 0));
  useEffect(() => localStorage.setItem('lmsdaso:tour', String(i)), [i]);
  const step = STEPS[Math.min(i, STEPS.length - 1)];
  const go = (k: number) => {
    const st = STEPS[k];
    setI(k);
    actions.switchUser(st.user);
    location.hash = '#' + st.href;
  };
  const matches = (st: Step) => s.sessionUserId === st.user && path.startsWith(st.href);
  // Follow the screen: when the open screen is a step of the guide, the guide moves to it.
  useEffect(() => {
    if (matches(STEPS[i])) return;
    const ks = STEPS.map((st, k) => (matches(st) ? k : -1)).filter(k => k >= 0);
    if (ks.length) setI(ks.find(k => k > i) ?? ks[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, s.sessionUserId]);
  const [notes, setNotes] = useState(0);
  useEffect(() => {
    const el = document.getElementById(DEMO_NOTES_ID);
    if (!el) return;
    const upd = () => setNotes(el.childElementCount);
    upd();
    const mo = new MutationObserver(upd);
    mo.observe(el, { childList: true });
    return () => mo.disconnect();
  }, []);
  const { tabs, secs, title } = useScreenScan(path);
  const ok = step.done?.(s);
  const here = matches(step);
  const who = userById(s, step.user)!;
  const me = userById(s, s.sessionUserId)!;
  const about = blocked ? undefined : screenAbout(path);
  return (
    <>
      {!open && <button className="tour-fab" onClick={() => setOpen(true)} aria-label={t('tour.open')}><Icon name="play" size={14} /> {t('tour.short')} {i + 1}/{STEPS.length}{notes > 0 && <span className="fab-dot" title={tt('この画面の説明があります', 'Notes for this screen')}>{notes}</span>}</button>}
      <aside className="tour" hidden={!open} aria-label={t('tour.title')}>
        <div className="row between">
          <b>{tt('デモナビ', 'Demo navigator')}</b>
          <button className="ghost small" onClick={() => setOpen(false)} aria-label={t('common.close')}>—</button>
        </div>

        <section className="dn-screen">
          <p className="eyebrow">{tt('いま見ている画面', 'On screen now')}</p>
          <p className="dn-where"><span className={`role-dot r-${me.role}`} />{L(me.name)}{section && <> ／ {L(section.label)}</>}{page && section && section.pages.length > 1 && <> › {L(page.label)}</>}</p>
          {title && <h3 className="dn-title-h">{title}</h3>}
          {about && <p className="small">{L(about)}</p>}
          {section && section.pages.length > 1 && (
            <div className="dn-group">
              <span className="lc-k">{tt('この区画のタブ', 'Tabs in this section')}</span>
              <div className="dn-chips">{section.pages.map(p => <a key={p.href} href={'#' + p.href} className={p === page ? 'on' : ''}>{L(p.label)}</a>)}</div>
            </div>
          )}
          {tabs.length > 0 && (
            <div className="dn-group">
              <span className="lc-k">{tt('画面内の切り替え', 'Switches on this screen')}</span>
              <div className="dn-chips">{tabs.map((x, k) => <button key={k} className={x.on ? 'on' : ''} onMouseEnter={() => hover(spotEl(TAB_SEL, k), true)} onMouseLeave={() => hover(spotEl(TAB_SEL, k), false)} onClick={() => { const el = spotEl(TAB_SEL, k); hover(el, false); el?.click(); flash(el); }}>{x.label}</button>)}</div>
            </div>
          )}
          {secs.length > 0 && (
            <div className="dn-group">
              <span className="lc-k">{tt('この画面の中身（クリックで移動）', 'On this screen (click to jump)')}</span>
              <ol className="dn-secs">{secs.map((x, k) => <li key={k}><button className={x.on ? 'on' : ''} onMouseEnter={() => hover(spotBox(spotEl(SEC_SEL, k)), true)} onMouseLeave={() => hover(spotBox(spotEl(SEC_SEL, k)), false)} onClick={() => flash(spotBox(spotEl(SEC_SEL, k)))}>{x.label}</button></li>)}</ol>
            </div>
          )}
          <div className="dn-wrap" hidden={notes === 0}>
            <span className="lc-k">{tt('この画面の補足', 'Notes for this screen')}</span>
            <div id={DEMO_NOTES_ID} className="dn-list" />
          </div>
        </section>

        <section className="dn-guide">
          <div className="row between">
            <p className="eyebrow">{tt('ガイド', 'Guide')} <span className="muted">{i + 1} / {STEPS.length}</span></p>
            {here ? <Badge tone="blue">{tt('この画面の手順', 'This screen')}</Badge> : <span className="muted tiny">{tt('この画面はガイド外', 'Not a guide screen')}</span>}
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
        </section>
        <p className="muted tiny dn-foot">{t('top.fictional')}</p>
      </aside>
    </>
  );
}

// ------------------------------------------------------------- shell

export default function App() {
  const { state: s, actions } = useStore();
  const { t, L, tt, lang } = useT();
  const full = useHash();
  const path = full.split('?')[0];
  useEffect(() => {
    const at = new URLSearchParams(full.split('?')[1] ?? '').get('at');
    if (!at) return;
    let n = 0;
    const tick = () => { if (!flashTo(at) && n++ < 10) setTimeout(tick, 80); };
    setTimeout(tick, 60);
  }, [full]);
  const me = userById(s, s.sessionUserId)!;
  const [pal, setPal] = useState(false);
  const [tourOpen, setTourOpen] = useState(() => { const v = localStorage.getItem('lmsdaso:tourOpen'); return v === null ? false : v !== '0'; });
  useEffect(() => localStorage.setItem('lmsdaso:tourOpen', tourOpen ? '1' : '0'), [tourOpen]);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);
  useEffect(() => { document.documentElement.dataset.role = me.role; }, [me.role]);
  useEffect(() => { if (!path) location.replace('#/welcome'); }, [path]);
  const unread = s.notifications.filter(x => x.userId === me.id && !x.read).length;
  const startTour = () => { setTourOpen(true); };

  const switchUser = (id: string) => {
    // PoC only: picking a person opens that person's home.
    actions.switchUser(id);
    location.hash = '#' + HOME[userById(s, id)!.role];
  };

  const parts = path.split('/').filter(Boolean);
  if (parts[0] === 'login') return <XS.Login onDone={() => { location.hash = '#' + HOME[me.role]; }} />;

  let page: ReactNode;
  if (path && !allowed(me.role, path)) {
    page = <div className="stack narrow"><h1><Icon name="lock" /> {t('guard.title')}</h1><p>{t('guard.body')}</p><a className="btn" href={'#' + HOME[me.role]}>{t('guard.home')}</a></div>;
  } else {
    const r: Record<string, () => ReactNode> = {
      welcome: () => <Welcome onStartTour={() => { startTour(); location.hash = '#/finance'; actions.switchUser('E01'); }} />,
      architecture: () => <Architecture />, requirements: () => <Requirements />, cost: () => <Cost />, catalog: () => <Catalog />,
      home: () => <Home />, path: () => <CareerPath />, lpath: () => <LearningPath stageId={parts[1]} />,
      training: () => <TrainingPage id={parts[1]} />, subject: () => <SubjectPage trainingId={parts[1]} no={Number(parts[2]) || 1} />, growth: () => <Growth />,
      teach: () => <TeachHome />, grades: () => <Grades />, learner: () => <LearnerDetail id={parts[1]} />, board: () => <Board />, 'draft-review': () => <DraftReview />,
      finance: () => <Finance />, accounts: () => <Accounts />, proposal: () => <Proposal id={parts[1]} />, course: () => <TrainingPage id="F1" />, learn: () => <Learn materialId={parts[1]} chapterId={parts[2]} />,
      test: () => <TestPage testId={parts[1]} />, assignment: () => <AssignmentPage assignmentId={parts[1]} />,
      extra: () => <ExtraPage id={parts[1]} />, history: () => <History />, notifications: () => <Notifications />,
      reviews: () => <Reviews />, questions: () => <Questions />, progress: () => <InstructorProgress />,
      requests: () => <Requests />, editor: () => <Editor materialId={parts[1]} />,
      ops: () => <OpsProgress />, extras: () => <Extras />, audit: () => <Audit />,
      kpi: () => <Kpi />, roadmap: () => <Roadmap />,
      mypage: () => <XL.MyPage />, qualifications: () => <XL.Qualifications />, plan: () => <XL.Plan />, review: () => <XL.Review />,
      career: () => <XL.Career />, tutor: () => <XL.Tutor />, roleplay: () => <XL.Roleplay />, lab: () => <XL.Lab />, quest: () => <XL.Quest />,
      community: () => <XL.Community />, portfolio: () => <XL.Portfolio />, trainings: () => <XL.Trainings />, calendar: () => <XL.Calendar />,
      live: () => <XL.Live />, settings: () => <XL.Settings />, help: () => <XL.Help />, search: () => <XL.Search />,
      attendance: () => <XS.Attendance />, exceptions: () => <XS.Exceptions />, bank: () => <XS.Bank />, authoring: () => <XS.Authoring />,
      'content-analytics': () => <XS.ContentAnalytics />, applications: () => <XS.Applications />, cohorts: () => <Runs />,
      surveys: () => <XS.Surveys />, reports: () => <XS.Reports />, articles: () => <XS.Articles />, users: () => <XS.Users />,
      roles: () => <XS.Roles />, 'notify-admin': () => <XS.NotifyAdmin />, security: () => <XS.Security />, backup: () => <XS.Backup />,
      integrations: () => <XS.Integrations />, sales: () => <XS.Sales />,
    };
    page = r[parts[0]]?.() ?? null;
  }

  const sections = NAV[me.role];
  const info = INFO.test(path);
  const cur = sections.find(x => x.pages.some(p => hit(p, path)));
  const curPage = cur?.pages.find(p => hit(p, path));
  const online = 14 + (s.today === DEMO_LATER ? 9 : 0);
  useEffect(() => { if (!info && path) sessionStorage.setItem('lmsdaso:lastApp', path); }, [info, path]);
  const demoHref = '#' + (sessionStorage.getItem('lmsdaso:lastApp') ?? HOME[me.role]);
  const palettePages: PaletteEntry[] = [
    ...sections.flatMap(x => x.pages.map(p => ({ label: p.label, group: { ja: '画面', en: 'Screens' }, href: p.href, icon: x.icon, hint: L(x.label) }))),
    ...([['/welcome', '製品案内', 'Product guide', 'home'], ['/catalog', '機能一覧', 'Feature catalog', 'grid'], ['/architecture', 'アーキテクチャ', 'Architecture', 'layers'], ['/cost', '費用', 'Cost', 'yen'],
      ['/notifications', '通知', 'Notifications', 'bell'], ['/settings', '設定', 'Settings', 'settings'], ['/help', 'ヘルプ', 'Help', 'help'], ['/search', '教材の全文検索', 'Content search', 'search']] as const)
      .map(([href, ja, en, icon]) => ({ label: { ja, en }, group: { ja: '共通', en: 'General' }, href, icon: icon as IconName })),
  ];

  return (
    <div className={`app ${info ? 'is-info' : ''} ${tourOpen && !info ? 'tour-on' : ''}`} data-role={me.role}>
      <header className="top">
        <a className="brand" href="#/welcome"><span className="logo" aria-hidden>LMS</span><span className="brand-name">{info ? tt('研修LMS 製品案内', 'Training LMS — guide') : tt('研修LMS デモ', 'Training LMS demo')}</span></a>
        {info ? <nav className="top-links" aria-label="reference">
          <a href="#/welcome" className={path.startsWith('/welcome') ? 'on' : ''}>{tt('製品案内', 'Product')}</a>
          <a href="#/requirements" className={path.startsWith('/requirements') ? 'on' : ''}>{tt('要件と設計', 'Requirements')}</a>
          <a href="#/catalog" className={path.startsWith('/catalog') ? 'on' : ''}>{tt('機能一覧', 'Features')}</a>
          <a href="#/architecture" className={path.startsWith('/architecture') ? 'on' : ''}>{tt('構成', 'Architecture')}</a>
          <a href="#/cost" className={path.startsWith('/cost') ? 'on' : ''}>{tt('費用', 'Cost')}</a>
          <a href="#/roadmap" className={path.startsWith('/roadmap') ? 'on' : ''}>{tt('進め方', 'Roadmap')}</a>
        </nav> : <a className="btn ghost small mode-switch to-info" href="#/welcome"><Icon name="arrowLeft" size={14} />{tt('製品案内', 'Guide')}</a>}
        {info ? <div className="top-right">
          <button className="ghost small" onClick={() => actions.setLang(lang === 'ja' ? 'en' : 'ja')} aria-label="language">{lang === 'ja' ? 'EN' : 'JA'}</button>
          <a className="btn small mode-switch to-demo" href={demoHref}>{tt('デモを開く', 'Open demo')}<Icon name="arrowRight" size={14} /></a>
        </div> : <div className="top-right">
          <button className="ghost small palette-btn" onClick={() => setPal(true)} aria-label={tt('移動・検索', 'Go to / search')}><Icon name="search" size={14} /><span>{tt('移動・検索', 'Go to')}</span><kbd>Ctrl K</kbd></button>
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
        </div>}
      </header>
      <div className="body">
        {!info && (
          <nav className="side-nav" aria-label="main">
            <div className="who">
              <span className="role-label">{L(ROLE_NAME[me.role])}</span>
              <b>{L(me.name)}</b>
              <span className="tiny muted">{L(me.title)}</span>
            </div>
            {sections.map(x => (
              <a key={x.label.ja} href={'#' + x.pages[0].href} className={x === cur ? 'on' : ''}>
                <Icon name={x.icon} size={16} /><span>{L(x.label)}</span>
                {x.pages.length > 1 && <span className="n-pages">{x.pages.length}</span>}
              </a>
            ))}
            <div className="side-foot">
              <div className="util">
                <a href="#/search" title={tt('検索', 'Search')}><Icon name="search" size={15} /><span>{tt('検索', 'Search')}</span></a>
                <a href="#/settings" title={tt('設定', 'Settings')}><Icon name="settings" size={15} /><span>{tt('設定', 'Settings')}</span></a>
                <a href="#/help" title={tt('ヘルプ', 'Help')}><Icon name="help" size={15} /><span>{tt('ヘルプ', 'Help')}</span></a>
              </div>
              <a className="tiny" href="#/login">{tt('サインイン画面を見る', 'View sign-in screen')}</a>
            </div>
          </nav>
        )}
        <main className="main" id="main">
          {!info && cur && cur.pages.length > 1 && (
            <nav className="subnav" aria-label={L(cur.label)}>
              <span className="sec-name"><Icon name={cur.icon} size={14} />{L(cur.label)}</span>
              <div className="subtabs">{cur.pages.map(p => <a key={p.href} href={'#' + p.href} className={p === curPage ? 'on' : ''}>{L(p.label)}</a>)}</div>
            </nav>
          )}
          {page}
        </main>
      </div>
      {!info && (
        <nav className="bottom-nav" aria-label="main mobile">
          {sections.slice(0, 5).map(x => <a key={x.label.ja} href={'#' + x.pages[0].href} className={x === cur ? 'on' : ''}><Icon name={x.icon} size={18} /><span>{L(x.label)}</span></a>)}
        </nav>
      )}
      <Tour open={tourOpen} setOpen={setTourOpen} path={path} section={info ? undefined : cur} page={info ? undefined : curPage} blocked={!!path && !allowed(me.role, path)} />
      <Palette pages={palettePages} open={pal} setOpen={setPal} canLearn={['learner', 'instructor', 'developer'].includes(me.role)} />
      <Toaster />
    </div>
  );
}
