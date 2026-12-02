import React, {useMemo} from 'react';
import {AbsoluteFill, Html5Audio, interpolate, staticFile, useVideoConfig} from 'remotion';
import {Background} from '../components/Background';
import {QuestionScene} from '../components/QuestionScene';
import {EndCard, Intro, LevelCard, MidCta} from '../components/Scenes';
import {clamp, Pill, Slot} from '../components/ui';
import {FitText} from '../components/FitText';
import {audioSrc, qid, quiz} from '../data';
import {LONG} from '../layouts';
import {COLORS, FONTS, sec} from '../theme';
import {buildLongTimeline, LongSegment} from '../timeline/timeline';

const MUSIC_VOLUME = 0.1;

export const Long: React.FC = () => {
  const {segments} = useMemo(() => buildLongTimeline(), []);
  const {durationInFrames} = useVideoConfig();
  const total = quiz.long.questions.length;
  const musicVolume = (f: number) =>
    MUSIC_VOLUME *
    interpolate(f, [0, sec(0.5), durationInFrames - sec(2), durationInFrames], [0, 1, 1, 0], clamp);

  return (
    <AbsoluteFill>
      <Background />
      {segments.map((seg) => (
        <Slot key={segmentName(seg)} name={segmentName(seg)} from={seg.from} duration={seg.duration}>
          <SegmentView seg={seg} total={total} />
        </Slot>
      ))}
      <Slot name="Music" from={0}>
        <Html5Audio src={staticFile(audioSrc('music/quiz-loop'))} loop volume={musicVolume} />
      </Slot>
    </AbsoluteFill>
  );
};

const segmentName = (s: LongSegment) => {
  switch (s.kind) {
    case 'intro':
      return 'Intro';
    case 'level':
      return `Level-${s.level}`;
    case 'question':
      return `Question-${s.question.number}`;
    case 'midCta':
      return 'Mid-CTA';
    case 'endCard':
      return 'End-Card';
  }
};

const SegmentView: React.FC<{seg: LongSegment; total: number}> = ({seg, total}) => {
  switch (seg.kind) {
    case 'intro':
      return <Intro />;
    case 'level':
      return <LevelCard level={seg.level} />;
    case 'midCta':
      return <MidCta />;
    case 'endCard':
      return <EndCard />;
    case 'question': {
      const q = seg.question;
      const id = qid(q.number);
      return (
        <>
          <Slot name="Q-Pill" from={0}>
            <Pill name="Q-Pill" text={`Question ${q.number}/${total}`} {...LONG.qPill} />
          </Slot>
          <Slot name="Q-Tag" from={0}>
            <div style={{position: 'absolute', left: LONG.qTag.x, top: LONG.qTag.y}}>
              <FitText
                width={1240 + 100 - LONG.qTag.x}
                height={LONG.qTag.h}
                maxFontSize={LONG.qTag.font}
                fontFamily={FONTS.body}
                fontWeight={800}
                color={COLORS.white}
                align="left"
                maxLines={1}
              >
                {q.topic_tag}
              </FitText>
            </div>
          </Slot>
          <QuestionScene
            layout={LONG.question}
            cycle={seg.cycle}
            content={{
              questionText: q.question_text,
              options: q.options,
              correct: q.correct_option,
              explanation: q.explanation_text,
            }}
            audio={{
              voQuestion: `vo/${id}-question`,
              voReveal: `vo/${id}-reveal`,
              voExplanation: `vo/${id}-explanation`,
            }}
          />
        </>
      );
    }
  }
};
