import React from 'react';
import {AbsoluteFill, Sequence} from 'remotion';
import {Balloon, Burst, Cuts, Flash, Ground, Ink, Note, Panel, SpeedLines, Stack, pop, useStep} from '../components/Comic';
import {Fade} from '../components/Fade';
import {Shots} from '../components/Shots';
import {SLOTS, sec} from '../data/timing';
import {theme} from '../theme';

const C = theme.comic;

const PARTS = ['Web trigger', 'Async queue', 'Forge SQL', 'Workflow validator', 'Teamwork Graph', 'Rovo agent'];

const Forge: React.FC = () => (
  <Ground bg={C.violet} dots={C.cyan} dots2={C.magenta}>
    <div style={{position: 'absolute', left: 110, top: 60}}>
      <Ink size={150}>Gamiq runs entirely on</Ink>
      <Ink size={215} at={18} color={C.yellow}>Atlassian Forge.</Ink>
    </div>
    {PARTS.map((t, i) => <Note key={t} x={110 + (i % 3) * 580} y={580 + Math.floor(i / 3) * 160} at={36 + i * 6} size={50} bg={C.paper} rot={i % 2 ? 2 : -2}>{t}</Note>)}
  </Ground>
);

const Arrow: React.FC<{x: number; at: number}> = ({x, at}) => {
  const s = pop(useStep(), at);
  return s ? <svg width="150" height="110" style={{position: 'absolute', left: x, top: 280, transform: `scale(${s})`}}><polygon points="5,35 80,35 80,5 145,55 80,105 80,75 5,75" fill={C.yellow} stroke={C.ink} strokeWidth="9" strokeLinejoin="round" /></svg> : null;
};

const Box: React.FC<{x: number; at: number; bg: string; a: string; b: string}> = ({x, at, bg, a, b}) => (
  <Panel x={x} y={170} w={480} h={320} at={at} bg={bg}>
    <div style={{height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center', textAlign: 'center', fontFamily: theme.fontSans, color: C.ink}}>
      <div style={{fontSize: 66, fontWeight: 900, lineHeight: 1.05, letterSpacing: -2}}>{a}</div>
      <div style={{fontSize: 38, fontWeight: 700, marginTop: 14}}>{b}</div>
    </div>
  </Panel>
);

const Graph: React.FC = () => (
  <Ground bg={C.night} dots={C.cyan}>
    <Box x={80} at={0} bg={C.paper} a="Playtest" b="build 512" />
    <Arrow x={585} at={15} />
    <Box x={720} at={21} bg={C.cyan} a="Teamwork Graph" b="every result" />
    <Arrow x={1225} at={36} />
    <Box x={1360} at={42} bg={C.paper} a="Its bug" b="in Jira" />
    <div style={{position: 'absolute', left: 110, top: 600}}>
      <Ink size={128} gap={4}>Every result goes into the</Ink>
      <Ink size={150} at={30} color={C.yellow}>Teamwork Graph.</Ink>
    </div>
  </Ground>
);

const Tested: React.FC = () => (
  <Ground bg={C.cyan} dots={C.violet} dots2={C.paper}>
    <Stack gap={30}>
      <Ink size={170}>The team sees</Ink>
      <Ink size={138} at={12} gap={4} color={C.yellow}>which builds were tested,</Ink>
      <Ink size={170} at={36}>inside Jira.</Ink>
    </Stack>
  </Ground>
);

const Ask: React.FC = () => (
  <Ground bg={C.yellow} dots={C.magenta} dots2={C.cyan}>
    <Balloon x={90} y={50} w={1180} h={380} size={105}>Rovo, is the bridge really fixed?</Balloon>
    <div style={{position: 'absolute', left: 330, top: 530}}><Ink size={150} at={45}>It answers from</Ink><Ink size={150} at={60} color={C.magenta}>the measurements.</Ink></div>
  </Ground>
);

const CloseIt: React.FC = () => (
  <Ground bg={C.magenta} dots={C.violet}>
    <Balloon x={260} y={120} w={1400} h={560} size={150}>Close a bug without proof?</Balloon>
  </Ground>
);

const No: React.FC = () => (
  <Ground bg={C.ink} dots={theme.hot}>
    <SpeedLines color={C.paper} />
    <Burst color={theme.hot} salt={13} />
    <Stack hit={0}><Ink size={520}>No.</Ink></Stack>
    <Flash at={0} />
  </Ground>
);

const Diagram: React.FC = () => (
  <Cuts cuts={[[0, 4.4, <Forge key="1" />], [4.4, 8.8, <Graph key="2" />], [8.8, 12, <Tested key="3" />], [12, 16.2, <Ask key="4" />], [16.2, 18.4, <CloseIt key="5" />], [18.4, 21, <No key="6" />]]} />
);

export const Beat6: React.FC = () => {
  const s = SLOTS.beat6;
  const rest = sec(35) - s.dur;
  return (
    <AbsoluteFill style={{background: theme.bg}}>
      <Sequence durationInFrames={s.dur}>
        <Fade dur={s.dur} inF={1} outF={1}>
          <Shots dur={s.dur} shots={[{img: 'captures', t: 0}, {img: 'bug', t: 7, zoom: [1230, 600, 1.8]}]} />
        </Fade>
      </Sequence>
      <Sequence from={s.dur} durationInFrames={rest}><Diagram /></Sequence>
    </AbsoluteFill>
  );
};
