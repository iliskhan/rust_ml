# practice

1. Service comes before the task. After «Открыть практику» in #neuron the task title is 1111 px below the screen top on a phone and 941 px at 1280, so the first screen holds no task. On #practice it is 2309 and 1838 px down the page. A mock-up brought it to 911 and 893.
2. Most practice gives little feedback. Only 48 of 412 exercises accept a hand-counted answer; the others only reveal it. Only 33 of 412 questions explain a mistake.
3. The code area is weak. Task and editor do not fit one screen, Tab leaves the field, and the starter cannot be restored.
practice-05 is worth shipping: 33 exact repeated sentences move, frozen texts stay unchanged. It still needs the owner's yes.

## Keep
- Mistake explanations where they exist. Wrong answer 15 in #neuron gives «Не совпало. Так выходит, если сложить веса: 7 + 8 = 15. Вес участвует только как множитель входа, а входы равны 0.» The answer is not revealed, and «Показать разбор» comes after the second miss.
- Practice closed by default in lessons, and the order question first, then code, then help. After «Следующее задание →» focus lands on the next task title at both widths.
- The help ladder: one step unlocks the next, each step is named, and the rule about «сам» is stated before the first click.
- Draft safety: autosave, separate drafts per language, conflict and damaged-record handling, and a file download. After a reload #neuron opened the practice again with its history.
- «Посчитайте сами» with an answer field: it accepts a comma or a dot, does not show the result on the first miss, and works with Enter.
- Honest limits: a right answer is never called mastery, topics stay open, review has no schedule or streak. The way back from the explanation to #practice also kept the section and topic (1280).

## Observations
### P1 [sev 3] #neuron, #backprop, #transformer after «Открыть практику», 1280 and 390
The first screen after the click has no task. In order the reader meets «Практика открыта.», «Свернуть практику», «ПРАКТИКА», the topic title, a sentence about the server, «Тема», «Язык черновика», «Задание» with 3 buttons, a link back, «Предпосылки» and «Настройки практики». That is 7 controls inside the panel before the task title.
- Evidence: #neuron 390: scroll 4367, task title at 5478, so 1111 px below the top of an 844 px screen. #neuron 1280: 941 px on a 900 px screen. #backprop 390: 1157 px. Pictures <scratch>/ux2/practice/open-neuron-390.jpg and open-neuron-1280.jpg. Source PracticePanel.tsx:91-119, PracticeCloudProvider.tsx:246-247.
- Harm: Everyone who opens practice pays 1 to 1.3 screens of service. Guess: beginners read it as a settings form and leave.
- Known: Part of practice-02, evidence-06 and visual-07 shipped (fewer notices, code folded). The panel head itself was kept on purpose and is still long.

### P2 [sev 3] #practice, new visitor and returning visitor, 1280 and 390
Before the first task stand «Ваши черновики и аккаунт» (four paragraphs), an empty «Повторить знакомое» card («Здесь появятся вопросы…»), and «Практика по темам» with a search, a section list and a progress button. A returning visitor gets one more card on top.
- Evidence: Task title: 1838 px (1280) and 2309 px (390) for a new visitor; 2188 and 2691 px for a returning one. 10 controls come before it. Pictures shots/practice-1280-01.jpg, shots/practice-390-01.jpg, practice/returning-390.jpg. These are lower bounds: the published site also shows the sign-in block in the account card.
- Harm: The page called practice opens as an account page. On a phone the reader scrolls almost three screens to the first task.
- Known: return-07 and visual-07. The first plan kept the account high because the result of a GitHub sign-in appears only there. The resume card did move to the top.

### P3 [sev 3] «Посчитайте сами» in most exercises, for example #backprop, 1280 and 390
The heading asks the reader to count, but the table offers only the button «Показать результат». There is no place for an answer.
- Evidence: Catalog count: 48 of 412 exercises have a single-number result and get a field. 332 return a flat list of numbers (316 of them up to 6 values), 16 return named numbers, 16 are nested. Pictures practice/backprop-task-390.jpg and backprop-task-1280.jpg. Source PracticePanel.tsx:135.
- Harm: In 88 % of exercises the reader can reveal the result without trying and gets no check. This hits people who do not write code hardest, because it is their only hands-on part.
- Known: practice-04 shipped for single numbers only.

### P4 [sev 3] Code block in #neuron, 1280 and 390
The task and the code editor never share a screen. Between them stand the example table and the whole question.
- Evidence: With an answered question, the editor starts 1294 px (1280) and 1586 px (390) below the start of the statement. Pictures practice/code-1280.jpg and code-390.jpg.
- Harm: To check the formula or the required result while writing, the reader scrolls back and forth. On a phone the keyboard hides even more (guess, no real phone used).
- Known: new as a measurement. The first study moved the question above the code, and that created this distance.

### P5 [sev 3] All practice statements, both widths
The task sentence is glued to the code contract. Example: «Напишите dot(x,w). В [1,2]·[3,4] не складывайте элементы перед умножением. Векторы — непустые, длина 1–64, формы совпадают, числа конечны в ±10000; исходные данные не менять. Невалидный вход: ValueError/RangeError/InputError (Python wrong types может дать TypeError). Сравнение atol=1e−12, rtol=1e−10.»
- Evidence: Median statement is 527 characters. 33 sentences repeat word for word in 3 or more topics. Moving only those gives a median of 279; no statement becomes empty; 92 of 412 do not change. A median of 33 % of the words are in Latin letters. Script practice/peel.mjs, picture practice/next-390.jpg.
- Harm: A reader who only wants to count or answer the question must first get through error types and tolerances that matter only for code.
- Known: practice-05, deferred for an owner decision (owner question 6), not for a technical reason.

### P6 [sev 3] Question in topics outside the four base lessons, for example «Математические основания», which #practice opens by default
A wrong answer gives only «Не совпало. Ответ пока не показываем: подумайте ещё раз и выберите снова.» The link «← К объяснению» next to the question appears only after a right answer or the explanation.
- Evidence: 33 of 412 exercises have texts per wrong option (85 of 847 wrong options). By section: neuron, loss, backprop and optimizers are complete; math 0 of 153, network 0 of 16, transformer 0 of 30. Seen in the walk on «Скалярное произведение» and «Наклон секущей». Source QuizQuestion.tsx:32-35.
- Harm: The first mistake teaches nothing and the message speaks about what the system hides. The learner can only guess again.
- Known: practice-03 and practice-12 shipped texts for the 33 base-route exercises only.

### P7 [sev 3] Code editor, 1280 and 390
Tab leaves the editor and lands on «Скачать .py». There is no way to restore the starter code. The field has a fixed height while the starter is 4 to 6 lines. On a phone long lines run out of view.
- Evidence: Focus after Tab: BUTTON «Скачать .py» at both widths. Height 310 px (1280) and 280 px (390). Starter median: 5 lines Python, 4 JavaScript, 6 Rust; widest line median 66 characters, up to 157. At 390 the text is 716 px wide in a 316 px field. Good: monospace, 16 px on the phone, no autocorrect. Picture practice/code-below-390.jpg, source PracticePanel.tsx:391-396.
- Harm: People who write code lose their place on the first indent. A learner who damaged the starter must rebuild the function signature by hand.
- Known: new

### P8 [sev 3] Guest in the code block, both widths
A guest can type code but gets no result of any kind. This local build says «Вход сейчас недоступен. Проверка кода на этом сайте пока выключена.» The published site most likely shows the other branch: «Проверка кода работает после входа в аккаунт. Вопрос и «Посчитайте сами» работают без входа.» After sign-in a failed check gives only a count, «Совпало 2 из 3 открытых примеров…», and tells the reader to compare with «тем, что возвращает ваш код», which the page never shows.
- Evidence: Local text: practice/code-1280.jpg. Other branch and the server message: PracticePanel.tsx:411-413, grading.ts:27-35 (read, not seen).
- Harm: Writing code as a guest is a dead end. For a signed-in learner the failure message names a comparison that cannot be made on the page.
- Known: practice-13 rewrote the messages. The missing value was not covered.

### P9 [sev 2] Question and exercise buttons after a reload, after changing exercise or language, both widths
An answered question looks untouched: no mark, no text. The buttons «1 · С разбором», «2 · Новый пример», «3 · Новый пример» never show what is done. The only trace is a small line at the end of the panel: «Вопросы: 1 из 3 с первой попытки. Код не проверялся. Все следующие темы открыты.» On coming back the empty code block stands open, though no code was written.
- Evidence: After reload and after returning to exercise 1: nothing selected, empty status, code block open. After switching to Rust: selection and feedback gone. Source PracticePanel.tsx:101, 182-190 (stored answers count as work).
- Harm: A returning reader cannot see where they stopped and may answer the same question again. The open empty editor adds length.
- Known: new. The open code block follows the rule set in r1-w1-practice-panel.

### P10 [sev 2] Panel head inside lessons, both widths
The «Тема» list has one single option in most lesson panels and repeats the title above it. «Язык черновика» stands before the task although it concerns only the code.
- Evidence: In the first chapters of 15 lessons and in most of 27 later chapters opened by address the list had 1 option. Exceptions: one Transformer chapter (2) and two in #architectures (3). Source PracticePanel.tsx:96-97.
- Harm: A control with nothing to choose costs 45 to 90 px and one keyboard stop, and suggests there is a choice.
- Known: new

### P11 [sev 2] Question feedback, 1280 and 390
The result is plain body text under a grey button. Right, wrong and explanation look the same except for a small word near the option: «✓ верно» or «✗ не совпало».
- Evidence: practice/quiz-right-1280.jpg, quiz-wrong-390.jpg, quiz-expl-1280.jpg. No feedback style in practice.css (lines 41 onwards).
- Harm: The most important moment of practice is the least visible one. The explanation is easy to skip (guess).
- Known: new. practice-03 changed the words, not the look.

### P12 [sev 2] «Мой прогресс» on #practice, 1280 and 390
The view starts with service: «УЧЕБНЫЙ ПРОГРЕСС · 2026-10-V1», how records are kept, a course list, «Обновить прогресс», a note about what is not confirmed. What the reader did follows as sentences: «Наклон секущей — вопросы 1 из 3; с первой попытки 0; код: нет». A guest also gets «Подтверждение в аккаунте» with nothing in it.
- Evidence: Panel 927 px (1280) and 1299 px (390) with four started topics. Picture practice/progress-1280.jpg. PracticeProgress.tsx:94, 102, 122.
- Harm: The reader must decode numbers to see what is left. Nothing on the closed row says which question to open next.
- Known: practice-10 shipped: started topics now come first. The form is still a report.

### P13 [sev 2] Signed-in and storage states, read in source only
Texts that speak about the system. Drafts: «Черновик сохранён в аккаунте, версия N. Код не проверен.», «Облачный черновик открыт для сравнения. Код в редакторе не изменён.», «Конфликт версий…», «Запись этого задания на этом языке не читается…», «В аккаунте есть черновик, которого этот браузер ещё не видел…». Sync: «Синхронизируем историю, помощь и основной язык…», «Облачная история получена. Новые события остаются на устройстве и ещё не отправлены…», «Некорректный ответ синхронизации прогресса.», «Нарушен порядок синхронизации прогресса.». Check: «Сохраняем код и историю помощи перед отправкой…», «Код отправлен. Ждём проверку.», «Ответ проверки не соответствует сохранённой отправке…», «Все исполнители заняты. Повторите позже.», «Отправка не принята. Возможные причины: … в общей очереди уже 20 проверок…». Progress: «Серверные требования вне повторного банка: 3 / 10. Данные есть для 4 / 136 тем…», «Для этого выпуска ещё не загружена карта серверных тем.» Five buttons of equal weight stand under the editor; «Проверить код на сервере» is the last.
- Evidence: PracticePanel.tsx:216, 366-370, 394-409; PracticeCloudProvider.tsx saveDraft; cloud-drafts.ts:31, 51; useLearningSync.ts:21-47; progress-sync.ts:33-221; grading.ts:9, 20-35; cloud.ts:158-165, 191-199; local-progress.ts:54-165; PracticeProgress.tsx:122-137.
- Harm: A learner with a problem reads about records, versions and catalogs instead of «что с моим кодом» and «что нажать». Not observed with a signed-in user.
- Known: practice-13 covered the grade results only.

### P14 [sev 2] Search on #practice, both widths
Nine results are hidden inside a closed list. The reader opens the list, chooses, reads a line, then presses «Открыть найденное задание».
- Evidence: Query «градент» was not tried; «градиент» gives «Найдено тем: 9.» Picture practice/search-390.jpg: the chosen name is cut in the list. Source PracticeWorkspace.tsx.
- Harm: Results cannot be compared at a glance, and opening one takes three steps instead of one.
- Known: new

## Proposals
### practice-P1. Put the task on the first screen of every practice panel [M, obvious] solves P1, P10
Before: 7 controls and 3 service lines above the task. After: topic title, one row of exercise buttons, task, formula, first answer field. Where each item goes: «Свернуть практику» into the title row; «Практика открыта.» is replaced by focus on the title; «Тема» is shown only with 2 or more topics; «Язык черновика» and «Настройки практики» (with the primary language) to the top of «Написать код»; the privacy sentence next to the code; «Предпосылки» becomes the first line of «Нужна помощь» as «Сначала посмотрите: …»; a short «← К объяснению» stays under the title. Measured on a page mock-up that also moved the contract: panel top to task title 681 → 185 px (390) and 489 → 137 px (1280); panel height 2078 → 1419 and 1765 → 1331. Pictures practice/mock-neuron-390.jpg and mock-neuron-1280.jpg.
- Files: 3 source files: practice/PracticePanel.tsx, practice/PracticeCloudProvider.tsx, practice/practice.css. 2 tests: practice-panel.test.ts (it asserts the privacy sentence), practice-section.test.ts. All lessons and #practice change at once.
- Check: In #neuron, #backprop, #transformer at 1280x900 and 390x844: after the click the task title and the formula are on the screen without scrolling; Tab reaches the first answer field in at most 6 stops; the primary language can still be changed.
- Risk: Focus after opening and the scroll position were tuned in release 1 and must be checked again. Readers who look for the language must find it in the code block.

### practice-P2. Give every hand count a real answer field [M, obvious] solves P3
Before: 48 of 412 exercises accept an answer, the others show only «Показать результат». After: results with up to 6 numbers get one small field per number (named q, loss, dx… when the example has names, otherwise «1-е число», «2-е число»). «Сверить» answers «Совпало 2 из 3. Проверьте второе число.» After the second miss the expected values appear. «Показать результат» stays as a quieter button. About 380 exercises get a field.
- Files: 1 source file: practice/PracticePanel.tsx, the shared Example function, reusing its comma, dot and rounding rules. Small addition to practice.css. 1 test: practice-panel.test.ts.
- Check: Test over all catalog examples: the expected values pass, one changed value fails and names the right position. Browser: #backprop at 390 px, five fields without sideways scroll, Enter works, no expected value in the page before an attempt.
- Risk: Rows with 5 or 6 fields are tall on a phone. «1-е число» is less clear than a real name; the note «Верните [z, a].» can stand above the table where it exists.

### practice-P3. Ship practice-05: show the task, fold the repeated code contract [S, obvious] solves P5, P4
Before: one paragraph, median 527 characters. After: the task part, median 279 characters; the repeated sentences stand complete and in order as «Точные требования к коду» inside «Написать код», right above the editor. Catalog texts stay byte for byte the same. Judgement: yes, do it, but not with a pattern or word search. My first pattern split a sentence at «;» and moved «Напишите solve(values).» Use an explicit list of the 33 exact sentences that repeat in 3 or more topics; anything not on the list stays where it is. 92 exercises do not change.
- Files: 3 source files: the list in practice/practice-overlays.ts, practice/PracticePanel.tsx, and progress/PracticeReview.tsx for «Условие задания». 1 test: practice-overlays.test.ts.
- Check: Test over all 412 statements: every sentence appears exactly once, in the original order inside each part; the task part is never empty; sentences that begin with «Напишите», «Верните», «Добавьте» or «Проверьте» stay in the task part. Owner reads 10 examples before release.
- Risk: Needs the owner's yes: the first study left it to him because it cuts frozen texts on the screen. 13 task parts still contain an error type or tolerance.

### practice-P4. Turn the code block into a comfortable work place [M, obvious] solves P4, P7, P8
Before: a fixed box far from the task, Tab leaves it, equal buttons. After: above the editor the function requirements, the formula and one example «Дано → нужно»; the field grows with the code between about 8 lines and 60 % of the screen; Tab inserts an indent, Enter keeps it, Esc then Tab leaves the field, with the hint «Tab — отступ. Выйти из поля: Esc, затем Tab.»; a button «Вернуть стартовый код» asks once and offers the file first. For a signed-in reader «Проверить код на сервере» comes first as the main button with its result right under it; download, cloud copy, history and the language table go into one closed «Мои черновики и ответы». No line numbers: server messages do not name a line.
- Files: 2 source files: practice/PracticePanel.tsx, practice/practice.css. 1 test: practice-panel.test.ts.
- Check: 1280 and 390: formula, example and first code line on one screen. Keyboard only: indent, undo, leave with Esc and Tab, reach the check button. Restoring the starter keeps the other languages. Signed-in order checked with a test, then once by the owner on the published site.
- Risk: Tab capture must not trap keyboard users, so the Esc exit is required. Growing height by CSS alone does not work in every browser; there it stays fixed.

### practice-P5. Make the answer result visible and remember it [S, obvious] solves P9, P11
Before: plain grey-black text; after a reload the question looks new. After: a result card under the options with a coloured edge, a sign and a title («Верно» or «Пока не совпало»), then the explanation and the next step in the same card. On return: «Вы уже отвечали: верно с первой попытки. Можно ответить ещё раз.» Exercise buttons show their state, for example «1 · С разбором ✓», also in words for a screen reader. Answers alone no longer open the empty code block.
- Files: 3 source files: practice/QuizQuestion.tsx, practice/PracticePanel.tsx, practice/practice.css. 1 test: practice-panel.test.ts. It reads the existing history record; no format change.
- Check: #neuron at 1280 and 390: answer right, reload, see the sentence and the mark; answer wrong, see the retry card; switch to Rust, the state is still shown; the code block is closed unless code or a pending check exists. Contrast at least 4.5 to 1, meaning not carried by colour alone.
- Risk: The state must say «ответ верный», not «тема освоена». The stored history does not know which option was chosen, so the option itself is not restored.

### practice-P6. #practice: choose and do first, account and records after [M, obvious] solves P2, P14
Before: account text, empty review card, chooser, task. After: «Продолжить последнюю работу» (when it exists), one compact chooser, the task, then review, progress and account. The empty review card is not shown. Search shows results as a plain list of buttons, topic and section on two lines, one click opens the task. The account shrinks to one line at the top right of the page part («Войти» or «Вы вошли: …»); it opens by itself at the top when there is a sign-in result, an error, an email to confirm or a running request. Mock-up of the order: task title 1838 → 893 px (1280) and 2309 → 911 px (390). Picture practice/mock-practice-1280.jpg.
- Files: 3 source files: practice/PracticeWorkspace.tsx, practice/account/PracticeAccountPanel.tsx, practice/progress/PracticeReview.tsx. 2 tests: practice-section.test.ts (it fixes the block order), practice-account-panel.test.ts.
- Check: New and returning visitor at 1280 and 390: the chooser is on the first screen and the task title within about 1.1 screens. Search «градиент» opens a task with one click. Owner signs in once through GitHub and sees the result without scrolling.
- Risk: The sign-in result is shown only in the account block, so its automatic opening is essential. I could not see this state.

### practice-P7. Let the first mistake teach in every topic [M, noticeable] solves P6
Before: «Не совпало. Ответ пока не показываем: подумайте ещё раз и выберите снова.» After, everywhere without its own text: «Не совпало. Подставьте числа из вопроса в формулу и выберите снова:», the formula of the exercise, and «← К объяснению» at once. Then write per-option texts in the existing style for the base-route gaps: first the 16 #network exercises and the math topics the base lessons link to, later the rest of the 153 math exercises.
- Files: Step 1: 1 source file, practice/QuizQuestion.tsx, and practice-panel.test.ts. Step 2: practice/practice-overlays.ts and its test.
- Check: For every exercise without its own text a first miss shows the formula and a link and does not contain the right option. New texts: a script checks their numbers and that none names the right answer, as was done for the first 33.
- Risk: In a few exercises the formula nearly gives the answer; keep the plain text there. New texts need a content review.

### practice-P8. Progress as a small map of questions, not a report [M, noticeable] solves P12
Before: long sentences and service notes. After: each started topic is one row with its name, three small marks for its questions (right, retry, not answered, each with a word for screen readers), the code state, and one button «Продолжить» that opens the first unanswered question. Rows are grouped by section. The release number, «Обновить прогресс» (the view already updates itself) and the guest text «Подтверждение в аккаунте» leave the top; one closed line «Что здесь записано» explains the rules.
- Files: 2 source files: practice/progress/PracticeProgress.tsx, practice/progress/practice-progress.css. 1 test: practice-learning-progress.test.ts.
- Check: With four started topics the first row is on the first screen of the view at 390 px; the marks match the stored answers after a reload; «Продолжить» opens the right question. No percentages, ranks or streaks.
- Risk: Marks may be read as grades; the words must stay «ответ верный» and «можно вернуться».

### practice-P9. Rewrite system messages for the learner [M, noticeable] solves P13
One pattern: what happened to your work, then one action. Examples: «На этом устройстве сохранена версия 3.» → «Код сохранён в этом браузере.»; «Конфликт версий…» → «Этот код вы меняли ещё и в другой вкладке. Ниже обе версии: выберите одну или объедините.»; «Все исполнители заняты. Повторите позже.» → «Сейчас проверяют другие решения. Код сохранён, нажмите проверку через минуту.»; «Нарушен порядок синхронизации прогресса.» and similar internal errors → «Записи пока только в этом браузере. Нажмите «Синхронизировать прогресс» ещё раз.»; «Серверные требования вне повторного банка: 3 / 10.» → «Проверено сервером: 3 из 10 заданий.»
- Files: 8 source files with text only: PracticePanel.tsx, PracticeCloudProvider.tsx, grading.ts, cloud.ts, cloud-drafts.ts, useLearningSync.ts, local-progress.ts, progress/PracticeProgress.tsx. Internal errors of progress-sync.ts are translated in one place, useLearningSync.ts. Tests that quote these texts change with them.
- Check: List all learner texts with a script before and after; none contains «выпуск», «каталог», «исполнитель», «событие» or a version number unless two versions are compared. Error codes and conditions stay the same.
- Risk: A softer text must not hide lost work: messages about unsaved code keep the file download.

### practice-P10. Optional: run JavaScript answers in the reader's own browser [L, obvious] solves P8
Before: a guest writes code and gets nothing. After, for JavaScript only: «Запустить на примерах» shows a table «Дано / Нужно / Вернул ваш код» or the error text, with the line «Это запуск в вашем браузере, а не зачёт. Он не записывается.» Python and Rust keep today's texts. Feasibility test: the reference JavaScript of all 412 exercises passed all 1001 open examples inside an isolated frame with a worker, in 66 ms.
- Files: 1 new small module in practice/, practice/PracticePanel.tsx, 1 new test. Function name and arguments come from the same rule as grader/parameters.mjs, comparison from grader/compare.mjs if it can be loaded in the browser.
- Check: Reference solutions pass, each starter fails with a clear message, an endless loop is stopped after about 2 seconds, the frame cannot read the page or its storage, and nothing is written to records. Chrome, Firefox and Safari.
- Risk: Owner decision: today the catalog states that learner code is not run here. It helps one language of three and the default is Python. Endless loops, learner errors, Firefox and Safari were not tested. It must not read as a pass.

## Not checked
- Real learners: nobody was watched. Harm marked as a guess is a guess.
- Signed-in states, server check, sync, sign-in return and email confirmation: read in source only. No sign-in and no code was sent.
- The published site: the local build has no cloud sign-in, so its texts «Вход сейчас недоступен…» and «Проверка кода на этом сайте пока выключена…» probably differ from what a published guest sees.
- Help steps 2 and 3 («Разбор», «Готовый код») were not opened; only step 1 was.
- Conflict, damaged-record and blocked-storage states were not produced in the browser.
- #transformer practice was opened and measured, but its question was not answered there.
- Whether a lesson address with ?topic= lands on the right part: my script scrolled the page back to the top, so this test says nothing.
- A real phone, its on-screen keyboard, touch, Safari, Firefox and a screen reader.
- The mock-up was made by changing the open page, not by building the code. Its numbers show the likely gain, not a finished layout.
- The published grade result next to the editor and its position on the screen.
