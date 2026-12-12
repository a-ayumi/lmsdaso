import { useEffect, useRef, useState } from 'react';

/**
 * Plan vs actual over time. Plan = neutral dashed line, actual = accent line,
 * forecast = accent dotted continuation. Hover shows a crosshair + values.
 */
export function PlanActualChart({ plan, actual, forecast, xLabel, unit = '', height = 190, labels }: {
  plan: number[]; actual: (number | null)[]; forecast?: (number | null)[]; xLabel: (i: number) => string; unit?: string; height?: number;
  labels: { plan: string; actual: string; forecast?: string };
}) {
  const [hover, setHover] = useState<number | null>(null);
  const ref = useRef<HTMLElement>(null);
  const [W, setW] = useState(640);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(Math.max(260, Math.round(el.clientWidth))));
    ro.observe(el); return () => ro.disconnect();
  }, []);
  const H = height, L = 34, R = 12, T = 12, B = 24;
  const n = plan.length;
  const max = Math.max(1, ...plan, ...actual.map(v => v ?? 0), ...(forecast ?? []).map(v => v ?? 0));
  const x = (i: number) => L + (i / Math.max(1, n - 1)) * (W - L - R);
  const y = (v: number) => T + (1 - v / max) * (H - T - B);
  const path = (vals: (number | null)[]) => vals.map((v, i) => (v === null ? '' : `${vals[i - 1] === null || i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`)).join(' ');
  const ticks = [0, Math.round(max / 2), max];
  const lastA = actual.reduce<number>((k, v, i) => (v !== null ? i : k), -1);
  return (
    <figure className="pa-chart" ref={ref}>
      <div className="legend">
        <span><i className="lg-plan" />{labels.plan}</span>
        <span><i className="lg-actual" />{labels.actual}</span>
        {forecast && labels.forecast && <span><i className="lg-fc" />{labels.forecast}</span>}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${labels.plan} / ${labels.actual}`}
        onMouseLeave={() => setHover(null)}
        onMouseMove={e => { const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * W; setHover(Math.max(0, Math.min(n - 1, Math.round(((px - L) / (W - L - R)) * (n - 1))))); }}>
        {ticks.map(t => <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className="grid" /><text x={L - 6} y={y(t) + 4} className="ax" textAnchor="end">{t}</text></g>)}
        {[0, Math.floor((n - 1) / 2), n - 1].map(i => <text key={i} x={x(i)} y={H - 6} className="ax" textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}>{xLabel(i)}</text>)}
        <path d={path(plan)} className="ln-plan" />
        {forecast && <path d={path(forecast)} className="ln-fc" />}
        <path d={path(actual)} className="ln-actual" />
        {lastA >= 0 && <circle cx={x(lastA)} cy={y(actual[lastA]!)} r={4.5} className="dot-actual" />}
        {hover !== null && <g className="hover">
          <line x1={x(hover)} x2={x(hover)} y1={T} y2={H - B} />
          {actual[hover] !== null && <circle cx={x(hover)} cy={y(actual[hover]!)} r={4} className="dot-actual" />}
        </g>}
      </svg>
      {hover !== null && (
        <div className="pa-tip" style={{ left: `${(x(hover) / W) * 100}%` }}>
          <b>{xLabel(hover)}</b>
          <span>{labels.plan} {plan[hover]}{unit}</span>
          {actual[hover] !== null && <span>{labels.actual} {actual[hover]}{unit}</span>}
          {forecast?.[hover] != null && actual[hover] === null && <span>{labels.forecast} {forecast[hover]}{unit}</span>}
        </div>
      )}
    </figure>
  );
}

/** Plan vs actual per period as paired bars; future periods show the forecast as an outlined bar. */
export function PeriodBars({ rows, unit, labels }: {
  rows: { label: string; plan: number; actual: number | null; forecast: number | null }[]; unit: string;
  labels: { plan: string; actual: string; forecast: string };
}) {
  const max = Math.max(1, ...rows.map(r => Math.max(r.plan, r.actual ?? 0, r.forecast ?? 0)));
  return (
    <figure className="pbars">
      <div className="legend">
        <span><i className="lg-planbar" />{labels.plan}</span>
        <span><i className="lg-actual" />{labels.actual}</span>
        <span><i className="lg-fcbar" />{labels.forecast}</span>
      </div>
      <div className="pb-grid" style={{ gridTemplateColumns: `repeat(${rows.length}, minmax(0, 1fr))` }}>
        {rows.map(r => {
          return (
            <div key={r.label} className="pb-col" title={`${r.label}  ${labels.plan} ${r.plan.toLocaleString()}${unit}${r.actual !== null ? ` / ${labels.actual} ${r.actual.toLocaleString()}${unit}` : ''}${r.forecast !== null ? ` / ${labels.forecast} ${r.forecast.toLocaleString()}${unit}` : ''}`}>
              <div className="pb-bars">
                <span className="pb plan" style={{ height: `${(r.plan / max) * 100}%` }} />
                {r.actual !== null && <span className="pb actual" style={{ height: `${(r.actual / max) * 100}%` }} />}
                {r.forecast !== null && <span className="pb fc" style={{ height: `${(r.forecast / max) * 100}%` }} />}
              </div>
              <span className="pb-lbl">{r.label}</span>
            </div>
          );
        })}
      </div>
    </figure>
  );
}
