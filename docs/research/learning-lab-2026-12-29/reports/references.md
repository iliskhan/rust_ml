# references

1) The live figure comes late and is sometimes missing. In «Нейрон и слои» the reader moves five sliders and sees a table; only the film draws a neuron. Good products put a manipulable figure first.
2) A 90-person study found that an interactive figure with a guided step card beat a video and a blog on an immediate quiz. Here the film leads, and its panel adds 603 px (1280) or 804 px (390) of service rows under the video.
3) The home page promises «когда числа можно менять», but its picture is static, and hidden on phones.
Build first: a live neuron drawing, one task strip beside the lab, a short film panel. Outside pages were read as text, not seen.

## Keep
- The attention lab in #transformer chapter 2: controls on the left, «Одна операция за раз» with five steps on the right, share bars and a plot, all on the learner's numbers. It is the closest thing here to the guided card that users rated highest in the Transformer Explainer study. Use it as the model for the basic lessons.
- Real calculations in every lab, number fields beside sliders, and tables as an alternative to pictures. TensorFlow Playground and Transformer Explainer are also built on live computation.
- Optional prediction with «Пока не знаю» and an explanation for each wrong choice. Do not add more prediction blocks: a 2024 meta-analysis reports a gain for the asked content (g = 0.54) and almost none for the rest (https://doi.org/10.3758/s13423-023-02353-8, search summary, full text not read).
- The light page as default. Proofreading was better with dark text on light in lab studies (https://informahealthcare.com/doi/abs/10.1080/00140139.2014.948496, search summary). A dark theme would be a comfort option, not a learning gain, so it should not displace the work below.
- Honest progress words instead of a percent bar. In 32 web-survey experiments a constant progress bar did not significantly reduce drop-out (https://research.google/pubs/where-am-i-a-meta-analysis-of-experiments-on-the-effects-of-progress-indicators-for-web-surveys/, search summary; surveys, not courses).
- All topics open, the visible section list on desktop, and the sticky «В этом уроке» row. Exercism locks exercises by default and needs a menu to switch that off (https://exercism.org/docs/building/product/unlocking-exercises); do not copy that.

## Observations
### ref-01 [sev 3] #neuron, part 1, 1280 and 390
The lab «Соберите один нейрон» has five sliders and an activation menu. Its result panel «Из входов в выход» is a formula, a four-row table and one line of text. No neuron is drawn. The drawing (circles, arrows with weights, number line) exists only inside the film. The first live graphic of the page is the activation chart in part 2.
- Evidence: ux2/references/neuron-lab-1280.jpg, neuron-lab-390.jpg; clean profile: first slider at 3119 px and first graphic at 5830 px (1280), 3371 and 6640 px (390); Foundations.tsx, NeuronLesson, second section of .lab-grid. Compare TensorFlow Playground, where the network diagram itself is the working area and a click on it edits weights: https://raw.githubusercontent.com/tensorflow/playground/master/index.html
- Harm: Beginners must build the picture of a neuron in their head while they move numbers. Guess: this hurts most exactly those who come from the missions. No learner was watched.
- Known: new

### ref-02 [sev 3] #neuron, #loss, #backprop, #optimizers, #vae, #rl, 1280 and 390
Under every measured film stands a tall service area: an empty caption space, five chapter buttons in a two-column grid with a hole (one column on a phone), three folded lines and three buttons, one of them disabled («Вернуть мои настройки»).
- Evidence: Clean profile, from the bottom of the video to the bottom of its panel: 551-603 px at 1280, 752-804 px at 390 on these six pages. Pictures: ux2/shots/neuron-1280-02.jpg, loss-390-03.jpg. Code: LessonAnimation.tsx lines 154-200, one shared component.
- Harm: After the film the reader crosses almost a full phone screen of controls of equal weight before the next learning step. Guess: some stop there or miss the lab.
- Known: Partly labs-films-06 and lessons-basic-03 (release 1): the helper buttons were folded and an end panel was added, but the total height was not a goal.

### ref-03 [sev 3] #neuron, #loss, #backprop, #optimizers, 1280 and 390
Between the film panel and the first slider stand separate task blocks with different numbers: «Предскажи → проверь → сравни», then «Практика с проверкой действий», then «Попробуйте.». In #neuron that means three different sets of x, w and b, plus the film's own. #optimizers has two blocks, not three.
- Evidence: Distance from the film panel to the first slider, clean profile: #neuron 1065 px (1280) and 1208 px (390); #loss 1004 and 1118; #backprop 962 and 1159; #optimizers 587 and 680. Pictures: neuron-1280-02.jpg, backprop-1280-02.jpg, loss-1280-02.jpg.
- Harm: The reader reads three tasks before seeing the thing they act on, and answers the prediction without a figure beside it. This is split attention: a meta-analysis of 58 comparisons favours words next to the picture they explain, g = 0.63 (https://doi.org/10.1007/s10648-018-9435-9, search summary, full text not read).
- Known: Chosen on purpose: lab-standard.md section 1 fixes the order film, prediction, task, controls; acceptance-r1.md records that the first slider sank to 3523 px at 390. The order can stay; the distance is the problem.

### ref-04 [sev 3] #map, 1280 and 390
The first screen says «Нейросеть становится понятнее, когда числа можно менять.» Beside it stands a static card «Заглянем внутрь» ending in «Первый нейрон уже посчитан». Nothing in it can be changed. On a phone the card is not shown at all, so the first screen has only text and links.
- Evidence: ux2/shots/map-1280-01.jpg, map-390-01.jpg; App.tsx Overview: .hero-equation has role="img"; computed display is none at 390. Compare: 3Blue1Brown's neural network lesson opens with a digit recogniser to try, above the text (https://www.3blue1brown.com/lessons/neural-networks); Comeau's flexbox guide has a working demo within the first paragraphs (https://www.joshwcomeau.com/css/interactive-guide-to-flexbox/).
- Harm: The page describes interactivity instead of showing it. A newcomer cannot tell this from an ordinary text site (guess).
- Known: path-07 and return-02 rebuilt the entries below the hero; the hero itself stayed static.

### ref-05 [sev 2] All pages with a film, 1280 and 390
The film is the first thing to look at in 13 of the 14 lessons from #neuron to #frontiers; only #word2vec starts with a working lab. The live lab follows the film.
- Evidence: Video before the first slider on every measured lesson except #word2vec (measure.mjs). CHI 2026 study: 90 non-experts, three groups; the interactive tool gave higher quiz accuracy than a blog (p = 0.021) and a video (p = 0.021). Video viewers rated their understanding about as high but scored lower. The guided step card was rated the most useful feature. https://poloclub.github.io/papers/26-chi-transformer-explainer.pdf
- Harm: Guess: a reader who only watches the film may feel finished without trying anything. Limits: the authors tested their own tool, the quiz came right after one session, and it was one topic with adults.
- Known: new evidence; the film-first order itself is the adopted standard, and worked example first has its own support (claims-and-sources.md).

### ref-06 [sev 3] #loss, #backprop, #optimizers, #vae, #gan, #diffusion, 390
On a phone the chart that answers a slider starts far below it. In #loss a formula and a table stand between the sliders and «Предсказания рядом с целями». Of the four basic lessons only #neuron has a «Сейчас: …» line near the sliders.
- Evidence: First slider to first graphic at 390: #loss 742 px, #backprop 544, #optimizers 650, #vae 797, #gan 910, #diffusion 887; the window is 844 px high. Two-column layout at 1280 in loss-1280-02.jpg. Lab standard: «only neuron has a "Сейчас" line».
- Harm: The reader moves a slider and sees no change, then scrolls and has lost the slider. Cause and effect are not on one screen.
- Known: labs-films-03, deferred in packages.md because it needed phone observation lab by lab. Now it has numbers.

### ref-07 [sev 2] #loss, part 1, 1280 and 390
The MSE chart joins three separate examples with lines. The page has to add «Линии соединяют только три показанных примера». The squares of the misses, which are the idea of MSE, are only in a table.
- Evidence: ux2/shots/loss-1280-02.jpg; LossLesson in Foundations.tsx uses the shared Chart component.
- Harm: The picture suggests a trend that does not exist and does not show why a miss of 2 costs four times as much as a miss of 1.
- Known: new

### ref-08 [sev 2] #neuron, #loss, #backprop, #vae, 1280 and 390
All sliders are the same green. x₁, w₁, b and z look alike in the slider, the formula and the table. The film uses cyan, yellow and purple for the same quantities, so the film and the lab share no visual sign.
- Evidence: neuron-1280-02.jpg (film) against neuron-lab-1280.jpg. Ciechanowski names parts by colour in the sentence and draws them in that colour: https://ciechanow.ski/mechanical-watch/ . Rau 2017 in claims-and-sources.md: several views help only if the learner can connect them.
- Harm: Readers must match quantities by letters alone. That is slow for people without algebra (guess).
- Known: new

### ref-09 [sev 2] #map lower half, 1280 and 390
Below the entries stand six pipeline buttons with a text panel, then «Выберите глубину исследования» with four text cards. At 1280 the fourth card stands alone in a second row. The words are for insiders: «Фиксированный seed», «ViT, MoE, SSM, U-Net и DiT».
- Evidence: ux2/shots/map-1280-01.jpg; map-390-01.jpg, where this part takes more than half of a 2889 px page; App.tsx, Overview, sections pipeline-section and routes.
- Harm: Newcomers meet a second and third choice after they already had three clear doors. Nothing there shows what a lesson looks like.
- Known: path-07 removed the symbols and the four 'depth' labels from the top; these cards stayed.

### ref-10 [sev 2] #neuron after the missions, 1280 and 390
For a reader who has opened a mission, the greeting «Пришли из «Первых шагов»? Здесь новая корзина» opens by itself. It holds a table, five paragraphs, a button and a three-point list, and stands above the first sentence of the lesson.
- Evidence: ux2/shots/neuron-1280-01.jpg: the greeting takes about 900 px; first slider at 3969 px (after visiting #start) against 3119 px (clean profile) at 1280, 4591 against 3371 at 390.
- Harm: The least prepared readers get the longest text before the first action.
- Known: novice-06 (release 1), kept in acceptance-r1.md with 4675 px at 390.

### ref-11 [sev 2] #neuron, #loss, #optimizers and other lessons, 1280 and 390
Help and depth hide behind identical green triangles: «Условия примера», «Текст и числа», «Новый случай», «Помощь с видео», «3D: …», «Данные графика», «Формулы…». A check of understanding («Новый случай») looks the same as video troubleshooting.
- Evidence: neuron-1280-02.jpg and -04.jpg. Nielsen Norman Group: accordions suit pages where people need few of the sections, not most of them (https://www.nngroup.com/articles/accordions-on-desktop/, search summary).
- Harm: Readers cannot see which fold is part of the lesson and which is service, so useful checks are easy to skip (guess).
- Known: Result of folding in release 1 (labs-films-06, evidence-03).

## Proposals
### references-P1. Draw the neuron in its own lab [M, obvious] solves ref-01, ref-08
Before: the panel «Из входов в выход» is a formula and a four-row table. After: a live drawing in the same place: two input circles, two arrows with their weights, the sum circle with the bias above it, the ReLU step and the output. Arrow thickness follows |x·w|; a negative contribution is dashed and has a minus sign. Below it a number line adds the three contributions as arrows and ends at z, as in the film. The formula stays under the drawing; the table moves into «Расчёт по строкам». #neuron, all widths; at 390 the drawing stands directly above the sliders.
- Files: 3 files: new src/NeuronFigure.tsx (plain SVG, no library), src/Foundations.tsx (NeuronLesson), src/learning-ux.css. Keep the ids neuron-controls and neuron-result.
- Check: At 1280 the drawing and the bias slider are in one 900 px window. Move b from 0,5 to −1: the arrow, z and the output change with it. A unit test compares the drawn numbers with math.ts. The figure has a text description, and no label is smaller than 12 px at 320 px.
- Risk: Very small or very large contributions need a minimum and maximum thickness, stated in the caption. Tests that expect the table near the top need an update.

### references-P2. One task strip beside the lab instead of two or three separate blocks [M, obvious] solves ref-03, ref-05
Before: prediction, action task and «Попробуйте.» stand one after another above the lab, about 1000-1200 px in three lessons. After: one strip directly above the sliders with the steps «1 Прогноз · 2 Задание · 3 Свободный опыт». One step is open at a time; the lab stays in view below it. Texts, numbers and order stay as they are. Steps are never locked. #neuron, #loss (part 1), #backprop, #optimizers (two steps), all widths.
- Files: About 4 files: new src/LabTasks.tsx (wraps the existing PredictionExperiment and ActionExercise), src/Foundations.tsx, src/Experiments.tsx, src/learning-ux.css; plus tests/base-predictions.test.ts and lab-standard.md.
- Check: Clean profile, from the bottom of the film panel to the first slider: under 500 px at 1280 and under 650 px at 390 (now 1065 and 1208 in #neuron). Switching steps keeps an answer already given. All steps work with the keyboard only.
- Risk: It amends the adopted lab standard, so the owner should agree. The hint of the backprop task can give away the prediction, so step 1 must open first. No study compares this strip with separate blocks.

### references-P3. Short film panel: steps on the video, two next actions, the rest in one fold [M, obvious] solves ref-02, ref-11
Before: 603 px (1280) or 804 px (390) of buttons and folds under each film. After: the chapters become one row of numbered steps attached to the video's lower edge, with the name of the current step beside them. Below: «Новый случай» as a visible question button and one filled button to the lab. «Условия примера», «Текст и числа» and «Помощь с видео» share one line «Подробнее о ролике». «Вернуть мои настройки» appears only when there is something to restore. All film lessons, all widths.
- Files: 2 files: src/LessonAnimation.tsx, src/backprop-animation.css; tests/film-panel.test.ts and tests/transformer-openings.test.ts pin the present order.
- Check: Height below the video at most 300 px at 1280 and 400 px at 390, measured on the six pages of ref-02. Every step keeps its full name for screen readers and a 44 px target. A failed video still shows the text version.
- Risk: Numbers alone say less than names, so the current name must always be visible. The film files, posters, captions and questions do not change.

### references-P4. A working neuron on the first screen [M, obvious] solves ref-04
Before: a static card with 1 × 0,8 and 2 × −0,4, hidden on phones. After: a small working example with whole numbers under the same headline: two inputs, two weights, one slider «Вес», and the answer that changes at once. One line under it: «Подвиньте вес: ответ изменится.» The link to the neuron lesson stands beside it. The three entry cards stay in the first screen. #map, 1280 and 390.
- Files: 3 files: src/App.tsx (Overview), src/landing.css, src/styles.css; it reuses NeuronFigure and Range. tests/landing.test.ts and tests/ui-css.test.ts check the present card.
- Check: At 1280x900 and 390x844, without scrolling: headline, slider, answer and the entry «С нуля» are visible. One arrow key press changes the answer.
- Risk: Little height on a phone: at 320x568 the entries may move down, so shorten the intro text there. Build it after the lab drawing.

### references-P5. Show MSE as squares [S, obvious] solves ref-07
Before: two lines through three unrelated examples. After: three columns; each shows the target, the prediction and a vertical miss between them, with a square drawn on the miss. The area is the squared error, and its number stands beside the square. Below: «Среднее трёх площадей = MSE». The lines and the note that excuses them disappear. #loss part 1, all widths.
- Files: 2 files: src/Foundations.tsx (LossLesson, a small SVG) and src/learning-ux.css.
- Check: Set the third miss to 1, then to 2: the area grows four times and the number goes from 1 to 4. The numbers equal the table. Equal scale on both axes, so a square stays a square at 320 px.
- Risk: With ŷ from −1 to 5 a miss can reach 4, so the squares need a common scale that fits and is written down.

### references-P6. Keep the answer in sight on phones [M, noticeable] solves ref-06
Before: at 390 the chart starts 544-910 px below the first slider. After: while a slider of the lab is on screen, one line with the current result stays at the bottom of the controls card, for example «Сейчас: MSE = 0,5». The chart moves up directly behind the sliders; formula and table follow it. First the four basic lessons, then #vae, #gan and #diffusion.
- Files: About 6 files: one shared LiveResult in src/ui.tsx, src/learning-ux.css, src/Foundations.tsx, src/Experiments.tsx, then the three course files.
- Check: At 390x844 and 390x400: for every slider of the lab, the slider and the result line are both fully visible, and the line covers no focused control.
- Risk: A sticky line can hide controls in low windows; action-exercise.css already solves this for the check button and is the pattern to copy. Not tested on a real phone.

### references-P7. One colour and one sign for each quantity [M, noticeable] solves ref-08
Before: every slider and every letter is green or dark. After: the first input with its weight, the second input with its weight, the bias and the output each have a fixed colour in the slider track, the formula, the drawing and the sentence that names them. A label always stands beside the colour. First #neuron, then #loss and #backprop.
- Files: 4 files: src/ui.tsx (Range gets an optional tone), src/range-control.css, src/styles.css (four colour tokens), src/Foundations.tsx.
- Check: Contrast of at least 4,5:1 for text and 3:1 for tracks. In a grey-scale picture the lesson can still be read. The same quantity has the same colour in all four places.
- Risk: Green also means 'correct' in feedback, so the data colours must avoid it. The film's light colours fail on a white page; use darker relatives.

### references-P8. Home page: remove the second and third choice, show the lessons as pictures [M, obvious] solves ref-09
Before: six pipeline buttons with a text panel, then four text cards with abbreviations. After: one section «Что внутри» with a card for each lesson: a small line drawing of its main figure (neuron, squares, valley, boundary, arrows between words), the title and one plain sentence. The learning cycle stays as one line of links under it. #map, 1280 and 390.
- Files: 3 files: src/App.tsx, src/landing.css, new src/lessonSigns.tsx with simple SVG signs; titles and hints come from src/lessonList.ts.
- Check: No card stands alone in a row at 1280. The phone page is not longer than today's 2889 px. Every card opens its present address.
- Risk: Pictures help orientation; no source here shows a learning gain. The precedent is that the public list of MLU-Explain gives each article a preview image (https://raw.githubusercontent.com/aws-samples/aws-mlu-explain/main/README.md). Do not use the film posters: some show answers (labs-films-05).

### references-P9. Shorten the greeting after the missions [S, noticeable] solves ref-10
Before: about 900 px of text above the first sentence of the lesson. After: three lines: «Это тот же расчёт: штуки — входы, баллы — веса, добавка — смещение.», the basket example, and the button «Поставить числа корзины в лабораторию ↓». The table and the list «Что здесь новое» move into a fold inside it. #neuron for readers with an opened mission, all widths.
- Files: 1 file: src/Foundations.tsx (MissionsGreeting).
- Check: Open #start, then #neuron: the greeting is at most 260 px high at 1280 and 380 px at 390, and the first sentence of the lesson is on the first screen at 1280.
- Risk: Some beginners may need the table of words; it stays one click away. No learner has been watched.

## Not checked
- Outside pages were read only as fetched text or source code, never seen as rendered pages: the supplied browser driver blocks outside addresses. Colours, motion and phone layouts of those products are not confirmed.
- MLU-Explain and CNN Explainer returned only a title; I used the MLU-Explain README and the CNN Explainer abstract. Brilliant: only its own marketing page. Not opened: Khan Academy, Seeing Theory, Observable, fast.ai. A Distill article on interactive articles was read; no other Distill page.
- Meta-analyses and usability studies (text next to pictures, prequestions, dark mode, progress bars, accordions) were read as search summaries, not full texts. For the CHI 2026 paper I read only the study design, results, reflections and limitations.
- Line length: sources disagree and the 55-character figure was found only second-hand, so I give no number. Animation against static pictures: one 2016 meta-analysis reports a small gain (g = 0.226, https://doi.org/10.1016/j.compedu.2016.06.005, search summary), so films are not harmful as such. Novice navigation: results on overviews are mixed, so I made no proposal from them.
- The comparison was made per pattern, not for all 21 pages: I looked at pictures of #map, #start, #neuron, #loss, #backprop, #optimizers, #network, #word2vec, #transformer (chapters 1 and 2), #vae, #rl and #frontiers. The others were only measured.
- Distances for #gan, #diffusion and the pages outside ref-02 come from one browser profile that visited pages in a row. In #rl and #gnn other working controls may stand before the first slider.
- None of the proposals was built or prototyped. No real learner, real phone, screen reader, Safari or Firefox.
