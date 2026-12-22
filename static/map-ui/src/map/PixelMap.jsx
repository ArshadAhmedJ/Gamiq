import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Plus, Minus, Maximize2 } from 'lucide-react';
import { worldToPixel } from '../../../../src/core/calibration.js';
import { isProven } from '../common/format.js';
import { SEVERITY_LABEL, severityOf, statusLabel } from './constants.js';
import './map.css';

const levelUrl = (map, theme) => {
  const url = theme === 'dark' ? map.imageUrl.replace(/\.svg$/, '_dark.svg') : map.imageUrl;
  return new URL(url, document.baseURI).href;
};

/**
 * Level map for a level that has no real-world geography: the level art in its own pixel space,
 * with every hotspot and capture point placed through the map calibration. Same props as LevelMap.
 */
export default function PixelMap({
  map, hotspots = [], points = [], selectedId = null, onSelect, theme = 'light', layer = 'markers',
  buildRange = null, interactive = true, focus = null, className, style,
}) {
  const wrap = useRef(null);
  const svg = useRef(null);
  const drag = useRef(null);
  const [px, setPx] = useState({ w: 900, h: 600 });
  const W = map.imageW; const H = map.imageH;
  const [ok, setOk] = useState(true);

  const spots = useMemo(() => hotspots.map((h) => ({ h, ...worldToPixel(map.cal, { x: h.cx, y: h.cy }), r: h.radius * map.cal.scale })), [hotspots, map]);
  const dots = useMemo(() => points
    .filter((p) => !buildRange || (p.build >= (buildRange.min ?? -Infinity) && p.build <= (buildRange.max ?? Infinity)))
    .map((p) => ({ ...worldToPixel(map.cal, { x: p.x, y: p.y }), over: !!p.over })), [points, map, buildRange]);

  const fitBox = useCallback(() => {
    const aspect0 = px.w / Math.max(1, px.h);
    if (!focus) {
      // the whole level, centred: the art is the context for every hotspot
      let w = Math.min(W, H * aspect0); let h = w / aspect0;
      if (spots.length) {
        // keep every hotspot (circle, marker and label) in view while still filling the canvas
        const pad = 50;
        const x0 = Math.min(...spots.map((s) => s.u - s.r)) - pad; const x1 = Math.max(...spots.map((s) => s.u + s.r)) + pad;
        const y0 = Math.min(...spots.map((s) => s.v - s.r)) - pad; const y1 = Math.max(...spots.map((s) => s.v + s.r)) + pad;
        if (x1 - x0 > w) { w = x1 - x0; h = w / aspect0; }
        if (y1 - y0 > h) { h = y1 - y0; w = h * aspect0; }
        const cx = Math.min(Math.max((x0 + x1) / 2, w / 2), Math.max(W - w / 2, w / 2));
        const cy = Math.min(Math.max((y0 + y1) / 2, h / 2), Math.max(H - h / 2, h / 2));
        return { x: cx - w / 2, y: cy - h / 2, w, h };
      }
      return { x: (W - w) / 2, y: (H - h) / 2, w, h };
    }
    const circles = [{ ...worldToPixel(map.cal, { x: focus.cx, y: focus.cy }), r: Math.max(focus.radius || 30, 25) * map.cal.scale * 2.4 }];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const c of circles) { x0 = Math.min(x0, c.u - c.r); x1 = Math.max(x1, c.u + c.r); y0 = Math.min(y0, c.v - c.r); y1 = Math.max(y1, c.v + c.r); }
    const aspect = px.w / Math.max(1, px.h);
    let w = Math.max(x1 - x0, 160); let h = Math.max(y1 - y0, 160);
    if (w / h < aspect) w = h * aspect; else h = w / aspect;
    const cx = (x0 + x1) / 2; const cy = (y0 + y1) / 2;
    // keep the marker centred and the art filling the box: near a level edge, zoom in instead of showing background
    const rPx = circles[0].r / 2.4;
    const fill = Math.min(1, Math.min(cx, W - cx) / (w / 2), Math.min(cy, H - cy) / (h / 2));
    const f = Math.max(fill, (rPx * 3) / w, 0.2);
    if (f < 1) { w *= f; h *= f; }
    return { x: cx - w / 2, y: cy - h / 2, w, h };
  }, [focus, spots, map, W, H, px.w, px.h]);

  const [box, setBox] = useState(null);
  const view = box || fitBox();
  useEffect(() => { setBox(null); }, [map.id, focus?.cx, focus?.cy]);

  useEffect(() => {
    const el = wrap.current; if (!el) return undefined;
    const ro = new ResizeObserver(() => setPx({ w: el.clientWidth || 900, h: el.clientHeight || 600 }));
    ro.observe(el); setPx({ w: el.clientWidth || 900, h: el.clientHeight || 600 });
    return () => ro.disconnect();
  }, []);

  const zoomAt = useCallback((f, fx = 0.5, fy = 0.5) => {
    setBox((b) => {
      const v = b || fitBox();
      const w = Math.min(W * 1.2, Math.max(60, v.w * f)); const h = w * (v.h / v.w);
      return { x: v.x + (v.w - w) * fx, y: v.y + (v.h - h) * fy, w, h };
    });
  }, [fitBox, W]);

  useEffect(() => {
    const el = svg.current; if (!el || !interactive) return undefined;
    const onWheel = (e) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(e.deltaY > 0 ? 1.18 : 1 / 1.18, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [interactive, zoomAt]);

  const onDown = (e) => { if (interactive) drag.current = { x: e.clientX, y: e.clientY, box: view, moved: false }; };
  const onMove = (e) => {
    const d = drag.current; if (!d) return;
    const dx = e.clientX - d.x; const dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    d.moved = true;
    const k = d.box.w / px.w;
    setBox({ ...d.box, x: d.box.x - dx * k, y: d.box.y - dy * k });
  };
  const onUp = () => { const m = drag.current?.moved; drag.current = null; if (!m) return; };
  const k = view.w / px.w; // user units per screen pixel
  const edge = (n) => `var(--hm-sev-${n}-edge)`;

  return (
    <div ref={wrap} className={['hm-map', className].filter(Boolean).join(' ')} style={style} data-theme={theme} data-basemap="level" data-interactive={interactive ? 'true' : 'false'} role="region" aria-label="Level map">
      <svg ref={svg} viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} width="100%" height="100%" style={{ position: 'absolute', inset: 0, display: 'block', cursor: interactive ? (drag.current?.moved ? 'grabbing' : 'grab') : 'default', touchAction: 'none' }}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerLeave={onUp}
        onClick={(e) => { if (e.target === svg.current || e.target.tagName === 'image') onSelect?.(null); }}>
        <defs><filter id="pm-blur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation={10} /></filter></defs>
        {ok && <image href={levelUrl(map, theme)} width={W} height={H} preserveAspectRatio="none" style={{ filter: theme === 'dark' ? 'grayscale(1) brightness(.9) contrast(1.05)' : 'grayscale(1) contrast(.95)' }} onError={() => setOk(false)} />}
        {layer !== 'markers' && (
          <g filter="url(#pm-blur)" opacity={theme === 'dark' ? 0.85 : 0.7} pointerEvents="none">
            {dots.filter((d) => d.over).map((d, i) => <circle key={i} cx={d.u} cy={d.v} r={9} fill="var(--hm-map-heat-high)" fillOpacity=".5" />)}
          </g>
        )}
        {layer !== 'heat' && spots.map(({ h, u, v, r }) => {
          const sel = h.id === selectedId; const n = severityOf(h);
          const dashed = h.status === 'not_revisited';
          const proven = isProven(h); const ok_ = proven || h.status === 'verified';
          const dot = Math.max(10 * k, 5);
          return (
            <g key={h.id} onClick={interactive ? (e) => { e.stopPropagation(); onSelect?.(sel ? null : h.id); } : undefined} style={{ cursor: interactive ? 'pointer' : 'default' }} role="button" aria-label={`${h.label}, ${SEVERITY_LABEL[n]} severity, ${statusLabel(h.status)}`}>
              <circle cx={u} cy={v} r={r} fill={`var(--hm-sev-${n})`} fillOpacity={dashed ? 0.08 : 0.24} stroke={edge(n)} strokeWidth={1.5 * k} strokeDasharray={dashed ? `${5 * k} ${4 * k}` : undefined} />
              {sel && <circle cx={u} cy={v} r={r + 4 * k} fill="none" stroke="var(--hm-map-selected)" strokeWidth={2.5 * k} />}
              <circle cx={u} cy={v} r={dot} fill={ok_ ? 'var(--hm-success)' : `var(--hm-sev-${n})`} stroke="var(--hm-map-hotspot-stroke)" strokeWidth={2 * k} />
              <text x={u} y={v} textAnchor="middle" dominantBaseline="central" fontSize={11 * k} fontWeight="600" fill={`var(--hm-sev-${n}-ink)`} style={{ pointerEvents: 'none' }}>{n}</text>
              <text x={u} y={v + r + 15 * k} textAnchor="middle" fontSize={12 * k} fontWeight="600" fill="var(--hm-text)" stroke="var(--hm-surface)" strokeWidth={3 * k} paintOrder="stroke" style={{ pointerEvents: 'none' }}>
                {h.label}<tspan x={u} dy={14 * k} fontSize={10.5 * k} fontWeight="400">{proven ? 'Proven fixed' : statusLabel(h.status)}</tspan>
              </text>
            </g>
          );
        })}
      </svg>
      {interactive && (
        <div className="hm-map__controls" role="group" aria-label="Map controls">
          <button type="button" className="hm-map__btn" onClick={() => zoomAt(1 / 1.5)} aria-label="Zoom in" title="Zoom in"><Plus size={16} strokeWidth={1.75} /></button>
          <button type="button" className="hm-map__btn" onClick={() => zoomAt(1.5)} aria-label="Zoom out" title="Zoom out"><Minus size={16} strokeWidth={1.75} /></button>
          <button type="button" className="hm-map__btn" onClick={() => setBox(null)} aria-label="Fit to level" title="Fit to level"><Maximize2 size={15} strokeWidth={1.75} /></button>
        </div>
      )}
      {interactive && map.id !== 'harbor_district' && <div className="hm-map__scale" aria-hidden="true"><span className="hm-map__scale-bar" style={{ width: Math.max(8, Math.round((100 * map.cal.scale) / k)) }} /><span className="hm-map__scale-text">{map.id === 'harbor_district' ? '100 units' : '100 m'}</span></div>}
    </div>
  );
}
