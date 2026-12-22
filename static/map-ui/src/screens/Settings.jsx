import { useState } from 'react';
import { Check, Trash2 } from 'lucide-react';
import { invoke } from '../bridge.js';
import { Badge, Button, ConfirmDialog, Skeleton, Spinner, useToast } from '@common/ui.jsx';
import { EVIDENCE_FRAMES, errText } from '@common/format.js';
import PageHeader from './PageHeader.jsx';

function Rows({ items }) {
  return <dl className="kv">{items.flatMap(([k, v]) => [<dt key={`${k}-k`}>{k}</dt>, <dd key={`${k}-v`} className="num">{v}</dd>])}</dl>;
}

function Section({ title, sub, status, children }) {
  return (
    <section className="panel-box setsec">
      <div className="setsec-head">
        <div><h2 className="t-section">{title}</h2>{sub && <p className="t-meta">{sub}</p>}</div>
        {status}
      </div>
      <div className="setsec-body">{children}</div>
    </section>
  );
}

function JobProgress({ job }) {
  if (!job) return null;
  const err = job.state === 'error';
  return (
    <div className="job" role="status" aria-live="polite">
      <div className="row gap-8">{err ? null : job.state === 'done' ? <Check size={14} aria-hidden="true" /> : <Spinner />}<strong>{job.step}</strong>{job.message && <span className="subtle">{job.message}</span>}</div>
      <div className="progress"><span style={{ width: `${Math.round((job.progress || 0) * 100)}%`, background: err ? 'var(--hm-critical)' : undefined }} /></div>
    </div>
  );
}

export default function Settings({ ctx }) {
  const { state, map, busy, job, startJob, refresh, loading } = ctx;
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [err, setErr] = useState(null);
  const run = async (kind, name) => setErr(await startJob(kind, name));
  if (loading && !state) return <div className="pad stack gap-16"><Skeleton h={28} w={200} /><Skeleton h={160} /><Skeleton h={160} /></div>;

  const reset = async () => {
    setResetting(true);
    try {
      const r = await invoke('resetDemo');
      setConfirm(false);
      if (r && r.ok === false) { setErr(r.message || 'Reset was refused.'); setResetting(false); return; }
      setErr(null);
      toast(`Demo reset: ${r.deletedIssues} bugs and ${r.deletedCaptures} runs removed.`);
      await refresh(true);
    } catch (e) { toast(errText(e), 'critical'); setConfirm(false); }
    setResetting(false);
  };
  const cal = map?.cal;

  return (
    <div className="pad narrow">
      <PageHeader title="Settings" />
      <div className="stack gap-16">
        <Section title="Demo data"
          status={<Badge tone={state.seeded ? 'success' : 'neutral'} dot>{state.seeded ? (state.regressionCaptureLoaded ? 'Build 519 loaded' : state.nextCaptureLoaded ? 'Build 512 loaded' : 'Loaded') : 'Not loaded'}</Badge>}>
          <p className="subtle">40 synthetic runs, builds 500–511, three hotspots.</p>
          <div className="row gap-8 wrap">
            <Button variant="primary" disabled={!state.projectKey || state.seeded || busy} onClick={() => run('seed', 'seedDemo')}>Load demo data</Button>
            <Button disabled={!state.seeded || state.nextCaptureLoaded || busy} onClick={() => run('next', 'loadNextCapture')}>Load next capture (build 512)</Button>
            <Button disabled={!state.nextCaptureLoaded || state.regressionCaptureLoaded || busy} onClick={() => run('reg', 'loadRegressionCapture')}>Load build 519 (regression)</Button>
            <Button variant="danger" icon={Trash2} disabled={busy || (!state.seeded && !state.projectKey)} onClick={() => setConfirm(true)}>Reset demo</Button>
          </div>
          {!state.projectKey && <p className="hint">Choose a Jira project in Integrations first.</p>}
          {err && <p className="inline-err" role="alert">{err}</p>}
          <JobProgress job={job} />
        </Section>

        <Section title="Detection rules">
          {map && (
            <Rows items={[
              ['Platform', 'pc'],
              ['Frame budget', `${map.budgetMs} ms (60 fps)`],
              ['Over budget', `frame time above ${map.budgetMs} ms`],
              ['Cluster radius (DBSCAN eps)', `${map.eps} world units`],
              ['Minimum frames per hotspot', `${map.minPts} frames`],
              ['Evidence needed for Done', `${EVIDENCE_FRAMES} sampled frames inside the area, none over budget`],
            ]} />
          )}
        </Section>

        <details className="panel-box adv">
          <summary>Advanced</summary>
          <div className="setsec-body">
            {map && cal && (
              <Rows items={[
                ['Map', `${map.name} (${map.id})`],
                ['Image', `${map.imageW} × ${map.imageH} px`],
                ['Scale', `${cal.scale} px per world unit`],
                ['Rotation', `${cal.rot}°`],
                ['Offset', `${cal.tx}, ${cal.ty} px`],
                ['Flip Y', cal.flipY ? 'Yes' : 'No'],
                ['Schema', `v${state.schemaVersion}`],
              ]} />
            )}
          </div>
        </details>
      </div>

      {confirm && (
        <ConfirmDialog title="Reset the demo?" confirmLabel="Reset demo" danger busy={resetting} onConfirm={reset} onClose={() => setConfirm(false)}>
          This deletes every run and every hotspot, and deletes the Jira bugs Gamiq filed. It can’t be undone.
        </ConfirmDialog>
      )}
    </div>
  );
}
