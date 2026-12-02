import React from 'react';
import {interpolate, useCurrentFrame, useVideoConfig} from 'remotion';

/** Idle motion values for the owl at a given frame (all small, in SVG units of the 100x100 viewBox). */
const idleMotion = (frame: number, fps: number, excite: number) => {
  const t = frame / fps;
  const breath = (Math.sin((t / 2.6) * 2 * Math.PI) + 1) / 2; // 0..1, one breath every 2.6 s
  // Blink roughly every 3.5 s (5 frames), with a quick double blink every third time.
  const cycle = Math.round(fps * 3.5);
  const inCycle = frame % cycle;
  const blinkAt = (start: number) => {
    const k = inCycle - start;
    return k >= 0 && k < 5 ? [1, 0.35, 0.08, 0.35, 1][k] : 1;
  };
  const third = Math.floor(frame / cycle) % 3 === 2;
  const blink = Math.min(blinkAt(cycle - 8), third ? blinkAt(cycle - 16) : 1);
  return {
    bodyScaleX: 1 + 0.012 * breath,
    bodyScaleY: 1 + 0.03 * breath,
    bellyScale: 1 + 0.05 * breath,
    headLift: -1.6 * breath,
    wing: 3 * breath + 28 * excite, // degrees, outward
    blink,
    tassel: Math.sin(t * 2.2) * 8 + 10 * excite, // degrees
  };
};

/** Scale around a point, as an SVG transform string. */
const scaleAt = (cx: number, cy: number, sx: number, sy = sx) =>
  `translate(${cx} ${cy}) scale(${sx} ${sy}) translate(${-cx} ${-cy})`;

/**
 * LearnKidz owl, rebuilt 1:1 from learnkidz-owl.svg (viewBox 0 0 100 100), with gentle idle
 * motion: breathing chest and belly, wing sway, blinking and a swinging cap tassel.
 * `excite` (0..1) lifts the wings, used during the reveal jump.
 */
export const OwlSvg: React.FC<{size: number; excite?: number; animate?: boolean}> = ({size, excite = 0, animate = true}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const m = animate
    ? idleMotion(frame, fps, excite)
    : {bodyScaleX: 1, bodyScaleY: 1, bellyScale: 1, headLift: 0, wing: 0, blink: 1, tassel: 0};
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} style={{display: 'block', overflow: 'visible'}}>
      {/* Same layer order as learnkidz-owl.svg. Body and belly breathe, anchored at the feet. */}
      <g transform={scaleAt(50, 92, m.bodyScaleX, m.bodyScaleY)}>
        <ellipse cx="50" cy="60" rx="30" ry="32" fill="#14b8a6" />
        <ellipse cx="50" cy="68" rx="18" ry="18" fill="#ccfbf1" transform={scaleAt(50, 68, m.bellyScale)} />
      </g>
      {/* Eyes, beak and ear tufts ride up with the chest; eyes blink */}
      <g transform={`translate(0 ${m.headLift})`}>
        <g transform={scaleAt(50, 48, 1, m.blink)}>
          <circle cx="38" cy="48" r="12" fill="white" />
          <circle cx="62" cy="48" r="12" fill="white" />
          <circle cx="40" cy="47" r="6" fill="#1e293b" />
          <circle cx="64" cy="47" r="6" fill="#1e293b" />
          <circle cx="42" cy="45" r="2" fill="white" />
          <circle cx="66" cy="45" r="2" fill="white" />
        </g>
        <polygon points="50,52 45,58 55,58" fill="#f97316" />
        <polygon points="30,35 38,28 36,42" fill="#0d9488" />
        <polygon points="70,35 62,28 64,42" fill="#0d9488" />
      </g>
      {/* Wings sway outward with each breath and lift during the jump (pivot at the shoulder) */}
      <g transform={`rotate(${m.wing} 28 50)`}>
        <ellipse cx="24" cy="62" rx="10" ry="16" fill="#0d9488" transform="rotate(-10 24 62)" />
      </g>
      <g transform={`rotate(${-m.wing} 72 50)`}>
        <ellipse cx="76" cy="62" rx="10" ry="16" fill="#0d9488" transform="rotate(10 76 62)" />
      </g>
      {/* Feet stay planted */}
      <ellipse cx="40" cy="90" rx="8" ry="4" fill="#f97316" />
      <ellipse cx="60" cy="90" rx="8" ry="4" fill="#f97316" />
      {/* Cap, with a swinging tassel */}
      <g transform={`translate(0 ${m.headLift})`}>
        <rect x="32" y="26" width="36" height="4" rx="1" fill="#1e293b" />
        <polygon points="50,18 32,28 50,32 68,28" fill="#1e293b" />
        <g transform={`rotate(${m.tassel} 68 28)`}>
          <line x1="68" y1="28" x2="72" y2="38" stroke="#f97316" strokeWidth="2" />
          <circle cx="72" cy="39" r="3" fill="#f97316" />
        </g>
      </g>
    </svg>
  );
};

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
  let excite = 0;
  if (jumpAt !== undefined && frame >= jumpAt) {
    const t = (frame - jumpAt) / (fps * 0.5); // 0.5 s parabola
    jump = t < 1 ? -40 * 4 * t * (1 - t) : 0;
    excite = t < 1 ? Math.sin(t * Math.PI) : 0; // wings lift during the jump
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
      <OwlSvg size={height} excite={excite} />
    </div>
  );
};
