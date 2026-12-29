# navigation

1. The reader's own position is the weakest part. No page says which sections were worked on, and a reload or «Продолжить» in the middle of #network drops the reader to the top (10,189 px lost at 390).
2. Home, #curriculum and the sidebar are three tables of contents that name the same lessons differently. Home should become the one contents page with «Продолжить» first, #curriculum a short ordered list, and the sidebar only «where am I».
3. On a phone, menu and search disappear after the first screen; course pages keep nothing on screen. A sticky one-row header fixes this in the shell.

Search by name, deep links and Back inside one visit work well and should stay.

## Keep
- Search by name: «LoRA», «внимание», «attention» and «переобучение» each found a fitting result. Ctrl+K puts focus in the field, Enter on «lora» opened the LoRA chapter, and Esc returned focus and the scroll position (2000 → 2000 px) at 1280 and 390.
- Deep links: #advanced?topic=unit.advanced.lora, #transformer?topic=unit.transformer.attention and #network?topic=unit.network.split all put focus on the right heading; ?concept=gradient opened the concept over its lesson.
- Back inside one visit: #network returned to 7655 → 7655 px (1280) and 10189 → 10189 px (390). #curriculum returned to the exact step (1833 and 3652 px).
- The «В этом уроке» row in the base lessons: sticky, marks the current part, centres it at 390.
- One clear next-step card at the end of a lesson, with a route line such as «Маршрут «Начать с нуля»: шаг 3 из 9», and no invented progress.
- The honest state words on the mission tiles of #start («решено самостоятельно», «не открыта») and the sentence «Это твои заметки о работе, а не оценка». Use this pattern for the rest of the site.

## Observations
### nav-o1 [sev 3] #map, sidebar, phone menu, #curriculum, #practice; 1280 and 390
Nothing tells which sections were opened or worked on. After visits to #network and #loss the sidebar rows look the same as untouched ones. With one mission recorded as solved, only the tiles inside #start show it («решено самостоятельно»); #map, #curriculum and #practice contain no word about it.
- Evidence: navigation/t2.mjs output 'marks in nav after visits': no class or text on any row. navigation/t5.mjs step 'done after work': no match on #map. navigation/start-done-1280.jpg. The mission record was written into storage by the script in the app's own format, not solved by clicking.
- Harm: A returning reader cannot do the task «tell which sections are already done». Guess: with 21 sections, people reopen pages to find out.
- Known: Partly known: return-03 asked for «place and opened sections». Only the place shipped (rustml-last-lesson).

### nav-o2 [sev 3] #network, 1280 and 390
A reader in the middle of the lesson reloads and lands at the top. «Продолжить» on the home page also opens the top. The stored place is only «#network», although the page knows the current part («Граница и обучение»).
- Evidence: navigation/t2.mjs: 7655 → 0 px on a 13,918 px page (1280); 10,189 → 0 px on an 18,526 px page (390). Same result after «Продолжить». App.tsx sets history.scrollRestoration = 'manual'; LessonOutline.tsx never calls rememberPlace.
- Harm: The reader must find the place again in a page of 22 phone screens. Phones often reload background tabs (guess for this site).
- Known: Known and still open: the deferred part of return-03, postponed for «no measured need beyond lesson and chapter». This is the measurement.

### nav-o3 [sev 3] All lessons, 390
The header, «Поиск» and «Разделы» scroll away with the first screen. In #network only the row of lesson parts stays. In #transformer nothing stays: no menu, no search, no lesson name.
- Evidence: navigation/t3.mjs at y=6000 in #network: header off, search off, menu off, outline 0..61. navigation/t4.mjs at y=3560 of 5933 in #transformer: no sticky or fixed elements. Pictures net-mid-390.jpg, course-mid-390.jpg.
- Harm: A phone reader who wants another section or a word must scroll back many screens. There is no Ctrl+K on a phone.
- Known: New. visual-04 only made the phone header shorter.

### nav-o4 [sev 3] #map, 1280 and 390
The first screen is spent on three stacked headings: «От первого нейрона до внимания», «Начало» with «Связать части в одну систему», then «Нейросеть становится понятнее, когда числа можно менять.» The actions start at 621 px of 900 (1280) and 460 px of 844 (390). For a returning reader the page is the same: «С нуля» stays dark and first, «Продолжить» is the third pale card.
- Evidence: shots/map-1280-01.jpg, navigation/map-return-1280.jpg, tops printed by navigation/t1.mjs and t2.mjs.
- Harm: A newcomer reads three slogans before the first choice. A returning reader is pointed to the beginning again.
- Known: Partly known: return-02 and path-07 added the four entries. Their order and the weight for a returning reader were not addressed; section 4 of the October study already proposed «Продолжить» as the main button.

### nav-o5 [sev 3] #map, #curriculum, sidebar; 1280 and 390
Three tables of contents exist side by side. The sidebar has 21 rows. #curriculum «Вся карта» has 46 cards and 330 controls. #map adds four cards under «Выберите глубину исследования» that lead to #backprop, #network, #transformer and #frontiers. The same lesson has different names: sidebar «Нейрон и слои», route step «Нейрон, активация и Dense», link «Открыть нейрон и Linear →»; sidebar «Обратный проход», step «Цепочка, ветвление и backprop», home card «Одна ошибка, несколько путей».
- Evidence: navigation/t3.mjs prints cards, controls and the list step title → link. shots/curriculum-1280-01.jpg, shots/map-1280-01.jpg.
- Harm: A beginner cannot see that step 1, row 05 and the link are one page (guess). Terms like Dense, Linear and backprop appear before the lesson explains them. Home still shows no list of what the textbook contains.
- Known: Partly known: path-04 renamed the pages. The card titles in curriculum.ts kept the old expert names, and the four «depth» cards that path-07 wanted to replace are still there.

### nav-o6 [sev 3] #curriculum, 1280 and 390
The first step of the route starts at 891 px (1280) and 1059 px (390), below a slogan panel, five tabs, a «Первый опыт» panel and a folded dictionary. Nine steps take 4071 px at 1280 and 6907 px at 390 (8 screens). «После базового курса» takes 22,329 px at 390. Each card has a summary, a «Попробуйте» box, term links, one link and «Точный охват».
- Evidence: navigation/t3.mjs lines ROUTE; shots/curriculum-390-01.jpg.
- Harm: The page should answer «what do I do in which order», but nobody can see the order on one screen.
- Known: New after release 1: path-01 made the steps ordered, but kept the full topic cards.

### nav-o7 [sev 3] Search dialog, 1280 and 390
Everyday questions find nothing: «почему сеть ошибается», «сеть запоминает», «как работает chatgpt», «дообучение», «оверфиттинг», «с чего начать». The answer is «Ничего не найдено. Попробуйте одно короткое слово, например «градиент».» «Почему сеть делает ошибки» does find «Функции потерь». «Переобучение» finds only the concept, not the place in #network where validation is measured.
- Evidence: navigation/t1.mjs output; picture search-1280-why.jpg. searchConcepts.ts: searchEntries drops an item when a single word is missing, and the ending list has no verb endings.
- Harm: Beginners who do not know the term get a dead end. The home card «Одна тема» leads into this same dialog.
- Known: Partly known: return-01 added aliases and typo repair. Phrases with verbs still fail; a code comment waits for reports of misses.

### nav-o8 [sev 2] Search dialog, 390
Above the field stand a title, a «Закрыть поиск» button on its own line and five lines of rules. The field starts near 304 px. The empty query lists 51 concepts starting with «Функция», «Наклон», «Предел», and no section.
- Evidence: navigation/search-390-empty.jpg, search-390-att.jpg.
- Harm: With the phone keyboard open the results are probably hidden (guess, no real phone tested). A reader who opens search to look around sees calculus instead of the contents.
- Known: New.

### nav-o9 [sev 2] #curriculum, then any lesson; 1280 and 390
A click on a route tab, only to look, is stored at once and changes the lessons. After «Начать с нуля» the lessons show «Маршрут «Начать с нуля»: шаг …». After one look at «Понять обучение» the lesson #loss has no route line and its card says «Следующий раздел».
- Evidence: navigation/t5.mjs line 'after looking at another route'; CurriculumView.tsx: chooseRoute calls saveRoute.
- Harm: A reader who follows a route loses it without a message and gets other advice at the end of every lesson.
- Known: New.

### nav-o10 [sev 2] End of #network on the beginner route, and #curriculum; 1280 and 390
The card says «Следующий шаг маршрута. Шаг 7 — в списке «Все шаги маршрута».» and offers CNN. Step 7 («Переобучение видно на новых данных») is the step that is skipped. Also, «Первые шаги» is the recommended start of this route, but it is not one of its nine steps: step 1 is the neuron.
- Evidence: navigation/network-end-390.jpg; navigation/t5.mjs; curriculum.ts, steps of 'beginner'.
- Harm: The novice is told about a missing step, but gets no link to it and must search an 8-screen page.
- Known: Partly known: path-02 and path-03. The code comment says that a step without a lesson opens only from the list; concept addresses (return-09) came later and make a direct link possible.

### nav-o11 [sev 2] Six course pages: #transformer, #vae, #gan, #diffusion, #gnn, #rl
Two different actions have one name. The button «Следующий раздел →» opens the next chapter of the same lesson. A little below it, the card «Следующий раздел» opens another lesson.
- Evidence: navigation/t4.mjs in #transformer: button at 5438 px, card at 5667 px. Source: DiffusionCourse.tsx:297, GANCourse.tsx:229, GNNCourse.tsx:117, RLCourse.tsx:116, TransformerCourse.tsx:321, VAECourse.tsx:242, App.tsx:179.
- Harm: A reader may leave a course after its first chapter and believe it is finished (guess).
- Known: New.

### nav-o12 [sev 2] Sidebar, 1280×900
At the top of a page 14 of 21 rows are visible; the content is 1506 px high in a 900 px column. Numbers 01–21 run through service pages too, so the neuron is «05» in the sidebar and «шаг 1 из 9» on the route. The column ends with the long storage note, which the footer repeats.
- Evidence: navigation/t1.mjs: h 900, sh 1506, vis 14, rows 21. navigation/map-return-1280.jpg, sidebar-late-1280.jpg.
- Harm: Графы, RL, «Свежие идеи» and «Практика и прогресс» are invisible until the reader scrolls a column that shows no hint of more rows.
- Known: Partly known: visual-06 keeps the current row visible; the list grew to 21 rows.

### nav-o13 [sev 2] Deep links to chapters, mainly 390
The browser title never names the chapter: every chapter of #advanced is «Вокруг Transformer: 10 опытов · RustML». At 390 the LoRA link lands with the line «Лаборатория 4 из 10» cut by the top edge, and the lesson name is above the screen.
- Evidence: navigation/t2.mjs and t4.mjs titles; navigation/deep-390-_advanced_topic_unit_advanced_lora.jpg (y=698).
- Harm: Tabs, history and bookmarks of 10 or 16 chapters look the same. A person who comes from a shared link does not see which lesson this is.
- Known: New.

### nav-o14 [sev 1] Header, #map, #curriculum, sidebar
Labels do not predict the target. «О проекте ↗» opens the inner page «Источники и границы». The arrow ↗ marks inner pages («Исследовать ↗»), concept dialogs and real outside links alike. Names for a place vary: раздел, урок, глава, опыт, лаборатория, эксперимент, часть, шаг. «Учебник / навигация», «Точный охват» and «Выберите глубину исследования» say little to a beginner.
- Evidence: shots/map-1280-01.jpg, shots/curriculum-1280-01.jpg, App.tsx (header and route cards).
- Harm: Small hesitation on every choice; an arrow for leaving the site where nothing leaves it.
- Known: Partly known: path-04 renamed pages, not the navigation labels.

## Proposals
### navigation-P1. Make #map the one contents page, with «Продолжить» first [M, obvious] solves nav-o4, nav-o5
Before: slogan panel, 3–4 equal cards, tip, pipeline, four «depth» cards. After, all widths: one heading and one sentence, then the actions. First visit: dark «Начать с нуля», beside it «Найти тему» and «Быстро вспомнить». Return visit: a full-width dark card «Продолжить: Сеть целиком — Граница и обучение», «С нуля» becomes a pale card. Directly below, «Что есть в учебнике»: the six lesson groups of lessonList with all 15 lessons, each one row with title, hint and level. Remove «Выберите глубину исследования», the kicker, and the number card on the phone. Keep «Как проходит один шаг обучения» below the contents.
- Files: src/App.tsx (Overview only), src/landing.css; tests/landing.test.ts pins the entry order and texts. The rows come from lessonList.ts, so no second catalogue. 3 files.
- Check: At 1280×900 and 390×844 the main action starts above 350 px. With a stored place the first dark element is «Продолжить». Every lesson of lessonList is linked once from the contents. Page height at 390 is not above today's.
- Risk: On desktop the contents repeat the sidebar. That is accepted: home shows what each lesson gives, the sidebar only the names. No learner was watched.

### navigation-P2. Phone: one sticky row with menu and search on every page [M, obvious] solves nav-o3
Before: header and «Разделы» scroll away. After, up to 800 px: one 52 px row stays at the top: mark, «Разделы: <урок> ▾», search icon with the name «Поиск». The list opens as a layer under the row instead of pushing the lesson down. The parts row «В этом уроке» sticks below it.
- Files: src/App.tsx (shell: header, closeNav, navOpenedAt), src/styles.css, src/landing.css, src/learning-ux.css (top and scroll-padding of the outline); tests/app-navigation.test.ts pins the button text and markup. 5 files, no lesson file. With a layer, the code that saves and restores the scroll position around the open list can go.
- Check: At 390 and 320, y=6000 in #network and #transformer: menu and search are inside the window. Opening and closing the list does not change scrollY. Tab through #neuron: no focused control lies under the rows. Below 560 px height the row is not sticky, as the outline today.
- Risk: Two sticky rows take about 113 of 844 px in base lessons. If that is too much, show the header row only while scrolling up.

### navigation-P3. Return to the part, not to the top [M, noticeable] solves nav-o2
Before: reload and «Продолжить» open the top of #network. After: a reload returns to the same heading and offset. «Продолжить» opens the last part that has a chapter address, and the card names it: «Сеть целиком — Скрытые представления».
- Files: src/App.tsx (reuse readingPlace on pagehide, keep it in sessionStorage or history.state, restore once after the lazy lesson has loaded), src/lesson-routing.ts (inverse of explanationAnchor), src/LessonOutline.tsx or the shell to call the existing rememberPlace; tests/lesson-routing.test.ts, tests/landing.test.ts. The value stays in the existing form #network?topic=unit.network.xor, so the stored format does not change.
- Check: Script navigation/t2.mjs, step 'network return': after the reload the same heading is within 100 px of its place at 1280 and 390. After «Продолжить» the heading of the stored part has focus. A deep link with ?topic= still wins over the stored offset.
- Risk: Lazy blocks change the height after the restore; restore by heading, not by pixels. Parts without a chapter address (for example «Итог») fall back to the part before.

### navigation-P4. Show facts about work next to each section [M, obvious] solves nav-o1
Before: no marks anywhere. After: rows of the home contents, the route steps and the sidebar carry a short fact taken from records that already exist: «решено 3 из 8» for «Первые шаги», «есть ответы и код: 2 из 5 тем» for lessons with practice, «сейчас здесь» for the last place. In the sidebar it is a dot with the same text for screen readers. No records, no mark. No percent bar and no word «пройдено».
- Files: One new small module, src/section-facts.ts, that reads readFirstSteps, hasStoredPractice with practiceChapterIds, and lastPlace; src/App.tsx, src/CurriculumView.tsx, src/landing.css, one new test. 5 files.
- Check: In a clean profile no mark appears. Solve mission 1 and answer one practice question of #loss: exactly these two rows change on #map, #curriculum and in the sidebar, also after a reload. Guest and account records stay apart.
- Risk: Reading a lesson leaves no trace today, so a reader who only reads sees no mark. A list of opened sections needs a new storage key: owner question. Existing keys and formats stay untouched.

### navigation-P5. #curriculum: a route you can see on one screen [M, obvious] solves nav-o6, nav-o5, nav-o9
Before: slogan panel, tabs, «Первый опыт», dictionary, then large cards. After: tabs, one sentence, then an ordered list of rows: number, lesson title as in the sidebar, one plain sentence on what you do, button «Открыть». For «Начать с нуля» an unnumbered first row leads to «Первые шаги». «Попробуйте», terms and «Точный охват» move into «Подробнее» of each row. Remove the slogan panel, the «Первый опыт» panel and the dictionary (the header search has the same data). A tab only shows a route; «Идти по этому маршруту» or opening a step stores it.
- Files: src/CurriculumView.tsx, src/concept-lessons.css or src/learning-ux.css; tests/curriculum-view.test.ts pins the start panel, the dictionary status and the links. 3 files; topic ids, chapters and the stored value stay.
- Check: The first step starts above 450 px at 1280 and 390. The nine beginner steps fit in two screens at 390 (now 8). Click through all tabs, open #loss: the route line is unchanged. Every link of today still exists, open or inside «Подробнее».
- Risk: The large cards carry carefully written limits; they must stay reachable, not be deleted. The visible words of a step change from topic names to lesson names.

### navigation-P6. Search answers questions and starts with sections [S, noticeable] solves nav-o7, nav-o8
Before: one unmatched word means «Ничего не найдено»; empty field shows 51 concepts. After: when no item has all words, show the items with most of the words under «Точного совпадения нет. Ближе всего:». Add «почему», «работает» to the filler words and plain names: оверфиттинг → переобучение, дообучение → LoRA, chatgpt and gpt → Transformer, «почему сеть ошибается» → «Функции потерь», «с чего начать» → «Первые шаги». «Переобучение» also offers the check on new data in #network. Empty field: the lesson list first, concepts below. On a phone the field stands right under the title, the close button beside the title, the rules below the results.
- Files: src/searchConcepts.ts, src/ConceptSearch.tsx, src/concept-search.css; tests/concept-search.test.ts and tests/curriculum-view.test.ts («Найдено: 51»). 5 files.
- Check: Run the 18 queries of navigation/t1.mjs: the five phrases above find the named place first; «LoRA», «внимание», «attention», «градиентный спуск» keep their first result. A word that is not in the textbook («галлюцинации») still says that nothing was found. At 390 the field starts above 130 px.
- Risk: Loose matching can show weak results for long phrases; keep at most five and label them as near.

### navigation-P7. Sidebar: groups that fold, no service numbers [S, obvious] solves nav-o12
Before: 21 rows, 14 visible, numbers 01–21, storage note at the end. After, from 801 px: «Старт» and «Основы» open, the group of the current lesson open, the other groups are native details with their count («Генерация · 3»). No numbers on any row, because the order of a route is shown by the route line. The storage note stays only in the footer. The same list, all groups open or folded in the same way, serves the phone layer.
- Files: src/App.tsx (nav markup, sidebar note), src/styles.css, src/landing.css; tests/app-navigation.test.ts pins the 21 numbers, tests/landing.test.ts counts the storage note. 5 files.
- Check: At 1280×900 the whole list fits without scrolling on #map, #vae and #frontiers. The current row is always visible. All 21 addresses are reachable with Tab and Enter.
- Risk: A folded group hides names from readers who only look. The home contents and the search show all of them.

### navigation-P8. Different words for next chapter and next lesson, and a real link to a step without a lesson [S, noticeable] solves nav-o11, nav-o10
Before: «Следующий раздел →» twice for two targets; «Шаг 7 — в списке «Все шаги маршрута»». After: the chapter button names its target, «Глава 6: <название> →»; the shell card says «Урок закончен? Следующий урок». For a step that is a concept the card gets its own link: «Шаг 7: переобучение →», which opens the existing address #network?concept=overfitting, and then «Шаг 9: CNN и RNN →».
- Files: src/App.tsx (routePlace, card label), one line each in TransformerCourse, VAECourse, GANCourse, DiffusionCourse, GNNCourse and RLCourse.tsx; tests/app-navigation.test.ts. 8 files.
- Check: On the six courses no two visible controls have the same text and different targets. On the beginner route the end of #network has a link that opens the overfitting concept, and Esc returns to the card.
- Risk: Tests pin «Следующий раздел» in the card; change them together. Long chapter names must wrap at 320 px.

### navigation-P9. Name the chapter in the tab title and above a deep-linked heading [S, noticeable] solves nav-o13
Before: 10 chapters share one title; the small line above the heading is cut at 390. After: title «LoRA: адаптация матрицы малым рангом · Вокруг Transformer · RustML». The page stops so that the small line above the heading is fully visible, and this line starts with the lesson name: «Вокруг Transformer · опыт 4 из 10».
- Files: src/useCourseSection.ts (sets document.title from the heading it already focuses; 10 lesson files use this hook without a change), src/App.tsx (title on lesson change), scroll-margin of the course headings in the course styles (diffusion-course.css and gnn-rl.css have it already; advanced-architectures.css and transformer-course.css to add). The small line itself is written in each course file.
- Check: Open the LoRA, attention and VAE chapter links at 390: the line above the heading is inside the window and the title contains the chapter. Change a chapter by its tab: the title changes and Back still leaves the lesson as today.
- Risk: With the sticky phone row the distance must include its height; build after that proposal.

### navigation-P10. One vocabulary for places and one meaning for arrows [S, noticeable] solves nav-o14
Before: eight words for a place, ↗ on inner pages. After: раздел = a page in the list, глава = a part with its own address, опыт = something to try. ↗ only for links that leave the site; → for inner pages. «О проекте ↗» becomes «Источники», «Открыть эксперимент →» on home becomes «Открыть раздел «Функции потерь» →», «Точный охват» becomes «Что здесь упрощено», «Учебник / навигация» goes away.
- Files: src/App.tsx, src/CurriculumView.tsx, and the style rule or markup of ConceptLink for its small ↗ (one shared component); tests that pin these words. About 4 files; lesson texts stay.
- Check: Search the rendered pages #map, #curriculum and the shell for ↗: each hit has target=_blank. Each navigation label contains the name of the page that it opens.
- Risk: Small gain alone; do it in the same change as the home and #curriculum work.

## Not checked
- No real learner was watched; every statement about what people think or feel is a guess.
- Forward was not tested, and Back was tested only between two sections and from #curriculum, not between chapters.
- The stored mission result was written by a script in the app's own format, not earned by clicking. The «есть ответы» case with practice answers was read in the code, not tried.
- Of #refresh only the full-page picture was viewed; the 40 small controls that the metrics report there at 1280 were not examined.
- The phone menu was opened and photographed at the top of #map only; opening it deep in a page and widths 320 and 640 were not tried.
- No real phone, on-screen keyboard, screen reader, Safari or Firefox. The claim about the keyboard covering search results is a guess.
- Sign-in and account records: the local build has no cloud, and I did not sign in anywhere.
- None of the proposals was prototyped; the target pixel values are goals, not measurements. The effort marks are estimates from reading the code.
