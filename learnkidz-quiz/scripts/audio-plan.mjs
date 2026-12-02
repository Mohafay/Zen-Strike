// Which audio files exist, derived from data/questions.json. File ids here are the
// same ids the Remotion timeline looks up in src/generated/audio-manifest.json.
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
export const quiz = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'questions.json'), 'utf8'));

export const qid = (n) => `long-q${String(n).padStart(2, '0')}`;

export function voLines() {
  const s = quiz.short;
  const l = quiz.long;
  const lines = [
    ['short-hook', s.vo_hook],
    ['short-question', s.vo_question],
    ['short-reveal', s.vo_reveal],
    ['short-explanation-1', s.vo_explanation_1],
    ['short-explanation-2', s.vo_explanation_2],
    ['short-cta', s.vo_cta],
  ].map(([id, text]) => ({id, text, speed: s.voice_speed}));

  const long = [['long-intro', l.vo_intro]];
  for (const [n, card] of Object.entries(l.level_cards)) long.push([`long-level-${n}`, card.vo]);
  for (const q of l.questions) {
    long.push([`${qid(q.number)}-question`, q.vo_question]);
    long.push([`${qid(q.number)}-reveal`, q.vo_reveal]);
    long.push([`${qid(q.number)}-explanation`, q.vo_explanation]);
  }
  long.push(['long-mid-cta', l.mid_cta.vo]);
  long.push(['long-outro', l.outro.vo]);
  return [...lines, ...long.map(([id, text]) => ({id, text, speed: l.voice_speed}))];
}

export const SFX = [
  {id: 'whoosh', seconds: 0.8, prompt: 'quick soft cartoon whoosh swipe transition, clean, no music'},
  {id: 'pop', seconds: 0.5, prompt: 'single short bright bubbly cartoon pop, clean, no reverb'},
  {id: 'tick', seconds: 0.5, prompt: 'single crisp wooden clock tick, one click only, dry'},
  {id: 'ding', seconds: 1.5, prompt: 'bright happy correct-answer ding chime, game show, single hit'},
  {id: 'cheer', seconds: 2.5, prompt: 'short excited cheer from a small group of children, yay, clapping'},
  {id: 'levelup', seconds: 2.0, prompt: 'cheerful video game level up jingle, rising arpeggio, bright synth, kids game'},
];

export const MUSIC = {
  id: 'quiz-loop',
  seconds: 90,
  prompt:
    'Upbeat, light, playful instrumental background music for a kids educational quiz video. ' +
    'Ukulele, glockenspiel, soft claps and light percussion, 115 BPM, major key, steady energy, ' +
    'no vocals, no big intro or ending so it loops seamlessly.',
};

export function loadEnv(file) {
  const out = {...process.env};
  if (fs.existsSync(file)) {
    for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && !(m[1] in process.env)) out[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
    }
  }
  return out;
}
