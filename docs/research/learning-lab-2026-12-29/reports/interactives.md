# interactives

1. On a phone the picture is off screen while the reader moves the control. This holds for the main labs of ten routes; on desktop the same pictures are visible. Build the sticky picture panel (labs-films-03) now: a browser prototype worked on six labs at 390×844.
2. The first lab, five sliders for one neuron, has no picture at any width, and it is the lab beginners meet first. A small number-line picture fits one phone screen together with all five sliders.
3. Some pictures mislead or give answers away. Matrix colours hide the sign (−1 and +1 look the same), the 3D neuron surface can stay identical when both weights double, and film posters show the answer.

## Keep
- The line «Сейчас: z = 0,5 → a = 0,5» and the bottom check bar with «Проверить действия». With the task started on #neuron, #loss and #backprop at 390×844 the bar stays at the bottom and leaves 357–452 px for a picture and controls.
- The missions: the slider is locked until the prediction («Ползунок станет свободным после прогноза»). After the prediction in mission 3 the visible answer changes 26 px below the slider.
- The shared Chart: axis names, tick text of about 12 px at 390 because the drawing uses the real width, dashes as well as colours, and a data table under every chart.
- The decision boundary with threshold τ (#network): map and slider fit one phone screen, the coloured area moves, and the page says what to try. The XOR start is a good one: 1/4 correct at step 0, 4/4 after 300 steps.
- The backprop graph with live numbers inside the nodes, and the one-line «Попробуйте. …» tasks with a concrete goal in the beginner labs.
- In films: the words under the picture, one pause with a question, an explanation after the answer, and the end panel with next steps. No autoplay, 40–50 seconds.

## Observations
### I1 [sev 3] #loss, #backprop, #network, #architectures, #vae, #diffusion, #frontiers at 390×844
The slider moves and its picture changes off screen. With the slider centred, the changed picture starts 698/607/516 px (MSE), 378 px (BCE), 500/409 px (backprop x, w), 571/480 px (MLP layers, neurons), 753 px (VAE x), 844 px (diffusion t) and 1000 px (CLIP τ) below it. In #network the map is 518/605 px above the x₁ and x₂ sliders. At 1280 the same pictures stand beside the slider and are in view.
- Evidence: <scratch>/ux2/interactives/audit-390.txt and audit-1280.txt (svg column); pictures sheet390-0.jpg to sheet390-3.jpg in the same folder
- Harm: Phone readers see only numbers change and must scroll back and forth to link cause and picture. That they give up is a guess.
- Known: labs-films-03, deferred on 25.12.2026 as 'needs observation on phones lab by lab'. Now measured lab by lab.

### I2 [sev 3] #neuron, first lab «Соберите один нейрон», 390 and 1280
Five sliders, a formula and a table, but no picture. The nearest drawing that reacts is the activation chart of Part 2, 2861–3249 px lower at 390 and 2326–2678 px lower at 1280. At 390 the line «Сейчас: …» is 485 px below the x₁ slider and outside the screen when x₁ is centred. For w₁ (303 px) and b (121 px) it is visible.
- Evidence: sheet390-0.jpg and sheet1280-0.jpg (first frame); audit-390.txt; final.txt line 'neuron x1 centred'
- Harm: Beginners meet their first experiment as letters and decimals only. The film just above shows the same sum as arrows on a number line, and the lab drops that picture.
- Known: new. The depth of the first slider (about 4600 px at 390) is already open in acceptance-r1.md.

### I3 [sev 3] #optimizers, #network, #frontiers, #advanced at 390
The step button is pressed and the curve is not on the screen at all: 0 px visible. The contour map is 469 px below «Один шаг», the XOR loss curve 431 px below «100 шагов», the CLIP curve 830 px below «+50 SGD», the Transformer curve 434 px below «1 шаг полного SGD». In #word2vec 176 of 252 px are visible. At 1280 the contour map, the XOR curve and the CLIP curve are fully visible.
- Evidence: b390.txt, b1280.txt, bsheet390-0.jpg, bsheet390-1.jpg
- Harm: The point of these labs is to watch learning happen step by step. On a phone the reader sees a line of numbers instead.
- Known: Same cause as labs-films-03. The first study described sliders; the step buttons are measured here.

### I4 [sev 3] #architectures (CNN, RNN, Transformer matrices) and #transformer (all matrices), 390 and 1280
Cell colour shows only the size of a number and hides its sign. In the 3×3 filter the columns −1 and +1 have the same light teal. In the V table −0,25 looks almost white.
- Evidence: csheet-1.jpg (c-arch-CNN) and csheet-0.jpg (c-transformer-2); ArchitectureLesson.tsx:35 and TransformerCourse.tsx:42 use Math.abs(value). CnnShiftLab.tsx:18 already colours by sign.
- Harm: In an edge filter the difference between minus and plus is the whole idea. A reader who trusts the colour learns that both columns do the same thing.
- Known: new

### I5 [sev 3] All film panels at 390 (seen on 8 routes)
The film is 1280×720 and is shown 318 px wide, a quarter of its size. The picture fills about 318×179 px of a 318×318 dark square. Labels on arrows, axes and nodes are hard or impossible to read.
- Evidence: fsheet-0.jpg, fsheet-1.jpg, psheet-0.jpg, psheet-1.jpg; play.txt (videoWidth 1280); backprop-animation.css:72
- Harm: Phone readers can follow the caption but not the drawing it talks about.
- Known: visual-11 and labs-films-01 added the caption line. The picture itself stayed small, and film files are frozen.

### I6 [sev 2] Film posters: #loss, #backprop, #neuron, #optimizers, 390
Before play the poster shows the end of the film. The backprop poster shows 480 + 40 = 520, although chapter 2 is «Предскажите два пути». The MSE poster shows 1/2 → 1/6, although the pause asks whether MSE becomes zero. The panel does not say before play that the film is silent or that it will pause with a question.
- Evidence: fsheet-0.jpg; LessonAnimation.tsx (poster attribute, the note on sound is inside «Помощь с видео»)
- Harm: The question loses its value for anyone who looks at the poster. The poster also looks like a finished formula, not like an invitation.
- Known: labs-films-05, deferred because posters are film files. It can be solved without touching them (proposal 5).

### I7 [sev 2] Film panel under the video, 390 (8 routes)
One film panel is 1235–1313 px high, about one and a half phone screens. Four or five full-width chapter buttons stand in a column, often with general names such as «1. Данные», «2. Прогноз», «3. Механизм». About 98 px between video and buttons are empty before play. Two buttons lead to the same lab and appear both in the end panel and below it.
- Evidence: films.txt (heights, button lists); fsheet-1.jpg
- Harm: The experiment moves further down on every page with a film, and the reader meets service buttons before the experiment.
- Known: labs-films-06 and lessons-advanced-10 were built in part. Removal of the bottom jump button was put out of scope.

### I8 [sev 2] #neuron, «3D: два входа и высота ответа нейрона», 390
The text says that changing weights changes the slope. With b = 0, doubling both weights (0,8; −0,4 → 1,6; −0,8) left every drawn path identical. Only the height scale changed, from 0…3,6 to 0…7,2. Axes are marked X, Y, Z and must be translated through a list below. The scene is 562 px below the b slider.
- Evidence: proto.txt, lines '3d a' and '3d b' (same path hash 1604560336); Foundations.tsx (axis max = 3·|w₁| + 3·|w₂| + b); Scene3D.tsx:8; qsheet-1.jpg
- Harm: The reader does what the text says and sees nothing happen. The scene then decorates instead of explaining.
- Known: new

### I9 [sev 2] Prediction tasks: #neuron, #backprop, #optimizers, #word2vec, 390
After the check the block grows from 365–489 to 653–729 px. All answers stay in place, greyed. A wrong answer in #backprop gives «Результат отличается от прогноза…» and never names the right option; the reader must compare two values of L. The next picture is 841 px (#optimizers) to 1216 px (#backprop) lower. In #word2vec the verdict is grey instead of coloured.
- Evidence: pred3d.txt; qsheet-0.jpg; PredictionExperiment.tsx:49
- Harm: The moment of comparing guess and result is the core of the task, and it is the least visible part.
- Known: labs-films-10 added explanations per option. The layout after the check is new here.

### I10 [sev 2] #loss, chart «Предсказания рядом с целями», 390 and 1280
The chart joins three separate examples with lines and does not show errors or squares. The page itself has to add «Линии соединяют только три показанных примера». The film above shows the squares.
- Evidence: sheet1280-0.jpg (loss-0), ssheet-0.jpg; psheet-1.jpg (film with squares)
- Harm: The lesson question is why a double miss costs four times more. The picture cannot answer it, and the lines suggest a trend that does not exist.
- Known: new

### I11 [sev 2] Every slider, 390 and 1280
Each value is written twice, in a green badge and in the number field, so one slider takes 91 px at 390. The slider itself is only 205 of 318 px wide: about 3,4 px per step for x₁ (60 steps). The ends of the scale are not shown.
- Evidence: sheet390-0.jpg, sheet390-2.jpg, sheet390-3.jpg; ui.tsx (Range), range-control.css
- Harm: Fine steps are hard to hit with a finger (guess, no real phone was used), and the reader cannot see how far a value may go.
- Known: new

### I12 [sev 2] #rl chapter 3, #gnn chapter 3, #network, #frontiers, before the first step
Training charts start empty. The Q-learning chart draws an axis «учебный эпизод» with 0; 0,2; 0,4 … 1,0 and no points. GNN, XOR and CLIP show one dot in an empty field. Nothing in the chart says what to press.
- Evidence: csheet-0.jpg (c-rl-2, c-gnn-2), sheet1280-1.jpg (network-0), sheet1280-3.jpg (frontiers-0)
- Harm: The largest object of the lab looks broken or finished at the moment when the reader decides what to do.
- Known: new

### I13 [sev 2] #gnn chapter 3 «Обучить GCN», 390
Training starts from weights that already classify everything: «Обучающие узлы A, C, D, F: 100% верных. Проверочные B, E: 100%» at step 0. The page explains that the share therefore does not grow.
- Evidence: csheet-0.jpg (c-gnn-2); gnnMath.ts:17 initialGCN()
- Harm: The reader trains a network that already knows the answer. Only the loss falls, so the benefit of training is not visible.
- Known: new

### I14 [sev 1] Step buttons in #optimizers, #network, #word2vec, #frontiers, #advanced, #gnn
The same actions have different names: «Один шаг / Авто / Сброс», «100 шагов / Один шаг / Автообучение / Сброс», «1 шаг по выбранному примеру / 200 шагов по корпусу», «+1 SGD / Сбросить веса», «1 шаг полного SGD / Сбросить полный Transformer». At 390 the long names stack into four rows, about 210 px, in #word2vec and #advanced.
- Evidence: b390.txt, bsheet390-0.jpg, bsheet390-1.jpg
- Harm: Every lab must be learned anew, and long names push the curve further down.
- Known: new

## Proposals
### interactives-P1. Picture first, and it stays: one lab stage for the main experiments [M, obvious] solves I1, I3
BEFORE at 390: sliders or step buttons, then text and tables, then the picture 340–1000 px lower. AFTER at 390: the picture stands above the controls and sticks under the lesson bar while the reader works in this lab. In the prototype at 390×844 the picture and the moved control were both visible in six cases: #loss (two sliders), #backprop, #optimizers, #network, #architectures. With a task started, 357–452 px stayed free between picture and check bar. AFTER at 1280: the same two columns as now.

DECISION on labs-films-03. Needed: neuron (with the picture from proposal 2), MSE, BCE, backprop, optimizers, XOR training, MLP, VAE chapter 1, diffusion chapter 1, CLIP. Second wave: CNN, RNN/LSTM, the full Transformer training. Not needed: missions, activation chart, decision boundary threshold τ, GNN chapter 1, RL, GAN, word2vec, concept pages. In those the result is beside the control, or the result is text.

How to build it once: a small component LabStage in ui.tsx with the class .lab-stage, placed as a direct child of the lab grid next to the controls. At max-width 900px the grid becomes a flex column with align-items: stretch, because a sticky element in a one-column grid cannot leave its own row. The stage gets order: −1. Sticky applies at max-width 900px and min-height 700px only; at 320×568 only 161–203 px stay free, so there the picture just stands first.
- Files: First wave 8 files: ui.tsx (LabStage; Chart gets a height prop, because 208 px is fixed at line 128), range-control.css, Foundations.tsx, Experiments.tsx, ArchitectureLesson.tsx, VAECourse.tsx, DiffusionCourse.tsx, RepresentationFrontierLabs.tsx. One JSX move per lab, ten labs. Ids of headings stay on the panels.
- Check: Repeat interactives/audit.mjs 390 and buttons.mjs 390: in the ten labs the changed picture is in view for every slider and step button at 390×844. Press Tab through each lab, also with a task started: no focused control is under the stage. Look at 1280 and 320×568.
- Risk: In the prototype the stage covered the focused ŷ₃ slider in #loss, so scroll-padding-top must include the stage height. Keep the stage at or below about 230 px. #architectures has no lesson bar, so the top offset must differ there. Pictures with tap targets must stay clickable inside the stage. Not tested on a real phone.

### interactives-P2. Give the first neuron a picture: three contributions on a number line, then the ReLU gate [S, obvious] solves I2
BEFORE: five sliders, a formula and a table. AFTER, at both widths: above the sliders at 390, in the right column above the table at 1280, a small drawing. Three bars «x₁·w₁», «x₂·w₂» and «b» are laid end to end from zero, each with its number; a dot marks z on the axis; one line says «z = 0,5 → ReLU → a = 0,5». For z below zero the output part turns grey and says «ReLU не пропускает: a = 0». The film uses the same arrows, so the reader recognises them. In a mock at 390×844 the picture (195 px) and all five sliders fit one screen.
- Files: Foundations.tsx (NeuronLesson) plus one new small component file, about 60 lines of SVG. Uses LabStage from proposal 1.
- Check: At 390×844 move each of the five sliders: the bar changes in the same view. Unit test for the end points of the bars with a negative weight and with z = 14. Screenshot at 1280.
- Risk: z can reach ±14 and the partial sum ±12, so one narrow scale is not enough. Use −4…4 while all points fit, otherwise −14…14, and show the numbers on the axis. The drawing needs a text alternative with the same numbers.

### interactives-P3. Matrix colours that show the sign [S, obvious] solves I4
BEFORE: −1 and +1 in the same teal. AFTER: positive cells green, negative cells brown, zero white, stronger colour for larger numbers, and one line under the first matrix of a lab: «Зелёное — больше нуля, коричневое — меньше, белое — ноль». Numbers stay in the cells, so colour is never the only sign. All widths.
- Files: 4 files: one shared function in ui.tsx, ArchitectureLesson.tsx:35, TransformerCourse.tsx:42, and CnnShiftLab.tsx:18, which already has this scheme and can give its colours to the shared function.
- Check: In the CNN lab the filter columns −1, 0, +1 have three different backgrounds; in #transformer chapter 3 the cell −0,25 is brown. Text contrast of the darkest cell is at least 4,5:1.
- Risk: Masked cells (−∞) must keep their own look. Attention weights are never negative, so they simply become green.

### interactives-P4. MSE as squares, the way the film shows it [S, obvious] solves I10
BEFORE: two lines through three separate examples. AFTER: three examples side by side. Each has the target dot, the prediction dot, the gap between them and a square whose side is that gap; the number of the squared error is written on it. Under it: «MSE = (0,25 + 0,25 + 1) / 3 = 0,5». When the miss grows from 1 to 2, the side doubles and the area becomes four times larger, which is exactly the task «Насколько вырастет MSE, если промах вырастет с 1 до 2?». The data table stays.
- Files: Foundations.tsx (LossLesson, the Chart at line 261) plus one small SVG component; it goes into LabStage.
- Check: At 390 and 1280 move ŷ₃ from 2 to 1: the third square has four times the area and the label reads 4. Test that side equals |ŷ − y| at the slider ends −1 and 5.
- Risk: The largest miss is 4, so at 318 px the scale is about 25 px per unit and a small miss gives a small square. The number must stay readable outside the square.

### interactives-P5. Film start card: hide the answer, say what the film will do [S, obvious] solves I6
BEFORE: the poster shows the final frame with the answer. AFTER: until the first play a card covers the picture area: the film title, a large button «Смотреть», and «44 секунды, без звука. Один раз ролик остановится и задаст вопрос». Pressing it removes the card and starts the film. The second line of the closed note about sound can then go. No film file, poster file or number changes. All widths, all 71 films.
- Files: 2 files: LessonAnimation.tsx, backprop-animation.css. The length comes from the loaded video, and without it the text leaves out the seconds.
- Check: On #backprop at 390 and 1280 the sum 520 is not visible before play. Click and Enter both start the film and focus moves to the video. After a chapter button the card is gone. The fallback for a missing video still appears. tests/film-panel.test.ts still passes.
- Risk: The browser may refuse play(); then the card goes and the normal player with the existing message stays. The card must not cover the player controls for keyboard users, so it should disappear when the video gets focus.

### interactives-P6. Film panel on a phone: one row of steps, no duplicates, a way to see it large [M, obvious] solves I5, I7
BEFORE at 390: about 1250 px with a column of chapter buttons, an empty strip and repeated buttons. AFTER at 390: video; caption; one row of numbered steps «1 2 3 4 5» with the name of the current step beside it; one button «Во весь экран», with «поверните телефон, подписи станут крупнее»; then the two folded blocks «Текст и числа» and «Новый случай». The main button to the lab appears once. «Вернуть мои настройки» appears only after the film numbers were applied. Before play the caption strip shows the first caption instead of empty space. In landscape 844×390 the picture would be about 693 px wide instead of 318 (calculated).
- Files: 2 files: LessonAnimation.tsx, backprop-animation.css. All 71 films. tests/film-panel.test.ts checks the order of parts and needs a matching update.
- Check: Panel height at 390 on #neuron, #loss, #rl, #gnn falls from about 1250 to under 900 px. Every step button is at least 44×44 px and has its full name for a screen reader. The end panel still offers the lab, and both current jump targets can still be reached.
- Risk: iPhone Safari opens full screen only for the video itself and does not allow a page to turn the screen, so the text must ask the reader to turn the phone. The square video box probably keeps the player controls off the picture, so do not change it to 16:9 without looking.

### interactives-P7. After a prediction: show the guess, the result and the picture [M, noticeable] solves I9
BEFORE: all answers stay greyed, then a paragraph, then two text records. AFTER: the answer list closes to two lines, «Ваш прогноз: Не изменится» and «Получилось: Уменьшится». Next to each other stand «В начале опыта: L = 0,389» and «В конце опыта: L = 0,149» with two bars on one scale. Then the explanation, then «Посмотреть на картинке», which moves to the lab stage. «Повторить этот опыт» opens the list again. The verdict keeps its colour in every panel and has a sign, not only a colour.
- Files: 2 shared files: PredictionExperiment.tsx, prediction-experiment.css. An optional field with the right option and two numbers is filled first in Foundations.tsx, Experiments.tsx and Word2vecLab.tsx; other uses keep today's text until filled.
- Check: In #backprop choose «Не изменится»: the right option is named. The block at 390 is lower than today's 702 px. In #word2vec the verdict is coloured. Keyboard focus still goes to «Повторить этот опыт».
- Risk: The missions use the same component and store their own records, so its result must not change. «Пока не знаю» must stay without a verdict. Some experiments have no single pair of numbers; there the bars are left out.

### interactives-P8. One slider row: one value, a wide track, visible ends [S, obvious] solves I11
BEFORE: name and badge on one line, then a short slider and a number field with the same value. AFTER: name and number field on the first line; under it a slider over the full width with small end marks, for example «−2» and «2». At 390 the track grows from 205 to about 280 px, so one step of x₁ is about 4,7 px instead of 3,4. The badge goes, because the field already shows the value. At 1280 the same order.
- Files: 2 files: ui.tsx (Range), range-control.css. It changes every slider in the textbook.
- Check: At 390 no row is higher than today's 91 px. The slider still has its name, and the field keeps «(точное значение)». Enter, Esc and the arrow keys work as before. Look at 320 px, at the seed field without a slider, and at long names such as «Время пути t».
- Risk: Long names plus the field may wrap to two lines at 320 px. tests/lesson-render.test.ts mentions the output element, so check it.

### interactives-P9. 3D scenes: real names on the axes, a fixed height, camera controls folded [S, noticeable] solves I8
BEFORE: X, Y, Z on the drawing and a list that translates them; the neuron surface rescales itself, so larger weights can look the same; three camera sliders follow at once. AFTER: the drawing says «x₁», «x₂», «a». The neuron height axis is fixed, so doubled weights look steeper. «Спереди», «Сверху» and «Сбросить вид» stand directly under the picture; the three camera sliders open under «Повернуть точнее». All widths.
- Files: Scene3D.tsx and scene3d.css once for all 20 scenes, with an optional short axis name. First fill the names in Foundations.tsx and Experiments.tsx, and fix the axis maximum in Foundations.tsx; other scenes keep X, Y, Z until filled.
- Check: With b = 0 set w = (0,8; −0,4) and then (1,6; −0,8): the drawn paths differ and the second surface is higher. Keyboard rotation still works after opening the fold.
- Risk: A fixed ReLU maximum of 14 makes the starting surface fairly flat, about a quarter of the height. A smaller fixed maximum would cut high surfaces and must then say so.

### interactives-P10. Training labs that invite the first step [M, noticeable] solves I12, I13, I14
BEFORE: empty axes with invented ticks, and different names for the same buttons. AFTER: while a training chart has no curve yet, the chart area says «Нажмите «100 шагов» — здесь появится кривая», with the name of the real button of that lab, and shows no made-up ticks. Step buttons use the same short words and order everywhere: «1 шаг», «100 шагов» (the number of the lab), «Авто», «Сначала»; what exactly is trained is said once above them. In GNN chapter 3 the lab starts from weights that make mistakes, so accuracy visibly grows.
- Files: ui.tsx (Chart gets an optional empty text). Button names first in 6 files: Experiments.tsx, Word2vecLab.tsx, RepresentationFrontierLabs.tsx, TinyTransformerLab.tsx, GNNCourse.tsx, RLCourse.tsx. Start weights for the lab in GNNCourse.tsx.
- Check: Open the four labs in a clean profile at 390 and 1280: the hint names an existing button and disappears after the first press. In #word2vec and #advanced the buttons take at most two rows at 390. GNN accuracy at step 0 is below 100% and grows after 200 steps.
- Risk: initialGCN() is covered by tests and may match the numbers of the GNN training film, so leave the function alone and give only the lab another start. The new weights must be found by calculation; I did not do that. Texts elsewhere that quote old button names must be searched and changed.

## Not checked
- A real phone, a real finger, Safari and Firefox. Slider moves and button presses were synthetic events in headless Chrome with touch emulation.
- Dragging a 3D scene by touch, and tapping matrix cells or the decision map.
- Controls inside #transformer were not moved; I only looked at chapter 3 at 390. The GNN and Q-learning training buttons were not pressed.
- Films, predictions, 3D scenes and missions at 1280. Only sliders, step buttons and layout were operated there.
- Only 3 of the 71 films were played (neuron, MSE, GNN chapter 1), at four times normal speed; 8 posters were seen. Nobody measured whether viewers remember anything afterwards.
- The boundary laboratory further down #network (setup sliders and the later diagnostics): some of those controls are inside closed blocks, so I left their measurements out.
- Most inner chapters: one chapter each of #transformer, #gnn, #rl, #diffusion, #advanced and #frontiers was opened, and CNN and LSTM in #architectures.
- The sticky picture with an open on-screen keyboard, in landscape and at 390×400. In the test with a started task at 390×844 and 320×568 the panel was drawn too narrow by my test styles, so only its height and position count.
- The full text of the 95 earlier proposals. I read the list of titles, the lab standard and the deferred section.
