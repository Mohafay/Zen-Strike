import React from 'react';
import {interpolate, useCurrentFrame, useVideoConfig} from 'remotion';

/** LearnKidz owl, rebuilt 1:1 from learnkidz-owl.svg (viewBox 0 0 100 100). */
export const OwlSvg: React.FC<{size: number}> = ({size}) => (
  <svg viewBox="0 0 100 100" width={size} height={size} style={{display: 'block', overflow: 'visible'}}>
    <ellipse cx="50" cy="60" rx="30" ry="32" fill="#14b8a6" />
    <ellipse cx="50" cy="68" rx="18" ry="18" fill="#ccfbf1" />
    <circle cx="38" cy="48" r="12" fill="white" />
    <circle cx="62" cy="48" r="12" fill="white" />
    <circle cx="40" cy="47" r="6" fill="#1e293b" />
    <circle cx="64" cy="47" r="6" fill="#1e293b" />
    <circle cx="42" cy="45" r="2" fill="white" />
    <circle cx="66" cy="45" r="2" fill="white" />
    <polygon points="50,52 45,58 55,58" fill="#f97316" />
    <polygon points="30,35 38,28 36,42" fill="#0d9488" />
    <polygon points="70,35 62,28 64,42" fill="#0d9488" />
    <ellipse cx="24" cy="62" rx="10" ry="16" fill="#0d9488" transform="rotate(-10 24 62)" />
    <ellipse cx="76" cy="62" rx="10" ry="16" fill="#0d9488" transform="rotate(10 76 62)" />
    <ellipse cx="40" cy="90" rx="8" ry="4" fill="#f97316" />
    <ellipse cx="60" cy="90" rx="8" ry="4" fill="#f97316" />
    <rect x="32" y="26" width="36" height="4" rx="1" fill="#1e293b" />
    <polygon points="50,18 32,28 50,32 68,28" fill="#1e293b" />
    <line x1="68" y1="28" x2="72" y2="38" stroke="#f97316" strokeWidth="2" />
    <circle cx="72" cy="39" r="3" fill="#f97316" />
  </svg>
);

type Props = {
  x: number;
  y: number;
  height: number;
  /** Frame (relative to the parent sequence) at which the owl pops in. */
  popIn?: number;
  /** Frame at which the owl does its 40 px reveal jump. */
  jumpAt?: number;
};

/** Owl with gentle 8 px idle bob, pop-in, and 40 px jump on reveal. */
export const Owl: React.FC<Props> = ({x, y, height, popIn = 0, jumpAt}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const bob = Math.sin((frame / fps) * Math.PI) * 4 - 4; // 8 px peak-to-peak, 2 s period
  const scale = interpolate(frame - popIn, [0, 6, 10], [0, 1.12, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  let jump = 0;
  if (jumpAt !== undefined && frame >= jumpAt) {
    const t = (frame - jumpAt) / (fps * 0.5); // 0.5 s parabola
    jump = t < 1 ? -40 * 4 * t * (1 - t) : 0;
  }
  return (
    <div
      data-name="Owl"
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: height,
        height,
        transform: `translateY(${bob + jump}px) scale(${scale})`,
        transformOrigin: '50% 100%',
      }}
    >
      <OwlSvg size={height} />
    </div>
  );
};
