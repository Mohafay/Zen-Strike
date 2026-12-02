// Prints the frames used for preview stills, computed from the real timeline.
import {buildLongTimeline, buildShortTimeline} from '../src/timeline/timeline';
import {FPS, sec} from '../src/time';

const s = buildShortTimeline();
const l = buildLongTimeline();
const q = (n: number) => l.segments.find((x) => x.kind === 'question' && x.question.number === n)!;
const end = l.segments.find((x) => x.kind === 'endCard')!;
const q1 = q(1);
const q13 = q(13);
const c = (seg: typeof q1) => (seg.kind === 'question' ? seg.cycle : (null as never));

const frames = {
  short: {
    '01-hook': sec(1.5),
    '02-options': s.cycle.optionPops.at(-1)! + sec(0.4),
    '03-mid-timer': s.cycle.timerStart + Math.floor(s.cycle.timerFrames / 2),
    '04-reveal-minus-1': s.cycle.reveal - 1,
    '05-reveal': s.cycle.reveal,
    '06-explanation-1': s.explanation1 + sec(1),
    '07-explanation-2': s.explanation2 + sec(1),
    '08-cta': s.ctaVo + sec(3),
  },
  long: {
    '01-intro': sec(11),
    '02-q01-options': q1.from + c(q1).timerStart + sec(3),
    '03-q01-reveal': q1.from + c(q1).reveal,
    '04-q01-explanation': q1.from + c(q1).explanationStart + sec(1.5),
    '05-q13-mid-timer': q13.from + c(q13).timerStart + sec(4),
    '06-q13-reveal': q13.from + c(q13).reveal,
    '07-q13-explanation': q13.from + c(q13).explanationStart + sec(1.5),
    '08-end-card': end.from + end.duration - sec(2),
  },
};
const fmt = (f: number) => `${Math.floor(f / FPS / 60)}:${String(((f / FPS) % 60).toFixed(2)).padStart(5, '0')}`;
if (process.argv.includes('--json')) {
  console.log(JSON.stringify(frames));
} else {
  console.log(`Short: ${s.durationInFrames} frames (${fmt(s.durationInFrames)})`);
  console.log(`  hook VO ${fmt(s.hookVo)}, question ${fmt(s.questionIn)}, pops ${s.cycle.optionPops.map(fmt).join(' ')}`);
  console.log(`  timer ${fmt(s.cycle.timerStart)} -> reveal ${fmt(s.cycle.reveal)} (frame ${s.cycle.reveal}), expl ${fmt(s.explanation1)} / ${fmt(s.explanation2)}, CTA ${fmt(s.ctaIn)}`);
  console.log(`Long: ${l.durationInFrames} frames (${fmt(l.durationInFrames)})`);
  for (const seg of l.segments) {
    const name = seg.kind === 'question' ? `Q${seg.question.number}` : seg.kind === 'level' ? `Level ${seg.level}` : seg.kind;
    console.log(`  ${fmt(seg.from).padStart(8)}  ${name.padEnd(9)} ${(seg.duration / FPS).toFixed(1)}s${seg.kind === 'question' ? `  reveal +${(seg.cycle.reveal / FPS).toFixed(2)}s` : ''}`);
  }
}
