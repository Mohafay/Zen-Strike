import React, {useMemo} from 'react';
import {AbsoluteFill, Html5Audio, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {Background} from '../components/Background';
import {FitText} from '../components/FitText';
import {Owl} from '../components/Owl';
import {QuestionScene, FadeIn} from '../components/QuestionScene';
import {Cta} from '../components/Scenes';
import {abs, clamp, Pill, Slot, Sound} from '../components/ui';
import {audioSrc, quiz} from '../data';
import {SHORT} from '../layouts';
import {COLORS, FONTS, sec} from '../theme';
import {buildShortTimeline, shiftCycle} from '../timeline/timeline';

const MUSIC = {base: 0.15, duringTimer: 0.08, ramp: 6};

export const Short: React.FC = () => {
  const S = quiz.short;
  const T = useMemo(() => buildShortTimeline(), []);
  const {durationInFrames} = useVideoConfig();
  const scene = shiftCycle(T.cycle, -T.questionIn);
  const hookHighlight = S.hook_text.match(/\b\d+(st|nd|rd|th) grader\b/i)?.[0];

  const musicVolume = (f: number) => {
    const {timerStart, reveal} = T.cycle;
    const duck = interpolate(
      f,
      [timerStart - MUSIC.ramp, timerStart, reveal, reveal + MUSIC.ramp],
      [MUSIC.base, MUSIC.duringTimer, MUSIC.duringTimer, MUSIC.base],
      clamp,
    );
    const fadeOut = interpolate(f, [durationInFrames - sec(2), durationInFrames], [1, 0], clamp);
    return duck * fadeOut;
  };

  return (
    <AbsoluteFill>
      <Background />

      <Slot name="Grade-Pill" from={0}>
        <Pill text={`${quiz.grade_label} ${quiz.subject}`.toUpperCase()} {...SHORT.gradePill} />
      </Slot>

      <Slot name="Hook-Text" from={0} duration={T.questionIn}>
        <HookOut until={T.questionIn}>
          <FadeIn style={abs(SHORT.hookText)} pop>
            <FitText
              width={SHORT.hookText.w}
              height={SHORT.hookText.h}
              maxFontSize={SHORT.hookText.maxFont}
              fontFamily={FONTS.display}
              fontWeight={700}
              color={COLORS.white}
              align="left"
              highlight={hookHighlight ? {text: hookHighlight, color: COLORS.pill} : undefined}
              style={{textShadow: '0 6px 0 rgba(30,27,75,0.25)'}}
            >
              {S.hook_text}
            </FitText>
          </FadeIn>
        </HookOut>
      </Slot>

      <Slot name="Owl" from={0} duration={T.owlEnd}>
        <Owl {...SHORT.owl} height={SHORT.owl.h} popIn={sec(0.2)} jumpAt={T.cycle.reveal} />
      </Slot>

      <Slot name="Question-Scene" from={T.questionIn} duration={T.ctaIn - T.questionIn}>
        <QuestionScene
          layout={SHORT.question}
          cycle={scene}
          explanation2At={T.explanation2 - T.questionIn}
          content={{
            questionText: S.question_text,
            questionVisual: S.question_visual,
            options: S.options,
            correct: S.correct_option,
            explanation: S.explanation_1,
            explanation2: S.explanation_2,
            commentHint: S.comment_hint,
          }}
          audio={{
            voQuestion: 'vo/short-question',
            voReveal: 'vo/short-reveal',
            voExplanation: 'vo/short-explanation-1',
            voExplanation2: 'vo/short-explanation-2',
          }}
        />
      </Slot>

      <Slot name="CTA" from={T.ctaIn}>
        <Cta voAt={T.ctaVo - T.ctaIn} />
      </Slot>

      <Sound name="VO-Hook" id="vo/short-hook" at={T.hookVo} />
      <Slot name="Music" from={0}>
        <Html5Audio src={staticFile(audioSrc('music/quiz-loop'))} loop volume={musicVolume} />
      </Slot>
    </AbsoluteFill>
  );
};

/** Fades the hook out over its last 6 frames so the question card can take its place. */
const HookOut: React.FC<{until: number; children: React.ReactNode}> = ({until, children}) => {
  const frame = useCurrentFrame();
  return <div style={{opacity: interpolate(frame, [until - 6, until], [1, 0], clamp)}}>{children}</div>;
};
