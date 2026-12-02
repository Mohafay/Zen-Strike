import React from 'react';
import {Composition} from 'remotion';
import {Short} from './compositions/Short';
import {Long} from './compositions/Long';
import {OwlPreview} from './compositions/OwlPreview';
import {buildLongTimeline, buildShortTimeline} from './timeline/timeline';
import {LONG, SHORT} from './layouts';
import {FPS} from './theme';

export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="Short"
      component={Short}
      width={SHORT.width}
      height={SHORT.height}
      fps={FPS}
      durationInFrames={buildShortTimeline().durationInFrames}
    />
    <Composition
      id="Long"
      component={Long}
      width={LONG.width}
      height={LONG.height}
      fps={FPS}
      durationInFrames={buildLongTimeline().durationInFrames}
    />
    <Composition id="OwlPreview" component={OwlPreview} width={600} height={600} fps={FPS} durationInFrames={FPS * 8} />
  </>
);
