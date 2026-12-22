import React from 'react';
import {AbsoluteFill, Freeze, Sequence, useCurrentFrame} from 'remotion';
import {GamiqDemo} from './GamiqDemo';
import {Shots} from './components/Shots';
import {Caption} from './components/Subtitles';
import {FPS} from './data/timing';
import {PARTS, SPEED, VOICE_IN, VOICE_OUT} from './data/voiced';
import {theme} from './theme';

const toFrame = (voice: number) => Math.round(((voice - VOICE_IN) / SPEED) * FPS);
export const VOICED_TOTAL = toFrame(VOICE_OUT);

/** The film cut to the recorded voice: comic scenes and Jira screens, each starting on its word. */
export const Voiced: React.FC = () => {
  const f = useCurrentFrame();
  const i = PARTS.filter((p) => f >= toFrame(p.at)).length - 1;
  const part = PARTS[i];
  const start = toFrame(part.at);
  const dur = toFrame(PARTS[i + 1]?.at ?? VOICE_OUT) - start;
  let picture: React.ReactNode;
  if (part.film) {
    const [a, b] = part.film;
    // Never run a scene past its own end: slow it down when the voice takes longer.
    const rate = Math.min(SPEED, ((b - a) * FPS) / dur);
    picture = <Freeze frame={Math.min(a * FPS + (f - start) * rate, b * FPS - 1)}><GamiqDemo showSubtitles={false} /></Freeze>;
  } else {
    picture = (
      <Sequence key={part.at} from={start} durationInFrames={dur}>
        <Shots dur={dur} shots={part.shots!.map((s) => ({...s, t: (toFrame(s.t) - start) / FPS}))} />
        {part.caption && <Caption text={part.caption} />}
        <div style={{position: 'absolute', left: 28, top: 22, fontFamily: theme.fontSans, fontWeight: 700, fontSize: 24, color: theme.comic.ink, background: theme.comic.yellow, border: `4px solid ${theme.comic.ink}`, padding: '8px 18px'}}>Live in Jira, sample playtests</div>
      </Sequence>
    );
  }
  return <AbsoluteFill style={{background: theme.bg}}>{picture}</AbsoluteFill>;
};
