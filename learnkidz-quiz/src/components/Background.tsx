import React from 'react';
import {AbsoluteFill, random, useCurrentFrame, useVideoConfig} from 'remotion';
import {COLORS, FONTS} from '../theme';

const GLYPHS = ['7', '+', '3', '×', '9', '÷', '=', '5'];

/** Gradient background with 8 faint math glyphs drifting slowly. */
export const Background: React.FC = () => {
  const frame = useCurrentFrame();
  const {width, height, fps} = useVideoConfig();
  const t = frame / fps;
  return (
    <AbsoluteFill
      style={{background: `linear-gradient(135deg, ${COLORS.bgFrom} 0%, ${COLORS.bgTo} 100%)`, overflow: 'hidden'}}
    >
      {GLYPHS.map((g, i) => {
        const size = 80 + random(`size-${i}`) * 80;
        // Spread glyphs over a 4x2 grid with jitter so they never clump.
        const col = i % 4;
        const row = Math.floor(i / 4);
        const baseX = ((col + 0.2 + random(`x-${i}`) * 0.6) / 4) * width;
        const baseY = ((row + 0.15 + random(`y-${i}`) * 0.7) / 2) * height;
        const speed = 0.15 + random(`s-${i}`) * 0.15;
        const x = baseX + Math.sin(t * speed + i) * 40;
        const y = baseY + Math.cos(t * speed * 0.8 + i * 2) * 50;
        const rot = Math.sin(t * speed * 0.5 + i) * 12;
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x - size / 2,
              top: y - size / 2,
              fontFamily: FONTS.display,
              fontWeight: 700,
              fontSize: size,
              lineHeight: 1,
              color: 'rgba(255,255,255,0.10)',
              transform: `rotate(${rot}deg)`,
            }}
          >
            {g}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
