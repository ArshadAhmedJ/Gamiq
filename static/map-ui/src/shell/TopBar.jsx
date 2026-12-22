import { useEffect, useMemo, useRef, useState } from 'react';
import { Activity, Bug, Menu } from 'lucide-react';
import { IconButton, Spinner, StatusBadge } from '@common/ui.jsx';
import { MockBar } from '@common/MockBar.jsx';
import { SearchField } from '@common/controls.jsx';

/** Finds hotspots and captures by name, Jira key, run id or build. */
function QuickSearch({ ctx }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef(null);
  const input = useRef(null);
  const term = q.trim().toLowerCase();

  const results = useMemo(() => {
    if (!term) return [];
    const hs = (ctx.hotspots || [])
      .filter((h) => [h.label, h.issueKey, h.id].some((s) => s && s.toLowerCase().includes(term)))
      .map((h) => ({ kind: 'hotspot', key: h.id, label: h.label, sub: h.issueKey, h }));
    const cs = (ctx.captures || [])
      .filter((c) => c.id.toLowerCase().includes(term) || `build ${c.build}`.includes(term) || String(c.build) === term)
      .slice(0, 5)
      .map((c) => ({ kind: 'capture', key: c.id, label: c.id, sub: `Build ${c.build}`, c }));
    return [...hs, ...cs].slice(0, 8);
  }, [term, ctx.hotspots, ctx.captures]);

  useEffect(() => setActive(0), [term]);
  useEffect(() => {
    const onDown = (e) => { if (!root.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => {
      if ((e.key === '/' || (e.key === 'k' && (e.metaKey || e.ctrlKey))) && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) { e.preventDefault(); input.current?.focus(); setOpen(true); }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, []);

  const choose = (r) => {
    setOpen(false); setQ('');
    if (r.kind === 'hotspot') ctx.go('maps', { select: r.key });
    else ctx.go('captures', { capture: r.key });
  };
  const onKeyDown = (e) => {
    if (e.key === 'Escape') { setOpen(false); input.current?.blur(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(results.length - 1, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === 'Enter' && results[active]) { e.preventDefault(); choose(results[active]); }
  };

  return (
    <div className="qs" ref={root} onFocus={() => setOpen(true)}>
      <SearchField value={q} onChange={(v) => { setQ(v); setOpen(true); }} placeholder="Search hotspots, runs, builds" label="Search hotspots, captures and builds"
        inputRef={input} onKeyDown={onKeyDown} trailing={<kbd className="kbd" aria-hidden="true">/</kbd>} />
      {open && term && (
        <ul className="menu qs-menu" role="listbox" aria-label="Search results">
          {results.length === 0 && <li className="menu-item faint">No match for “{q.trim()}”</li>}
          {results.map((r, i) => (
            <li key={`${r.kind}-${r.key}`} role="option" aria-selected={i === active} className={`menu-item${i === active ? ' active' : ''}`}
              onMouseEnter={() => setActive(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(r)}>
              <span className="row gap-8" style={{ minWidth: 0 }}>
                {r.kind === 'hotspot' ? <Bug size={13} aria-hidden="true" /> : <Activity size={13} aria-hidden="true" />}
                <span>{r.label}</span><span className="menu-hint mono">{r.sub}</span>
              </span>
              {r.h && <StatusBadge h={r.h} />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function TopBar({ ctx, mock, onMenu, showMenu }) {
  const { project, map, captures = [], job, busy } = ctx;
  const latest = captures.length ? Math.max(...captures.map((c) => c.build)) : null;
  return (
    <header className="topbar">
      {showMenu && <IconButton label="Open navigation" icon={Menu} onClick={onMenu} />}
      <div className="crumbs" aria-label="Context">
        <span className="crumb-project">{project ? <>{project.name} <span className="faint mono">{project.key}</span></> : <span className="faint">No project selected</span>}</span>
        {map && <><span className="crumb-sep" aria-hidden="true">/</span><span>{map.name}</span></>}
        {latest != null && <span className="ctx-chip num" title="Latest build with a capture">Build {latest}</span>}
        {map && <span className="ctx-chip num" title="Frame budget">Budget {map.budgetMs} ms</span>}
      </div>
      <div className="grow" />
      {busy && job && (
        <div className="jobpill" role="status" aria-live="polite">
          <Spinner label="Working" /><span>{job.step}</span><span className="num faint">{Math.round((job.progress || 0) * 100)}%</span>
        </div>
      )}
      <QuickSearch ctx={ctx} />
      {mock && <MockBar inline />}
    </header>
  );
}
