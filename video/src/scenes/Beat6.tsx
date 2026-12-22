import React from 'react';
import {AbsoluteFill, Sequence, useCurrentFrame} from 'remotion';
import {Fade} from '../components/Fade';
import {Shots} from '../components/Shots';
import {SLOTS, sec} from '../data/timing';
import {theme} from '../theme';
import {prog} from '../util';

type Node = {id: string; x: number; y: number; w: number; h: number; title: string; sub: string; at: number; color: string};
const NODES: Node[] = [
  {id: 'engine', x: 20, y: 470, w: 270, h: 120, title: 'Game + CI', sub: 'Unity · Unreal · Godot', at: 20, color: theme.line},
  {id: 'page', x: 380, y: 200, w: 420, h: 120, title: 'Project page', sub: 'the level map', at: 50, color: theme.line},
  {id: 'panel', x: 850, y: 200, w: 420, h: 120, title: 'Bug panel', sub: 'the measurements', at: 80, color: theme.line},
  {id: 'valid', x: 1320, y: 200, w: 460, h: 120, title: 'Workflow validator', sub: 'no proof, no Done', at: 110, color: theme.line},
  {id: 'res', x: 380, y: 360, w: 1400, h: 72, title: 'Detection and proof rules', sub: '', at: 150, color: theme.line},
  {id: 'web', x: 380, y: 470, w: 420, h: 120, title: 'Web trigger', sub: 'receives recordings', at: 190, color: theme.line},
  {id: 'cons', x: 850, y: 470, w: 420, h: 120, title: 'Async queue', sub: 'finds the hotspots', at: 230, color: theme.line},
  {id: 'sql', x: 1320, y: 470, w: 460, h: 120, title: 'Forge SQL', sub: 'stores the results', at: 270, color: theme.line},
  {id: 'twg', x: 380, y: 640, w: 680, h: 140, title: 'Teamwork Graph', sub: 'every playtest, linked to its bug', at: 310, color: theme.ink},
  {id: 'rovo', x: 1100, y: 640, w: 680, h: 140, title: 'Rovo agent and MCP tools', sub: 'answers from the measurements', at: 350, color: theme.ink},
];

const Arrow: React.FC<{x1: number; y1: number; x2: number; y2: number; at: number; color?: string}> = ({x1, y1, x2, y2, at, color = theme.line}) => {
  const f = useCurrentFrame();
  const p = prog(f, at, 20);
  return <line x1={x1} y1={y1} x2={x1 + (x2 - x1) * p} y2={y1 + (y2 - y1) * p} stroke={color} strokeWidth="5" strokeLinecap="round" />;
};

const Diagram: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: theme.bg, fontFamily: theme.fontSans}}>
      <div style={{position: 'absolute', left: 80, top: 50, fontSize: 28, letterSpacing: 0, color: theme.subtle, fontWeight: 800}}>Built on Forge</div>
      <div style={{position: 'absolute', left: 330, top: 130, width: 1500, height: 690, border: `3px dashed ${theme.line}`, borderRadius: 28, opacity: prog(f, 5, 20)}} />
      <div style={{position: 'absolute', left: 360, top: 140, fontSize: 30, color: theme.muted, fontWeight: 700, opacity: prog(f, 10, 20)}}>Runs on Atlassian</div>
      <svg width="1920" height="1080" style={{position: 'absolute', left: 0, top: 0}}>
        <Arrow x1={290} y1={530} x2={380} y2={530} at={200} color={theme.muted} />
        <Arrow x1={590} y1={320} x2={590} y2={360} at={160} />
        <Arrow x1={1060} y1={320} x2={1060} y2={360} at={165} />
        <Arrow x1={1550} y1={320} x2={1550} y2={360} at={170} />
        <Arrow x1={800} y1={530} x2={850} y2={530} at={240} />
        <Arrow x1={1270} y1={530} x2={1320} y2={530} at={280} />
        <Arrow x1={1550} y1={432} x2={1550} y2={470} at={285} />
        <Arrow x1={720} y1={590} x2={720} y2={640} at={320} />
        <Arrow x1={1440} y1={590} x2={1440} y2={640} at={360} />
      </svg>
      {NODES.map((n) => {
        const p = prog(f, n.at, 18);
        const mono = false;
        return (
          <div key={n.id} style={{position: 'absolute', left: n.x, top: n.y, width: n.w, height: n.h, opacity: p, transform: `translateY(${(1 - p) * 20}px)`, background: theme.panel, border: `3px solid ${n.color}`, borderRadius: 18, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', textAlign: 'center'}}>
            <div style={{fontSize: n.id === 'engine' ? 28 : 32, fontWeight: 800, color: theme.ink, fontFamily: mono ? theme.fontMono : theme.fontSans}}>{n.title}</div>
            {n.sub && <div style={{fontSize: n.id === 'engine' ? 22 : 28, color: theme.muted, marginTop: 6}}>{n.sub}</div>}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

export const Beat6: React.FC = () => {
  const s = SLOTS.beat6;
  const rest = sec(35) - s.dur;
  return (
    <AbsoluteFill style={{background: theme.bg}}>
      <Sequence durationInFrames={s.dur}>
        <Fade dur={s.dur} inF={10} outF={10}>
          <Shots dur={s.dur} shots={[{img: 'b6-integrations', t: 0}, {img: 'b6-integrations', t: 2, click: [94, 140], zoom: [640, 520, 1.3]}, {img: 'b6-captures', t: 7}]} />
        </Fade>
      </Sequence>
      <Sequence from={s.dur} durationInFrames={rest}><Fade dur={rest} inF={12} outF={12}><Diagram /></Fade></Sequence>
    </AbsoluteFill>
  );
};
