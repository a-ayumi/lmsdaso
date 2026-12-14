import { useEffect, useRef, useState, type ReactNode } from 'react';
import { DemoNote } from './demo';
import { useT } from '../i18n';
import { fmtTime, type Bucket } from '../logic';
import type { AiGrade, ContentElement } from '../types';
import { featuresFor, PHASE_LABEL, type Phase } from '../content/features';

export function Card({ title, actions, children, className = '', id }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return (
    <section className={`card ${className}`} id={id}>
      {(title || actions) && <div className="card-head">{title && <h2>{title}</h2>}{actions && <div className="row gap">{actions}</div>}</div>}
      {children}
    </section>
  );
}

export function Badge({ tone = 'gray', children }: { tone?: 'gray' | 'green' | 'amber' | 'red' | 'blue' | 'violet'; children: ReactNode }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}

export function BucketBadge({ bucket, days }: { bucket: Bucket; days?: number }) {
  const { t } = useT();
  const map: Record<Bucket, ['gray' | 'green' | 'amber' | 'red' | 'blue', string]> = {
    done: ['green', t('b.done')],
    awaiting: ['blue', t('b.awaiting')],
    overdue: ['red', t('b.overdue') + (days ? ` +${days}${t('u.days')}` : '')],
    in_time: ['gray', t('b.inTime')],
    not_open: ['gray', t('b.notOpen')],
  };
  const [tone, label] = map[bucket];
  return <Badge tone={tone}>{label}</Badge>;
}

export function GradeBadge({ grade }: { grade?: AiGrade }) {
  if (!grade) return null;
  return <span className={`grade g-${grade}`} aria-label={`AI grade ${grade}`}>{grade}</span>;
}

export function Bar({ value, max = 100, tone = 'accent' }: { value: number; max?: number; tone?: string }) {
  const w = max ? Math.min(100, (value / max) * 100) : 0;
  return <div className="bar" role="progressbar" aria-valuenow={value} aria-valuemax={max}><div className={`bar-fill ${tone}`} style={{ width: `${w}%` }} /></div>;
}

/** A summary number. With `href` it links to what it counts. */
export function Stat({ label, value, sub, tone, href }: { label: string; value: ReactNode; sub?: ReactNode; tone?: string; href?: string }) {
  const body = <>
    <div className="stat-label">{label}{href && <span className="stat-go" aria-hidden>→</span>}</div>
    <div className="stat-value">{value}</div>
    {sub && <div className="stat-sub">{sub}</div>}
  </>;
  return href ? <a className={`stat is-link ${tone ?? ''}`} href={href}>{body}</a> : <div className={`stat ${tone ?? ''}`}>{body}</div>;
}

/** Shows the active drill-down filter with a way out. */
export function FilterNote({ label, onClear }: { label: ReactNode; onClear: () => void }) {
  const { L } = useT();
  return <div className="filter-note" role="status"><span>{label}</span><button className="ghost small" onClick={onClear}>✕ {L({ ja: '絞り込みを解除', en: 'Clear filter' })}</button></div>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}>
        <div className="card-head"><h2>{title}</h2><button className="ghost" onClick={onClose} aria-label="close">✕</button></div>
        {children}
      </div>
    </div>
  );
}

/** Dummy video: a timeline with slides, so the demo needs no video file. */
export function VideoPlayer({ el, onTime }: { el: ContentElement; onTime?: (sec: number) => void }) {
  const { L, t } = useT();
  const { tt } = useT();
  const [sec, setSec] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(1);
  const [script, setScript] = useState(false);
  const dur = el.durationSec ?? 0;
  const cb = useRef(onTime);
  cb.current = onTime;
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setSec(s => {
      const n = Math.min(dur, s + 1);
      if (n >= dur) setPlaying(false);
      return n;
    }), 250 / rate); // demo runs 4x real time
    return () => clearInterval(id);
  }, [playing, dur, rate]);
  useEffect(() => { cb.current?.(sec); }, [sec]);
  const seg = [...(el.segments ?? [])].reverse().find(s => s.from <= sec);
  return (
    <div className="video">
      <div className="video-screen">
        <div className="video-slide">{L(seg?.text)}</div>
        <div className="video-time">{fmtTime(sec)} / {fmtTime(dur)}</div>
      </div>
      <div className="video-ctrl">
        <button onClick={() => setPlaying(p => !p)} aria-label={playing ? t('v.pause') : t('v.play')}>{playing ? '❚❚' : '▶'}</button>
        <input type="range" min={0} max={dur} value={sec} onChange={e => setSec(Number(e.target.value))} aria-label={t('v.seek')} />
        <select value={rate} onChange={e => setRate(Number(e.target.value))} aria-label={tt('再生速度', 'Speed')}>{[1, 1.5, 2].map(r => <option key={r} value={r}>{r}x</option>)}</select>
        <button className={`ghost small ${script ? 'pressed' : ''}`} onClick={() => setScript(v => !v)}>{tt('文字起こし', 'Transcript')}</button>
      </div>
      {script && (
        <ol className="transcript">{(el.segments ?? []).map((sg, i) => {
          const end = el.segments?.[i + 1]?.from ?? dur;
          return <li key={i} className={sec >= sg.from && sec < end ? 'on' : ''}><button className="link" onClick={() => setSec(sg.from)}>{fmtTime(sg.from)}</button> {L(sg.text)}</li>;
        })}</ol>
      )}
      {(el.segments ?? []).some(sg => sg.from === 205) && <DemoNote>{t('v.hint')} <button className="link" onClick={() => setSec(205)}>{L({ ja: '03:25 へ移動', en: 'Jump to 03:25' })}</button></DemoNote>}
    </div>
  );
}

/** Embedded HTML runs in a sandbox: scripts allowed, no access to the LMS page or its data. */
export function HtmlEmbed({ html, title, height = 220 }: { html: string; title: string; height?: number }) {
  return <iframe className="embed" title={title} sandbox="allow-scripts" srcDoc={html} style={{ height }} />;
}

export function Tabs<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="tabs" role="tablist">
      {options.map(([v, label]) => (
        <button key={v} role="tab" aria-selected={v === value} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>{label}</button>
      ))}
    </div>
  );
}

export function PhaseTag({ phase }: { phase: Phase }) {
  const { L } = useT();
  return <span className={`phase-tag ${phase}`}>{phase} {L(PHASE_LABEL[phase])}</span>;
}

/** Page title + the catalog features this screen demonstrates. */
export function PageHead({ title, route, lead, actions }: { title: ReactNode; route: string; lead?: ReactNode; actions?: ReactNode }) {
  const { L } = useT();
  const fs = featuresFor(route);
  return (
    <header className="page-head">
      <div className="row between wrap gap">
        <h1>{title}</h1>
        {actions && <div className="row gap wrap">{actions}</div>}
      </div>
      {lead && <p className="muted">{lead}</p>}
      {fs.length > 0 && (
        <DemoNote title={L({ ja: 'この画面で見られる機能', en: 'Features on this screen' })}>
          <ul className="feature-chips">
            {fs.map(x => <li key={x.id}><span className="fid">{x.id}</span> {L(x.name)} <PhaseTag phase={x.phase} /></li>)}
          </ul>
        </DemoNote>
      )}
    </header>
  );
}
