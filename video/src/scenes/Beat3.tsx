import React from 'react';
import {AbsoluteFill, Sequence, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {Counter} from '../components/Counter';
import {Fade} from '../components/Fade';
import {HarborMap} from '../components/HarborMap';
import {Shots} from '../components/Shots';
import {BRIDGE_FRAMES_OVER_BUDGET} from '../data/demo';
import {SLOTS} from '../data/timing';
import {theme} from '../theme';
import {prog} from '../util';

const Card: React.FC<{at: number; children: React.ReactNode}> = ({at, children}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const s = spring({frame: f - at, fps, config: {damping: 15}});
  return <div style={{opacity: Math.min(1, s), transform: `translateX(${(1 - s) * 60}px)`, background: theme.panel, border: `2px solid ${theme.line}`, borderRadius: 20, padding: '14px 30px'}}>{children}</div>;
};

export const Beat3: React.FC = () => {
  const f = useCurrentFrame();
  const slot = SLOTS.beat3;
  const z = prog(f, 0, 90);
  const camera = {cx: 1000, cy: 600, scale: 1 + 1.3 * z};
  return (
    <AbsoluteFill style={{background: theme.bg, fontFamily: theme.fontSans}}>
      <Sequence durationInFrames={slot.at + 15}>
        <Fade dur={slot.at + 15} inF={15} outF={15}>
          <div style={{position: 'absolute', left: 0, top: 0}}>
            <HarborMap width={1100} height={1080} camera={camera} pathsAt={-60} spots={{A: {appearAt: -30}}} />
          </div>
          <div style={{position: 'absolute', left: 1180, top: 50, width: 680, display: 'flex', flexDirection: 'column', gap: 16}}>
            <div style={{fontSize: 28, letterSpacing: 0, color: theme.hot, fontWeight: 800}}>Hotspot · Bridge</div>
            <Card at={40}>
              <div style={{fontSize: 92, fontWeight: 900, color: theme.ink}}><Counter to={31} start={40} dur={45} /> <span style={{fontSize: 48, color: theme.muted}}>of 40 runs</span></div>
            </Card>
            <Card at={90}>
              <div style={{fontSize: 92, fontWeight: 900, color: theme.hot}}><Counter to={48.2} start={90} dur={45} decimals={1} /> <span style={{fontSize: 48, color: theme.muted}}>ms worst</span></div>
            </Card>
            <Card at={140}>
              <div style={{fontSize: 92, fontWeight: 900, color: theme.warn}}><Counter to={BRIDGE_FRAMES_OVER_BUDGET} start={140} dur={50} /></div>
              <div style={{fontSize: 40, color: theme.muted}}>frames over the 16.7 ms budget</div>
            </Card>
            <Card at={200}>
              <div style={{fontSize: 46, fontWeight: 800, color: theme.ink}}>One bug. Not ten reports.</div>
            </Card>
          </div>
        </Fade>
      </Sequence>
      <Sequence from={slot.at} durationInFrames={slot.dur}>
        <Fade dur={slot.dur} inF={10} outF={10}>
          <Shots dur={slot.dur} shots={[{img: 'b3-map', t: 0, click: [1111, 200]}, {img: 'b3-bridge', t: 5}, {img: 'b3-bridge', t: 9, zoom: [1000, 300, 1.6]}]} />
        </Fade>
      </Sequence>
    </AbsoluteFill>
  );
};
