// All timings are computed here, in frames, from the real measured voiceover durations.
// Components only read these numbers, so a new questions.json + `npm run audio` re-times everything.
import {FPS, sec} from '../time';
import {audioSeconds, LongQuestion, optionKeys, qid, quiz, ShortData} from '../data';

/** Frames needed to play an audio file completely (rounded up). */
export const audioFrames = (id: string) => Math.ceil(audioSeconds(id) * FPS);

export type QuestionCycle = {
  voQuestionStart: number;
  voQuestionEnd: number;
  optionPops: number[];
  timerStart: number;
  timerFrames: number;
  /** Frame the timer hits 0. Reveal, ding, cheer and VO-Reveal all start on this exact frame. */
  reveal: number;
  explanationStart: number;
  duration: number;
};

const POP_GAP = sec(0.4);

// ---------------------------------------------------------------- Long video

/** Long-video question cycle, per VIDEO_SPEC "Question cycle". */
export function longQuestionCycle(q: LongQuestion): QuestionCycle {
  const id = qid(q.number);
  const voQuestionStart = sec(0.5);
  const voQuestionEnd = voQuestionStart + audioFrames(`vo/${id}-question`);
  const optionPops = optionKeys(q.options).map((_, i) => voQuestionEnd + i * POP_GAP);
  const timerStart = optionPops[0] + sec(2.0);
  const timerFrames = q.timer_seconds * FPS;
  const reveal = timerStart + timerFrames;
  const explanationStart = reveal + audioFrames(`vo/${id}-reveal`);
  const duration = explanationStart + audioFrames(`vo/${id}-explanation`) + sec(0.5);
  return {voQuestionStart, voQuestionEnd, optionPops, timerStart, timerFrames, reveal, explanationStart, duration};
}

export type LongSegment =
  | {kind: 'intro'; from: number; duration: number}
  | {kind: 'level'; level: number; from: number; duration: number}
  | {kind: 'question'; question: LongQuestion; cycle: QuestionCycle; from: number; duration: number}
  | {kind: 'midCta'; from: number; duration: number}
  | {kind: 'endCard'; from: number; duration: number};

type WithoutFrom<T> = T extends unknown ? Omit<T, 'from'> : never;

export const INTRO_CTA_AT = sec(10); // spec: small grown-ups line from 10 s

export function buildLongTimeline() {
  const L = quiz.long;
  const segments: LongSegment[] = [];
  let cursor = 0;
  const push = (s: WithoutFrom<LongSegment>) => {
    segments.push({...s, from: cursor} as LongSegment);
    cursor += s.duration;
  };

  push({kind: 'intro', duration: Math.max(INTRO_CTA_AT + sec(3), sec(0.5) + audioFrames('vo/long-intro') + sec(1))});

  let currentLevel = 0;
  for (const q of L.questions) {
    if (q.level !== currentLevel) {
      currentLevel = q.level;
      push({
        kind: 'level',
        level: q.level,
        duration: Math.max(sec(3), sec(0.4) + audioFrames(`vo/long-level-${q.level}`) + sec(0.6)),
      });
    }
    const cycle = longQuestionCycle(q);
    push({kind: 'question', question: q, cycle, duration: cycle.duration});
    if (q.number === L.mid_cta.insert_after_question) {
      push({kind: 'midCta', duration: sec(0.5) + audioFrames('vo/long-mid-cta') + sec(1.2)});
    }
  }
  push({kind: 'endCard', duration: sec(0.5) + audioFrames('vo/long-outro') + sec(3)});
  return {segments, durationInFrames: cursor};
}

/**
 * Estimated start frame of each sentence of a voiceover line, proportional to character
 * position. Used to time on-screen items (end-card tiers, CTA) to what the voice is saying.
 */
export function sentenceCues(text: string, audioId: string, offset: number): number[] {
  const sentences = text.match(/[^.!?]+[.!?]+\s*/g) ?? [text];
  const total = text.length;
  const frames = audioFrames(audioId);
  let chars = 0;
  return sentences.map((s) => {
    const at = offset + Math.round((chars / total) * frames);
    chars += s.length;
    return at;
  });
}

// ---------------------------------------------------------------- Short

export type ShortTimeline = {
  hookVo: number;
  questionIn: number;
  cycle: QuestionCycle; // absolute frames
  bubbleEnd: number;
  explanation1: number;
  explanation2: number;
  ctaIn: number;
  ctaVo: number;
  owlEnd: number;
  durationInFrames: number;
};

export function buildShortTimeline(s: ShortData = quiz.short): ShortTimeline {
  const hookVo = sec(0.2);
  const questionIn = Math.max(sec(3.0), hookVo + audioFrames('vo/short-hook') + sec(0.2));
  const voQuestionStart = questionIn;
  const voQuestionEnd = voQuestionStart + audioFrames('vo/short-question');
  const optionPops = optionKeys(s.options).map((_, i) => voQuestionEnd + i * POP_GAP);
  // Spec target: options 5.4 / 5.8 / 6.2, timer 7.0 -> 1.6 s after the first pop.
  const timerStart = optionPops[0] + sec(1.6);
  const timerFrames = s.timer_seconds * FPS;
  const reveal = timerStart + timerFrames;
  const bubbleEnd = reveal + sec(2);
  const explanation1 = Math.max(bubbleEnd, reveal + audioFrames('vo/short-reveal') + sec(0.2));
  const explanation2 = explanation1 + audioFrames('vo/short-explanation-1') + sec(0.3);
  const ctaIn = explanation2 + audioFrames('vo/short-explanation-2') + sec(0.6);
  const ctaVo = ctaIn + sec(0.4);
  const durationInFrames = ctaVo + audioFrames('vo/short-cta') + sec(2.0);
  return {
    hookVo,
    questionIn,
    cycle: {
      voQuestionStart,
      voQuestionEnd,
      optionPops,
      timerStart,
      timerFrames,
      reveal,
      explanationStart: explanation1,
      duration: ctaIn,
    },
    bubbleEnd,
    explanation1,
    explanation2,
    ctaIn,
    ctaVo,
    owlEnd: ctaIn,
    durationInFrames,
  };
}

/** Same cycle with every frame moved by `delta` (e.g. absolute -> scene-relative). */
export const shiftCycle = (c: QuestionCycle, delta: number): QuestionCycle => ({
  ...c,
  voQuestionStart: c.voQuestionStart + delta,
  voQuestionEnd: c.voQuestionEnd + delta,
  optionPops: c.optionPops.map((f) => f + delta),
  timerStart: c.timerStart + delta,
  reveal: c.reveal + delta,
  explanationStart: c.explanationStart + delta,
  duration: c.duration + delta,
});
