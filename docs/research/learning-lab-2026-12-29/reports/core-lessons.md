# core-lessons

1. The main experiment of #network hides its own result. The text says «Запустите 100 шагов и посмотрите, как меняется граница», but the span from button to map is 1039 px at 1280 and 987 px at 390, more than one screen. A mock with the map first cuts it to about 480 px.
2. The lessons open without a live picture. The first control stands about 3 screens down, and the neuron lab has only a formula and a table.
3. Repeated chrome buries the main line. A film panel is 1237 px, of which the video is 489; #network has five identical practice cards. The mock cut 13–18 % of page height at 1280.
#network should become four chapters, as VAE, GAN and Transformer already are. Two columns help inside blocks; a contents rail does not fit at 1280.

## Keep
- The sticky row «В этом уроке» with the marked current part. It works at both widths. A separate contents rail is not worth it: at 1280 the lesson column is only 923 px, and a rail would squeeze the two-panel labs.
- The live result next to the slider: «Сейчас: z = 0,5 → a = 0,5» in #neuron ends 285 px below the top of the b slider at 390. The formula under the sliders in #loss and #backprop does the same job. Reuse this pattern.
- The computation graph in #backprop with live numbers inside the nodes. At 1280 it stands beside the sliders. The step buttons and the graph fit on one phone screen (645 px together).
- The sticky task strip after «Начать задание» («Задание: меняйте только b, нужен выход a > 0» + «Проверить действия»). The goal stays visible while the reader works.
- The plain opening of each lesson with one example that a reader can count by hand, the three-line «Итог урока», and the «Часть N» headings. They are the best main line that the pages have.
- Prediction before action with «Пока не знаю», and code practice closed by default. Change their size and place, not the order or the rule.

## Observations
### core-01 [sev 3] #network, «Лаборатория границ: данные и сеть», 1280×800 and 390×844
The lab says «Запустите 100 шагов и посмотрите, как меняется граница классов — коричневая линия на карте». The button and the map cannot be on screen together. A budget slider, the button «До 10 эпох · 960 примеров», a paragraph on fair A/B comparison, a folded «Следующий пакет», two status notes and a reset note stand between them. At 390 the quality scores are farther still.
- Evidence: Top of the button to the bottom of the map: 1039 px at 1280 (window 800), 987 px at 390 (window 844). Button to the bottom of the scores at 390: 1317 px. Pictures after the click, no map visible: <scratch>/ux2/core-lessons/bp-1280.jpg and bp-390.jpg. Order in the code: BoundaryPlayground.tsx:328-396.
- Harm: Everyone who follows the instruction. The reader presses the button and sees only counters change. Guess: a beginner concludes that nothing happened, or never connects training with the moving line.
- Known: labs-films-03 (sticky result panel) was deferred because it needed measurements lab by lab. These are the measurements for this lab.

### core-02 [sev 3] #network, whole page, 1280 and 390
One page holds two labs with separate weights, two films, 31 folded blocks, 80 buttons and 5 practice cards. The other long courses show one chapter at a time. The page row names six places, while the page has only two «Часть N» headings, and the names differ: «Ролик о границе» leads to «Часть 2. Лаборатория границ: свои данные и своя сеть».
- Evidence: Height 13918 px at 1280 and 18526 px at 390, clean profile. #vae is 3823 and 5185 px, #transformer 4178 and 5751 px. Weights at 390: XOR 6859, boundary lab with film 4804, hidden layer 2815, loss curve and final check 2315. Experiments.tsx:177 and :212.
- Harm: A reader who finished four base lessons meets the longest page of the base route at its last step. Guess: he cannot tell where the required part ends.
- Known: lessons-basic-07 and path-10 put XOR first and folded the storage notes. The length and the lack of chapters stayed.

### core-03 [sev 3] All five lessons, first two or three screens, 1280 and 390
The first screen has a title, one or two folded boxes, a five or six line paragraph, a line of terms and the page row. No picture. The first picture is a dark video poster. The first slider comes about three screens down.
- Evidence: Top of the first slider at 1280: neuron 3119, loss 2984, backprop 2922, optimizers 2512, network 2588 px. At 390: 3371, 3269, 3342, 2711, 2922 px. First live drawing, 1280 / 390: loss 2876 / 4011, backprop 2889 / 3886, optimizers 2479 / 3361. Picture: ux2/core-lessons/first-before-1280.jpg.
- Harm: A product called a laboratory looks like an article at first sight. Guess: this is the main reason why a visitor does not see «the new UI».
- Known: acceptance-r1.md records the late slider as a deliberate result of the lab standard (prediction first). This finding does not ask to change that order; it asks for something live beside the opening text.

### core-04 [sev 3] #neuron, Часть 1, 1280 and 390
The lab «Соберите один нейрон» has five sliders and a list, and answers with a formula and a four-row table. No neuron is drawn. The film above shows exactly the needed picture (two inputs, coloured weights, sum, ReLU), but it does not react to the reader.
- Evidence: The first live drawing of the page is the activation chart of Часть 2: 5830 px at 1280, 6640 px at 390. Pictures: ux2/shots/neuron-1280-03.jpg, ux2/core-lessons/task-active-1280.jpg. Foundations.tsx:117-145.
- Harm: Beginners, in the lesson that introduces the word neuron. They must match rows of a table with a picture that they saw two screens earlier (guess about the effort).
- Known: new

### core-05 [sev 3] Every film panel, 1280 and 390, seen on all five lessons, #vae and #transformer
The video takes 40 % of the panel height at 1280. Around it stand a folded «Условия примера», an empty strip for the caption, five chapter buttons in two columns with one left over, three folded lines in tall rows and two separate rows of buttons. At 390 the chapter buttons form a column of 252 px. «Применить числа ролика в лаборатории ↓» and «Собрать свой нейрон ↓» both lead to the lab, with «Помощь с видео» between them.
- Evidence: Panel 1237 px at 1280 (video 489) and 1261 px at 390 (video 318). #backprop 1185 and 1235 px. #neuron, #loss and #network have two such panels each. Pictures: ux2/shots/neuron-1280-02.jpg, ux2/shots/network-390-01.jpg.
- Harm: Every reader scrolls about 750 px of service rows per film before the prediction and the lab.
- Known: lessons-basic-03, labs-films-06 and lessons-advanced-10 shipped: controls were folded and reordered. The panel is still tall because each folded line keeps a 58 px row and its own margins.

### core-06 [sev 3] #network, Часть 1 (XOR), 1280 and 390
The boundary map, the point of the lesson, stands in the next panel, more than a screen below the training button. The neighbour of the button is the loss chart. To bridge the gap the page repeats itself: a second table with the same four examples and a second pair of buttons «Обучить ещё 100 шагов» / «Один шаг обучения».
- Evidence: Button top to map bottom: 1122 px at 1280, 1793 px at 390. Tables: Experiments.tsx:198 and DecisionBoundaryLesson.tsx:136. Buttons: Experiments.tsx, row «100 шагов», and DecisionBoundaryLesson.tsx:131. Pictures: ux2/core-lessons/xor-1280.jpg, ux2/shots/network-1280-02.jpg and -03.jpg.
- Harm: The reader sees a number fall instead of a line that separates points, and then reads the same table twice.
- Known: new (path-10 only changed the order of the two labs)

### core-07 [sev 3] All five lessons, 1280 and 390
Optional material looks like required material. Closed «Практика кодом — по желанию» is a full card with a 20 px heading, two lines and a button; the text is identical each time and does not name the topic. Closed 3D and maths blocks are full panels too. In #network a closed 3D panel stands between the film and the training controls.
- Evidence: A closed practice card is 218 px (1280) and 207-230 px (390). Count: neuron 3, loss 2, backprop 2, optimizers 1, network 5. A closed folded panel is 98 px. PracticeCloudProvider.tsx:240-244; Experiments.tsx:185. Picture: ux2/shots/network-1280-06.jpg, two identical cards on one screen.
- Harm: The reader cannot tell the main line from extras by looking. In #network the five cards cost about 1100 px.
- Known: evidence-01 and lessons-basic-01 closed the practice. The closed card itself was not made small.

### core-08 [sev 2] #neuron, #loss, #backprop, between the film and the sliders, 1280 and 390
Three separate invitations stand in a row: «Предскажи → проверь → сравни», the card «Практика с проверкой действий» and the paragraph «Попробуйте.». In #neuron the last two ask for the same action: «Изменяя только b, получите выход a > 0» and «Двигайте только смещение b и найдите место, где выход a меняется с нуля на число больше нуля». The prediction, the first step of the lab, has no box, while the optional checked task has one. The paragraph also mentions «числами корзины из начала урока», but the block with the basket is closed for a new visitor.
- Evidence: Heights at 1280 in #neuron: 434 + 355 + 94 px. Pictures: ux2/shots/neuron-1280-02.jpg and -03.jpg, ux2/shots/neuron-390-02.jpg. Foundations.tsx:118, :247, :401.
- Harm: Guess: a reader does not know which of the three to do, and does the same action twice.
- Known: labs-films-08 and lessons-basic-04 added the task line above the lab. The duplication is a side effect.

### core-09 [sev 2] #network, hidden guided experiment in the boundary lab, 1280 and 390
The best question of the lab, «Зачем скрытый слой?», is one item of a select «Режим лаборатории» that shows «Свободный опыт». After the choice a long instruction appears above the map. It asks the reader to set the data and the network by hand, press «100 шагов» seven times, switch the network and press seven times more.
- Evidence: The block grows from 170 px to 1770 px at 1280 and from 162 px to 2564 px at 390, so the steps and the map are screens apart. Picture: ux2/core-lessons/guided-1280.jpg. BoundaryPlayground.tsx:264.
- Harm: Most readers will probably not open it (guess). Those who do must scroll between the steps and the experiment.
- Known: new

### core-10 [sev 2] #backprop and #loss labs at 390
On a phone the drawing stands under the whole control panel. The numbers beside the sliders stay visible, the drawing does not.
- Evidence: Slider top to drawing bottom: #backprop 919 px (window 844), #loss 841 px (borderline). #optimizers 723 px, fits. Pictures: ux2/shots/backprop-390-02.jpg, ux2/shots/loss-390-02.jpg.
- Harm: Phone readers move w and cannot watch the graph change at the same time.
- Known: labs-films-03, deferred until measured on phones. Emulated width only, not a real phone.

### core-11 [sev 2] All five lessons, text blocks, 1280, 1440 and 1920
Text stays in a narrow column while panels use the full width. The strip to the right of the opening text is empty, and it grows with the window.
- Evidence: Opening text 660 px of 923 at 1280, 660 of 1083 at 1440, 660 of 1150 at 1920. Picture: ux2/core-lessons/neuron-1920.jpg.
- Harm: The line length itself is right. The loss is the unused place beside the explanation, exactly where a live drawing would help.
- Known: visual-02 set the line length on purpose. Do not widen the text.

### core-12 [sev 2] #network, Часть 2, 1280 and 390
The lesson is marked «с нуля», but technical service text is open by default: «L2 = 0 · objective на всех train = 0,733744. BCE выше и на графике — без штрафа.», «Adam · η = 0,02 · batch 96 · λ = 0 · seed данных 42», «Абсолютная цель от старта опыта: ещё 10 обновлений…», «Сброс вернёт начальные веса и шаг 0…», «Сохранено фактов раскрытия: 0».
- Evidence: Small notes make up about 4600 of 18351 visible characters of the page. Pictures: ux2/shots/network-1280-05.jpg and -07.jpg.
- Harm: Guess: beginners read these lines as something they had to know. People who write ML code do need them, so fold them rather than delete them.
- Known: visual-09 merged the storage sentences. The optimisation notes stayed.

### core-13 [sev 2] #optimizers, «Градиент и шаг — разные числа», 1280 and 390
The opening example, the prediction and the final question are about SGD. This panel opens on Adam and shows moment formulas and «Сделайте шаг, чтобы увидеть поправку смещения оценок». The code practice below follows the same choice and offers Adam.
- Evidence: Experiments.tsx:43, useCourseSection('optimizers', 2). Picture: ux2/shots/optimizers-1280-02.jpg.
- Harm: A beginner meets the hardest of the three formulas first, right after the easiest example.
- Known: new

### core-14 [sev 2] #network, headings and boxes, 1280
The boundary lab uses its own visual language. «Как сеть преобразует точки» (22 px, heavy) looks more important than the title of the panel that contains it (20 px). Green, violet, beige and grey boxes stand next to each other without a stable meaning.
- Evidence: 16 kinds of box by border, background and radius against 5-7 in each of the other four lessons; 10 heading styles against 2-3. Pictures: ux2/shots/network-1280-05.jpg to -07.jpg.
- Harm: Size and colour do not tell the reader what is a part, a tool or a side note.
- Known: lessons-basic-06 (heading levels) was deferred as a broad sweep. Here one lab is the outlier, so the work is local.

## Proposals
### core-lessons-P1. Boundary lab: the map comes first, the training buttons stand beside it [S, obvious] solves core-01, core-12
Before: buttons, then a budget slider and five notes, then the map. After at 1280: map on the left; on the right «1 шаг / 100 шагов / Авто / Сброс», the step counter, the train and validation scores, the threshold. After at 390: map, then buttons, then scores, then the legend. «Целевой бюджет», «Следующий пакет», the reset note and the L2 line move into one closed block «Точные настройки обучения». Mock pictures: <scratch>/ux2/core-lessons/lab-mock-1280.jpg and lab-mock-390.jpg.
- Files: 2 files: BoundaryPlayground.tsx (move <figure> above .boundary-training inside lines 328-396, wrap the notes), boundary-playground.css (grid at line 65 and the 1000 px rule). Change the JSX order, not only CSS order, so that Tab follows the eye.
- Check: Top of the first of the two (map, button) to the bottom of the last is at most 520 px at 1280×800 and 390×844. In the mock it was 475 and 478 px. Press «100 шагов» with the lab at the top of the window: the line and the scores change without scrolling.
- Risk: boundary-playground tests may depend on the order of the markup. Keep the ids boundary-lesson-training and boundary-lesson-probe. Saved experiments are not touched.

### core-lessons-P2. #network becomes four chapters with the same chapter bar as VAE, GAN and Transformer [M, obvious] solves core-02, core-14
Before: one page of 13918 px (18526 px on a phone). After: a bar «1. XOR по шагам · 2. Граница на своих данных · 3. Что видит скрытый слой · 4. Честная проверка», one chapter on screen, and at its end the button «Дальше: …», as in the other courses. Current weight of the chapters at 1280 / 390: 4942 / 6859, 3909 / 4804, 1986 / 2815, 1877 / 2315 px. «Порог → ошибки» moves to chapter 4. The six-button page row disappears. «Итог урока» stands at the end of chapter 4.
- Files: 4-5 files: Experiments.tsx (NetworkLesson), BoundaryPlayground.tsx (its three groups get the hidden attribute by chapter), lesson-routing.ts (topic to chapter map; the anchors stay), and reuse of .vg-chapters / .vg-chapter-actions from the VAE course styles, with useCourseSection as it is used there.
- Check: All five ?topic=unit.network.* addresses and the three old anchors open the right chapter and put the heading at the top. Train in chapter 2, go to chapter 3 and back: step, weights and probe are unchanged. No chapter is higher than about 5 screens at 1280. Back returns to the previous place.
- Risk: The lab state is shared, so chapters 2-4 must be hidden, not unmounted. focusLessonSection does not open hidden content, so the chapter must switch before the focus. lesson-routing.test.ts:30-31 and boundary-lessons.test.ts:26 state today's structure and need an update: unit.network.split must still lead to training first. If this is too much for one release, close chapters 3 and 4 as folded blocks with their ids on the wrapper.

### core-lessons-P3. A live picture beside the opening text of every core lesson [M, obvious] solves core-03, core-11, core-04
Before: the first screen is text only. After at 1280: the paragraph takes the left column, and on the right a card repeats its example as a drawing with one control. #neuron: two inputs, coloured weights, sum, ReLU, and the slider «Смещение b». #loss: target 3 and answer 5 on a number line with the square of the miss. #backprop: the small graph with w. #optimizers: a point on a curve and the button «Один шаг». #network: a small XOR map and «100 шагов». At 390 the card stands under the paragraph. Working mock for #neuron: ux2/core-lessons/first-after-1280.jpg and first-after-390.jpg.
- Files: New LessonOpener.tsx (frame plus five small SVG drawings on the existing functions of math.ts), one css file, Foundations.tsx (3 places), Experiments.tsx (2 places). Start with #neuron and #network and look at the result before making the other three.
- Check: At 1280×800 the control is on the first screen (634 px in the mock against 3119 px for the first slider now). At 390 it begins within about 1.2 screens (962 px in the mock). The numbers of the card equal the numbers of the paragraph; recompute them in a test. The control works from the keyboard and the same numbers stand as text under the drawing.
- Risk: The card must not answer the prediction below it, so it uses other numbers and gives no check or mark. The page grows by about 90 px at 1280 and 330 px at 390, so ship it together with the compact film panel. Whether it helps learning is not known without real learners.

### core-lessons-P4. Compact film panel: chapters beside the video, one row of actions [S, obvious] solves core-05
Before: 1237 px. After at 1100 px and wider: the video takes about 70 % of the width, the chapter list stands on its right, the folded lines are 45 px rows, and one row holds «Применить числа ролика в лаборатории ↓» and the link to the lab. «Вернуть мои настройки» appears only when there is something to return. At 390 the chapters are one row that scrolls sideways. Mock: 774 px at 1280 (ux2/core-lessons/film-after-1280.jpg against film-before-1280.jpg). At 390 the mock gave 763 px instead of 1261; 139 px of that come from a 16:9 video box, so expect about 900 px if the square box stays.
- Files: 2 files for every film of the site: LessonAnimation.tsx, backprop-animation.css.
- Check: Panel at most 800 px at 1280 and at most 920 px at 390 on #neuron, #network, #vae and #transformer. At 1280×800 the whole video and all chapter buttons are visible together. Play to the question, answer it, let the film end: the question and end panels span the full width. film-panel.test.ts stays green.
- Risk: Shared by all film pages. film-panel.test.ts:18 fixes the order of the markup, so place the chapters with CSS grid and keep the DOM order. The video becomes smaller at 1280 (597 against 869 px wide); check that the labels in the films stay readable. Do not take the 16:9 box on phones without checking that the player bar does not cover the picture.

### core-lessons-P5. One quiet shelf «По желанию» at the end of each part [S, noticeable] solves core-07
Before: 3D, maths and code practice are separate full cards that look like the lesson itself. After: each part ends with one block «По желанию» with thin rows: «3D: два входа и высота ответа нейрона», «Как устроен проход сети?», «Практика кодом: один нейрон — Python, JavaScript, Rust». Nothing optional stands between the film and the experiment. The practice row names its topic. The mock changed only the heights: practice 218 px to one row, closed panels 98 px to about 58 px.
- Files: 5 files: PracticeCloudProvider.tsx:240-244 (closed state and an optional title), practice/practice.css, styles.css (closed details.panel), Foundations.tsx and Experiments.tsx (grouping). BoundaryPlayground.tsx gets only the titles.
- Check: With the compact film panel the page heights at 1280 become about: neuron 6800 (now 8222), loss 5850 (7127), backprop 5030 (5753), optimizers 3990 (4645), network 12100 (13918) px. These numbers were measured on the mock. On #neuron and #network a person who sees the page for the first time can point to what may be skipped.
- Risk: PracticeSection is used on 13 other places too, so also check #vae and #practice. A practice with stored work must still open by itself. Rows keep a 44 px touch height. Foundations.tsx:50 quotes the title «Практика кодом — по желанию», so change that sentence together with it.

### core-lessons-P6. XOR: put the boundary map beside «Обучите маленькую сеть» and remove the doubles [M, obvious] solves core-06
Before: the button stands next to the loss chart; the map, a second table and a second pair of training buttons come a screen later. After at 1280: controls on the left, the map with its four points on the right, one table under the map, the loss chart below. After at 390: map, buttons, table. The closed 3D block moves to the end of the part. The threshold and the probe point stay under the map as the next step «Проверьте любую точку».
- Files: 2 files: Experiments.tsx:185-203, DecisionBoundaryLesson.tsx (map without its own training buttons at :131 and without the table at :136, or the table of Experiments.tsx:198 goes instead).
- Check: Top of «100 шагов» to the bottom of the map is at most 700 px at 1280 and 390 (now 1122 and 1793). One table of the four examples and one group of training buttons remain in Часть 1. After 100 steps with seed 42 all four points show the right class.
- Risk: decision-boundary.test.ts reads this component. Keep the text alternative of the map and the id xor-controls, because the film button jumps to it.

### core-lessons-P7. Neuron lab: draw the neuron that the sliders control [S, obvious] solves core-04
Before: the panel «Из входов в выход» shows a formula and a table. After: at the top of the panel the same drawing as in the opening card reacts to all five sliders. Line width and sign show each weight, the sum and the output stand in the nodes. The formula stays under it. The table moves into «Тот же расчёт таблицей».
- Files: 1-2 files: Foundations.tsx:129-145, plus the neuron drawing from LessonOpener.tsx, used a second time.
- Check: At 1280 the drawing and the b slider are on one screen. At 390 the line «Сейчас: z → a» stays under the sliders. For the start x = [2; 1], w = [−1; 1], b = 0 the drawing shows z = −1 and a = 0, equal to the formula.
- Risk: Depends on the opening card. Do not show weights by colour alone: print the numbers and the sign. Keep the anchor neuron-result.

### core-lessons-P8. One card for the task instead of two invitations [S, noticeable] solves core-08
Before: a prediction without a box, a task card, and the paragraph «Попробуйте.» that repeats it. After: two steps with clear names in the same kind of box: «1. Предскажите» and «2. Проверьте руками». In #neuron the paragraph goes away, because the task already asks for the same action. In #loss and #backprop its question becomes the first line of the lab panel. The hint about the basket is shown only when the basket numbers are in the sliders.
- Files: 4 files: prediction-experiment.css and action-exercise.css (same box), Foundations.tsx:118, :247, :401, ActionExercise.tsx (step label). The texts and checks of the tasks do not change.
- Check: In #neuron the distance from the end of the film panel to the first slider is at most 850 px at 1280 (now about 1065). The button «Поставить числа корзины в лабораторию ↓» still lands on neuron-task and shows the warning about w₁.
- Risk: PredictionExperiment is used outside these lessons too, so look at one advanced lab after the change. Predictions stay first, as the lab standard says.

### core-lessons-P9. Guided questions of the boundary lab: visible choices, steps next to the map [M, noticeable] solves core-09
Before: a select with «Свободный опыт», and 1600-2400 px of instructions above the map after a choice. After: three buttons «Свободный опыт», «Зачем скрытый слой?», «Порог и обучение». A chosen question shows only the current step in the right column by the map. A button «Поставить условия образца» sets the data and the network after the present warning about the current work, and one button trains up to step 700.
- Files: 3 files: BoundaryLessons.tsx, BoundaryPlayground.tsx, boundary-lessons.css. The stored draft keeps its format.
- Check: At 1280 the current step, the button and the map are on one screen. The comparison «без скрытого слоя» and «8 tanh» takes at most 6 clicks (now 14 clicks of «100 шагов» plus the manual settings). An old saved draft opens unchanged.
- Risk: Do it after the map-first layout. A changed setting resets the experiment, so the warning and the A/B save must stay. boundary-lessons.test.ts covers this block.

### core-lessons-P10. #optimizers: begin the breakdown with SGD [S, noticeable] solves core-13
Before: «Градиент и шаг — разные числа» opens on Adam with moment formulas. After: it opens on SGD, the method of the opening example, the prediction and the last question. Momentum and Adam stay in the same list.
- Files: 1 file: Experiments.tsx:43, useCourseSection('optimizers', 2) becomes 0.
- Check: A clean #optimizers shows «θₜ = θₜ₋₁ − ηgₜ» and offers the SGD practice. #optimizers?topic=unit.optimizer.adam still opens Adam. A reader with stored Adam code still finds it.
- Risk: The reason for the value 2 is not written in the code; look for a test that expects it before changing.

## Not checked
- No real learner, phone, touch screen, Safari, Firefox or screen reader was used. 390 px is an emulated width in headless Chrome.
- The mocks are CSS or HTML injected into a private browser. Keyboard order, open question panels, the end of a film and open 3D blocks were not tested in the mocks.
- I did not play the films, open the 3D blocks or open the code practice. Their open height is not in the numbers.
- I read the pictures of #neuron (first 3 of 6 slices at 1280) and most of #network at 1280, plus single slices of the other lessons. For the rest I relied on the measured block map.
- The mocked page heights include all film panels, closed practice cards and closed folded panels together. I did not measure each change alone.
- The XOR layout, the chapters of #network and the guided questions were not mocked. Their target numbers are goals, not measurements.
- The pages were measured with nothing stored. A visitor who comes from «Первых шагов» sees the greeting in #neuron open and a longer page.
- Whether chapters, the opening card or the shorter pages improve learning is unknown.
