import { useState } from 'react';
import { Check, Flag, RotateCcw, Wrench } from 'lucide-react';
import { Badge, Banner, Skeleton, cx } from './ui.jsx';
import { Segmented } from './controls.jsx';
import { useWidth } from './charts.jsx';
import { ANALYSIS, fmtInt } from './format.js';

const ms1 = (n) => (n == null ? '–' : Number(n).toFixed(1));
const signed = (n) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n).toFixed(1)}`;
export const fmtRate = (r) => (r == null ? '–' : r === 0 ? '0%' : r < 0.001 ? '<0.1%' : `${(r * 100).toFixed(1)}%`);
const niceCeil = (v) => { const p = 10 ** Math.floor(Math.log10(v)); const n = v / p; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p; };

/** Over-budget share before vs after the fix as two bars, with the delta. The interval is in the tooltip. */
function CiBar({ c }) {
  if (c.deltaOverPts == null || !c.after || !(c.after.runs > 0) || !c.before) return null;
  const tone = ANALYSIS[c.state]?.tone || 'neutral';
  const rows = [['Before', c.before.overRate, 'before'], ['After', c.after.overRate, tone]];
  const max = Math.max(0.001, c.before.overRate, c.after.overRate);
  const tip = c.ci95 ? `Change ${signed(c.deltaOverPts)} points, 95% confidence interval ${signed(c.ci95[0])} to ${signed(c.ci95[1])} points` : undefined;
  return (
    <div className="an-rate" title={tip} role="img" aria-label={`Over-budget share ${fmtRate(c.before.overRate)} before, ${fmtRate(c.after.overRate)} after, ${signed(c.deltaOverPts)} points`}>
      {rows.map(([l, v, t]) => (
        <div className="an-rate-row" key={l}>
          <span className="an-rate-l">{l}</span>
          <span className="an-rate-track"><span className={`an-rate-fill ${t}`} style={{ width: `${Math.max(v > 0 ? 2 : 0, (v / max) * 100)}%` }} /></span>
          <span className="an-rate-v num">{fmtRate(v)}</span>
        </div>
      ))}
      <div className="an-rate-delta num">{signed(c.deltaOverPts)} pts over budget</div>
    </div>
  );
}

function VerdictLine({ c, hotspot, until }) {
  const m = ANALYSIS[c.state] || ANALYSIS.insufficient;
  return (
    <div className={cx('an-verdict', m.tone)} title={c.message}>
      <Badge tone={m.tone} icon={m.icon}>{m.label}</Badge>
      {until != null && hotspot.fixedInBuild != null && <p className="an-held num">Fix in build {hotspot.fixedInBuild} held until build {until}</p>}
    </div>
  );
}

const pctTick = (v) => (v >= 0.01 ? `${Math.round(v * 100)}%` : `${+(v * 100).toPrecision(1)}%`);

/** Share of frames per frame-time bin, before vs after the fix build, with the budget line. */
function Histogram({ hist, compare }) {
  const [ref, width] = useWidth(320);
  const [scale, setScale] = useState('linear');
  const bins = hist.bins;
  const bin = bins.length > 1 ? bins[0].hi - bins[0].lo : 2;
  const hasBefore = bins.some((b) => b.before > 0);
  const hasAfter = bins.some((b) => b.after > 0);
  if (!hasBefore && !hasAfter) return <p className="faint">No frames from any capture fall inside this hotspot yet.</p>;
  let last = 0;
  bins.forEach((b, i) => { if (b.before > 0 || b.after > 0) last = i; });
  const count = Math.min(bins.length, Math.max(last + 2, Math.ceil(hist.budgetMs / bin) + 3));
  const shown = bins.slice(0, count);
  const vals = shown.flatMap((b) => [b.before, b.after]).filter((v) => v > 0);
  const vmax = Math.max(...vals);
  const vmin = Math.min(...vals);
  const pad = { l: 44, r: 8, t: 20, b: 24 };
  const height = 168;
  const iw = width - pad.l - pad.r, ih = height - pad.t - pad.b;
  const band = iw / count;
  const log = scale === 'log';
  const top = log ? 10 ** Math.ceil(Math.log10(vmax)) : niceCeil(vmax);
  const floor = log ? Math.max(10 ** Math.floor(Math.log10(vmin)), top / 1e5) : 0;
  const decades = log ? Math.max(1, Math.round(Math.log10(top / floor))) : 0;
  const hOf = (v) => {
    if (v <= 0) return 0;
    const f = log ? Math.log10(Math.max(v, floor) / floor) / decades : v / top;
    return Math.max(2, f * ih);
  };
  const base = pad.t + ih;
  const ticks = log ? Array.from({ length: decades + 1 }, (_, i) => floor * 10 ** i) : Array.from({ length: 5 }, (_, i) => (top / 4) * i);
  const xBudget = pad.l + (hist.budgetMs / bin) * band;
  const bw = hasBefore && hasAfter ? Math.max(2, (band - 2) / 2) : Math.max(3, band - 2);
  const xTicks = [];
  for (let m = 0; m <= count * bin; m += 10) xTicks.push(m);
  const aria = `Share of frames by frame time at this hotspot, before and after the fix build, ${log ? 'log' : 'linear'} scale. Budget ${hist.budgetMs} ms.`;
  return (
    <div className="an-hist">
      <div className="an-hist-head">
        <div className="an-legend">
          {hasBefore && <span><i className="sw before" aria-hidden="true" />{compare.state === 'no_fix_build' ? 'All captures' : 'Before fix'} <span className="faint num">{compare.before.runs} runs</span></span>}
          {hasAfter && <span><i className="sw after" aria-hidden="true" />After fix <span className="faint num">{compare.after.runs} {compare.after.runs === 1 ? 'run' : 'runs'}</span></span>}
        </div>
        <Segmented label="Histogram scale" size="sm" value={scale} onChange={setScale} options={[{ value: 'log', label: 'Log' }, { value: 'linear', label: 'Linear' }]} />
      </div>
      <div className="chart" ref={ref}>
        <svg width={width} height={height} role="img" aria-label={aria}>
          <rect x={xBudget} y={pad.t} width={Math.max(0, width - pad.r - xBudget)} height={ih} className="an-over" />
          {ticks.map((t, i) => {
            const y = log ? base - (i / decades) * ih : base - (t / top) * ih;
            return (
              <g key={t}>
                <line x1={pad.l} x2={width - pad.r} y1={y} y2={y} className={i === 0 ? 'ch-base' : 'ch-grid'} />
                <text x={pad.l - 6} y={y} className="ch-tick" textAnchor="end" dominantBaseline="middle">{pctTick(t)}</text>
              </g>
            );
          })}
          {shown.map((b, i) => {
            const x0 = pad.l + band * i + 1;
            const both = hasBefore && hasAfter;
            return (
              <g key={b.lo}>
                {b.before > 0 && <rect x={x0} y={base - hOf(b.before)} width={bw} height={hOf(b.before)} rx="1" className="an-bar before" />}
                {b.after > 0 && <rect x={both ? x0 + bw : x0} y={base - hOf(b.after)} width={bw} height={hOf(b.after)} rx="1" className="an-bar after" />}
              </g>
            );
          })}
          <line x1={xBudget} x2={xBudget} y1={pad.t - 4} y2={base} className="an-budget" />
          <text x={xBudget + (xBudget > width - 90 ? -5 : 5)} y="10" className="ch-tick an-budget-label" textAnchor={xBudget > width - 90 ? 'end' : 'start'}>Budget {ms1(hist.budgetMs)} ms</text>
          {xTicks.map((m) => <text key={m} x={pad.l + (m / bin) * band} y={height - 7} className="ch-tick" textAnchor="middle">{m}</text>)}
        </svg>
        <ul className="sr-only">
          {shown.filter((b) => b.before > 0 || b.after > 0).map((b) => <li key={b.lo}>{b.lo} to {b.hi} ms: before {pctTick(b.before)}, after {pctTick(b.after)}</li>)}
        </ul>
      </div>
      <dl className="an-stats">
        <div className="head"><dt>Over budget</dt><dd className="num">{fmtRate(compare.before.overRate)}{hasAfter ? <> → {fmtRate(compare.after.overRate)}</> : ''}</dd></div>
        <div><dt>p95 frame (ms)</dt><dd className="num">{ms1(compare.before.p95)}{hasAfter ? <> → {ms1(compare.after.p95)}</> : ''}</dd></div>
        <div><dt>Runs</dt><dd className="num">{fmtInt(compare.before.runs)}{hasAfter ? <> → {fmtInt(compare.after.runs)}</> : ''}</dd></div>
      </dl>
    </div>
  );
}

const bucket = (r) => (r <= 0 ? 0 : r < 0.02 ? 1 : r < 0.05 ? 2 : r < 0.1 ? 3 : 4);
const BUCKET_LABEL = ['0%', '<2%', '2–5%', '5–10%', '≥10%'];

/** One cell per build that visited the hotspot, coloured by its over-budget rate. */
function HistoryStrip({ history, hotspot, regression }) {
  const [focus, setFocus] = useState(null);
  const cells = history.perBuild;
  if (!cells.length) return <p className="faint">No build has visited this hotspot yet.</p>;
  const regBuild = hotspot.regressedInBuild ?? (regression?.regressed ? regression.build : null);
  const marksOf = (b) => [
    b === history.firstSeenBuild && { k: 'first', Icon: Flag, label: 'First seen' },
    b === hotspot.fixedInBuild && { k: 'fix', Icon: Wrench, label: 'Fix build' },
    b === hotspot.verifiedBuild && { k: 'ver', Icon: Check, label: 'Verified' },
    b === regBuild && { k: 'reg', Icon: RotateCcw, label: 'Regressed' },
  ].filter(Boolean);
  const present = new Set(cells.flatMap((c) => marksOf(c.build).map((m) => m.k)));
  const keys = [['first', Flag, 'First seen'], ['fix', Wrench, 'Fix build'], ['ver', Check, 'Verified'], ['reg', RotateCcw, 'Regressed']].filter(([k]) => present.has(k));
  const f = focus != null ? cells.find((c) => c.build === focus) : null;
  return (
    <div className="an-hist-strip">
      <ol className="bh" aria-label="Over-budget rate by build">
        {cells.map((c, i) => {
          const marks = marksOf(c.build);
          const gap = i > 0 && c.build - cells[i - 1].build > 1;
          const text = `Build ${c.build}: ${c.runsVisited} ${c.runsVisited === 1 ? 'run' : 'runs'}, ${fmtRate(c.overRate)} over budget, p95 ${ms1(c.p95)} ms${marks.length ? `, ${marks.map((m) => m.label).join(', ')}` : ''}`;
          return (
            <li key={c.build} className={cx('bh-cell', gap && 'gap')}>
              <button type="button" className="bh-btn" aria-label={text} onMouseEnter={() => setFocus(c.build)} onMouseLeave={() => setFocus(null)} onFocus={() => setFocus(c.build)} onBlur={() => setFocus(null)}>
                <span className="bh-marks" aria-hidden="true">{marks.map(({ k, Icon }) => <Icon key={k} size={11} strokeWidth={2.4} className={`bh-mark ${k}`} />)}</span>
                <span className={`bh-block r${bucket(c.overRate)}`} aria-hidden="true" />
                <span className="bh-n num" aria-hidden="true">{c.build}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <p className="an-detail num" aria-live="polite">
        {f ? <>Build {f.build} · {f.runsVisited} {f.runsVisited === 1 ? 'run' : 'runs'} · {fmtRate(f.overRate)} over budget · p95 {ms1(f.p95)} ms</> : history.message}
      </p>
      <div className="bh-key">
        <span className="bh-ramp" aria-label="Over-budget rate">
          {BUCKET_LABEL.map((l, i) => <span key={l}><i className={`bh-block r${i}`} aria-hidden="true" />{l}</span>)}
        </span>
        {keys.map(([k, Icon, label]) => <span key={k}><Icon size={11} strokeWidth={2.4} className={`bh-mark ${k}`} aria-hidden="true" />{label}</span>)}
      </div>
    </div>
  );
}

/**
 * Real-or-noise verdict, before/after histogram, build history and the Regressed banner.
 * `analysis` is the { compare, histogram, history, regression } object from the resolver; `hotspot` supplies the marked builds.
 */
export default function Analysis({ analysis, hotspot, loading, level = 3 }) {
  const H = `h${level}`;
  if (!analysis) return loading ? <div className="stack gap-12"><Skeleton h={48} /><Skeleton h={150} /></div> : null;
  const { compare, histogram, history, regression } = analysis;
  const until = hotspot.regressedInBuild ?? (regression?.regressed ? regression.build : null);
  return (
    <div className="an">
      {regression?.regressed && (
        <Banner tone="critical" title="Regressed after verification">
          {regression.message}{hotspot.status === 'regressed' ? ' The Jira issue was reopened and labelled hitch-regressed.' : ''}
        </Banner>
      )}
      <div className="an-block">
        <VerdictLine c={compare} hotspot={hotspot} until={until} />
        <CiBar c={compare} />
      </div>
      <div className="an-block">
        <H className="an-sub">Frame time before and after the fix</H>
        <Histogram hist={histogram} compare={compare} />
      </div>
      <div className="an-block">
        <H className="an-sub">Build history</H>
        <HistoryStrip history={history} hotspot={hotspot} regression={regression} />
      </div>
    </div>
  );
}
