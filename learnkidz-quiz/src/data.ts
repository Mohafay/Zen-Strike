import raw from '../data/questions.json';
import manifest from './generated/audio-manifest.json';

export type OptionKey = 'A' | 'B' | 'C' | 'D';

export type LongQuestion = {
  number: number;
  level: number;
  level_name: string;
  topic_tag: string;
  question_text: string;
  options: Partial<Record<OptionKey, string>>;
  correct_option: OptionKey;
  timer_seconds: number;
  explanation_text: string;
};

export type ShortData = {
  question_text: string;
  question_visual: string;
  options: Partial<Record<OptionKey, string>>;
  correct_option: OptionKey;
  timer_seconds: number;
  hook_text: string;
  explanation_1: string;
  explanation_2: string;
  comment_hint: string;
  cta_headline: string;
  cta_button: string;
  cta_url_text: string;
};

export type Quiz = {
  grade_label: string;
  subject: string;
  topic: string;
  short: ShortData;
  long: {
    intro_title: string;
    intro_subtitle: string;
    intro_pill: string;
    intro_cta_text: string;
    level_cards: Record<string, {title: string; subtitle: string; vo: string}>;
    mid_cta: {line1: string; line2: string; vo: string; insert_after_question: number};
    outro: {headline: string; tiers: [string, string, number][]; cta: string; vo: string};
    questions: LongQuestion[];
  };
};

export const quiz = raw as unknown as Quiz;

const durations = manifest as Record<string, number>;

/** Real measured duration (seconds) of an audio file id such as "vo/short-hook". */
export const audioSeconds = (id: string): number => {
  const d = durations[id];
  if (d === undefined) throw new Error(`Audio "${id}" missing. Run: npm run audio`);
  return d;
};

export const audioSrc = (id: string) => `audio/${id}.mp3`;

export const qid = (n: number) => `long-q${String(n).padStart(2, '0')}`;

export const optionKeys = (o: Partial<Record<OptionKey, string>>) =>
  (['A', 'B', 'C', 'D'] as OptionKey[]).filter((k) => o[k] !== undefined);
