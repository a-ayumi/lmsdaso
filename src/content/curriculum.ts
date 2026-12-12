import type { L } from '../types';

/** Company-wide training catalog (fictional). F1 is the one modelled in full in the demo. */
export interface Training {
  id: string; name: L; target: L; format: L; days: number; status: 'running' | 'open' | 'planned';
  subjects: { name: L; hours: number }[];
}

const x = (ja: string, en: string): L => ({ ja, en });
const s = (ja: string, en: string, hours: number) => ({ name: x(ja, en), hours });

export const CATALOG: Training[] = [
  { id: 'F1', name: x('F1 IT基礎', 'F1 IT fundamentals'), target: x('新入社員・中途入社（IT未経験）', 'New hires (no IT background)'), format: x('オンライン＋自己学習', 'Online + self-paced'), days: 40, status: 'running',
    subjects: [s('IT基礎', 'IT basics', 4), s('ネットワーク', 'Networking', 10), s('セキュリティ', 'Security', 5), s('Linux', 'Linux', 8), s('データベース', 'Databases', 5), s('クラウド', 'Cloud', 4), s('ビジネス基礎', 'Business basics', 2)] },
  { id: 'F2', name: x('F2 クラウド基礎', 'F2 Cloud basics'), target: x('F1 修了者', 'F1 graduates'), format: x('オンライン＋ハンズオン', 'Online + hands-on'), days: 30, status: 'open',
    subjects: [s('クラウド設計の基本', 'Cloud design basics', 6), s('仮想ネットワーク', 'Virtual networks', 6), s('権限と鍵の管理', 'Identity and keys', 5), s('監視とバックアップ', 'Monitoring & backup', 5), s('構成のコード化', 'Infrastructure as code', 8)] },
  { id: 'F3', name: x('F3 アプリ開発基礎', 'F3 App development basics'), target: x('開発職の新人', 'New developers'), format: x('混合', 'Blended'), days: 45, status: 'planned',
    subjects: [s('Git とレビュー', 'Git and review', 4), s('Python 入門', 'Intro to Python', 12), s('Web の仕組み', 'How the web works', 6), s('テストの書き方', 'Writing tests', 6), s('チーム開発演習', 'Team project', 16)] },
  { id: 'SEC', name: x('セキュリティ実務', 'Security in practice'), target: x('インフラ・運用担当', 'Infra and ops staff'), format: x('混合', 'Blended'), days: 20, status: 'open',
    subjects: [s('脆弱性とパッチ', 'Vulnerabilities & patching', 5), s('ログの読み方', 'Reading logs', 5), s('障害・事故対応', 'Incident response', 6), s('机上演習', 'Tabletop exercise', 4)] },
  { id: 'AI1', name: x('AI活用 実践', 'Applied AI'), target: x('全職種（上長推薦）', 'All roles (recommended)'), format: x('集合（東京）', 'Classroom (Tokyo)'), days: 10, status: 'open',
    subjects: [s('生成AIの基本と注意点', 'Generative AI basics & risks', 3), s('業務での使い方', 'Using AI at work', 5), s('社内データの扱い', 'Handling company data', 2), s('成果発表', 'Showcase', 2)] },
  { id: 'BIZ', name: x('ビジネス基礎（新人）', 'Business basics (new hires)'), target: x('新入社員', 'New hires'), format: x('集合', 'Classroom'), days: 5, status: 'running',
    subjects: [s('ビジネスマナー', 'Business manners', 4), s('報連相', 'Reporting', 3), s('文書の書き方', 'Writing documents', 4), s('コンプライアンス', 'Compliance', 3)] },
  { id: 'LDR', name: x('リーダー研修', 'Team leader program'), target: x('主任・リーダー候補', 'Leader candidates'), format: x('集合＋オンライン', 'Classroom + online'), days: 60, status: 'planned',
    subjects: [s('1on1 とフィードバック', '1:1s and feedback', 6), s('案件の進め方', 'Running projects', 8), s('見積もりと品質', 'Estimates and quality', 6), s('育成計画', 'Developing people', 4)] },
];

export const STATUS_LABEL: Record<Training['status'], L> = {
  running: x('開講中', 'Running'), open: x('募集中', 'Open'), planned: x('準備中', 'Planned'),
};
