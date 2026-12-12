export type Lang = 'ja' | 'en';
/** Bilingual text. Other languages can be added as extra keys later. */
export type L = { ja: string; en: string };

export type Role = 'learner' | 'instructor' | 'developer' | 'operator' | 'admin' | 'sales' | 'executive';

export interface User {
  id: string;
  name: L;
  role: Role;
  cohortId?: string;
  /** Job title shown with the name */
  title?: L;
  groupLabel?: L;
  dept?: L;
}

export interface Cohort {
  id: string;
  name: L;
  start: string; // ISO date
  /** material version the cohort learned with (for the comparison KPI) */
  materialVersion: number;
}

export type ElementType = 'text' | 'video' | 'pdf' | 'html' | 'test' | 'assignment' | 'survey' | 'link';

export interface ContentElement {
  id: string;
  type: ElementType;
  title: L;
  body?: L; // text / pdf preview / survey question
  html?: string; // html embed (rendered in sandboxed iframe)
  durationSec?: number; // video
  segments?: { from: number; text: L }[]; // dummy video slides
  refId?: string; // test id / assignment id
  url?: string; // link
}

export interface Chapter {
  id: string;
  title: L;
  elements: ContentElement[];
}

export interface MaterialVersion {
  version: number;
  publishedAt: string;
  publishedBy: string;
  note: L;
  chapters: Chapter[];
}

export interface Material {
  id: string;
  subject: L;
  title: L;
  versions: MaterialVersion[];
  draft?: MaterialVersion; // editing copy, not visible to learners
}

/** Progress item of the training (completion unit). */
export interface Item {
  id: string;
  title: L;
  kind: 'chapter' | 'assignment' | 'test' | 'extra';
  materialId?: string;
  chapterId?: string;
  refId?: string;
  standardDay: number; // relative day from cohort start
}

export type ItemStatus = 'not_started' | 'in_progress' | 'awaiting_review' | 'done';

export interface ItemProgress {
  status: ItemStatus;
  doneDay?: number; // elapsed day when done
  version?: number; // material version it was completed on
}

export interface Question {
  id: string;
  text: L;
  choices: L[];
  answer: number;
  explanation: L;
  /** Chapter to revisit when this question is missed. */
  ref?: { materialId: string; chapterId: string };
}

export interface Test {
  id: string;
  title: L;
  passScore: number;
  maxAttempts: number;
  timeLimitSec: number;
  questions: Question[];
}

export interface Attempt {
  id: string;
  testId: string;
  userId: string;
  status: 'in_progress' | 'submitted';
  startedAt: string;
  submittedAt?: string;
  answers: (number | null)[];
  current: number;
  elapsedSec: number;
  /** Questions the learner marked "review later". */
  flags?: number[];
  score?: number;
  passed?: boolean;
  materialVersion: number;
}

export type AiGrade = 'S' | 'A' | 'B' | 'C' | 'E';

export interface RubricRow { key: string; name: L; percent: number; note: L; evidence: L }

export interface AiReview {
  status: 'running' | 'done' | 'failed';
  percent?: number;
  rubric?: RubricRow[];
  grade?: AiGrade;
  good?: L;
  improve?: L;
  model: string;
  at: string;
}

export interface Submission {
  id: string;
  assignmentId: string;
  userId: string;
  revision: number; // 提出版
  fileName: string;
  fileSize: number;
  submittedAt: string;
  ai: AiReview;
  review: { status: 'pending' | 'approved' | 'returned'; by?: string; at?: string; comment?: string };
}

export type FeedbackKind = 'memo' | 'question' | 'request';

export interface Feedback {
  id: string;
  kind: FeedbackKind;
  userId: string;
  materialId: string;
  version: number;
  chapterId: string;
  elementId: string;
  videoSec?: number;
  text: string;
  createdAt: string;
  status: 'open' | 'answered' | 'forwarded' | 'reflected';
  reply?: { by: string; text: string; at: string };
  reflectedVersion?: number;
}

export interface Notification {
  id: string;
  userId: string;
  text: L;
  link: string;
  at: string;
  read: boolean;
}

export interface ExtraAssignment {
  id: string;
  userId: string;
  itemId: string; // the stalled item it supports
  title: L;
  due: string;
  assignedBy: string;
  assignedAt: string;
  status: 'assigned' | 'done';
  doneAt?: string;
  batchId: string;
}

export interface AuditEntry {
  id: string;
  at: string;
  actor: string;
  action: L;
  target: string;
}

export interface SurveyAnswer {
  userId: string;
  elementId: string;
  rating: number;
}

/** Seeded per-learner facts used for cohort comparison (first 7 days). */
export interface EarlyStats {
  askedAtVideoDay?: number; // day the learner asked about the 03:25 position
  videoChapterDoneDay?: number;
}

export interface State {
  schema: number;
  today: string; // fixed demo clock
  lang: Lang;
  sessionUserId: string;
  users: User[];
  cohorts: Cohort[];
  instructorOf: Record<string, string>; // learnerId -> instructorId
  items: Item[];
  progress: Record<string, Record<string, ItemProgress>>; // userId -> itemId -> progress
  early: Record<string, EarlyStats>;
  materials: Material[];
  tests: Test[];
  attempts: Attempt[];
  submissions: Submission[];
  feedback: Feedback[];
  notifications: Notification[];
  extras: ExtraAssignment[];
  audit: AuditEntry[];
  surveys: SurveyAnswer[];
  aiFailNext: boolean;
  demoDone: Record<string, boolean>;
  seq: number;
  /** Persisted state of the extended (phase 2+) modules, keyed by module */
  kv: Record<string, unknown>;
}
