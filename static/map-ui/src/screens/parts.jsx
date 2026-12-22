import { useEffect, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { SEVERITY_LABEL, evidenceMeta, modern, shortCommit, fmtInt, fmtMs, pct, severity } from '@common/format.js';
import { invoke, openLink } from '../bridge.js';
import { Button, StatusBadge, cx } from '@common/ui.jsx';
import { Select } from '@common/controls.jsx';
import { BudgetBars } from '@common/charts.jsx';
import Analysis from '@common/Analysis.jsx';

/** Four pips; filled up to the severity. The label next to it carries the meaning. */
export function SeverityMeter({ h, label = true }) {
  const n = severity(h);
  return (
    <span className="sevmeter" title={`${SEVERITY_LABEL[n]} severity`}>
      <span className="pips" aria-hidden="true">
        {[1, 2, 3, 4].map((i) => <i key={i} style={i <= n ? { background: `var(--hm-sev-${n})` } : undefined} />)}
      </span>
      {label && <span className="sev-label">{SEVERITY_LABEL[n]}</span>}
      {!label && <span className="sr-only">{SEVERITY_LABEL[n]} severity</span>}
    </span>
  );
}

/** Level picker. Renders nothing unless the project has more than one level. */
export function MapPicker({ ctx, size = 'sm' }) {
  const { maps, mapId, pickMap } = ctx;
  if (!maps || maps.length < 2) return null;
  return <Select label="Level" prefix="Level" size={size} value={mapId} onChange={pickMap} options={maps.map((m) => ({ value: m.id, label: m.name, hint: `${m.hotspots ?? 0} ${m.hotspots === 1 ? "hotspot" : "hotspots"}` }))} />;
}

export function JiraLink({ h, children }) {
  if (!h.issueKey) return <span className="faint">No issue filed</span>;
  return (
    <a href={h.issueUrl} className="jira-link mono" onClick={(e) => { e.preventDefault(); openLink(h.issueUrl); }}>
      {children || h.issueKey}<ExternalLink size={11} aria-label="Opens in Jira" />
    </a>
  );
}

const compactGate = (h) => {
  const m = /\(([\d,]+) sampled\) in build (\d+), ([\d,]+) over budget/.exec(h.gateMessage || '');
  return m ? `Build ${m[2]} · ${m[1]} frames · ${m[3]} over budget` : modern(h.gateMessage);
};

/** The Done verdict in the brand evidence language, with the exact gate message underneath. */
export function GateLine({ h }) {
  const m = evidenceMeta(h);
  return (
    <div className={cx('gateline', m.tone)}>
      <div className="gateline-head"><StatusBadge h={h} /><span className="gateline-verdict">{m.gate}</span></div>
      <p className="gateline-msg">{compactGate(h)}</p>
    </div>
  );
}

export function HotspotRow({ h, selected, onSelect }) {
  return (
    <button type="button" className={cx('hs-row', selected && 'sel')} aria-pressed={selected} onClick={() => onSelect(h.id)}>
      <SeverityMeter h={h} label={false} />
      <span className="hs-main">
        <span className="hs-name">{h.label}</span>
        <span className="hs-sub num"><span className="mono">{h.issueKey || '—'}</span> · {h.runsAffected} of {h.runsVisited} runs · {fmtMs(h.worstMs)}</span>
      </span>
      <StatusBadge h={h} />
    </button>
  );
}

/** Loads the analysis for one hotspot and refetches when its evidence state changes. */
export function AnalysisSection({ h, mapId = 'harbor_district', level = 4 }) {
  const [st, setSt] = useState({ data: null, loading: true, error: null });
  useEffect(() => {
    let off = false;
    setSt((s) => ({ ...s, loading: true, error: null }));
    invoke('getHotspotAnalysis', { mapId, hotspotId: h.id })
      .then((data) => !off && setSt({ data, loading: false, error: null }))
      .catch((error) => !off && setSt({ data: null, loading: false, error }));
    return () => { off = true; };
  }, [mapId, h.id, h.status, h.fixedInBuild, h.verifiedBuild, h.regressedInBuild, h.framesOver]);
  if (st.error) return <p className="faint">Could not load the analysis.</p>;
  return <Analysis analysis={st.data} hotspot={h} loading={st.loading} level={level} />;
}

export function HotspotDetail({ h, mapId, budget, captures = [], onClose, onIssues, compactHead }) {
  const n = severity(h);
  const fixCommit = h.fixedInBuild != null ? captures.find((c) => c.build === h.fixedInBuild && c.commit) : null;
  return (
    <div className="hsd">
      <header className="hsd-head">
        <div className="stack gap-4" style={{ minWidth: 0 }}>
          <h2 className="hsd-title">{h.label}</h2>
          <JiraLink h={h} />
        </div>
        {onClose && !compactHead && <Button variant="ghost" size="sm" onClick={onClose} aria-label="Back to hotspot list">All hotspots</Button>}
      </header>

      <div className="hsd-sev"><SeverityMeter h={h} /></div>

      <dl className="hsd-grid">
        <div><dt>Runs affected</dt><dd className="num">{h.runsAffected} <span className="faint">of {h.runsVisited}</span> <span className="faint">({pct(h.runsAffected, h.runsVisited)}%)</span></dd></div>
        <div><dt>Frames over budget</dt><dd className="num">{fmtInt(h.framesOver)}</dd></div>
        <div><dt>Affected builds</dt><dd className="num">{h.firstBuild}–{h.lastBadBuild}</dd></div>
        {h.fixedInBuild != null && <div><dt>Fixed in build</dt><dd className="num">{h.fixedInBuild}{fixCommit && <> <span className="faint">·</span> <span className="mono" title={fixCommit.commit}>{shortCommit(fixCommit.commit, fixCommit.vcs)}</span></>}</dd></div>}
      </dl>

      <section className="hsd-sec">
        <h3 className="t-label">Frame time vs budget</h3>
        <BudgetBars budget={budget} ariaLabel={`${h.label}: worst frame ${fmtMs(h.worstMs)} against a ${budget} ms budget`}
          rows={[{ key: 'w', label: 'Worst frame', value: h.worstMs, secondary: h.p95Ms, color: `var(--hm-sev-${n})` }]} />
      </section>

      <section className="hsd-sec">
        <h3 className="t-label">Evidence</h3>
        <GateLine h={h} />
      </section>

      <section className="hsd-sec">
        <h3 className="t-label">Analysis</h3>
        <AnalysisSection h={h} mapId={mapId} />
      </section>

      {onIssues && <Button size="sm" onClick={onIssues}>Open in Issues</Button>}
    </div>
  );
}
