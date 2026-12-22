import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle, Check, CircleAlert, CircleCheck, CircleDashed, CircleX, Clock, Copy, Equal, Info, Lock, MapPin, RotateCcw, ShieldCheck, TrendingUp, X,
} from 'lucide-react';
import { evidenceMeta, statusMeta } from './format.js';

export const cx = (...a) => a.filter(Boolean).join(' ');

const STATE_ICON = { check: Check, x: X, dashed: CircleDashed, clock: Clock, lock: Lock, alert: CircleAlert, undo: RotateCcw, equal: Equal, trend: TrendingUp, passed: CircleCheck, failing: CircleX, shield: ShieldCheck };

/** Button. variant: default | primary | ghost | danger. */
export function Button({ variant = 'default', size, icon: Icon, children, className, ...rest }) {
  return (
    <button type="button" className={cx('btn', variant !== 'default' && variant, size === 'sm' && 'sm', className)} {...rest}>
      {Icon && <Icon size={14} aria-hidden="true" />}
      {children}
    </button>
  );
}

/** Icon-only button; the label is both the accessible name and the tooltip. */
export function IconButton({ label, icon: Icon, size = 16, pressed, tip = 'bottom', className, ...rest }) {
  return (
    <Tooltip text={label} side={tip}>
      <button type="button" className={cx('icon-btn', className)} aria-label={label} aria-pressed={pressed} {...rest}>
        <Icon size={size} aria-hidden="true" />
      </button>
    </Tooltip>
  );
}

/** Tooltip on hover and focus. Positioned in a portal so it is never clipped. */
export function Tooltip({ text, side = 'bottom', children }) {
  const id = useId();
  const ref = useRef(null);
  const [pos, setPos] = useState(null);
  const timer = useRef(0);
  const show = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const r = ref.current?.getBoundingClientRect();
      if (r) setPos({ r });
    }, 350);
  };
  const hide = () => { clearTimeout(timer.current); setPos(null); };
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!pos) return undefined;
    const onKey = (e) => e.key === 'Escape' && hide();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [pos]);
  if (!text) return children;
  let style;
  if (pos) {
    const { r } = pos;
    style = side === 'right'
      ? { left: r.right + 8, top: r.top + r.height / 2, transform: 'translateY(-50%)' }
      : side === 'top'
        ? { left: r.left + r.width / 2, top: r.top - 8, transform: 'translate(-50%,-100%)' }
        : { left: r.left + r.width / 2, top: r.bottom + 8, transform: 'translateX(-50%)' };
  }
  return (
    <span ref={ref} className="tip-anchor" onMouseEnter={show} onMouseLeave={hide} onFocus={show} onBlur={hide} onMouseDown={hide} aria-describedby={pos ? id : undefined}>
      {children}
      {pos && createPortal(<span id={id} role="tooltip" className="tooltip" style={style}>{text}</span>, document.body)}
    </span>
  );
}

/** Small state label. The icon and text carry the meaning as well as the colour. */
export function Badge({ tone = 'neutral', icon, dot, children, className }) {
  const I = icon && STATE_ICON[icon];
  return (
    <span className={cx('badge', tone, className)}>
      {I ? <I size={11} strokeWidth={2.5} aria-hidden="true" /> : dot ? <span className="badge-dot" aria-hidden="true" /> : null}
      {children}
    </span>
  );
}

/** Hotspot or verdict state in the brand evidence language. */
export function StatusBadge({ status, h, meta }) {
  const m = meta || (h ? evidenceMeta(h) : statusMeta(status));
  return <Badge tone={m.tone} icon={m.icon}>{m.label}</Badge>;
}

export function Spinner({ label = 'Loading' }) {
  return <span className="spinner" role="status" aria-label={label} />;
}

const BANNER = { info: Info, warning: AlertTriangle, critical: CircleAlert, success: Check };
export function Banner({ tone = 'info', title, children, actions }) {
  const I = BANNER[tone] || Info;
  return (
    <div className={cx('banner', tone)} role={tone === 'critical' ? 'alert' : 'status'}>
      <I size={16} className="banner-icon" aria-hidden="true" />
      <div className="banner-body">
        {title && <div className="banner-title">{title}</div>}
        {children && <div className="banner-text">{children}</div>}
        {actions && <div className="row gap-8" style={{ marginTop: 8 }}>{actions}</div>}
      </div>
    </div>
  );
}

export function Empty({ title, children, action, icon: Icon = MapPin }) {
  return (
    <div className="empty">
      <span className="empty-icon"><Icon size={18} aria-hidden="true" /></span>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {action && <div className="row gap-8">{action}</div>}
    </div>
  );
}

export function ErrorState({ title = 'Could not load this view', error, onRetry }) {
  return (
    <div className="empty">
      <span className="empty-icon bad"><CircleAlert size={18} aria-hidden="true" /></span>
      <h3>{title}</h3>
      <p>{(error && (error.message || error.error)) || 'Something went wrong. Try again.'}</p>
      {onRetry && <Button size="sm" onClick={onRetry}>Try again</Button>}
    </div>
  );
}

export function Skeleton({ w = '100%', h = 14, style }) {
  return <div className="skeleton" style={{ width: w, height: h, ...style }} aria-hidden="true" />;
}

/** A number with its label. Used in strips and detail panes; no box around it. */
export function Metric({ label, value, unit, sub, tone, size }) {
  return (
    <div className={cx('metric', size === 'lg' && 'lg', tone)}>
      <div className="metric-label">{label}</div>
      <div className="metric-value num">{value}{unit && <span className="metric-unit"> {unit}</span>}</div>
      {sub && <div className="metric-sub">{sub}</div>}
    </div>
  );
}

/** Dialog with focus trap. */
function useTrap(ref, onClose) {
  useEffect(() => {
    const prev = document.activeElement;
    const node = ref.current;
    const focusables = () => node.querySelectorAll('button:not([disabled]), input:not([disabled]), textarea, select, [href], [tabindex]:not([tabindex="-1"])');
    (node.querySelector('[data-autofocus]') || focusables()[0] || node)?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); }
      if (e.key === 'Tab') {
        const f = [...focusables()];
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); prev?.focus?.(); };
  }, [onClose, ref]);
}

export function Modal({ title, children, onClose, footer, width }) {
  const ref = useRef(null);
  const id = useId();
  useTrap(ref, onClose);
  return createPortal(
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby={id} ref={ref} tabIndex={-1} style={width ? { width } : undefined}>
        <h2 id={id} className="modal-title">{title}</h2>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({ title, children, confirmLabel, busy, danger, onConfirm, onClose }) {
  return (
    <Modal title={title} onClose={() => !busy && onClose()}
      footer={(
        <>
          <Button variant="ghost" data-autofocus onClick={onClose} disabled={busy}>Cancel</Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} disabled={busy}>{busy ? 'Working…' : confirmLabel}</Button>
        </>
      )}>
      {children}
    </Modal>
  );
}

/** Side drawer for contextual panels on small screens and for record details. */
export function Drawer({ title, children, onClose, side = 'right', width = 420, footer }) {
  const ref = useRef(null);
  const id = useId();
  useTrap(ref, onClose);
  return createPortal(
    <div className="scrim drawer-scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className={cx('drawer', side)} role="dialog" aria-modal="true" aria-labelledby={id} ref={ref} tabIndex={-1} style={{ width: `min(${width}px, 100vw)` }}>
        <header className="drawer-head">
          <h2 id={id}>{title}</h2>
          <IconButton label="Close" icon={X} onClick={onClose} />
        </header>
        <div className="drawer-body">{children}</div>
        {footer && <footer className="drawer-foot">{footer}</footer>}
      </aside>
    </div>,
    document.body,
  );
}

export function CopyButton({ text, label = 'Copy', what }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); }
    catch {
      const t = document.createElement('textarea');
      t.value = text; document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); } catch { /* clipboard blocked */ }
      t.remove();
    }
    setDone(true);
    setTimeout(() => setDone(false), 1600);
  };
  return (
    <Button size="sm" onClick={copy} aria-label={`${label} ${what || ''}`.trim()} icon={done ? Check : Copy}>
      <span aria-live="polite">{done ? 'Copied' : label}</span>
    </Button>
  );
}

const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((text, tone = 'success') => {
    const id = Math.random();
    setItems((a) => [...a, { id, text, tone }]);
    setTimeout(() => setItems((a) => a.filter((t) => t.id !== id)), 5000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={cx('toast', t.tone)}>
            {t.tone === 'critical' ? <CircleAlert size={14} aria-hidden="true" /> : <Check size={14} aria-hidden="true" />}
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/** Loads data on mount and on reload(); keeps previous data while refreshing. */
export function useLoad(fn, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const seq = useRef(0);
  const reload = useCallback(async () => {
    const id = ++seq.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const data = await fn();
      if (id === seq.current) setState({ data, error: null, loading: false });
    } catch (error) {
      if (id === seq.current) setState((s) => ({ ...s, error, loading: false }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { reload(); }, [reload]);
  return { ...state, reload };
}

/** Polls getJob until done or error. */
export function useJob(invoke, onDone) {
  const [job, setJob] = useState(null);
  const timer = useRef(null);
  const done = useRef(onDone);
  done.current = onDone;
  const stop = () => clearTimeout(timer.current);
  useEffect(() => stop, []);
  const track = useCallback((jobId) => {
    stop();
    setJob({ state: 'queued', step: 'Queued', progress: 0 });
    const tick = async () => {
      try {
        const j = await invoke('getJob', { jobId });
        setJob(j);
        if (j.state === 'done' || j.state === 'error') { done.current?.(j); return; }
      } catch (e) {
        setJob({ state: 'error', step: 'Failed', progress: 0, message: e?.message });
        done.current?.({ state: 'error' });
        return;
      }
      timer.current = setTimeout(tick, 900);
    };
    tick();
  }, [invoke]);
  return { job, track, clear: () => { stop(); setJob(null); } };
}

/** Current Jira colour mode, kept in sync with the attribute Forge (or the mock) sets. */
export function useColorMode() {
  const read = () => (document.documentElement.getAttribute('data-color-mode') === 'dark' ? 'dark' : 'light');
  const [mode, setMode] = useState(read);
  useLayoutEffect(() => {
    const mo = new MutationObserver(() => setMode(read()));
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-color-mode'] });
    return () => mo.disconnect();
  }, []);
  return mode;
}

/** True while the viewport is at most `px` wide. */
export function useMaxWidth(px) {
  const q = `(max-width: ${px}px)`;
  const [m, setM] = useState(() => matchMedia(q).matches);
  useEffect(() => {
    const mq = matchMedia(q);
    const on = () => setM(mq.matches);
    mq.addEventListener('change', on);
    on();
    return () => mq.removeEventListener('change', on);
  }, [q]);
  return m;
}
