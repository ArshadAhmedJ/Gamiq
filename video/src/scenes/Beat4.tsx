import React from 'react';
import {AbsoluteFill, Sequence, useCurrentFrame} from 'remotion';
import {Counter} from '../components/Counter';
import {Fade} from '../components/Fade';
import {HarborMap} from '../components/HarborMap';
import {Shots} from '../components/Shots';
import {TitleCard} from '../components/TitleCard';
import {FIX_BUILD, REVISIT_FRAMES} from '../data/demo';
import {SLOTS, sec} from '../data/timing';
import {theme} from '../theme';
import {prog} from '../util';

const Pill: React.FC<{children: React.ReactNode; color?: string}> = ({children, color = theme.line}) => (
  <span style={{display: 'inline-block', margin: '0 8px', padding: '10px 26px', borderRadius: 40, border: `3px solid ${color}`, color: theme.ink, fontSize: 40, fontWeight: 700}}>{children}</span>
);

const FixCard: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{background: theme.bg, fontFamily: theme.fontSans}}>
      <div style={{position: 'absolute', left: 60, top: 140, opacity: 0.55}}>
        <HarborMap width={1000} height={800} camera={{cx: 1000, cy: 600, scale: 2.2}} pathsAt={-60} spots={{A: {appearAt: -30}}} />
      </div>
      <div style={{position: 'absolute', left: 1100, top: 300, width: 740, opacity: prog(f, 8, 20)}}>
        <div style={{fontSize: 30, letterSpacing: 0, color: theme.jira, fontWeight: 800}}>The fix</div>
        <div style={{fontSize: 120, fontWeight: 900, color: theme.ink, lineHeight: 1.05}}>Fixed in build {FIX_BUILD}</div>
        <div style={{fontSize: 44, color: theme.muted, marginTop: 24}}>…says the developer.</div>
      </div>
    </AbsoluteFill>
  );
};

const SAMPLED = 78;

const Refused: React.FC = () => (
  <TitleCard kicker="Jira workflow" title="Done transition blocked" titleSize={124} tone="hot" sub="No playtest of build 512 has been back to the bridge yet.">
    <div style={{marginTop: 50}}>
      <Pill>In Review</Pill><span style={{fontSize: 44, color: theme.hot}}>→ ✕ →</span><Pill color={theme.hot}>Done</Pill>
    </div>
  </TitleCard>
);

const Verified: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <TitleCard kicker="Build 512" title="Proven fixed" titleSize={170} tone="ok">
      <div style={{fontSize: 44, color: theme.ink, marginTop: 30}}>
        revisited <b style={{color: theme.ok}}>~<Counter to={REVISIT_FRAMES} start={20} dur={50} /></b> played frames ({SAMPLED} sampled) in build 512 · <b style={{color: theme.ok}}>0</b> over budget
      </div>
      <div style={{marginTop: 40, opacity: prog(f, 110, 15)}}><Pill color={theme.ok}>Done ✓ passes</Pill></div>
    </TitleCard>
  );
};

export const Beat4: React.FC = () => {
  const a = SLOTS.beat4a;
  const b = SLOTS.beat4b;
  const refusedAt = a.at + a.dur;
  const refusedDur = b.at - refusedAt;
  const verifiedAt = b.at + b.dur;
  const verifiedDur = sec(50) - verifiedAt;
  return (
    <AbsoluteFill style={{background: theme.bg}}>
      <Sequence durationInFrames={a.at + 10}><Fade dur={a.at + 10} inF={12} outF={10}><FixCard /></Fade></Sequence>
      <Sequence from={a.at} durationInFrames={a.dur}>
        <Fade dur={a.dur} inF={10} outF={6}>
          <Shots dur={a.dur} shots={[{img: 'b4-panel', t: 0, click: [368, 306], zoom: [600, 230, 1.35]}, {img: 'b4-typed', t: 3, click: [464, 306], zoom: [600, 230, 1.35]}, {img: 'b4-saved', t: 5.5, click: [304, 191], zoom: [600, 230, 1.35]}, {img: 'b4-refused', t: 8, zoom: [560, 190, 1.7]}]} />
        </Fade>
      </Sequence>
      <Sequence from={refusedAt} durationInFrames={refusedDur}><Fade dur={refusedDur} inF={4} outF={10}><Refused /></Fade></Sequence>
      <Sequence from={b.at} durationInFrames={b.dur}>
        <Fade dur={b.dur} inF={10} outF={10}>
          <Shots dur={b.dur} shots={[{img: 'b4-settings', t: 0, click: [462, 216], zoom: [520, 250, 1.3]}, {img: 'b4-settings-done', t: 5, zoom: [520, 250, 1.3]}, {img: 'b4-passed', t: 8, click: [304, 191], zoom: [600, 230, 1.35]}, {img: 'b4-proven', t: 13, zoom: [600, 230, 1.35]}]} />
        </Fade>
      </Sequence>
      <Sequence from={verifiedAt} durationInFrames={verifiedDur}><Fade dur={verifiedDur} inF={10} outF={15}><Verified /></Fade></Sequence>
    </AbsoluteFill>
  );
};
