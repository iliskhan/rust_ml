# Implementation plan: releases 4, 5 and 6 (UI/UX study of 29 December 2026)

Written by one planner, attacked by three critics (code, learner, design) and revised. Paths are relative to `learning-lab/`. Learner texts stay in Russian, exactly as they must appear.

Corrected plan for releases 4, 5 and 6: 41 packages, at most 5 per wave and 3 waves per release. Of the critics' findings, all but two are accepted, most with the proposed fix. Rejected: removing the `taskParts` seam, and adding contrast rows from r4b (they go into r4a, which owns the test file). Where two critics disagreed I settled it once and recorded it in `decisions`. I re-read the code behind every blocking finding and most serious ones; nothing was built or run.

Paths are relative to `<scratch>/wt/srv/learning-lab/`.

**What changed against the first version**
- **Verdict style:** the box and mark apply only to paragraphs, and `FirstSteps.tsx:178` sets the class only when there is text. Otherwise every mission showed an empty box.
- **Home:** the shell header is not rendered on `#map`, so there is one h1. The stage order is h1, sentence, buttons, live neuron. The contents are three rows of five tiles with picture, title and fact only; the abbreviation-heavy hints stay in lesson headers.
- **Dark stage:** `.stage` now sets label, link, slider and error colours. In films only the video, caption and chapter row are dark; question and end panels stay light cards.
- **NeuronFigure:** takes the real output and activation name, and uses two scales (−4…4 and −15…16).
- **LabStage:** is a direct child of the lab grid and holds only the picture and a hidden status. The visible «Сейчас» line stays under the sliders. Pictures taller than 14.5rem (backprop graph, BCE chart) stand first but do not stick.
- **Hidden lessons:** every `:has()` rule is scoped to `.lesson-body:not([hidden])`.
- **Boundary lab:** r5j now owns `BoundaryPlayground.tsx` to get two callbacks; the tap radius is 12 px; every block has a chapter.
- **Cut:** the right column from 1440 px (r4m), `LossOpener` as its own drawing, the `Chart` height prop.
- **Release 6:** the RL chapter 2 line is corrected, the generic miss text is true for every question, formula and example are repeated above the editor, and «раздел N» becomes «глава N» in course texts.

I also fixed a clash of my own: r6c and r6d both listed `src/concept-search.css` in one wave. r6d now writes its header rules in `src/styles.css`.

**Verified by the critics, so no longer open**
- XOR with seed 42 has 4 of 4 points right after 100 steps (BCE 0,03416).
- The Word2Vec example has 8 sentences with 4 pairs each, so 32.

**Still not verified; each is an acceptance check in its package**
- Whether the optimizer film really shows SGD blue and momentum gold (r5g).
- Whether any page shows what the learner's code returned (r6b, before the grading message changes).
- 23 of the 25 «Главное» lines against their labs (r6a, r6f, r6g).
- Pins in `tests/decision-boundary.test.ts`, `tests/boundary-lessons.test.ts` and the practice tests are named as "update if pinned".

Critical files for implementation:
- `src/styles.css` (with `tests/ui-css.test.ts`)
- `src/App.tsx`
- `src/Foundations.tsx`
- `src/BoundaryPlayground.tsx`
- `src/LessonAnimation.tsx` (with `src/backprop-animation.css`)
- `src/practice/PracticePanel.tsx`

## Decisions

1. **Home demo: weight sliders on a neuron (visual-P1, references-P4) or a basket with one slider (novice-P3)?**
   LiveNeuron with two weight sliders, as the lead decided. From novice-P3 the plain subtitle and the line under «Начать с нуля» are kept; the word «градиент» leaves the first screen.
   *Why:* Lead decision 2. Its numbers (3·2 + 2·(−1) + 1 = 5) differ from the #neuron prediction (inputs 3 and 1).

2. **Home contents: rows (navigation-P1), 15 picture tiles (visual-P2) or cards with signs (references-P8)? Critics: the grid by lessonList groups is ragged (5,1,3,3,2,1) and the rule gives 6 columns at 1280.**
   Three home-only headings with five tiles each, as in the mock-up; repeat(5) from 900 px, repeat(2) below, the fifth tile spans both columns on phones. The five service pages are one line of links; #map is not linked from itself, so 20 links.
   *Why:* The design critic rendered the ragged grid. The sidebar keeps the lessonList groups.

3. **Tile text: `hint` (plan), `gain` (learner critic) or nothing (design critic, phones)?**
   A tile shows picture, title and fact line only, at every width. `hint` stays in the lesson header.
   *Why:* The hints are abbreviation lists («Dense, CNN, RNN, LSTM…»), and the `gain` sentences are too long for a 136 px tile. Titles such as «GAN: игра двух сетей» already say what the lesson is, and the page gets shorter.

4. **Fact «сейчас здесь» is untrue on the home page (learner critic).**
   The fact for the last place reads «вы остановились здесь».
   *Why:* The reader is on the home page when they read it.

5. **Four neuron drawings (core-P3, core-P7, interactives-P2, references-P1): which one? Critics: the axis −14…16 cuts an arrow at −15 and is too coarse for the lab.**
   One NeuronFigure with two scales: −4…4 while zero, both partial sums and z fit, otherwise −15…16. LiveNeuron always uses the wide one. Scale marks are printed.
   *Why:* Weights (−3, −3) give a partial sum of −15. On the wide scale the lab's start arrows are 5–8 px long.

6. **NeuronFigure draws only ReLU, but the lab offers sigmoid and tanh (code and learner critics, blocking).**
   NeuronFigure takes optional `output` and `activation` (name); ReLU is the default. The output is grey only when it is 0. The fixed 3D height of 14 and its note apply to ReLU only.
   *Why:* Foundations.tsx:79–83 offers three activations and a film sets sigmoid. With z = 0,5 sigmoid gives 0,62, not 0,5.

7. **Film layout: five proposals, and critics disagree on the dark frame (code: recolour the dark children; design: keep question and end panels light).**
   Dark: video, caption strip and chapter row only. Question and end panels stay light cards and span the full width. DOM order stays; from 1100 px the chapters stand right of the video; the video stays square on phones. The film css uses the --stage-* names, never --d4.
   *Why:* Light panels need no recolouring and avoid the fight with `.panel p` and `.panel .note`. `var(--d4, #8fd6a3)` would resolve to the dark page green after the merge, because the film is not inside .stage.

8. **Caption strip before play: empty and without room (advanced-P1) or the first caption (interactives-P6)?**
   Hidden until the first play; the start card covers the picture area.
   *Why:* The page moves at most once, and the pinned empty caption markup stays.

9. **Jump button of a film: one text «К опыту ↓» (advanced-P5) or the caller's text?**
   The caller's text stays.
   *Why:* It names the place it opens; a fixed text would leave the jumpLabel prop dead in about 70 wrappers.

10. **Sticky picture, sticky «Сейчас» line and the task bar: what sticks where? Learner critic: in low or zoomed windows the «Сейчас» line moves away from the sliders.**
   LabStage holds only the picture and a hidden status that speaks the result once. The visible «Сейчас» line stays at the bottom of the controls panel, where it is today. The stage sticks to the top at width up to 900 px and height from 700 px; the only bottom bar is .action-check.
   *Why:* In a 640 px window a line above the first slider is out of view; under the sliders it is 121 px from the last one today. Never two bars at one edge.

11. **Stage is capped at 14.5rem, but the backprop graph (346 px) and the BCE chart (398 px) are taller (code critic).**
   LabStage has a prop `loose`: the picture stands first but does not stick. Backprop and BCE use it. A package uses `loose` whenever its picture is taller than 14.5rem at 390 px. The Chart height prop is not built.
   *Why:* Shrinking the chart would hide its legend and data fold, which are its text equivalent. The loss of the sticky picture for those two labs is in `dropped`.

12. **LabStage inside the result panel cannot leave it (code critic, blocking r5f); VAE and Diffusion have no .lab-grid (blocking r5m).**
   LabStage is always a direct child of the lab's grid (.lab-grid, .vg-columns, .dc-columns), between the two panels. The stage itself gets order −1 up to 900 px; above that the first child spans two rows. No rule on the parent's display.
   *Why:* `order` works on grid items, so no specificity fight with the course styles. vae-gan.css is one column up to 900 px, diffusion-course.css up to 850 px.

13. **scroll-padding on html for the stage moves every jump on the page (code critic).**
   html is not touched. Controls of a lab with a sticky stage get scroll-margin-top 15rem.
   *Why:* focusLessonSection uses scrollIntoView and obeys html padding; learning-ux.css:23–26 pairs padding and margin, and tests/lesson-parts.test.ts pins that pair.

14. **:has() rules also match visited lessons that are only hidden; --bar-2 is smaller than the row (all three critics).**
   Every such selector is written with .lesson-body:not([hidden]). --bar-2 is 3.8125rem and is set in r5a, where it is first used. The row's own offset is changed in place in learning-ux.css:21 by r6d.
   *Why:* App.tsx:178 keeps visited lessons mounted with `hidden`. The row measures 61 px. `.lesson-body>.lesson-outline{top:0}` beats a one-class rule in landing.css.

15. **Is the lab stage dark like the film?**
   No. LabStage is a white card; dark is for LiveNeuron and films only.
   *Why:* Chart and lab pictures are drawn for a light background.

16. **core-P8 (same box, lab standard kept) or references-P2 (one task strip)?**
   core-P8. references-P2 is dropped.
   *Why:* The strip changes the lab standard and tests/base-predictions.test.ts for a similar gain.

17. **core-P8 removes the paragraph «Попробуйте» in #neuron; novice-P4 makes it the landing place of the basket button.**
   p#neuron-task stays and gets a second text for the basket numbers.
   *Why:* The basket button and a pinned source regex target this id.

18. **Basket task text disappears when w₁ leaves 2 (learner critic, blocking).**
   The condition for the basket text is x1 = 2, x2 = 3, w2 = 1, bias = 1, kind = 'relu'. w₁ is not part of it.
   *Why:* The task itself says to move w₁.

19. **LiveNeuron task on #neuron answers the next film question (learner critic).**
   The task becomes «Сделайте сумму равной 8. Есть два способа. Какие веса подошли?»
   *Why:* Weights 0 and −1 gave exactly the film's z = −1. Checked: 3·1 + 2·2 + 1 = 8 and 3·3 + 2·(−1) + 1 = 8 are the only two in the range.

20. **Home sentence «Число изменилось — изменился ответ» is false in 34 of 84 slider steps; вес, w₁, смещение stand unexplained (learner critic).**
   New caption and line that speak of the sum; slider names without letters; «В конце прибавляем ещё 1.» in place of «Смещение: 1.»
   *Why:* The sum changes at every step, the output does not.

21. **Slider row: visual-P7 (drop the badge) and interactives-P8 (one value, wide track).**
   One change in Range: name and number field on the first line, full-width track with end marks below, no badge.
   *Why:* Same proposal twice.

22. **Colours of quantities (visual-P6, references-P7); learner critic: outside #neuron film and lab still differ, and the plan's reason was untrue.**
   First input blue (--d1), second gold (--d2), bias violet (--d3), output green (--d4), always with a letter or word. In #optimizers SGD becomes #0b6e8f and momentum #8f5a00 after a look at the film. MseSquares: target --d4, prediction --d2. The boundary map keeps its colours.
   *Why:* tests/ui-css.test.ts pins only #b75d24 as a literal row, not the optimizer colours. The map colours mean class 0 and class 1, not a film quantity.

23. **Dark stage: slider names 2.20:1, slider track 2.72:1, error text 2.41:1; sliders are green, not blue and gold (all three critics).**
   r4a adds to .stage: label and link colour inherit, --green light, error text light. r4b sets accent-color --d1 and --d2 on the two sliders. The contrast rows go into tests/ui-css.test.ts in r4a.
   *Why:* styles.css:2 sets explicit colours that the .stage box colour does not override. r4b cannot touch the test file in the same wave, and --d1 and --d2 on the stage are already tested there.

24. **The stage is described twice by --stage-* and by .stage's own values; a verdict inside the stage would be 1.01:1 (design critic).**
   .stage sets --ink, --muted and --line from the --stage-* names; --stage-2 is deleted; --stage-ok is added for the one light-green value. The verdict text uses var(--deep).
   *Why:* One source for each value; --deep is not redefined inside the stage.

25. **Button edge: --field-border #6f8267 (access-P5) or #7c8a7f (visual-P3)?**
   --field-border #6f8267.
   *Why:* 3.67 on the page, 4.15 on a card, 3.45 on #e5eddb.

26. **Filled button stays near-black, the same as a pressed option (design critic).**
   button.primary, a.primary and the next-section button get --accent with white text; pressed options keep --deep.
   *Why:* White on #1d6b4c is 6.44:1. «One filled button per card» must be told from a selected option.

27. **Muted text: #5a6b61 of the mock-up or today's #52644f?**
   Keep #52644f.
   *Why:* 5.64 on the new page; 41 style files use --muted on their own tints.

28. **Digits in serif headings (the fault of the mock-up).**
   A local-only @font-face LLDigits limited to U+30-39 stands first in the heading stack; .formula uses the text font; tabular lining figures on the root.
   *Why:* Measured earlier: the digit run is as wide as in Segoe UI. No download.

29. **Where the new rules go in styles.css; type tokens that no rule uses; white header bands; sans h4 above serif h3 (design critic).**
   :root and @font-face at the top; edits in place at lines 2, 35, 100 and in the 560 px block; new blocks at the end. h1–h3 use --t7, --t5, --t4 with letter-spacing −.01em. Header and lesson row get the page colour. h4 joins the heading font and .hidden-representations h4 is 1.125rem. r4m deletes tokens that no rule uses.
   *Why:* Later rules of equal weight (footer line 100, nav title line 35, weight 600 on line 2) would beat rules added at the top.

30. **Verdict style: empty box with ↻ under every mission form; double marks in practice (all three critics, blocking).**
   Box and mark apply to p.feedback-correct and p.feedback-retry only. strong and span keep colour only. r4h sets the class at FirstSteps.tsx:178 only when answer.text is not empty. No :has() guard in the css.
   *Why:* Line 178 always renders the paragraph; QuizQuestion.tsx:40 uses a strong that already prints ✓ or ✗. The two packages ship in one release, so a temporary guard would only be dead css.

31. **Verdict words (novice-P2): «Пока нет.» on every page?**
   Only in the missions, and only for a real attempt: not for an unfinished field.
   *Why:* Other pages already begin a miss with «Не совпало». tests/first-steps-render.test.ts pins the unfinished message.

32. **Home gets two h1 and the old slogans stay (all three critics).**
   r4g does not render div.lesson-header when the lesson is map. The stage h1 has tabIndex −1. Overview stays a static import. .learning-hint stays below the contents.
   *Why:* App.tsx:174 renders the header for every lesson and line 153 focuses the first h1 in main.

33. **Home acceptance numbers cannot be met (design critic).**
   390×844: main button and a slider in the first window. 320×568: the main button. Contents start above 1200 px at 390. «Shorter than 2889 px» is dropped.
   *Why:* The contents are added and the cycle block stays; the critic's render gave 4808 px with hints.

34. **r4h: three pinned checks and the focus after the last help (code and learner critics).**
   The sentence «После миссий — один маленький проект о данных.» stays inside the fold. «Подсказки открываются по порядку.» stays. The judge test gets the prefix. After the solution the one button stays with aria-disabled, so focus does not move.
   *Why:* Lines 110, 131 and 159 of tests/first-steps-render.test.ts. aria-disabled is what the three buttons do today.

35. **Progress strip: picture and hidden text disagree; alone and hinted look the same (learner critic).**
   Four states defined in one place in FirstSteps.tsx from the record: number only; ✓; ✓ with a dot; dashed edge. missionLabel is not changed.
   *Why:* The record already has `shown` per case (firstStepsRecord.ts:7), so the strip can tell a shown solution from an opened mission.

36. **#start card: «Пропустить миссии» is wrong after the project; the test reads the link by its class (code and learner critics).**
   Label «Другой раздел», link «Сразу к уроку «Нейрон и слои» →» with the classes lesson-next-step and lesson-next-quiet.
   *Why:* tests/app-navigation.test.ts:54 finds the link through class="lesson-next-step".

37. **r4m right column: start at 1600 px (code critic) or drop it (design critic)?**
   Dropped. r4m keeps the cleanup, the plain folds and one header max-width.
   *Why:* At 1440 the three columns need 1464 px; only six pages have the row, and #network loses it in release 5.

38. **A Chart that starts as the empty line never measures itself (code critic).**
   The empty flag joins the dependency list of the measuring effect; the early return stays below all hooks.
   *Why:* ui.tsx:127 lists only the four axis limits, which may not change on the first step.

39. **r5d: a 24 px radius snaps over half of the map to a data point (code critic).**
   12 px.
   *Why:* The critic computed 58 % of the circles map at 24 px and 28 % at 12 px on a phone; the free probe point must stay.

40. **r5j: the two new buttons have no way to change settings or train (code critic, blocking).**
   r5j owns src/BoundaryPlayground.tsx in wave 2, adds two callbacks and moves the block into the right column.
   *Why:* BoundaryLessonsProps (BoundaryLessons.tsx:11–15) has no callback; no other wave-2 package uses the file.

41. **r5k: a guided step jumps into a hidden chapter; several blocks have no chapter; texts point «ниже»; training runs in a hidden chapter (code and learner critics).**
   The step points to the threshold slider beside the map (new id boundary-threshold, r5j). Every block has a chapter. Line 306 names chapter 4. A chapter change stops automatic training and pauses both films.
   *Why:* ControlJump cannot focus an element under [hidden]. Line 429 («метрики выше») stays true inside chapter 2.

42. **r5c: LossOpener repeats MseSquares (design critic); the backprop opener contradicts the intro; openers show numbers without their rule (learner critic).**
   LossOpener is MseSquares with one example and one slider. BackpropOpener: q from 2 to 4 in steps of 0,1. OptimizerOpener says where the gradient comes from. LossOpener has a text for answers below 3 and at 3.
   *Why:* The intro says q = 3,1 gives 12,71 (9,61 + 3,1); a step of 1 would show 8, not about 7.

43. **r5e: Scene3DProps lives in another file; two button labels keep X–Z (code critic).**
   r5e adds src/scene3dMath.ts and tests/lesson-render.test.ts; the two labels are built from the axis names.
   *Why:* scene3dMath.ts:8 declares the props; tests/scene3d.test.ts never renders Scene3D.

44. **r5f deletes .neuron-live-result although line 160 still uses it (code critic).**
   Nothing is deleted: line 130 stays as the visible «Сейчас» line.
   *Why:* Follows from the decision on the «Сейчас» line.

45. **r5h: with reduced motion the warning «Страница не открылась?» shows on every load (learner critic).**
   The delay is an inline `animation:late 0s 8s both!important`.
   *Why:* An inline important declaration beats `animation:none!important` of styles.css:138, and nothing moves.

46. **XOR status sample «Шаг 101. BCE 0,23456» is not a real value (learner critic).**
   The text is a template; the acceptance uses the computed value for seed 42 at step 100: BCE 0,03416, 4 of 4.
   *Why:* Computed by the critic; an engineer must not use the sample as expected output.

47. **Sidebar numbers 01–21 (pinned by two tests) against navigation-P7.**
   Numbers go; groups fold. Both tests change in the same wave.
   *Why:* Lead decision 3.

48. **«Следующий урок» (navigation-P8, advanced-P2) against the vocabulary of navigation-P10; course texts still say «раздел 2» (learner critic).**
   A page of the menu is «раздел», a part with its own address is «глава». Nine places change «раздел N» to «глава N», each in the package that owns the file; r6k adds a source test.
   *Why:* One vocabulary. TinyTransformerLab.tsx:88 («в каждом разделе 8 целей») means a data split and stays.

49. **Opener for #network (core-P3).**
   None.
   *Why:* A third trained network contradicts «В уроке два отдельных опыта».

50. **Facts about work (navigation-P4): a new storage key?**
   Yes: rustml-opened-v1, read and written inside try/catch. Facts on home in release 4 and in the route list in release 6; no dot in the sidebar.
   *Why:* The lead allows a new key that fails safely.

51. **Practice proposals that need the files of the unpublished branch.**
   practice-P6 in PracticeWorkspace.tsx only. practice-P9 dropped. The topic name on the card is one optional prop in the provider, pending the owner.
   *Why:* The lead forbids those files except for the smallest unavoidable edit.

52. **Design critic: remove the taskParts seam from r6j until the owner says yes to practice-05.**
   Rejected. The seam stays, as two render lines and one identity function.
   *Why:* PracticePanel.tsx already has one owner in each wave of release 6 (r6b, r6j, r6l). Without the seam r6o would share the file with r6l in wave 3, and there is no fourth wave.

53. **Practice observation P4: task and editor never share a screen; the grading message points to a value the page never shows (learner critic).**
   r6b repeats the formula and the first example above the editor with a link «К условию ↑», and changes the message in grading.ts after confirming that no page shows the code's output.
   *Why:* The editor starts 1294 px below the statement. grading.ts is not a manifest and not on the do-not-touch list; tests/practice-grading.test.ts:264 pins the text and changes with it.

54. **r6j: the generic miss text does not fit about 260 questions; «с первой попытки» contradicts the rule for yes/no questions (learner critic).**
   One text true everywhere, without a repeated formula. For guessable questions the remembered sentence says only «верно».
   *Why:* QuizQuestion.tsx:33 already excludes guessable questions from «с первой попытки». Without the repeated formula no list of exceptions is needed.

55. **RL chapter 2 «Главное» leaves out γ and the average (learner critic).**
   Corrected sentence. Reading all 25 lines against the labs is an acceptance step of r6a, r6f and r6g.
   *Why:* rlMath.ts:34 sums probability · (reward + γ · value); γ is 0,9.

56. **#advanced opens BPE (advanced-P4), but plain #advanced links exist.**
   The default chapter becomes BPE; the three links in TransformerCourse.tsx that mean the full Transformer get its ?topic= address.
   *Why:* Experiment order, numbers and addresses do not change.

57. **Mock caption «Те же цвета в ролике и в формуле».**
   «Те же цвета — в ролике.»
   *Why:* The lab formula is not coloured.

58. **More pinned tests not named: tests/first-steps.test.ts:258, tests/lesson-parts.test.ts:77, tests/lesson-render.test.ts (code critic).**
   Each file is added to its package: r4k, r5b, r4j and r5e.
   *Why:* No file repeats within a wave after the additions; checked against the package table.

## Design tokens

```css
/* src/styles.css has three places. All font sizes are rem (tests/ui-css.test.ts forbids px). Colours that the test reads by name stay hex literals. */

/* A. TOP OF FILE. Replaces the :root rule of line 1. The second :root rule (line 8) is deleted: its values are here. */
@font-face{font-family:LLDigits;src:local("Segoe UI"),local("Roboto"),local("Helvetica Neue"),local("Arial");unicode-range:U+30-39} /* digits of the text font inside serif headings; no download */
:root{
  /* surfaces */
  --page:#f4f1e8;   /* page, site header, row «В этом уроке» */
  --card:#ffffff;   /* a place to act */
  --sunk:#e9efe6;   /* current menu row, quiet strips */
  --line:#d6d3c4;   /* hairlines */
  /* text */
  --ink:#14241d;    /* 14.30 on page */
  --ink-2:#44564c;  /* 6.93 on page */
  --muted:#52644f;  /* 5.64 on page; unchanged */
  --accent:#1d6b4c; /* links and the one filled button; 5.70 on page, white on it 6.44 */
  /* controls */
  --field-border:#6f8267; /* edge of fields and buttons; 3.67 page, 4.15 card, 3.54 sunk */
  --orange:#9f4a19;       /* focus ring on light surfaces; unchanged */
  /* dark stage: LiveNeuron, and video + caption + chapter row of a film */
  --stage:#0f1c18; --stage-line:#33473f;
  --stage-ink:#f0ece2;   /* 14.84 on stage */
  --stage-muted:#a9b8b0; /* 8.48 */
  --stage-edge:#6d8177;  /* button edge, 4.22 */
  --stage-focus:#f2c66d; /* focus ring, 10.90; --orange gives 2.89 there */
  --stage-ok:#8fd6a3;    /* filled button and current film chapter on the stage, 10.27 */
  /* data colours on light surfaces: first input, second input, bias, output, miss */
  --d1:#0b6e8f; --d2:#8f5a00; --d3:#6b4fb3; --d4:#1f7044; --bad:#a8361f;
  /* verdict backgrounds */
  --ok-bg:#e3f1e6; --retry-bg:#fbf0df;
  /* old names with the new values; 41 style files use them */
  --paper:#ffffff; --deep:#14241d; --soft:#e9efe6; --green:#1d6b4c;
  /* type: 13 15 17 20 26 34 44 px */
  --t1:.8125rem; --t2:.9375rem; --t3:1.0625rem; --t4:1.25rem; --t5:1.625rem; --t6:2.125rem; --t7:2.75rem;
  /* space: 4 8 12 16 24 32 48 72 px */
  --s1:.25rem; --s2:.5rem; --s3:.75rem; --s4:1rem; --s5:1.5rem; --s6:2rem; --s7:3rem; --s8:4.5rem;
  --r1:.375rem; --r2:.875rem; /* controls; cards and stages */
  /* heights of what sticks to the top: phone header row (set by r6d), row «В этом уроке» (set by r5a) */
  --bar-1:0rem; --bar-2:0rem;
  --ui:"Segoe UI",system-ui,-apple-system,Roboto,sans-serif;
  --display:LLDigits,Georgia,"Noto Serif","PT Serif",serif;
  font-family:var(--ui); font-variant-numeric:tabular-nums lining-nums; font-synthesis:none; font-weight:400;
  background:#f4f1e8; color:#14241d; line-height:1.7
}
@media (max-width:600px){:root{--t7:2.125rem;--t6:1.6875rem;--t5:1.4375rem}} /* phone titles 34, 27, 23 px */
@media (max-width:360px){:root{--t7:1.875rem}} /* «последовательности» is 309-317 px wide at 34 px in a 284 px column */

/* B. EDITS IN PLACE. A rule added at the top would lose to these later rules of equal weight. */
/* line 2:   h1{font-size:var(--t7)}  h2{font-size:var(--t5)}  h3{font-size:var(--t4)};  in all three: letter-spacing:-.01em; font-weight:400 */
/* line 2:   add right after them  h1,h2,h3,h4{font-family:var(--display)}  h4{font-weight:400} */
/* line 2:   button{border:1px solid var(--field-border)}            (was #c7d1c4) */
/* line 2:   button[aria-pressed=true]{background:var(--deep);color:#fff;border-color:var(--deep)}   -- button.primary leaves this rule, see C */
/* line 2:   .site-header{background:var(--page)}                    (was var(--paper)) */
/* line 2:   the colour rule of .feedback-correct and .feedback-retry STAYS: strong and span keep colour only */
/* line 35:  .nav-group-title{color:var(--ink-2)}                    (#64705d gave 4.47) */
/* line 100: footer{color:var(--muted)}                              (#65735b gave 4.47) */
/* 560 px block (lines 137 and the block after line 100): delete h1{letter-spacing:-.8px} and h1{font-size:1.875rem} */
/* src/learning-ux.css:14      .lesson-outline{background:var(--page)} */
/* src/hidden-representations.css:2   .hidden-representations h4{font-size:1.125rem} */

/* C. END OF FILE */
.formula{font-family:var(--ui)}
:is(.boundary-scores,.boundary-probe-card) h4{font-family:var(--ui)} /* small 13-15 px labels keep the text font */
.visually-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
/* the one filled button; pressed options keep --deep */
button.primary,a.primary,nav.lesson-next .lesson-next-step{background:var(--accent);border-color:var(--accent);color:#fff}
/* dark stage */
.stage{background:var(--stage);color:var(--stage-ink);border-radius:var(--r2);--d1:#72d8ee;--d2:#f2c66d;--d3:#b3a0e0;--d4:#8fd6a3;--ink:var(--stage-ink);--ink-2:#d3dbd3;--muted:var(--stage-muted);--line:var(--stage-line);--green:var(--stage-ok)}
.stage label,.stage a{color:inherit}                                  /* label #405646 gave 2.20, link 2.72 */
.stage .range-control .range-control-error{color:var(--stage-ink)}    /* #913d24 gave 2.41 */
.stage :focus-visible{outline-color:var(--stage-focus)}
.stage button{background:transparent;color:var(--stage-ink);border-color:var(--stage-edge)}
.stage .primary{background:var(--stage-ok);color:var(--stage);border-color:var(--stage-ok)}
/* one verdict style: paragraphs only. Literals, not --d4/--d2, because .stage redefines those. */
p.feedback-correct,.panel p.feedback-correct{color:var(--deep);background:var(--ok-bg);border-left:.25rem solid #1f7044;border-radius:var(--r1);padding:var(--s2) var(--s3)}
p.feedback-retry,.panel p.feedback-retry{color:var(--deep);background:var(--retry-bg);border-left:.25rem solid #8f5a00;border-radius:var(--r1);padding:var(--s2) var(--s3)}
p.feedback-correct::before{content:"✓ ";font-weight:700;color:#1f7044}
p.feedback-retry::before{content:"↻ ";font-weight:700;color:#8f5a00}
/* sidebar: where I am */
.sidebar nav a[aria-current=page]{background:var(--sunk);color:var(--ink);box-shadow:inset 3px 0 var(--accent)}
/* paired lab cards start on one line (adv-14) */
.lab-grid>.controls{margin-top:0}

/* NOT in release 4. r5a writes in src/lab-stage.css:
   @media(min-height:561px){html:has(.lesson-body:not([hidden])>.lesson-outline){--bar-2:3.8125rem}}
   .lab-stage:not(.lab-stage-loose){top:calc(var(--bar-1) + var(--bar-2))}
   r6d changes src/learning-ux.css:21 in place to  .lesson-body>.lesson-outline{position:sticky;top:var(--bar-1);z-index:2}
   Every :has() rule of the plan names .lesson-body:not([hidden]): visited lessons stay mounted with `hidden`.
   src/backprop-animation.css uses only the --stage-* names (the film is not inside .stage, so --d4 there is the dark page green). */
```

## release-4: New look and a living beginning: tokens and shell, home as the one contents page with a working neuron, a compact #start, the #neuron opening, the film panel, one verdict style, shared control fixes.

### r4a-tokens (wave 1, M) Tokens, type, surfaces, verdict, filled button and sidebar styles

Before: Segoe headings, page and card nearly equal, pale button edges, right and wrong answers look the same, the main button is as black as a pressed option, the current menu row is a black slab. After: warm page with a page-coloured header, white cards, serif headings with text-font digits, visible button edges, a green main button, tinted verdict boxes with a mark on paragraphs, a pale current row with a 3 px bar, readable controls on the dark stage.

Solves: visual-P3, visual-P9, access-speed-P5, novice-P2, advanced-lessons-P10. Depends on: nothing.

Files: `src/styles.css`, `src/learning-ux.css`, `src/hidden-representations.css`, `tests/ui-css.test.ts`

**Steps**

1. Part A of design_tokens: replace the :root rule of line 1 with @font-face and the new :root block; delete the second :root rule (line 8).
2. Part B of design_tokens, in place: heading sizes, letter-spacing and weight on line 2 with h4 added to the heading font; button edge; split the rule of button[aria-pressed=true] and button.primary; .site-header background; .nav-group-title colour (line 35); footer colour (line 100); delete the two phone overrides of h1 in the 560 px blocks. src/learning-ux.css:14: .lesson-outline background var(--page). src/hidden-representations.css:2: h4 at 1.125rem.
3. Leave the colour rule of .feedback-correct and .feedback-retry on line 2: strong and span (FirstSteps.tsx:162, practice/QuizQuestion.tsx:40) keep colour only.
4. Part C of design_tokens at the end of the file: .formula, the h4 exception, .visually-hidden, the filled button, the .stage block with label, link, slider and error colours, the verdict rules on p only, the sidebar row, the .lab-grid rule.
5. Sidebar: delete .nav-number, .sidebar nav a[aria-current=page] .nav-number, .sidebar-label, .sidebar-note and .sidebar a[aria-current=page]:focus-visible. Style the contract that r4e renders: nav#lesson-nav > div.nav-group or details.nav-group, each with .nav-group-title (a p, or a summary at least 2.75rem high) followed by the links.
6. Leave .hero-equation, .equation-* and .hero-inputs and their test rows alone; r4m removes them.
7. tests/ui-css.test.ts: remove the rows 'lesson number in the menu' and 'number of the current lesson'. Change 'focus ring on the current lesson' to compare the :focus-visible colour with root('--sunk'). Add rows at 4.5: --ink, --ink-2, --muted, --accent on page, card and sunk; white on --accent; footer colour on page; .nav-group-title colour on page; --d1…--d4 and --bad on card and page; the four .stage data colours, --stage-ink and --stage-muted on --stage; --stage on --stage-ok; --deep on --ok-bg and --retry-bg; the two retained verdict text colours of line 2 on page and card. Add rows at 3: --stage-edge, --stage-focus and --stage-ok on --stage; #1f7044 on --ok-bg; #8f5a00 on --retry-bg; --field-border on --sunk. If the test pins the old outline or header background, change that row to --page.

**Learner texts**

- No learner text. The marks ✓ and ↻ come from CSS and stand only on paragraphs.

**Acceptance**

- At 1280 and 390 on #map, #neuron, #start and #gan: page #f4f1e8, header and row «В этом уроке» in the page colour, cards white, h1–h4 in Georgia with digits as wide as in the text font, h1 44 px at 1280 and 34 px at 390.
- #network: no h4 is larger than the h3 of its panel.
- On #refresh a right and a wrong answer differ in a greyscale picture; both box texts reach 13:1. A practice quiz shows one mark per answer («✓ верно», not «✓ ✓ верно»).
- A main button is green and a pressed option is near-black on #curriculum.
- Ordinary buttons have an edge of at least 3:1 on #network at 1280 and 390.
- No sideways scroll at 320 px on the four pages; «CNN и RNN: сетки и последовательности» does not break inside a word in the h1 at 320 px.

**Tests.** node --test tests/ui-css.test.ts with the changed and added rows; the whole suite stays green in this package's own copy.

**Risks.** 41 other style files keep their own literals (#fffefa 28 times), so some cards stay cream until touched. h3 grows from 18 to 20 px wherever no narrower rule sets it: look at #network, #practice and one course at 390. Until r4h (wave 2) the empty status paragraph of a mission still shows a box; the release is not published between waves. The sidebar rules style markup that r4e writes in the same wave: look at them together after the merge.

### r4b-live-neuron (wave 1, M) LiveNeuron and NeuronFigure

Before: no working picture of a neuron anywhere. After: one component that draws three contributions on a number line and reacts to two weight sliders in blue and gold.

Solves: visual-P1, references-P4, interactives-P2, references-P1, core-lessons-P7. Depends on: nothing.

Files: `src/LiveNeuron.tsx`, `src/live-neuron.css`, `src/useSettled.ts`, `tests/live-neuron.test.ts`

**Steps**

1. src/useSettled.ts: useSettled(text, ms = 700) returns the text only after it has stopped changing; it feeds a hidden status line so a drag is spoken once.
2. NeuronFigure({x1,x2,w1,w2,b, output?, activation?, wide?}): a pure SVG with role img, at most 7.5rem high at 320 px wide. Three arrows end to end from zero in var(--d1), var(--d2), var(--d3), each with its number; a negative arrow is dashed and has a minus sign; a dot at z; then a gate labelled with the activation name (default «ReLU») and the output in var(--d4). `output` defaults to max(0, z). The output is grey only when it is 0.
3. Scale: axisRange(points, wide) returns [−4, 4] when `wide` is false and zero, both partial sums and z lie inside it; otherwise [−15, 16]. The marks at both ends and at 0 are printed. Export neuronSum, axisRange and axisX.
4. LiveNeuron({task, caption}): a div.stage.live-neuron with fixed inputs 3 and 2, bias 1, two Range sliders from src/ui.tsx (−3…3, step 1, start 2 and −1), NeuronFigure with `wide`, the formula line as a p, the hidden status with useSettled, and the optional task and caption paragraphs.
5. live-neuron.css: the first slider gets accent-color var(--d1, #72d8ee), the second var(--d2, #f2c66d), through a wrapper class on each (.ln-w1, .ln-w2) and a selector longer than input[type=range]. Other tokens with a fallback too, for example var(--stage, #0f1c18): r4a is not in this copy. No text under .8125rem. Nothing touches window or document during render.
6. This package does not touch tests/ui-css.test.ts; the stage contrast rows are in r4a.

**Learner texts**

- Вес первого входа
- Вес второго входа
- Входы: 3 и 2. В конце прибавляем ещё 1.
- 3·2 + 2·(−1) + 1 = 5 → выход 5
- Сумма меньше нуля — выход 0.
- Подписи стрелок: «3·2 = 6», «2·(−1) = −2», «+1»; у точки: «сумма 5».
- Описание рисунка: «Три стрелки на числовой оси: 6, −2 и 1. Сумма 5, выход 5.»

**Acceptance**

- Weights 2 and −1 show sum 5 and output 5; weights 1 and −3 show 3·1 + 2·(−3) + 1 = −2 and output 0 with the note.
- Weights (−3, −3): the second arrow ends at −15 and the dot is at −14; weights (3, 3) give 16; everything is inside the axis at 320 px.
- NeuronFigure with x = [1; 2], w = [0,8; −0,4], b = 0,5 and no `wide` uses the scale −4…4; the first arrow is at least 25 px long at 320 px.
- Arrow keys move each slider by 1; the hidden status changes once after five quick presses.

**Tests.** New tests/live-neuron.test.ts: neuronSum(3,2,2,−1,1) = 5; output 0 for weights 1 and −3; axisX(−15) and axisX(16) inside the viewBox on the wide scale; axisRange for the lab start values is [−4, 4] and for partial sum 6 is [−15, 16]; a render with z = 0,5, output 0,622 and activation «сигмоида» contains the name and is not grey; the static render of LiveNeuron with a window stub that has only location contains the formula line.

**Risks.** Range has its own value field, so each weight is shown in the field and in the formula; that is intended. In the lab the scale switches when a sum passes ±4; the printed marks show it. The browser look needs r4a and is checked after the merge.

### r4c-pictures-facts (wave 1, M) LessonPicture and section facts

Before: 15 topics are lines of text and no page shows what the reader has done. After: one drawing per topic lesson and one module that turns existing records into short facts.

Solves: visual-P2, references-P8, navigation-P4. Depends on: nothing.

Files: `src/LessonPicture.tsx`, `src/lesson-picture.css`, `src/section-facts.ts`, `tests/lesson-picture.test.ts`, `tests/section-facts.test.ts`

**Steps**

1. LessonPicture({id}): 15 inline SVG drawings, viewBox 0 0 160 96, aria-hidden, strokes in var(--d1…--d4) with fallbacks. Start from the drafts in <scratch>/ux2/visual/mock.js (keys neuron, loss, backprop, optimizers, network, architectures, word2vec, transformer, advanced, frontiers, vae, gan, diffusion, gnn, rl). It returns null for other ids. Export hasPicture(id).
2. section-facts.ts: rememberOpened(storage, id) appends the id to the JSON list under the new key rustml-opened-v1, inside try/catch. sectionFacts(storage, id, last, ownerId?) returns the texts below, built from readFirstSteps, the opened list, lastPlace, and hasStoredPractice over practiceChapterIds[id].
3. Every read must survive a storage that is undefined, throws, or has only getItem (the test stub has no length and no key).

**Learner texts**

- вы остановились здесь
- открыт
- решено 3 из 8
- есть ответы или код: 2 из 5 тем

**Acceptance**

- Every lesson of lessonList that has a level has a picture; the six service pages have none.
- A clean profile gives no fact. Blocked storage gives no fact and no error.
- After mission 1 is solved and one #loss question is answered, exactly #start and #loss get a fact.

**Tests.** tests/lesson-picture.test.ts: one line per lesson id. tests/section-facts.test.ts: empty, throwing and getItem-only storage; a first-steps record with three results gives «решено 3 из 8»; two stored practice keys in two of five chapters give «есть ответы или код: 2 из 5 тем»; the last place gives «вы остановились здесь»; rememberOpened twice stores the id once.

**Risks.** Importing hasStoredPractice may pull progress-sync into the entry bundle; if the entry grows by more than 1 KB, read the keys with the same prefix rule inside section-facts.ts. The facts never use the words «пройдено» or «освоено».

### r4d-film-layout (wave 1, M) Film panel layout by CSS

Before: black video in a white card, a blank strip, five loose buttons, four tall folds; about 1240 px. After: video, caption and chapters form one dark frame; from 1100 px the chapters stand right of the video; question and end panels stay light cards; folds are thin rows.

Solves: visual-P4, core-lessons-P4, advanced-lessons-P1. Depends on: nothing.

Files: `src/backprop-animation.css`

**Steps**

1. Dark part: the video, .film-caption and nav.lesson-animation-chapters get background var(--stage, #0f1c18) with no gap between them; round only the outer corners.
2. Colours of the dark part, each with a selector of at least two classes: .film-caption gets color var(--stage-ink, #f0ece2) and max-width:none (panel paragraphs are capped at 72ch). Chapter buttons get a transparent background, color var(--stage-ink, #f0ece2) and border-color var(--stage-edge, #6d8177). The current chapter has a 3 px top line in var(--stage-ok, #8fd6a3). Focus rings there use var(--stage-focus, #f2c66d). Never use --d1…--d4 or --ink here: the film is not inside .stage.
3. .lesson-animation-question and .film-end are not recoloured: they stay light cards.
4. From 1100 px: a grid on the film container with the video in a first column of about 70 % and the chapters in the second; the caption under the video; question and end panels span both columns. Place by grid areas; do not change the DOM.
5. The four details become rows of at most 2.875rem when closed.
6. Phones: the video stays square (aspect-ratio 1, object-position as now).

**Learner texts**

- No text changes.

**Acceptance**

- Panel height at most 800 px at 1280 on #neuron, #network, #vae and #transformer chapter 2 (1237 px today).
- At 1280×800 the whole video and all chapter buttons are visible together; the labels inside the film stay readable at about 600 px video width; the caption strip is as wide as the video.
- Play to the question, choose an answer, let the film end: both panels are light, span the full width, and every text in them and in the dark part reaches 4.5:1. Check this again after the merge with r4a.
- Keyboard focus is visible on a chapter button.

**Tests.** tests/film-panel.test.ts stays green unchanged; the test file is not touched.

**Risks.** All 71 films share the rules. Without a wrapper element the dark frame is built from neighbouring blocks. backprop-animation.css arrives in lazy chunks after styles.css, so equal-weight rules here win, but `.panel p` and `.panel .note` have weight (0,1,1) and (0,2,0): keep two classes in every colour selector.

### r4e-shell (wave 1, M) Shell markup: folding groups, no numbers, Overview in its own file

Before: 21 numbered rows, a storage note in the sidebar, «О проекте ↗», Overview inside App.tsx. After: groups that fold, no numbers, the storage note only in the footer, «Источники», Overview in its own file so home and shell can be worked on in parallel.

Solves: navigation-P7, navigation-P10. Depends on: nothing.

Files: `src/App.tsx`, `src/Overview.tsx`, `tests/app-navigation.test.ts`, `tests/landing.test.ts`

**Steps**

1. Move Overview (App.tsx:197) unchanged into src/Overview.tsx with the same props, as a static import, not lazy: the shell focuses the first h1 in main after a route change. The registry const lessons = [...] stays in App.tsx: landing.test.ts and content-links.test.ts read it there.
2. Sidebar: remove .sidebar-label and .sidebar-note. «Старт» and «Основы: как сеть учится» render as div.nav-group with p.nav-group-title. Each other group renders as details.nav-group with summary.nav-group-title «{группа} · {число разделов}», open when it holds the current lesson and keyed by the current group. Links hold a span with the title and no .nav-number.
3. Header: a.header-link becomes «Источники» without the arrow.
4. Keep button.mobile-lesson-nav, nav#lesson-nav.desktop-lesson-nav, closeNav and navOpenedAt as they are.

**Learner texts**

- Источники
- Заголовок свёрнутой группы: «Генерация · 3» (название группы из lessonList и число её разделов).

**Acceptance**

- At 1280×900 the whole menu fits without scrolling on #map, #vae and #frontiers, and the current row is visible.
- All 21 addresses are reachable with Tab and Enter; a closed group opens with Enter.
- The storage note appears once on #map (footer) and twice on #sources.

**Tests.** tests/app-navigation.test.ts line 23: the link pattern loses the .nav-number span and the test asserts 21 links in lessonList order; the button and nav pattern of line 21 stays. tests/landing.test.ts line 48: the count of the storage note goes from 2 to 1 on #map and from 3 to 2 on #sources.

**Risks.** The styles for the new markup come from r4a in the same wave. A folded group hides names from readers who only look; home and search show all of them.

### r4f-home (wave 2, L) Home: stage with the live neuron, one main button, contents with pictures and facts

Before: slogan box, frozen number card (hidden on phones), four equal entries, four expert cards. After: dark stage with headline, buttons and LiveNeuron, one filled button, «Продолжить» first for a returning reader, 15 lessons as an even grid of picture tiles with facts.

Solves: visual-P1, visual-P2, novice-P3, novice-P8, novice-P9, navigation-P1, navigation-P4, navigation-P10, references-P4, references-P8. Depends on: r4a-tokens, r4b-live-neuron, r4c-pictures-facts, r4e-shell.

Files: `src/Overview.tsx`, `src/home.css`, `tests/landing.test.ts`

**Steps**

1. Stage: a section.stage in this order: h1 with tabIndex={-1} (r4g removes the shell header on #map, so this is the only h1 and the shell focuses it); the subtitle; nav.landing-entries; LiveNeuron with the caption; the line under it.
2. Entries. Without a stored place: a.primary «Начать с нуля» with its small line, then the button with aria-haspopup=dialog «Найти тему». With a stored place: first a.primary «Продолжить» with the place name, then «Начать с нуля» as a plain button, then «Найти тему». The filled look follows the class primary. home.css defines .landing-entries>a.primary (layout, hover, and its look on the stage) with two classes in the selector: landing.css and styles.css load around this file, and r4m deletes .landing-entries>:first-child.
3. Place name: the lesson title; for a mission address of #start use «Первые шаги: миссия 3 из 8, «{название миссии}»» with missionTitles.
4. Three plain links with a top rule, below the stage.
5. Contents: h2, then three home-only groups as h3 with five tiles each: (1) neuron, loss, backprop, optimizers, network; (2) architectures, word2vec, transformer, advanced, frontiers; (3) vae, gan, diffusion, gnn, rl. Grid: repeat(5, minmax(0, 1fr)) from 900 px, repeat(2, minmax(0, 1fr)) below, the fifth tile spans both columns below 900 px; gap at most .75rem; tile titles get overflow-wrap:anywhere and hyphens:auto. A tile is one link with LessonPicture, the title and a fact line from sectionFacts (owner id from usePracticeAccount when present). No hint and no gain text on a tile.
6. After the grid one line «Ещё:» with five links by lesson title: start, curriculum, refresh, practice, sources. #map is not linked. Each of these 20 lessons is linked once inside the contents section.
7. Keep .learning-hint, the details «Чуть подробнее» and the block «Как проходит один шаг обучения» unchanged below the contents. Delete .hero-equation, .hero-secondary, the section «Выберите глубину исследования» and .local-note from the markup.

**Learner texts**

- Нейросеть становится понятнее, когда числа можно менять.
- Интерактивный учебник: как устроены и как учатся нейросети. Начать можно без алгебры и кода.
- Это один нейрон. Он умножает каждое входное число на его вес и складывает. Подвиньте вес: сумма изменится.
- Вес изменился — изменилась сумма, а от неё зависит выход — ответ нейрона. Нейросеть учится, подбирая такие числа.
- Начать с нуля
- Восемь миссий, в каждой четыре коротких шага
- Найти тему
- Продолжить
- Первые шаги: миссия 3 из 8, «{название миссии}»
- Быстро вспомнить →
- Маршруты по темам →
- Практика кодом →
- Что есть в учебнике
- Основы: как сеть учится
- После основ: виды сетей, текст, свежие идеи
- Генерация, графы и действия
- Ещё:

**Acceptance**

- At 1280×900 and 390×844 the main button and a slider of the live neuron are inside the first window. At 320×568 the main button is inside the first window. No sideways scroll at 320 px.
- The page has exactly one h1, and it has focus after a click on the brand from another page.
- At 1280 the contents are three rows of five tiles of equal width with no hole; at 390 and 320 two columns with the fifth tile across both. The contents start above 1200 px at 390.
- With a stored place the first filled element is «Продолжить» and names the place. With a clean profile, blocked storage or a broken value it is «Начать с нуля».
- Slider names and the two buttons on the stage reach 4.5:1; the two sliders are blue and gold.

**Tests.** tests/landing.test.ts: entries are ['Начать с нуля', 'Найти тему'] without a place and ['Продолжить', 'Начать с нуля', 'Найти тему'] with one; the button pattern becomes <button type="button" aria-haspopup="dialog"><strong>Найти тему<; the stored-place pattern becomes <strong>Продолжить</strong><span>Вокруг Transformer: 10 опытов</span>; the #refresh link is asserted among the three plain links; add that the render of #map has exactly one <h1 and that the contents section links each of the 20 lessons other than map once. The checks «no /пройден/» and «Чуть подробнее» stay.

**Risks.** A reader who opened an advanced page by accident gets it as the main button; «Начать с нуля» stands next to it. The home groups differ from the sidebar groups (frontiers stands in row 2). The page at 390 is longer than today's 2889 px; that is accepted.

### r4g-lesson-head (wave 2, S) No shell header on home; lesson header picture; opened record; quiet next card on #start; project note

Before: home shows the shell header «Начало» above its own content, lesson headers are text only, reading leaves no trace, #start ends with two dark buttons. After: home starts with its stage, each topic lesson shows its picture beside the title, opening a lesson is recorded, #start ends with one filled button and a plain link.

Solves: visual-P2, navigation-P4, novice-P6, novice-P9, access-speed-P6. Depends on: r4c-pictures-facts, r4e-shell.

Files: `src/App.tsx`, `src/landing.css`, `tests/app-navigation.test.ts`

**Steps**

1. App.tsx:174: do not render div.lesson-header when lesson.id === 'map'. The focus line (153) then finds the h1 of the home stage.
2. Lesson header: when hasPicture(id), render LessonPicture right of the title, 13.75rem wide, from 900 px; below that width it is hidden.
3. Call rememberOpened on the line after the existing rememberPlace call; that line itself is pinned by a source regex and stays unchanged.
4. On #start the card nav.lesson-next gets the label and link below. The link keeps the class lesson-next-step and gets a second class lesson-next-quiet, which landing.css styles as a plain link (selector nav.lesson-next .lesson-next-step.lesson-next-quiet).
5. Sources: add the former .local-note paragraph of the home page, unchanged; make the panel headings level 2.

**Learner texts**

- Другой раздел
- Сразу к уроку «Нейрон и слои» →

**Acceptance**

- #map at 1280 and 390: no «От первого нейрона до внимания», no h1 «Начало», no «Связать части в одну систему» above the stage.
- #neuron at 1280 shows the neuron picture right of the title; at 390 there is none and nothing shifts.
- Open #loss, go to #map: the #loss tile says «открыт».
- At the end of a mission and at the end of the project on #start at 390 and 1280 exactly one filled button is visible.

**Tests.** tests/app-navigation.test.ts: line 54 (page('#start', route).next === '#neuron') stays green because the class lesson-next-step stays; add that #start renders the label «Другой раздел» and that #loss still renders '<span>Следующий раздел</span><a class="lesson-next-step" href="#backprop">Обратный проход →</a>'; add that the render of #map has no class="lesson-header". The source regexes on rememberPlace, focus and scrollTo stay green.

**Risks.** The header picture must not push the title below the first window at 900–1100 px. r4f and this package meet only after the merge: check the single h1 then.

### r4h-start (wave 2, M) #start: compact head, progress strip, one help button, no empty verdict

Before at 390: two long paragraphs and nine cards, the mission heading at 1445 px, three stacked help buttons, no sign of work done, and (with the new verdict style) an empty box under every form. After: one line, a closed row with the mission list, a strip of nine marks with four clear states, one help button, a verdict only after an answer.

Solves: novice-P1, novice-P6, novice-P10, novice-P2. Depends on: r4a-tokens.

Files: `src/FirstSteps.tsx`, `src/first-steps.css`, `tests/first-steps-render.test.ts`

**Steps**

1. FirstSteps.tsx:178: the status paragraph gets a verdict class only when answer.text is not empty and no field is unfinished; otherwise no class (or first-steps-spoken as today).
2. Head (line 284): the new line, then a closed details whose summary counts missions with a result. Inside it stand the old second paragraph, unchanged, the sentence «После миссий — один маленький проект о данных.» (move it here if it stands in the replaced paragraph), and the existing div role=group with its nine buttons.
3. Strip at the end of «Итог»: an ol.mission-strip with eight numbered marks and the project mark. The state is derived here from the record (firstStepsRecord.ts:7 has `shown` and `result` per case): number only = not opened or opened; ✓ = result alone or corrected; ✓ with a dot = result hinted; dashed edge = a solution was shown and there is no result; a ring = the current one. Each li holds a .visually-hidden text: missionLabel, except for the dashed state, which uses the text below. One legend line under it. Then the existing single filled button «Следующая миссия: «…» →» (line 227).
4. NewCase (lines 132–134): one button that names the next help. Opened texts stand above it, each with a bold title. After the solution is open the button stays, reads «Показать решение» and has aria-disabled=true, so focus does not move. The note «Подсказки открываются по порядку.» stays while no help is open. Keep the double-click guard and the stored hint count.
5. judge() (line 31): a wrong answer with no unfinished field becomes 'Пока нет. ' + message. The message for an unfinished field is unchanged.

**Learner texts**

- Восемь миссий и маленький проект. Нужно только складывать, вычитать и умножать целые числа. В каждой миссии четыре коротких шага.
- Миссия 1 из 8 · решено 0 · все миссии
- На странице проекта: «Проект · решено 3 из 8 · все миссии»
- ✓ — решено. ✓ с точкой — решено с подсказкой. Пунктир — разобрано с решением. Кольцо — эта миссия.
- Скрытый текст метки: «Миссия 3: решено с подсказкой» (номер и строка из missionLabel)
- Скрытый текст метки, когда решение показано и результата нет: «Миссия 3: разобрано с решением»
- Подсказка 1 из 2
- Подсказка 2 из 2
- Показать решение
- Заголовки открытых текстов: «Подсказка 1: на что смотреть», «Подсказка 2: как считать», «Решение»
- Пока нет. {прежний текст ошибки}

**Acceptance**

- Clean profile at 390×844, 360×640 and 1280×800: the mission heading and the first sentence of the example are on the first screen; the first control of mission 1 is above 1900 px at 390.
- A clean mission shows no verdict box and no mark under «Проверить». An unfinished field shows its message without «Пока нет.» and without a box.
- The list opens by keyboard and shows nine entries with their states.
- Mission 1 solved alone, mission 2 with a hint, mission 3 with the solution shown: three different marks, each with its own text for a screen reader, also after a reload.
- Both hints and the solution open by touch and keyboard, the new text is in view each time, focus stays on the button, and after a reload the same helps are open.

**Tests.** tests/first-steps-render.test.ts: the head pattern becomes /Восемь миссий и маленький проект\..*После восьми миссий ты будешь понимать.*В миссии 7 это сделает компьютер\./s; line 110 («После миссий — один маленький проект о данных.») stays green; line 131 («Подсказки открываются по порядку.») stays green; line 159 expects 'Пока нет. Ты прибавил 1 один раз. Но тыкв две, и дороже стала каждая.' and line 157 (unfinished field) stays unchanged; the group with nine buttons is asserted inside the details; add the strip with nine items and the dashed-state text for a record with shown true and result null; add that a fresh #start has no class="feedback-retry"; help buttons are asserted as one button with the three texts in turn; «no Подсказка 3» and «no ваш/вы» stay.

**Risks.** Mission titles are one tap further away. The strip can look like a rating: plain words only, no percent.

### r4i-neuron-opening (wave 2, M) #neuron opens with the live neuron; short greeting; a basket task that works

Before: a 1274 px greeting, a five-line paragraph of numbers, the first slider at 3119 px, and a basket button that leads to an impossible task. After: a short greeting, a three-sentence definition, LiveNeuron with a task that has two answers, and a basket task with the answer w₁ = −2 that stays on the page while w₁ moves.

Solves: visual-P5, novice-P4, references-P9, core-lessons-P3. Depends on: r4a-tokens, r4b-live-neuron.

Files: `src/Foundations.tsx`, `tests/base-predictions.test.ts`

**Steps**

1. MissionsGreeting (lines 30–54) stays the first element with the same summary. Body: the new first line; the table with a fourth column «Наша корзина»; the pinned basket sentence; the button. A closed details «Что здесь новое» holds the two paragraphs about the bonus and the small digits, the list and the link back.
2. Line 87: replace the intro with the three sentences below, then render LiveNeuron with the task and the caption.
3. Line 94: the new prediction question; options, numbers and the right answer stay.
4. Line 118: p#neuron-task keeps id, classes and tabIndex. It shows the basket text when x1 = 2, x2 = 3, w2 = 1, bias = 1 and kind = 'relu' (w₁ is not part of the condition), otherwise the present text without its last sentence.

**Learner texts**

- Это тот же расчёт: штуки — входы, баллы — веса, добавка — смещение.
- Четвёртый столбец таблицы «Наша корзина»: «2 и 3» (сколько штук), «2 и 1» (баллы за одну штуку), «1» (добавка), «8» (итог).
- Что здесь новое
- Нейрон — это маленький расчёт. Он умножает каждое входное число на свой вес, складывает результаты и прибавляет ещё одно число — смещение. Последний шаг — активация ReLU: число больше нуля она пропускает, а остальные заменяет нулём.
- Задание у живого нейрона: «Сделайте сумму равной 8. Есть два способа. Какие веса подошли?»
- Подпись под живым нейроном: «Это новый пример: входы 3 и 2. Голубой — первый вход, жёлтый — второй, фиолетовый — смещение 1. Те же цвета — в ролике.»
- Опыт поставит входы 3 и 1, веса 1 и −2 и активацию ReLU. Смещение b вырастет с −2 до 1. Каким станет выход (его обозначают a)?
- Попробуйте. Корзина даёт 8. Двигайте вес w₁ влево. При каком w₁ выход станет нулём?
- Попробуйте. Двигайте только смещение b и найдите место, где выход a меняется с нуля на число больше нуля.

**Acceptance**

- Clean profile at 1280×900 and 390×844: a slider is inside the first window (3119 px today).
- After a mission at 390 the open greeting is under 700 px.
- Live neuron: weights (1, 2) give 3·1 + 2·2 + 1 = 8 and weights (3, −1) give 3·3 + 2·(−1) + 1 = 8; no other pair in the range gives 8.
- After the basket button the basket text is on the page at w₁ = 2, at w₁ = 1,9 and at w₁ = −2. At w₁ = −1,9 the output is 0,2; at w₁ = −2 it is 0 (2·(−2) + 3·1 + 1 = 0). After the activation is changed to sigmoid the other text shows.
- The prediction still answers «Станет 2» (3·1 + 1·(−2) + 1 = 2).

**Tests.** tests/base-predictions.test.ts: the row pattern becomes <tr><th scope="row">добавка</th><td>смещение</td><td>b</td><td>1</td></tr>; the line that pins «С числами корзины из начала урока такого места нет…» is replaced by an assertion on the present text without it; add a source check that the basket text is chosen by x1 === 2, x2 === 3, w2 === 1, bias === 1 and kind === 'relu' and that the condition does not read w1; update the prediction question if it is pinned. The patterns ^<details…Пришли из «Первых шагов»?, the basket sentence, the onBasket source regex and «no та же корзина» stay.

**Risks.** w₁ = −2 is the end of the slider, so a reader can hit it by accident; the question still makes them read the value. Film numbers are not touched.

### r4j-controls (wave 2, M) Shared controls: slider row, empty chart line, tables that show they continue

Before: each slider shows its value twice above a short track; an untrained chart is an empty frame; wide tables are cut mid-word. After: one value and a full-width track with end marks; one line instead of an empty chart; a shadow on the cut side of a table.

Solves: interactives-P8, visual-P7, advanced-lessons-P6, advanced-lessons-P9, interactives-P10. Depends on: r4a-tokens.

Files: `src/ui.tsx`, `src/range-control.css`, `src/chart-data.css`, `tests/lesson-render.test.ts`

**Steps**

1. Range (lines 12–57): first line name and number field, second line the slider over the full width with its minimum and maximum as small marks. Remove the output badge (line 32). Keep the accessible name, «(точное значение)», Enter, Esc and the arrow keys.
2. Chart (lines 95–179): an optional prop emptyText; while every series has at most one point and emptyText is given, render one p.chart-empty in place of the SVG. Add the empty flag to the dependency list of the measuring effect (line 127 lists only xmin, xmax, ymin, ymax), so the chart measures itself when the SVG first appears. Keep the early return below all hooks.
3. TableScroll (lines 76–90): add the class table-scroll; chart-data.css draws the shadow with two backgrounds (one local, one scroll), so it disappears at the end of the table.

**Learner texts**

- No new text here. Callers pass their emptyText in releases 5 and 6.

**Acceptance**

- At 390 the slider track is about 280 px (205 today) and no row is higher than 91 px; at 320 px long names wrap without sideways scroll.
- A screen reader hears the value once after a change.
- LoRA, CLIP and Word2Vec tables at 390 show a shadow at the right edge that disappears at the end.
- A Chart without emptyText looks as before. A Chart that starts empty and gets a second point without a change of its axis limits has the width of its container, not 480 px.

**Tests.** tests/lesson-render.test.ts: line 68 (no <output in a static render) stays green; add one static-render assertion that Range has no <output and that Chart with emptyText and one point renders the text.

**Risks.** Every slider of the textbook changes: look at the seed field without a slider and at «Время пути t» at 320 px. The sticky first column of advanced-P9 is not done.

### r4k-mission-pictures (wave 3, M) Missions: the slider moves the picture

Before: in missions 2, 4 and 5 the slider changes one sentence. After: the shapes of the example change with it; mission 1 shows its new basket as shapes.

Solves: novice-P7, novice-P5. Depends on: r4h-start.

Files: `src/firstStepsMissions.ts`, `src/FirstSteps.tsx`, `tests/first-steps-render.test.ts`, `tests/first-steps.test.ts`

**Steps**

1. firstStepsMissions.ts: the view functions of missions 2, 4 and 5 return the Picture built from the current slider value. Mission 2: every pear shows its number, the old one crossed out. Mission 4: tokens are added and the stickers appear. Mission 5: the bonus tag changes.
2. FirstSteps.tsx: intro accepts a picture; mission 1 shows the new basket above the question. Reuse Picture (line 50) and its styles.
3. tests/first-steps.test.ts lines 258–259 compare the whole output of view() for m4 and m5 through `words`: make `words` read only the text blocks, so the added Picture block does not change the expected sentences.
4. Only after the owner's yes (owner question 1): in MissionBody (line 210) steps 3 and 4 stay one-line cards until the prediction; a mission with stored work stays open.

**Learner texts**

- No text or number changes for the pictures. The text description of each picture names the current values in the mission's existing wording.
- Only with the owner's yes: «Сначала сделай прогноз. Можно выбрать «Пока не знаю».»

**Acceptance**

- At 390 move each slider from end to end: picture, sentence and total agree at every value, and picture and slider are on the screen together.
- Mission 4 at its largest input on 360 px: shapes wrap without sideways scroll.

**Tests.** tests/first-steps.test.ts: the expected sentences of lines 258–259 stay; only the helper changes. tests/first-steps-render.test.ts: for missions 2, 4 and 5 the rendered description contains the slider value at two positions. With the gate: «Итог откроется после прогноза.» stays and the new sentence is asserted on a clean profile.

**Risks.** The gate adds a step inside a mission; without the owner's yes it is skipped and novice-P5 stays open.

### r4l-film-behaviour (wave 3, M) Film: start card, phone step row, restore button only when usable; honest question label

Before: the poster shows the final frame with the answer; on a phone five chapter buttons form a column; a disabled restore button always stands there; closing questions carry «Предскажи → измени → проверь». After: a start card hides the answer; one row of numbered steps with the current name; no dead button; «Проверьте себя».

Solves: interactives-P5, interactives-P6, references-P3, advanced-lessons-P10. Depends on: r4a-tokens, r4d-film-layout, r4j-controls.

Files: `src/LessonAnimation.tsx`, `src/backprop-animation.css`, `src/ui.tsx`, `src/TransformerHeadLab.tsx`, `tests/film-panel.test.ts`

**Steps**

1. Start card: a new element with the classes stage and film-start, placed before the video in the DOM; it covers the picture until the first play or until the video gets focus. The .stage rules of r4a give its text and button their colours. Its button plays the film and moves focus to the video. If play() is refused, the card goes and the existing message stays.
2. The caption strip takes no room until the first play (a class film-started on the container); the pinned empty caption markup stays.
3. Chapters: each button holds a number span and a title span. Up to 600 px the titles are visually hidden, the buttons are at least 2.75rem square in one row, and a p.film-step-now with aria-hidden shows the current title in var(--stage-ink) on the dark row.
4. «Вернуть мои настройки» gets hidden={!example.canRestore} in place of disabled; the string stays in the markup once.
5. Strip the literal fallbacks from the --stage-* tokens in backprop-animation.css.
6. ui.tsx line 181: the default eyebrow of Exercise becomes «Проверьте себя». If TransformerHeadLab.tsx relies on the default, pass the old text there explicitly.

**Learner texts**

- ▶ Смотреть ролик
- Без звука. Один раз ролик остановится и задаст вопрос.
- Для ролика без вопроса: «Без звука.»
- Когда длина известна, строка начинается с неё: «44 с. Без звука. Один раз ролик остановится и задаст вопрос.»
- Мелко? Откройте ролик во весь экран кнопкой плеера и поверните телефон.
- Проверьте себя

**Acceptance**

- #backprop at 390 and 1280: the sum 520 is not visible before play; click and Enter both start the film.
- Panel height at 390 on #neuron, #loss, #rl and #gnn is under 920 px (about 1250 today).
- Every step button is at least 44×44 px and keeps its full name for a screen reader.
- After a chapter button the card is gone; the fallback for a missing video still appears; a running caption does not move the page.
- The texts of the start card and the current step name reach 4.5:1 on the dark background.

**Tests.** tests/film-panel.test.ts: the order array and the help markup stay; line 23 expects <span class="eyebrow">Проверьте себя</span>; add that «Вернуть мои настройки» carries hidden when canRestore is false and that the start button is in the markup before <video. The four source regexes stay green.

**Risks.** All 71 films. iPhone Safari allows full screen only through the player, so the hint asks for that. At least 43 closing questions get the new label; search the built pages for the old one.

### r4m-cleanup (wave 3, S) Remove replaced styles and unused tokens; folds without a card; header as wide as the page

Before: styles of the old home and sidebar remain, a lone fold sits in a tall card, and at 1920 the header runs wider than the content. After: dead rules are gone, a closed fold is a plain row, and logo and menu line up with the content.

Solves: visual-P7, visual-P8, core-lessons-P5. Depends on: r4f-home, r4g-lesson-head.

Files: `src/styles.css`, `src/landing.css`, `src/live-neuron.css`, `src/lesson-picture.css`, `tests/ui-css.test.ts`

**Steps**

1. Delete the rules for .hero-equation, .equation-*, .hero-inputs, .overview-hero, .hero-secondary, .landing-entries>:first-child (landing.css:6–7), the routes cards, .range-control output and .local-note. Keep the pipeline rules.
2. tests/ui-css.test.ts: remove the row that reads .hero-equation and the four equation rows.
3. Strip the token fallbacks from live-neuron.css and lesson-picture.css.
4. Search src for every --t1…--t7, --s1…--s8 and --r1, --r2: delete from :root each name that no rule uses.
5. styles.css: .panel:has(> details:only-child) and a closed details.panel lose box and padding and get a hairline; a closed row is about 3.625rem (98 px today).
6. The inner header gets the same maximum width as .app-layout. No third column.

**Learner texts**

- No text changes.

**Acceptance**

- At 1920 the logo's left edge and the menu's left edge are on one line.
- At 1280 and 390 the pages match pictures taken before this package, except for folds.
- #neuron: no card holds only a closed fold.
- The home main button is still filled after .landing-entries>:first-child is gone.

**Tests.** tests/ui-css.test.ts with the five rows removed; 'every variable without a fallback is defined' stays green after the fallbacks go and the unused tokens are deleted.

**Risks.** Deleting a token that a later release wants (for example --s7) is cheap to undo: the release that needs it adds it back.

### Acceptance of release-4

- pnpm test and the build are green; the 1236 grading manifests, the film files and the catalogue are byte-identical to the previous release.
- Pictures of all 21 pages at 1280 and 390: warm page, page-coloured header, white cards, serif headings; no sideways scroll at 320 px.
- Home has one h1 and no shell header. At 1280×900 and 390×844 the main button and a slider of the live neuron are inside the first window; at 320×568 the main button is. Weights 1 and −3 show sum −2 and output 0. The contents are an even grid of 15 tiles.
- A returning reader sees «Продолжить» first with the place name; with blocked storage the home page works and shows «Начать с нуля».
- #start at 390: the mission heading is on the first screen; a clean mission shows no verdict box; right and wrong answers differ in greyscale.
- #neuron at 390: a slider is inside the first window; the basket button leads to a task whose text stays while w₁ moves and whose answer is w₁ = −2.
- Film panel at most 800 px at 1280 and under 920 px at 390 on #neuron and #vae; the answer is not visible before play; with the question open and an answer chosen every text reaches 4.5:1.
- Dark stage: slider names, links and buttons reach 4.5:1 and slider colours 3:1.
- Keyboard walk through home, #start and #neuron: every control is reachable, the focus ring is visible on light and dark surfaces, reduced motion is respected.

## release-5: Lessons and experiments: one lab stage where the picture stands first and, where it fits, stays visible; the neuron lab drawing; MSE as squares; openers for #loss, #backprop and #optimizers; XOR and the boundary lab with the map first; #network in four chapters; a calm loading state; results that a screen reader hears.

### r5a-lab-stage (wave 1, M) LabStage: picture first, sticky where it fits, result spoken once; slider tone

Before at 390: the picture is 340–1000 px below the slider and a screen reader hears nothing. After: one component puts the picture first, keeps a short picture under the lesson bar, and speaks the result once. The visible «Сейчас» line stays under the sliders.

Solves: interactives-P1, access-speed-P1, references-P6, references-P7, visual-P6. Depends on: nothing.

Files: `src/LabStage.tsx`, `src/lab-stage.css`, `src/ui.tsx`, `src/range-control.css`, `tests/lab-stage.test.ts`

**Steps**

1. LabStage({now, loose, children}): a div.lab-stage (plus lab-stage-loose when `loose`) with the children and a .visually-hidden element with role status that gets `now` through useSettled 700 ms after the last change. It renders no visible line. Contract for callers: LabStage is a direct child of the lab's grid (.lab-grid, .vg-columns or .dc-columns), placed in the DOM between the controls panel and the result panel; the visible line is a p.lab-now at the bottom of the controls panel.
2. lab-stage.css: .lab-stage is a white card (var(--card), 1px var(--line), var(--r2), min-width 0); .lab-now gets the look of .neuron-live-result.
3. From 901 px: :has(> .lab-stage) > :first-child {grid-row: span 2}, so the stage stands in the second column above the result panel.
4. Up to 900 px: .lab-stage {order: -1}. No rule changes the parent's display: `order` works on grid items, and vae-gan.css and diffusion-course.css are one column there.
5. Sticky only at max-width 900 px and min-height 700 px, and only without `loose`: position sticky, top calc(var(--bar-1) + var(--bar-2)), z-index 1, max-height 14.5rem. In the same media block: :has(> .lab-stage:not(.lab-stage-loose)) > :not(.lab-stage) :is(input, select, button, summary) {scroll-margin-top: 15rem}. Do not set scroll-padding on html.
6. In this file, inside @media (min-height: 561px): html:has(.lesson-body:not([hidden]) > .lesson-outline) {--bar-2: 3.8125rem}.
7. ui.tsx: Range gets an optional tone 1–4 that sets --tone to var(--d1…--d4); range-control.css uses it for accent-color and a small mark beside the name. No Chart height prop.

**Learner texts**

- No fixed text; each lab passes its «Сейчас: …» line (see r5f, r5g, r5l).

**Acceptance**

- In a test lab at 390×844 with a picture under 14.5rem the picture stays in view while a slider moves; at 320×568 it stands first and does not stick; with `loose` it stands first and does not stick at any size.
- At 1280 the stage stands in the right column above the result panel.
- Open #neuron, then #architectures: a stage there sticks at the very top, not 61 px below it.
- Five quick arrow presses give one status update.
- Tab through a lab with a started task: no focused control is under the stage or under .action-check. A click on a button of «В этом уроке» still lands the heading right under the row.

**Tests.** New tests/lab-stage.test.ts: the static render contains the children, an empty status and no visible now text; `loose` adds the class; a Range with tone 2 renders the --tone style. tests/lesson-parts.test.ts lines 52–53 (padding and margin pair of learning-ux.css) stay green untouched.

**Risks.** The first-child rule assumes the controls panel is the first child and that the grid has three children. Pictures with tap targets must stay clickable inside the stage.

### r5b-prediction-task (wave 1, M) Prediction and task in one kind of box; guess and result after a prediction

Before: a prediction without a box, a task card, and after a prediction all answers stay grey with a paragraph. After: both steps share one box look; the answer list closes to «Прогноз» and «Получилось».

Solves: interactives-P7, core-lessons-P8, visual-P7. Depends on: nothing.

Files: `src/PredictionExperiment.tsx`, `src/prediction-experiment.css`, `src/ActionExercise.tsx`, `src/action-exercise.css`, `tests/action-exercise.test.ts`, `tests/lesson-parts.test.ts`

**Steps**

1. prediction-experiment.css and action-exercise.css: the same card (white, radius var(--r2), 1px var(--line)). The headings keep their texts.
2. PredictionExperiment: after the run the option list closes to two lines; «Получилось» is shown only when the caller passes the index of the right option (a new optional field). «Пока не знаю» gets no verdict. Then the explanation and the existing «Повторить этот опыт», which opens the list again. The verdict paragraph of line 49 and its classes stay.
3. Each of the two cards has at most one filled button (class primary): «Проверить на опыте» and «Начать задание».

**Learner texts**

- Прогноз: {выбранный вариант}
- Получилось: {верный вариант}

**Acceptance**

- #backprop at 390: choose «Не изменится»; the block is lower than today's 702 px and names the guess.
- Missions on #start: the stored records and the texts «ты» are unchanged; the page has no «ваш» or «вы».
- Keyboard focus still goes to «Повторить этот опыт».

**Tests.** tests/lesson-parts.test.ts has the only helper that presses PredictionExperiment (`press`, line 77): add there a render after a run with the right-option field (both lines present) and without it (only «Прогноз»); line 112 (<p class="feedback-retry">Результат отличается от прогноза. Объяснение.</p>) and the dl pins stay. tests/action-exercise.test.ts stays green. tests/first-steps-render.test.ts («no ваш/вы») must stay green without edits.

**Risks.** The component is used in many labs and in the missions. Callers fill the right-option field in r5f, r5g and r5l; other uses keep today's text.

### r5c-opener-figures (wave 1, M) Small live figures: MSE as squares and three lesson openers

Before: the first screen of #loss, #backprop and #optimizers is text only, and MSE is two lines through unrelated examples. After: MseSquares and three small openers that repeat the numbers of the text and react to one control.

Solves: core-lessons-P3, interactives-P4, references-P5. Depends on: nothing.

Files: `src/LessonOpener.tsx`, `src/lesson-opener.css`, `tests/lesson-opener.test.ts`

**Steps**

1. MseSquares({targets, predictions}): the examples side by side, each with the target dot in var(--d4) labelled «цель», the prediction dot in var(--d2) labelled «ответ», the gap and a square whose side is the gap, with the squared error beside it (outside the square); the formula line below when there is more than one example.
2. LossOpener: not a drawing of its own. It renders MseSquares with targets [3] and predictions [answer], one Range «Ответ модели» (0…6, step 1, start 5) and one sentence that follows the slider (three forms below).
3. BackpropOpener: the graph p = q·q + q with a slider «q» from 2 to 4, step 0,1, start 3.
4. OptimizerOpener: a point on the curve L = x·x, start at 2, rate 0,1, with the buttons «Один шаг» and «Сначала», and the line that says where the gradient comes from.
5. Each figure is a white card with role img on the SVG and the same numbers as text. Export the pure functions for the test.

**Learner texts**

- Ответ модели
- Ответ больше 3: «Правильный ответ 3, модель сказала 5. Промах: 5 − 3 = 2. Квадрат промаха: 2·2 = 4.»
- Ответ меньше 3: «Правильный ответ 3, модель сказала 1. Промах: 1 − 3 = −2. Квадрат промаха: (−2)·(−2) = 4.»
- Ответ равен 3: «Правильный ответ 3, модель сказала 3. Промах 0. Квадрат промаха: 0.»
- q = 3: q·q = 9, плюс q = 3. Итого p = 12.
- При q = 3,1: «q = 3,1: q·q = 9,61, плюс q = 3,1. Итого p = 12,71.»
- Подвиньте q. Оба пути меняют p.
- Кривая: L = x·x. Её градиент здесь равен 2·x.
- Число 2, градиент 4. Шаг: 0,1 · 4 = 0,4. Новое число: 1,6.
- После одного нажатия: «Число 1,6, градиент 3,2. Шаг: 0,1 · 3,2 = 0,32. Новое число: 1,28.»
- Один шаг
- Сначала
- MSE = (0,25 + 0,25 + 1) / 3 = 0,5
- Сторона квадрата — промах. Площадь — квадрат промаха. MSE — средняя площадь.
- Подписи точек: «цель», «ответ».

**Acceptance**

- The opener numbers equal the numbers of each lesson intro: 3 and 5 give 4; q = 3 gives 12 and q = 3,1 gives 12,71 as in the intro (Foundations.tsx:373); 2 with gradient 4 gives 1,6.
- LossOpener at answers 1, 3 and 5 shows the three sentences; the square at 1 and at 5 has the same size.
- MseSquares at 390 and 1280: when a miss goes from 1 to 2, its square has four times the area and its label reads 4.
- Each control works from the keyboard.

**Tests.** New tests/lesson-opener.test.ts: (5 − 3)² = 4 and (1 − 3)² = 4; q = 4 gives 20 and q = 3,1 gives 12,71; two optimizer steps give 1,6 and 1,28; the side of each square equals |ŷ − y| at the slider ends; the three squared errors 0,25, 0,25 and 1 average to 0,5.

**Risks.** The openers must not answer the prediction below them; they repeat only the intro numbers and give no mark. A small miss gives a small square; its number stands outside the square.

### r5d-boundary-map-first (wave 1, M) Boundary lab: the map first, training buttons beside it, a tap near a point selects it

Before: buttons, a budget slider and five notes stand above the map; points are 18 px targets. After: the map on the left with buttons, counter, scores and threshold on the right (on phones: map, buttons, scores, legend); exact settings in one fold; a tap within 12 px selects the nearest point and any other tap still sets the free probe point.

Solves: core-lessons-P1, access-speed-P8. Depends on: nothing.

Files: `src/BoundaryPlayground.tsx`, `src/boundary-playground.css`, `tests/boundary-playground.test.ts`

**Steps**

1. Inside .boundary-experiment-layout (lines 328–396) move figure.boundary-map-figure (350–377) above .boundary-training (330–349) in the JSX, so Tab follows the eye. Keep the ids boundary-lesson-training and boundary-lesson-probe.
2. Wrap .boundary-budget (340), «Следующий пакет», .boundary-reset-help and the L2 note in one closed details.
3. boundary-playground.css line 65 and the 1000 px rule: the new columns.
4. One click handler on the map SVG: when a sample lies within 12 CSS px of the tap, select the nearest one; otherwise set the probe to the exact place of the tap, as chooseProbe does today. The visible marks (r 2.8 and 3.7, triangle) and the keyboard path stay.

**Learner texts**

- Точные настройки обучения

**Acceptance**

- From the top of the map to the bottom of the last training button is at most 520 px at 1280×800 and 390×844.
- Press «100 шагов» with the lab at the top of the window: line and scores change without scrolling.
- A tap 10 px beside a lone point selects it; a tap between two points selects the nearer one; a tap 20 px away from every point puts the probe exactly there.
- A saved experiment opens unchanged.

**Tests.** tests/boundary-playground.test.ts: update any assertion on the order of training block and figure; add that the fold holds the budget control.

**Risks.** With 128 points about a quarter of a phone map still snaps to a point (computed by the critic: 28 % for circles at 12 px).

### r5e-scenes-matrices (wave 1, M) 3D scenes with real axis names; matrix colours that show the sign

Before: X, Y, Z on the drawing with a list that translates them, three camera sliders at once; −1 and +1 in the same teal. After: an optional short name per axis, also on the two view buttons; the camera sliders in a fold; positive cells green, negative brown, zero white.

Solves: interactives-P9, interactives-P3. Depends on: nothing.

Files: `src/Scene3D.tsx`, `src/scene3d.css`, `src/scene3dMath.ts`, `tests/scene3d.test.ts`, `tests/lesson-render.test.ts`, `src/sign-color.ts`, `tests/sign-color.test.ts`, `src/ArchitectureLesson.tsx`, `src/TransformerCourse.tsx`, `src/CnnShiftLab.tsx`

**Steps**

1. src/scene3dMath.ts:8: add the optional axisNames (three strings) to Scene3DProps; ThreeD.tsx passes that type on.
2. Scene3D: the prop replaces the constant axisNames of line 8 (default X, Y, Z). The buttons of lines 135–136 build their labels from the names: «Спереди · {имя 1}–{имя 3}» and «Сверху · {имя 1}–{имя 2}». The two buttons and «Сбросить вид» stand directly under the picture; the three camera Range controls (129–131) go into a closed details.
3. sign-color.ts: signColor(value, scale) returns the rgba that CnnShiftLab.tsx line 18 computes today (39,105,78 for positive, 183,93,36 for negative, alpha up to .28, nothing for zero). Use it in CnnShiftLab.tsx:18, ArchitectureLesson.tsx:35 and the matrix of TransformerCourse.tsx:42. Masked cells (−∞) keep their look.
4. Add the legend line under the first matrix of each lab.

**Learner texts**

- Повернуть точнее
- Зелёное — больше нуля, коричневое — меньше, белое — ноль.
- Кнопки вида с именами осей, например: «Спереди · x₁–a», «Сверху · x₁–x₂». Без имён остаются «Спереди · X–Z» и «Сверху · X–Y».

**Acceptance**

- CNN lab: the filter columns −1, 0, +1 have three different backgrounds. #transformer chapter 3: the cell −0,25 is brown.
- Text on the darkest cell reaches 4.5:1.
- Keyboard rotation works after opening the fold.
- The build's type check passes.

**Tests.** New tests/sign-color.test.ts: positive, negative, zero and non-finite input. tests/lesson-render.test.ts (it renders Scene3D): the default names stay X, Y, Z and given names replace them on the axis key and on both buttons. tests/scene3d.test.ts imports only scene3dMath.ts and stays green.

**Risks.** Attention weights are never negative, so they become green. The other 18 scenes keep X, Y, Z until filled.

### r5f-neuron-loss-labs (wave 2, L) #neuron lab drawing, #loss opener and squares, real heading levels in three lessons

Before: the neuron lab is five green sliders, a formula and a table; #loss opens with text and draws MSE as lines; 17 flat level-3 headings. After: the neuron drawing reacts to all five sliders and to the chosen activation in its film colours; #loss opens with a live number line and shows MSE as squares; parts are level 2.

Solves: core-lessons-P7, interactives-P2, references-P1, visual-P6, references-P7, interactives-P4, references-P5, core-lessons-P3, core-lessons-P8, interactives-P1, access-speed-P1, references-P6, interactives-P9, access-speed-P6. Depends on: r5a-lab-stage, r5b-prediction-task, r5c-opener-figures, r5e-scenes-matrices.

Files: `src/Foundations.tsx`, `tests/base-predictions.test.ts`, `tests/lesson-parts.test.ts`

**Steps**

1. Neuron lab (119–144): add LabStage as a direct child of div.lab-grid, between the two section.panel elements, holding NeuronFigure with x1, x2, w1, w2, b, output={output} and activation={activationNames[kind]}; `now` gets the text of the «Сейчас» line. Line 130 (.neuron-live-result with its button) stays as the visible line; .neuron-live-result is not deleted (line 160 uses it too). The formula (134) stays; the table (135–140) goes into a closed details. Ids neuron-controls and neuron-result stay on the panel headings. Ranges get tone 1 for x₁ and w₁, 2 for x₂ and w₂, 3 for b.
2. 3D block (146–150): axisNames x₁, x₂, a. For kind 'relu' the height maximum is fixed at 14 and the note below is shown; for sigmoid and tanh the maximum stays 1 and there is no note.
3. #loss: LossOpener under the intro (218). Line 247: the paragraph «Попробуйте…» becomes the first line of the controls panel. The Chart at 261 is removed; LabStage with MseSquares becomes a direct child of that .lab-grid between the panels; a p.lab-now with the MSE stands at the bottom of the controls panel. Line 266 keeps only its first sentence.
4. BCE (301): LabStage with `loose` around the chart as a direct child of its grid (the chart is 398 px high at 390); a p.lab-now at the bottom of its controls panel.
5. partHeading (line 24) and «Итог урока» of the three lessons become level 2; the class .lesson-part keeps the look.
6. Pass the right-option index to the three PredictionExperiment calls.

**Learner texts**

- Тот же расчёт таблицей
- Только для ReLU: «Высота оси a всегда 14, чтобы большие веса выглядели круче.»
- Сейчас: MSE = 0,5
- Сейчас: BCE = {значение}
- Большой промах штрафуется сильнее: ошибка 2 даёт квадрат 4, ошибка 1 — квадрат 1.

**Acceptance**

- #neuron at 390×844: move each of the five sliders; the drawing stays in view and changes. With x = [2; 1], w = [−1; 1], b = 0 and ReLU the drawing shows z = −1 and a = 0; with sigmoid it shows the same output as the result line (0,27).
- #neuron at 360×640: the line «Сейчас: z = … → a = …» is under the sliders as today.
- With ReLU and b = 0, set w = (0,8; −0,4) and then (1,6; −0,8): the second 3D surface is higher.
- #loss at 390: both sliders move the squares in view; the BCE chart stands directly above its sliders; the first control of the page is inside 1.2 screens.
- The heading audit lists no skipped level on #neuron, #loss and #backprop; the links of «В этом уроке» still work and land right under the row.

**Tests.** tests/base-predictions.test.ts: keep the order prediction → action-exercise → lab-grid → status; adapt the pattern for the stage between the panels and its own status element. tests/lesson-parts.test.ts: h3 becomes h2 for the part headings of Foundations if pinned.

**Risks.** This package must not change OptimizerLesson strings that base-predictions.test.ts checks. A fixed height of 14 makes the starting surface fairly flat; the note says why.

### r5g-xor-optimizers (wave 2, L) XOR: the map beside the training buttons; #optimizers begins with SGD

Before: «100 шагов» stands next to the loss chart, the map with a second table and a second pair of buttons comes a screen later, the status speaks only a step number; #optimizers opens on Adam and uses other colours than its film. After: controls left, map right, one table, one group of buttons; the status says loss and correct classes; #optimizers opens on SGD with a live opener.

Solves: core-lessons-P6, core-lessons-P10, access-speed-P7, core-lessons-P3, interactives-P10, interactives-P1, interactives-P9, visual-P6. Depends on: r5a-lab-stage, r5c-opener-figures, r5e-scenes-matrices.

Files: `src/Experiments.tsx`, `src/DecisionBoundaryLesson.tsx`, `src/decision-boundary.css`, `tests/decision-boundary.test.ts`, `tests/lesson-routing.test.ts`

**Steps**

1. Line 43: useCourseSection('optimizers', 0). OptimizerOpener under the intro (61), before the prediction; the order prediction → «Попробуйте» stays (pinned for Experiments in base-predictions.test.ts, which r5f owns).
2. LabStage around the trajectory plot as a direct child of its grid; measure the plot at 390 px and pass `loose` if it is taller than 14.5rem. A p.lab-now with the line below stands at the bottom of the controls panel.
3. Line 20: look at the optimizer film first. If it shows SGD blue and momentum gold, set colors = { sgd: '#0b6e8f', momentum: '#8f5a00', adam: '#6a52a0' }; the dash patterns stay. If the film differs, leave the colours and report it.
4. XOR (185–203): .lab-grid with the controls (h3#xor-controls stays) on the left and the DecisionBoundaryLesson map on the right. A prop hides its own buttons (DecisionBoundaryLesson.tsx about line 131) and its second table (about 136). The table of line 198 stands under the map, the loss Chart below with emptyText. The 3D details (181–189) move to the end of the part; the threshold and the probe point stay under the map.
5. Line 196: the paused status follows the template below; nothing extra is spoken during «Автообучение».
6. 3D scenes of this file get their axis names.

**Learner texts**

- Сейчас: шаг {n}. L: SGD {a} · momentum {b} · Adam {c}
- Нажмите «100 шагов» — здесь появится кривая.
- Шаблон статуса: «Обучение XOR на паузе. Шаг {n}. BCE {значение}. Верных классов {k} из 4.»
- Проверьте любую точку

**Acceptance**

- A clean #optimizers shows «θₜ = θₜ₋₁ − ηgₜ» and offers the SGD practice; #optimizers?topic=unit.optimizer.adam still opens Adam.
- From the top of «100 шагов» to the bottom of the map is at most 700 px at 1280 and 390 (1122 and 1793 today).
- Часть 1 has one table of the four examples and one group of training buttons.
- After «100 шагов» with seed 42 one status message: step 100, BCE 0,03416, «Верных классов 4 из 4». No stream during automatic training.
- The three optimizer lines reach 3:1 on the chart background.

**Tests.** tests/lesson-routing.test.ts line 228: start('optimizers', 2) becomes start('optimizers', 0). tests/decision-boundary.test.ts: add the render with hidden buttons and table; the text alternative of the map stays. If a test pins '#27694e' for the SGD line, change it with the colour.

**Risks.** A reader with stored Adam code must still find it through the chapter list. The film button jumps to xor-controls. The film colours were reported by the visual study and not checked here.

### r5h-loading (wave 2, S) Calm loading: first screen in index.html and a lesson placeholder that fills the window

Before: a blank page until the script arrives, then «Загружаем раздел…» with the next-section button under it, then a jump (layout shift up to 0.583). After: the name of the textbook appears with the HTML, and the placeholder fills the window with no next-section card or footer.

Solves: access-speed-P2, access-speed-P3. Depends on: nothing.

Files: `src/App.tsx`, `index.html`, `src/styles.css`, `tests/section-loading.test.ts`

**Steps**

1. index.html: inside #root a block with the brand text copied from the header of App.tsx, the loading line, and a second line with a reload link. An inline <style> holds @keyframes late{from{visibility:hidden}}. The second line carries style="animation:late 0s 8s both!important": the inline important declaration beats `animation:none!important` of styles.css:138, so the line appears after 8 s also with reduced motion, and nothing moves. Inline styles use the page and ink colours. React replaces the block on start.
2. App.tsx line 178: the Suspense placeholder gets the class lesson-loading.
3. styles.css: .lesson-loading has min-height 100vh. main:has(.lesson-body:not([hidden]) .lesson-loading) :is(nav.lesson-next, footer) {display: none}. The selector names the visible lesson: visited lessons stay mounted with `hidden`.

**Learner texts**

- Загружаем учебник…
- Страница не открылась? Проверьте подключение и обновите её.
- Обновить страницу
- Загружаем раздел «{название}»…

**Acceptance**

- With the script blocked the page shows the name at once and the second line with a working link after about 8 s. With reduced motion the second line is absent at 2 s and present after 8 s.
- At 390 with 1600 kbit/s the layout shift is below 0.1 on the 8 measured pages.
- A picture taken during loading shows no «Следующий раздел». After start one main heading exists.
- When a lesson fails to load, the next-section card is visible again. A hidden lesson that is still loading does not hide the card or footer of the open one.

**Tests.** tests/section-loading.test.ts: the placeholder has the class lesson-loading and role status; add a check that index.html holds the two lines inside #root.

**Risks.** A short flash of the block on fast connections. #practice loads its panel in a second step and may need the same class.

### r5i-practice-card (wave 2, S) Closed practice card: one thin row that names its topic

Before: three identical 218 px cards «Практика кодом — по желанию» in #neuron and five in #network. After: one row each, and the heading and the button name the topic when the caller passes a label.

Solves: access-speed-P4, core-lessons-P5, practice-P1. Depends on: nothing.

Files: `src/practice/PracticeCloudProvider.tsx`, `src/practice/practice.css`, `tests/practice-section.test.ts`

**Steps**

1. practice.css: section.practice-closed is one row with heading and button on one line, at least 2.75rem high; the note moves under the heading in small text.
2. Only with the owner's yes (owner question 3), the smallest edit in PracticeCloudProvider.tsx lines 218 and 240–244: an optional prop label; the h3 ends with «: {label}» and the button gets a .visually-hidden «: {label}». Without a label the card is as today.
3. Without the owner's yes: CSS only.

**Learner texts**

- Практика кодом — по желанию: {метка}
- Открыть практику: {метка}
- Метки: unit.neuron.affine — «сумма и смещение»; unit.neuron.activation — «активация»; unit.neuron.dense — «слой для пакета примеров»; unit.loss.mse — «MSE»; unit.loss.bce — «BCE»; unit.backprop.shared — «два пути к одной ошибке»; unit.backprop.check — «проверка градиента»; unit.optimizer.sgd — «SGD»; unit.optimizer.momentum — «momentum»; unit.optimizer.adam — «Adam»; unit.network.split — «обучение и проверка»; unit.network.boundary — «граница решения»; unit.network.representations — «скрытый слой»; unit.network.xor — «сеть XOR»; unit.network.diagnostics — «порог и ошибки».

**Acceptance**

- A closed card is at most 64 px high at 1280 and wraps cleanly at 320 px.
- A practice with stored work still opens by itself; #vae and #practice look right.
- No catalogue request before the click.
- Each label is read against the catalogue title of its topic before the release.

**Tests.** tests/practice-section.test.ts: add PracticeSection with a label (heading and button name contain it) and without one (unchanged text). The block-order assertions of lines 103–106 stay.

**Risks.** The file belongs to the unpublished branch: one prop and two insertions, nothing else. The labels are passed by r5k and r5l in wave 3.

### r5j-boundary-questions (wave 2, M) Guided questions of the boundary lab: visible choices, the current step beside the map

Before: a select with «Свободный опыт» and 1600–2400 px of instructions above the map. After: three buttons; a chosen question shows only its current step in the right column; one button sets the sample conditions and one trains to step 700.

Solves: core-lessons-P9. Depends on: r5d-boundary-map-first.

Files: `src/BoundaryLessons.tsx`, `src/boundary-lessons.css`, `src/BoundaryPlayground.tsx`, `tests/boundary-lessons.test.ts`

**Steps**

1. BoundaryLessonsProps (BoundaryLessons.tsx:11–15) gets two callbacks: onApplySample(settings: BoundarySettings) and onTrainTo(step: number). BoundaryPlayground.tsx passes its existing changeSettings and train (train to the step by the difference from optimizer.step).
2. BoundaryPlayground.tsx: move the one line 264 (div#boundary-lesson-start with BoundaryLessons) into .boundary-probe-controls as its first child; the id stays on the wrapper. Wrap the Range «Порог решения τ» in a div with id boundary-threshold and tabIndex −1.
3. BoundaryLessons.tsx: replace the select by three buttons with aria-pressed. Show only the current step with «Назад» and «Дальше»; the step texts stay, except line 130 below.
4. Line 130: the jump targets boundary-threshold instead of boundary-lesson-diagnostics, with the new sentence below. (r5k moves the diagnostics into another chapter, and a jump cannot focus a hidden element.)
5. «Поставить условия образца» calls onApplySample after the present warning about the current work; it keeps both seeds. «Обучить до шага 700» calls onTrainTo(700). The stored draft keeps its format.

**Learner texts**

- Свободный опыт
- Зачем скрытый слой?
- Порог и обучение
- Поставить условия образца
- Обучить до шага 700
- Назад
- Дальше
- Новый шаг 1 вопроса «Порог и обучение»: «Остановите обучение. Ползунком «Порог решения τ» рядом с картой измените τ. Снимите результат без изменения весов и пробы.» (ссылкой остаётся название «Порог решения τ»)

**Acceptance**

- At 1280 the current step, the button and the map are on one screen.
- Comparing «без скрытого слоя» with «8 tanh» takes at most 6 clicks (14 presses of «100 шагов» plus manual settings today).
- «Поставить условия образца» leaves the data seed, the batch seed and the lesson draft unchanged; an old saved draft opens unchanged; the warning and the A/B save still work.
- The link in step 1 of «Порог и обучение» moves focus to the threshold slider.

**Tests.** tests/boundary-lessons.test.ts: the choice is asserted as three buttons; lines 21–32 (outline ids in page order) get the new place of boundary-lesson-start after the map; if the sentence of line 130 is pinned, it gets the new text.

**Risks.** A changed setting resets the experiment, so the warning must stay. r5d moved the map first in wave 1; this package builds on that order.

### r5k-network-chapters (wave 3, L) #network in four chapters

Before: one page of 13918 px (18526 on a phone) with a six-button row. After: a bar of four chapters, one chapter on screen, «Дальше: …» at its end, «Итог урока» at the end of chapter 4.

Solves: core-lessons-P2, core-lessons-P5, access-speed-P6, access-speed-P4. Depends on: r5g-xor-optimizers, r5i-practice-card, r5j-boundary-questions.

Files: `src/Experiments.tsx`, `src/BoundaryPlayground.tsx`, `src/boundary-playground.css`, `src/lesson-routing.ts`, `tests/lesson-routing.test.ts`, `tests/boundary-lessons.test.ts`

**Steps**

1. lesson-routing.ts: networkChapter(topicOrAnchor): unit.network.xor and network-xor → 0; split, boundary, boundary-example and boundary-experiment → 1; representations and network-representations → 2; diagnostics, boundary-lesson-diagnostics and boundary-final-evaluation → 3. explanationAnchor is unchanged.
2. NetworkLesson (174–222): chapter state read from the address and from hashchange; a chapter bar with the classes .vg-chapters and .vg-chapter-actions in place of the LessonOutline of line 176; sections get hidden, never unmounted, so step, weights and probe survive. The chapter switches before focusLessonSection runs.
3. BoundaryPlayground.tsx gets a prop chapter and hides by it. Chapter 2: h3#boundary-experiment and its intro, the save status, the settings and theory folds, .boundary-experiment-layout (with the guided questions), the practice cards for unit.network.boundary and unit.network.split, details.boundary-3d and the last note «Показан только квадрат…». Chapter 3: div#network-representations and the practice card for representations. Chapter 4: div#boundary-lesson-diagnostics, the practice card for diagnostics, .boundary-loss and BoundaryFinalEvaluation. Each practice card stands in the chapter that networkChapter gives its topic.
4. Texts: line 306 names the chapter (below). The intro of Experiments.tsx:174 gets one more sentence (below). Line 429 («метрики выше») stays: map and scores are in the same chapter.
5. On a chapter change: stop automatic training in both labs (XOR in Experiments.tsx; in BoundaryPlayground.tsx as line 403 does: setExperiment(current => ({ ...current, auto: false, remaining: 0 }))) and pause both films.
6. Each chapter ends with a block «По желанию» holding its 3D fold and its practice cards with labels from r5i. Chapter titles are level 2.
7. Search the texts of both files for «выше» and «ниже» and check each against the new chapters.
8. Fallback, if the address check fails after 40 minutes: keep one page and close chapters 3 and 4 as details with their ids on the wrapper.

**Learner texts**

- 1. XOR по шагам
- 2. Граница на своих данных
- 3. Что видит скрытый слой
- 4. Честная проверка
- Дальше: Граница на своих данных →
- Дальше: Что видит скрытый слой →
- Дальше: Честная проверка →
- По желанию
- Конец абзаца в BoundaryPlayground.tsx:306: «После выбора используйте итоговую проверку в главе 4 «Честная проверка».» (вместо «После выбора используйте отдельную итоговую проверку ниже.»)
- Добавить во вступление урока после слов о двух опытах: «Урок разделён на четыре главы.»

**Acceptance**

- All five ?topic=unit.network.* addresses and the old anchors open the right chapter with the heading at the top; unit.network.split leads to chapter 2 and to training.
- Train in chapter 2, go to chapter 3 and back: step, weights and probe are unchanged.
- Start «Автообучение» in chapter 1 and go to chapter 2: the step counter of XOR stops. Play a film and change the chapter: it is paused.
- No chapter is higher than about 5 screens at 1280. Back returns to the previous place.
- No two practice buttons of #network have the same accessible name.
- Every element of BoundaryPlayground.tsx is visible in exactly one chapter.

**Tests.** tests/lesson-routing.test.ts lines 30–31: explanationAnchor results stay; add networkChapter for the five topics and three anchors. tests/boundary-lessons.test.ts lines 21–32: the #network outline is replaced by the chapter bar; assert the four chapter names in order and that every id of the map exists in the page.

**Risks.** The largest change of the release. This package must keep the OptimizerLesson strings that base-predictions.test.ts pins (r5l owns that test).

### r5l-backprop-shelf (wave 3, M) #backprop opener and stage; the shelf «По желанию» in three lessons

Before: #backprop opens with text and the graph is far below the sliders on a phone; 3D and code practice stand as full cards between film and experiment. After: a live opener, the graph first in its lab, and one quiet block «По желанию» at the end of each part.

Solves: core-lessons-P3, core-lessons-P5, core-lessons-P8, interactives-P1, access-speed-P4. Depends on: r5f-neuron-loss-labs, r5i-practice-card.

Files: `src/Foundations.tsx`, `tests/base-predictions.test.ts`

**Steps**

1. BackpropOpener under the intro (373). Line 401: the paragraph «Попробуйте…» becomes the first line of the controls panel with its text unchanged (pinned).
2. LabStage with `loose` around the backprop graph as a direct child of its .lab-grid (the graph is 346 px high below 500 px, more than the 14.5rem of a sticky stage); svg.chart with its tspans stays. A p.lab-now with the line below stands at the bottom of the controls panel; the same text goes to `now`.
3. At the end of each part of #neuron, #loss and #backprop: a block with the heading «По желанию» that holds the 3D fold and the PracticeSection calls of that part (lines 151, 172, 182; 276, 312; 459, 470), each with its label from r5i. Nothing optional stays between film and experiment.

**Learner texts**

- Сейчас: L = {значение}
- По желанию

**Acceptance**

- #backprop at 390×844: the graph stands directly above the sliders; «Сейчас: L = …» under them changes with w and is spoken once; q = 3 in the opener gives 12.
- Page heights at 1280 fall to about 6800 for #neuron (8222 today), 5850 for #loss (7127) and 5030 for #backprop (5753).
- In the accessibility tree of #neuron and #backprop no two practice buttons have the same name.

**Tests.** tests/base-predictions.test.ts: the backprop sentence «Поставьте x = 1 и y = 2…» and the svg.chart pattern stay; adapt the lab-grid pattern for the moved paragraph and the stage; «Проверьте себя» still stands before lesson-summary.

**Risks.** The greeting quotes «Практика кодом — по желанию»; the card keeps these words first. The graph does not stay in view while the lower sliders move; see `dropped`.

### r5m-stage-courses (wave 3, M) Lab stage in four more experiments

Before at 390: in MLP, VAE chapter 1, Diffusion chapter 1 and CLIP the picture is far below the control. After: the picture stands first and, where it is short enough, stays in view.

Solves: interactives-P1, access-speed-P1, references-P6. Depends on: r5a-lab-stage.

Files: `src/ArchitectureLesson.tsx`, `src/VAECourse.tsx`, `src/DiffusionCourse.tsx`, `src/RepresentationFrontierLabs.tsx`

**Steps**

1. One JSX move per lab: wrap the changing picture in LabStage as a direct child of the lab's grid, between its two panels: .lab-grid in ArchitectureLesson.tsx and RepresentationFrontierLabs.tsx, .vg-columns in VAECourse.tsx:115, .dc-columns in DiffusionCourse.tsx:59. No css file changes: the stage rules of r5a act on the stage itself. Heading ids stay on the panels.
2. Measure each picture at 390 px; pass `loose` when it is taller than 14.5rem and write that in the report.
3. Where the lab already shows one result sentence, leave it where it is and pass the same text to `now` for the spoken status; where it has none, pass no `now`.

**Learner texts**

- No new text: the spoken status repeats the result sentence that each lab already shows.

**Acceptance**

- At 390×844 in the four labs the picture stands above the controls; where it is not `loose`, it is in view for every slider and step button.
- Open #neuron first, then #architectures: the stage sticks at the top of the window with no gap.
- Tab through each lab: no focused control is under the stage. Look at 1280, at 860 px (Diffusion is two columns there) and at 320×568.

**Tests.** The existing render tests of the four files stay green; no new test.

**Risks.** A setting that acts only on the next run must say so and show no result. Not tested on a real phone.

### Acceptance of release-5

- pnpm test and the build are green; manifests, films and catalogue are unchanged.
- At 390×844 in the neuron, MSE and XOR labs the picture is in view for every slider and step button. In the BCE and backprop labs the picture stands directly above the sliders and the «Сейчас» line under them changes. One arrow key gives one spoken result everywhere.
- At 360×640 no «Сейчас» line is further from its sliders than today.
- Never two sticky bars at one edge: the stage at the top, the task bar at the bottom; no focused control lies under either. Jumps of «В этом уроке» land right under the row.
- After a visit to #neuron a stage on #architectures sticks at the very top.
- #network: every old address opens its chapter, training state survives chapter changes, and nothing trains in a hidden chapter.
- Boundary lab: map and buttons within 520 px at 1280 and 390; a tap away from the points still sets the probe.
- Layout shift below 0.1 while a lesson loads; with the script blocked the page says what to do after 8 s, also with reduced motion.
- The heading audit lists no skipped level on the five basic lessons.
- 320 px without sideways scroll and contrast checks green on the five basic lessons.

## release-6: Practice, the eight chapter courses, navigation and return. practice-05 is the last package and can be dropped.

### r6a-chapter-shell (wave 1, L) ChapterShell with «Главное»; VAE and GAN use it

Before: four versions of chapter picker, heading and end navigation in three looks. After: one component; VAE and GAN are the first two courses on it.

Solves: advanced-lessons-P3, advanced-lessons-P8, advanced-lessons-P2, navigation-P8, navigation-P10. Depends on: nothing.

Files: `src/ChapterShell.tsx`, `src/chapter-shell.css`, `src/courseMain.ts`, `tests/chapter-shell.test.ts`, `src/VAECourse.tsx`, `src/GANCourse.tsx`, `src/vae-gan.css`

**Steps**

1. ChapterShell({lessonId, titles, subtitles?, chapter, onChange, heading, children}): the picker (tabs; a list below 640 px), the line «Глава 3 из 5», the h2 with the given ref, the children, the «Главное» line from courseMain.ts after the closing question, and the end navigation. useCourseSection stays untouched and stays in each course.
2. End navigation: chapters 1 to N−1 have one filled button and a plain back button; the last chapter has no inactive button. The shell marks the course element with data-more-chapters so that r6k can make the shell card quiet.
3. Use it in VAECourse.tsx (108) and GANCourse.tsx (101); delete the picker, heading and navigation rules from vae-gan.css.
4. Vocabulary: VAECourse.tsx:121 and :205 «в разделе 3» → «в главе 3»; GANCourse.tsx:215 «в разделе 3» → «в главе 3».
5. Read the ten «Главное» lines of VAE and GAN against their labs and correct any that a lab contradicts; report each change.

**Learner texts**

- Глава 3 из 5
- Дальше: {название главы} · 2 из 5 →
- ← {название главы}
- Главное.
- VAE 1: Энкодер выдаёт не одну точку, а область возможных кодов. Декодер по коду из этой области восстанавливает пример.
- VAE 2: У VAE две заботы сразу: точно восстановить пример и не унести его коды далеко от общего распределения.
- VAE 3: Обучение меняет веса и энкодера, и декодера. Следите за обеими частями ошибки, а не только за их суммой.
- VAE 4: Для генерации энкодер не нужен: код берут из общего распределения и отдают декодеру.
- VAE 5: VAE — это способ обучения, а не одна схема. Маленький опыт показывает механизм, а не пределы.
- GAN 1: Генератор делает подделки, дискриминатор учится отличать их от настоящих примеров.
- GAN 2: Одна и та же подделка даёт две разные ошибки: одну для дискриминатора, другую для генератора.
- GAN 3: Сети обновляют по очереди: за один шаг меняются веса только одной из них.
- GAN 4: Один убедительный пример ещё не успех: генератор может выдавать почти одно и то же.
- GAN 5: У GAN много вариантов. Полезно каждый раз спрашивать, что именно изменилось: вход, цель или ограничения.
- Diffusion 1: Прямой процесс по шагам добавляет шум. Его не учат: он задан расписанием.
- Diffusion 2: Сеть учится одному: по зашумлённому примеру и номеру шага предсказать шум, который добавили.
- Diffusion 3: Обратный шаг убирает часть предсказанного шума и даёт чуть более чистый пример.
- Diffusion 4: Генерация начинается с чистого шума и повторяет обратный шаг много раз. DDIM проходит путь за меньшее число шагов.
- Diffusion 5: Условие, например текст, подсказывает, в какую сторону очищать шум. Guidance усиливает эту подсказку.
- GNN 1: Граф — это объекты и связи. Ответ для узла зависит и от его признаков, и от соседей.
- GNN 2: Узел складывает свои числа с числами соседей; рисунок графа на это не влияет.
- GNN 3: Ошибка на нескольких известных метках меняет общие веса, и сеть даёт ответы для всех узлов.
- GNN 4: Каждый новый слой добавляет соседей на шаг дальше. Слишком много слоёв делают узлы похожими друг на друга.
- GNN 5: GCN берёт доли соседей из структуры графа, GAT учит эти доли, GraphSAGE учит функцию для новых узлов.
- RL 1: Агенту не показывают верное действие. Он получает награды и учится собирать их больше за весь путь.
- RL 2: Когда правила мира известны, ценность клетки можно посчитать: награда за ход плюс ценность следующей клетки, умноженная на γ. Если исходов несколько, берут среднее по их вероятностям.
- RL 3: Без правил мира агент учится на пробах: каждая проба чуть сдвигает оценку действия в таблице.
- RL 4: Правило выбора можно учить напрямую: действие, после которого награда больше, становится вероятнее.
- RL 5: Таблицы хватает для маленького мира. Нейросеть нужна, когда состояний слишком много.
- VAECourse.tsx:121 и :205, GANCourse.tsx:215: «в разделе 3» → «в главе 3».

**Acceptance**

- #vae and #gan at 1280, 820 and 390: same picker, heading and end; every ?topic= address opens the same chapter as before; Back and reload work.
- Walking #vae with only the filled button passes chapters 2 to 5 and never shows an inactive button.
- Each of the 10 chapters of VAE and GAN has exactly one «Главное» line after its closing question, and each line was read against its lab.
- RL 2 by hand: a step reward of −0,04, a next value of 1 and γ = 0,9 without slip give −0,04 + 0,9·1 = 0,86, as rlMath.ts:34 computes.

**Tests.** New tests/chapter-shell.test.ts: 25 sentences, five per course, each under 30 words; the static render has the chapter line, one filled next button in chapter 1 and none in the last.

**Risks.** 23 of the 25 sentences were written from the course openings; the read against the labs is an acceptance step here and in r6f and r6g, and owner question 8 asks for a last look. The visited dot and the sticky row inside chapters are not built.

### r6b-practice-top (wave 1, M) Practice panel: the task on the first screen; formula and example again above the editor

Before: seven controls and three service lines above the task (681 px at 390), and the editor starts 1294 px below the statement with nothing of the task in sight. After: topic title, one row of exercise buttons, task, formula and first answer field (about 185 px); above the editor the formula and the first example stand once more with a link back.

Solves: practice-P1, practice-P4, practice-P8. Depends on: nothing.

Files: `src/practice/PracticePanel.tsx`, `src/practice/practice.css`, `src/practice/grading.ts`, `tests/practice-panel.test.ts`, `tests/practice-grading.test.ts`

**Steps**

1. PracticePanel.tsx lines 91–119: «Тема» is shown only with two or more topics; «Язык черновика» and «Настройки практики» move to the top of «Написать код»; the server sentence moves next to the code; «Предпосылки: …» becomes the first line of «Нужна помощь»; a short link to the explanation stays under the title.
2. Directly above the code text field: the exercise's formula and its first example («Дано → нужно») rendered as in the statement, and the link «К условию ↑», which moves focus to the statement heading.
3. Editor: field-sizing: content with a minimum of 8 lines and a maximum of 60vh; browsers without it keep the fixed box.
4. grading.ts:32: first confirm in the code that no page shows what the learner's code returned. If so, the message ends with the new sentences below; if some page does show it, leave the message unchanged and report it.
5. «Практика открыта.» and «Свернуть практику» live in the provider and stay.

**Learner texts**

- Сначала посмотрите: {прежний список предпосылок}
- ← К объяснению
- К условию ↑
- Сообщение проверки: «Совпало {число} открытых примеров. Посчитайте каждый пример руками в блоке «Посчитайте сами». Что вернул ваш код, эта страница не показывает: запустите его у себя и сравните.»

**Acceptance**

- #neuron, #backprop and #transformer at 1280×900 and 390×844: after the click the task title and the formula are on the screen without scrolling.
- With the editor at the top of the window the formula and one example are visible above it at 1280 and 390.
- Tab reaches the first answer field in at most 6 stops; the primary language can still be changed inside the code block.

**Tests.** tests/practice-panel.test.ts: the test at line 468 (task and question before the code) gets the new order; the tests at 427 and 573 are updated where they pin the moved selectors and the server sentence; add that formula and first example stand before the textarea; the heading-rank test at 595 stays. tests/practice-grading.test.ts:264 expects the new message when it changes.

**Risks.** Focus after opening and the scroll position were tuned in release 1; check again. Tab capture, the «Вернуть стартовый код» button and the signed-in button order of practice-P4 are not built.

### r6c-route-search (wave 1, L) #curriculum as a short route; search that answers questions

Before: slogan panel, tabs, «Первый опыт», a dictionary, large cards; one unmatched word gives «Ничего не найдено». After: tabs, one sentence, an ordered list of rows with facts; near matches when no item has all words.

Solves: navigation-P5, navigation-P6, navigation-P4, navigation-P10. Depends on: nothing.

Files: `src/CurriculumView.tsx`, `src/concept-lessons.css`, `src/searchConcepts.ts`, `src/ConceptSearch.tsx`, `src/concept-search.css`, `tests/curriculum-view.test.ts`, `tests/concept-search.test.ts`

**Steps**

1. CurriculumView.tsx: remove .curriculum-intro, .route-start and details.curriculum-search. Each step is a row with number, lesson title as in the menu, the existing summary sentence, a fact from sectionFacts and the button; «Попробуйте», terms and the limit text move into a details per row. For «Начать с нуля» an unnumbered first row leads to #start with the class route-start-link.
2. A tab only shows a route; chooseRoute no longer calls saveRoute. The button or opening a step stores it.
3. searchConcepts.ts line 27: add the two filler words. Add the synonym table. When no item has all words, return up to five items with the most words under the near label. A word that is not in the textbook still gives nothing.
4. ConceptSearch: with an empty field the lesson list comes first, concepts below. On a phone the field stands right under the title. Do not change the header rules of concept-search.css lines 1 and 20–21: r6d overrides them from styles.css in this wave.

**Learner texts**

- Открыть
- Подробнее
- Что здесь упрощено
- Идти по этому маршруту
- Точного совпадения нет. Ближе всего:
- Новые служебные слова поиска: «почему», «работает».
- Синонимы: «оверфиттинг» → переобучение; «дообучение» → LoRA; «chatgpt» и «gpt» → Transformer; «почему сеть ошибается» → раздел «Функции потерь»; «с чего начать» → раздел «Первые шаги».
- Факты в строках маршрута — те же, что на главной: «вы остановились здесь», «открыт», «решено 3 из 8», «есть ответы или код: 2 из 5 тем».

**Acceptance**

- The first step starts above 450 px at 1280 and 390; the nine beginner steps fit in two screens at 390.
- Click through all tabs, then open #loss: the stored route is unchanged.
- The five phrases find the named place first; «LoRA», «внимание», «attention» and «градиентный спуск» keep their first result; «галлюцинации» finds nothing.
- Every link of today's page still exists, open or inside «Подробнее».

**Tests.** tests/curriculum-view.test.ts: line 49 keeps the route-start-link to #start in the new row; line 59 keeps the order of nine links; line 101 («Найдено: 51») goes with the dictionary; line 120 stays. tests/concept-search.test.ts: add the five phrases, the near label and the empty-field order.

**Risks.** Two proposals in one package because they share a test file; do the route first. The visible words of a step change from topic names to lesson names.

### r6d-phone-row (wave 1, M) Phone: one sticky row with menu and search; chapter in the tab title

Before: header and «Разделы» scroll away; ten chapters share one tab title. After, up to 800 px: one 52 px row stays at the top and the list opens as a layer; the title names the chapter.

Solves: navigation-P2, navigation-P9. Depends on: nothing.

Files: `src/App.tsx`, `src/styles.css`, `src/landing.css`, `src/learning-ux.css`, `src/useCourseSection.ts`, `tests/app-navigation.test.ts`

**Steps**

1. Up to 800 px wide and from 560 px high: the header row (mark, button.mobile-lesson-nav, search button named «Поиск») is sticky and --bar-1 is 3.25rem; nav#lesson-nav opens as a layer under it. Remove the scroll save and restore around the open list (navOpenedAt).
2. The header rules of concept-search.css (lines 1 and 20–21) are overridden from styles.css with the same selectors: concept-search.css is a static import and loads before styles.css. Do not edit concept-search.css; r6c owns it in this wave.
3. learning-ux.css:21, in place: .lesson-body>.lesson-outline{position:sticky;top:var(--bar-1);z-index:2}. In the same block the 5rem of lines 22–26 become calc(5rem + var(--bar-1)) in all four places, so the pair that tests/lesson-parts.test.ts checks stays equal.
4. useCourseSection.ts sets document.title to «{глава} · {раздел} · RustML» from the heading it already focuses. Course headings get scroll-margin-top calc(var(--bar-1) + 1rem).

**Learner texts**

- Поиск
- Разделы: {название раздела} ▾
- Заголовок вкладки: «LoRA: адаптация матрицы малым рангом · Вокруг Transformer · RustML»

**Acceptance**

- At 390 and 320, at y = 6000 in #network and #transformer, menu and search are inside the window.
- Opening and closing the list does not change scrollY.
- #neuron at 390: the row «В этом уроке» sticks right under the header row, not under it; a lab stage sticks under both. Tab through the page: no focused control lies under the rows.
- Open the LoRA, attention and VAE chapter links at 390: the line above the heading is visible and the title contains the chapter.

**Tests.** tests/app-navigation.test.ts line 21: the button text gains « ▾» if rendered as text; the source regex on scrollTo({ top: navOpenedAt.current is removed with the code; the rememberPlace and click-on-current-lesson regexes stay. tests/lesson-parts.test.ts lines 52–53 read the padding value as text: if the calc() form breaks that check, r6k (wave 3) cannot fix it, so keep the two strings identical and run the test in this copy.

**Risks.** Two sticky rows take about 113 of 844 px in base lessons; if that is too much, show the header row only while scrolling up.

### r6e-practice-page (wave 1, M) #practice: choose and do first, account and records after

Before: account text, an empty review card, the chooser, then the task (task title at 1838 px). After: «Продолжить последнюю работу», the chooser, the task, then review and account (about 900 px).

Solves: practice-P6. Depends on: nothing.

Files: `src/practice/PracticeWorkspace.tsx`, `src/practice/progress/PracticeReview.tsx`, `tests/practice-section.test.ts`

**Steps**

1. PracticeWorkspace.tsx lines 49–56: order practice-resume, a one-line status, practice-navigation, PracticeSection, PracticeReview, PracticeAccount. The account component is not remounted or changed.
2. The status line shows account.error or account.status from usePracticeAccount with role status, and a link to the account block.
3. Search results become a list of buttons with topic and section on two lines; one click opens the task.
4. PracticeReview renders nothing when it has no question to ask.

**Learner texts**

- Аккаунт и черновики ↓

**Acceptance**

- New and returning visitor at 1280 and 390: the chooser is on the first screen and the task title within about 1.1 screens.
- Search «градиент» opens a task with one click.
- The owner signs in once through GitHub and sees the result in the top line without scrolling (owner question 6).

**Tests.** tests/practice-section.test.ts lines 103–106: the order becomes ['practice-navigation', 'Ваши черновики и аккаунт'], with resume first when it exists. tests/practice-account-panel.test.ts and tests/practice-auth.test.ts are not touched and must stay green.

**Risks.** The sign-in result was never seen in a browser by the study.

### r6f-diffusion-shell (wave 2, M) Diffusion on ChapterShell

Before: its own picker and navigation, and the select «Расписание модели» above the heading. After: the shared shell; the select stands inside the labs.

Solves: advanced-lessons-P3, advanced-lessons-P8, interactives-P10, navigation-P10. Depends on: r6a-chapter-shell.

Files: `src/DiffusionCourse.tsx`, `src/diffusion-course.css`

**Steps**

1. Use ChapterShell with the titles and subtitles of lines 250–254; delete the picker, heading and navigation rules.
2. Move the select into the first lab that uses it.
3. Loss charts get emptyText naming the lab's real button.
4. Button edges of this style file use var(--field-border).
5. Vocabulary: lines 178 and 190 «в разделе 2» → «в главе 2»; line 217 «раздела 2» → «главы 2».
6. Read the five «Главное» lines of Diffusion against the labs and correct any that a lab contradicts; report each change.

**Learner texts**

- Нажмите «{имя кнопки обучения этого опыта}» — здесь появится кривая.
- DiffusionCourse.tsx:178 и :190: «в разделе 2» → «в главе 2»; :217: «раздела 2» → «главы 2».

**Acceptance**

- Every ?topic= address of #diffusion opens the same chapter as before at 1280, 820 and 390.
- Five «Главное» lines, one per chapter, each read against its lab.
- No text of the course says «раздел» with a number.

**Tests.** Existing diffusion and film tests stay green; update only assertions on the removed navigation markup.

**Risks.** The plain #advanced link at line 238 means the course and stays.

### r6g-gnn-rl-shell (wave 2, M) GNN and RL on ChapterShell

Before: .gr-tabs and .gr-navigation with an inactive «Следующий раздел →» at the end. After: the shared shell.

Solves: advanced-lessons-P3, advanced-lessons-P8, advanced-lessons-P2, interactives-P10, navigation-P10. Depends on: r6a-chapter-shell.

Files: `src/GNNCourse.tsx`, `src/RLCourse.tsx`, `src/gnn-rl.css`, `src/lessonList.ts`

**Steps**

1. GNNCourse.tsx 102–117 and RLCourse.tsx 99–115: ChapterShell with SECTIONS; sections stay hidden, not unmounted.
2. Loss and accuracy charts get emptyText.
3. Delete the tabs and navigation rules; button edges use var(--field-border).
4. Vocabulary: lessonList.ts:54, the `need` text of RL (below).
5. Read the ten «Главное» lines of GNN and RL against the labs and correct any that a lab contradicts; report each change.

**Learner texts**

- Нажмите «{имя кнопки обучения этого опыта}» — здесь появится кривая.
- lessonList.ts:54: «Вероятность и среднее. Для главы 4 — «Обратный проход».»

**Acceptance**

- Walk #gnn from chapter 1 with only the filled button: chapters 2 to 5, then the shell card opens #rl.
- Training state survives chapter changes.
- Ten «Главное» lines, each read against its lab; RL 2 names γ and the average.

**Tests.** tests/gnnMath.test.ts and tests/rlMath.test.ts are untouched; render tests that pin .gr-navigation are updated; if a test pins the `need` text of RL, it gets the new wording.

**Risks.** New start weights for the GNN lab are not built: they were never computed.

### r6h-transformer-shell (wave 2, M) Transformer on ChapterShell

Before: «← Предыдущий раздел» and «Следующий раздел →» without names. After: the shared shell with named chapters.

Solves: advanced-lessons-P3, advanced-lessons-P2, navigation-P8, navigation-P10. Depends on: r6a-chapter-shell.

Files: `src/TransformerCourse.tsx`, `src/transformer-course.css`, `src/transformerOpenings.ts`, `tests/transformer-openings.test.ts`

**Steps**

1. TransformerCourse.tsx 321: ChapterShell; the existing ChapterMain lines stay (courseMain.ts has no entry for this course).
2. Lines 79, 212 and 322: plain #advanced links that mean the full Transformer get its ?topic= address.
3. Delete picker and navigation rules; keep --tc-accent, --tc-soft and the rules that ui-css.test.ts reads.
4. Vocabulary: transformerOpenings.ts:14 «о них раздел 2» → «о них глава 2».

**Learner texts**

- transformerOpenings.ts:14: «о них раздел 2» → «о них глава 2».
- No other new text beyond the shell's.

**Acceptance**

- No two visible controls of #transformer have the same text and different targets.
- Each of the three changed links opens the full Transformer experiment.

**Tests.** tests/transformer-openings.test.ts: update assertions on the navigation markup and on the sentence of line 14 if pinned; the other openings stay.

**Risks.** ui-css.test.ts reads four rules of transformer-course.css; do not rename them.

### r6i-advanced-frontier (wave 2, M) «Вокруг Transformer» and «Свежие идеи»: pickers that say what is inside; #advanced opens BPE

Before: 10 and 16 buttons such as «MLA» and «KAN»; #advanced opens the 13.4-screen full Transformer. After: each entry shows its name and existing subtitle; #advanced opens BPE.

Solves: advanced-lessons-P4, advanced-lessons-P3, interactives-P10. Depends on: r6a-chapter-shell.

Files: `src/AdvancedArchitecturesCourse.tsx`, `src/FrontierCourse.tsx`, `src/advanced-architectures.css`, `src/TinyTransformerLab.tsx`, `tests/chapter-openings.test.ts`

**Steps**

1. Both courses use ChapterShell with subtitles: three columns at 1280, two at 820. When the address names an experiment, the picker folds into one row.
2. AdvancedArchitecturesCourse.tsx:36: useCourseSection('advanced', 1).
3. TinyTransformerLab.tsx: the block «Forward и backward следующего учебного примера» starts closed; the paragraph «Первый опыт: …» is removed; the loss chart gets emptyText. Line 88 («в каждом разделе 8 целей») means a part of the data and stays.
4. The subtitles «латентный KV-cache» and «точный online softmax» stay as they are (owner question 7).

**Learner texts**

- Опыт 6 из 16: DPO · Все опыты
- Строка списка на телефоне: «6. DPO — обучиться по парам предпочтений»
- Нажмите «{имя кнопки обучения этого опыта}» — здесь появится кривая.

**Acceptance**

- At 1280, 820 and 390 each of the 26 entries shows its subtitle without a click.
- #advanced opens BPE; #advanced with the topic of experiment 1 opens experiment 1.
- Experiment order and numbers are unchanged.

**Tests.** tests/chapter-openings.test.ts still finds the control names of every `first` text; tests/lesson-routing.test.ts must stay green without edits.

**Risks.** FrontierCourse.tsx:62 links to plain #advanced and now lands on BPE; that is intended.

### r6j-practice-answers (wave 2, M) Practice: a visible, remembered answer; a first miss that is true for every question; a seam for practice-05

Before: the result is plain text, a reload makes the question look new, a first miss says only «подумайте ещё раз». After: a result card, a sentence about the earlier answer, state on the exercise buttons, a miss with a pointer and a link.

Solves: practice-P5, practice-P7, practice-P3. Depends on: r6b-practice-top.

Files: `src/practice/PracticePanel.tsx`, `src/practice/QuizQuestion.tsx`, `src/practice/practice.css`, `src/practice/practice-overlays.ts`, `tests/practice-panel.test.ts`

**Steps**

1. QuizQuestion.tsx 32–35: a card (a p with the verdict classes) with a title, the explanation and the next step. On return, one sentence from the existing history record; the chosen option is not restored. For guessableQuiz exercises (all-catalog.ts:31) only the two plain sentences are used, never «с первой попытки».
2. Exercise buttons show their state with a .visually-hidden word. Answers alone no longer open the code block.
3. For every exercise without its own miss text: the generic text and the link to the explanation. The formula is not repeated in the card: it already stands with the task.
4. practice-overlays.ts: taskParts(exercise) returns { task: the whole statement, contract: '' }. The panel renders task in .practice-statement (line 381) and a non-empty contract as «Точные требования к коду» right above the editor. This seam stays even if practice-05 is dropped: it is one identity function and two render lines, and it keeps r6o out of PracticePanel.tsx.

**Learner texts**

- Верно
- Пока не совпало
- Вы уже отвечали: верно с первой попытки. Можно ответить ещё раз.
- Вы уже отвечали: верно, но не с первой попытки. Можно ответить ещё раз.
- Вы уже отвечали: пока не совпало. Можно ответить ещё раз.
- Для вопросов «да или нет»: «Вы уже отвечали: верно. Можно ответить ещё раз.»
- Кнопка задания: «1 · С разбором ✓», скрытый текст «ответ верный»
- Не совпало. Сверьте свой ответ с формулой или объяснением и выберите снова:
- ← К объяснению
- Точные требования к коду

**Acceptance**

- #neuron at 1280 and 390: answer right, reload: the sentence and the mark are there; answer wrong: the retry card with one mark; switch to Rust: the state is still shown.
- A yes/no question answered right and reloaded says «верно» without «с первой попытки».
- The code block is closed unless code or a pending check exists.
- A first miss on a question without numbers (for example «Что меняет observation noise?») shows the generic text and a link, and not the right option.

**Tests.** tests/practice-panel.test.ts: the test at 624 (a miss shows no answer) expects the new generic text; the test at 500 covers «an answer given here does not open the code»; add the remembered sentence for an ordinary and for a guessable question, the button state, and a contract block rendered from a stubbed non-empty contract.

**Risks.** The state must say «ответ верный», never «тема освоена». Per-option texts for more topics are not written.

### r6k-return-next (wave 3, M) Return to the part; one filled «Дальше» per screen; a link for a route step without a lesson

Before: reload and «Продолжить» open the top of a lesson; a chapter button and the shell card are both filled; «Шаг 7 — в списке…» has no link. After: return lands on the part; the shell card is quiet while chapters remain; step 7 has its own link.

Solves: navigation-P3, navigation-P8, advanced-lessons-P2, navigation-P10. Depends on: r6a-chapter-shell, r6d-phone-row, r6c-route-search, r6f-diffusion-shell, r6g-gnn-rl-shell, r6h-transformer-shell.

Files: `src/App.tsx`, `src/LessonOutline.tsx`, `src/lesson-routing.ts`, `src/landing.css`, `tests/app-navigation.test.ts`, `tests/lesson-routing.test.ts`, `tests/landing.test.ts`

**Steps**

1. lesson-routing.ts: the inverse of explanationAnchor (anchor → topic). LessonOutline calls rememberPlace with #lesson?topic=… when the opened part has a topic. The stored format is unchanged.
2. App.tsx: on a reload, when the address is the bare lesson of the stored place, replace it with the stored place before the lesson renders. A deep link with ?topic= wins.
3. Home names the part in «Продолжить».
4. landing.css: main:has(.lesson-body:not([hidden]) [data-more-chapters]) nav.lesson-next .lesson-next-step is quiet (text link). The selector names the visible lesson: visited courses stay mounted with `hidden`. With a stored route the label stays and only its strength changes.
5. routePlace(): for a step that is a concept, the card gets a link to the existing ?concept= address.
6. tests/app-navigation.test.ts: a source check that DiffusionCourse.tsx, VAECourse.tsx, GANCourse.tsx, GNNCourse.tsx, RLCourse.tsx, TransformerCourse.tsx, transformerOpenings.ts and lessonList.ts contain no «раздел» followed by a number (/раздел[а-я]* \d/). TinyTransformerLab.tsx is not in the list.

**Learner texts**

- Продолжить: Сеть целиком — Что видит скрытый слой
- Следующий шаг маршрута
- Шаг 7: переобучение →

**Acceptance**

- After a reload on #network the same heading is within 100 px of its place at 1280 and 390; after «Продолжить» the heading of the stored part has focus.
- On the six courses with chapters only one filled forward control is visible until the last chapter. Visit #vae chapter 1, then #neuron: the next card of #neuron is filled.
- On the beginner route the end of #network has a link that opens #network?concept=overfitting, and Esc returns to the card.

**Tests.** tests/app-navigation.test.ts: the label «Следующий шаг маршрута. Шаг 7 — в списке «Все шаги маршрута».» becomes «Следующий шаг маршрута» plus the link; the card of #loss and «Это последний шаг маршрута» stay; the new source check on «раздел N». tests/lesson-routing.test.ts: add the inverse map. tests/landing.test.ts: add a stored place with a topic.

**Risks.** Lazy blocks change the height after the restore, so restore by heading. Parts without a chapter address fall back to the part before.

### r6l-hand-answers (wave 3, M) A real answer field for every hand count

Before: 48 of 412 exercises accept an answer; the rest show only «Показать результат». After: results with up to six numbers get one small field per number.

Solves: practice-P2. Depends on: r6j-practice-answers.

Files: `src/practice/PracticePanel.tsx`, `src/practice/practice.css`, `tests/practice-panel.test.ts`

**Steps**

1. In the shared Example function: one field per number, named from the example when it has names; reuse the present comma, dot and rounding rules.
2. After the second miss the expected values appear. «Показать результат» stays as a quieter button. No expected value is in the page before an attempt.

**Learner texts**

- Сверить
- 1-е число
- 2-е число
- Совпало.
- Совпало 2 из 3. Проверьте второе число.
- Порядковые слова: первое, второе, третье, четвёртое, пятое, шестое.

**Acceptance**

- #backprop at 390: five fields without sideways scroll; Enter works.
- Over all catalogue examples: the expected values pass; one changed value fails and names the right position.

**Tests.** tests/practice-panel.test.ts: extend the test at 603 (a hand answer is compared before the result is in the page) to a loop over all catalogue examples; the test at 538 stays.

**Risks.** Rows with five or six fields are tall on a phone.

### r6m-progress-map (wave 3, M) «Мой прогресс» as a small map of questions

Before: long sentences and service notes. After: one row per started topic with three small marks, the code state and one button.

Solves: practice-P8. Depends on: nothing.

Files: `src/practice/progress/PracticeProgress.tsx`, `src/practice/progress/practice-progress.css`, `tests/practice-learning-progress.test.ts`

**Steps**

1. Rows grouped by section: name, three marks with a .visually-hidden word each, the code state, and a button that opens the first unanswered question.
2. The release number, «Обновить прогресс» and the guest note leave the top; one closed line explains the rules with the removed texts unchanged inside.

**Learner texts**

- Продолжить
- ответ верный
- можно вернуться
- нет ответа
- Что здесь записано

**Acceptance**

- With four started topics the first row is on the first screen at 390; marks match the stored answers after a reload; «Продолжить» opens the right question.
- No percentages, ranks or streaks.

**Tests.** tests/practice-learning-progress.test.ts: rows and marks replace the sentences. tests/practice-panel.test.ts (line 795) is owned by r6l in this wave, so the empty text «Записей о практике пока нет. Откройте любую тему: порядок свободный.» and the button «Показать все 136 тем» must stay unchanged.

**Risks.** Marks may be read as grades; the words stay plain.

### r6n-openings-w2v-arch (wave 3, M) Word2Vec and «CNN и RNN» open like Transformer

Before: Skip-gram and CBOW in the second sentence and four selects; a second title and four paragraphs of notes on #architectures. After: a plain opening with one counted example and one select; the notes in the existing closed table.

Solves: advanced-lessons-P7. Depends on: nothing.

Files: `src/Word2vecLab.tsx`, `src/word2vec-lab.css`, `src/ArchitectureLesson.tsx`, `src/architectures.ts`, `tests/architectures.test.ts`

**Steps**

1. Word2vecLab.tsx: the new opening; the terms stand at the select where they are chosen; the selects for loss, corpus and window go into a closed details.
2. ArchitectureLesson.tsx: remove the second title and move the focus target of ?topic= links to the family name. The note «Состояния опытов сохраняются…» and the line «Вычисляется… Граница…» move into the closed table «Что реализовано…». The Transformer tab is renamed in architectures.ts.

**Learner texts**

- Слова с похожими соседями часто похожи по роли: «кот ест корм», «пёс ест корм». Word2Vec двигает числа слова так, чтобы по нему угадывались соседи.
- Пример. В «кот ест корм» с окном 1 четыре пары: кот → ест, ест → кот, ест → корм, корм → ест. Восемь таких предложений дают 32 пары.
- Другие настройки
- Transformer: коротко

**Acceptance**

- At 390 the first screen of both pages has no unexplained term.
- The lab shows 32 pairs for the default corpus and window 1 (the critic counted 8 three-word sentences with 4 pairs each).
- The ids and ?topic= anchors of both pages still work.

**Tests.** tests/architectures.test.ts: the tab name; tests/word2vecMath.test.ts stays untouched.

**Risks.** If the default corpus changes later, the number 32 in the text must change with it.

### r6o-practice-05 (wave 3, S) practice-05, droppable: the task apart from the repeated code contract

Done on 2026-12-30 (`9e139da`) after the owner's yes, with a list of 52 sentences; the differences are in [acceptance-r6.md](acceptance-r6.md).

Before: one paragraph, median 527 characters. After: the task part, median 279; the repeated sentences stand complete and in order above the editor.

Solves: practice-P3. Depends on: r6j-practice-answers.

Files: `src/practice/practice-overlays.ts`, `src/practice/progress/PracticeReview.tsx`, `tests/practice-overlays.test.ts`

**Steps**

1. Only after the owner's yes (owner question 4).
2. practice-overlays.ts: an explicit list of the 33 exact sentences that repeat in three or more topics; taskParts moves exactly these into contract. No pattern or word search.
3. PracticeReview.tsx renders «Условие задания» through taskParts.
4. Catalogue texts stay byte for byte.

**Learner texts**

- Точные требования к коду

**Acceptance**

- Over all 412 statements: every sentence appears exactly once, in its original order within each part; the task part is never empty.
- Sentences that begin with «Напишите», «Верните», «Добавьте» or «Проверьте» stay in the task part.
- The owner reads 10 examples before release.

**Tests.** tests/practice-overlays.test.ts: the three checks above over the whole catalogue.

**Risks.** 13 task parts still contain an error type or tolerance. If a pin in tests/practice-panel.test.ts (line 406) breaks, merge after r6l and fix it there.

### Acceptance of release-6

- pnpm test and the build are green; manifests, catalogue texts, films, storage formats and every address are unchanged; the do-not-touch practice files differ from release 5 by nothing.
- All eight courses at 1280, 820 and 390 show the same picker, heading line and end navigation; every ?topic= address opens the same chapter as before; no course text says «раздел» with a number.
- All 25 «Главное» lines were read against their labs.
- Practice panel: the task title and formula are on the first screen after opening on #neuron, #backprop and #transformer; formula and one example are visible above the editor.
- #practice: the chooser is on the first screen for a new and a returning visitor.
- Phone: menu and search are reachable at y = 6000; the row «В этом уроке» and a lab stage stick under the header row; reload returns to the same part.
- #curriculum: the first step starts above 450 px; the five plain search phrases find their place first.
- No streaks, ratings, percentages or words of mastery anywhere.

## Left out

- **visual-P10 (one self-hosted font file)** Lead decision 5: out. The local-only digit font solves the old-style figures without a download.
- **practice-P10 (run JavaScript answers in the reader's browser)** Lead decision 5: out.
- **practice-P9 (rewrite system messages)** Two of its eight files (cloud.ts, PracticeCloudProvider.tsx) belong to the unpublished branch, the states were read in source only, and no full list of messages exists. Take it up after that branch is published, starting with an inventory. One message of practice-P8, in grading.ts, is done in r6b.
- **advanced-lessons-P5 (move «Сначала» to the film block; one jump text)** It needs a React context through the film component for 26 chapters. The compact film panel already brings the lab about one screen closer. Measure after release 4 first.
- **references-P2 (one task strip, amending the lab standard)** Settled in favour of core-lessons-P8, which keeps the lab standard and tests/base-predictions.test.ts.
- **visual-P9, part: moving all 42 style files to the variables, with a counting test** Only the names and the shared file are done. The rest happens when a file is touched; a sweep of 336 colours changes nothing a reader sees.
- **visual-P8, part: the right column «В этом уроке» from 1440 px** Three columns need 1464 px at 1440; content would be narrower than at 1280 and a film video under 600 px. Only six pages have the row, and #network loses it in release 5. Only the header width is kept (r4m).
- **advanced-lessons-P1 step B and references-P3: one fold «Ещё о ролике» for conditions, text version, new case and help** tests/film-panel.test.ts says the text version and the restore button must stay in sight. Default is no fold; owner question 2.
- **visual-P4, part: question and end panels of a film on the dark stage** Every text colour inside them comes from literal rules in styles.css (2.36:1 and 1.08:1 on the stage). They stay light cards.
- **core-lessons-P3, part: opener for #network; and LossOpener as a drawing of its own** A third trained network contradicts «два отдельных опыта». LossOpener is MseSquares with one example, so no second drawing is built.
- **navigation-P4, part: a fact dot in the sidebar** Lead decision 3: the sidebar only says where I am.
- **visual-P2 and references-P8, part: the `hint` or `gain` text on a home tile** The hints are abbreviation lists that a beginner cannot read, and the gain sentences do not fit a 136 px tile. Title, picture and fact are enough; the hint stays in the lesson header.
- **interactives-P10, parts: one set of button names in six labs; new start weights for the GNN lab** Old button names are quoted in chapter openings, films and tests. The new weights were never computed.
- **interactives-P1, parts: a picture that stays in view for the backprop graph and the BCE chart on phones; the second wave (CNN, RNN/LSTM, full Transformer training)** The graph is 346 px and the chart 398 px high at 390 px, more than a sticky stage may take; shrinking the chart would hide its legend and data fold. They stand first, directly above their sliders. The second wave waits until the first labs are seen on a phone.
- **access-speed-P1, parts: a sticky «Сейчас» line; the same for windows lower than 700 px (AS-01, 640×400); lines for GNN, RL and the boundary lab** The line stays under the sliders, where it is nearer to them than any top bar in a low window. A second sticky line at the bottom would stack with the task bar. GNN, RL and boundary results are text beside the control, and each would need a new true sentence that was not written.
- **visual-P6, part: film colours on the boundary map** The map colours mean class 0, class 1 and probability, not a quantity that the film colours name.
- **interactives-P9, part: axis names for the other 18 scenes** Each needs its own names; the prop exists, and scenes keep X, Y, Z until filled.
- **advanced-lessons-P9, part: sticky first column in wide tables** It takes up to a third of a 318 px window; the shadow alone shows that the table continues.
- **advanced-lessons-P3, parts: a dot for chapters opened in this visit; the sticky row «В этом уроке» inside long chapters** The dot is one more mark that can read as done; the sticky row would be a third top bar on phones.
- **advanced-lessons-P4, part: rewrite of the subtitles «латентный KV-cache» and «точный online softmax»** They need the author's wording; owner question 7.
- **practice-P4, parts: Tab inserts an indent with an Esc exit; «Вернуть стартовый код»; the signed-in button order** Tab capture risks a keyboard trap, and the signed-in state belongs to the unpublished branch and was never seen. The main part of P4, formula and example above the editor, is in r6b.
- **practice-P7, parts: per-option miss texts for the 16 #network exercises and the maths topics; the formula repeated in the miss card** Each text needs a content check of its numbers; none was written. In about 260 questions there is no number to put into a formula, so the card only points to the formula and the explanation.
- **practice-P1, parts: «Практика открыта.» and «Свернуть практику»** Both live in PracticeCloudProvider.tsx, which is not to be touched.
- **practice-P6, part: the account block shrunk to one line** It needs PracticeAccountPanel.tsx and its test, which are not to be touched; a status line in the workspace shows the result instead.
- **novice-P3, part: the basket demo «Баллы за звезду»** Lead decision 2: the home demo is LiveNeuron.
- **novice-P6, part: «Миссии можно пропустить» on the #start card** It is wrong after the project. The card says «Другой раздел» and «Сразу к уроку «Нейрон и слои» →».
- **navigation-P10, part: rename the home button «Открыть эксперимент →»** The cycle block stays unchanged pending owner question 5.
- **interactives-P1 and access-speed-P1, part: a Chart height prop for the stage** No lab uses it once the BCE chart stands first without sticking.

## Questions to the owner

1. novice-P5: may steps 3 and 4 of a mission stay closed until the prediction, as on the project page? The first study left them open. Without a yes, r4k skips that step.
2. Film panel: may «Условия примера», «Текст и числа», «Новый случай» and «Помощь с видео» go into one fold «Ещё о ролике» (533 px instead of about 800)? The plan keeps four thin rows, because the test says the text version and the restore button must stay in sight.
3. May r5i add one optional prop `label` to src/practice/PracticeCloudProvider.tsx (lines 218 and 240–244), so each closed practice card and its button name the topic? Without a yes the cards become thin rows by CSS only and stay identical in name.
4. practice-05: yes or no? It is the last package of release 6 (r6o) and changes only how frozen texts are split on screen, by an explicit list of 33 sentences. Answered on 2026-12-30: yes.
5. Home: may the block «Как проходит один шаг обучения» be removed later? The plan keeps it unchanged below the contents; with the 15 tiles the phone page is longer than today.
6. Please sign in once through GitHub on the published #practice after release 6 and confirm that the result is visible in the top line without scrolling; the study never saw this state.
7. The subtitles «латентный KV-cache» and «точный online softmax» stay unclear in the pickers. Who rewrites them?
8. The 25 «Главное» sentences (package r6a) are read against the labs by the engineers of r6a, r6f and r6g. RL chapter 2 is already corrected. Please give them a last look before release 6.
9. The home contents use three headings of their own («Основы: как сеть учится»; «После основ: виды сетей, текст, свежие идеи»; «Генерация, графы и действия») so the grid is three even rows, as in the mock-up. The sidebar keeps the six groups. Is the difference acceptable?
