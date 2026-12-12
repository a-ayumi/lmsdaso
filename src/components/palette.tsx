import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore } from '../store';
import { useT } from '../i18n';
import { latest } from '../logic';
import { FEATURES } from '../content/features';
import { ROLE_NAME, ROLE_PERSONA } from '../pages/info';
import { Icon, type IconName } from './icons';
import type { L } from '../types';

export interface PaletteEntry { label: L; group: L; href: string; icon: IconName; asUser?: string; hint?: string; keywords?: string }

/** Ctrl/Cmd+K: jump to any screen, chapter or feature demo. */
export function Palette({ pages, open, setOpen, canLearn }: { pages: PaletteEntry[]; open: boolean; setOpen: (v: boolean) => void; canLearn: boolean }) {
  const { state: s, actions } = useStore();
  const { L, tt } = useT();
  const [q, setQ] = useState('');
  const [i, setI] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen(!open); }
      if (e.key === 'Escape') setOpen(false);
    };
    addEventListener('keydown', on);
    return () => removeEventListener('keydown', on);
  }, [open, setOpen]);
  useEffect(() => { if (open) { setQ(''); setI(0); setTimeout(() => input.current?.focus(), 0); } }, [open]);

  const all = useMemo(() => {
    const out: PaletteEntry[] = [...pages];
    if (canLearn) s.materials.forEach(m => latest(m).chapters.forEach(c => out.push({
      label: c.title, group: { ja: '教材の章', en: 'Chapters' }, href: `/learn/${m.id}/${c.id}`, icon: 'book', hint: `${L(m.subject)} › ${L(m.title)}`,
      keywords: c.elements.map(e => `${e.title.ja}${e.title.en}${e.body?.ja ?? ''}${e.body?.en ?? ''}${(e.segments ?? []).map(sg => sg.text.ja + sg.text.en).join('')}${e.html ? 'html' : ''}`).join(''),
    })));
    FEATURES.forEach(f => out.push({ label: f.name, group: { ja: '機能のデモ', en: 'Feature demos' }, href: f.route, icon: 'grid', asUser: ROLE_PERSONA[f.role], hint: `${f.id} · ${L(ROLE_NAME[f.role])}` }));
    return out;
  }, [pages, canLearn, s.materials, L]);

  const norm = (x: string) => x.toLowerCase().replace(/\s/g, '');
  const list = (q ? all.filter(e => norm(`${e.label.ja}${e.label.en}${e.hint ?? ''}${e.keywords ?? ''}`).includes(norm(q))) : all.filter(e => e.group.ja !== '機能のデモ')).slice(0, 40);
  const pick = (e?: PaletteEntry) => {
    if (!e) return;
    if (e.asUser && e.asUser !== s.sessionUserId) actions.switchUser(e.asUser);
    location.hash = '#' + e.href;
    setOpen(false);
  };
  if (!open) return null;
  let lastGroup = '';
  return (
    <div className="modal-bg palette-bg" onClick={() => setOpen(false)}>
      <div className="palette" role="dialog" aria-label={tt('移動', 'Go to')} onClick={e => e.stopPropagation()}>
        <div className="palette-input"><Icon name="search" size={16} />
          <input ref={input} value={q} onChange={e => { setQ(e.target.value); setI(0); }} placeholder={tt('画面・章・機能を検索（例：テスト、ping、F052）', 'Search screens, chapters, features (e.g. test, ping, F052)')}
            onKeyDown={e => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setI(v => Math.min(list.length - 1, v + 1)); }
              if (e.key === 'ArrowUp') { e.preventDefault(); setI(v => Math.max(0, v - 1)); }
              if (e.key === 'Enter') pick(list[i]);
            }} aria-label="search" />
          <kbd>Esc</kbd>
        </div>
        <ul className="palette-list">
          {list.map((e, k) => {
            const head = L(e.group) !== lastGroup ? (lastGroup = L(e.group)) : '';
            return (
              <li key={k}>
                {head && <p className="pal-group">{head}</p>}
                <button className={k === i ? 'on' : ''} onMouseEnter={() => setI(k)} onClick={() => pick(e)}>
                  <Icon name={e.icon} size={15} /><span className="grow">{L(e.label)}</span>{e.hint && <span className="muted small">{e.hint}</span>}
                </button>
              </li>
            );
          })}
          {!list.length && <li className="muted small pal-empty">{tt('見つかりませんでした', 'No matches')}</li>}
        </ul>
      </div>
    </div>
  );
}
