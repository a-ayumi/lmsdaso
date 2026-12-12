import type { L, RubricRow } from './types';

/** F1-P01 connectivity report: four criteria, each scored 0–100. The overall % is their average. */
const CRITERIA: { key: string; name: L; evidence: L }[] = [
  { key: 'target', name: { ja: '確認対象', en: 'Target' }, evidence: { ja: 'p.1 表1「確認対象」', en: 'p.1 table 1 "Target"' } },
  { key: 'steps', name: { ja: '手順の再現性', en: 'Reproducible steps' }, evidence: { ja: 'p.1「実行コマンド」', en: 'p.1 "Commands run"' } },
  { key: 'evidence', name: { ja: '結果と根拠', en: 'Result & evidence' }, evidence: { ja: 'p.2「結果」の出力', en: 'p.2 "Result" output' } },
  { key: 'next', name: { ja: '失敗時の次の手', en: 'Next step on failure' }, evidence: { ja: 'p.2 末尾', en: 'end of p.2' } },
];

const note = (p: number): L => p >= 85 ? { ja: '十分に書けている', en: 'Well covered' }
  : p >= 70 ? { ja: 'おおむね良い。具体例があるとなお良い', en: 'Mostly good; add a concrete example' }
  : { ja: '記載が不足。追記が必要', en: 'Missing detail; please add' };

export function rubricFor(scores: number[]): RubricRow[] {
  return CRITERIA.map((c, i) => ({ key: c.key, name: c.name, percent: scores[i], note: note(scores[i]), evidence: c.evidence }));
}

/** Spread an overall % into four criteria that average back to it. */
export function spread(p: number): number[] {
  const raw = [p + 14, p + 6, p - 6, p - 14].map(x => Math.max(20, Math.min(100, x)));
  const diff = p * 4 - raw.reduce((a, b) => a + b, 0);
  raw[1] = Math.max(0, Math.min(100, raw[1] + diff));
  return raw;
}
