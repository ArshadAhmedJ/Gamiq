import { useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { parseCaptureCsv, toCaptureCsv } from '@core/csv.js';
import { invoke } from '../bridge.js';
import { Banner, Button, Metric, Spinner, useToast } from '@common/ui.jsx';
import { errText, fmtInt } from '@common/format.js';

const CHUNK_BYTES = 380_000;

function chunkRows(rows) {
  const out = [];
  let cur = [], size = 0;
  for (const r of rows) {
    const n = JSON.stringify(r).length + 1;
    if (size + n > CHUNK_BYTES && cur.length) { out.push(cur); cur = []; size = 0; }
    cur.push(r); size += n;
  }
  out.push(cur);
  return out;
}

/** Parses a capture CSV in the browser, shows what it found, then sends it in chunks. */
export default function UploadCapture({ ctx, onDone }) {
  const toast = useToast();
  const input = useRef(null);
  const [over, setOver] = useState(false);
  const [parsed, setParsed] = useState(null);
  const [sending, setSending] = useState(null);
  const [fail, setFail] = useState(null);

  const readFile = async (file) => {
    setFail(null);
    if (!file) return;
    if (file.size > 60 * 1024 * 1024) { setParsed({ name: file.name, errors: ['This file is over 60 MB. Filter it with the engine hook first, or push it from CI.'] }); return; }
    const text = await file.text();
    const res = parseCaptureCsv(text, { budgetMs: ctx.map.budgetMs, sampleEvery: 30 });
    setParsed({ name: file.name, size: file.size, ...res });
  };

  const send = async () => {
    const { meta, rows } = parsed;
    const chunks = chunkRows(rows);
    const uploadId = `up_${Date.now().toString(36)}`;
    setFail(null);
    try {
      let last;
      for (let i = 0; i < chunks.length; i++) {
        setSending({ i, n: chunks.length });
        last = await invoke('ingestChunk', { uploadId, meta, rows: chunks[i], last: i === chunks.length - 1 });
        if (last && last.ok === false) { setSending(null); setFail(last.message || 'The upload was refused.'); return; }
      }
      setSending(null); setParsed(null);
      if (input.current) input.current.value = '';
      toast(`Run ${meta.runId} uploaded. Re-clustering hotspots.`);
      if (last?.jobId) ctx.watch(last.jobId); else ctx.refresh(true);
      onDone?.();
    } catch (e) { setSending(null); setFail(errText(e)); }
  };

  const downloadSample = async () => {
    const { generateNextCapture } = await import('@core/seed.js');
    const [run] = generateNextCapture();
    const blob = new Blob([toCaptureCsv({ ...run.meta, runId: 'sample_run' }, run.rows)], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'gamiq_sample_run.csv'; a.click();
    URL.revokeObjectURL(a.href);
  };

  const ok = parsed?.meta && !parsed.errors?.length;
  const overN = parsed?.rows?.filter((r) => r.over).length ?? 0;
  return (
    <div className="stack gap-16">
      <p className="subtle">One CSV per playtest run. Raw files are filtered here: only frames over budget and a 1-in-30 sample are sent.</p>
      <div className={`drop${over ? ' over' : ''}`} onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); readFile(e.dataTransfer.files[0]); }}>
        <Upload size={20} aria-hidden="true" />
        <div><strong>Drop a .csv file here</strong> <span className="subtle">or</span></div>
        <Button onClick={() => input.current?.click()} disabled={!!sending}>Choose file</Button>
        <input ref={input} type="file" accept=".csv,text/csv" className="sr-only" aria-label="Capture CSV file" onChange={(e) => readFile(e.target.files[0])} />
      </div>
      <Button size="sm" variant="ghost" icon={Download} onClick={downloadSample} style={{ alignSelf: 'flex-start' }}>Download a sample CSV</Button>
      {parsed && (
        <div className="stack gap-12">
          {parsed.errors?.length > 0 && (
            <Banner tone={ok ? 'warning' : 'critical'} title={ok ? `${parsed.errors.length} lines skipped` : `${parsed.name} can't be used`}>
              <ul className="errs">{parsed.errors.slice(0, 4).map((m) => <li key={m}>{m}</li>)}{parsed.errors.length > 4 && <li>and {parsed.errors.length - 4} more</li>}</ul>
            </Banner>
          )}
          {parsed.meta && (
            <dl className="facts">
              <Metric label="Run" value={<span className="mono" style={{ fontSize: 'var(--hm-text-md)' }}>{parsed.meta.runId}</span>} />
              <Metric label="Build" value={parsed.meta.build} />
              <Metric label="Platform" value={parsed.meta.platform} />
              <Metric label="Frames kept" value={fmtInt(parsed.rows.length)} />
              <Metric label="Over budget" value={fmtInt(overN)} unit="frames" />
            </dl>
          )}
          {fail && <Banner tone="critical" title="Upload failed">{fail}</Banner>}
          <div className="row gap-8">
            <Button variant="primary" disabled={!ok || !!sending} onClick={send}>{sending ? <><Spinner label="Uploading" /> Uploading part {sending.i + 1} of {sending.n}</> : 'Upload run'}</Button>
            <Button variant="ghost" disabled={!!sending} onClick={() => { setParsed(null); setFail(null); if (input.current) input.current.value = ''; }}>Cancel</Button>
          </div>
        </div>
      )}
    </div>
  );
}
