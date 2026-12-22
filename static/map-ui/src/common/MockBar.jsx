import { useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { setMockTheme, mockActions } from './mockCore.js';
import { Badge, Button, IconButton } from './ui.jsx';

/** Local-only controls shown when the app runs on the in-browser mock instead of Forge. */
export function MockBar({ onChange, actions = false, inline = false }) {
  const [mode, setMode] = useState(document.documentElement.getAttribute('data-color-mode') || 'light');
  const [busy, setBusy] = useState(false);
  const toggle = () => { const m = mode === 'dark' ? 'light' : 'dark'; setMockTheme(m); setMode(m); };
  const run = async (fn) => { setBusy(true); await fn(); setBusy(false); onChange?.(); };
  return (
    <div className={inline ? 'mockbar inline' : 'mockbar'} role="group" aria-label="Local mock controls">
      <Badge tone="neutral">Mock data</Badge>
      {actions && <Button size="sm" disabled={busy} onClick={() => run(mockActions.nextCapture)}>{busy ? 'Loading…' : 'Load build 512'}</Button>}
      {actions && <Button size="sm" disabled={busy} onClick={() => run(mockActions.regressionCapture)}>Load build 519</Button>}
      {actions && <Button size="sm" disabled={busy} onClick={() => run(async () => { mockActions.reset(); })}>Reset</Button>}
      <IconButton label={`Switch to ${mode === 'dark' ? 'light' : 'dark'} theme`} icon={mode === 'dark' ? Sun : Moon} onClick={toggle} />
    </div>
  );
}
