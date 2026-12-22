import { Activity, Bug, LayoutDashboard, Map as MapIcon, Plug, Settings } from 'lucide-react';
import logo from '@brand/logo.svg';
import logoDark from '@brand/logo-dark.svg';
import mark from '@brand/logo-mark.svg';
import markDark from '@brand/logo-mark-dark.svg';
import { Tooltip, cx, useColorMode } from '@common/ui.jsx';

export const SCREENS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'maps', label: 'Level Maps', icon: MapIcon },
  { id: 'captures', label: 'Captures', icon: Activity },
  { id: 'issues', label: 'Issues', icon: Bug },
  { id: 'integrations', label: 'Integrations', icon: Plug },
  { id: 'settings', label: 'Settings', icon: Settings },
];

/** Left navigation. `rail` shows icons only (tooltips carry the labels). */
export default function Nav({ screen, onGo, rail, counts = {}, onItem, project }) {
  const dark = useColorMode() === 'dark';
  return (
    <nav className={cx('nav', rail && 'rail')} aria-label="Gamiq">
      <div className="nav-brand">
        {rail ? <img src={dark ? markDark : mark} alt="Gamiq" width="24" height="24" /> : <img src={dark ? logoDark : logo} alt="Gamiq" height="22" />}
      </div>
      <ul className="nav-list">
        {SCREENS.slice(0, 4).map((s) => <Item key={s.id} s={s} on={screen === s.id} rail={rail} count={counts[s.id]} onGo={(id) => { onGo(id); onItem?.(); }} />)}
      </ul>
      <div className="nav-sep" />
      <ul className="nav-list">
        {SCREENS.slice(4).map((s) => <Item key={s.id} s={s} on={screen === s.id} rail={rail} onGo={(id) => { onGo(id); onItem?.(); }} />)}
      </ul>
      <div className="grow" />
      <div className="nav-ws" title={project ? `${project.name} (${project.key})` : 'No Jira project selected'}>
        <span className="nav-ws-tile" aria-hidden="true">{(project?.key || '?').slice(0, 2)}</span>
        {!rail && <span className="nav-ws-text"><span className="nav-ws-name">{project ? project.name : 'No project'}</span><span className="nav-ws-sub mono">{project ? project.key : 'Choose in Integrations'}</span></span>}
      </div>
    </nav>
  );
}

function Item({ s, on, rail, count, onGo }) {
  const I = s.icon;
  const btn = (
    <button type="button" className={cx('nav-item', on && 'on')} aria-current={on ? 'page' : undefined} onClick={() => onGo(s.id)} aria-label={rail ? s.label : undefined}>
      <I size={16} aria-hidden="true" />
      {!rail && <span className="nav-label">{s.label}</span>}
      {!rail && count ? <span className="nav-count num">{count}</span> : null}
    </button>
  );
  return <li>{rail ? <Tooltip text={count ? `${s.label} (${count})` : s.label} side="right">{btn}</Tooltip> : btn}</li>;
}
