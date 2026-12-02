// Element positions, copied from the layout tables in VIDEO_SPEC.md (top-left coordinates, px).
import type {QuestionLayout} from './components/QuestionScene';
import {sec} from './time';

/** Short, 1080x1920. Safe zone for text: x 60-960, y 200-1560. */
export const SHORT = {
  width: 1080,
  height: 1920,
  gradePill: {x: 60, y: 200, h: 70},
  hookText: {x: 60, y: 300, w: 900, h: 300, maxFont: 76},
  owl: {x: 60, y: 1300, h: 260},
  question: {
    card: {x: 60, y: 300, w: 900, h: 420, radius: 40, slideFrom: 'up'},
    questionText: {x: 100, y: 340, w: 820, h: 140, maxFont: 64, delay: sec(0.2)},
    questionVisual: {x: 100, y: 500, w: 820, h: 180, maxFont: 120, delay: sec(0.4)},
    options: [
      {x: 60, y: 760, w: 900, h: 150},
      {x: 60, y: 930, w: 900, h: 150},
      {x: 60, y: 1100, w: 900, h: 150},
    ],
    optionMaxFont: 64,
    commentHint: {x: 330, y: 1290, w: 420, h: 60, maxFont: 40},
    timer: {x: 720, y: 1300, size: 220},
    bubble: {x: 300, y: 1320, h: 100, tail: 'left'},
    revealBadgeSeconds: 2,
    explain: {x: 300, y: 1300, w: 660, h: 240, maxFont: 42},
  } satisfies QuestionLayout,
  cta: {
    headline: {x: 60, y: 300, w: 900, h: 200, maxFont: 72},
    button: {x: 60, y: 700, w: 900, h: 200},
    url: {x: 60, y: 960, w: 900, h: 130, maxFont: 96},
    owl: {y: 1150, h: 300},
    logo: {y: 1465, size: 84},
  },
};

/** Long video, 1920x1080. */
export const LONG = {
  width: 1920,
  height: 1080,
  qPill: {x: 100, y: 50, h: 60},
  qTag: {x: 440, y: 60, h: 40, font: 32},
  question: {
    card: {x: 100, y: 120, w: 1240, h: 300, radius: 40, slideFrom: 'left'},
    questionText: {x: 150, y: 170, w: 1140, h: 200, maxFont: 72, delay: sec(0.15)},
    options: [
      {x: 100, y: 470, w: 610, h: 130},
      {x: 730, y: 470, w: 610, h: 130},
      {x: 100, y: 620, w: 610, h: 130},
      {x: 730, y: 620, w: 610, h: 130},
    ],
    optionMaxFont: 56,
    timer: {x: 1460, y: 140, size: 260},
    owl: {x: 1480, y: 640, h: 380},
    bubble: {x: 1420, y: 530, h: 90, tail: 'right'},
    explain: {x: 100, y: 790, w: 1240, h: 110, maxFont: 44},
  } satisfies QuestionLayout,
};
