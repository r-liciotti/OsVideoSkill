import React from 'react';
import { Composition } from 'remotion';
import { DATI } from './attivo/dati';
import { Foglio, type FoglioProps } from './Foglio';
import { FPS, H, W } from './motore/tema';
import { Video } from './Video';

export const Root: React.FC = () => (
  <>
    <Composition id="Video" component={Video} durationInFrames={Math.max(1, DATI.timeline.totale)} fps={FPS} width={W} height={H} />
    <Composition
      id="Foglio" component={Foglio} durationInFrames={Math.max(1, DATI.timeline.totale)} fps={FPS} width={W} height={540}
      defaultProps={{ frames: [0], etichette: ['f0'] } as FoglioProps}
      calculateMetadata={({ props }) => ({ height: 540 * Math.max(1, Math.ceil(props.frames.length / 2)) })}
    />
  </>
);
