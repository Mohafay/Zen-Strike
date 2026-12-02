import React, {useEffect, useMemo, useState} from 'react';
import {continueRender, delayRender} from 'remotion';
import {measureText} from '@remotion/layout-utils';
import {fontsReady} from '../theme';

let fontsLoaded = false;
fontsReady.then(() => {
  fontsLoaded = true;
});

/** Renders nothing measurable until the web fonts are loaded, so measurements are exact. */
const useFontsLoaded = () => {
  const [ready, setReady] = useState(fontsLoaded);
  const [handle] = useState(() => (fontsLoaded ? null : delayRender('Waiting for fonts')));
  useEffect(() => {
    if (handle === null) return;
    fontsReady.then(() => {
      setReady(true);
      continueRender(handle);
    });
  }, [handle]);
  return ready;
};

type FitOptions = {
  text: string;
  width: number;
  height: number;
  maxFontSize: number;
  minFontSize?: number;
  fontFamily: string;
  fontWeight: number;
  lineHeight?: number;
  maxLines?: number;
};

/** Largest font size (step 1 px) at which the text word-wraps inside width x height. */
export function fitFontSize(o: FitOptions): number {
  const {text, width, height, maxFontSize, minFontSize = 16, fontFamily, fontWeight, lineHeight = 1.15} = o;
  const words = text.split(/\s+/).filter(Boolean);
  for (let size = maxFontSize; size > minFontSize; size -= 1) {
    const measure = (t: string) =>
      measureText({text: t, fontFamily, fontSize: size, fontWeight: String(fontWeight)}).width;
    const space = measure('a a') - measure('aa');
    let lines = 1;
    let lineWidth = 0;
    let fits = true;
    for (const w of words) {
      const ww = measure(w);
      if (ww > width) {
        fits = false;
        break;
      }
      const next = lineWidth === 0 ? ww : lineWidth + space + ww;
      if (next > width) {
        lines += 1;
        lineWidth = ww;
      } else {
        lineWidth = next;
      }
    }
    // 2% safety margin for sub-pixel differences between canvas measuring and DOM layout.
    if (fits && lines * size * lineHeight <= height && (!o.maxLines || lines <= o.maxLines)) {
      return Math.floor(size * 0.98);
    }
  }
  return minFontSize;
}

type Props = Omit<FitOptions, 'text'> & {
  children: string;
  color?: string;
  align?: 'left' | 'center' | 'right';
  verticalAlign?: 'top' | 'center' | 'bottom';
  /** Substring rendered in another color, e.g. "4th grader". */
  highlight?: {text: string; color: string};
  style?: React.CSSProperties;
  name?: string;
};

/** Text box that shrinks its font until the text fits (spec hard rule 4: never overflow). */
export const FitText: React.FC<Props> = ({
  children,
  color = '#1E1B4B',
  align = 'center',
  verticalAlign = 'center',
  highlight,
  style,
  name,
  ...fit
}) => {
  const ready = useFontsLoaded();
  const fontSize = useMemo(
    () => (ready ? fitFontSize({...fit, text: children}) : fit.maxFontSize),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ready, children, fit.width, fit.height, fit.maxFontSize, fit.fontFamily, fit.fontWeight],
  );

  let content: React.ReactNode = children;
  if (highlight && children.includes(highlight.text)) {
    const [before, after] = children.split(highlight.text);
    content = (
      <>
        {before}
        <span style={{color: highlight.color}}>{highlight.text}</span>
        {after}
      </>
    );
  }

  return (
    <div
      data-name={name}
      style={{
        width: fit.width,
        height: fit.height,
        display: 'flex',
        alignItems: verticalAlign === 'top' ? 'flex-start' : verticalAlign === 'bottom' ? 'flex-end' : 'center',
        justifyContent: align === 'left' ? 'flex-start' : align === 'right' ? 'flex-end' : 'center',
        visibility: ready ? 'visible' : 'hidden',
        ...style,
      }}
    >
      <div
        style={{
          fontFamily: fit.fontFamily,
          fontWeight: fit.fontWeight,
          fontSize,
          lineHeight: fit.lineHeight ?? 1.15,
          color,
          textAlign: align,
          width: '100%',
          overflowWrap: 'normal',
        }}
      >
        {content}
      </div>
    </div>
  );
};
