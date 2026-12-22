import React from 'react';
import {AbsoluteFill, Sequence, useCurrentFrame} from 'remotion';
import {Counter} from '../components/Counter';
import {Fade} from '../components/Fade';
import {HarborMap} from '../components/HarborMap';
import {Shots} from '../components/Shots';
import {SLOTS} from '../data/timing';
import {theme} from '../theme';

const Stat: React.FC<{label: string; value: number; at: number}> = ({label, value, at}) => {
  const f = useCurrentFrame();
  return (
    <div style={{opacity: f > at ? 1 : 0.15}}>
      <div style={{fontSize: 130, fontWeight: 900, color: theme.ink, lineHeight: 1}}><Counter to={value} start={at} dur={30} /></div>
      <div style={{fontSize: 38, color: theme.muted, marginTop: 8}}>{label}</div>
    </div>
  );
};

export const Beat2: React.FC = () => {
  const slot = SLOTS.beat2;
  return (
    <AbsoluteFill style={{background: theme.bg, fontFamily: theme.fontSans}}>
      <Sequence durationInFrames={slot.at + 15}>
        <Fade dur={slot.at + 15} inF={15} outF={15}>
          <AbsoluteFill>
            <div style={{position: 'absolute', left: 60, top: 80}}>
              <HarborMap width={1250} height={750} pathsAt={10} spots={{A: {appearAt: 110}, B: {appearAt: 190}, C: {appearAt: 270}}} />
            </div>
            <div style={{position: 'absolute', left: 60, top: 40, fontSize: 28, letterSpacing: 0, color: theme.hot, fontWeight: 800}}>Harbor District · 40 playtests</div>
            <div style={{position: 'absolute', left: 1380, top: 220, display: 'flex', flexDirection: 'column', gap: 70}}>
              <Stat label="hotspots" value={3} at={280} />
              <Stat label="Jira bugs, filed once each" value={3} at={310} />
            </div>
          </AbsoluteFill>
        </Fade>
      </Sequence>
      <Sequence from={slot.at} durationInFrames={slot.dur}>
        <Fade dur={slot.dur} inF={10} outF={10}>
          <Shots dur={slot.dur} shots={[{img: 'b2-settings', t: 0, click: [291, 216], zoom: [520, 250, 1.3]}, {img: 'b2-loading', t: 5, zoom: [520, 250, 1.3]}, {img: 'b2-map', t: 7.5, click: [94, 174]}, {img: 'b2-issues', t: 14, zoom: [640, 200, 1.25]}]} />
        </Fade>
      </Sequence>
    </AbsoluteFill>
  );
};
