import React from 'react';
import {interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {COLORS, FONTS, sec} from '../theme';
import {OptionKey, optionKeys} from '../data';
import {QuestionCycle} from '../timeline/timeline';
import {FitText} from './FitText';
import {Owl} from './Owl';
import {abs, clamp, Confetti, ExplanationBar, Option, SFX_VOLUME, Slot, Sound, SpeechBubble, Timer, slideIn} from './ui';

type Box = {x: number; y: number; w: number; h: number};

export type QuestionLayout = {
  card: Box & {radius: number; slideFrom: 'left' | 'up'};
  questionText: Box & {maxFont: number; delay: number};
  questionVisual?: Box & {maxFont: number; delay: number};
  options: Box[];
  optionMaxFont: number;
  timer: {x: number; y: number; size: number};
  /** Omit when the parent composition owns the owl (Short). */
  owl?: {x: number; y: number; h: number};
  bubble: {x: number; y: number; h: number; tail: 'left' | 'right'};
  /** How long bubble and "Time's up!" stay after the reveal. Omit = until scene end. */
  revealBadgeSeconds?: number;
  explain: Box & {maxFont: number};
  commentHint?: Box & {maxFont: number};
};

export type QuestionContent = {
  questionText: string;
  questionVisual?: string;
  options: Partial<Record<OptionKey, string>>;
  correct: OptionKey;
  explanation: string;
  explanation2?: string;
  commentHint?: string;
};

export type QuestionAudio = {
  voQuestion: string;
  voReveal: string;
  voExplanation: string;
  voExplanation2?: string;
};

type Props = {
  layout: QuestionLayout;
  content: QuestionContent;
  audio: QuestionAudio;
  /** Frames relative to the scene start. */
  cycle: QuestionCycle;
  /** Frame (relative) of the second explanation line, if any. */
  explanation2At?: number;
};

/**
 * One quiz question: card, options, timer, reveal, explanation and their sounds.
 * Every visual and audio element sits in a named Slot (Question-Card, Option-A, Timer, VO-Question, ...).
 */
export const QuestionScene: React.FC<Props> = ({layout: L, content: C, audio: A, cycle, explanation2At}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const keys = optionKeys(C.options);
  const card = slideIn(frame, fps, 0.4);
  const cardOffset =
    L.card.slideFrom === 'left'
      ? {transform: `translateX(${(1 - card) * -(L.card.x + L.card.w + 40)}px)`}
      : {transform: `translateY(${(1 - card) * 120}px)`, opacity: card};
  const badgeDuration = L.revealBadgeSeconds ? sec(L.revealBadgeSeconds) : undefined;

  return (
    <>
      <Slot name="Question-Card" from={0}>
        <div
          style={{
            ...abs(L.card),
            ...cardOffset,
            background: COLORS.white,
            borderRadius: L.card.radius,
            boxShadow: '0 12px 0 rgba(30,27,75,0.18)',
          }}
        />
      </Slot>
      <Slot name="Question-Text" from={L.questionText.delay}>
        <FadeIn style={{...abs(L.questionText), ...cardOffset}}>
          <FitText
            width={L.questionText.w}
            height={L.questionText.h}
            maxFontSize={L.questionText.maxFont}
            fontFamily={FONTS.display}
            fontWeight={600}
            color={COLORS.ink}
          >
            {C.questionText}
          </FitText>
        </FadeIn>
      </Slot>
      {L.questionVisual && C.questionVisual ? (
        <Slot name="Question-Visual" from={L.questionVisual.delay}>
          <FadeIn style={{...abs(L.questionVisual)}} pop>
            <FitText
              width={L.questionVisual.w}
              height={L.questionVisual.h}
              maxFontSize={L.questionVisual.maxFont}
              fontFamily={FONTS.display}
              fontWeight={700}
              color={COLORS.ink}
              maxLines={1}
            >
              {C.questionVisual}
            </FitText>
          </FadeIn>
        </Slot>
      ) : null}

      {keys.map((k, i) => (
        <Slot key={k} name={`Option-${k}`} from={cycle.optionPops[i]}>
          <Option
            letter={k}
            text={C.options[k] as string}
            {...L.options[i]}
            maxFontSize={L.optionMaxFont}
            revealIn={cycle.reveal - cycle.optionPops[i]}
            correct={k === C.correct}
          />
        </Slot>
      ))}

      {L.commentHint && C.commentHint ? (
        <Slot name="Comment-Hint" from={cycle.timerStart} duration={cycle.timerFrames}>
          <FadeIn style={abs(L.commentHint)}>
            <FitText
              width={L.commentHint.w}
              height={L.commentHint.h}
              maxFontSize={L.commentHint.maxFont}
              fontFamily={FONTS.body}
              fontWeight={800}
              color={COLORS.white}
              maxLines={1}
            >
              {C.commentHint}
            </FitText>
          </FadeIn>
        </Slot>
      ) : null}

      <Slot name="Timer" from={cycle.timerStart} duration={badgeDuration ? cycle.timerFrames + badgeDuration : undefined}>
        <FadeIn style={{}} frames={4}>
          <Timer {...L.timer} timerFrames={cycle.timerFrames} />
        </FadeIn>
      </Slot>

      {L.owl ? (
        <Slot name="Owl" from={0}>
          <Owl x={L.owl.x} y={L.owl.y} height={L.owl.h} popIn={sec(0.2)} jumpAt={cycle.reveal} />
        </Slot>
      ) : null}

      <Slot name="Bubble" from={cycle.reveal} duration={badgeDuration}>
        <SpeechBubble {...L.bubble} text={`Answer ${C.correct}!`} />
      </Slot>
      <Slot name="Confetti" from={cycle.reveal} duration={sec(2)}>
        <Confetti />
      </Slot>

      <Slot name="Explain-Bar" from={cycle.explanationStart}>
        <ExplanationBar
          {...L.explain}
          maxFontSize={L.explain.maxFont}
          text={C.explanation}
          text2={C.explanation2}
          text2At={explanation2At !== undefined ? explanation2At - cycle.explanationStart : undefined}
        />
      </Slot>

      {/* Audio */}
      <Sound name="SFX-Whoosh" id="sfx/whoosh" at={0} volume={SFX_VOLUME.whoosh} />
      <Sound name="VO-Question" id={A.voQuestion} at={cycle.voQuestionStart} />
      {keys.map((k, i) => (
        <Sound key={k} name={`SFX-Pop-${k}`} id="sfx/pop" at={cycle.optionPops[i]} volume={SFX_VOLUME.pop} />
      ))}
      {Array.from({length: Math.round(cycle.timerFrames / fps)}).map((_, s) => (
        <Sound key={s} name={`SFX-Tick-${s + 1}`} id="sfx/tick" at={cycle.timerStart + s * fps} volume={SFX_VOLUME.tick} />
      ))}
      <Sound name="SFX-Ding" id="sfx/ding" at={cycle.reveal} volume={SFX_VOLUME.ding} />
      <Sound name="SFX-Cheer" id="sfx/cheer" at={cycle.reveal} volume={SFX_VOLUME.cheer} />
      <Sound name="VO-Reveal" id={A.voReveal} at={cycle.reveal} />
      <Sound name="VO-Explanation" id={A.voExplanation} at={cycle.explanationStart} />
      {A.voExplanation2 && explanation2At !== undefined ? (
        <Sound name="VO-Explanation-2" id={A.voExplanation2} at={explanation2At} />
      ) : null}
    </>
  );
};

/** Fades (and optionally pops) its children in over a few frames from the slot start. */
export const FadeIn: React.FC<{style: React.CSSProperties; frames?: number; pop?: boolean; children: React.ReactNode}> = ({
  style,
  frames = 8,
  pop,
  children,
}) => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [0, frames], [0, 1], clamp);
  const s = pop ? interpolate(frame, [0, frames * 0.6, frames], [0.6, 1.08, 1], clamp) : 1;
  const baseTransform = style.transform ?? '';
  return <div style={{...style, opacity: o * ((style.opacity as number) ?? 1), transform: `${baseTransform} scale(${s})`}}>{children}</div>;
};
