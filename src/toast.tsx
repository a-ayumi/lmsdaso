import { useEffect, useState } from 'react';
import { useT } from './i18n';
import type { L } from './types';

type Tone = 'ok' | 'info' | 'warn';
interface Toast { id: number; text: L; tone: Tone }
let seq = 0;

/** Short confirmation after an action. Works from anywhere (store actions included). */
export function toast(text: L, tone: Tone = 'ok') {
  window.dispatchEvent(new CustomEvent<Toast>('lms:toast', { detail: { id: ++seq, text, tone } }));
}

export function Toaster() {
  const { L } = useT();
  const [list, setList] = useState<Toast[]>([]);
  useEffect(() => {
    const on = (e: Event) => {
      const t = (e as CustomEvent<Toast>).detail;
      setList(l => [...l.slice(-2), t]);
      setTimeout(() => setList(l => l.filter(x => x.id !== t.id)), 3200);
    };
    addEventListener('lms:toast', on);
    return () => removeEventListener('lms:toast', on);
  }, []);
  return (
    <div className="toaster" role="status" aria-live="polite">
      {list.map(t => <div key={t.id} className={`toast ${t.tone}`}>{L(t.text)}</div>)}
    </div>
  );
}
