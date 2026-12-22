import React from 'react';
import {AbsoluteFill, Sequence, useCurrentFrame} from 'remotion';
import {Fade} from '../components/Fade';
import {HarborMap} from '../components/HarborMap';
import {Shots} from '../components/Shots';
import {SLOTS, sec} from '../data/timing';
import {theme} from '../theme';
import {prog} from '../util';

const Scene: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: theme.bg, fontFamily: theme.fontSans}}>
      <div style={{position: 'absolute', left: 0, top: 0}}>
        <HarborMap width={1100} height={1080} camera={{cx: 1600, cy: 820, scale: 2.2}} pathsAt={-60} spots={{C: {appearAt: -30, state: 'unvisited', showStats: true, labelAbove: true}}} />
      </div>
      <div style={{position: 'absolute', left: 1180, top: 230, width: 700, opacity: prog(f, 10, 20)}}>
        <div style={{fontSize: 30, letterSpacing: 0, color: theme.warn, fontWeight: 800}}>Tunnel exit · build 512</div>
        <div style={{fontSize: 100, fontWeight: 900, color: theme.ink, lineHeight: 1.05, marginTop: 10}}>Done transition blocked</div>
        <div style={{fontSize: 48, color: theme.warn, fontWeight: 700, marginTop: 24}}>No playtest has been back here</div>
        <div style={{fontSize: 44, color: theme.muted, marginTop: 36, opacity: prog(f, 60, 20)}}>No proof, so the bug stays open.</div>
      </div>
    </AbsoluteFill>
  );
};

export const Beat5: React.FC = () => {
  const s = SLOTS.beat5;
  const rest = sec(25) - s.dur;
  return (
    <AbsoluteFill style={{background: theme.bg}}>
      <Sequence durationInFrames={s.dur}>
        <Fade dur={s.dur} inF={10} outF={10}>
          <Shots dur={s.dur} shots={[{img: 'b5-tunnel', t: 0, click: [304, 191], zoom: [600, 230, 1.35]}, {img: 'b5-refused', t: 5, zoom: [560, 190, 1.7]}]} />
        </Fade>
      </Sequence>
      <Sequence from={s.dur} durationInFrames={rest}><Fade dur={rest} inF={12} outF={12}><Scene /></Fade></Sequence>
    </AbsoluteFill>
  );
};
