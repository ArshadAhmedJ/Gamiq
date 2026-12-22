import { useEffect, useMemo, useState } from 'react';
import { CircleAlert, CircleCheck, CircleDashed, CircleX, Layers, List, MapPin, RotateCcw, ShieldCheck, X } from 'lucide-react';
import LevelMapSlot from '@common/LevelMapSlot.jsx';
import { Badge, Button, Empty, ErrorState, IconButton, Skeleton, cx, useColorMode, useMaxWidth } from '@common/ui.jsx';
import { FilterChip, Segmented, Select } from '@common/controls.jsx';
import { evidenceMeta, PROVEN, STATUS } from '@common/format.js';
import { HotspotDetail, HotspotRow, MapPicker } from './parts.jsx';

const FILTERS = [
  ['all', 'All'],
  ['open', 'Unresolved'],
  ['still_bad', 'Still failing'],
  ['not_revisited', 'Not revisited'],
  ['verified', 'Passed or proven'],
  ['regressed', 'Regressed'],
];
const LAYERS = [{ value: 'markers', label: 'Markers' }, { value: 'heat', label: 'Heat' }, { value: 'both', label: 'Both' }];
const STATE_GLYPH = { alert: CircleAlert, failing: CircleX, dashed: CircleDashed, passed: CircleCheck, shield: ShieldCheck, undo: RotateCcw };

function Legend() {
  return (
    <div className="maplegend" role="group" aria-label="Legend">
      <div className="lg-row">
        <span className="lg-title">Severity</span>
        <span className="lg-ramp" aria-hidden="true">{[1, 2, 3, 4].map((n) => <i key={n} style={{ background: `var(--hm-sev-${n})` }} />)}</span>
        <span className="lg-ends">Low → Critical</span>
      </div>
      <div className="lg-row wrap">
        {['open', 'not_revisited', 'still_bad', 'verified', 'proven', 'regressed'].map((s) => {
          const m = s === 'proven' ? PROVEN : STATUS[s];
          const G = STATE_GLYPH[m.icon] || CircleAlert;
          return <span key={s} className={cx('lg-state', m.tone)}><G size={12} aria-hidden="true" />{m.label}</span>;
        })}
      </div>
    </div>
  );
}

export default function LevelMaps({ ctx }) {
  const { loading, error, state, map, hotspots = [], points = [], captures = [], refresh, route, go } = ctx;
  const theme = useColorMode();
  const narrow = useMaxWidth(999);
  const [sel, setSel] = useState(null);
  const [filter, setFilter] = useState('all');
  const [layer, setLayer] = useState('both');
  const [range, setRange] = useState('all');
  const [sheet, setSheet] = useState(false);
  const [legend, setLegend] = useState(false);

  useEffect(() => { setSel(null); setSheet(false); setRange('all'); }, [map?.id]);
  useEffect(() => {
    if (route.params.select && hotspots.some((h) => h.id === route.params.select)) { setSel(route.params.select); setSheet(true); }
  }, [route.params.select, hotspots]);

  const builds = useMemo(() => [...new Set(captures.map((c) => c.build))].sort((a, b) => a - b), [captures]);
  const rangeOptions = useMemo(() => {
    const o = [{ value: 'all', label: 'All builds', hint: builds.length ? `${builds[0]}–${builds[builds.length - 1]}` : undefined }];
    if (builds.length > 1) {
      const last = builds[builds.length - 1];
      o.push({ value: 'latest', label: `Latest build ${last}` }, { value: 'before', label: `Before build ${last}`, hint: `${builds[0]}–${builds[builds.length - 2]}` });
    }
    return o;
  }, [builds]);
  const buildRange = useMemo(() => {
    if (range === 'latest') return { min: builds[builds.length - 1], max: builds[builds.length - 1] };
    if (range === 'before') return { min: builds[0], max: builds[builds.length - 2] };
    return null;
  }, [range, builds]);

  const visible = useMemo(() => hotspots.filter((h) => filter === 'all' || h.status === filter), [hotspots, filter]);
  const counts = useMemo(() => Object.fromEntries(FILTERS.map(([k]) => [k, k === 'all' ? hotspots.length : hotspots.filter((h) => h.status === k).length])), [hotspots]);
  const selected = hotspots.find((h) => h.id === sel) || null;
  const choose = (id) => { setSel(id); if (id) setSheet(true); };

  if (loading && !map) return <div className="pad"><Skeleton h={480} /></div>;
  if (error && !hotspots.length) return <ErrorState title="Could not load the map" error={error} onRetry={() => refresh()} />;
  if (!state?.seeded) {
    const loadDemo = () => (state?.projectKey ? ctx.startJob('seed', 'seedDemo') : go('settings'));
    return (
      <div className="pad">
        <div className="panel-box">
          <Empty title="No hotspots yet" icon={MapPin}
            action={<><Button variant="primary" disabled={ctx.busy} onClick={loadDemo}>{ctx.busy ? 'Loading…' : state?.projectKey ? 'Load demo data' : 'Choose a project'}</Button><Button onClick={() => go('captures')}>Upload a capture</Button></>}>
            Gamiq shows where your game stutters once it has playtest captures. Load the demo data to see three hotspots on {map?.name || 'Harbor District'}, or upload your own capture.
          </Empty>
        </div>
      </div>
    );
  }

  const panel = selected ? (
    <HotspotDetail h={selected} captures={captures} mapId={ctx.mapId} budget={map.budgetMs} onClose={() => choose(null)} onIssues={() => go('issues')} />
  ) : (
    <div className="hslist">
      <div className="hslist-head">
        <h2 className="t-section">Hotspots <span className="faint num">{visible.length}{visible.length !== hotspots.length ? ` of ${hotspots.length}` : ''}</span></h2>
      </div>
      {visible.length === 0 ? <p className="faint pad-s">No hotspot matches this filter.</p> : (
        <ul>{visible.map((h) => <li key={h.id}><HotspotRow h={h} selected={h.id === sel} onSelect={choose} /></li>)}</ul>
      )}
    </div>
  );

  return (
    <div className="maps">
      <div className="maps-toolbar" role="toolbar" aria-label="Map controls">
        <h1 className="sr-only">{map.name}</h1>
        <MapPicker ctx={ctx} />
        {ctx.mock && map.id !== 'harbor_district' && <Badge>Synthetic demo data</Badge>}
        <Select label="Build range" prefix="Builds" value={range} onChange={setRange} options={rangeOptions} size="sm" />
        <Segmented label="Layer" size="sm" value={layer} onChange={setLayer} options={LAYERS} />
        <div className="chips" role="group" aria-label="Filter by state">
          {FILTERS.map(([k, label]) => <FilterChip key={k} active={filter === k} onClick={() => setFilter(k)} count={counts[k]}>{label}</FilterChip>)}
        </div>
        <div className="grow" />
        <IconButton label={legend ? 'Hide legend' : 'Show legend'} icon={Layers} pressed={legend} onClick={() => setLegend(!legend)} />
        {narrow && <Button size="sm" icon={List} onClick={() => setSheet(!sheet)} aria-expanded={sheet}>Hotspots</Button>}
      </div>

      <div className="maps-body">
        <div className="maps-canvas">
          <LevelMapSlot map={map} hotspots={visible} points={points} selectedId={sel} onSelect={choose} theme={theme}
            layer={layer} buildRange={buildRange} interactive className="levelmap" style={{ position: 'absolute', inset: 0 }} />
          {legend && <Legend />}
          {range !== 'all' && <div className="map-chip num">Showing builds {buildRange.min === buildRange.max ? buildRange.min : `${buildRange.min}–${buildRange.max}`}</div>}
        </div>
        {(!narrow || sheet) && (
          <aside className={cx('maps-panel', narrow && 'sheet')} aria-label={selected ? `${selected.label} details` : 'Hotspots'} aria-live="polite">
            {narrow && <div className="sheet-bar"><span className="t-label">{selected ? evidenceMeta(selected).label : 'Hotspots'}</span><IconButton label="Close panel" icon={X} onClick={() => { setSheet(false); }} /></div>}
            <div className="maps-panel-scroll">{panel}</div>
          </aside>
        )}
      </div>
    </div>
  );
}
