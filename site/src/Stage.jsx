// The pinned chapters (capture, cluster, one bug each, the Done gate): one basemap, one canvas, one scroll-driven timeline.
import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Map as GlMap, setWorkerUrl } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { Bug, Check, X, CircleDashed, Ban, GitCommitHorizontal } from 'lucide-react';
import { buildStyle } from '@map/style.js';
import { BASEMAP_META } from '@map/basemapMeta.js';
import { worldToLngLat, lngLatToWorld } from '@map/geo.js';
import { severityOf, SEVERITY_LABEL, BRAND } from '@map/constants.js';
import { world } from './engine.js';
import { brief } from './ui.jsx';
import { reducedMotion, clamp, smooth, lerp } from './motion.js';
import { setChapter, anchors } from './store.js';

gsap.registerPlugin(ScrollTrigger);
setWorkerUrl(new URL(workerUrl, document.baseURI).href);

const C = { text: '#F4F5F6', muted: '#B7BDC5', ink: '#0B0D10', crit: '#E45B55', warn: '#E8A23A', ok: '#36A879', path: '183,189,197' };
const SEV = BRAND.dark.sev;
const fmt = (v, d = 0) => v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const H = world.hotspots.map((h) => ({ ...h, sev: severityOf(h) }));
const STATUS = { verified: 'Proven fixed', still_bad: 'Still failing', not_revisited: 'Not revisited' };
const statusOf = (h) => h.after.state;
const LEN = '820svh';

// scroll position (0..1 over the pinned section) where each chapter starts
export const STAGE_P = { capture: 0, cluster: 0.22, issues: 0.49, gate: 0.7 };
const STATIC_P = { capture: 0.172, cluster: 0.44, issues: 0.665, gate: 0.775, verdict: 0.99 };
export const STATIC_STAGES = [['capture', STATIC_P.capture, 2], ['cluster', STATIC_P.cluster, 3], ['issues', STATIC_P.issues, 4], ['gate', STATIC_P.gate, 5], ['verdict', STATIC_P.verdict, 5]];

function stageStyle() {
  const empty = { type: 'FeatureCollection', features: [] };
  const s = buildStyle('dark', {
    basemap: 'osm', layer: 'markers', clusters: false, selectedId: null, buildRange: null, lat: 51.91,
    data: { hotspots: empty, points: empty, landmarks: empty }, levelUrl: '', levelCoords: [[0, 0], [0, 0], [0, 0], [0, 0]],
  });
  s.layers = s.layers.filter((l) => l.type === 'background' || l.source === 'osm');
  s.sources = { osm: s.sources.osm };
  return s;
}

/* ---------- declarative bits the loop drives ---------- */
const T = ({ v, a, b, d = 0, suffix = '' }) => <span className="tnum" data-tick data-v={v} data-a={a} data-b={b} data-d={d} data-suf={suffix}>{fmt(v, d)}{suffix}</span>;
const R = ({ a, b, children, className = '', as: Tag = 'div', lift = 14, ...rest }) => <Tag className={className} data-in={a} data-out={b} data-lift={lift} {...rest}>{children}</Tag>;

function Scenes() {
  const bridge = H[0];
  return (
    <div className="scenes">
      <R a={-1} b={0.2} className="scene" id="capture">
        <h2>Every frame carries a position.</h2>
        <p className="lede">Each kept frame has a time, a frame time and a position. {world.runs} synthetic runs, builds 500 to 511.</p>
        <dl className="stats">
          <div><dt>Runs</dt><dd><T v={world.runs} a={0.01} b={0.17} /></dd></div>
          <div><dt>Frames kept</dt><dd><T v={world.framesKept} a={0.01} b={0.17} /></dd></div>
          <div><dt>Budget</dt><dd>{world.budgetMs} ms</dd></div>
        </dl>
      </R>

      <R a={0.22} b={0.47} className="scene" id="cluster">
        <h2>Slow frames pile up in the same places.</h2>
        <p className="lede"><T v={world.framesOver} a={0.24} b={0.34} /> frames over {world.budgetMs} ms, grouped by position. One-off spikes stay noise.</p>
        <div className="hrows">
          {H.map((h, i) => (
            <R key={h.id} a={0.27 + i * 0.03} b={9} className="hrow" lift={10}>
              <span className="hrow-name"><i className="sevdot" style={{ background: SEV[h.sev] }} aria-hidden="true" /><b>{h.label}</b><span className="sevword">{SEVERITY_LABEL[h.sev]}</span></span>
              <span className="hrow-nums">
                <span><T v={h.runsAffected} a={0.28 + i * 0.03} b={0.4} /> / {h.runsVisited} runs</span>
                <span><T v={h.worstMs} a={0.28 + i * 0.03} b={0.4} d={1} suffix=" ms" /> worst</span>
                <span><T v={h.framesOver} a={0.28 + i * 0.03} b={0.4} /> frames over</span>
              </span>
            </R>
          ))}
        </div>
      </R>

      <R a={0.49} b={0.69} className="scene" id="issues">
        <h2>One hotspot, one Jira bug.</h2>
        <div className="cards">
          {H.map((h, i) => (
            <R key={h.id} a={0.5 + i * 0.035} b={9} className="icard" lift={18}>
              <div className="icard-top"><Bug size={14} strokeWidth={1.75} aria-hidden="true" /><span className="mono key">{h.issueKey}</span><span className="chip chip-neutral">Open</span></div>
              <b className="icard-title">{h.label}: frames over {world.budgetMs} ms</b>
              <span className="icard-meta">Harbor District · builds {h.firstBuild}–{h.lastBadBuild} · {h.runsAffected} of {h.runsVisited} runs · worst {fmt(h.worstMs, 1)} ms</span>
            </R>
          ))}
        </div>
        <R a={0.62} b={9} className="dedupe" lift={8}>
          <GitCommitHorizontal size={14} strokeWidth={1.75} aria-hidden="true" />
          <span>Build {world.nextBuild} re-clustered against these bugs: <b className="tnum">{world.dedupe.matched}</b> matched, <b className="tnum">{world.dedupe.created}</b> new issues filed.</span>
        </R>
      </R>

      <R a={0.7} b={0.8} className="scene" id="gate">
        <h2>A fix is a claim until a capture proves it.</h2>
        <div className="trans">
          <span className="mono key">{bridge.issueKey}</span><span>{bridge.label}</span>
          <span className="chip chip-neutral">Fixed in build {world.fixedBuild}</span>
          <span className="trans-arrow">Move to <b>Done</b></span>
        </div>
        <R a={0.735} b={9} className="banner banner-crit" lift={8}>
          <Ban size={16} strokeWidth={1.75} aria-hidden="true" />
          <div><b>Done transition blocked</b><span>{bridge.before.message}</span></div>
        </R>
      </R>

      <R a={0.8} b={0.875} className="scene" id="build">
        <h2>The bridge gets walked again.</h2>
        <p className="lede">Two new runs. Only frames inside the hotspot count.</p>
        <dl className="stats">
          <div><dt>Frames re-visited</dt><dd>~<T v={bridge.after.perCapture[0].estFramesInside} a={0.81} b={0.865} /></dd></div>
          <div><dt>Over budget</dt><dd><T v={0} a={0.81} b={0.865} /></dd></div>
          <div><dt>Needed</dt><dd>60 sampled</dd></div>
        </dl>
      </R>

      <R a={0.875} b={9} className="scene" id="verdict">
        <h2>3 hotspots. Three different answers.</h2>
        <ul className="verdicts">
          {H.map((h, i) => {
            const st = statusOf(h);
            const Icon = st === 'verified' ? Check : st === 'still_bad' ? X : CircleDashed;
            return (
              <R as="li" key={h.id} a={0.885 + i * 0.03} b={9} className={`verdict v-${st}`} lift={10}>
                <span className="v-head"><Icon size={14} strokeWidth={2} aria-hidden="true" /><b>{h.label}</b><span className="mono key">{h.issueKey}</span><span className="v-status">{STATUS[st]}</span></span>
                <span className="v-msg">{brief(h.after.message)}</span>
              </R>
            );
          })}
        </ul>
      </R>
    </div>
  );
}

/* ---------- component ---------- */
export default function Stage({ fixedP = null, chapter = 2, sectionId }) {
  const secRef = useRef(null);
  const rootRef = useRef(null);
  const mapEl = useRef(null);
  const cvRef = useRef(null);
  const dimRef = useRef(null);
  const readRef = useRef(null);
  const isFixed = fixedP != null;

  useEffect(() => {
    const root = rootRef.current;
    const sec = secRef.current;
    const ctx = cvRef.current.getContext('2d');
    const dctx = dimRef.current.getContext('2d');
    const fine = window.matchMedia('(pointer: fine)').matches;
    const map = new GlMap({
      container: mapEl.current, style: stageStyle(), center: worldToLngLat(500, 300), zoom: 14.2, minZoom: 10, maxZoom: 18.5,
      interactive: false, attributionControl: false, fadeDuration: 0, renderWorldCopies: false, canvasContextAttributes: { antialias: true },
    });
    if (import.meta.env?.DEV) (window.__siteMaps = window.__siteMaps || []).push(map);
    const ST = { target: fixedP ?? 0, cur: fixedP ?? 0, drawn: -1, dirty: true, active: isFixed, W: 0, H: 0, dpr: 1, ppu: 1, ptr: { x: 0, y: 0, on: false, s: 0 } };
    let G = null; // projected geometry

    const els = {
      show: [...root.querySelectorAll('[data-in]')].map((el) => ({ el, a: +el.dataset.in, b: +el.dataset.out, lift: +el.dataset.lift || 14, v: -1 })),
      tick: [...root.querySelectorAll('[data-tick]')].map((el) => ({ el, v: +el.dataset.v, a: +el.dataset.a, b: +el.dataset.b, d: +el.dataset.d, suf: el.dataset.suf || '', t: '' })),
    };

    const scenesEl = root.querySelector('.scenes');
    const sceneEls = [...root.querySelectorAll('.scenes > .scene')];
    let sceneH = [];
    let curScene = -1;
    const measureScenes = () => { const cs = getComputedStyle(scenesEl); const pad = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom); sceneH = sceneEls.map((e) => e.offsetHeight + pad); curScene = -1; };

    const P = (x, y) => { const [lng, lat] = worldToLngLat(x, y); const q = map.project([lng, lat]); return [q.x, q.y]; };
    const mobile = () => ST.W < 820;

    function project() {
      const pathOf = (r) => { const n = r.pts.length; const sx = new Float32Array(n); const sy = new Float32Array(n); const over = []; r.pts.forEach((p, i) => { const q = P(p[0], p[1]); sx[i] = q[0]; sy[i] = q[1]; if (p[2]) over.push(i); }); return { n, sx, sy, over, build: r.build, pts: r.pts }; };
      const [x0, y0] = P(500, 300); const [x1] = P(600, 300);
      ST.ppu = (x1 - x0) / 100;
      const hs = H.map((h) => { const [x, y] = P(h.cx, h.cy); return { ...h, x, y, r: Math.max(h.radius * ST.ppu, 12) }; });
      G = {
        runs: world.paths.map(pathOf), next: world.nextPaths.map(pathOf), hs,
        over: world.overPoints.map((o) => { const [x, y] = P(o.x, o.y); return { ...o, sx: x, sy: y }; }),
      };
    }

    function fit() {
      const corners = [[0, 0], [1000, 0], [1000, 600], [0, 600]].map(([x, y]) => worldToLngLat(x, y));
      const lngs = corners.map((c) => c[0]); const lats = corners.map((c) => c[1]);
      const padding = mobile()
        ? { top: 64, bottom: Math.round(ST.H * 0.44), left: 14, right: 14 }
        : { top: 84, bottom: 70, left: Math.round(Math.min(480, ST.W * 0.34)) + 30, right: 84 };
      map.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding, duration: 0, maxZoom: 16 });
    }

    function layout() {
      const r = root.getBoundingClientRect();
      ST.W = Math.max(1, Math.round(r.width)); ST.H = Math.max(1, Math.round(r.height));
      ST.dpr = Math.min(window.devicePixelRatio || 1, 2);
      for (const c of [cvRef.current, dimRef.current]) { c.width = ST.W * ST.dpr; c.height = ST.H * ST.dpr; }
      measureScenes(); map.resize(); fit(); project();
      ST.dirty = true;
    }

    /* ---------- drawing ---------- */
    const halo = (text, x, y, align = 'center') => { ctx.textAlign = align; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(11,13,16,.92)'; ctx.strokeText(text, x, y); ctx.fillStyle = C.text; ctx.fillText(text, x, y); };

    function draw(p) {
      const { W, H: Hh, dpr } = ST;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, Hh);
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';

      // 1. player paths draw in run by run
      const fade = smooth(p, 0.22, 0.34);
      const pathA = lerp(0.34, 0.16, fade);
      ctx.beginPath();
      const heads = [];
      G.runs.forEach((r, i) => {
        const f = clamp((p - 0.01 - i * 0.0035) / 0.07);
        const n = Math.floor(f * (r.n - 1));
        heads.push([f, n]);
        if (n < 1) return;
        ctx.moveTo(r.sx[0], r.sy[0]);
        for (let k = 1; k <= n; k++) ctx.lineTo(r.sx[k], r.sy[k]);
      });
      ctx.strokeStyle = `rgba(${C.path},${pathA})`; ctx.lineWidth = 1; ctx.stroke();
      if (p < 0.24) {
        ctx.fillStyle = C.text;
        G.runs.forEach((r, i) => { const [f, n] = heads[i]; if (f > 0 && f < 1) { ctx.beginPath(); ctx.arc(r.sx[n], r.sy[n], 2, 0, 6.283); ctx.fill(); } });
      }

      // hotspot areas sit under the frames
      const e2 = smooth(p, 0.32, 0.42);
      const e3 = smooth(p, 0.875, 0.93);
      const colOf = (h) => { const st = e3 > 0 ? statusOf(h) : 'open'; return [st, st === 'verified' ? C.ok : st === 'still_bad' ? C.crit : st === 'not_revisited' ? C.warn : C.text]; };
      if (e2 > 0) for (const h of G.hs) {
        const [st, col] = colOf(h);
        ctx.save(); ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, 6.283); ctx.globalAlpha = 0.16 * e2; ctx.fillStyle = e3 > 0 ? col : SEV[h.sev]; ctx.fill(); ctx.globalAlpha = 1;
        ctx.beginPath(); ctx.arc(h.x, h.y, h.r, -Math.PI / 2, -Math.PI / 2 + 6.283 * e2); ctx.lineWidth = 2; ctx.strokeStyle = col;
        if (st === 'not_revisited') ctx.setLineDash([5, 4]);
        ctx.stroke(); ctx.restore();
      }

      // 2. slow frames rain onto the map, then DBSCAN pulls them into their clusters
      const e1 = smooth(p, 0.24, 0.37);
      for (const o of G.over) {
        const [f, n] = heads[o.run];
        const a = clamp((f * (G.runs[o.run].n - 1) - o.idx) / 8);
        if (a <= 0) continue;
        const clustered = o.cluster >= 0;
        let x = o.sx; let y = o.sy - (1 - a) * 30; let al = a; let rad = 2.4;
        if (clustered) {
          const h = G.hs[o.cluster];
          x = lerp(x, h.x + (x - h.x) * 0.8, e1); y = lerp(y, h.y + (y - h.y) * 0.8, e1);
          rad = lerp(2.4, 3.2, e1);
          ctx.fillStyle = e1 > 0.35 ? SEV[h.sev] : C.crit;
        } else {
          al *= 1 - 0.82 * e1; rad = lerp(2.4, 1.8, e1);
          ctx.fillStyle = e1 > 0.35 ? C.muted : C.crit;
        }
        ctx.globalAlpha = al; ctx.beginPath(); ctx.arc(x, y, rad, 0, 6.283); ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 3. build 512 re-walks the level
      const g = smooth(p, 0.8, 0.875);
      if (g > 0) {
        ctx.lineWidth = 2; ctx.strokeStyle = C.ok;
        G.next.forEach((r, i) => {
          const n = Math.floor(clamp(g * 1.05 - i * 0.04) * (r.n - 1));
          if (n < 1) return;
          ctx.beginPath(); ctx.moveTo(r.sx[0], r.sy[0]);
          for (let k = 1; k <= n; k++) ctx.lineTo(r.sx[k], r.sy[k]);
          ctx.stroke();
          for (const idx of r.over) { if (idx > n) break; ctx.fillStyle = C.crit; ctx.beginPath(); ctx.arc(r.sx[idx], r.sy[idx], 3.2, 0, 6.283); ctx.fill(); }
          if (g < 1) { ctx.fillStyle = C.text; ctx.beginPath(); ctx.arc(r.sx[n], r.sy[n], 2.6, 0, 6.283); ctx.fill(); }
        });
      }

      // 4. hotspots: ring, dot, name, bug key, verdict
      const keyA = smooth(p, 0.5, 0.56);
      ctx.textBaseline = 'alphabetic';
      for (const h of G.hs) {
        if (e2 <= 0) break;
        const [st, col] = colOf(h);
        ctx.save();
        const dr = 4.5 * e2;
        ctx.beginPath(); ctx.arc(h.x, h.y, dr, 0, 6.283); ctx.fillStyle = SEV[h.sev]; ctx.fill();
        ctx.lineWidth = 1.5; ctx.strokeStyle = C.ink; ctx.stroke();
        ctx.globalAlpha = e2; ctx.textAlign = 'center';
        ctx.font = '600 13px "Geist", sans-serif';
        halo(h.label, h.x, h.y + h.r + 18);
        if (keyA > 0) { ctx.globalAlpha = keyA; ctx.font = '500 11px "Geist Mono", monospace'; halo(h.issueKey, h.x, h.y - h.r - 9); }
        if (e3 > 0) {
          ctx.globalAlpha = e3; ctx.font = '600 12px "Geist", sans-serif';
          const label = STATUS[st]; const tw = ctx.measureText(label).width; const gx = h.x - tw / 2 - 11; const gy = h.y + h.r + 36;
          ctx.textAlign = 'left'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(11,13,16,.92)'; ctx.strokeText(label, gx + 18, gy); ctx.fillStyle = col; ctx.fillText(label, gx + 18, gy);
          ctx.lineWidth = 2; ctx.strokeStyle = col; ctx.beginPath();
          if (st === 'verified') { ctx.moveTo(gx + 1, gy - 4); ctx.lineTo(gx + 5, gy); ctx.lineTo(gx + 12, gy - 9); }
          else if (st === 'still_bad') { ctx.moveTo(gx + 2, gy - 9); ctx.lineTo(gx + 11, gy); ctx.moveTo(gx + 11, gy - 9); ctx.lineTo(gx + 2, gy); }
          else { ctx.setLineDash([2.5, 2.5]); ctx.arc(gx + 6.5, gy - 4.5, 5.5, 0, 6.283); }
          ctx.stroke(); ctx.setLineDash([]);
        }
        ctx.restore();
      }
      // one ping when the bridge is proven
      const ping = clamp((p - 0.9) / 0.07);
      if (ping > 0 && ping < 1) { const h = G.hs[0]; ctx.globalAlpha = 1 - ping; ctx.strokeStyle = C.ok; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(h.x, h.y, h.r + ping * h.r * 1.6, 0, 6.283); ctx.stroke(); ctx.globalAlpha = 1; }
    }

    function drawDim() {
      const { W, H: Hh, dpr, ptr } = ST;
      dctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      dctx.clearRect(0, 0, W, Hh);
      if (ptr.s < 0.01) return;
      dctx.globalCompositeOperation = 'source-over';
      dctx.fillStyle = `rgba(11,13,16,${0.5 * ptr.s})`; dctx.fillRect(0, 0, W, Hh);
      dctx.globalCompositeOperation = 'destination-out';
      const R = 150; const gr = dctx.createRadialGradient(ptr.x, ptr.y, R * 0.55, ptr.x, ptr.y, R);
      gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      dctx.fillStyle = gr; dctx.beginPath(); dctx.arc(ptr.x, ptr.y, R, 0, 6.283); dctx.fill();
      dctx.globalCompositeOperation = 'source-over';
      dctx.strokeStyle = `rgba(244,245,246,${0.55 * ptr.s})`; dctx.lineWidth = 1;
      dctx.beginPath(); dctx.arc(ptr.x, ptr.y, 16, 0, 6.283); dctx.moveTo(ptr.x - 24, ptr.y); dctx.lineTo(ptr.x - 10, ptr.y); dctx.moveTo(ptr.x + 10, ptr.y); dctx.lineTo(ptr.x + 24, ptr.y); dctx.moveTo(ptr.x, ptr.y - 24); dctx.lineTo(ptr.x, ptr.y - 10); dctx.moveTo(ptr.x, ptr.y + 10); dctx.lineTo(ptr.x, ptr.y + 24); dctx.stroke();
    }

    function readout() {
      const el = readRef.current; if (!el) return;
      const { ptr } = ST;
      if (!ptr.on) { el.style.opacity = 0; return; }
      const ll = map.unproject([ptr.x, ptr.y]); const w = lngLatToWorld(ll.lng, ll.lat);
      let line2 = 'world units, not GPS';
      const inside = G.hs.find((h) => Math.hypot(h.x - ptr.x, h.y - ptr.y) <= h.r);
      let best = null; let bd = 22 * 22;
      for (const o of G.over) { const d = (o.sx - ptr.x) ** 2 + (o.sy - ptr.y) ** 2; if (d < bd) { bd = d; best = o; } }
      if (best && ST.cur > 0.05) line2 = `slow frame ${fmt(best.ms, 1)} ms`;
      else if (inside && ST.cur > 0.34) line2 = `inside ${inside.label}`;
      el.firstChild.textContent = `x ${fmt(w.x, 0)}  y ${fmt(w.y, 0)}`; el.lastChild.textContent = line2; el.style.opacity = 1;
      el.style.transform = `translate(${Math.min(ST.W - 170, ptr.x + 18)}px, ${Math.min(ST.H - 60, ptr.y + 18)}px)`;
    }

    /* ---------- declarative DOM: reveal windows and tickers ---------- */
    function applyDom(p) {
      for (const s of els.show) {
        const fw = 0.022;
        const o = smooth(p, s.a, s.a + fw) * (1 - smooth(p, s.b - fw, s.b));
        const q = Math.round(o * 100) / 100;
        if (q === s.v) continue;
        s.v = q;
        s.el.style.opacity = q;
        s.el.style.visibility = q < 0.02 ? 'hidden' : 'visible';
        const out = smooth(p, s.b - fw, s.b); const inn = smooth(p, s.a, s.a + fw);
        s.el.style.transform = `translate3d(0, ${(1 - inn) * s.lift - out * 10}px, 0)`;
      }
      let best = 0; let bo = -1;
      sceneEls.forEach((e, i) => { const o = parseFloat(e.style.opacity || 0); if (o > bo) { bo = o; best = i; } });
      if (best !== curScene && sceneH[best]) { curScene = best; scenesEl.style.height = `${sceneH[best]}px`; }
      for (const t of els.tick) {
        const k = 1 - (1 - clamp((p - t.a) / (t.b - t.a))) ** 3;
        const txt = `${fmt(t.v * k, t.d)}${t.suf}`;
        if (txt !== t.t) { t.t = txt; t.el.textContent = txt; }
      }
    }

    let trig;
    let lastT = 0;
    const tick = (_t, dtMs) => {
      if (!ST.active) return;
      if (!isFixed) ST.cur += (ST.target - ST.cur) * (1 - Math.exp(-(dtMs / 1000) * 9));
      const ptrGoal = ST.ptr.on && fine ? 1 : 0;
      const ps = ST.ptr.s + (ptrGoal - ST.ptr.s) * (1 - Math.exp(-(dtMs / 1000) * 12));
      const ptrMoved = Math.abs(ps - ST.ptr.s) > 0.002 || (ST.ptr.on && ST.ptr.dirty);
      ST.ptr.s = ps;
      if (!G) return;
      if (Math.abs(ST.cur - ST.drawn) > 1e-5 || ST.dirty) { draw(ST.cur); applyDom(ST.cur); ST.drawn = ST.cur; ST.dirty = false; }
      if (!isFixed && trig?.isActive) { const c = ST.cur; setChapter(c < 0.21 ? 2 : c < 0.48 ? 3 : c < 0.7 ? 4 : 5); }
      if (ptrMoved) { drawDim(); readout(); ST.ptr.dirty = false; }
      lastT = _t;
    };
    gsap.ticker.add(tick);

    /* ---------- wiring ---------- */
    const ro = new ResizeObserver(() => layout());
    ro.observe(root);
    map.on('load', () => { layout(); map.triggerRepaint(); });
    map.on('idle', () => { ST.dirty = true; });
    const repaints = [600, 1600, 3200].map((ms) => setTimeout(() => map.triggerRepaint(), ms));
    layout();
    document.fonts?.ready.then(() => { measureScenes(); ST.dirty = true; });

    const io = new IntersectionObserver(([e]) => { ST.active = isFixed ? true : e.isIntersecting; if (e.isIntersecting) { ST.dirty = true; map.triggerRepaint(); } }, { rootMargin: '200px 0px' });
    io.observe(root);

    const onMove = (e) => { if (!fine) return; const r = root.getBoundingClientRect(); ST.ptr.x = e.clientX - r.left; ST.ptr.y = e.clientY - r.top; ST.ptr.on = true; ST.ptr.dirty = true; };
    const onLeave = () => { ST.ptr.on = false; ST.ptr.dirty = true; };
    root.addEventListener('pointermove', onMove); root.addEventListener('pointerleave', onLeave);

    if (!isFixed) {
      trig = ScrollTrigger.create({ trigger: sec, start: 'top top', end: 'bottom bottom', onUpdate: (self) => { ST.target = self.progress; } });
      for (const [k, v] of Object.entries(STAGE_P)) {
        anchors[k] = () => { const top = sec.getBoundingClientRect().top + window.scrollY; return top + v * (sec.offsetHeight - window.innerHeight) + 2; };
      }
    } else {
      trig = ScrollTrigger.create({ trigger: sec, start: 'top 60%', end: 'bottom 40%', onToggle: (self) => { if (self.isActive) setChapter(chapter); } });
      if (sectionId) anchors[sectionId] = () => sec.getBoundingClientRect().top + window.scrollY;
    }

    return () => {
      gsap.ticker.remove(tick); ro.disconnect(); io.disconnect(); trig.kill();
      root.removeEventListener('pointermove', onMove); root.removeEventListener('pointerleave', onLeave);
      repaints.forEach(clearTimeout); map.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section ref={secRef} className={`stage-sec ${isFixed ? 'is-static' : ''}`} style={isFixed ? undefined : { height: LEN }} data-stage>
      <div ref={rootRef} className="stage" role="group" aria-label="Harbor District map: synthetic playtest data run through the Gamiq engine">
        <div ref={mapEl} className="stage-map" />
        <canvas ref={dimRef} className="stage-cv stage-dim" aria-hidden="true" />
        <canvas ref={cvRef} className="stage-cv" aria-hidden="true" />
        <Scenes />
        <div ref={readRef} className="readout mono" aria-hidden="true"><span /><span /></div>
        <div className="legend" aria-hidden="true">
          <span><i className="lg-path" />Player path</span>
          <span><i className="lg-dot" />Frame over {world.budgetMs} ms</span>
          <span><i className="lg-ring" />Hotspot</span>
        </div>
        <div className="attrib">
          <span>{BASEMAP_META.caption.replace('Basemap: ', 'Basemap: ')} Synthetic data.</span>
          <span dangerouslySetInnerHTML={{ __html: BASEMAP_META.attribution }} />
        </div>
      </div>
    </section>
  );
}
