import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { cx } from './ui.jsx';

/** Label + control + hint wrapper. Pass the control's id as `htmlFor`. */
export function Field({ label, htmlFor, hint, error, children }) {
  return (
    <div className="field">
      {label && <label htmlFor={htmlFor}>{label}</label>}
      {children}
      {hint && <p className="hint" id={htmlFor ? `${htmlFor}-hint` : undefined}>{hint}</p>}
      {error && <p className="err-text" role="alert">{error}</p>}
    </div>
  );
}

/** Keyboard listbox dropdown. options: [{ value, label, hint? }]. */
export function Select({ value, onChange, options, label, id, icon: Icon, align = 'left', size, block, disabled, placeholder = 'Select', prefix }) {
  const auto = useId();
  const uid = id || auto;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef(null);
  const list = useRef(null);
  const cur = options.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (!root.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);
  useEffect(() => {
    if (open) list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  const openList = () => { setActive(Math.max(0, options.findIndex((o) => o.value === value))); setOpen(true); };
  const pick = (o) => { onChange(o.value); setOpen(false); root.current?.querySelector('button')?.focus(); };
  const onKey = (e) => {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); openList(); }
      return;
    }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(false); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(options.length - 1, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0); }
    else if (e.key === 'End') { e.preventDefault(); setActive(options.length - 1); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(options[active]); }
    else if (e.key === 'Tab') setOpen(false);
  };

  return (
    <div className={cx('select', size === 'sm' && 'sm', block && 'block')} ref={root} onKeyDown={onKey}>
      <button type="button" id={uid} className="select-btn" role="combobox" aria-expanded={open} aria-haspopup="listbox" aria-controls={`${uid}-list`}
        aria-label={label} disabled={disabled} onClick={() => (open ? setOpen(false) : openList())}>
        {Icon && <Icon size={14} aria-hidden="true" className="select-icon" />}
        {prefix && <span className="select-prefix">{prefix}</span>}
        <span className={cx('select-value', !cur && 'ph')}>{cur ? cur.label : placeholder}</span>
        <ChevronDown size={14} aria-hidden="true" className="select-caret" />
      </button>
      {open && (
        <ul id={`${uid}-list`} className={cx('menu', align === 'right' && 'right')} role="listbox" aria-label={label} ref={list}>
          {options.map((o, i) => (
            <li key={o.value} role="option" aria-selected={o.value === value} className={cx('menu-item', i === active && 'active')}
              onMouseEnter={() => setActive(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(o)}>
              <span className="menu-label">{o.label}{o.hint && <span className="menu-hint">{o.hint}</span>}</span>
              {o.value === value && <Check size={14} aria-hidden="true" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function SearchField({ value, onChange, placeholder = 'Search', label, width, inputRef, onKeyDown, trailing }) {
  return (
    <div className="search" style={width ? { width } : undefined}>
      <Search size={14} aria-hidden="true" className="search-icon" />
      <input ref={inputRef} type="search" className="search-input" value={value} placeholder={placeholder} aria-label={label || placeholder}
        onChange={(e) => onChange(e.target.value)} onKeyDown={onKeyDown} />
      {value ? (
        <button type="button" className="search-clear" aria-label="Clear search" onClick={() => onChange('')}><X size={12} aria-hidden="true" /></button>
      ) : trailing}
    </div>
  );
}

/** Single-choice segmented control. options: [{ value, label, icon? }]. */
export function Segmented({ value, onChange, options, label, size }) {
  const onKey = (e) => {
    const i = options.findIndex((o) => o.value === value);
    const n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : null;
    if (n === null) return;
    e.preventDefault();
    const next = options[(n + options.length) % options.length];
    onChange(next.value);
    requestAnimationFrame(() => e.currentTarget.querySelector('[aria-checked="true"]')?.focus());
  };
  return (
    <div className={cx('segmented', size === 'sm' && 'sm')} role="radiogroup" aria-label={label} onKeyDown={onKey}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} tabIndex={o.value === value ? 0 : -1}
          className="seg" onClick={() => onChange(o.value)}>
          {o.icon && <o.icon size={13} aria-hidden="true" />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Underlined tab list. The caller renders the panel and links it with `panelId`. */
export function Tabs({ tabs, value, onChange, label, idPrefix = 'tab' }) {
  const onKey = (e) => {
    const i = tabs.findIndex((t) => t.value === value);
    const n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
    if (n === null) return;
    e.preventDefault();
    const next = tabs[(n + tabs.length) % tabs.length].value;
    onChange(next);
    requestAnimationFrame(() => document.getElementById(`${idPrefix}-${next}`)?.focus());
  };
  return (
    <div className="tabs" role="tablist" aria-label={label} onKeyDown={onKey}>
      {tabs.map((t) => (
        <button key={t.value} id={`${idPrefix}-${t.value}`} role="tab" type="button" className="tab" aria-selected={t.value === value}
          aria-controls={`${idPrefix}-panel`} tabIndex={t.value === value ? 0 : -1} onClick={() => onChange(t.value)}>
          {t.label}{t.count != null && <span className="tab-count num">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** Toggle chip used for filters. */
export function FilterChip({ active, onClick, children, count }) {
  return (
    <button type="button" className={cx('chip', active && 'on')} aria-pressed={active} onClick={onClick}>
      {children}{count != null && <span className="chip-count num">{count}</span>}
    </button>
  );
}

export function Switch({ checked, onChange, label }) {
  return (
    <label className="switch">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="track" aria-hidden="true" />
      <span>{label}</span>
    </label>
  );
}
