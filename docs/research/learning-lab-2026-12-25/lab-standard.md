# Lab standard and exact changes (direction labs-films)

**Status, 2026-12-25: section 1 is the adopted standard for new labs** and for every lab that is changed under B03 or B12 (proposal labs-films-11).
It is a checklist for the author, not a wrapper component. Labs that nobody has changed since then may still follow another order.
Section 2 names what release 1 built. Sections 3–5 are the proposals as they were written before release 1: they describe the old state, and [packages.md](packages.md) says which package takes each part.

Evidence files of the study (they are not in the repository): inventory.json (controls per route, 1280 and 390), react-390.json / react-1280.json (what changes when a slider moves and whether it is on screen), films.txt (63 templated film fixtures), films-run.log (11 films played to the end), films/*.jpg, shots/*.jpg.

## 1. The six-step standard (U02/U04, R02, R06) — built only from present parts

| Step | What the learner sees | Component that already exists |
|---|---|---|
| 1 Question | One line above the first control: "Попробуйте. <one task with numbers>" | paragraph pattern of RLCourse/GNNCourse/VAECourse ("Попробуйте."), Word2vecLab ("Первый опыт.") |
| 2 Predict | 3 options before the run | PredictionExperiment (run(prediction) may return a per-option explanation) |
| 3 Change one thing | The experiment sets every other control and names the one that changes | PredictionExperiment.run / ActionExercise.onStart |
| 4 See | "Сейчас: …" line next to the controls, sticky on phones; snapshot До/После | .neuron-live-result (Foundations.tsx:66), PredictionExperiment <dl> |
| 5 Explain | Feedback names the mistake with the learner's numbers | actionExerciseMath.ts check* functions (model), PredictionResult.explanation |
| 6 New case | Different numbers than film and lab | LessonAnimation "Новый случай" (Exercise) |

**Order on the page, as release 1 built it:** film → PredictionExperiment → ActionExercise, if the lesson has one → Question line → controls + "Сейчас" line.
The prediction stands before the action task, because the task can give the answer away: in backprop its hint says that a step against the gradient makes w smaller, and the prediction asks what a smaller w does to L.
The new case of step 6 is a part of the film block (LessonAnimation), so on the page it stands above the prediction. The numbers of the steps are not the order on the page.
`learning-lab/tests/base-predictions.test.ts` checks the order from the prediction to the controls in the four lessons of section 2. The optimizer lesson has no ActionExercise. Of these four lessons only neuron has a "Сейчас" line; the prediction shows «В начале опыта» and «В конце опыта» in all of them.
Rule for numbers: the prediction instance must differ from the film instance (R02). Film = worked, prediction = guided, ActionExercise = independent only if its numbers differ from the film.

## 2. Predictions of the four beginner lessons

Built in release 1: exactly one PredictionExperiment in each lesson, before the action task and the controls. Each one also has the answer «Пока не знаю», which gets an explanation without a verdict.
The source of truth is the code: `learning-lab/src/Foundations.tsx` (neuron, loss, backprop) and `learning-lab/src/Experiments.tsx` (optimizers).
Questions, answers, numbers and explanations of loss, backprop and optimizers are built as written below. The neuron prediction uses other numbers than the first draft; the text below is the built one.

### neuron (Foundations.tsx NeuronLesson, after the film, before ActionExercise)
Question line above the sliders:
«Попробуйте. Двигайте только смещение b и найдите место, где выход a меняется с нуля на число больше нуля. С числами корзины из начала урока такого места нет: сначала поставьте вес w₁ = −2.»
Checked: the basket is x = [2; 3], w = [2; 1], so z = 7 + b is never below 5. With w₁ = −2 the sum is −1 + b, and a changes at b = 1.
PredictionExperiment
- question: «Опыт поставит входы x = [3; 1], веса w = [1; −2] и активацию ReLU. Смещение b вырастет с −2 до 1. Каким станет выход a?»
- options: «Останется 0» / «Станет 1» / «Станет 2» / «Станет 3»   (correct: «Станет 2»)
- run: set x1=3, x2=1, w1=1, w2=−2, kind=relu, bias=1 (all inside slider ranges −3..3, −2..2, −2..2)
- before: «b = −2: z = 3 − 2 − 2 = −1, a = 0»; after: «b = 1: z = 3 − 2 + 1 = 2, a = 2»
- explanation by choice:
  - correct: «Сумма z выросла с −1 до 2. ReLU пропускает положительную сумму без изменений.»
  - «Останется 0»: «При b = 1 сумма уже больше нуля: z = 2. ReLU обнуляет только отрицательные суммы.»
  - «Станет 1»: «1 — это само смещение. К нему прибавляется сумма входов с весами: 3·1 + 1·(−2) = 1. Вместе 2.»
  - «Станет 3»: «b вырос на 3, но первая единица ушла на путь от −1 до 0: там выход ещё 0. Выше нуля осталось 2.»
  - «Пока не знаю»: «При b = −2 сумма 3 − 2 − 2 = −1, выход 0. При b = 1 сумма 3 − 2 + 1 = 2, и ReLU пропускает 2.»
Checked: 3·1 + 1·(−2) + (−2) = −1; 3·1 + 1·(−2) + 1 = 2.
Why not the first draft (x = [2; 1], w = [1; −2], b from −1 to 2): there 2·1 + 1·(−2) = 0, so a is equal to the new b, and the wrong rule «the answer is the new b» also gives the right answer. Rule for new predictions: a wrong method must not give the right answer.

### loss / MSE (Foundations.tsx LossLesson, after the MSE film)
Question line: «Попробуйте. Двигайте только ŷ₃. Насколько вырастет MSE, если промах вырастет с 1 до 2?» (answer visible in the table: вклад 1 → 4)
PredictionExperiment
- question: «Цели y = [1; 2; 3]. Что даст большую MSE: один промах на 2 или три промаха на 1?»
- options: «Один промах на 2» / «Три промаха на 1» / «Одинаково»   (correct: first)
- run: set ŷ = [1; 2; 1] (the state that stays in the lab); before = the three-misses case
- before: «ŷ = [0; 3; 2]: (1 + 1 + 1) / 3 = 1»; after: «ŷ = [1; 2; 1]: (0 + 0 + 4) / 3 ≈ 1,333»
- explanation: correct «Квадрат делает большой промах дороже: 2² = 4 больше, чем 1 + 1 + 1 = 3.»; «Три промаха на 1»: «Сумма промахов больше у трёх (3 против 2), но MSE складывает квадраты: 4 против 3.»; «Одинаково»: «Квадраты разные: 4 против 1 + 1 + 1 = 3.»
Checked: 4/3 = 1,333…; 3/3 = 1. Slider range −1..5 holds all values.

### backprop (Foundations.tsx BackpropLesson, after the film)
Question line: «Попробуйте. Поставьте x = 1 и y = 2. Двигайте только вес w и найдите два места, где потеря L равна нулю.» (w = 1 and w = −2: q² + q = 2 in both, so L = 0)
The first text asked in which direction w must go. The prediction above it already gives that answer.
PredictionExperiment
- question: «Здесь q = x·w, p = q·q + q, а потеря L растёт, когда p уходит от цели y. Опыт поставит x = 1,2, y = 1 и уменьшит вес w с 0,8 до 0,7. Что будет с потерей L?»
- options: «Уменьшится» / «Увеличится» / «Не изменится»   (correct: «Уменьшится»)
- before: «w = 0,8: p = 1,882, L = 0,389»; after: «w = 0,7: p = 1,546, L = 0,149»
- explanation: correct «Градиент ∂L/∂w ≈ 3,09 положительный: меньше w — меньше L.»; «Увеличится»: «Знак градиента показывает, куда L растёт. Здесь он положительный (≈ 3,09), значит L растёт при росте w, а мы w уменьшили.»; «Не изменится»: «w входит в q = x·w, а q входит в оба пути к p. Изменение w доходит до L.»
Checked: q=0,96, p=0,9216+0,96=1,8816, L=½·0,8816²=0,3886; ∂L/∂w = 0,8816·(2·0,96+1)·1,2 = 3,0891; w=0,7: q=0,84, p=1,5456, L=½·0,5456²=0,1488.

### optimizers (Experiments.tsx OptimizerLesson)
The sentence that gave the answer away («Попробуйте η = 0,30: SGD начнёт удаляться по крутой оси y.») is deleted.
Question line above the controls: «Попробуйте. Нажмите «Один шаг» три раза и сравните столбец L у трёх методов.»
PredictionExperiment
- question: «Опыт поставит скорость обучения η = 0,30 и сделает один шаг SGD из точки (−3; 1,5). В этой точке потеря L = 13,5. Что будет с потерей?»
- options: «Вырастет» / «Уменьшится» / «Не изменится»   (correct: «Вырастет»)
- before: «Шаг 0: x = −3, y = 1,5, L = 13,5»; after: «Шаг 1: x = −2,1, y = −2,1, L = 19,845»
- explanation: correct/any: «По оси y шаг равен 0,30 · 12 = 3,6. До минимума было только 1,5. Точка перелетела минимум: y = 1,5 − 3,6 = −2,1, и оказалась дальше, чем была.»
Checked in the running product (act.mjs): SGD step 1 at η=0,30 → "-2,1; -2,1 | 19,845".

## 3. Film block (LessonAnimation.tsx) — one change for all 71 films
A. Caption line. Add `default`-less hidden track reading: on mount set `video.textTracks[0].mode = 'hidden'`, listen to `cuechange`, render the active cue text in `<p class="lesson-animation-caption" aria-live="off">` directly under the video (min-height 2 lines, so the layout does not jump). Reason: films are silent and the track mode is 'disabled' by default (measured), so the default learner sees zero words.
B. End panel. On `ended` render (same slot as the question panel):
   «Ролик закончился. Что дальше?» + the two existing buttons «Применить числа ролика в лаборатории ↓» and «Новый случай с другими числами» (opens the existing details and focuses it) + «Смотреть сначала».
C. Collapse chrome. Move «Видео не запускается?» and «Просмотр и возврат настроек» into one closed details «Помощь с видео»; remove the duplicate bottom jump button when "Применить числа…" is present (both scroll to the same target). Buttons in the section: 12 → 9, details: 4 → 3.
D. Poster. Regenerate poster.png from the frame at chapters[0].frame (the "before" state) with the existing render-assets pipeline frame stream, or drop the poster attribute where regeneration is not possible. Seen: mse poster shows «1/2 → 1/6» (the answer to the pause question); neuron poster shows the final b = 2, a = 1.
E. Options of the pause question (fixture.json `lesson.question.options`, text only, no re-render): make the three options the same length class; never let the correct one be the only long one (31 of 63); where possible replace bare «Нет»/«Да» with two statements. Template: «Нет: <reason>» / «Да: <plausible wrong reason>» / «<third plausible statement>», each 4–8 words.
   Example cnnforward: «Нет: один фильтр идёт по всем окнам» / «Да: у каждого окна свой фильтр» / «Да, но только на краях картинки».
   Example clip (2 options today): «Нет: учатся оба проектора» / «Да: текст только читается» / «Учится только текст».

## 4. Phone rule (U07): result must be on screen with the control
`.neuron-live-result` pattern → shared class `.lab-live` in range-control.css: `position: sticky; bottom: 0` inside the controls panel at max-width 767px. Add the line to labs where at 390 px only the slider's own badge changes in view (react-390.json): neuron x/w sliders (10 changes, 1–3 in view), backprop (7 changes, 1 in view; also at 1280), architectures (17–34, 1), frontiers CLIP (26, 1), gnn (3, 1), rl (2–6, 1).
Texts: backprop «Сейчас: p = 1,882 → L = 0,389»; architectures «Сейчас: выход = …»; rl «Сейчас: V(старт) = …» (use the first number of the result table of each lab).

## 5. ActionExercise (ActionExercise.tsx)
- Phone: check button is 1252 px below the b slider (neuron, 390 px). While `active`, render a compact sticky bar inside the lesson («Задание: только b, нужно a > 0 · [Проверить действия]») using the same `.lab-live` slot.
- First failed check gives the answer («Нужно b > 1»). Two-level feedback: 1st fail → direction only («Сейчас z = −1, a = 0. Выход появится, когда z станет больше нуля. Увеличьте b.»); 2nd fail → today's text with the threshold.
- Neuron exercise uses the film's numbers (x=[1;2], w=[1;−1]) and the film transcript states the threshold b = 1 → label it «Тренировка на примере ролика» or change NEURON_PRACTICE_START to x=[2;1], w=[−1;1], b=0 (z = −2 + 1 + b = −1 + b; threshold stays b > 1, feedback strings `z = −1 + b` stay correct).
