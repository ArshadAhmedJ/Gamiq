import { useMemo } from 'react';
import { LayoutDashboard } from 'lucide-react';
import { Badge, Button, Empty, Metric, Skeleton, StatusBadge } from '@common/ui.jsx';
import { BudgetBars, ColumnChart } from '@common/charts.jsx';
import { fmtDate, fmtInt, isProven, isUnresolved, severity } from '@common/format.js';
import { MapPicker, SeverityMeter } from './parts.jsx';
import PageHeader from './PageHeader.jsx';

export default function Overview({ ctx }) {
  const { state, map, hotspots = [], captures = [], loading, go, project } = ctx;

  const byBuild = useMemo(() => {
    const m = new Map();
    for (const c of captures) {
      const e = m.get(c.build) || { build: c.build, runs: 0, over: 0 };
      e.runs += 1; e.over += c.overFrames;
      m.set(c.build, e);
    }
    return [...m.values()].sort((a, b) => a.build - b.build);
  }, [captures]);

  if (loading && !map) return <div className="pad stack gap-16"><Skeleton h={28} w={200} /><Skeleton h={70} /><Skeleton h={300} /></div>;

  if (!state?.seeded) {
    return (
      <div className="pad">
        <PageHeader title="Overview" />
        <div className="panel-box">
          <Empty title="No playtest data yet" icon={LayoutDashboard}
            action={<><Button variant="primary" disabled={ctx.busy} onClick={() => (state?.projectKey ? ctx.startJob('seed', 'seedDemo') : go('settings'))}>{state?.projectKey ? 'Load demo data' : 'Choose a project'}</Button><Button onClick={() => go('captures')}>Upload a capture</Button></>}>
            Upload a capture, push one from CI, or load the synthetic demo data to see where Harbor District stutters.
          </Empty>
        </div>
      </div>
    );
  }

  const unresolved = hotspots.filter(isUnresolved).length;
    const verified = hotspots.filter(isProven).length;
  const critical = hotspots.filter((h) => isUnresolved(h) && severity(h) === 4).length;
  const totalOver = captures.reduce((a, c) => a + c.overFrames, 0);
  const ranked = [...hotspots].sort((a, b) => b.framesOver - a.framesOver);
  const latest = [...captures].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')).slice(0, 5);
  const demo = captures.length > 0 && captures.every((c) => c.isSeed);

  return (
    <div className="pad">
      <PageHeader title="Overview" actions={<MapPicker ctx={ctx} />} />

      <section className="strip" aria-label="Project state">
        <Metric label="Hotspots" value={hotspots.length} />
        <Metric label="Critical" value={critical} tone={critical ? 'critical' : undefined} />
        <Metric label="Unresolved" value={unresolved} tone={unresolved ? 'warning' : undefined} />
        <Metric label="Proven fixed" value={verified} tone={verified ? 'success' : undefined} />
        <Metric label="Frames over budget" value={fmtInt(totalOver)} />
      </section>

      <div className="ov-grid">
        <section className="panel-box ov-hot" aria-labelledby="ov-h1">
          <div className="section-head"><h2 id="ov-h1">Hotspots by frames over budget</h2><Button size="sm" variant="ghost" onClick={() => go('issues')}>All issues</Button></div>
          <div className="table-wrap">
            <table className="table">
              <caption className="sr-only">Hotspots ranked by frames over budget</caption>
              <thead><tr><th>Hotspot</th><th>Severity</th><th>Evidence</th><th>Issue</th><th className="r">Runs</th><th className="r">Frames over</th></tr></thead>
              <tbody>
                {ranked.map((h) => (
                  <tr key={h.id} className="click" onClick={() => go('maps', { select: h.id })}>
                    <td><button type="button" className="row-btn"><strong>{h.label}</strong> <span className="faint mono">{h.issueKey}</span></button></td>
                    <td><SeverityMeter h={h} /></td>
                    <td><StatusBadge h={h} /></td>
                    <td>{h.issueStatus ? <Badge>{h.issueStatus}</Badge> : <span className="faint">–</span>}</td>
                    <td className="r num">{h.runsAffected}<span className="faint"> / {h.runsVisited}</span></td>
                    <td className="r num">{fmtInt(h.framesOver)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="ov-col">
        <section className="panel-box" aria-labelledby="ov-h2">
          <div className="section-head"><h2 id="ov-h2">Worst frame vs budget</h2>{demo && <Badge>Synthetic demo data</Badge>}</div>
          <div className="pad-s">
            <BudgetBars budget={map.budgetMs} ariaLabel="Worst observed frame time per hotspot against the frame budget"
              rows={ranked.map((h) => ({ key: h.id, label: h.label, value: h.worstMs, secondary: h.p95Ms, color: `var(--hm-sev-${severity(h)})` }))} />
          </div>
        </section>

        </div>
        <div className="ov-col">
        <section className="panel-box" aria-labelledby="ov-h3">
          <div className="section-head"><h2 id="ov-h3">Over-budget frames per run, by build</h2></div>
          <div className="pad-s">
            <ColumnChart ariaLabel="Average over-budget frames per run for each build" unit="frames per run" format={(n) => String(Math.round(n))}
              data={byBuild.map((b) => ({ key: b.build, label: String(b.build), value: b.over / b.runs, note: `${b.runs} run${b.runs === 1 ? '' : 's'}, ${fmtInt(b.over)} frames`, tone: b.build === byBuild[byBuild.length - 1].build && byBuild.length > 1 ? 'accent' : 'muted' }))} />
          </div>
        </section>

        </div>
        <section className="panel-box ov-hot" aria-labelledby="ov-h5">
          <div className="section-head"><h2 id="ov-h5">Latest captures</h2><Button size="sm" variant="ghost" onClick={() => go('captures')}>All captures</Button></div>
          <div className="table-wrap">
            <table className="table dense">
              <caption className="sr-only">Latest captures</caption>
              <thead><tr><th>Run</th><th>Build</th><th className="r">Over budget</th><th>Source</th><th>Created</th></tr></thead>
              <tbody>
                {latest.map((c) => (
                  <tr key={c.id}>
                    <td className="mono">{c.id}</td><td className="num">{c.build}</td>
                    <td className="r num">{fmtInt(c.overFrames)}</td>
                    <td><Badge>{c.isSeed ? 'Demo' : 'Uploaded'}</Badge></td><td className="num subtle">{fmtDate(c.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
