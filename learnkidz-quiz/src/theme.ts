import {loadFont as loadFredoka} from '@remotion/google-fonts/Fredoka';
import {loadFont as loadNunito} from '@remotion/google-fonts/Nunito';

const fredoka = loadFredoka('normal', {weights: ['600', '700'], subsets: ['latin']});
const nunito = loadNunito('normal', {weights: ['700', '800'], subsets: ['latin']});

export const FONTS = {
  display: fredoka.fontFamily,
  body: nunito.fontFamily,
};

/** Resolves once both font families are ready, so text can be measured. */
export const fontsReady = Promise.all([fredoka.waitUntilDone(), nunito.waitUntilDone()]);

export const COLORS = {
  bgFrom: '#6B5BFF',
  bgTo: '#3FA9FF',
  ink: '#1E1B4B',
  white: '#FFFFFF',
  pill: '#FFC93C',
  options: {A: '#FF5A72', B: '#3FA2F7', C: '#FFA928', D: '#2DCB73'} as Record<string, string>,
  explanation: '#1E1B4B',
  bulb: '#FFC93C',
  dimOverlay: '#6B7BFF',
  check: '#2DCB73',
  timerGreen: '#8BC34A',
  timerYellow: '#F5C518',
  timerRed: '#FF4D4D',
  timesUp: '#FF4D4D',
};

export {FPS, sec} from './time';
