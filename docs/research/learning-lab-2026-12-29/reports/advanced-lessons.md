# advanced-lessons

1) The experiment is buried. In 62 chapter views with a film, the film block takes 1229-1368 px, and the first lab control starts 1.9-3.7 phone screens below the heading. A side-by-side film block fixes most of this in one component.
2) After chapter 1 of 5, 8, 10 or 16, the only filled button leaves the course.
3) Best: #rl and #gnn (playable labs, tab names equal headings, about 5% Latin words). Weakest: #advanced (23% Latin, opens on its longest experiment), then #word2vec and #architectures.
Shared layout: picker that says what is inside; heading; why plus counted example; compact film; first action beside the lab; lab; question; «Главное»; optional code; one «Дальше».

## Keep
- The labs of #rl (grid world you walk yourself) and #gnn (graph with clickable links): the reader acts and sees the result at once. They are the best part of these ten pages.
- Openings in Transformer, «Вокруг Transformer» and «Свежие идеи»: one everyday reason plus one example that can be counted by hand, for example «0,75 × 8 + 0,25 × 4 = 7».
- Tab words equal to the chapter heading in #gnn and #rl («Граф и признаки», «Обучить GCN»). The other courses should copy this.
- The native select on phones, the address that follows the chapter, and focus moved to the new heading after «Дальше».
- «Дальше: Обучение →»: the next button names the next chapter (all courses except Transformer).
- Film captions under the video, the text and table version without video, and code practice closed by default.

## Observations
### adv-01 [sev 3] All 62 chapter views with a film on #architectures #transformer #vae #gan #diffusion #gnn #rl #advanced #frontiers; 1280 and 390
Between the chapter heading and the first lab control stands a film block of 1229-1259 px at 1280 and 1250-1368 px at 390. On a phone the video itself is 318-326 px high. The rest is an empty caption area (72 px), five stacked step buttons (252 px), four closed rows and three buttons, one of them inactive («Вернуть мои настройки»).
- Evidence: advanced-lessons/w390.log, w390b.log, w390c.log, w1280.log, w1280c.log. Distance from heading to first control at 390: RL 2.1 screens, Transformer 2.2-3.0, frontiers 2.7-3.3, advanced chapter 1 3.7. Picture shots/frontiers-390-01.jpg. Films were measured before playing.
- Harm: Everyone, most of all phone readers: the experiment, the strongest part, is out of sight. Guess: some readers take the chapter for a video page and leave before the lab.
- Known: lessons-advanced-10 and visual-11. Release 1 reordered and folded the block, but its height stayed above one screen.

### adv-02 [sev 3] End of every chapter except the last on #transformer #advanced #vae #gan #diffusion #gnn #rl #frontiers; 1280 and 390
The only filled button at the end of chapter 1 of 5 leaves the course: «Следующий раздел» / «RL: учиться действовать →». The real next step, «Дальше: Одно сообщение →», is a plain outlined button above it. In Transformer both controls carry the same words «Следующий раздел», with two meanings.
- Evidence: advanced-lessons/gnn-390-end.jpg, tr2-390-04.jpg, tr3-1280-end.jpg; App.tsx:179; TransformerCourse.tsx:321
- Harm: Readers who follow the strongest button skip 4 to 15 chapters. How many do so is a guess; the button ranking is seen.
- Known: visual-10 and path-02 made the lesson card on purpose, always leaving the lesson; lessons-advanced-04 named the next chapter everywhere except Transformer. The clash of the two controls is new.

### adv-03 [sev 3] #advanced (10) and #frontiers (16), picker at 1280, 820 and 390
Tabs show only names: «MLA», «MoE», «SSM и DeltaNet», «KAN», «I-JEPA». The plain subtitle («маршрутизация к экспертам») appears only after opening the chapter. The phone list also shows only «1. CLIP». Transformer, VAE, GAN and diffusion do show subtitles in the phone list.
- Evidence: AdvancedArchitecturesCourse.tsx and FrontierCourse.tsx (button and option text use only item.title); shots/frontiers-1280-01.jpg. The #frontiers picker is 193 px high at 1280 and 479 px in 7 rows at 820.
- Harm: A reader told «начните с любого» cannot choose, because the names mean nothing before the chapter is read.
- Known: lessons-advanced-12 added four group labels. The missing subtitles are new.

### adv-04 [sev 3] #advanced opened without a topic; 1280 and 390
The page opens on experiment 1, «Полный Transformer», the heaviest one here: 13.4 screens at 390 and 8.9 at 1280, 8568 visible characters, 23% Latin-script words and 68 numbers with four or more decimals. A large «Forward и backward следующего учебного примера» block with a 13-row table is open by default.
- Evidence: advanced-lessons/w390b.log; terms.mjs output (#neuron has 5.7% Latin words, #rl 4.6%); shots/advanced-390-02.jpg, advanced-390-03.jpg
- Harm: Readers coming from «Transformer по шагам» meet the hardest page first. The intro says to start anywhere, but the page has already chosen.
- Known: lessons-advanced-09 rewrote the intro. The default chapter is new.

### adv-05 [sev 3] 26 chapters of #advanced and #frontiers; 390 and 1280
The opening gives an order: «Сначала. Нажмите «+50 SGD»…». The button is on the other side of the film: the first lab control is 2.3-3.7 screens below the heading at 390 and 2.3 at 1280 for CLIP. There is no link to it. In experiment 1 the same order is given twice: «Сначала. Нажмите «120 шагов SGD»» and «Первый опыт: … нажмите «120 шагов SGD»».
- Evidence: shots/frontiers-390-01.jpg and -02.jpg; chapterOpenings.ts:11; shots/advanced-390-02.jpg
- Harm: The reader must remember an instruction across a film. Guess: most will have forgotten the button name.
- Known: Comes from lessons-advanced-01 (done). The distance between instruction and button is new.

### adv-06 [sev 3] #word2vec and #architectures, first screen; 1280 and 390
Word2Vec opens with terms: «Skip-gram предсказывает соседей по центру; CBOW — центр по среднему вектору соседей», with no counted example. The first controls are four selects: architecture, loss, corpus, window. #architectures has a second title («Архитектуры: проследите путь числа») and then author notes: «Вычисляется: 1–3 слоя… Граница: Residual MLP и dropout: только пояснения». It opens on Dense although the title says CNN и RNN.
- Evidence: shots/word2vec-390-01.jpg, word2vec-1280-01.jpg, architectures-1280-01.jpg; ArchitectureLesson.tsx:214-216
- Harm: Newcomers coming from the basics meet the weakest openings right at the first two pages after them.
- Known: r1-w2-base-heads changed the head of architectures; word2vec still has no plain opening like its neighbours.

### adv-07 [sev 2] All pages with a picker; 1280 and 390
After opening chapters 1, 2 and 3 of Transformer, only the current tab looks different. Nothing shows which of 8, 10 or 16 chapters were already opened, either in the tabs or in the phone list.
- Evidence: proto2.mjs output: class, aria-current and background of all tabs before and after visiting; the `visited` state exists in the course files but is not shown
- Harm: Returning readers and readers of the 16 independent experiments lose their place.
- Known: return-05 (answers per lesson question) was deferred, and marks per step were out of scope in r1-w3-app-route.

### adv-08 [sev 2] Chapter shell of the eight pages with a picker; 1280, 640 and 390
The same shell exists in four copies (prefixes tc, vg, gr, dc). The selected tab is a filled dark button on VAE, GAN, GNN and RL, a teal outline on Transformer, advanced and frontiers, and a purple outline on diffusion. The unit is called «Раздел» or «Лаборатория». Tabs turn into a list at 600 px on most pages and at 640 px on GNN and RL.
- Evidence: transformer-course.css, vae-gan.css, gnn-rl.css, diffusion-course.css; shots/vae-1280-01.jpg, diffusion-1280-01.jpg, transformer-1280-01.jpg
- Harm: The reader relearns the page at every topic. For the builder, every improvement has to be made four times.
- Known: new

### adv-09 [sev 2] 25 chapters of #vae #gan #diffusion #gnn #rl; both widths
There is no «Главное» line at the end of any chapter. After the question comes code practice. All 34 chapters of Transformer, advanced and frontiers have this line.
- Evidence: walk logs: main0 on every chapter of the five courses, main1 on the others
- Harm: The reader finishes a chapter without one sentence to take away, and the pages feel different from each other.
- Known: lessons-advanced-04 asked for it in both groups; only the tabbed labs and later Transformer received the text.

### adv-10 [sev 2] Closing questions of 10 course files; both widths
The green question card says «ПРЕДСКАЖИ → ИЗМЕНИ → ПРОВЕРЬ», but there is nothing to change or check. It is a plain quiz: «На шаге обучения дискриминатора какие веса надо менять?». On #architectures the same card says «ПРОВЕРЬТЕ СЕБЯ».
- Evidence: shots/gan-1280-02.jpg, vae-1280-02.jpg, rl-1280-02.jpg; ui.tsx:181 default value; at least 43 calls without their own label
- Harm: The label promises an experiment. Guess: careful readers look for a control that is not there.
- Known: new; release 1 added the optional label but kept the old default.

### adv-11 [sev 2] Training labs: CLIP, GNN chapter 3, RL chapter 3, Word2Vec, full Transformer; 390 and 1280
Before training, the reader sees a full-size chart with one dot, or no points at all in RL, on an axis such as 1,50-1,70, followed by «Данные графика · 1 точка» or «0 точек». On a phone this empty frame takes about a third of the screen.
- Evidence: shots/frontiers-390-02.jpg, word2vec-1280-01.jpg; advanced-lessons/gnn2-390-02.jpg, rl2-390-02.jpg
- Harm: The largest thing in the lab says nothing and pushes the next result down. The reader is not told that a button will fill it.
- Known: new

### adv-12 [sev 2] #advanced LoRA, #frontiers CLIP, #word2vec; 390
Tables are cut at the right edge without any sign that they scroll: «Текст → карти», «Кр», «-0,». LoRA has five tables 584 px wide in a 318 px window. Numbers have four to six decimals: 71 such numbers on Word2Vec and 68 in the first advanced experiment.
- Evidence: terms.mjs output (word2vec-table 318/479, token-lab-table 318/584 ×5, frontier-table 318/555); shots/frontiers-390-02.jpg
- Harm: Phone readers miss the column that holds the comparison.
- Known: new for these labs; the keyboard and screen-reader side of scrolling tables is already handled by TableScroll.

### adv-13 [sev 2] #transformer chapter 8 and all other long chapters; 390 and 1280
«Обучение и выбор токена» is 15.7 screens at 390 and 10.8 at 1280, with eight cards. No chapter of the ten pages has the sticky «В этом уроке» row that the basic lessons have. After scrolling, nothing shows the chapter or the part.
- Evidence: w390.log (H13244), w1280.log (H9683); LessonOutline is used only in Experiments.tsx, FirstSteps.tsx and Foundations.tsx
- Harm: Readers of the longest chapters cannot jump back to the experiment or the question.
- Known: visual-01 asked for the outline in every long lesson; only the basic lessons and the missions got it.

### adv-14 [sev 1] #architectures, #frontiers CLIP, #advanced LoRA; 1280
Two cards that stand side by side start at different heights: the left one is 14 px lower.
- Evidence: measured tops [14,0]; computed margin-top 14px on the panel with class «controls», 0 on its neighbour (styles.css:2); shots/architectures-1280-02.jpg
- Harm: Looks like a mistake on the first lab of three pages. Cosmetic.
- Known: new

## Proposals
### advanced-lessons-P1. Compact film block: video and its steps side by side, so the lab comes one screen earlier [M, obvious] solves adv-01, adv-05
Before: a full-width video, an empty area, five big step buttons in rows, four closed rows, three buttons: 1229 px at 1280 and 1250 px at 390 on #gnn. After, step A (layout only): from 900 px up the video takes about 60% of the width and the five steps stand to its right; on a phone the steps become one row that scrolls sideways; the caption area takes no room until the film is first started. Measured in a prototype: 902 px and 815 px (the phone figure used a 16:9 video; 4:3, which leaves more room for the player buttons, adds about 60 px). Step B (owner decision): the closed rows «Условия примера», «Текст и числа», «Новый случай», «Помощь с видео» and the apply/restore buttons go into one row «Ещё о ролике». Measured: 533 px and 536 px. The first control is then 1.0-1.1 screens below the heading at 1280 on RL, GNN and VAE (1.5 on CLIP and Transformer chapter 2). At 390 it is 1.2-1.4 screens on RL, GNN and VAE, 1.9 on CLIP, 2.1 on Transformer chapter 2. Pictures of step B: advanced-lessons/p2-rl-1280-01.jpg and p2-frontiers-390-01.jpg.
- Files: 2 files for step A: src/LessonAnimation.tsx (caption collapsed until first play), src/backprop-animation.css. Step B also moves blocks in LessonAnimation.tsx and touches tests/film-panel.test.ts and tests/transformer-openings.test.ts. The same block serves the basic lessons too.
- Check: At 1280, 820 and 390 on #rl, #frontiers and #transformer chapter 2: measure block height and heading-to-first-control distance against the numbers above. Play one film: the page moves at most once, at the start. The pause question, the end panel and the failed-video state still work.
- Risk: Step B hides the new case and the restore button more deeply. The first study wanted both easy to reach, so ask the owner. Tests pin the block order. The text version must stay reachable in one or two clicks.

### advanced-lessons-P2. One «Дальше» at the end of a chapter: the next chapter is the main button, the next lesson is a quiet link [S, obvious] solves adv-02
Before: outlined «Дальше: Одно сообщение →», then a card with a filled «RL: учиться действовать →» under «Следующий раздел». After, chapters 1 to N−1: one filled button «Дальше: Одно сообщение · 2 из 5 →», a plain «← …» beside it, and the lesson card below with a text link «Следующий урок: RL: учиться действовать». Last chapter: no inactive «Следующий раздел →»; the lesson card gets the filled button. Transformer names its next chapter like the others. The word «Следующий раздел» in the card becomes «Следующий урок». All widths.
- Files: src/App.tsx (label), src/landing.css (quiet style while the open course still has chapters, by a data attribute and :has), the 7 course files with chapter buttons, or only ChapterShell if the next proposal is built first; tests/app-navigation.test.ts pins the old label.
- Check: Walk #gnn from chapter 1 using only the filled button: it must pass chapters 2, 3, 4, 5 and then open #rl. Repeat with a stored route. Same on #transformer at 390.
- Risk: With a stored route the card says «Следующий шаг маршрута»; its label must stay, and only its strength changes.

### advanced-lessons-P3. One ChapterShell component for the eight courses with chapters [L, obvious] solves adv-07, adv-08, adv-13
Before: four versions of picker, heading and navigation, in three looks. After: the same picker, the same «Раздел 3 из 8» line, the same spacing and the same navigation on #transformer #advanced #frontiers #vae #gan #diffusion #gnn #rl. Current tab: filled dark. Chapters opened in this visit: a small dot in the tab and « · открыт» in the phone list, taken from the existing `visited` state and described as opened, never as done. List instead of tabs below 640 px everywhere. The diffusion «Расписание модели» select moves from above the heading into the labs. Second step: the existing sticky «В этом уроке» row (Объяснение, Ролик, Опыт, Проверка) for chapters longer than 8 phone screens, first Transformer 8 and advanced 1.
- Files: New src/ChapterShell.tsx and one style block in advanced-architectures.css; 7 course files use it (VAECourse, GANCourse, DiffusionCourse, GNNCourse, RLCourse, TransformerCourse, and AdvancedArchitecturesCourse with FrontierCourse, which are near copies: 8 files); remove the picker, heading and navigation rules from transformer-course.css, vae-gan.css, gnn-rl.css, diffusion-course.css.
- Check: Pictures of all eight pages at 1280, 820 and 390: picker, heading and end look the same. Every ?topic= address opens the same chapter as before; Back, reload and «Продолжить» work. After opening chapters 1-3, exactly three tabs carry the mark.
- Risk: Largest change of this list. Routing and focus live in useCourseSection and must stay untouched. Do it course by course with old and new addresses compared.

### advanced-lessons-P4. Pickers of «Вокруг Transformer» and «Свежие идеи» say what is inside, and the first page opens on an easier experiment [M, obvious] solves adv-03, adv-04
Before: 10 and 16 buttons with names such as «MLA» and «KAN». After: each entry shows the name and its existing subtitle: «MoE — маршрутизация к экспертам», «KAN — обучить функции на связях», in three columns at 1280, two at 820. When an address already names an experiment, the list is folded into one row «Опыт 6 из 16: DPO · Все опыты». The phone list shows «6. DPO — обучиться по парам предпочтений». #advanced without a topic opens BPE (8.5 phone screens, letters and pairs) instead of «Полный Transformer» (13.4 screens); the order and numbers of experiments do not change. In «Полный Transformer» the block «Forward и backward следующего учебного примера» starts closed, and the paragraph «Первый опыт: …», which repeats «Сначала», is removed.
- Files: src/AdvancedArchitecturesCourse.tsx (also useCourseSection('advanced', 1)), src/FrontierCourse.tsx, src/advanced-architectures.css, src/TinyTransformerLab.tsx: 4 files
- Check: At 1280, 820 and 390 every one of the 26 entries shows its subtitle without a click. #advanced opens BPE; #advanced with the topic of experiment 1 still opens experiment 1. Read the 26 lines aloud: each has a Russian word that says what happens.
- Risk: Links and the route step that expect plain #advanced to mean experiment 1 must be searched first. The subtitles «латентный KV-cache» and «точный online softmax» stay unclear and need a rewrite.

### advanced-lessons-P5. Move the first action from the opening to the place just above the lab [S, noticeable] solves adv-05
Before: «Сначала. Нажмите «+50 SGD»…» in the opening, more than two phone screens above that button. After: the opening keeps why, example and «Пригодится». The «Сначала» sentence stands at the bottom edge of the film block, next to the jump button: «Сначала нажмите «+50 SGD» и посмотрите… [К опыту ↓]». The jump button gets one text in all films shown here: «К опыту ↓» instead of four («К лаборатории ↓», «Перейти к лаборатории», «Перейти к своему опыту», «Проверить свои числа…»). 26 chapters, all widths.
- Files: src/ChapterOpening.tsx, src/LessonAnimation.tsx (reads the sentence from a small React context), src/AdvancedArchitecturesCourse.tsx, src/FrontierCourse.tsx: 4 files. The fixed jump text is set in LessonAnimation, so film files stay unchanged.
- Check: In all 26 chapters at 390: the distance from the sentence to the named control is under one screen, or the button beside it lands on the lab. tests/chapter-openings.test.ts still finds the control names.
- Risk: In a few chapters the lab starts with a long paragraph, so the control can still be below the fold; the button covers that.

### advanced-lessons-P6. A chart without data becomes one line that says how to fill it [S, obvious] solves adv-11
Before: a 300-400 px empty frame with one dot. After: while every series has at most one point, the chart area is one short panel: «Кривая появится после обучения. Сейчас: 0,58621». After the first training steps the normal chart appears in the same place. All training labs, all widths.
- Files: src/ui.tsx (Chart), src/chart-data.css: 2 files. Labs opt in with one property (for example, on their loss charts), so charts that show a single point on purpose stay as they are.
- Check: Open CLIP, GNN chapter 3, RL chapter 3, Word2Vec and full Transformer at 390: one line before training, a curve after one click, and the clicked button stays in place on the screen.
- Risk: The page grows when the chart appears. The chart stands below the buttons at 390, so the button itself should not move; check at 1280, where the cards stand side by side.

### advanced-lessons-P7. Word2Vec and «CNN и RNN» get the same kind of opening as Transformer [M, obvious] solves adv-06
Word2Vec before: terms Skip-gram and CBOW in the second sentence, then four selects. After: «Слова с похожими соседями часто похожи по роли: «кот ест корм», «пёс ест корм». Word2Vec двигает числа слова так, чтобы по нему угадывались соседи. Пример. В «кот ест корм» с окном 1 четыре пары: кот → ест, ест → кот, ест → корм, корм → ест. Восемь таких предложений дают 32 пары». The terms Skip-gram and CBOW move to the select where they are chosen. The selects for loss, corpus and window go into a closed «Другие настройки»; the direction select stays. #architectures before: second title plus four paragraphs of notes. After: the second title is removed, the note «Состояния опытов сохраняются…» and the line «Вычисляется… Граница…» move into the existing closed table «Что реализовано…» at the bottom, and the tab Transformer says «Transformer: коротко». Both widths.
- Files: src/Word2vecLab.tsx, src/word2vec-lab.css, src/ArchitectureLesson.tsx, src/architectures.ts: 4 files
- Check: At 390 the first screen of both pages has no unexplained term. The count of 32 pairs equals the number shown in the lab. The ids and anchors on both pages still work; the heading target of ?topic= links on #architectures must move to the family name.
- Risk: The heading of #architectures receives focus from chapter links, so it needs a replacement, not only removal. New texts: no learner has seen them.

### advanced-lessons-P8. Add the line «Главное» to the 25 chapters of VAE, GAN, Diffusion, GNN and RL [M, noticeable] solves adv-09
Before: question, then code practice. After: one sentence between them, in the same form as in Transformer, for example in GNN chapter 2: «Главное. Узел складывает свои числа с числами соседей; рисунок графа на это не влияет». Placed after the closing question, so it gives no answer away. Both widths.
- Files: New src/courseMain.ts with 25 sentences; ChapterShell shows it, or 5 course files if the shell is not built
- Check: Every one of the 25 chapters has exactly one such line, in plain words and under 30 words; a second reader compares each with what the lab shows.
- Risk: 25 new claims about the material need a fact check against the labs.

### advanced-lessons-P9. Wide tables on a phone show that they continue [S, noticeable] solves adv-12
Before: the last column is cut in the middle of a word. After: a soft shadow on the cut side while more columns are hidden, and the first column stays in place while scrolling. At 390, in LoRA, CLIP, Word2Vec, quantization and other labs that use the shared scroll container.
- Files: src/ui.tsx (TableScroll adds one shared class), src/styles.css: 2 files. First check which labs still use their own container.
- Check: At 390 on LoRA, CLIP and Word2Vec: the shadow is visible at the right edge, disappears at the end of the table, and the row name stays readable while scrolling. No page moves sideways.
- Risk: A sticky first column takes up to a third of a 318 px window; skip it for tables with a long first column. Fewer decimals would help more, but tests compare printed numbers.

### advanced-lessons-P10. Two small shared fixes: an honest question label and level cards [S, noticeable] solves adv-10, adv-14
Before: «ПРЕДСКАЖИ → ИЗМЕНИ → ПРОВЕРЬ» over a plain quiz, and the left lab card 14 px lower than the right one. After: «ПРОВЕРЬТЕ СЕБЯ» on all closing questions, and both cards start on one line. At least 43 questions in 10 files; paired cards on #architectures, #advanced and #frontiers at 1280.
- Files: src/ui.tsx (default label), src/styles.css (no top margin for .controls inside .lab-grid), tests/film-panel.test.ts line 23, which mentions the old label
- Check: Search the built pages: the old label remains only where the reader really predicts and changes something (TransformerHeadLab). The tops of paired cards are equal on the three pages at 1280.
- Risk: Low.

## Not checked
- Learners: nobody was observed. Statements about what readers do or feel are guesses.
- Films were not watched to the end. One film was started for 3.4 s; block heights are for the state before playing. The pause question, end panel and failed video were not tested with the prototype.
- Labs were looked at and measured, but not worked through: no training button, slider or closing question was used in these ten pages.
- Read as pictures: first screens and selected parts of all pages except the first screen of #gan at 390; full height at 390 only for Transformer chapter 2 (four slices). The other chapters were measured by script, not read in full.
- Keyboard walk, screen reader, 320 px, real phone, Safari, Firefox, dark or high-contrast settings.
- Tab wrapping was measured at 1280, 820, 640 and 610 px, but not looked at in pictures below 1280.
- The next-step card with a stored route: known from code and the earlier acceptance notes only.
- The share of Latin words and the count of long numbers cover the first chapter of each page plus LoRA. The word count includes names such as RustML and unit letters of two or more characters.
- Step A of the film block was measured only on #gnn; step B on #gnn, #rl, #vae, #frontiers and Transformer chapter 2.
- Whether plain links to #advanced elsewhere in the site rely on experiment 1 being open.
