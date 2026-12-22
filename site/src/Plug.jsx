import { useEffect, useRef, useState } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Bot, Cpu, Webhook, Database, LayoutDashboard, PanelRight, ShieldCheck, FileText } from 'lucide-react';
import { SplitText, Reveal, Tilt, Chip } from './ui.jsx';
import { setChapter, anchors } from './store.js';
import { world } from './engine.js';

const HOOKS = {
  Unity: { file: 'GamiqRecorder.cs', code: `void Update()
{
    float ms = Time.unscaledDeltaTime * 1000f;
    bool over = ms > budgetMs * hitchFactor;
    if (over || frames % sampleEvery == 0)
    {
        Vector3 p = transform.position;
        rows.Append(/* run, map, build, platform, t, ms, x, z, y, o|s */);
    }
    frames++;
}` },
  Unreal: { file: 'GamiqRecorder.cpp', code: `void UGamiqRecorder::TickComponent(float DeltaTime, ...)
{
    const float Ms = FApp::GetDeltaTime() * 1000.0f;
    const bool bOver = Ms > BudgetMs * HitchFactor;
    if (bOver || Frames % SampleEvery == 0)
    {
        const FVector P = GetOwner()->GetActorLocation();
        Rows += FString::Printf(/* run, map, build, platform, t, ms, x, y, z, o|s */);
    }
    ++Frames;
}` },
  Godot: { file: 'gamiq_recorder.gd', code: `func _process(delta: float) -> void:
	var ms := delta * 1000.0
	var over := ms > budget_ms * hitch_factor
	if over or _frames % sample_every == 0:
		var p := target.global_position
		_rows.append("%s,%s,%d,%s,%.1f,%.1f,%.1f,%.1f,%.1f,%s" % [
			_run_id, _map, build, platform, Time.get_ticks_msec(), ms, p.x, p.z, p.y, "o" if over else "s"])
	_frames += 1` },
};

const CSV = `run_id,map,build,platform,t_ms,frame_ms,x,y,z,kept
r_0412,harbor_district,511,pc,1033.4,11.2,120.5,-44.1,3.0,s
r_0412,harbor_district,511,pc,1066.9,47.8,212.0,10.4,6.2,o`;
const CURL = `curl -sS -X POST "$HITCHMAP_TRIGGER_URL" \\
  -H "Content-Type: text/csv" \\
  -H "X-HitchMap-Token: $HITCHMAP_TOKEN" \\
  --data-binary @gamiq_r_0412.csv`;

const NODES = [
  { icon: Cpu, t: 'Engine hook', s: 'Unity, Unreal or Godot writes one CSV per run' },
  { icon: Webhook, t: 'CI webhook', s: 'POST the CSV to a Forge web trigger' },
  { icon: Database, t: 'Forge app', s: 'DBSCAN, hotspot matching, the evidence rule' },
  { icon: LayoutDashboard, t: 'Jira project page', s: 'The level map with every hotspot' },
  { icon: PanelRight, t: 'Issue panel', s: 'Evidence per bug, with a crop of the map' },
  { icon: ShieldCheck, t: 'Done validator', s: 'Blocks Done until a later capture proves it' },
];

const INTEGRATIONS = [
  ['Jira', 'One bug per hotspot, a level-map project page, an issue panel and a Done validator.'],
  ['Forge', 'Runs on Atlassian Forge with Forge SQL. No separate service to host.'],
  ['Rovo', 'The Gamiq analyst agent answers questions from engine results. Read-only.'],
  ['Build-server webhook', 'Your build server posts each capture CSV to a Forge web trigger.'],
];

const SHOTS = [
  ['overview-dark-1440.png', 'Project page', 'Hotspots by frames over budget.'],
  ['panel-revisited-passed.png', 'Issue panel', 'Revisited · passed. Before and after, one glance.'],
  ['panel-proven-fixed.png', 'Proven fixed', 'Done goes through on evidence from build 512.'],
];

export default function Plug() {
  const sec = useRef(null);
  const [tab, setTab] = useState('Unity');
  useEffect(() => {
    const el = sec.current;
    anchors.plug = () => el.getBoundingClientRect().top + window.scrollY;
    const st = ScrollTrigger.create({ trigger: el, start: 'top 55%', end: 'bottom 45%', onToggle: (s) => s.isActive && setChapter(7) });
    return () => st.kill();
  }, []);
  const keyNav = (e) => {
    const names = Object.keys(HOOKS); const i = names.indexOf(tab);
    if (e.key === 'ArrowRight') setTab(names[(i + 1) % names.length]);
    if (e.key === 'ArrowLeft') setTab(names[(i + names.length - 1) % names.length]);
  };
  return (
    <section id="plug" ref={sec} className="plug">
      <div className="wrap">
        <SplitText text={'Your engine in.\nYour Jira out.'} className="h2 xl" />
        <p className="lede">A recorder writes the capture, CI posts it, the rest lives in Jira.</p>

        <ol className="pipe">
          {NODES.map((n, i) => (
            <Reveal as="li" key={n.t} delay={i * 0.06} className="pipe-node">
              <span className="pipe-ico"><n.icon size={18} strokeWidth={1.75} aria-hidden="true" /></span>
              <b>{n.t}</b><span>{n.s}</span>
              {i < NODES.length - 1 && <i className="pipe-wire" aria-hidden="true"><i /></i>}
            </Reveal>
          ))}
        </ol>

        <h3 className="sub-h">Unity, Unreal and Godot recorders</h3>
        <div className="code-grid">
          <Reveal className="codebox">
            <div className="codebox-head" role="tablist" aria-label="Engine hooks" onKeyDown={keyNav}>
              {Object.keys(HOOKS).map((k) => (
                <button key={k} type="button" role="tab" id={`tab-${k}`} aria-selected={tab === k} aria-controls="hook-panel" tabIndex={tab === k ? 0 : -1} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{k}</button>
              ))}
              <span className="mono dim file">{HOOKS[tab].file}</span>
            </div>
            <pre id="hook-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} tabIndex={0}><code>{HOOKS[tab].code}</code></pre>
            <p className="codebox-foot dim">Keeps every frame over budget and 1 in {world.hotspots.length ? 30 : 30} of the rest, so a long run stays small.</p>
          </Reveal>
          <Reveal className="codebox" delay={0.1}>
            <div className="codebox-head"><span className="tabish"><FileText size={14} strokeWidth={1.75} aria-hidden="true" /> capture.csv</span><span className="mono dim file">one row per kept frame</span></div>
            <pre tabIndex={0}><code>{CSV}</code></pre>
            <div className="codebox-head sub"><span className="tabish"><Webhook size={14} strokeWidth={1.75} aria-hidden="true" /> CI</span><span className="mono dim file">POST to the Forge web trigger</span></div>
            <pre tabIndex={0}><code>{CURL}</code></pre>
          </Reveal>
        </div>

        <div className="shots">
          {SHOTS.map(([f, t, d], i) => (
            <Reveal key={f} delay={i * 0.08}>
              <Tilt className="shot">
                <img src={`./shots/${f}`} alt={`Gamiq ${t.toLowerCase()} screenshot`} loading="lazy" width="900" height="562" />
                <div className="shot-cap"><b>{t}</b><span>{d}</span></div>
              </Tilt>
            </Reveal>
          ))}
        </div>
        <Reveal className="rovo">
          <span className="rovo-ico"><Bot size={18} strokeWidth={1.75} aria-hidden="true" /></span>
          <p><b>Gamiq analyst</b>, a Rovo agent integration. Ask which hotspots are open, or why one is still failing.</p>
        </Reveal>
        <h3 className="sub-h">Integrations</h3>
        <ul className="integr">
          {INTEGRATIONS.map(([t, d]) => <Reveal as="li" key={t} className="integr-card"><b>{t}</b><span>{d}</span></Reveal>)}
        </ul>
        <div className="badges">
          <Chip tone="neutral">Runs on Atlassian</Chip><Chip tone="neutral">Forge SQL</Chip><Chip tone="neutral">Workflow validator</Chip><Chip tone="neutral">Synthetic demo data</Chip>
        </div>
      </div>
    </section>
  );
}
