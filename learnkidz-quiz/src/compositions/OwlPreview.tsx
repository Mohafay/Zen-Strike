import React from 'react';
import {AbsoluteFill} from 'remotion';
import {Background} from '../components/Background';
import {Owl} from '../components/Owl';
import {sec} from '../time';

/** Preview of the owl's idle motion (breathing, wings, blinks) and its reveal jump at 5 s. */
export const OwlPreview: React.FC = () => (
  <AbsoluteFill>
    <Background />
    <Owl x={100} y={120} height={400} popIn={sec(0.2)} jumpAt={sec(5)} />
  </AbsoluteFill>
);
