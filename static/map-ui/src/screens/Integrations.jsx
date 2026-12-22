import { useState } from 'react';
import { Eye, EyeOff, ExternalLink, RefreshCw } from 'lucide-react';
import { invoke, openLink } from '../bridge.js';
import { Badge, Button, CopyButton, ErrorState, Skeleton, useLoad, useToast } from '@common/ui.jsx';
import { Field, Select } from '@common/controls.jsx';
import { errText } from '@common/format.js';
import PageHeader from './PageHeader.jsx';

function Section({ title, sub, status, children }) {
  return (
    <section className="panel-box setsec">
      <div className="setsec-head">
        <div><h2 className="t-section">{title}</h2>{sub && <p className="t-meta">{sub}</p>}</div>
        {status}
      </div>
      <div className="setsec-body">{children}</div>
    </section>
  );
}

function JiraProject({ ctx }) {
  const { state, projects = [], refresh } = ctx;
  const toast = useToast();
  const [pick, setPick] = useState(null);
  const [saving, setSaving] = useState(false);
  const current = pick ?? state.projectKey ?? '';
  const dirty = current && current !== state.projectKey;
  const save = async () => {
    setSaving(true);
    try { await invoke('setProject', { projectKey: current }); await refresh(true); setPick(null); toast('Project saved.'); }
    catch (e) { toast(errText(e), 'critical'); }
    setSaving(false);
  };
  return (
    <Section title="Jira project"
      status={<Badge tone={state.projectKey && !dirty ? 'success' : 'warning'} dot>{state.projectKey && !dirty ? 'Connected' : 'Not set'}</Badge>}>
      <div className="row gap-12 wrap" style={{ alignItems: 'flex-end' }}>
        <Field label="Project" htmlFor="proj">
          <div style={{ width: 300 }}>
            <Select id="proj" label="Jira project" value={current} onChange={setPick} placeholder="Select a project" block
              options={projects.map((p) => ({ value: p.key, label: p.name, hint: p.key }))} />
          </div>
        </Field>
        <Button variant="primary" disabled={!dirty || saving} onClick={save}>{saving ? 'Saving…' : 'Save project'}</Button>
      </div>
      {!projects.length && <p className="hint">No Jira projects found.</p>}
    </Section>
  );
}

function Gate() {
  const { data, error, loading, reload } = useLoad(() => invoke('gateStatus'), []);
  if (loading && !data) return <Section title="Done gate"><Skeleton h={72} /></Section>;
  if (error && !data) return <Section title="Done gate"><ErrorState title="Could not check the gate" error={error} onRetry={reload} /></Section>;
  const on = data.validatorState ? data.validatorState === 'detected' : data.validatorDetected === true;
  return (
    <Section title="Done gate"
      status={<Badge tone={on ? 'success' : 'warning'} dot>{on ? 'Detected' : 'Not detected'}</Badge>}>
      {data.checkable === false && <p className="subtle">Can't be checked automatically for team-managed projects.</p>}
      {!on && (
        <ol className="steps">
          <li>Open <strong>Project settings → Workflows</strong> and edit the workflow your bugs use.</li>
          <li>Select the transition into <strong>Done</strong>, then open <strong>Validators</strong>.</li>
          <li>Add <strong>Gamiq - require re-visit evidence</strong> and publish the workflow.</li>
        </ol>
      )}
      <div className="row gap-8">
        <Button size="sm" icon={RefreshCw} onClick={reload}>Check again</Button>
        {data.helpUrl && <Button size="sm" icon={ExternalLink} onClick={() => openLink(data.helpUrl)}>Admin guide</Button>}
      </div>
    </Section>
  );
}

function Webhook() {
  const { data: info, error, loading, reload } = useLoad(() => invoke('getTriggerInfo'), []);
  const data = info;
  const [show, setShow] = useState(false);
  const [asking, setAsking] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [rotErr, setRotErr] = useState(null);
  const [rotated, setRotated] = useState(null);
  if (loading && !data) return <Section title="Build-server webhook"><Skeleton h={32} /><Skeleton h={32} /></Section>;
  if (error && !data) return <Section title="Build-server webhook"><ErrorState title="Could not load the CI endpoint" error={error} onRetry={reload} /></Section>;
  const token = rotated || data.token;
  const rotate = async () => {
    setRotating(true); setRotErr(null);
    try {
      const r = await invoke('rotateToken');
      if (!r || r.ok === false || !r.token) setRotErr((r && r.message) || 'Could not rotate the token.');
      else { setRotated(r.token); setShow(true); setAsking(false); }
    } catch (e) { setRotErr(errText(e)); }
    setRotating(false);
  };
  const tgt = `${data.url}${data.url.includes('?') ? '&' : '?'}budget_ms=33.3`;
  const curl = `base64 -w0 capture.csv | curl -sS -X POST "${tgt}" \\\n  -H "Content-Type: text/plain" \\\n  -H "X-HitchMap-Token: <YOUR_TOKEN>" \\\n  --data-binary @-`;
  const ps = `$b = [Convert]::ToBase64String([IO.File]::ReadAllBytes("capture.csv"))\nInvoke-RestMethod -Method Post -Uri "${tgt}" \`\n  -Headers @{"X-HitchMap-Token"="<YOUR_TOKEN>"} -Body $b`;
  return (
    <Section title="Build-server webhook" >
      <Field label="Web trigger URL" htmlFor="trig-url">
        <div className="row gap-8"><input id="trig-url" className="input mono" readOnly value={data.url} onFocus={(e) => e.target.select()} /><CopyButton text={data.url} what="URL" /></div>
      </Field>
      {token == null ? (
        <p className="subtle">Ask a project admin for the token.</p>
      ) : (
        <Field label="Token" htmlFor="trig-token" hint={rotated ? 'Copy it now. It is shown once.' : undefined}>
          <div className="row gap-8">
            <input id="trig-token" className="input mono" readOnly type={show ? 'text' : 'password'} value={token} onFocus={(e) => e.target.select()} />
            <Button size="sm" icon={show ? EyeOff : Eye} onClick={() => setShow(!show)} aria-pressed={show}>{show ? 'Hide' : 'Show'}</Button>
            <CopyButton text={token} what="token" />
            {!asking && <Button size="sm" onClick={() => setAsking(true)}>Rotate token</Button>}
          </div>
          {asking && (
            <div className="row gap-8 wrap" role="group" aria-label="Confirm token rotation" style={{ marginTop: 8 }}>
              <span className="subtle">Rotate the token? The old one stops working.</span>
              <Button size="sm" variant="danger" disabled={rotating} onClick={rotate}>{rotating ? 'Rotating…' : 'Rotate'}</Button>
              <Button size="sm" variant="ghost" disabled={rotating} onClick={() => setAsking(false)}>Cancel</Button>
            </div>
          )}
          {rotErr && <p className="inline-err" role="alert">{rotErr}</p>}
        </Field>
      )}
      <div className="field">
        <div className="row spread"><span className="label">Example (macOS / Linux)</span><CopyButton text={curl.replace(/\\\n\s*/g, '')} what="curl command" /></div>
        <pre className="code" tabIndex={0} aria-label="curl example">{curl}</pre>
      </div>
      <div className="field">
        <div className="row spread"><span className="label">Example (PowerShell)</span><CopyButton text={ps.replace(/ `\n\s*/g, ' ')} what="PowerShell command" /></div>
        <pre className="code" tabIndex={0} aria-label="PowerShell example">{ps}</pre>
      </div>
    </Section>
  );
}

export default function Integrations({ ctx }) {
  const { state, loading } = ctx;
  if (loading && !state) return <div className="pad stack gap-16"><Skeleton h={28} w={200} /><Skeleton h={160} /><Skeleton h={160} /></div>;
  return (
    <div className="pad narrow">
      <PageHeader title="Integrations" />
      <div className="stack gap-16">
        <JiraProject ctx={ctx} />
        <Gate />
        <Webhook />
      </div>
    </div>
  );
}
