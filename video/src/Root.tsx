import React from 'react';
import {Composition, Still} from 'remotion';
import {GamiqDemo} from './GamiqDemo';
import {Fast} from './Fast';
import {GamiqTeaser} from './GamiqTeaser';
import {Cover} from './Cover';
import {Voiced} from './Voiced';
import {Thumbnail} from './Thumbnail';
import {FPS, TEASER_TOTAL, TOTAL} from './data/timing';

export const Root: React.FC = () => (
  <>
    <Composition id="GamiqDemo" component={GamiqDemo} durationInFrames={TOTAL} fps={FPS} width={1920} height={1080} defaultProps={{showSubtitles: true}} />
    <Composition id="GamiqFinal" component={Fast} durationInFrames={TOTAL} fps={FPS} width={1920} height={1080} />
    {/* Keeps the film's full length (Freeze stops at the composition's end); render frames 0 to VOICED_TOTAL - 1. */}
    <Composition id="GamiqVoiced" component={Voiced} durationInFrames={TOTAL} fps={FPS} width={1920} height={1080} />
    <Composition id="GamiqTeaser" component={GamiqTeaser} durationInFrames={TEASER_TOTAL} fps={FPS} width={1920} height={1080} />
    <Composition id="Cover" component={Cover} durationInFrames={120} fps={FPS} width={1500} height={1000} />
    <Still id="Thumbnail" component={Thumbnail} width={1280} height={720} />
  </>
);
