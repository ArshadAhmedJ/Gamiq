import { useCallback, useEffect, useRef, useState } from 'react';
import { invoke } from './bridge.js';
import { ErrorState, ToastProvider, useJob, useMaxWidth, useToast, Drawer, Skeleton } from '@common/ui.jsx';
import { errText, isUnresolved } from '@common/format.js';
import Nav, { SCREENS } from './shell/Nav.jsx';
import TopBar from './shell/TopBar.jsx';
import Overview from './screens/Overview.jsx';
import LevelMaps from './screens/LevelMaps.jsx';
import Captures from './screens/Captures.jsx';
import Issues from './screens/Issues.jsx';
import Integrations from './screens/Integrations.jsx';
import Settings from './screens/Settings.jsx';

const SCREEN_LABEL = Object.fromEntries(SCREENS.map((s) => [s.id, s.label]));
const LEGACY = { map: 'maps', setup: 'settings' };
const VALID = ['overview', 'maps', 'captures', 'issues', 'integrations', 'settings'];

function readRoute() {
  const q = new URLSearchParams(location.search);
  const raw = q.get('tab');
  const id = LEGACY[raw] || raw;
  return { screen: VALID.includes(id) ? id : 'overview', params: { select: q.get('select') ? `hs_${{ market: 'market_plaza', tunnel: 'tunnel_exit' }[q.get('select')] || q.get('select')}` : null, capture: q.get('capture') } };
}

function Shell({ mock }) {
  const toast = useToast();
  const [route, setRoute] = useState(readRoute);
  const [data, setData] = useState({ loading: true, error: null });
  const [navOpen, setNavOpen] = useState(false);
  const [pickedMap, setPickedMap] = useState(null);
  const pickedRef = useRef(null);
  pickedRef.current = pickedMap;
  const jobKind = useRef('');
  const rail = useMaxWidth(1179);
  const small = useMaxWidth(759);

  const go = useCallback((screen, params = {}) => {
    setRoute({ screen, params });
    const q = new URLSearchParams(location.search);
    q.set('tab', screen);
    history.replaceState(null, '', `${location.pathname}?${q}`);
  }, []);

  const refresh = useCallback(async (quiet) => {
    if (!quiet) setData((d) => ({ ...d, loading: true, error: null }));
    try {
      const state = await invoke('getState');
      const maps = await invoke('listMaps').catch(() => null);
      const mapId = maps?.some((m) => m.id === pickedRef.current) ? pickedRef.current : state.mapId;
      const [map, projects] = await Promise.all([invoke('getMap', { mapId }), invoke('listProjects')]);
      const [hotspots, points, captures] = state.seeded
        ? await Promise.all([invoke('getHotspots', { mapId }), invoke('getPoints', { mapId, limit: 4000 }), invoke('listCaptures', { mapId })])
        : [[], [], await invoke('listCaptures', { mapId })];
      setData({ loading: false, error: null, state, map, maps, mapId, projects, hotspots, points, captures });
    } catch (error) {
      setData((d) => ({ ...d, loading: false, error }));
    }
  }, []);
  useEffect(() => { refresh(); }, [refresh]);
  const pickMap = useCallback((id) => { pickedRef.current = id; setPickedMap(id); refresh(); }, [refresh]);

  const { job, track, clear } = useJob(invoke, (j) => {
    if (j.state === 'done') {
      if (jobKind.current === 'seed') { toast('Demo data loaded. Three hotspots found and one bug filed for each.'); go('maps'); }
      else if (jobKind.current === 'next') toast('Build 512 captures processed. Open an issue to see its evidence.');
      else toast('Capture processed.');
    } else toast('The job failed. See Settings for details.', 'critical');
    refresh(true);
    setTimeout(clear, 2500);
  });
  const startJob = async (kind, name) => {
    try {
      const r = await invoke(name);
      if (!r || r.ok === false || !r.jobId) return (r && r.message) || 'That did not start.';
      jobKind.current = kind;
      track(r.jobId);
    } catch (e) { toast(errText(e), 'critical'); }
    return null;
  };
  const watch = (jobId, kind = 'ingest') => { jobKind.current = kind; track(jobId); };

  const busy = !!job && (job.state === 'queued' || job.state === 'running');
  const project = data.projects?.find((p) => p.key === data.state?.projectKey);
  const ctx = { ...data, project, route, go, refresh, pickMap, job, busy, startJob, watch, mock, compact: small };
  const counts = { issues: (data.hotspots || []).filter(isUnresolved).length };

  const onMain = () => {
    if (data.error && !data.state) return <ErrorState title="Gamiq could not load" error={data.error} onRetry={() => refresh()} />;
    if (data.loading && !data.state) return <div className="pad stack gap-16"><Skeleton h={28} w={220} /><Skeleton h={90} /><Skeleton h={260} /></div>;
    switch (route.screen) {
      case 'maps': return <LevelMaps ctx={ctx} />;
      case 'captures': return <Captures ctx={ctx} />;
      case 'issues': return <Issues ctx={ctx} />;
      case 'integrations': return <Integrations ctx={ctx} />;
      case 'settings': return <Settings ctx={ctx} />;
      default: return <Overview ctx={ctx} />;
    }
  };

  return (
    <div className={`app${small ? ' compact' : rail ? ' rail' : ''}`}>
      {!small && <Nav screen={route.screen} onGo={go} rail={rail} counts={counts} project={project} />}
      <div className="app-main">
        <TopBar ctx={ctx} mock={mock} showMenu={small} onMenu={() => setNavOpen(true)} />
        <main id="main" className="screen" tabIndex={-1} aria-label={SCREEN_LABEL[route.screen]}>{onMain()}</main>
      </div>
      {small && navOpen && (
        <Drawer title="Navigation" side="left" width={260} onClose={() => setNavOpen(false)}>
          <Nav screen={route.screen} onGo={go} counts={counts} project={project} onItem={() => setNavOpen(false)} />
        </Drawer>
      )}
    </div>
  );
}

export default function App({ mock }) {
  return <ToastProvider><Shell mock={mock} /></ToastProvider>;
}
