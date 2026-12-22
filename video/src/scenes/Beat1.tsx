import React from 'react';
import {useCurrentFrame} from 'remotion';
import {Balloon, Burst, Cuts, Flash, Ground, Ink, Note, Panel, SpeedLines, Stack} from '../components/Comic';
import {Profiler} from '../components/Profiler';
import {theme} from '../theme';

const C = theme.comic;

const TICKETS = [
  {t: 'laggy near the bridge??', x: 90, y: 60, r: -5},
  {t: 'stutters by the river idk', x: 1130, y: 40, r: 4},
  {t: 'fps tanks somewhere mid-map', x: 110, y: 810, r: 3},
  {t: 'drops around the bridge?', x: 1190, y: 820, r: -4},
];

const Testers: React.FC = () => (
  <Ground bg={C.violet} dots={C.cyan} dots2={C.magenta}>
    <SpeedLines color={C.ink} opacity={0.5} inner={620} />
    <Stack gap={30}>
      <Ink size={250}>Ten testers.</Ink>
      <Ink size={250} at={48} color={C.yellow} rot={2}>Ten tickets.</Ink>
    </Stack>
    {TICKETS.map((k, i) => <Note key={k.t} x={k.x} y={k.y} rot={k.r} at={57 + i * 9} size={42} bg={C.paper}>{k.t}</Note>)}
  </Ground>
);

const Sentence: React.FC = () => (
  <Ground bg={C.yellow} dots={C.magenta} dots2={C.cyan}>
    <div style={{position: 'absolute', left: 90, top: 60}}><Ink size={120}>One sentence:</Ink></div>
    <Balloon x={210} y={260} w={1500} h={530} at={27} size={150}>“It’s laggy, somewhere near the bridge.”</Balloon>
  </Ground>
);

const Recording: React.FC = () => {
  const f = useCurrentFrame();
  const secs = 180 + Math.floor(f / 3) * 12;
  return (
    <Ground bg={C.night} dots={C.violet}>
      <Panel x={90} y={70} w={1740} h={430} bg={theme.bg} rot={-1}><Profiler width={1740} height={430} /></Panel>
      <Note x={1290} y={440} bg={C.paper} at={6} size={48}>{Math.floor(secs / 60)}:{String(secs % 60).padStart(2, '0')} of 40:00</Note>
      <div style={{position: 'absolute', left: 90, top: 570}}>
        <Ink size={140}>An engineer digs through</Ink>
        <Ink size={140} at={24} color={C.yellow}>a forty-minute recording.</Ink>
      </div>
    </Ground>
  );
};

const Seems: React.FC = () => (
  <Ground bg={C.cyan} dots={C.violet} dots2={C.paper}>
    <Stack gap={50}>
      <Ink size={190}>A fix goes in.</Ink>
      <Ink size={190} at={39} gap={6} color={C.yellow} rot={2}>It “seems” fine.</Ink>
    </Stack>
  </Ground>
);

const Closes: React.FC = () => (
  <Ground bg={C.paper} dots={C.magenta}>
    <Panel x={300} y={110} w={1320} h={330} bg="#fff" rot={-2}>
      <div style={{padding: '34px 44px', fontFamily: theme.fontSans, color: '#172B4D'}}>
        <div style={{fontSize: 38, color: '#5E6C84'}}>QA-482 · Bug</div>
        <div style={{fontSize: 74, fontWeight: 800}}>laggy near the bridge??</div>
        <div style={{fontSize: 40, color: '#5E6C84', marginTop: 10}}>duplicates: 9 · evidence: none</div>
      </div>
    </Panel>
    <div style={{position: 'absolute', top: 580, width: '100%', display: 'flex', justifyContent: 'center'}}><Ink size={190} at={9}>The ticket closes.</Ink></div>
  </Ground>
);

const Back: React.FC = () => (
  <Ground bg={C.ink} dots={theme.hot}>
    <Cuts
      cuts={[
        [0, 1.7, <Stack key="a"><Ink size={200}>Two builds later…</Ink></Stack>],
        [1.7, 9, (
          <React.Fragment key="b">
            <SpeedLines color={C.paper} />
            <Burst color={theme.hot} salt={3} />
            <Stack hit={0} gap={0}>
              <Ink size={230} gap={3}>The stutter</Ink>
              <Ink size={300} at={9} gap={3} color={C.yellow}>is back.</Ink>
            </Stack>
            <Flash at={0} />
          </React.Fragment>
        )],
      ]}
    />
  </Ground>
);

export const Beat1: React.FC = () => (
  <Cuts cuts={[[0, 4.6, <Testers key="1" />], [4.6, 9.8, <Sentence key="2" />], [9.8, 14.4, <Recording key="3" />], [14.4, 18, <Seems key="4" />], [18, 20.4, <Closes key="5" />], [20.4, 25, <Back key="6" />]]} />
);
