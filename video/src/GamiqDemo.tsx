import React, {useEffect, useState} from 'react';
import {AbsoluteFill, Html5Audio, Sequence, continueRender, delayRender, staticFile} from 'remotion';
import {Subtitles} from './components/Subtitles';
import {BEATS} from './data/timing';
import {Beat1} from './scenes/Beat1';
import {Beat2} from './scenes/Beat2';
import {Beat3} from './scenes/Beat3';
import {Beat4} from './scenes/Beat4';
import {BeatProof} from './scenes/BeatProof';
import {Beat5} from './scenes/Beat5';
import {Beat6} from './scenes/Beat6';
import {Beat7} from './scenes/Beat7';
import {Overlays} from './components/Overlays';
import {theme} from './theme';

// Optional narration: drop public/voiceover.mp3 and it is mixed in automatically.
const VoiceOver: React.FC = () => {
  const [ok, setOk] = useState(false);
  const [h] = useState(() => delayRender('probe voiceover'));
  useEffect(() => {
    fetch(staticFile('voiceover.mp3'), {method: 'HEAD'})
      .then((r) => setOk(r.ok && !(r.headers.get('content-type') || '').includes('text/html')))
      .catch(() => setOk(false))
      .finally(() => continueRender(h));
  }, [h]);
  return ok ? <Html5Audio src={staticFile('voiceover.mp3')} /> : null;
};

export const GamiqDemo: React.FC<{showSubtitles?: boolean}> = ({showSubtitles = true}) => (
  <AbsoluteFill style={{background: theme.bg}}>
    <Sequence name="Beat 1 · pain" from={BEATS.b1.from} durationInFrames={BEATS.b1.dur}><Beat1 /></Sequence>
    <Sequence name="Beat 2 · collapse" from={BEATS.b2.from} durationInFrames={BEATS.b2.dur}><Beat2 /></Sequence>
    <Sequence name="Beat 3 · numbers" from={BEATS.b3.from} durationInFrames={BEATS.b3.dur}><Beat3 /></Sequence>
    <Sequence name="Beat 4 · undeniable moment" from={BEATS.b4.from} durationInFrames={BEATS.b4.dur}><Beat4 /></Sequence>
    <Sequence name="Beat 4b · real not noise" from={BEATS.b4r.from} durationInFrames={BEATS.b4r.dur}><BeatProof dur={BEATS.b4r.dur} /></Sequence>
    <Sequence name="Beat 5 · refusal" from={BEATS.b5.from} durationInFrames={BEATS.b5.dur}><Beat5 /></Sequence>
    <Sequence name="Beat 6 · real data path" from={BEATS.b6.from} durationInFrames={BEATS.b6.dur}><Beat6 /></Sequence>
    <Sequence name="Beat 7 · close" from={BEATS.b7.from} durationInFrames={BEATS.b7.dur}><Beat7 /></Sequence>
    {showSubtitles && <Subtitles />}
    {showSubtitles && <Overlays />}
    <VoiceOver />
  </AbsoluteFill>
);
