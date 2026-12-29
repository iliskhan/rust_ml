# access-speed

1. The basics are strong: focus stayed visible on six pages, all 21 pages fit 320 px, and no enabled visible text fails contrast. More polish here would be invisible.
2. The visible weakness is labs on small or zoomed screens. With the slider centred, 16 of 45 sliders change only off-screen things at 390x844; at 640x400 (200% zoom) it is 26 of 45. Screen readers get no result either. One shared result line fixes both.
3. While a lesson loads, readers see «Следующий раздел» as the only filled button; then it jumps away (layout shift 0.22-0.58, guideline 0.1). If the main script fails, the page stays blank.

No tested task is blocked, except by that script failure.

## Keep
- Keyboard: on #map, #start, #neuron, #network, #practice and #transformer at 1280x800 no Tab stop was hidden or trapped. Page controls show a 3 px outline; the film player's inner buttons use the browser's own ring. Tab leaves the code editor, and Escape in search returns to the «Поиск» button.
- Reflow: 21 pages at 320 px, also with enlarged text spacing, show no sideways scroll and no clipped text. A 200% root font on 9 pages at 390 and 1280 px also fits.
- Contrast: at 1280 and 390 px every visible enabled text on 21 pages passes 4.5:1 (3:1 for large text). In Chrome's forced high-contrast mode #neuron and #network stay readable and the selected step keeps an outline.
- Failure handling: with storage denied, 10 pages open without errors. A blocked lesson file shows «Не удалось открыть раздел» with a reload button, and the next lesson still opens. No script exceptions on 21 pages with all details opened.
- Slider plus exact number field in one shared component. The four sliders I profiled answer in 24-104 ms with the processor slowed 4x, so no speed work is needed there.
- Spoken feedback after a check: mission messages, hints, prediction results and task starts sit in live regions, and «Открыть практику» moves focus to «Практика открыта.». Films are light (largest file 344 KB) and never start by themselves.

## Observations
### AS-01 [sev 3] #neuron, #architectures, #gnn, #rl, #frontiers, #network, #advanced at 390x844; also #loss, #backprop, #diffusion at 640x400 (equals 1280x800 at 200% zoom)
With a slider centred on the screen, moving it often changes nothing visible except its own number. 53 sliders tested; 8 are settings that act only on the next run. Of the other 45, the effect is only off-screen for 16 at 390x844 and 26 at 640x400. Examples at 390: «Вход x₁» in #neuron, nearest change 488 px below; «Вероятность скольжения» in #rl, 418 px below; «C: признак x1» in #gnn, 485 px above.
- Evidence: Script <scratch>/ux2/access-speed/effect.mjs; pictures m1.jpg and m2.jpg in the same folder. In 2 of the cases at each size (neurons per layer in #network) the changed parts were next to the slider but outside the window, so the page may have moved; I did not trace that.
- Harm: SLOWS. Phone readers and people who zoom move a control and see no consequence, which is the point of the lab. That they give up or miss the idea is a guess.
- Known: labs-films-03: the result line «Сейчас» exists only in #neuron, below the last control. The sticky version was deferred because it needed observation lab by lab; this measurement supplies that list.

### AS-02 [sev 3] #neuron, #loss, #backprop, #optimizers, #network, #vae, #gnn, #rl, #diffusion at 1280
After a key press on 12 sliders no live region changed. The number badge is deliberately aria-live="off", and the computed result is plain text.
- Evidence: <scratch>/ux2/access-speed/ax.mjs: 0 live updates in 12 of 12 cases; src/ui.tsx:32
- Harm: SLOWS. A screen reader user hears the slider value but not what it did, and must search the page after every step. Derived from the accessibility tree; no screen reader was run.
- Known: new

### AS-03 [sev 3] every page except #map among the 8 measured, 390
While the lesson file loads, a short placeholder stands above the next-section card and the footer. Then the content arrives and pushes both away. Layout shift: #neuron 0.583, #network 0.356, #start, #transformer and #curriculum 0.341, #frontiers 0.319, #practice 0.217, #map 0.
- Evidence: <scratch>/ux2/access-speed/speed.mjs; the moved elements are FOOTER and NAV.lesson-next. The value was identical in 4 of 4 runs for #neuron, #network and #practice; one run for the others. Placeholder: src/App.tsx:178
- Harm: SLOWS. The page jumps under the eyes and finger of everyone on a slow connection. The guideline limit is 0.1.
- Known: new; the first study did not measure loading

### AS-04 [sev 3] #neuron while loading, 390, slow 4G profile
The first readable screen says «Загружаем раздел «Нейрон и слои»…» and directly below shows «Следующий раздел» with «Функции потерь →» as the only filled button, then seven lines about storage.
- Evidence: <scratch>/ux2/access-speed/load-neuron-2000.jpg
- Harm: SLOWS. The page offers to leave the lesson before it has shown it. A mistaken tap on a button that is about to move is likely; this is a guess.
- Known: new; side effect of the next-step card from visual-10

### AS-05 [sev 3] any address, all widths; tested on #neuron at 390
Before the main script (146 KB compressed) runs, the page has no text at all. If that script does not arrive, it stays empty: no title, no message, no reload button. The noscript text does not help, because scripts are enabled.
- Evidence: load2.mjs, case nojs: body text is empty; at 1.0 s of a slow load the text is also empty. Slow 4G with processor 4x slower, 3 runs: first text 1.5-2.4 s, first control in the lesson 2.2-3.8 s. The computer was shared with other tests, so times are approximate.
- Harm: BLOCKS when the script fails; otherwise a blank wait of about 1.5-2 s. How often the script fails is unknown.
- Known: new; the first study tested only a failed lesson file, which is handled well

### AS-06 [sev 2] #neuron, #loss, #backprop, #optimizers, #network, #sources; all widths
Headings jump from level 1 to level 3, and the parts of a lesson have the same level as the panels inside them. #neuron has 17 level-3 headings and no level 2; #network has 18 of level 3 and 11 of level 4. The later courses do use level 2.
- Evidence: <scratch>/ux2/access-speed/audit-1280.txt; src/Foundations.tsx:90,152,173,221,277,376,460; src/Experiments.tsx:177,212
- Harm: FORMAL for sighted readers. For screen reader users «Часть 2» is lost in a flat list of 17 headings.
- Known: lessons-basic-06, deferred as a broad sweep. For the parts alone it is only two files.

### AS-07 [sev 2] #neuron (3 cards), #network (5 cards), #backprop (2 cards); all widths
Every closed practice card has the same heading «Практика кодом — по желанию», the same sentence and the same button «Открыть практику». Nothing says which topic it covers.
- Evidence: Accessibility tree: «Открыть практику» x3 on #neuron and x5 on #network; src/practice/PracticeCloudProvider.tsx:241-243
- Harm: SLOWS. In a list of buttons or headings the cards cannot be told apart. Sighted readers must infer the topic from the place on the page.
- Known: new; the closed card came with release 1

### AS-08 [sev 2] #network, «Обучите маленькую сеть», 1280
After «100 шагов» the live region says only «Обучение XOR на паузе. Итоговый шаг: 101.». The outcome line «Шаг … · BCE … · верных классов …» is not announced.
- Evidence: pics.mjs output for «Один шаг» and «100 шагов»; src/Experiments.tsx:196
- Harm: SLOWS a screen reader user: the step count is spoken, the loss and the number of correct classes are not.
- Known: new

### AS-09 [sev 2] #network, decision map of the boundary lab, 390
The 34 selectable points («Точка V001: FP, цель 0, p 0,52») are 18x18 px on a phone and 24x24 px at 1280.
- Evidence: <scratch>/ux2/access-speed/audit-390.txt, field small
- Harm: SLOWS people with a tremor or large fingers. The 24 px rule has a spacing exception that I did not calculate.
- Known: new

### AS-10 [sev 2] all 21 pages, both widths
The edge of an ordinary button is 1.35-1.56:1 against its background (#c7d1c4 on #fffefa, #f7f8f2 or #eaf0df). Text fields already have a stronger edge above 3:1.
- Evidence: audit-1280.txt and audit-390.txt, section BORD: 258-259 buttons on white panels alone; src/styles.css:2
- Harm: FORMAL, because the button text itself passes. With low vision or in sunlight a button may look like plain bold text (guess).
- Known: new; visual-05 set button ranks but not edge strength

### AS-11 [sev 1] #network, 1280 and 390
The page holds 5,710 elements, 2,779 of them small rectangles of the decision maps; other pages have 439-1,801. During «Автообучение» with the processor slowed 4x the main thread is busy in pieces of 70-217 ms.
- Evidence: small.mjs and misc.mjs output
- Harm: On a weak phone a tap on «Пауза» may wait up to about 0.2 s (guess). Nothing froze in my test, so I propose no work.
- Known: new

### AS-12 [sev 1] entry file on every page; catalogue on #practice
The first file carries concept, curriculum and lesson data of about 41 KB compressed, out of 146 KB. #practice also downloads the whole exercise catalogue, 164 KB compressed, to show one exercise.
- Evidence: dist/assets/index-qS0L6cSP.js and all-catalog-CNdgdqqn.js; the texts of concepts.ts, advancedConcepts.ts and curriculum.ts were found in the entry file. Page totals: #map 153 KB, #neuron 317 KB, #network 370 KB, #practice 336 KB.
- Harm: FORMAL. Splitting the data would save about 0.2 s once at 1.6 Mbit/s. Not worth the risk now.
- Known: the packages expected a larger entry file from the search data; it is still there

### AS-13 [sev 1] 14 pages with a prediction or check button, both widths
Disabled buttons such as «Проверить на опыте» have text at 3.07:1, and «Вернуть мои настройки» in the later courses 2.68:1.
- Evidence: audit-1280.txt, section LOW, marked DISABLED
- Harm: FORMAL: disabled controls are exempt. In #neuron the sentence below the prediction button also explains the order.
- Known: new

## Proposals
### access-speed-P1. One «Сейчас» line that stays next to the slider and is read aloud [M, obvious] solves AS-01, AS-02
Before: at 390 px the reader moves «Вход x₁» and sees only 1 become 1,1; the output is 488 px lower. After: a one-line bar at the bottom of the controls panel stays in view while its sliders are on screen, for example «Сейчас: z = 0,58 → a = 0,58» in #neuron, the chosen action's value in #rl, and the new vector of C in #gnn. One shared component LiveResult shows the line at once and updates a hidden status text about 0.7 s after the last change, so a drag is spoken once. It replaces .neuron-live-result. When the task bar .action-check is open, the line goes inside that bar, so there is never a second bar. Keep it to one line and make it non-sticky below about 360 px of height.
- Files: Shared: src/ui.tsx, src/range-control.css, src/learning-ux.css, src/ActionExercise.tsx. Labs that pass their text: Foundations.tsx (neuron, loss, backprop), ArchitectureLesson.tsx, GNNCourse.tsx, RLCourse.tsx, RepresentationFrontierLabs.tsx, DiffusionCourse.tsx, BoundaryPlayground.tsx. 11 files.
- Check: Run effect.mjs again at 390x844 and 640x400. In the labs with a line, no slider may have only off-screen effects (today 16 and 26 of 45 on all pages). One arrow key gives exactly one status update; five quick presses also give one. Repeat the Tab walk: no focused control is hidden under the bar.
- Risk: The bar covers part of a low window, or competes with the sticky task check. Each lab needs a short true sentence; settings that act only on the next run should say so instead of showing a result.

### access-speed-P2. A calm loading screen: lesson outline instead of the next-lesson button [S, noticeable] solves AS-03, AS-04
Before: «Загружаем раздел…», directly below it a filled button to the next lesson and the storage note; then everything jumps. After: the title, «Загружаем раздел «…»…» and a quiet static outline of text lines and one panel that fills the window. The next-section card and the footer appear only after the lesson is there.
- Files: src/App.tsx (class lesson-loading on the Suspense placeholder, line 178), src/styles.css (min-height of one window for that class; hide .lesson-next and footer while the open lesson contains it). 2 files, all 21 pages.
- Check: speed.mjs at 390 with 1600 kbit/s: layout shift below 0.1 on the 8 measured pages (today up to 0.583). A picture taken during loading shows no «Следующий раздел». Return to an earlier lesson still restores the reading place.
- Risk: Low. #practice loads its panel in a second step, so it may need the same class there. When a lesson fails to load, the next-section card must be visible again.

### access-speed-P3. First screen inside index.html, with a way out when the script fails [S, noticeable] solves AS-05
Before: a blank page until 146 KB of script has arrived, and for ever if it fails. After: the name of the textbook and «Загружаем учебник…» appear with the HTML. After about 8 seconds a second line stands there: «Страница не открылась? Проверьте подключение и обновите её.» with a reload link. React removes this block when it starts.
- Files: index.html only: a small block inside #root and a few inline style lines. The message must be visible by default and hidden by a timed animation, because the reduced-motion rule in styles.css switches animations off.
- Check: load2.mjs, case nojs: the page shows the message instead of nothing, also with reduced motion. First text in speed.mjs comes earlier than today's 1.5-2.4 s. After start the block is gone and screen readers find one main heading.
- Risk: Low. A short flash of the block on fast connections; use the same header colours so that it reads as the same page.

### access-speed-P4. Name the topic on every practice card [S, noticeable] solves AS-07
Before: three identical cards «Практика кодом — по желанию» with «Открыть практику» in #neuron, five in #network. After: «Практика кодом — по желанию: скалярное произведение», and the button is announced with the same topic. The opening words stay, because the #neuron introduction quotes them.
- Files: src/practice/PracticeCloudProvider.tsx. Take the title from the curriculum data that is already in the first file. If a topic id has no title there, keep the present text; do not load the 164 KB catalogue for it.
- Check: In the accessibility tree of #neuron, #network and #backprop no two practice buttons have the same name. No catalogue request before the click. Card height at 320 px stays reasonable.
- Risk: Long topic names wrap on phones. I did not check that every practice topic id has a title in the curriculum data. Tests that search for the card heading may need an update.

### access-speed-P5. A stronger edge for ordinary buttons [S, noticeable] solves AS-10
Before: pale boxes with an edge of about 1.5:1, much weaker than the text fields beside them. After: the edge uses the existing field colour --field-border (#6f8267, about 4:1 on a panel by my calculation), so buttons and fields look like one family of controls on every page. Quiet text buttons and concept links stay without an edge.
- Files: src/styles.css, one border colour in the base button rule; then check the course styles that set their own edge colours (#c5d6d5, #dbd0e3, #b6c7ae). 1 file plus up to 3 small overrides.
- Check: audit.mjs, section BORD: no ordinary button below 3:1 on 21 pages at 1280 and 390. Look at #network and #curriculum, which have the most buttons.
- Risk: Pages with many buttons may look heavier. If so, use a lighter tone that still reaches 3:1. Coordinate with the visual-design area so that the rule is changed once.

### access-speed-P6. Real levels for the parts of the five basic lessons [S, hidden] solves AS-06
Before: a flat list of 17 level-3 headings in #neuron. After: «Часть 1», «Часть 2», «Часть 3» and «Итог урока» are level 2, and panels stay level 3 inside them. The look stays the same, because .lesson-part sets the size. In #sources the panel headings become level 2.
- Files: src/Foundations.tsx, src/Experiments.tsx, src/App.tsx (Sources). 3 files.
- Check: audit.mjs: the skips list is empty on 21 pages. Pictures of the five lessons before and after are the same apart from letter spacing. Links in «В этом уроке» still work.
- Risk: Low. Tests may look for h3. In #optimizers the headings are not named as parts, so choose there which ones are sections.

### access-speed-P7. Say the training outcome, not only the step number [S, hidden] solves AS-08
Before, spoken after «100 шагов»: «Обучение XOR на паузе. Итоговый шаг: 101.» After: the same sentence plus the loss and the number of correct classes that the visible line already shows. During «Автообучение» nothing extra is spoken until the pause.
- Files: src/Experiments.tsx (line 196). 1 file.
- Check: Repeat the announcement check from pics.mjs on #network: one message with loss and correct classes after a click, no stream of messages during automatic training.
- Risk: Low. A second sentence duplicates the visible line, so put it in the status text for screen readers only, or merge the two lines into one.

### access-speed-P8. Larger touch area for the points of the decision map [S, hidden] solves AS-09
Before: 18 px points on a phone. After: the points look the same but react within 24 px or more around the centre; where areas overlap, the nearest point wins.
- Files: The component that draws «Точка V001…» in the boundary lab, probably src/BoundaryPlayground.tsx or src/BoundaryDiagnostics.tsx; I did not trace which one.
- Check: audit.mjs at 390: the 34 point entries disappear from the small list. A tap 10 px beside a lone point selects it; a tap between two points selects the nearer one.
- Risk: Overlapping areas in dense clusters may select a neighbour. Test on the map with the most points.

## Not checked
- No real screen reader, phone, Safari or Firefox. Spoken results are derived from live regions and the accessibility tree in headless Chrome.
- Tab walk only on the six named pages at 1280x800; the other 15 pages and the inner chapters of the courses were not walked.
- Courses were opened on their first chapter only. Transformer chapters 2-8 and later chapters elsewhere were not measured for contrast, sliders or loading.
- Slider visibility: at most 8 sliders per page, so 8 of 15 on #network, always with the slider centred. A reader who scrolls differently sees more or less.
- Contrast of text inside closed details, in the search window, in concept pages, and in error and success states.
- Zoom was imitated by window width (320 and 640 px) and by a 200% root font, not by the browser's zoom command.
- High contrast: only Chrome's forced light variant, pictures viewed for #neuron and #network. A dark Windows contrast theme was not tried. The DevTools emulation gave a mixed black-and-white picture that I discarded as unreliable.
- Loading times come from a computer shared with other test browsers. Layout shift and transferred size are stable; seconds are approximate. The published host was not measured.
- Film playback, transfer size of a fully played film, captions and full screen; the film question interrupting playback.
- Where focus lands after changing a lesson: my script stopped before that step.
- Reduced motion: only #network, where no animation runs and automatic training still offers «Пауза».
- Signed-in state, cloud drafts and server checks. Nobody watched a real learner.
