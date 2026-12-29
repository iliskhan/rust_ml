# novice

Pictures and measurements: <scratch>/ux2/novice/.

1. The mission texts are good, but the way in is long. At 390x844 the first thing a beginner can answer stands 3.4 screens down on #start and 4.2 screens down in #neuron.
2. The interface hardly reacts. Inside cards, right and wrong verdicts have exactly the same colour and no mark. Finishing a mission shows no visible progress. Most sliders change only a line of text.
3. The home page speaks to people who already know the subject. The phone's first screen has no picture and names no reader or duration. Its first link, «градиент», opens a formula with ∇ and η.

Most visible fixes: compact #start head, verdict boxes, an integer demo on the home page.

## Keep
- The mission wording: short sentences, whole numbers, and a new word named only after its example (вклад, настройка, вход). In missions 1-4 I met no term used before it was explained.
- Wrong-answer messages that name the likely mistake. 7 in mission 1 gives «Это число предметов. А спрашивают баллы…»; 11 in mission 4 gives «Правило не «прибавить 5», а «по 5 за каждый жетон»».
- «Пока не знаю» as an equal answer, and honest results («Верно. Ты решил это сам, с первой попытки.» / «Это решение с подсказкой.»).
- The table in #neuron that maps mission words to neuron words (сколько штук → вход → x₁). It is the right bridge; only the material around it is too long.
- The action task in #neuron: a bar at the bottom of the phone keeps the task and the check in view, and its verdicts are brown or green and name z and a.
- The calm look: cream background, dark green, one sticky row of steps. No page errors in any of my runs.

## Observations
### N01 [sev 3] #start, 390x844, 360x640, 1280x800
After «С нуля» the reader sees two paragraphs, then nine mission cards of about 76 px each on the phone. At 390 the mission heading stands at 1445 px and the first control at 2837 px. No mission content is on the first screen at any of the three widths.
- Evidence: First radio button: 2837 px at 390 (3.4 screens), 3051 px at 360x640 (4.8 screens), 2034 px at 1280x800 (2.5 screens). About 300 words come before it. First number field at 390: 3590 px. Pictures: <scratch>/ux2/novice/m390-start-full-01.jpg, <scratch>/ux2/novice/d-start-1.jpg
- Harm: A beginner who pressed the button for beginners gets a contents page first. Guess: some leave before the first basket.
- Known: New as a measurement. The list of nine cards came with releases 2 and 3.

### N02 [sev 3] Every verdict inside a .panel card. Checked on #start, #neuron, #loss, #network, #refresh, #gan, #transformer
Right and wrong answers look the same: the same grey-green bold text, no mark, no box. In the missions the wrong message often does not say that it is wrong («Это число предметов…»). When only the total is wrong, no field is marked.
- Evidence: Computed colour is rgb(69, 91, 67) for both feedback-correct and feedback-retry inside .panel. Outside .panel they are green rgb(34, 100, 63) and brown rgb(137, 82, 31). Cause: `.panel p` at src/styles.css:52 is more specific than `.feedback-*` at src/styles.css:2. Partly wrong answer 15, 6, 20: aria-invalid stays empty on all fields. Pictures: <scratch>/ux2/novice/s-b.jpg, <scratch>/ux2/novice/e4-partwrong.jpg
- Harm: The reader has to read a paragraph to learn whether the answer was right. Success brings no visible reward.
- Known: New. I found no mention of it in the first study. The October research, section 6, asks for separate success and error colours.

### N03 [sev 3] #map, first screen, 390 and 360
The first screen says «От первого нейрона до внимания», «Связать части в одну систему», «Нейросеть становится понятнее, когда числа можно менять». The word «учебник» is not there, nor who it is for, nor how long it takes. There is no picture and no number to change. The first link in the text is «градиент».
- Evidence: The card with numbers is display:none on phones (src/styles.css:135 and 137). «градиент» opens a page with «L=½(x²+8y²)», «η=0,1 шаг −η∇L». I saw no time estimate on #map, #start or #neuron, and a search for «минут» in the page sources found none. Pictures: <scratch>/ux2/novice/m390-map-1.jpg, <scratch>/ux2/novice/m390-gradient.jpg
- Harm: A careful adult cannot answer «что это, для меня ли это, сколько займёт». Guess: a tap on the only link in the text confirms the fear that it is too hard.
- Known: Partly known. The first study added the entry buttons (path-07, return-02) but kept the hero text. The October research, section 4, asked for a demo with positive whole numbers here; it is not built.

### N04 [sev 3] #neuron after the missions, 390, 360, 1280
Before the first slider the reader meets four different neurons: the basket (2, 3 | 2, 1 | 1), the intro and film (1, 2 | 1, −1), the prediction (3, 1 | 1, −2) and the action task (2, 1 | −1, 1). The lab then starts with a fifth (1, 2 | 0,8, −0,4 | 0,5). The first question uses «x = [3; 1]» and «выход a»; the greeting table explains neither the brackets nor the letter a.
- Evidence: At 390 the open greeting is 1274 px tall. The first question stands at 3540 px (4.2 screens) and the first slider at 4591 px (5.4 screens). At 360x640 they stand 5.8 and 7.4 screens down, at 1280x800 3.8 and 5.0. Pictures: <scratch>/ux2/novice/s-e.jpg, <scratch>/ux2/novice/s-f.jpg
- Harm: The basket is the one thing the learner knows, and it is dropped after one screen. Guess: this is the steepest step of the beginner route.
- Known: New as a chain. The greeting (novice-06) and the prediction (labs-films-02) were added separately.

### N05 [sev 3] #neuron, button «Поставить числа корзины в лабораторию ↓», 390
The button lands on a task that cannot be done with the basket numbers. The task itself says «С числами корзины из начала урока такого места нет: сначала поставьте вес w₁ = −2».
- Evidence: With the basket set, bias −2, 0 and 2 give a = 5, 7 and 9, so the output never reaches zero. Text at src/Foundations.tsx:118. Picture: <scratch>/ux2/novice/n1-basket.jpg
- Harm: The first own action in the first real lesson begins with an instruction that does not work for that reader.
- Known: The sentence was added in the first study as an honest warning, and tests/base-predictions.test.ts:95 pins it. The mismatch itself stayed.

### N06 [sev 3] #start, end of every mission, 390
Two dark filled buttons follow each other: «Следующая миссия: «Поменять правило» →» and, in the next card, «Следующий раздел / Нейрон и слои →».
- Evidence: The gap between the two buttons is 117 px in mission 1. Picture: <scratch>/ux2/novice/m390-p08-m1-summary.jpg
- Harm: After mission 1 a beginner can jump straight to weights and ReLU and skip seven missions. Guess: the second button reads as the bigger step forward.
- Known: A side effect of visual-10, the next-step card at the end of a lesson.

### N07 [sev 2] #start, moving from mission to mission, 390 and 1280
The next-mission button scrolls to the new heading, below the list. The changed state in the list is above the window. The only progress on the screen is the small grey line «Миссия 2 из 8 · шаг 1 из 4». After four missions, those I finished with «Показать решение» read «открыта», the same as a mission I had only just opened.
- Evidence: Scroll position 1365 px; the list starts at 678 px and ends above that. Pictures: <scratch>/ux2/novice/m390-p09-m2-top.jpg, <scratch>/ux2/novice/m390-p31-list-after.jpg
- Harm: Ten minutes of work leave no visible trace, so motivation has nothing to hold on to.
- Known: The honest states are a decision of novice-08 and are right. That they stay out of sight is new.

### N08 [sev 2] #start, step «Прогноз и опыт», missions 1, 2 and 4
«Опыт» is mostly text. In mission 1 the new basket is described in words only, without the shapes used in the example. In missions 2 and 4 the slider changes one sentence, while the drawn fruits and tokens do not change.
- Evidence: The slider view returns only a string at src/firstStepsMissions.ts:147 (mission 2), :266 (mission 4) and :315 (mission 5). The Picture component can already draw them. Picture: <scratch>/ux2/novice/f1-slider.jpg
- Harm: The site promises that things become clear when numbers can be changed, but here the reader cannot see what changed.
- Known: New.

### N09 [sev 2] #start, all missions, 390
All four steps are open at once, so the summary stands on the page before the reader has answered anything. One mission is a page of its own under the 1445 px head.
- Evidence: The four steps together: 3102 px in mission 1, 4481 px in mission 7. The project page already hides «Новый случай» and «Итог» until the prediction (the `closed` rule in MissionBody, src/FirstSteps.tsx).
- Harm: Guess: a long scroll of ready text invites reading instead of trying, and hides that a mission is only four short steps.
- Known: New for the missions. The project got the rule in release 3.

### N10 [sev 2] #map below the entry buttons, 390 and 1280
The rest of the home page is for people who know the subject: «Фиксированный seed, реальный обратный проход», «проверка производной конечной разностью», «ViT, MoE, SSM, U-Net и DiT», and a note about TypeScript and an unfinished Rust API. The learning-cycle block opens on «взвешенная сумма, затем активация».
- Evidence: The page is 2889 px tall at 390. All entry buttons end by about 740 px. Pictures: <scratch>/ux2/novice/d1280-map-2.jpg, <scratch>/ux2/novice/m390-map-2.jpg
- Harm: A beginner who scrolls to learn more about the site gets about 20 unexplained words.
- Known: evidence-07 and path-07 changed this block; the four cards «Выберите глубину исследования» stayed.

### N11 [sev 2] #map for a returning beginner, 390
«С нуля» stays the only dark button. «Продолжить» stands third and says «Последний открытый раздел: Первые шаги», without the mission.
- Evidence: Picture: <scratch>/ux2/novice/e5-return-map.jpg
- Harm: The strongest button tells a reader who has done missions to start again, and nothing shows how far they got.
- Known: return-02 added the button. The October research, section 4, wanted it as the main action with the concrete place.

### N12 [sev 2] #start, «Новый случай», 390
Three help buttons stand one under another, and two of them are always grey. An opened hint appears below all three without a title. After «Показать решение» three untitled paragraphs follow each other, and the first two are the hints.
- Evidence: Pictures: <scratch>/ux2/novice/m390-p14-m2-case-solution.jpg, <scratch>/ux2/novice/m390-p06-m1-case-hint.jpg
- Harm: The reader looks for the new text and cannot tell a hint from the solution.
- Known: New. Release 3 only made the page scroll to the hint.

### N13 [sev 1] #start and #neuron, sticky row of steps, 390
The row does not fit: the last step of a mission is cut to «Ито», and in #neuron the third part is cut and «Итог» is out of sight.
- Evidence: Pictures: <scratch>/ux2/novice/s-a.jpg, <scratch>/ux2/novice/s-e.jpg
- Harm: The end of the mission is not visible as a goal.
- Known: The row is from visual-01 and scrolls sideways on purpose.

## Proposals
### novice-P1. Compact head of #start: the mission begins on the first screen [S, obvious] solves N01, N07
Before, at 390: two long paragraphs and nine cards, mission heading at 1445 px, first control at 2837 px. After: one line, «Восемь миссий и маленький проект. Нужно только складывать, вычитать и умножать целые числа. В каждой миссии четыре коротких шага.» Then one closed row, «Миссия 1 из 8 · решено 0 · все миссии», which opens the same list with the same states. The second paragraph moves inside that row. In a mock of mission 1 the heading moved to 444 px and the first control to 1836 px, 2.2 screens down. With the example table also folded it is 1607 px. The worked example is what remains, and it should stay first. The same layout applies at 1280.
- Files: 2 source files: src/FirstSteps.tsx, src/first-steps.css. Test texts: tests/first-steps-render.test.ts lines 34 and 111. The ids start-mission and m1-example stay. The count comes from the stored results.
- Check: Clean profile at 390x844, 360x640 and 1280x800: the mission heading and the first sentence of the example are on the first screen, and the first control of mission 1 is above 1900 px at 390. The list opens by keyboard and shows all nine entries. Mock picture: <scratch>/ux2/novice/g1-mock-details.jpg
- Risk: Mission titles are one tap further away. Open the list by itself when the address names no mission and some work is already stored, or leave it closed and test both.

### novice-P2. A verdict that looks like a verdict, on every page [S, obvious] solves N02
Before: right and wrong are the same grey-green sentence inside cards. After: a tinted box with a coloured left edge and a mark. Right: green, «✓». Wrong: brown, «↻». In the missions a wrong message begins with «Пока нет.», so the meaning does not depend on colour. The rule reaches all shared question blocks at once, because they already use the two class names.
- Files: src/styles.css (one rule with a selector stronger than `.panel p`) and the wrong branch of judge() in src/FirstSteps.tsx. 2 files. Tests that quote mission messages may need the new prefix.
- Check: In the browser compare the computed colours of both classes inside and outside .panel on #start, #neuron, #loss, #refresh and #gan: they must differ, with text contrast at least 4.5:1. Take one right and one wrong picture in greyscale and tell them apart.
- Risk: Quiet pages get louder. Keep the tint pale and use the box only for the two verdict classes, not for «Пока не знаю».

### novice-P3. Home page: a working number and three plain answers on the first screen [M, obvious] solves N03
Before: an abstract promise, the word «градиент», and no picture on the phone. After: subtitle «Интерактивный учебник: как устроены и как учатся нейросети», then «Начать можно без алгебры и кода». The hero shows a small basket drawn with the mission shapes: 3 звезды and 2 ракушки по 4 балла. One slider, «Баллы за звезду», runs from 1 to 5, and the total changes at once (3 × 2 + 8 = 14). Under it: «Ты поменял число в правиле — изменился ответ. Нейросеть учится, подбирая такие числа.» The «С нуля» button gets «Восемь миссий, в каждой четыре коротких шага». The same block replaces the 0,8 / −0,4 card at 1280.
- Files: src/App.tsx (Overview), src/landing.css, src/lessonList.ts (hint of the map page), tests/landing.test.ts. Reuse Range from src/ui.tsx. 3 source files and 1 test.
- Check: At 390x844 and 360x640 the slider, the total and «С нуля» are all on the first screen. Moving the slider by touch and by arrow keys changes the shapes and the total. No unexplained term is left above the entry buttons.
- Risk: The numbers must differ from all mission baskets, otherwise the page gives away the prediction of mission 2; this basket does. Name minutes only after someone has timed real readers.

### novice-P4. #neuron starts from the reader's own basket and gives it a task that works [M, noticeable] solves N04, N05
Before: a 1274 px greeting, four different neurons before the first slider, and a button that leads to an impossible task. After: the greeting keeps the table and gets a fourth column, «Наша корзина» (2 и 3; 2 и 1; 1; 8). The two paragraphs under the table and the list «Что здесь новое» move into a closed line, «Что здесь новое». The button lands on a task for these numbers: «Ваша корзина даёт 8. Двигайте вес w₁ влево. При каком w₁ выход станет нулём?» The answer is −2: 2·(−2) + 3·1 + 1 = 0. The present task stays for readers who did not press the button. The prediction question says «входы 3 и 1, веса 1 и −2» instead of brackets, and adds «выход (его обозначают a)».
- Files: src/Foundations.tsx and tests/base-predictions.test.ts (lines 95 and 130 pin the present sentence and the target of the button). 1 source file and 1 test.
- Check: After a mission, open #neuron at 390: the greeting is under 700 px and the button leads to the new task. At w₁ = −1,9 the output is above zero, at w₁ = −2 it is 0. Without missions the page is unchanged except for the wording of the question.
- Risk: w₁ = −2 is the end of the slider, so a reader can hit it by accident; the question about the value still makes them read it. Film numbers stay untouched.

### novice-P5. Mission steps 3 and 4 open after the prediction, as in the project [S, noticeable] solves N09
Before: all four steps are open, and the summary can be read before any answer. After: «Новый случай» and «Итог» are one-line cards until the prediction («Сначала сделай прогноз. Можно выбрать «Пока не знаю».»), then they open. This rule already works on the project page. A mission with stored work stays open.
- Files: src/FirstSteps.tsx (the `closed` condition in MissionBody) and tests/first-steps-render.test.ts. 1 source file and 1 test.
- Check: Clean profile, missions 1 to 8: the summary text is not visible before the prediction, one tap on «Пока не знаю» and the check opens both steps, and the focus stays on the button. After a reload a started mission is open. A search result or link to a mission still lands on its heading.
- Risk: It adds a gate inside a mission. All missions and topics stay open, but the owner should confirm, because the first study left the steps open.

### novice-P6. One next step at the end of a mission, with visible progress [M, obvious] solves N06, N07
Before: two dark buttons 117 px apart and no sign that a mission is done. After: the summary ends with a strip of eight numbered marks and the project mark. Solved missions are filled, those with a shown solution have an outline and the words «разобрано с решением», the current one is ringed. Under it stands one dark button, «Следующая миссия». On #start the card below becomes a plain link, «Пропустить миссии: Нейрон и слои →».
- Files: src/FirstSteps.tsx, src/first-steps.css, src/App.tsx (the next-step card for the page start). 3 files. The strip reads the existing `result` and `shown` fields; the stored format stays. Keep the strings of missionLabel that tests/first-steps.test.ts pins, and derive the new words in the strip.
- Check: At 390 and 1280 only one filled button is visible at the end of missions 1 to 8. Solve mission 1 alone, mission 2 with a hint and mission 3 with the solution: the strip shows three different states with text for a screen reader, also after a reload.
- Risk: It can look like a rating. Keep plain words, no percent and no praise for only opening a page.

### novice-P7. The slider moves the picture [S, noticeable] solves N08
Before: in missions 2, 4 and 5 the slider changes one sentence. After: above the sentence stand the same shapes as in the example. In mission 2 every pear changes its number and the old one is crossed out. In mission 4 tokens are added and the stickers appear. In mission 5 the bonus tag changes. Mission 1 shows the new basket as shapes above the question.
- Files: src/firstStepsMissions.ts only (the `view` functions of missions 2, 4 and 5, and a picture above the question of mission 1). Mission 1 also needs `intro` in src/FirstSteps.tsx to accept a picture. 2 files at most. The Picture component and its styles exist. No text or number changes.
- Check: At 390 move each slider from end to end: picture, sentence and total agree at every value, the picture and the slider are on the screen together, and the picture's text description names the current values.
- Risk: Shapes can wrap to several rows at large values. Check mission 4 at its largest input on 360 px.

### novice-P8. «Продолжить» goes first and names the mission [S, noticeable] solves N11
Before: a returning reader sees a dark «С нуля» and, third, «Последний открытый раздел: Первые шаги». After: when a place is stored, the first dark button is «Продолжить: миссия 3 из 8, «Найти скрытое число»», or the lesson title for other pages. «С нуля» becomes the second, light button.
- Files: src/App.tsx (Overview), src/landing.css (the dark style follows a class instead of the first child), tests/landing.test.ts (pins order and text). 2 source files and 1 test.
- Check: Open mission 3, go to the home page: the first button names mission 3 and opens it. With a clean profile, blocked storage or a broken stored value, «С нуля» is first and dark as now.
- Risk: A reader who opened an advanced page by accident gets it as the main button. «С нуля» stays next to it.

### novice-P9. Remove the expert cards from the home page [S, noticeable] solves N10
Before: the page ends with «Выберите глубину исследования», four cards with seed, XOR, ViT, MoE and DiT, and a note about TypeScript and an unfinished Rust API. After: the four cards go, because the same pages are in the section list and in «Все маршруты и карта тем». The note moves to «О проекте». The learning-cycle block stays and opens on «Данные», the first block.
- Files: src/App.tsx (Overview; the note goes into Sources in the same file), plus the unused rules in src/*.css. 1 to 2 files. Check tests/landing.test.ts and tests/content-links.test.ts for the removed links.
- Check: At 390 the home page is clearly shorter than 2889 px. Every page that the four cards opened can still be reached from the section list and from #curriculum.
- Risk: An experienced reader loses a shortcut on the home page; «Одна тема» and the section list cover it.

### novice-P10. One help button instead of three [S, noticeable] solves N12
Before: three stacked buttons, two of them grey, and untitled text below. After: one button with the next kind of help, «Подсказка 1 из 2», then «Подсказка 2 из 2», then «Показать решение». Opened texts stand above the button, each with its title in bold.
- Files: src/FirstSteps.tsx (NewCase), src/first-steps.css, tests/first-steps-render.test.ts. 2 source files and 1 test. The stored count of hints stays.
- Check: At 390 open both hints and the solution by touch and by keyboard: the new text is in view each time, the focus stays on the button until the solution, and after a reload the same helps are open.
- Risk: A fast double tap could open two hints. Keep the present guard that ignores the second click of a double click.

## Not checked
- No real learner was watched. All statements about what a beginner feels or does are guesses and are marked so.
- Missions 2 to 4 were played only at 390x844. At 360x640 and 1280x800 I measured positions on #start and #neuron and looked at some screens, but did not replay the missions.
- In mission 4 the first wrong try was only an unfinished form. I repeated it with 11 and a wrong choice, in a separate run.
- Missions 5 to 8 and the project were only measured (height, words, fields), not played.
- In #neuron I answered the prediction and completed the action task at 390. I did not play the film, answer its new case or do the code practice.
- Clicks and typing were sent by script. Real touch, the phone keyboard covering the fields, and screen readers were not tested.
- The verdict colours were compared by computed style on seven pages with test paragraphs, and seen in real answers on #start and #neuron only.
- The compact head of #start is a mock made in the browser for measuring. Its state «решено 0 из 8» was typed in by me. The home page demo and the other proposals were not mocked.
- I read sections 4 to 8 of the October research only in part.
- How long the missions really take is unknown.
