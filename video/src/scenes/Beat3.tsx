import React from 'react';
import {AbsoluteFill, Sequence} from 'remotion';
import {Burst, Cuts, Flash, Ground, Ink, Note, Panel, SpeedLines, Stack, useStep} from '../components/Comic';
import {Fade} from '../components/Fade';
import {HarborMap} from '../components/HarborMap';
import {Shots} from '../components/Shots';
import {SLOTS} from '../data/timing';
import {theme} from '../theme';

const C = theme.comic;

const Bridge: React.FC = () => (
  <Ground bg={C.yellow} dots={theme.hot}>
    <Panel x={90} y={60} w={1740} h={560} bg={theme.map.land} rot={-1}><HarborMap width={1740} height={560} camera={{cx: 1000, cy: 600, scale: 2.2}} pathsAt={-60} spots={{A: {appearAt: 0}}} /></Panel>
    <div style={{position: 'absolute', top: 660, width: '100%', display: 'flex', justifyContent: 'center'}}><Ink size={220}>Take the bridge.</Ink></div>
  </Ground>
);

const Runs: React.FC = () => (
  <Ground bg={C.night} dots={theme.hot}>
    <div style={{position: 'absolute', left: 110, top: 60}}><Ink size={150}>It stutters in</Ink></div>
    <div style={{position: 'absolute', left: 90, top: 230}}><Ink size={440} at={12} color={theme.hot}>31</Ink></div>
    <div style={{position: 'absolute', left: 740, top: 440}}><Ink size={200} at={24}>of 40 runs.</Ink></div>
    {/* one block per playtest */}
    <svg width="1700" height="130" style={{position: 'absolute', left: 110, top: 780}}>
      {Array.from({length: 40}).map((_, i) => <Run key={i} i={i} />)}
    </svg>
  </Ground>
);

const Run: React.FC<{i: number}> = ({i}) => {
  const f = useStep();
  return f < 12 + i ? null : <rect x={i * 42 + 5} y={10} width={34} height={100} fill={i < 31 ? theme.hot : C.paper} stroke={C.ink} strokeWidth="6" />;
};

const Worst: React.FC = () => (
  <Ground bg={C.night} dots={C.violet}>
    <SpeedLines color={C.paper} />
    <Burst color={theme.hot} salt={5} />
    <Stack hit={0} gap={0}>
      <Ink size={360}>48 ms</Ink>
      <Ink size={104} at={21} color={C.yellow}>Almost three times the budget.</Ink>
    </Stack>
    <Note x={130} y={60} size={44}>Worst frame. The budget is 16.7 ms.</Note>
    <Flash at={0} />
  </Ground>
);

const OneBug: React.FC = () => (
  <Ground bg={C.cyan} dots={C.violet} dots2={C.paper}>
    <Stack gap={40}>
      <Ink size={210} color={C.yellow}>One bug.</Ink>
      <Ink size={180} at={27} rot={2}>Not ten reports.</Ink>
    </Stack>
  </Ground>
);

export const Beat3: React.FC = () => {
  const slot = SLOTS.beat3;
  return (
    <AbsoluteFill style={{background: theme.bg, fontFamily: theme.fontSans}}>
      <Cuts cuts={[[0, 2, <Bridge key="1" />], [2, 5, <Runs key="2" />], [5, 7.8, <Worst key="3" />], [7.8, slot.at / 30 + 0.4, <OneBug key="4" />]]} />
      <Sequence from={slot.at} durationInFrames={slot.dur}>
        <Fade dur={slot.dur} inF={1} outF={1}>
          <Shots dur={slot.dur} shots={[{img: 'map', t: 0, click: [1235, 354]}, {img: 'bridge', t: 5}, {img: 'bridge', t: 9, zoom: [1330, 470, 1.6]}]} />
        </Fade>
      </Sequence>
    </AbsoluteFill>
  );
};
