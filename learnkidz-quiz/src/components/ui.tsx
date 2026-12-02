import React from 'react';
import {Html5Audio, interpolate, random, Sequence, staticFile, useCurrentFrame, useVideoConfig, Easing} from 'remotion';
import {COLORS, FONTS} from '../theme';
import {audioSrc} from '../data';
import {FitText} from './FitText';

// ---------------------------------------------------------------- helpers

export const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/** 0 -> 1 pop with a little overshoot over 0.25 s. */
export const popScale = (frame: number, fps: number, from = 0.3) =>
  interpolate(frame, [0, fps * 0.16, fps * 0.25], [from, 1.1, 1], clamp);

/** Pop for reveal elements: already 85% size on the reveal frame itself (hard rule 1). */
export const revealPop = (frame: number, fps: number) => popScale(frame, fps, 0.85);

/** Slide/fade-in progress 0 -> 1 over `seconds`. */
export const slideIn = (frame: number, fps: number, seconds = 0.4) =>
  interpolate(frame, [0, fps * seconds], [0, 1], {...clamp, easing: Easing.out(Easing.cubic)});

type Box = {x: number; y: number; w?: number; h?: number};
export const abs = ({x, y, w, h}: Box): React.CSSProperties => ({
  position: 'absolute',
  left: x,
  top: y,
  width: w,
  height: h,
});

/** Named timeline slot: shows children from `from` for `duration` frames. */
export const Slot: React.FC<{name: string; from: number; duration?: number; children: React.ReactNode}> = ({
  name,
  from,
  duration,
  children,
}) => (
  <Sequence name={name} from={from} durationInFrames={duration} layout="none">
    {children}
  </Sequence>
);

/** Audio clip in a named slot. `id` is a manifest id such as "vo/short-hook" or "sfx/pop". */
export const Sound: React.FC<{name: string; id: string; at: number; volume?: number}> = ({
  name,
  id,
  at,
  volume = 1,
}) => (
  <Sequence name={name} from={at} layout="none">
    <Html5Audio src={staticFile(audioSrc(id))} volume={volume} />
  </Sequence>
);

export const SFX_VOLUME = {whoosh: 0.5, pop: 0.55, tick: 0.45, ding: 0.7, cheer: 0.4, levelup: 0.6};

// ---------------------------------------------------------------- Pill

export const Pill: React.FC<{text: string; x?: number; y?: number; h: number; name?: string}> = ({
  text,
  x,
  y,
  h,
  name = 'Grade-Pill',
}) => (
  <div
    data-name={name}
    style={{
      ...(x === undefined || y === undefined ? {position: 'relative', height: h, display: 'inline-flex'} : abs({x, y, h})),
      background: COLORS.pill,
      borderRadius: h / 2,
      padding: `0 ${h * 0.45}px`,
      display: 'flex',
      alignItems: 'center',
      fontFamily: FONTS.display,
      fontWeight: 700,
      fontSize: h * 0.5,
      color: COLORS.ink,
      whiteSpace: 'nowrap',
      letterSpacing: 1,
      boxShadow: '0 6px 0 rgba(30,27,75,0.18)',
    }}
  >
    {text}
  </div>
);

// ---------------------------------------------------------------- Option

type OptionProps = {
  letter: string;
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
  maxFontSize: number;
  /** Frames after this option popped in at which the reveal happens. */
  revealIn: number;
  correct: boolean;
};

/**
 * Option button. Slots inside: Option-X (button), Option-X-Text, Highlight-X (white outline),
 * Check-X (check icon) on the correct answer, Dim-X (overlay) on the others.
 */
export const Option: React.FC<OptionProps> = ({letter, text, x, y, w, h, maxFontSize, revealIn, correct}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const color = COLORS.options[letter];
  const revealed = frame >= revealIn;
  const r = revealed ? frame - revealIn : 0;
  const circle = h * 0.66;
  const pad = (h - circle) / 2;
  const textW = w - circle - pad * 2 - 30 - (correct ? h * 0.6 : 0);
  return (
    <div
      data-name={`Option-${letter}`}
      style={{
        ...abs({x, y, w, h}),
        transform: `scale(${popScale(frame, fps) * (revealed && correct ? interpolate(r, [0, 5, 10], [1, 1.05, 1], clamp) : 1)})`,
        opacity: interpolate(frame, [0, 3], [0, 1], clamp),
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: color,
          borderRadius: 30,
          boxShadow: '0 8px 0 rgba(30,27,75,0.2)',
          display: 'flex',
          alignItems: 'center',
          padding: `0 ${pad}px`,
          gap: 30,
        }}
      >
        <div
          style={{
            width: circle,
            height: circle,
            borderRadius: '50%',
            background: COLORS.white,
            color,
            fontFamily: FONTS.display,
            fontWeight: 700,
            fontSize: circle * 0.6,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          {letter}
        </div>
        <FitText
          name={`Option-${letter}-Text`}
          width={textW}
          height={h - 20}
          maxFontSize={maxFontSize}
          fontFamily={FONTS.display}
          fontWeight={600}
          color={COLORS.white}
          align="left"
          maxLines={2}
          lineHeight={1.05}
        >
          {text}
        </FitText>
      </div>
      {revealed && correct ? (
        <>
          <div
            data-name={`Highlight-${letter}`}
            style={{
              position: 'absolute',
              inset: 0,
              borderRadius: 30,
              boxShadow: '0 0 0 8px #FFFFFF',
            }}
          />
          <div
            data-name={`Check-${letter}`}
            style={{
              position: 'absolute',
              right: pad,
              top: (h - h * 0.6) / 2,
              transform: `scale(${revealPop(r, fps)})`,
            }}
          >
            <CheckIcon size={h * 0.6} />
          </div>
        </>
      ) : null}
      {revealed && !correct ? (
        <div
          data-name={`Dim-${letter}`}
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: 30,
            background: COLORS.dimOverlay,
            opacity: 0.65,
          }}
        />
      ) : null}
    </div>
  );
};

export const CheckIcon: React.FC<{size: number}> = ({size}) => (
  <svg width={size} height={size} viewBox="0 0 100 100">
    <circle cx="50" cy="50" r="48" fill={COLORS.check} stroke="#FFFFFF" strokeWidth="6" />
    <path d="M28 52 L44 67 L73 36" fill="none" stroke="#FFFFFF" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

// ---------------------------------------------------------------- Timer

/** Timer ring that drains over `timerFrames`; from frame `timerFrames` on it shows "Time's up!". */
export const Timer: React.FC<{x: number; y: number; size: number; timerFrames: number}> = ({
  x,
  y,
  size,
  timerFrames,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const remaining = timerFrames - frame;
  const timesUp = remaining <= 0;
  const p = Math.min(1, frame / timerFrames); // 0 -> 1 elapsed
  const stroke = size * 0.09;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const ringColor = interpolateColor(p);
  const inner = size - stroke * 2 - 8;
  const secondPulse = timesUp ? 1 : interpolate(frame % fps, [0, 4, 10], [1.08, 1.02, 1], clamp);
  return (
    <div data-name={timesUp ? 'Times-Up' : 'Timer'} style={{...abs({x, y, w: size, h: size})}}>
      <svg width={size} height={size} style={{position: 'absolute', inset: 0, transform: 'rotate(-90deg)'}}>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth={stroke} />
        {!timesUp ? (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={ringColor}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * p}
          />
        ) : null}
      </svg>
      <div
        style={{
          position: 'absolute',
          left: stroke + 4,
          top: stroke + 4,
          width: inner,
          height: inner,
          borderRadius: '50%',
          background: COLORS.white,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 6px 0 rgba(30,27,75,0.15)',
          transform: `scale(${timesUp ? revealPop(-remaining, fps) : secondPulse})`,
        }}
      >
        {timesUp ? (
          <FitText
            name="Times-Up-Text"
            width={inner * 0.8}
            height={inner * 0.6}
            maxFontSize={inner * 0.3}
            fontFamily={FONTS.display}
            fontWeight={700}
            color={COLORS.timesUp}
            lineHeight={1}
          >
            {"Time's up!"}
          </FitText>
        ) : (
          <div style={{fontFamily: FONTS.display, fontWeight: 700, fontSize: inner * 0.55, color: COLORS.ink, lineHeight: 1}}>
            {Math.ceil(remaining / fps)}
          </div>
        )}
      </div>
    </div>
  );
};

const interpolateColor = (p: number) => {
  // green -> yellow -> red
  const stops = [COLORS.timerGreen, COLORS.timerYellow, COLORS.timerRed];
  const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
  const seg = p < 0.5 ? 0 : 1;
  const t = p < 0.5 ? p / 0.5 : (p - 0.5) / 0.5;
  const a = hex(stops[seg]);
  const b = hex(stops[seg + 1]);
  return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',')})`;
};

// ---------------------------------------------------------------- Explanation bar

export const Lightbulb: React.FC<{size: number}> = ({size}) => (
  <svg width={size} height={size} viewBox="0 0 100 100">
    <path d="M50 8 C29 8 16 24 16 41 C16 54 23 62 30 69 C34 73 35 77 35 82 L65 82 C65 77 66 73 70 69 C77 62 84 54 84 41 C84 24 71 8 50 8 Z" fill={COLORS.bulb} />
    <rect x="36" y="85" width="28" height="7" rx="3" fill="#FFFFFF" />
    <rect x="40" y="94" width="20" height="5" rx="2.5" fill="#FFFFFF" />
    <path d="M38 40 Q50 30 62 40" fill="none" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" opacity="0.8" />
  </svg>
);

/** Dark bar with yellow lightbulb that slides up; text auto-fits. Slots: Explain-Bar, Explain-Text. */
export const ExplanationBar: React.FC<{
  x: number;
  y: number;
  w: number;
  h: number;
  text: string;
  maxFontSize: number;
  /** Frame at which to cross-fade to `text2` (optional second line). */
  text2?: string;
  text2At?: number;
}> = ({x, y, w, h, text, maxFontSize, text2, text2At}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = slideIn(frame, fps, 0.35);
  const bulb = Math.min(h * 0.6, 90);
  const padX = Math.min(28, h * 0.2);
  const showSecond = text2 !== undefined && text2At !== undefined && frame >= text2At;
  const swap = showSecond ? slideIn(frame - (text2At as number), fps, 0.25) : 0;
  const textW = w - bulb - padX * 3;
  const textH = h - padX * 1.4;
  return (
    <div
      data-name="Explain-Bar"
      style={{
        ...abs({x, y, w, h}),
        background: COLORS.explanation,
        borderRadius: Math.min(30, h / 3),
        transform: `translateY(${(1 - p) * 80}px)`,
        opacity: p,
        display: 'flex',
        alignItems: 'center',
        padding: `0 ${padX}px`,
        gap: padX,
        boxShadow: '0 10px 0 rgba(0,0,0,0.15)',
      }}
    >
      <div style={{flexShrink: 0}}>
        <Lightbulb size={bulb} />
      </div>
      <div style={{position: 'relative', width: textW, height: textH}}>
        <div style={{position: 'absolute', inset: 0, opacity: 1 - swap}}>
          <FitText name="Explain-Text" width={textW} height={textH} maxFontSize={maxFontSize} fontFamily={FONTS.body} fontWeight={800} color="#FFFFFF" align="left">
            {text}
          </FitText>
        </div>
        {showSecond ? (
          <div style={{position: 'absolute', inset: 0, opacity: swap, transform: `translateY(${(1 - swap) * 20}px)`}}>
            <FitText name="Explain-Text-2" width={textW} height={textH} maxFontSize={maxFontSize} fontFamily={FONTS.body} fontWeight={800} color="#FFFFFF" align="left">
              {text2 as string}
            </FitText>
          </div>
        ) : null}
      </div>
    </div>
  );
};

// ---------------------------------------------------------------- Speech bubble

/** White speech bubble ("Answer A!") with a tail pointing down-left toward the owl. */
export const SpeechBubble: React.FC<{x: number; y: number; h: number; text: string; tail?: 'left' | 'right'}> = ({
  x,
  y,
  h,
  text,
  tail = 'left',
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return (
    <div
      data-name="Bubble"
      style={{
        ...abs({x, y, h}),
        transform: `scale(${revealPop(frame, fps)})`,
        transformOrigin: tail === 'left' ? '10% 100%' : '90% 100%',
      }}
    >
      <div
        style={{
          height: h,
          padding: `0 ${h * 0.4}px`,
          background: COLORS.white,
          borderRadius: h / 2,
          display: 'flex',
          alignItems: 'center',
          fontFamily: FONTS.display,
          fontWeight: 700,
          fontSize: h * 0.52,
          color: COLORS.ink,
          whiteSpace: 'nowrap',
          boxShadow: '0 6px 0 rgba(30,27,75,0.18)',
        }}
      >
        {text}
      </div>
      <svg
        width={h * 0.5}
        height={h * 0.4}
        viewBox="0 0 50 40"
        style={{position: 'absolute', top: h - 2, [tail === 'left' ? 'left' : 'right']: h * 0.35}}
      >
        <path d={tail === 'left' ? 'M0 0 L50 0 L8 40 Z' : 'M0 0 L50 0 L42 40 Z'} fill="#FFFFFF" />
      </svg>
    </div>
  );
};

// ---------------------------------------------------------------- Confetti

const CONFETTI_COLORS = ['#FFC93C', '#FF5A72', '#3FA2F7', '#2DCB73', '#FFFFFF', '#FFA928'];

/** ~2 s of falling confetti over the full frame. */
export const Confetti: React.FC<{count?: number; seconds?: number}> = ({count = 110, seconds = 2}) => {
  const frame = useCurrentFrame();
  const {fps, width, height} = useVideoConfig();
  const total = seconds * fps;
  if (frame > total) return null;
  return (
    <div data-name="Confetti" style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
      {Array.from({length: count}).map((_, i) => {
        const delay = random(`d${i}`) * fps * 0.4;
        const t = Math.max(0, frame - delay) / fps;
        const speed = height * (0.45 + random(`v${i}`) * 0.4);
        const x0 = random(`x${i}`) * width;
        const y = -40 + t * speed + 0.5 * 300 * t * t * 0.3;
        const x = x0 + Math.sin(t * 4 + i) * 40;
        const rot = t * 400 * (random(`r${i}`) > 0.5 ? 1 : -1) + i * 37;
        const w = 14 + random(`w${i}`) * 12;
        const opacity = interpolate(frame, [total - fps * 0.4, total], [1, 0], clamp);
        return (
          <div
            key={i}
            style={{
              position: 'absolute',
              left: x,
              top: y,
              width: w,
              height: w * 0.45,
              background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
              borderRadius: 3,
              transform: `rotate(${rot}deg) scaleY(${Math.cos(t * 8 + i)})`,
              opacity: frame < delay ? 0 : opacity,
            }}
          />
        );
      })}
    </div>
  );
};

// ---------------------------------------------------------------- Stars & wordmark

export const Star: React.FC<{size: number; filled: boolean}> = ({size, filled}) => (
  <svg width={size} height={size} viewBox="0 0 100 100">
    <path
      d="M50 6 L63 36 L95 38 L70 59 L78 92 L50 74 L22 92 L30 59 L5 38 L37 36 Z"
      fill={filled ? COLORS.pill : 'rgba(255,255,255,0.25)'}
      stroke={filled ? '#E8A800' : 'none'}
      strokeWidth="4"
      strokeLinejoin="round"
    />
  </svg>
);

/** Text wordmark used where the spec asks for the LearnKidz logo (no logo file was supplied). */
export const Wordmark: React.FC<{size: number}> = ({size}) => (
  <div data-name="Logo" style={{fontFamily: FONTS.display, fontWeight: 700, fontSize: size, lineHeight: 1, whiteSpace: 'nowrap'}}>
    <span style={{color: '#FFFFFF'}}>Learn</span>
    <span style={{color: COLORS.pill}}>Kidz</span>
  </div>
);
