# LearnKidz quiz videos — build spec

Two quiz videos for LearnKidz (learnkidz.com), a free K-12 practice-test platform, focused on the US.
All content (questions, answers, voiceover lines, CTAs) is in `questions.json`. Answers were verified twice; do not change any question, option, answer or explanation.

- **Short**: 1080x1920, 30 fps, ~31 s, one question (0.9 or 0.89), 3 options, 5 s timer. For YouTube Shorts, Reels, TikTok, Facebook. Speaks to PARENTS.
- **Long**: 1920x1080, 25 or 30 fps, ~9:30, 20 questions in 4 levels (easy to hard), intro, 4 level cards, mid-video CTA after Q12, end card with score tiers. Will be "made for kids" on YouTube, so the CTA is spoken inside the video and addressed to "grown-ups".

## Style (copy of a reference quiz video)

- Background: full-frame linear gradient #6B5BFF (top-left) to #3FA9FF (bottom-right), plus 8 faint floating characters (0-9, +, ×, ÷, =) in white at 10% opacity, sizes 80-160 px, drifting slowly.
- Fonts: Fredoka (Bold/SemiBold) for titles, questions, answers, timer. Nunito Bold for small text. Use Creatomate built-in fonts if available; otherwise the closest rounded sans available.
- Colors: pill #FFC93C with text #1E1B4B · question card #FFFFFF, text #1E1B4B · option A #FF5A72, B #3FA2F7, C #FFA928, D #2DCB73 · explanation bar #1E1B4B with white text and a yellow lightbulb · timer ring #8BC34A → #F5C518 → #FF4D4D.
- Option button: rounded rectangle (radius 30) in its color, white circle on the left with the letter in the option color, answer text in white.
- Timer: white filled circle with the number (Fredoka Bold, #1E1B4B) and a ring around it that drains over the timer duration and changes color green → yellow → red. At zero, the circle shows "Time's up!" in #FF4D4D.
- Reveal (on the exact frame the timer reaches 0, no gap): correct option gets a white 8 px outline and a check-mark icon (white check in a green circle); the other options fade to ~35% (overlay #6B7BFF at 65%); the owl jumps; a white speech bubble "Answer X!" appears; confetti falls for ~2 s.
- Then a dark explanation bar slides up with the one-line explanation.
- Mascot: the LearnKidz owl, `learnkidz-owl.svg` (viewBox 0 0 100 100, only ellipses, circles, polygons, a rect and a line). Rebuild it from Creatomate shape elements inside a composition if that avoids hosting a file; otherwise host the SVG/PNG. Idle: gentle 8 px up-and-down bob. Reveal: 40 px jump.
- Motion: question card slides in (0.4 s), options pop in one by one 0.4 s apart with a scale pop (0.25 s), CTA elements slide/fade in.

## Short layout (1080x1920, top-left coordinates)

Safe zone: keep all text between y 200 and y 1560, and between x 60 and x 960 (TikTok/Reels UI covers the bottom ~350 px and right ~120 px).

| Element | Time (s) | x, y / size | Notes |
|---|---|---|---|
| Grade-Pill "4TH GRADE MATH" | 0-31 | 60, 200 / auto x 70 | |
| Hook-Text | 0-3.0 | 60, 300 / 900 x 300 | Fredoka Bold 76, white, "4th grader" in #FFC93C |
| Owl | 0-22 | 60, 1300 / height 260 | pops in at 0.2, jumps at reveal |
| Question-Card | 3.0-22 | 60, 300 / 900 x 420 | white, radius 40 |
| Question-Text | 3.2-22 | 100, 340 / 820 x 140 | Fredoka SemiBold 64 |
| Question-Visual "0.9 or 0.89" | 3.4-22 | 100, 500 / 820 x 180 | Fredoka Bold 120 |
| Option-A / B / C | pop in after VO-Question, 0.4 s apart, until 22 | 60, 760 / 60, 930 / 60, 1100, each 900 x 150 | |
| Comment-Hint | timer start to reveal | 330, 1290 / 420 x 60 | Nunito Bold 40, white |
| Timer-5 then Times-Up | timer, then reveal to reveal+2 | 720, 1300 / 220 x 220 | |
| Bubble "Answer A!" | reveal to reveal+2 | 300, 1320 / auto x 100 | |
| Explain-Bar + Explain-Text-1, then Explain-Text-2 | reveal+2 to 22 | 300, 1300 / 660 x 240 | Nunito Bold 42 |
| CTA (full screen) | ~22 to end | | headline (Fredoka Bold 72, y 300), yellow button 900 x 200 (y 700), "learnkidz.com" (Fredoka Bold 96, y 960), owl 300 px tall (y 1150), LearnKidz logo (y 1420) |

Target timing (adapt to real voice lengths): hook 0-3, question VO 3.0, options 5.4/5.8/6.2, timer 7-12, reveal exactly 12.0, explanation 14-22, CTA 22-29, hold to 31. Music fades out over the last 2 s.

## Long video layout (1920x1080, one question scene)

| Element | x, y / size |
|---|---|
| Q-Pill "Question n/20" | 100, 50 / auto x 60 |
| Q-Tag (topic_tag) | 440, 60 / auto x 40, Nunito Bold 32 white |
| Q-Card + Q-Text | 100, 120 / 1240 x 300, Fredoka SemiBold 72, text inset 50 px |
| Option-A / Option-B | 100, 470 / 730, 470, each 610 x 130, text 56 |
| Option-C / Option-D | 100, 620 / 730, 620 |
| Timer, then Times-Up | 1460, 140 / 260 x 260 |
| Owl | 1480, 640 / height 380 |
| Bubble | 1420, 530 / auto x 90 |
| Explain-Bar + Explain-Text | 100, 790 / 1240 x 110, Nunito Bold 44 |

Question cycle: card slides in (0.0) → VO-Question starts at 0.5 → options pop when the VO ends, 0.4 s apart → timer starts 2.0 s after the first pop (timer_seconds from the data: 7 for Level 1, 10 after) → reveal on the frame the timer hits 0 with a ding + VO-Reveal → explanation bar + VO-Explain right after VO-Reveal → 0.5 s hold → next scene.

Order: Intro → Level 1 card → Q1-Q5 → Level 2 card → Q6-Q12 → Mid-CTA → Level 3 card → Q13-Q17 → Level 4 card → Q18-Q20 → End card. Level cards are 3 s: big "LEVEL n", subtitle, owl, level-up sound. Intro shows title, subtitle, pill, owl, and from 10 s a small "Grown-ups: free test at learnkidz.com". End card shows "How many did you get?", the score tiers with stars, then the CTA.

## Audio

- Voice: ElevenLabs (voice ID in .env), US English. Speed 1.1 for the Short, 1.0 for the long video. All `vo_` lines already spell numbers as words; use them as-is.
- Music: upbeat, light, no vocals, loopable. Short: 15% volume, 8% during the timer. Long: 10% constant, loop.
- SFX: whoosh (scene/card in), pop (each option), tick (each timer second), ding (reveal), short cheer (reveal), level-up jingle (level cards).

## Hard rules

1. The reveal appears on the exact frame the timer reaches 0. No gap, no early reveal.
2. Never change question content or answers. US spelling ("Math", not "Maths").
3. Element names must be stable and descriptive (Question-Text, Option-A-Text, Dim-A, Check-A, Highlight-A, Timer, VO-Question, ...) because these become the automation template slots later.
4. Text never overflows its box (use auto-fit / shrink-to-fit).
