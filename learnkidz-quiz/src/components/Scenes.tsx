// Full-screen scenes: Intro, LevelCard, Cta (Short CTA + mid-video CTA), EndCard.
import React from 'react';
import {interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {COLORS, FONTS, sec} from '../theme';
import {quiz} from '../data';
import {LONG, SHORT} from '../layouts';
import {FitText} from './FitText';
import {Owl} from './Owl';
import {abs, clamp, Confetti, Pill, popScale, SFX_VOLUME, slideIn, Slot, Sound, Star, Wordmark} from './ui';
import {FadeIn} from './QuestionScene';
import {INTRO_CTA_AT, sentenceCues} from '../timeline/timeline';

/** Slides up + fades in from the slot start. */
const Rise: React.FC<{style: React.CSSProperties; children: React.ReactNode; distance?: number}> = ({
  style,
  children,
  distance = 60,
}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const p = slideIn(frame, fps, 0.4);
  return <div style={{...style, opacity: p, transform: `translateY(${(1 - p) * distance}px)`}}>{children}</div>;
};

const Pop: React.FC<{style: React.CSSProperties; children: React.ReactNode}> = ({style, children}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  return <div style={{...style, transform: `scale(${popScale(frame, fps)})`, opacity: interpolate(frame, [0, 3], [0, 1], clamp)}}>{children}</div>;
};

const YellowButton: React.FC<{box: {x: number; y: number; w: number; h: number}; text: string; maxFont: number; name: string}> = ({
  box,
  text,
  maxFont,
  name,
}) => (
  <div
    data-name={name}
    style={{
      ...abs(box),
      background: COLORS.pill,
      borderRadius: Math.min(50, box.h / 2),
      boxShadow: '0 10px 0 #E0A800',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    }}
  >
    <FitText width={box.w - 80} height={box.h - 40} maxFontSize={maxFont} fontFamily={FONTS.display} fontWeight={700} color={COLORS.ink}>
      {text}
    </FitText>
  </div>
);

// ---------------------------------------------------------------- Intro (long)

export const Intro: React.FC = () => {
  const L = quiz.long;
  const W = LONG.width;
  return (
    <>
      <Slot name="Intro-Owl" from={0}>
        <Owl x={170} y={300} height={480} popIn={sec(0.3)} jumpAt={sec(0.8)} />
      </Slot>
      <Slot name="Intro-Title" from={sec(0.3)}>
        <Pop style={abs({x: 720, y: 250, w: 1080, h: 180})}>
          <FitText width={1080} height={180} maxFontSize={130} fontFamily={FONTS.display} fontWeight={700} color={COLORS.white} maxLines={1}>
            {L.intro_title}
          </FitText>
        </Pop>
      </Slot>
      <Slot name="Intro-Subtitle" from={sec(0.8)}>
        <Rise style={abs({x: 720, y: 440, w: 1080, h: 120})}>
          <FitText width={1080} height={120} maxFontSize={90} fontFamily={FONTS.display} fontWeight={600} color={COLORS.pill} maxLines={1}>
            {L.intro_subtitle}
          </FitText>
        </Rise>
      </Slot>
      <Slot name="Intro-Pill" from={sec(1.3)}>
        <Rise style={{position: 'absolute', left: 720, top: 610, width: 1080, display: 'flex', justifyContent: 'center'}}>
          <Pill name="Intro-Pill" text={L.intro_pill} h={76} />
        </Rise>
      </Slot>
      <Slot name="Intro-CTA" from={INTRO_CTA_AT}>
        <Rise style={abs({x: (W - 1100) / 2, y: 900, w: 1100, h: 80})}>
          <div style={{width: '100%', height: '100%', borderRadius: 40, background: 'rgba(30,27,75,0.55)', display: 'flex', alignItems: 'center', justifyContent: 'center'}}>
            <FitText width={1020} height={60} maxFontSize={42} fontFamily={FONTS.body} fontWeight={800} color={COLORS.white} maxLines={1}>
              {L.intro_cta_text}
            </FitText>
          </div>
        </Rise>
      </Slot>
      <Sound name="SFX-Whoosh" id="sfx/whoosh" at={sec(0.2)} volume={SFX_VOLUME.whoosh} />
      <Sound name="VO-Intro" id="vo/long-intro" at={sec(0.5)} />
    </>
  );
};

// ---------------------------------------------------------------- LevelCard (long)

export const LevelCard: React.FC<{level: number}> = ({level}) => {
  const card = quiz.long.level_cards[String(level)];
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const glow = interpolate(frame, [0, fps * 0.5], [0, 1], clamp);
  return (
    <>
      <div
        style={{
          position: 'absolute',
          left: 960 - 520,
          top: 540 - 520,
          width: 1040,
          height: 1040,
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0) 65%)',
          opacity: glow,
        }}
      />
      <Slot name="Level-Owl" from={0}>
        <Owl x={250} y={330} height={420} popIn={0} jumpAt={sec(0.3)} />
      </Slot>
      <Slot name="Level-Title" from={sec(0.1)}>
        <Pop style={abs({x: 760, y: 280, w: 960, h: 280})}>
          <FitText width={960} height={280} maxFontSize={230} fontFamily={FONTS.display} fontWeight={700} color={COLORS.white} maxLines={1}>
            {card.title}
          </FitText>
        </Pop>
      </Slot>
      <Slot name="Level-Subtitle" from={sec(0.5)}>
        <Rise style={abs({x: 760, y: 590, w: 960, h: 130})}>
          <FitText width={960} height={130} maxFontSize={100} fontFamily={FONTS.display} fontWeight={600} color={COLORS.pill} maxLines={1}>
            {card.subtitle}
          </FitText>
        </Rise>
      </Slot>
      <Slot name="Confetti" from={sec(0.1)} duration={sec(2)}>
        <Confetti count={70} />
      </Slot>
      <Sound name="SFX-Level-Up" id="sfx/levelup" at={0} volume={SFX_VOLUME.levelup} />
      <Sound name="VO-Level" id={`vo/long-level-${level}`} at={sec(0.4)} />
    </>
  );
};

// ---------------------------------------------------------------- Cta

/** Short's full-screen CTA (parents). Times are relative to the CTA start. */
export const Cta: React.FC<{voAt: number}> = ({voAt}) => {
  const S = quiz.short;
  const C = SHORT.cta;
  return (
    <>
      <Slot name="CTA-Headline" from={0}>
        <Rise style={abs(C.headline)}>
          <FitText width={C.headline.w} height={C.headline.h} maxFontSize={C.headline.maxFont} fontFamily={FONTS.display} fontWeight={700} color={COLORS.white}>
            {S.cta_headline}
          </FitText>
        </Rise>
      </Slot>
      <Slot name="CTA-Button" from={sec(0.4)}>
        <Pop style={abs({...C.button, x: 0, y: 0, w: 1080, h: 1920})}>
          <YellowButton name="CTA-Button" box={C.button} text={S.cta_button} maxFont={64} />
        </Pop>
      </Slot>
      <Slot name="CTA-URL" from={sec(0.8)}>
        <Rise style={abs(C.url)}>
          <FitText width={C.url.w} height={C.url.h} maxFontSize={C.url.maxFont} fontFamily={FONTS.display} fontWeight={700} color={COLORS.white} maxLines={1}>
            {S.cta_url_text}
          </FitText>
        </Rise>
      </Slot>
      <Slot name="CTA-Owl" from={sec(1.0)}>
        <Owl x={(SHORT.width - C.owl.h) / 2} y={C.owl.y} height={C.owl.h} popIn={0} />
      </Slot>
      <Slot name="CTA-Logo" from={sec(1.3)}>
        <Rise style={{position: 'absolute', left: 0, width: SHORT.width, top: C.logo.y, display: 'flex', justifyContent: 'center'}}>
          <Wordmark size={C.logo.size} />
        </Rise>
      </Slot>
      <Sound name="SFX-Whoosh" id="sfx/whoosh" at={0} volume={SFX_VOLUME.whoosh} />
      <Sound name="VO-CTA" id="vo/short-cta" at={voAt} />
    </>
  );
};

/** Mid-video CTA (grown-ups), long video. */
export const MidCta: React.FC = () => {
  const M = quiz.long.mid_cta;
  return (
    <>
      <Slot name="Mid-CTA-Owl" from={0}>
        <Owl x={180} y={330} height={440} popIn={0} jumpAt={sec(0.4)} />
      </Slot>
      <Slot name="Mid-CTA-Line-1" from={sec(0.2)}>
        <Pop style={abs({x: 720, y: 220, w: 1080, h: 200})}>
          <FitText width={1080} height={200} maxFontSize={140} fontFamily={FONTS.display} fontWeight={700} color={COLORS.white} maxLines={1}>
            {M.line1}
          </FitText>
        </Pop>
      </Slot>
      <Slot name="Mid-CTA-Line-2" from={sec(3.0)}>
        <Pop style={abs({x: 0, y: 0, w: 1920, h: 1080})}>
          <YellowButton name="Mid-CTA-Line-2" box={{x: 720, y: 500, w: 1080, h: 220}} text={M.line2} maxFont={64} />
        </Pop>
      </Slot>
      <Slot name="Confetti" from={sec(0.2)} duration={sec(2)}>
        <Confetti count={70} />
      </Slot>
      <Sound name="SFX-Whoosh" id="sfx/whoosh" at={0} volume={SFX_VOLUME.whoosh} />
      <Sound name="SFX-Cheer" id="sfx/cheer" at={sec(0.2)} volume={SFX_VOLUME.cheer} />
      <Sound name="VO-Mid-CTA" id="vo/long-mid-cta" at={sec(0.5)} />
    </>
  );
};

// ---------------------------------------------------------------- EndCard (long)

const TIER_COLORS = [COLORS.options.D, COLORS.options.B, COLORS.options.A];

export const EndCard: React.FC = () => {
  const O = quiz.long.outro;
  const voAt = sec(0.5);
  const cues = sentenceCues(O.vo, 'vo/long-outro', voAt);
  // Sentence 0 is the lead-in; tiers follow one per sentence; the "Grown-ups" sentence brings the CTA.
  const tierAt = O.tiers.map((_, i) => cues[i + 1] ?? sec(1.5 + i));
  const ctaSentence = O.vo.match(/[^.!?]+[.!?]+\s*/g)?.findIndex((s) => /grown-ups/i.test(s)) ?? -1;
  const ctaAt = ctaSentence >= 0 ? cues[ctaSentence] : cues[cues.length - 1];
  const rowH = 130;
  return (
    <>
      <Slot name="End-Headline" from={0}>
        <Pop style={abs({x: 100, y: 70, w: 1240, h: 150})}>
          <FitText width={1240} height={150} maxFontSize={110} fontFamily={FONTS.display} fontWeight={700} color={COLORS.white} maxLines={1}>
            {O.headline}
          </FitText>
        </Pop>
      </Slot>
      {O.tiers.map(([range, label, stars], i) => (
        <Slot key={range} name={`End-Tier-${i + 1}`} from={tierAt[i]}>
          <Pop style={abs({x: 160, y: 260 + i * (rowH + 30), w: 1120, h: rowH})}>
            <div
              style={{
                width: '100%',
                height: '100%',
                background: COLORS.white,
                borderRadius: 36,
                boxShadow: '0 8px 0 rgba(30,27,75,0.18)',
                display: 'flex',
                alignItems: 'center',
                padding: '0 36px',
                gap: 30,
              }}
            >
              <div style={{width: 230, flexShrink: 0}}>
                <FitText width={230} height={90} maxFontSize={68} fontFamily={FONTS.display} fontWeight={700} color={TIER_COLORS[i % TIER_COLORS.length]} maxLines={1} align="left">
                  {range}
                </FitText>
              </div>
              <FitText width={520} height={90} maxFontSize={60} fontFamily={FONTS.display} fontWeight={600} color={COLORS.ink} maxLines={1} align="left">
                {label}
              </FitText>
              <div style={{display: 'flex', gap: 6, marginLeft: 'auto'}}>
                {[0, 1, 2].map((s) => (
                  <Star key={s} size={84} filled={s < stars} />
                ))}
              </div>
            </div>
          </Pop>
        </Slot>
      ))}
      <Slot name="End-CTA" from={ctaAt}>
        <Pop style={abs({x: 0, y: 0, w: 1920, h: 1080})}>
          <YellowButton name="End-CTA" box={{x: 160, y: 760, w: 1120, h: 170}} text={O.cta} maxFont={64} />
        </Pop>
      </Slot>
      <Slot name="End-Owl" from={0}>
        <Owl x={1420} y={420} height={420} popIn={sec(0.2)} jumpAt={tierAt[0]} />
      </Slot>
      <Slot name="End-Logo" from={sec(0.6)}>
        <Rise style={{position: 'absolute', left: 1380, width: 500, top: 880, display: 'flex', justifyContent: 'center'}}>
          <Wordmark size={84} />
        </Rise>
      </Slot>
      <Sound name="SFX-Whoosh" id="sfx/whoosh" at={0} volume={SFX_VOLUME.whoosh} />
      {tierAt.map((f, i) => (
        <Sound key={i} name={`SFX-Pop-Tier-${i + 1}`} id="sfx/pop" at={f} volume={SFX_VOLUME.pop} />
      ))}
      <Sound name="SFX-Ding-CTA" id="sfx/ding" at={ctaAt} volume={SFX_VOLUME.ding * 0.7} />
      <Sound name="VO-Outro" id="vo/long-outro" at={voAt} />
    </>
  );
};
