import { useEffect, useRef, useState } from 'react';

export function useWidth(def = 480) {
  const ref = useRef(null);
  const [w, setW] = useState(def);
  useEffect(() => {
    if (!ref.current) return undefined;
    const ro = new ResizeObserver(([e]) => setW(Math.max(160, Math.floor(e.contentRect.width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

const niceMax = (v) => {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
};

/**
 * Column chart on a zero baseline with gridlines and a hover/focus readout.
 * data: [{ key, label, value, note?, tone? ('accent' | 'success' | 'critical' | 'muted') }]
 */
export function ColumnChart({ data, height = 170, unit = '', ariaLabel, format = (n) => String(n), ticks = 5 }) {
  const [ref, width] = useWidth();
  const [hot, setHot] = useState(null);
  const pad = { l: 40, r: 8, t: 10, b: 24 };
  const max = niceMax(Math.max(...data.map((d) => d.value), 0));
  const iw = width - pad.l - pad.r, ih = height - pad.t - pad.b;
  const band = iw / Math.max(1, data.length);
  const bw = Math.min(28, Math.max(4, band * 0.62));
  const y = (v) => pad.t + ih - (v / max) * ih;
  const labelEvery = Math.ceil(data.length / Math.max(1, Math.floor(iw / 34)));
  const grid = Array.from({ length: ticks + 1 }, (_, i) => (max / ticks) * i);
  const h = hot != null ? data[hot] : null;
  return (
    <div className="chart" ref={ref}>
      <svg width={width} height={height} role="img" aria-label={ariaLabel}>
        {grid.map((g) => (
          <g key={g}>
            <line x1={pad.l} x2={width - pad.r} y1={y(g)} y2={y(g)} className={g === 0 ? 'ch-base' : 'ch-grid'} />
            <text x={pad.l - 8} y={y(g)} className="ch-tick" textAnchor="end" dominantBaseline="middle">{format(g)}</text>
          </g>
        ))}
        {data.map((d, i) => {
          const x = pad.l + band * i + (band - bw) / 2;
          return (
            <g key={d.key} onMouseEnter={() => setHot(i)} onMouseLeave={() => setHot(null)}>
              <rect x={pad.l + band * i} y={pad.t} width={band} height={ih} fill="transparent" />
              <rect x={x} y={y(d.value)} width={bw} height={Math.max(0, y(0) - y(d.value))} rx="2" className={`ch-bar ${d.tone || 'accent'}${hot === i ? ' hot' : ''}`} />
              {i % labelEvery === 0 && <text x={x + bw / 2} y={height - 6} className="ch-tick" textAnchor="middle">{d.label}</text>}
            </g>
          );
        })}
      </svg>
      {h && (
        <div className="ch-tip" style={{ left: Math.min(width - 150, Math.max(0, pad.l + band * hot + band / 2 - 70)), top: Math.max(0, y(h.value) - 52) }} role="status">
          <div className="ch-tip-h">{h.label}</div>
          <div className="num"><strong>{format(h.value)}</strong> {unit}</div>
          {h.note && <div className="ch-tip-n">{h.note}</div>}
        </div>
      )}
      <ul className="sr-only">{data.map((d) => <li key={d.key}>{d.label}: {format(d.value)} {unit}{d.note ? `, ${d.note}` : ''}</li>)}</ul>
    </div>
  );
}

/**
 * Horizontal bars measured against a reference value (the frame budget).
 * rows: [{ key, label, value, secondary?, color }]. Everything right of the reference line is over budget.
 */
export function BudgetBars({ rows, budget, unit = 'ms', ariaLabel, format = (n) => n.toFixed(1) }) {
  const max = niceMax(Math.max(budget * 1.2, ...rows.map((r) => r.value)));
  const pctOf = (v) => `${(v / max) * 100}%`;
  return (
    <div className="bbars" role="img" aria-label={ariaLabel}>
      {rows.map((r) => (
        <div className="bbar" key={r.key}>
          <div className="bbar-label">{r.label}</div>
          <div className="bbar-track">
            <div className="bbar-fill" style={{ width: pctOf(r.value), background: r.color }} />
            {r.secondary != null && <span className="bbar-p95" style={{ left: pctOf(r.secondary) }} title={`p95 ${format(r.secondary)} ${unit}`} />}
            <span className="bbar-budget" style={{ left: pctOf(budget) }} />
          </div>
          <div className="bbar-val num">{format(r.value)} {unit}</div>
        </div>
      ))}
      <div className="bbar axis">
        <div className="bbar-label" />
        <div className="bbar-track axis"><span className="bbar-budget-label" style={{ left: pctOf(budget) }}>Budget {format(budget)} {unit}</span></div>
        <div className="bbar-val" />
      </div>
    </div>
  );
}
