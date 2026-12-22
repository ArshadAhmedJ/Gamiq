import { useMemo, useState } from 'react';
import { Bug } from 'lucide-react';
import { Button, Drawer, Empty, StatusBadge } from '@common/ui.jsx';
import { SearchField, Tabs } from '@common/controls.jsx';
import DataTable from '@common/DataTable.jsx';
import { fmtInt, fmtMs, severity, evidenceMeta } from '@common/format.js';
import { HotspotDetail, JiraLink, SeverityMeter } from './parts.jsx';
import PageHeader from './PageHeader.jsx';

const TABS = [
  ['all', 'All'], ['open', 'Unresolved'], ['still_bad', 'Still failing'], ['not_revisited', 'Not revisited'], ['verified', 'Passed or proven'], ['regressed', 'Regressed'],
];

export default function Issues({ ctx }) {
  const { hotspots = [], loading, error, refresh, map, go, state } = ctx;
  const [tab, setTab] = useState('all');
  const [q, setQ] = useState('');
  const [detail, setDetail] = useState(null);

  const tabs = TABS.map(([value, label]) => ({ value, label, count: value === 'all' ? hotspots.length : hotspots.filter((h) => h.status === value).length }));
  const rows = useMemo(() => {
    const t = q.trim().toLowerCase();
    return hotspots.filter((h) => (tab === 'all' || h.status === tab) && (!t || h.label.toLowerCase().includes(t) || (h.issueKey || '').toLowerCase().includes(t)));
  }, [hotspots, tab, q]);
  const cur = hotspots.find((h) => h.id === detail);

  const columns = [
    { key: 'issueKey', header: 'Issue', render: (h) => <span className="mono">{h.issueKey || '—'}</span> },
    { key: 'label', header: 'Hotspot', render: (h) => <strong>{h.label}</strong> },
    { key: 'severity', header: 'Severity', render: (h) => <SeverityMeter h={h} />, value: severity },
    { key: 'status', header: 'Evidence', render: (h) => <StatusBadge h={h} />, value: (h) => evidenceMeta(h).label },
    { key: 'fixedInBuild', header: 'Fixed in', align: 'r', render: (h) => (h.fixedInBuild ?? '—'), value: (h) => h.fixedInBuild ?? 0 },
    { key: 'runsAffected', header: 'Runs', align: 'r', render: (h) => <>{h.runsAffected}<span className="faint"> / {h.runsVisited}</span></> },
    { key: 'worstMs', header: 'Worst frame', align: 'r', render: (h) => fmtMs(h.worstMs) },
    { key: 'framesOver', header: 'Frames over', align: 'r', render: (h) => fmtInt(h.framesOver) },
  ];

  return (
    <div className="pad">
      <PageHeader title="Issues" />
      <div className="panel-box">
        <div className="tablebar split">
          <Tabs tabs={tabs} value={tab} onChange={setTab} label="Filter issues by evidence state" idPrefix="issues" />
          <SearchField value={q} onChange={setQ} placeholder="Search issues" label="Search issues" width={220} />
        </div>
        <div id="issues-panel" role="tabpanel">
          <DataTable columns={columns} rows={rows} rowKey={(h) => h.id} caption="Hotspot issues" loading={loading} error={error} onRetry={() => refresh()}
            onRowClick={(h) => setDetail(h.id)} selectedKey={detail}
            empty={<Empty title={hotspots.length ? 'No issues match' : 'No issues yet'} icon={Bug} action={!state?.seeded && <Button onClick={() => go('settings')}>Load demo data</Button>}>
              {hotspots.length ? 'Try another filter.' : 'Gamiq files one bug for each hotspot it finds. Load the demo data or upload a capture to create them.'}</Empty>} />
        </div>
      </div>

      {cur && (
        <Drawer title={cur.issueKey || cur.label} onClose={() => setDetail(null)} width={440}
          footer={<><Button onClick={() => go('maps', { select: cur.id })}>Show on map</Button>{cur.issueKey && <JiraLink h={cur}>Open in Jira</JiraLink>}</>}>
          <HotspotDetail h={cur} captures={ctx.captures} mapId={ctx.mapId} budget={map.budgetMs} />
        </Drawer>
      )}
    </div>
  );
}
