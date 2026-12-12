import { useStore } from './store';
import { ja } from './locales/ja';
import { en } from './locales/en';
import { loc } from './logic';
import type { L, Lang } from './types';

export type Key = keyof typeof ja;
/** To add a language: add a locale file typed as Dict and register it here (and extend `Lang`). */
export type Dict = Record<Key, string>;
const dicts: Record<Lang, Dict> = { ja, en };

export function translate(lang: Lang, key: Key, vars?: Record<string, string | number>): string {
  let s = dicts[lang][key] ?? ja[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}

export function useT() {
  const { state } = useStore();
  const lang = state.lang;
  return {
    lang,
    t: (key: Key, vars?: Record<string, string | number>) => translate(lang, key, vars),
    L: (l: L | undefined) => loc(l, lang),
    /** Inline bilingual text for the extended screens (co-located with the screen). */
    tt: (ja: string, en: string) => (lang === 'ja' ? ja : en),
  };
}
