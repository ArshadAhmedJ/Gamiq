import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, CircleCheck, CircleX, Clock, Lock, PackageCheck, RefreshCw, SearchX, Send, Unplug } from 'lucide-react';
import { invoke, getContext, openLink } from './bridge.js';
import { Banner, Button, Empty, ErrorState, Skeleton, Spinner, StatusBadge, ToastProvider, Tooltip, useColorMode } from '@common/ui.jsx';
import { Field } from '@common/controls.jsx';
import { MockBar } from '@common/MockBar.jsx';
import LevelMapSlot from '@common/LevelMapSlot.jsx';
import { VERDICT, errText, fmtDate, fmtInt, fmtMs, severity, SEVERITY_LABEL } from '@common/format.js';
import { stateOf, unlockLine } from './states.js';

function StateTag({ st, large }) {
  const Ic = st.icon;
  return <span className={`stag ${st.tone} ${st.look}${large ? ' lg' : ''}`}><Ic size={large ? 16 : 13} strokeWidth={2.25} aria-hidden="true" />{st.label}</span>;
}

/** The state, once, with one icon; one line of evidence under it; the actions. */
function Gate({ h, rows, budget, closed, r, busy, onVerify, onRefresh, es }) {
  const refused = r && !r.ok;
  const allowed = closed || h.status === 'verified' || h.status === 'overridden';
  const seen = [...rows].reverse().find((x) => x.verdict !== 'not_revisited');
  const line = (es.key === 'passed' || es.key === 'failing') && seen
    ? `Build ${seen.build} · ${fmtInt(seen.framesInside)} frames · ${fmtInt(seen.overInside)} over ${budget} ms`
    : unlockLine(es, h, rows, closed);
  return (
    <section className={`gate ${es.tone} ${es.look}`} aria-label="Evidence state" aria-live="polite">
      <div className="gate-top">
        <StateTag st={es} large />
        {h.regressedInBuild != null && !closed && <span className="t-meta">Regressed in build {h.regressedInBuild}</span>}
      </div>
      <p className="gate-line">{line}</p>
      {refused && <p className="gate-refused">{r.message}</p>}
      {!closed && (
        <div className="gate-actions">
          <Tooltip text={allowed ? 'Moves the bug to Done.' : 'Runs the same check as the Done gate. The bug moves only if it passes.'}>
            <Button variant="primary" disabled={busy} onClick={onVerify}>
              {busy ? <><Spinner label="Checking" /> Checking</> : <><Check size={14} aria-hidden="true" /> Verify and close</>}
            </Button>
          </Tooltip>
          <Button variant="ghost" icon={RefreshCw} onClick={onRefresh} aria-label="Refresh evidence">Refresh</Button>
        </div>
      )}
    </section>
  );
}

/** One metric, before and after, as bars on the same scale. */
function Metric({ title, before, after, max, fmt, budgetAt, badWhen }) {
  const bar = (v) => (v == null ? null : { w: `${Math.min(100, (v / max) * 100)}%`, tone: badWhen(v) ? 'bad' : 'good' });
  const rows = [['Before', before], ['After', after]];
  return (
    <div className="ba-m">
      <div className="ba-h">{title}</div>
      {rows.map(([name, v]) => {
        const b = bar(v);
        return (
          <div className="ba-row" key={name}>
            <span>{name}</span>
            <span className="ba-track">
              {b && <span className={`ba-bar ${b.tone}`} style={{ width: b.w }} />}
              {budgetAt != null && <span className="ba-budget" style={{ left: `${Math.min(100, (budgetAt / max) * 100)}%` }} aria-hidden="true" />}
            </span>
            <span className="ba-val num mono">{v == null ? '–' : fmt(v)}</span>
          </div>
        );
      })}
    </div>
  );
}

function BeforeAfter({ h, cmp, budget, seen }) {
  if (!cmp || !cmp.before || cmp.state === 'no_fix_build') return null;
  const hasAfter = cmp.after && cmp.after.runs > 0;
  const bP95 = cmp.before.p95; const aP95 = hasAfter ? cmp.after.p95 : null;
  const bOver = cmp.before.overRate * 100; const aOver = hasAfter ? cmp.after.overRate * 100 : null;
  const p95Max = Math.max(bP95 ?? 0, aP95 ?? 0, budget * 1.5);
  const overMax = Math.max(bOver, aOver ?? 0, 5);
  return (
    <section className="psec" aria-labelledby="ba-h">
      <div className="row gap-8 wrap" style={{ alignItems: 'baseline' }}>
        <h2 id="ba-h" className="sh">Before and after</h2>
        <span className="t-meta num">builds {h.firstBuild}–{h.lastBadBuild}{seen ? ` → ${seen.build}` : ''}</span>
      </div>
      <div className="ba">
        <Metric title="Typical worst frame (p95)" before={bP95} after={aP95} max={p95Max} budgetAt={budget} fmt={(v) => `${v} ms`} badWhen={(v) => v > budget} />
        <Metric title="Frames over budget" before={bOver} after={aOver} max={overMax} fmt={(v) => `${v.toFixed(1)}%`} badWhen={(v) => v > 0} />
      </div>
    </section>
  );
}

function EvidenceTable({ rows }) {
  const frames = rows.reduce((a, r) => a + r.framesInside, 0);
  const over = rows.reduce((a, r) => a + r.overInside, 0);
  return (
    <div className="table-wrap">
      <table className="table dense">
        <caption className="sr-only">Revisited frames per capture</caption>
        <thead><tr><th>Capture</th><th>Build</th><th className="r">Frames</th><th className="r">Over budget</th><th>Result</th></tr></thead>
        <tbody>
          {rows.map((r) => {
            const v = VERDICT[r.verdict] || VERDICT.not_revisited;
            return (
              <tr key={r.captureId}>
                <td className="mono">{r.captureId}</td><td className="num">{r.build}</td>
                <td className="r num">{fmtInt(r.framesInside)}</td><td className="r num">{fmtInt(r.overInside)}</td>
                <td><StatusBadge meta={v} /></td>
              </tr>
            );
          })}
        </tbody>
        <tfoot><tr><td colSpan="2">Total</td><td className="r num">{fmtInt(frames)}</td><td className="r num">{fmtInt(over)}</td><td /></tr></tfoot>
      </table>
    </div>
  );
}

const TG_STATE = {
  not_connected: { label: 'Not connected', icon: Unplug, tone: 'neutral', text: 'An org admin connects Gamiq under Connected apps.' },
  stale: { label: 'Stale', icon: Clock, tone: 'warning', text: 'A newer capture exists. Sync builds from Settings.' },
  none_found: { label: 'None found', icon: SearchX, tone: 'neutral', text: 'No playtest build is linked to this bug.' },
  sent: { label: 'Sent', icon: Send, tone: 'neutral', text: 'Sent to Teamwork Graph.' },
  found: { label: 'Found', icon: PackageCheck, tone: 'success', text: '' },
};
const TG_RUN = { SUCCESSFUL: { label: 'Clean', tone: 'success', icon: CircleCheck }, FAILED: { label: 'Over budget', tone: 'critical', icon: CircleX } };

/** Playtest builds Gamiq shared with Teamwork Graph. Informational only: the Done gate never reads it. */
function TeamworkBuilds({ issueKey }) {
  const [tg, setTg] = useState(null);
  useEffect(() => {
    let live = true;
    invoke('getTeamworkBuilds', { issueKey }).then((r) => live && setTg(r)).catch(() => {});
    return () => { live = false; };
  }, [issueKey]);
  if (!tg || !TG_STATE[tg.state]) return null;
  const m = TG_STATE[tg.state];
  const Ic = m.icon;
  return (
    <section className="psec" aria-labelledby="tg-h">
      <h2 id="tg-h" className="sh">Teamwork Graph builds</h2>
      <div className="tgline">
        <span className={`stag ${m.tone} outline`}><Ic size={13} strokeWidth={2.25} aria-hidden="true" />{m.label}</span>
        {m.text && <span>{m.text}</span>}
        {tg.lastSyncAt ? <span className="faint num">Last sync {fmtDate(new Date(tg.lastSyncAt).toISOString())}</span> : null}
        {tg.syncProblem && <span>Sync problem: {tg.syncProblem}</span>}
        {tg.readError && <span>Could not read the graph just now.</span>}
      </div>
      {tg.rows.length > 0 && (
        <ul className="tgrows">
          {tg.rows.map((r) => {
            const run = TG_RUN[r.state] || { label: r.state, tone: 'neutral', icon: Clock };
            return (
              <li key={`${r.name}|${r.at}`}>
                <span className={`stag ${run.tone} outline`}><run.icon size={13} strokeWidth={2.25} aria-hidden="true" />{run.label}</span>
                <span className="tgrow-name">{r.name}</span>
                <span className="faint num">{fmtDate(r.at)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Panel({ mock }) {
  const theme = useColorMode();
  const [issueKey, setIssueKey] = useState(null);
  const [map, setMap] = useState(null);
  const mapIdRef = useRef(null);
  const [st, setSt] = useState({ loading: true, error: null, data: null });
  const [build, setBuild] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState(null);
  const [verify, setVerify] = useState({ busy: false, result: null });
  const [ovOpen, setOvOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [ov, setOv] = useState({ busy: false, error: null });
  const [closed, setClosed] = useState(false);

  const load = useCallback(async (key, quiet) => {
    if (!quiet) setSt((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await invoke('getIssueHotspot', { issueKey: key });
      setSt({ loading: false, error: null, data });
      if (data) {
        const mid = data.mapId || 'harbor_district';
        if (mapIdRef.current !== mid) {
          mapIdRef.current = mid;
          invoke('getMap', { mapId: mid }).then(setMap).catch(() => { mapIdRef.current = null; });
        }
        setBuild((b) => (b === '' || quiet === false ? String(data.hotspot.fixedInBuild ?? '') : b));
        setClosed(!!data.hotspot.closed);
      }
    } catch (error) { setSt((s) => ({ ...s, loading: false, error })); }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const ctx = await getContext();
        const key = ctx?.extension?.issue?.key;
        setIssueKey(key);
        load(key, false);
      } catch (error) { setSt({ loading: false, error, data: null }); }
    })();
  }, [load]);

  useEffect(() => {
    if (!issueKey) return undefined;
    const onVis = () => document.visibilityState === 'visible' && load(issueKey, true);
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [issueKey, load]);

  const h = st.data?.hotspot;
  const saved = h?.fixedInBuild != null ? String(h.fixedInBuild) : '';
  const save = async (e) => {
    e.preventDefault();
    setSaving(true); setSaveErr(null); setVerify({ busy: false, result: null });
    try { await invoke('setFixedBuild', { issueKey, build: Number(build) }); await load(issueKey, false); }
    catch (err) { setSaveErr(errText(err)); }
    setSaving(false);
  };
  const refresh = () => { setVerify({ busy: false, result: null }); return load(issueKey, true); };
  const doVerify = async () => {
    setVerify({ busy: true, result: null });
    try {
      const r = await invoke('verifyAndClose', { issueKey });
      setVerify({ busy: false, result: r });
      if (r.ok) setClosed(true);
      load(issueKey, true);
    } catch (err) { setVerify({ busy: false, result: { ok: false, message: errText(err) } }); }
  };
  const doOverride = async () => {
    setOv({ busy: true, error: null });
    try {
      const r = await invoke('overrideGate', { issueKey, reason: reason.trim() });
      if (r && r.ok === false) throw new Error(r.message || r.error || 'Only project admins can override the gate.');
      setReason(''); setOvOpen(false); setOv({ busy: false, error: null });
      setVerify({ busy: false, result: null });
      await load(issueKey, true);
    } catch (err) { setOv({ busy: false, error: errText(err) }); }
  };

  const h0 = st.data?.hotspot;
  const focus = useMemo(() => (h0 ? { cx: h0.cx, cy: h0.cy, radius: h0.radius } : null), [h0?.cx, h0?.cy, h0?.radius]);

  if (st.loading && !st.data) {
    return <div className="panel stack gap-16" aria-busy="true"><Skeleton h={22} w="50%" /><Skeleton h={150} /><Skeleton h={180} /></div>;
  }
  if (st.error && !st.data) return <div className="panel"><ErrorState title="Could not load the evidence" error={st.error} onRetry={() => load(issueKey, false)} /></div>;
  if (!h) return <div className="panel"><Empty title="Not a Gamiq bug" icon={Lock}>This issue isn’t linked to a hotspot, so nothing here blocks it from moving to Done.</Empty></div>;

  const rows = st.data.evidence;
  const budget = map?.budgetMs ?? 16.7;
  const hasOverride = st.data.overrides.length > 0;
  const dirty = build !== saved && build !== '';
  const seen = [...rows].reverse().find((r) => r.verdict !== 'not_revisited');
  const es = stateOf(h, closed);
  const cmp = st.data.analysis?.compare;
  const fixedCommit = st.data.fixedCommit || null;

  return (
    <div className="panel">
      <header className="phead">
        <h1 className="t-page">{h.label}</h1>
        <div className="row gap-8 wrap t-meta">
          <a href={h.issueUrl} className="mono" onClick={(e) => { e.preventDefault(); openLink(h.issueUrl); }}>{h.issueKey}</a>
          <span aria-hidden="true">·</span><span>{SEVERITY_LABEL[severity(h)]} severity</span>
          {map && <><span aria-hidden="true">·</span><span>{map.name}</span></>}
        </div>
      </header>

      <Gate h={h} rows={rows} budget={budget} closed={closed} r={verify.result} busy={verify.busy} onVerify={doVerify} onRefresh={refresh} es={es} />

      <BeforeAfter h={h} cmp={cmp} budget={budget} seen={seen} />

      <dl className="facts">
        <div><dt>Worst frame</dt><dd className="mono">{fmtMs(h.worstMs)}</dd></div>
        <div><dt>Runs affected</dt><dd className="mono">{h.runsAffected} of {h.runsVisited}</dd></div>
        <div><dt>Slow frames</dt><dd className="mono">{fmtInt(h.framesOver)}</dd></div>
        {closed && h.fixedInBuild != null && <div><dt>Fixed in build</dt><dd className="mono">{h.fixedInBuild}{fixedCommit ? ` · ${fixedCommit}` : ''}</dd></div>}
      </dl>

      {!closed && (
        <form onSubmit={save} className="fixrow">
          <label htmlFor="fixed-build">Fixed in build</label>
          <input id="fixed-build" className="input num" inputMode="numeric" pattern="[0-9]*" placeholder="e.g. 512" style={{ maxWidth: 120 }}
            value={build} onChange={(e) => setBuild(e.target.value.replace(/\D/g, ''))} aria-invalid={saveErr ? 'true' : undefined} />
          <Button type="submit" disabled={!dirty || saving}>{saving ? 'Saving…' : 'Save'}</Button>
          {!dirty && fixedCommit && <span className="t-meta mono" title="Source revision of the capture from this build">{fixedCommit}</span>}
          {saveErr && <span className="t-meta" role="alert" style={{ color: 'var(--hm-critical-text)' }}>{saveErr}</span>}
        </form>
      )}

      {map && (
        <section className="psec" aria-labelledby="mp-h">
          <h2 id="mp-h" className="sh">Location</h2>
          <div className="cropbox">
            <LevelMapSlot map={map} hotspots={[h]} points={[]} selectedId={h.id} theme={theme} basemap="osm" layer="markers" interactive={false}
              focus={focus} className="levelmap" style={{ position: 'absolute', inset: 0 }} />
          </div>
        </section>
      )}

      <TeamworkBuilds issueKey={issueKey} />

      {rows.length > 0 && (
        <details className="cap">
          <summary>Captures ({rows.length})</summary>
          <EvidenceTable rows={rows} />
        </details>
      )}

      {hasOverride && (
        <section className="psec" aria-labelledby="ovl-h">
          <h2 id="ovl-h" className="sh">Overrides</h2>
          <ul className="ovl">
            {st.data.overrides.map((o, i) => (
              <li key={i}><Lock size={14} aria-hidden="true" /><div><div>{o.reason}</div><div className="faint num">{o.by || 'Project admin'} · {new Date(o.at).toLocaleString('en-GB')}</div></div></li>
            ))}
          </ul>
        </section>
      )}

      {!closed && (
        <section className="override">
          <Button size="sm" variant="ghost" icon={Lock} aria-expanded={ovOpen} aria-controls="ov-form" onClick={() => setOvOpen(!ovOpen)}>Admin override</Button>
          {ovOpen && (
            <div id="ov-form" className="stack gap-12" style={{ marginTop: 8 }}>
              <Banner tone="warning">Closing without evidence is logged on this bug.</Banner>
              <Field label="Reason (required)" htmlFor="ov-reason" error={ov.error}>
                <textarea id="ov-reason" className="textarea" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why is it safe to close without a re-visit?" />
              </Field>
              <div className="row gap-8">
                <Button variant="danger" disabled={!reason.trim() || ov.busy} onClick={doOverride}>{ov.busy ? 'Overriding…' : 'Override gate'}</Button>
                <Button variant="ghost" onClick={() => setOvOpen(false)}>Cancel</Button>
              </div>
            </div>
          )}
        </section>
      )}
      {mock && <MockBar actions onChange={refresh} />}
    </div>
  );
}

export default function App({ mock }) {
  return <ToastProvider><Panel mock={mock} /></ToastProvider>;
}
