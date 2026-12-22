import { useEffect, useMemo, useState } from 'react';
import { Activity, Upload } from 'lucide-react';
import { Badge, Button, Drawer, Empty, Metric } from '@common/ui.jsx';
import { SearchField, Select } from '@common/controls.jsx';
import DataTable from '@common/DataTable.jsx';
import { fmtDate, fmtInt, pct, shortCommit } from '@common/format.js';
import PageHeader from './PageHeader.jsx';
import UploadCapture from './UploadCapture.jsx';

function Source({ c }) { return <Badge tone={c.isSeed ? 'neutral' : 'info'}>{c.isSeed ? 'Demo' : 'Uploaded'}</Badge>; }

export default function Captures({ ctx }) {
  const { captures = [], loading, error, refresh, map, route, go, state } = ctx;
  const [q, setQ] = useState('');
  const [build, setBuild] = useState('all');
  const [source, setSource] = useState('all');
  const [detail, setDetail] = useState(null);
  const [upload, setUpload] = useState(false);

  useEffect(() => {
    if (route.params.capture) setDetail(captures.find((c) => c.id === route.params.capture) || null);
  }, [route.params.capture, captures]);

  const builds = useMemo(() => [...new Set(captures.map((c) => c.build))].sort((a, b) => b - a), [captures]);
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return captures.filter((c) => (!t || c.id.toLowerCase().includes(t) || String(c.build).includes(t))
      && (build === 'all' || String(c.build) === build)
      && (source === 'all' || (source === 'demo') === c.isSeed));
  }, [captures, q, build, source]);

  const columns = [
    { key: 'id', header: 'Run', mono: true },
    { key: 'build', header: 'Build', num: true },
    ...(captures.some((c) => c.commit) ? [{ key: 'commit', header: 'Commit', render: (c) => (c.commit ? <span className="mono" title={c.commit}>{shortCommit(c.commit, c.vcs)}</span> : <span className="faint">–</span>), value: (c) => c.commit || '' }] : []),
    ...(new Set(captures.map((c) => c.platform)).size > 1 ? [{ key: 'platform', header: 'Platform' }] : []),
    { key: 'framesTotal', header: 'Frames', align: 'r', render: (c) => fmtInt(c.framesTotal) },
    { key: 'keptFrames', header: 'Sampled', align: 'r', render: (c) => fmtInt(c.keptFrames) },
    { key: 'overFrames', header: 'Over budget', align: 'r', render: (c) => fmtInt(c.overFrames) },
    { key: 'isSeed', header: 'Source', render: (c) => <Source c={c} />, value: (c) => (c.isSeed ? 'Demo' : 'Uploaded') },
    { key: 'createdAt', header: 'Created', render: (c) => <span className="subtle">{fmtDate(c.createdAt)}</span> },
  ];

  const filtered = q || build !== 'all' || source !== 'all';
  return (
    <div className="pad">
      <PageHeader title="Captures"
        actions={<Button variant="primary" size="sm" icon={Upload} disabled={!map} onClick={() => setUpload(true)}>Upload capture</Button>} />

      <div className="panel-box">
        <div className="tablebar" role="search" aria-label="Filter captures">
          <SearchField value={q} onChange={setQ} placeholder="Search by run or build" label="Search captures" width={260} />
          <Select size="sm" label="Build" prefix="Build" value={build} onChange={setBuild} options={[{ value: 'all', label: 'All' }, ...builds.map((b) => ({ value: String(b), label: String(b) }))]} />
          <Select size="sm" label="Source" prefix="Source" value={source} onChange={setSource} options={[{ value: 'all', label: 'All' }, { value: 'demo', label: 'Demo' }, { value: 'uploaded', label: 'Uploaded' }]} />
          <div className="grow" />
          <span className="subtle num">{filtered ? `${rows.length} of ${captures.length}` : captures.length} runs</span>
        </div>
        <DataTable columns={columns} rows={rows} rowKey={(c) => c.id} caption="Playtest runs" loading={loading} error={error} onRetry={() => refresh()}
          onRowClick={setDetail} selectedKey={detail?.id} limit={20} initialSort={null}
          empty={captures.length === 0
            ? <Empty title="No captures yet" icon={Activity} action={<><Button variant="primary" onClick={() => setUpload(true)} disabled={!map}>Upload capture</Button>{!state?.seeded && <Button onClick={() => go('settings')}>Load demo data</Button>}</>}>Upload a CSV, push one from CI, or load the demo data in Settings.</Empty>
            : <Empty title="No runs match" icon={Activity} action={<Button onClick={() => { setQ(''); setBuild('all'); setSource('all'); }}>Clear filters</Button>}>Try a different run id or build.</Empty>} />
      </div>

      {detail && (
        <Drawer title={detail.id} onClose={() => setDetail(null)}>
          <div className="stack gap-16">
            <div className="row gap-8"><Source c={detail} /><span className="faint">Build <span className="num">{detail.build}</span> · {detail.platform}</span></div>
            <div className="facts">
              <Metric label="Frames in run" value={fmtInt(detail.framesTotal)} />
              <Metric label="Frames sampled" value={fmtInt(detail.keptFrames)} sub={`${pct(detail.keptFrames, detail.framesTotal)}%`} />
              <Metric label="Over budget" value={fmtInt(detail.overFrames)} tone={detail.overFrames ? 'critical' : undefined} />
            </div>
            <dl className="kv">
              {detail.commit && <><dt>Commit</dt><dd className="mono" title={detail.vcs || undefined}>{shortCommit(detail.commit, detail.vcs)}</dd></>}
              <dt>Created</dt><dd className="num">{fmtDate(detail.createdAt)}</dd>
                          </dl>
          </div>
        </Drawer>
      )}
      {upload && (
        <Drawer title="Upload capture" onClose={() => setUpload(false)} width={460}>
          <UploadCapture ctx={ctx} onDone={() => setUpload(false)} />
        </Drawer>
      )}
    </div>
  );
}
