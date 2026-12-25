# R05 / B13 (stage B): the early small project in «Первые шаги»

Backlog ids: B13 (early part), R05, interface rules U02/U04 (same shell, no project builder).
Code read: the branch `release/learning-lab-r3` at the published release 2.
Numbers: `check-project.mjs` in this folder — run after the critique, all assertions pass (output in section 2.5).
Revision 2: the plan after two critics. Every issue has one line in section 8.

**Built.** The page is `#start?topic=p1`; the texts and the code are in [missions.md](missions.md) and `learning-lab/src`. When they differ from this plan, the code is right. The build added two things that the plan excludes, because a phone screen showed the need:
- `first-steps.css`: a long option of a choice has 6 px above and below it, and the radio button keeps its size. Without it the options of 4.3 ran together at 390 and 320 px. Options of one line look as before.
- `FirstSteps.tsx`, `rich`: «№» stays on one line with its number. In the second field label of both cases a no-break space does the same.

A review of the build changed four more things:
- The wrong option about the only best answer named the answer of the first field («Считать ответ 6…», «…ровно посередине…»). Now both cases have the same options without a number.
- The bridge to `#neuron` said «вклады … вес». A weight is «баллы за одну штуку», so the text names that pair.
- In a low window the new hint, the solution and the verdict of a prediction are scrolled into view (`FirstSteps.tsx`, `PredictionExperiment.tsx`), and `first-steps.css` keeps the label of a focused field in view. This holds for the missions too, and the verdict for every page with a prediction.
- The second press of a double click no longer takes the focus from an unfinished answer or from a pressed button, and the second click neither opens another hint nor clears the result of a prediction.

Design in one paragraph: the project is a ninth page of `#start` with the id `p1`. It is drawn by the existing mission shell from the same data shape (`MissionContent`), keeps the four step names, and is stored as one more entry of `missions` in the record `rustml-first-steps-v1`. It is not a mission: the list and the texts keep «восемь миссий», the position line says «Проект после восьми миссий». No new component, no new block type, no CSS, no change in `firstStepsRecord.ts`. One small shell extension (section 5.6 item 8): on the project page the steps «Новый случай» and «Итог» wait for the prediction, because they continue the same story and would name its answer.

---

## 1. Learning goal

After the project the learner has gone once through a whole small data task (question, data, choice of the input together with fitting, freezing, new examples) and has met one honest limit: two records with the same recorded input and different targets cannot both be matched by a fixed rule. The learner computes that the known measure does not pick one answer for them, and chooses to find out the cause instead of naming one.

| Step of the shell | What the learner does | The one new idea |
|---|---|---|
| Пример | Reads the question and a table of four invented flashlights with two number columns. | The word «признак»: a property that can be the input of a rule. |
| Прогноз и опыт | Predicts which feature gives the smaller total miss; sees the totals of all settings for both features; reads that setting 3 is frozen and hits a new flashlight. | A feature is chosen by meaning and then checked with the measure. |
| Новый случай (opens after the prediction) | Gets checking examples: two flashlights with the same number of batteries and different hours. Types the answer of the rule and three total misses; chooses what to do next. | Same recorded input + different targets: no fixed rule hits both, and the total miss ties for 5, 6 and 7. |
| Итог (opens after the prediction) | Reads the one limitation, three things to find out, the note on the measure, the note on used checking examples. | Checking examples that changed the rule cannot be the final check. |

What this does NOT teach: averages, squared errors or any other measure (only a pointer to «Функции потерь»); rules with two features at once; real data collection; noise as a model; derivatives; code. It does not say that the learner has mastered anything: the record keeps help, own solution and the second case apart, as in the missions.

---

## 2. The story and all numbers

Story: «Сколько часов светит фонарик?» All flashlights and numbers are invented, and the page says so twice (paragraph and table captions). Things only: no people, no photos, no files.

Rule family (known from mission 3): hours = setting × input. Settings tried: 1, 2, 3, 4.

**Rule for all records of the page (issue L1):** no training flashlight and no exactly matched checking flashlight has 2 or 3 batteries. These are the inputs of the two conflicting cards of cases A and B. A third known record with such an input breaks the tie (records 5, 6, 7 → the answer 6 is the only best one, total 2 against 3). The script and test 3 assert this rule for both cases at once, because a learner can open both.

### 2.1 Training records (step «Пример»)

| Фонарик | Батареек | Наклеек на корпусе | Светил, часов |
|---|---|---|---|
| № 1 | 1 | 4 | 3 |
| № 2 | 4 | 5 | 12 |
| № 3 | 6 | 7 | 18 |
| № 4 | 7 | 1 | 21 |

### 2.2 Total miss of every setting for every feature (step «Прогноз и опыт»)

| Настройка | Вход — батарейки | Вход — наклейки |
|---|---|---|
| 1 | 36 | 39 |
| 2 | 18 | 30 |
| 3 | **0** | 33 |
| 4 | 18 | 48 |

- Batteries: best setting 3, total miss 0, unique.
- Stickers: best setting 2, total miss 30, unique. No sticker setting from 1 to 12 gets below 30. No sticker setting from 1 to 4 hits any record.
- Worked line on the page: setting 2 with stickers answers 8, 10, 14, 2; recorded 3, 12, 18, 21; misses 5, 2, 4, 19; together 30.
- Text of the option «С числом наклеек»: № 3 has the most stickers (7) and 18 hours; № 4 has one sticker and the longest light (21).
- New flashlight № 5: 5 batteries, 2 stickers, 15 hours. Battery rule: 5 × 3 = 15, miss 0. Sticker rule: 2 × 2 = 4, miss 11. No training row has 5 batteries or 2 stickers.

### 2.3 Checking cards (step «Новый случай»)

| | Case A | Case B |
|---|---|---|
| Exact checking flashlight | № 5: 5 batteries, 15 h, rule 15 | № 8: 8 batteries, 24 h, rule 24 |
| Two cards with the same input | № 6 and № 7: 2 batteries; 5 h and 7 h | № 9 and № 10: 3 batteries; 7 h and 11 h |
| Answer of the frozen rule | 2 × 3 = 6 | 3 × 3 = 9 |
| Total miss of the rule | 1 + 1 = 2 | 2 + 2 = 4 |
| Total miss of the lower record as answer | 5: 0 + 2 = 2 | 7: 0 + 4 = 4 |
| Total miss of the higher record as answer | 7: 2 + 0 = 2 | 11: 4 + 0 = 4 |
| Every whole answer between the records | 5, 6, 7 → 2 | 7, 8, 9, 10, 11 → 4 |
| One step outside | 4 or 8 → 4 | 6 or 12 → 6 |
| Right fields | 6, 2, 2, 2 | 9, 4, 4, 4 |

Case A is the required case of R05 word for word: recorded input 2, targets 5 and 7, answers 5, 6, 7 → total miss 2. № 8 was «4 batteries, 12 h» in revision 1; it is now 8 batteries, because № 2 of the new training table has 4 batteries and a checking flashlight should not repeat a training input.

### 2.4 Distractors, one named mistake each

| Field | Wrong number A | Wrong number B | Mistake |
|---|---|---|---|
| 1, answer of the rule | 5, 7 | 7, 11 | copied a record from the card |
| 1 | (5, collides with the card) | 6 | «прибавить 3» instead of «по 3 за каждую» |
| 2, total miss of the rule | 0 | 0 | misses with signs cancel (+1 and −1; +2 and −2) |
| 2 | 1 | 2 | the miss of one flashlight only |
| 3 and 4 | 0 | 0 | counted only the card that the answer hits |

Known collision, checked by the script: in case A «2 + 3» gives 5, the same number as the record of № 6. Therefore the message for 5 and 7 in both cases names the rule too («за каждую батарейку 3 часа»), and only case B has a separate «прибавить 3» message.

### 2.5 Script output

```
case A: rule 6; totals for answers 4..8: 4 2 2 2 4 | right fields 6 2 2 2 | exact № 5: 5 × 3 = 15
case B: rule 9; totals for answers 6..12: 6 4 4 4 4 4 6 | right fields 9 4 4 4 | exact № 8: 8 × 3 = 24
batteries totals 36 18 0 18 → best 3 | stickers totals 39 30 33 48 → best 2
flashlight 5: batteries rule 15 stickers rule 4 recorded 15
choice: page order 2 0 1 | lengths 73/75/64
prediction: page order Одинаково | С числом батареек | С числом наклеек
record: the published firstStepsRecord.ts reads, labels and keeps missions.p1
all assertions passed
```

Run in this folder: `node check-project.mjs ../../../learning-lab`. With the path it also imports the published `src/optionOrder.ts` and `src/firstStepsRecord.ts`. The script asserts:
- all eight totals of 2.2, uniqueness of both best settings, the worked line, the numbers of the explanations;
- no known record (training rows, № 5, № 8) has the input of the cards of case A or of case B; the mutation «one more record 2 batteries, 6 hours» gives the totals 3, 2, 3 for the answers 5, 6, 7;
- flashlight № 5 for both rules; № 5 and № 8 are exact and have inputs that the training rows lack;
- for A and B: no answer from 0 to 20 hits both cards, every answer between the records ties, every answer outside is worse; every distractor differs from the right number of its field; the «прибавить 3» collision in A and its absence in B;
- the page order of the options of 4.3/4.4: the right option is not the first radio button and not the longest text, and no option names the answer of the rule; the right option of the prediction is not the first;
- the storage claims of section 5.4; an opened project without a case event has no `instances` (this keeps the case closed, 5.6 item 8); with blocked storage `writeMission` still returns the record with the result.

---

## 3. The exact place

- Address: `#start?topic=p1`. New id; the addresses `#start` and `#start?topic=m1` … `m8` do not change.
- Heading (`h2#start-mission`): «Проект: сколько часов светит фонарик».
- Mission list: a ninth button after the eight, without a number: **Проект: сколько часов светит фонарик** + label. Group `aria-label` «Миссии» becomes «Миссии и проект». Labels of the project: «не открыт», «открыт», «решено с подсказкой», «решено после исправления», «решено самостоятельно» (the first two lose the feminine ending).
- Position line of every step: «Проект после восьми миссий · шаг N из 4». Missions keep «Миссия N из 8 · шаг N из 4».
- Step names stay: «Пример», «Прогноз и опыт», «Новый случай», «Итог». No override per page.
- Intro of `#start`, first paragraph, one sentence added at the end: «После миссий — один маленький проект о данных.» The second paragraph («После восьми миссий ты будешь понимать…») does not change.
- From mission 8: the summary of mission 8 no longer ends with the link to `#neuron`. It ends with the bridge line below and a primary button «Дальше — «Проект: сколько часов светит фонарик» →» (same `next` handler as «Следующая миссия»).
  - New `missions.m8.bridge`: «Дальше — маленький проект: в нём все шаги идут подряд, от вопроса до проверки. Проект можно пропустить: урок «Нейрон и слои» открыт и без него.» (No «Восемь миссий позади»: mission 8 can be the first one that a learner opens.)
- Bridge to `#neuron`: at the end of the project, with the text of 4.5 and the existing link «Дальше: один нейрон считает так же →» (`href="#neuron"`, class `first-steps-bridge`). The page still has exactly one `href="#neuron"`. The bridge line and the link do not wait for the prediction.
- Why after mission 8 and not mission 9: the published texts and tests say «восемь миссий», «Миссия N из 8»; the project uses missions 3, 6, 7, 8 and adds no arithmetic; R05 says «после первого маршрута, до производных».
- Search: `searchConcepts.ts` adds the project title to the text of the lesson «Первые шаги», next to the mission names. Measured on the published code (a script outside the repository): «фонарик», «проект», «батарейки», «проверочные примеры» find nothing. After the change «фонарик», «проект» and the full title lead to `#start` (predicted from the same path that the mission names use; not run). «признак» keeps its present first hit: not changed. The search result opens `#start`, not `?topic=p1` (same as for mission names).

---

## 4. Every visible text

Format of the data is the existing one: a string is a paragraph, `**…**` is bold. The project has no picture: everything is text or a table with a caption (`th scope`, `caption`, `TableScroll`), so no picture needs a text alternative.

Words: the action is called «закрепить / закреплена / закрепление», as in mission 4. The word «фиксация» is not used anywhere.

### 4.1 Пример (`missions.p1.example`)

1. «Это маленький проект. В нём все шаги идут подряд: вопрос, данные, выбор входа и подбор настройки, проверка на новом.»
2. «**Вопрос.** Сколько часов светит фонарик?»
3. «**Данные.** Вот записи о четырёх фонариках. Эти фонарики и числа придуманы для урока: никто их не измерял. В настоящем проекте данные сначала собирают, и это отдельная работа.»
4. Table. Caption: «Записи о четырёх фонариках (придуманные)». Head: «Фонарик», «Батареек», «Наклеек на корпусе», «Светил, часов». Rows: «№ 1» 1, 4, 3; «№ 2» 4, 5, 12; «№ 3» 6, 7, 18; «№ 4» 7, 1, 21.
5. «У каждого фонарика записаны два свойства: сколько в нём батареек и сколько наклеек на корпусе. Свойство, которое может стать входом правила, называют **признаком**. Здесь два признака, и оба записаны числом.»
6. «Третье число — сколько часов фонарик светил. Его правило должно называть само.»
7. «Правило будет простым, как у автомата из миссии 3: за каждую батарейку (или за каждую наклейку) — одно и то же число часов. Это число — **настройка** правила. Осталось решить, какой признак взять как вход.»

### 4.2 Прогноз и опыт (`missions.p1.predict`)

- `intro`: «Компьютер подберёт настройку два раза: сначала вход — число батареек, потом вход — число наклеек. Каждый раз он проверит настройки 1, 2, 3 и 4 и оставит ту, у которой общий промах меньше всех. Общий промах — это сколько часов не совпало у всех четырёх фонариков вместе.»
- `question`: «С каким признаком общий промах лучшей настройки будет меньше?»
- `options`: «С числом батареек», «С числом наклеек», «Одинаково». `correct: 0`. No `lucky`, no `lab`. Page order (run): «Одинаково», «С числом батареек», «С числом наклеек».
- «Пока не знаю» comes from the shell.
- `before`: «Ни один признак не проверен.»
- `after`: «Батарейки: лучшая настройка 3, общий промах 0. Наклейки: лучшая настройка 2, общий промах 30.»
- `explanations`:
  - 0: «С батарейками настройка 3 попала во все четыре записи: 3, 12, 18 и 21 час. Общий промах 0. С наклейками самый маленький общий промах — 30.»
  - 1: «Посмотри на фонарики № 3 и № 4. У № 3 наклеек больше всех — 7, а светил он 18 часов. У № 4 всего одна наклейка, а светил он дольше всех — 21 час. Числа наклеек и часов не идут вместе. С наклейками лучший общий промах 30, с батарейками — 0.»
  - 2: «Признаки разные, и промахи получились разные. С батарейками лучший общий промах 0, с наклейками — 30.»
- `unsure`: «Компьютер проверил оба признака. С батарейками лучшая настройка 3, её общий промах 0. С наклейками лучшая настройка 2, её общий промах 30.»
- `outcome` (shown after the prediction):
  1. Table. Caption: «Общий промах каждой настройки для двух признаков, часов». Head: «Настройка», «Вход — батарейки», «Вход — наклейки». Rows: 1: 36, 39; 2: 18, 30; 3: 0, 33; 4: 18, 48. The numbers are computed with `totalMiss`, not typed.
  2. «Как получено одно число таблицы. Настройка 2, вход — наклейки: правило отвечает 8, 10, 14 и 2 часа. Записано 3, 12, 18 и 21. Промахи 5, 2, 4 и 19. Вместе 30.»
  3. «**Выбор признака.** Берём число батареек. Так подсказывает смысл: свет даёт батарейка, а не наклейка. И так показала мерка: общий промах 0 против 30. Догадка по смыслу может быть ошибочной, поэтому мы проверили её меркой.»
  4. «**Закрепляем.** Настройка 3 закреплена. Правило: за каждую батарейку 3 часа света. Дальше мы его не меняем.»
  5. «**Новый пример.** Фонарик № 5 компьютер при подборе не видел: 5 батареек, 2 наклейки, светил 15 часов. Закреплённое правило отвечает 5 × 3 = 15. Совпало. Правило с наклейками ответило бы 2 × 2 = 4: промах 11 часов.»

### 4.3 Новый случай, case A (`missions.p1.cases.A`)

Before the prediction the step shows only (shell text, 5.6 item 8): «Этот шаг продолжает опыт. Сначала сделай прогноз в шаге «Прогноз и опыт». Можно выбрать «Пока не знаю».»

- `story`:
  1. «Правило закреплено: за каждую батарейку 3 часа света. Теперь его проверяют на новых фонариках. Компьютер не видел их, когда подбирал настройку. Такие примеры называют **проверочными**.»
  2. «Фонарик № 5 правило угадало точно. А у фонариков № 6 и № 7 записано одно и то же число батареек — 2. Но светили они по-разному: 5 часов и 7 часов.»
  3. «Правило видит только число батареек. Для обоих фонариков оно даст один и тот же ответ.»
- `picture` (a table block): caption «Проверочные фонарики (придуманные)». Head: «Фонарик», «Батареек», «Светил, часов», «Ответ правила». Rows: «№ 5» 5, 15, 15; «№ 6» 2, 5, «?»; «№ 7» 2, 7, «?».
- `fields`:
  1. «Ответ правила для 2 батареек, часов» → 6
  2. «Общий промах правила на фонариках № 6 и № 7» → 2
  3. «Общий промах на них же, если бы правило ответило 5» → 2
  4. «Общий промах на них же, если бы правило ответило 7» → 2
- `choice`: question «Представь, что эти записи настоящие. Что стоит сделать дальше?». Options in the data (index 0 is right):
  0. «Выяснить причину: ошибка в записи, пропущенный признак или другие условия»
  1. «Считать ответ правила единственным лучшим: его общий промах самый маленький»
  2. «Записать, что причина — случайность, и больше ничего не выяснять»

  Page order from the real `optionOrder` (run): 2, 0, 1, so the right option is the second radio button. Lengths 73/75/64: the right one is not the longest.
- `hints` (they name no answer, as in the missions; only the solution does):
  1. «Ответ правила: число батареек умножь на настройку 3. Общий промах — это два промаха вместе: у фонарика № 6 и у фонарика № 7.»
  2. «Батареек 2, за каждую 3 часа. Сравни ответ правила с записью № 6 (5 часов) и с записью № 7 (7 часов): сколько часов не совпало у каждого? Так же посчитай для ответа 5 и для ответа 7.»
- `solution`: «Правило отвечает 2 × 3 = 6. Общий промах 1 + 1 = 2. Ответ 5 дал бы 0 + 2 = 2. Ответ 7 дал бы 2 + 0 = 2. У этих трёх ответов один и тот же общий промах: по этой мерке 6 не лучше, чем 5 или 7. А ответ 4 или 8 дал бы 4. Попасть в обе записи нельзя: вход один, а часов записано два разных числа. Дальше стоит выяснить, почему записи разные: нет ли ошибки, не пропущен ли признак, одинаковые ли были условия.»
- Wrong-answer messages (checked in this order; the first that applies is shown):

| Condition | Message |
|---|---|
| field 1 is 5 or 7 | «Это число записано у фонарика. А спрашивают ответ правила: за каждую батарейку 3 часа, батареек 2.» |
| field 1 other | «Настройка 3 закреплена. Ответ правила — число батареек, умноженное на 3.» |
| field 2 is 0 | «У фонарика № 6 правило дало на 1 час больше, у № 7 — на 1 час меньше. Они не гасят друг друга. Это два промаха: 1 + 1 = 2.» |
| field 2 is 1 | «1 — это промах только у одного фонарика. Сложи промахи у обоих.» |
| field 2 other | «Правило отвечает 6. Сравни 6 с каждой записью: 5 часов и 7 часов. Потом сложи два промаха.» |
| field 3 is 0 | «Ответ 5 точно попал в запись фонарика № 6. Но у № 7 записано 7: не хватает 2. Общий промах 0 + 2 = 2.» |
| field 3 other | «Сравни ответ 5 с каждой записью: 5 часов и 7 часов. Потом сложи два промаха.» |
| field 4 is 0 | «Ответ 7 точно попал в запись фонарика № 7. Но у № 6 записано 5: лишних 2. Общий промах 2 + 0 = 2.» |
| field 4 other | «Сравни ответ 7 с каждой записью: 5 часов и 7 часов. Потом сложи два промаха.» |
| choice is option 1 («…единственным лучшим…») | «Числа верные. Посмотри на них: ответы 5, 6 и 7 дают один и тот же общий промах 2. По этой мерке 6 не лучше, чем 5 или 7.» |
| choice is option 2 («…случайность…») | «Числа верные. Но двух фонариков мало, чтобы назвать причину. Может быть, это случайность. А может быть, ошибка в записи или отличие, которого нет в таблице. Сначала это надо выяснить.» |

Unfinished entries, verdicts («Верно. Ты решил это сам, с первой попытки.» and the others), help buttons and «Другой случай» come from the shell. One shell string changes for all pages (5.6 item 9): after both cases the page says «Новых случаев здесь пока нет.»

### 4.4 Новый случай, case B (`missions.p1.cases.B`)

- `story`:
  1. «Правило закреплено: за каждую батарейку 3 часа света. Его проверяют на другой коробке новых фонариков. Компьютер не видел их, когда подбирал настройку. Такие примеры называют **проверочными**.»
  2. «Фонарик № 8 правило угадало точно. А у фонариков № 9 и № 10 записано одно и то же число батареек — 3. Но светили они по-разному: 7 часов и 11 часов.»
  3. «Правило видит только число батареек. Для обоих фонариков оно даст один и тот же ответ.»
- `picture`: caption «Проверочные фонарики из другой коробки (придуманные)». Same head. Rows: «№ 8» 8, 24, 24; «№ 9» 3, 7, «?»; «№ 10» 3, 11, «?».
- `fields`:
  1. «Ответ правила для 3 батареек, часов» → 9
  2. «Общий промах правила на фонариках № 9 и № 10» → 4
  3. «Общий промах на них же, если бы правило ответило 7» → 4
  4. «Общий промах на них же, если бы правило ответило 11» → 4
- `choice`: the same question. Options: 0. «Выяснить причину: ошибка в записи, пропущенный признак или другие условия»; 1. «Считать ответ правила единственным лучшим: его общий промах самый маленький»; 2. «Записать, что причина — случайность, и больше ничего не выяснять». Page order (run): 2, 0, 1.
- `hints`:
  1. «Ответ правила: число батареек умножь на настройку 3. Общий промах — это два промаха вместе: у фонарика № 9 и у фонарика № 10.»
  2. «Батареек 3, за каждую 3 часа. Сравни ответ правила с записью № 9 (7 часов) и с записью № 10 (11 часов): сколько часов не совпало у каждого? Так же посчитай для ответа 7 и для ответа 11.»
- `solution`: «Правило отвечает 3 × 3 = 9. Общий промах 2 + 2 = 4. Ответ 7 дал бы 0 + 4 = 4. Ответ 11 дал бы 4 + 0 = 4. У этих трёх ответов один и тот же общий промах: по этой мерке 9 не лучше, чем 7 или 11. А ответ 6 или 12 дал бы 6. Попасть в обе записи нельзя: вход один, а часов записано два разных числа. Дальше стоит выяснить, почему записи разные: нет ли ошибки, не пропущен ли признак, одинаковые ли были условия.»
- Wrong-answer messages:

| Condition | Message |
|---|---|
| field 1 is 7 or 11 | «Это число записано у фонарика. А спрашивают ответ правила: за каждую батарейку 3 часа, батареек 3.» |
| field 1 is 6 | «Правило не «прибавить 3», а «по 3 часа за каждую батарейку».» |
| field 1 other | «Настройка 3 закреплена. Ответ правила — число батареек, умноженное на 3.» |
| field 2 is 0 | «У фонарика № 9 правило дало на 2 часа больше, у № 10 — на 2 часа меньше. Они не гасят друг друга. Это два промаха: 2 + 2 = 4.» |
| field 2 is 2 | «2 — это промах только у одного фонарика. Сложи промахи у обоих.» |
| field 2 other | «Правило отвечает 9. Сравни 9 с каждой записью: 7 часов и 11 часов. Потом сложи два промаха.» |
| field 3 is 0 | «Ответ 7 точно попал в запись фонарика № 9. Но у № 10 записано 11: не хватает 4. Общий промах 0 + 4 = 4.» |
| field 3 other | «Сравни ответ 7 с каждой записью: 7 часов и 11 часов. Потом сложи два промаха.» |
| field 4 is 0 | «Ответ 11 точно попал в запись фонарика № 10. Но у № 9 записано 7: лишних 4. Общий промах 4 + 0 = 4.» |
| field 4 other | «Сравни ответ 11 с каждой записью: 7 часов и 11 часов. Потом сложи два промаха.» |
| choice is option 1 | «Числа верные. Посмотри на них: ответы 7, 9 и 11 дают один и тот же общий промах 4. По этой мерке 9 не лучше, чем 7 или 11.» |
| choice is option 2 | the same text as in case A |

### 4.5 Итог (`missions.p1.summary`, `missions.p1.bridge`)

Before the prediction the step shows instead of the summary (shell text, 5.6 item 8): «Итог откроется после прогноза.» The bridge line and the link below it are always shown.

1. «**Запомни одно:** правило знает только свой вход. Если у двух примеров вход одинаковый, а записанные ответы разные, закреплённое правило ответит обоим одинаково. Совпасть сразу с двумя записями оно не может.»
2. «**Что можно выяснить, если такие две записи встретятся в настоящих данных:**»
3. List (`points`):
   - «нет ли ошибки в записи: может быть, кто-то записал не то число;»
   - «нет ли признака, которого не хватает в таблице: например, батарейки были новые или старые;»
   - «одинаковые ли были условия: например, один фонарик светил на холоде.»
4. «По двум записям причину не назвать. Случайность — тоже только одна из догадок.»
5. «**Про мерку.** Самый маленький общий промах получился сразу у нескольких ответов: у каждого из двух записанных чисел и у всех чисел между ними. Одного лучшего ответа эта мерка не дала. Есть и другие мерки, с ними выбор может стать другим. О них — в уроке «Функции потерь».»
6. «**Про проверочные примеры.** Допустим, из-за этих фонариков ты изменил правило: взял другую настройку или добавил признак. Значит, они уже повлияли на твой выбор. Для новой итоговой проверки нужны другие фонарики — те, которых ты не видел, когда менял правило.»
7. «**Шаги проекта по порядку:**»
8. Numbered list (`steps`):
   - «Вопрос: сколько часов светит фонарик.»
   - «Данные: записи о четырёх фонариках.»
   - «Выбор признака и подбор настройки: сравнили общий промах двух признаков, взяли число батареек и настройку 3.»
   - «Закрепление: правило больше не меняется.»
   - «Новые примеры: проверочные фонарики.»
   - «Ограничение: правило не различает фонарики с одинаковым входом.»
9. «**Чего здесь не было:**»
10. List (`points`): «настоящих измерений: все числа придуманы;», «правил с двумя признаками сразу;», «других мерок, кроме общего промаха.»

`bridge` (new text; the old bridge of mission 8 said «те же вклады и добавка», and nothing above it on the project page is called so): «В уроке «Нейрон и слои» итог тоже складывают из вкладов и добавки, как в миссиях 1 и 5. Но слова там другие: баллы за одну штуку называют весом, а добавку — смещением. Там появятся дробные числа и числа меньше нуля. Если станет трудно — возвращайся сюда.»
Then the existing link «Дальше: один нейрон считает так же →».

---

## 5. Code, file by file

Tier for all code steps: `opus` (one engineer). One step = one verifiable change.

### 5.1 `learning-lab/src/lessonList.ts`
Add one line after `missionTitles`:
```ts
/** The small project after the missions. It is not a mission: the texts keep «восемь миссий». */
export const projectTitle = 'Проект: сколько часов светит фонарик';
```
`missionTitles` and the hint of `start` do not change (the hint is still true).

### 5.2 `learning-lab/src/searchConcepts.ts`
Import `projectTitle`; in line 123 replace `Object.values(missionTitles).join('. ')` with `[...Object.values(missionTitles), projectTitle].join('. ')`.

### 5.3 `learning-lab/src/firstStepsMath.ts`
1. Import and re-export `projectTitle`; add
   ```ts
   /** Every page of #start: the eight missions, then the project. */
   export const pageTitles = { ...missionTitles, p1: projectTitle };
   export type MissionId = keyof typeof pageTitles;
   ```
   (replaces `export type MissionId = keyof typeof missionTitles`).
2. Data of the project:
   ```ts
   /**
    * The project: hours of light of a flashlight. `train` gives the same four flashlights with each feature as the input.
    * No known record may have the input of `cards`: a third record with that input breaks the tie that the case shows.
    */
   export const project = {
     settings: [1, 2, 3, 4],
     train: { batteries: [[1, 3], [4, 12], [6, 18], [7, 21]], stickers: [[4, 3], [5, 12], [7, 18], [1, 21]] } satisfies Record<string, Examples>,
     /** The frozen setting for the batteries. */
     setting: 3,
     /** Two checking flashlights with the same number of batteries and different hours. */
     cards: { A: { input: 2, hours: [5, 7] }, B: { input: 3, hours: [7, 11] } } satisfies Record<InstanceId, { input: number; hours: number[] }>,
   };
   /** Total miss of one answer on the hours of several records. */
   export const answerMiss = (answer: number, hours: number[]): number => hours.reduce((sum, recorded) => sum + Math.abs(answer - recorded), 0);
   ```
3. Messages: `const cardMistakes: Record<InstanceId, { card: string; added?: string; rule: string; cancel: string; half: string; recount: string; exact: [string, string]; other: [string, string]; middle: string }>` with the literal texts of 4.3 and 4.4, and `const onlyGuess = 'Числа верные. Но двух фонариков мало…'` for option 2.
4. `checkMission`: a new branch before the final `else` (which is missions 3 and 4). Add to the doc comment: «p1 — answer of the rule, its total miss, total miss of the lower and of the higher record as the answer, chosen option (the first one is right)».
   ```ts
   } else if (id === 'p1') {
     const { input, hours } = project.cards[instance], text = cardMistakes[instance], rule = project.setting * input, total = answerMiss(rule, hours);
     if (answers[0] !== rule) return wrong(hours.includes(answers[0]) ? text.card : answers[0] === input + project.setting && text.added || text.rule);
     if (answers[1] !== total) return wrong(answers[1] === 0 ? text.cancel : answers[1] === total / 2 ? text.half : text.recount);
     for (const [index, recorded] of hours.entries())
       if (answers[2 + index] !== answerMiss(recorded, hours)) return wrong(answers[2 + index] === 0 ? text.exact[index] : text.other[index]);
     if (answers[4] !== 0) return wrong(answers[4] === 1 ? text.middle : onlyGuess);
   }
   ```
   In case A `hours.includes(5)` is tested first, so the collision «2 + 3 = 5» gets the card message; A has no `added`.

### 5.4 `learning-lab/src/firstStepsRecord.ts`
No change. The project is stored as `missions.p1 = { openedAt, instances: { A?, B? } }` by the existing `writeMission(storage, 'p1', …)`; `MissionId` now admits `'p1'`.
Why both versions read it (proved by the script against the published file):
- the published `isRecord` checks `Object.values(missions).every(isMission)` and does not check the keys, so an entry `p1` with instances `A`/`B` and `contentVersion: 1` is valid;
- the published page reads only `m1`…`m8` and writes the whole decoded record back, so `p1` stays byte-equal after a mission event;
- the new code reads old records unchanged: no field was added to an entry.
Forbidden alternatives, with the reason: a new top-level field needs new record code; a third instance id (`C`) makes the whole record «unreadable» for the published page (asserted in the script). An old cached bundle that gets `#start?topic=p1` shows mission 1: acceptable.

### 5.5 `learning-lab/src/firstStepsMissions.ts`
1. Import `project` (`totalMiss` is already imported).
2. Add `p1: { example, predict, cases, summary, bridge }` to `missions` with the texts of section 4. The outcome table:
   ```ts
   { table: { caption: 'Общий промах каждой настройки для двух признаков, часов', head: ['Настройка', 'Вход — батарейки', 'Вход — наклейки'],
     rows: project.settings.map(setting => [setting, totalMiss(setting, project.train.batteries), totalMiss(setting, project.train.stickers)]) } }
   ```
   The training table builds its rows from `project.train` (batteries[i][0], stickers[i][0], batteries[i][1]) with the names «№ 1»…«№ 4».
3. Replace `missions.m8.bridge` with the text of section 3. `missions.p1.bridge` is the text of 4.5.
4. `searchTable` is not used for the project: its caption joins four inputs with «и» and its five columns are wide at 320 px.

### 5.6 `learning-lab/src/FirstSteps.tsx`
1. Import `pageTitles`; add `const pageIds = Object.keys(pageTitles) as MissionId[];`. `missionIds` stays the eight missions (it gives «из 8»).
2. `Step`: position line `{missionIds.includes(mission) ? \`Миссия ${…} из ${missionIds.length}\` : 'Проект после восьми миссий'} · шаг …`.
3. `MissionBody`: `following = pageIds[pageIds.indexOf(id) + 1]`; button text `{missionIds.includes(following) ? 'Следующая миссия: ' : 'Дальше — '}«{pageTitles[following]}» →`. The `#neuron` link branch stays as it is (now reached only for `p1`).
4. `missionInHash`: `pageIds.find(…)`.
5. List: `pageIds.map`; number prefix only when `index < missionIds.length`; label `missionLabel(record.missions[id])` and for the project `.replace(/открыта$/, 'открыт')`; `aria-label="Миссии и проект"`.
6. Heading: `pageTitles[mission]`. Bodies: `pageIds.map`.
7. Intro: add the sentence of section 3.
8. Shell extension, the only one: the project continues one story, so its case and its summary name the answer of the prediction (the contract in `firstStepsMissions.ts`: what gives the answer away waits for the prediction).
   - `MissionBody` gets the prop `started: boolean`. `FirstSteps` passes `started={Object.keys(record.missions[id]?.instances ?? {}).length > 0}`: a learner who already worked on a case has seen it, so a reload does not close it.
   - In `MissionBody`: `const closed = !missionIds.includes(id) && !done && !started;` with the comment «The project continues one story: its case and summary name the answer of the prediction, so they wait for it.»
   - Instead of `{newCase}`: `{closed ? <Step mission={id} step="case"><p>Этот шаг продолжает опыт. Сначала сделай прогноз в шаге «Прогноз и опыт». Можно выбрать «Пока не знаю».</p></Step> : newCase}`.
   - Instead of `<Blocks blocks={summary} />`: `{closed ? <p>Итог откроется после прогноза.</p> : <Blocks blocks={summary} />}`. The bridge line and the link stay outside the condition.
   - The headings `p1-case` and `p1-summary` exist in both states, so the outline links keep working. `done` is never reset («Повторить этот опыт» keeps the steps open). The missions are not affected: `closed` is false for them.
9. Two shell texts become neutral, for all pages, without a condition on the id:
   - `NewCase` (line 179): «Новых случаев для этой миссии пока нет.» → «Новых случаев здесь пока нет.»
   - `storageNotes.failed` (line 222): «Миссию можно пройти до конца, но отметка пропадёт, если обновить страницу или закрыть вкладку.» → «Дойти до конца можно, но отметка пропадёт, если обновить страницу или закрыть вкладку.»
No change in `judge`, `Blocks`, `Picture`, `SearchBlock`, `Sliders`, and no other change in `NewCase`.

### 5.7 Other texts that name what is stored
- `learning-lab/src/App.tsx` line 64 (`storedNote`) and `learning-lab/tests/landing.test.ts` line 47: «отметки миссий,» → «отметки миссий и проекта,».
- `learning-lab/src/App.tsx` line 225: «Отметки миссий, ответы» → «Отметки миссий и проекта, ответы».
- `learning-lab/README.md` line 56: «Отметки миссий хранятся» → «После миссий — маленький проект о данных (`#start?topic=p1`): вопрос, придуманные записи, выбор признака, подбор и закрепление правила, новые примеры и одно ограничение. Отметки миссий и проекта хранятся».
«Восемь миссий» at App.tsx:204, CurriculumView.tsx:13, lessonList.ts:12, README.md (root) line 11 stays true and does not change.

### 5.8 Not touched
`first-steps.css`, `lesson-routing.ts`, `firstStepsRecord.ts`, `CurriculumView.tsx`, root `README.md`, practice catalogs, films, migrations, server code, `package.json`.

### 5.9 Documents
- `docs/research/learning-lab-2026-12-25/missions.md`: a section «Проект после миссии 8» with the texts of section 4 and the tables of section 2; line 101 and line 104 get the new shell texts of 5.6 item 9; line 1119 gets the new bridge of mission 8 and the bridge of the project.
- `PLAN.md` line 50: replace «Небольшой проект с неоднозначными данными (R05, ранний B13) не спроектирован.» with «Небольшой проект с неоднозначными данными (R05, ранняя часть B13) сделан: `#start?topic=p1`. С учениками не проверен.»
- `PLAN.md`, `PROGRESS.md`: B13 (early part) with R05, U02/U04; what was checked (unit tests, render test, browser at three widths if done) and what was not (no learner study; reading time not measured).

---

## 6. Tests

All in the existing files; `node --test tests/*.test.ts`. In `first-steps-render.test.ts` every new test that sets `raw` sets it back to `null` at its end, and stands before the test that replaces `localStorage` with a throwing getter.

| # | File | What it proves | Mutation it must catch |
|---|---|---|---|
| 1 | `first-steps.test.ts` | Totals of settings 1–4 are 36, 18, 0, 18 for batteries and 39, 30, 33, 48 for stickers; each feature has one best setting; `project.setting` is the best one for batteries. | Change flashlight № 3 stickers from 7 to 6 (totals change) or `project.setting` to 2. |
| 2 | `first-steps.test.ts` | Flashlight № 5 separates the feature choices: 5 × 3 = 15 (miss 0), 2 × 2 = 4 (miss 11), and these numbers stand in `predict.outcome`; the worked line «8, 10, 14 и 2» / «5, 2, 4 и 19» / «Вместе 30» equals the computed answers and misses. | Text says «промах 10 часов». |
| 3 | `first-steps.test.ts` | For A and B: no answer from 0 to 20 has total miss 0; every answer between the two records has the same total; every answer outside has a larger one; for A the answers 5, 6, 7 give 2. No input of `project.train.batteries` and no input in the first column of a row of `missions.p1.cases.A.picture` / `.B.picture` whose last cell is not «?» equals `project.cards.A.input` or `project.cards.B.input`. | `answerMiss` without `Math.abs`; `hours: [5, 8]` in case A; a training row `[2, 6]`. |
| 4 | `first-steps.test.ts`, helper `says` | `checkMission('p1', …)`: A accepts only `[6, 2, 2, 2, 0]`, B only `[9, 4, 4, 4, 0]`; each wrong answer of the tables in 4.3 and 4.4 gets its own text; a wrong choice with right numbers starts with «Числа верные». The right option is not the first on the page and not the longest: `for (const instance of ['A', 'B'] as const) { const { options } = missions.p1.cases[instance].choice!; assert.notEqual(optionOrder(options)[0], 0); assert.ok(options[0].length < Math.max(...options.map(o => o.length))); }`. | Swap the order of the field checks; return `text.half` for 0; shorten a distractor so that the rotation becomes 0. |
| 5 | `first-steps.test.ts` | Every distractor number differs from the right number of its field; in A «2 + 3» equals the record 5 and gets the card text that names the rule; in B 6 gets the «прибавить 3» text. | Give case A an `added` text and test it before the card text. |
| 6 | `first-steps.test.ts` | Record: after `writeMission(storage, 'p1', 'A', 'right')` the raw value decodes with status `ok`, a later mission event leaves `missions.p1` equal, a release-2 record without `p1` reads unchanged, `missionLabel` of the entry is «решено самостоятельно»; after only `open` the entry has no instances. | Store the project under instance `'C'` or under a new top-level key with a changed `version`. |
| 7 | `first-steps.test.ts` | `missionTitles` still has exactly the eight published names (existing assertion at line 44 stays); `pageTitles` has nine keys, the last is `p1`. | Add the project to `missionTitles`. |
| 8 | `first-steps-render.test.ts` | `#start?topic=p1` with a stored record `missions.p1 = { openedAt: 1, instances: { A: item(null, { hints: 1 }) } }`: `h2` is the project title; text has «Проект после восьми миссий · шаг 4 из 4» and still «Миссия 8 из 8 · шаг 4 из 4»; caption «Записи о четырёх фонариках (придуманные)»; four field labels; 3 radio buttons `p1-choice`; «Показать решение»; «Запомни одно»; no «NaN», «undefined», «[object Object]», no «вы/ваш». | Draw the project outside `pageIds` (heading stays of mission 1); pass no `started`. |
| 9 | `first-steps-render.test.ts` | Nothing gives the prediction away. With an empty record the whole text of `#start?topic=p1` has none of «за каждую батарейку 3 часа», «Выбор признака», «0 против 30», «Настройка 3 закреплена. Правило», «Вместе 30» (each checked: none of them stands in a visible text of missions 1–8; «лучшая настройка 3» does stand in the scheme of mission 7, so it is not in this list), and has «Сначала сделай прогноз в шаге «Прогноз и опыт»» and «Итог откроется после прогноза.»; no `p1-choice` radio button. | Move the outcome blocks into `example`; draw `newCase` or the summary without `closed`; count the entry of an opened page as `started` (caught by test 11). |
| 10 | `first-steps-render.test.ts` (changed assertion at lines 69–71) | The seven «Следующая миссия» names stay; one button «Дальше — «Проект: сколько часов светит фонарик» →»; exactly one `href="#neuron"`, after `id="p1-summary"`, also with an empty record. | Leave the `#neuron` link in mission 8; hide the bridge link when `closed`. |
| 11 | `first-steps-render.test.ts` | The list has 9 buttons; the ninth has no number and, with an empty record, the label «не открыт»; with a record «решено с подсказкой». The existing loop over `Object.keys(missions)` now also proves that the project body is hidden when another page is open. | Label «не открыта» for the project. |
| 12 | `first-steps-render.test.ts`, `judge` | An empty field 3 of `p1` gives «…: введи целое число цифрами.» and no attempt; no chosen option gives «Представь, что эти записи настоящие. Что стоит сделать дальше?» — выбери один ответ. | Count an unfinished entry as `wrong`. |
| 13 | `first-steps-render.test.ts` (test «the texts of a case hold its numbers, and only the solution names the answer») | For `p1` A and B: no text of `story` and `hints` contains «отвечает», «промах» or «=» followed by a space and a digit (three alternatives of one regular expression), and no option of the choice has a digit or «посередине»; the solution has «2 × 3 = 6» / «3 × 3 = 9» and «0 + 2 = 2» / «0 + 4 = 4». | Put «Правило отвечает 6» back into hint 2. |
| 14 | `first-steps-render.test.ts` (changed constants) | `none` is «Новых случаев здесь пока нет.»; the blocked-storage note matches «Дойти до конца можно, но отметка пропадёт…». The source has neither old string. | Keep «для этой миссии» in `NewCase`. |
| 15 | `search-all.test.ts` | `first(projectTitle)` and `first('фонарик')` are `#start`; the 66 measured queries keep their first hits (existing test). | Remove the title from the search text. |
| 16 | `landing.test.ts` line 47 | The stored-data notice says «отметки миссий и проекта». | Keep the old notice in `App.tsx`. |

The standing script `check-project.mjs` is in this folder; tests 1–6 carry the same assertions into the test suite.

---

## 7. Acceptance, risks, out of scope

### 7.1 Browser acceptance (real browser, 1280, 390 and 320 px; keyboard only for one full pass)
1. `#start`: nine buttons; the ninth is the project without a number; intro still says «восемь коротких миссий» and names the project.
2. Mission 8 → «Итог»: bridge text of section 3, button to the project, no `#neuron` link. Pressing the button opens the project, moves the focus to the heading, writes `#start?topic=p1`.
3. `#start?topic=p1` opened directly and after reload: heading, outline with four steps, position line «Проект после восьми миссий · шаг N из 4».
4. Пример: the table fits or scrolls inside `TableScroll` at 320 px; the caption is visible.
5. Before the prediction: «Новый случай» shows only the sentence of 4.3, «Итог» shows «Итог откроется после прогноза.», the bridge and the `#neuron` link; the page nowhere says which feature won. The outline links to both steps work.
6. Прогноз: each of the three options and «Пока не знаю» gives its text; the table of totals shows 36/18/0/18 and 39/30/33/48; the case and the summary open; the focus stays in the prediction block.
7. Новый случай A: `6, 2, 2, 2` + the option «Выяснить причину…» (second radio button) → «Верно. Ты решил это сам, с первой попытки.»; each row of the table in 4.3 gives its message; an empty field gives the focus and the «введи целое число» text; hints open in order and name no answer; after «Показать решение» no label is given. «Другой случай» opens B with `9, 4, 4, 4`. After both cases: «Новых случаев здесь пока нет.»
8. Labels in the list change to «открыт», «решено с подсказкой», «решено после исправления», «решено самостоятельно» and survive a reload. After a reload with a stored case the case and the summary are open without a new prediction. The right option is not marked by colour only (same radio buttons as mission 4).
9. Итог: the summary, one `#neuron` link, it opens «Нейрон и слои».
10. Blocked storage (browser setting or a private window that refuses `localStorage`): the page works to the end and shows «Не удалось сохранить отметку в этом браузере. Дойти до конца можно…».
11. Compatibility by hand: solve the project in the new build, open the published site with the same storage: the eight mission labels are intact, no «Запись о занятиях не читается»; return to the new build: the project label is intact.
12. Search: «фонарик» and «проект» open «Первые шаги».
13. Screen reader spot check of the case form: field labels, legend of the choice, status message read once.

Not to be marked done without observation: U00 browser baseline, accessibility checks beyond the list above, any study with learners.

### 7.2 Risks and open decisions
1. Mission 8 loses its direct link to `#neuron`; the lesson stays reachable from the navigation, and the bridge says that the project can be skipped. If the owner wants a direct link there too, add a second link in mission 8 and change test 10 to two links.
2. The step names «Пример» and «Новый случай» are generic for a project. Kept on purpose. An override costs about ten lines if a walkthrough shows confusion.
3. In case A three fields have the right answer 2 (in B: 4). A learner can type the same number three times without counting. This is the tie itself; the choice and the wrong-answer texts carry the meaning. Not measured with learners.
4. Case B has the same story as case A with other numbers and a wider gap, as the missions do. It is evidence of a second own solution, weak evidence of transfer.
5. Reading time of 10–15 minutes is an estimate: no trial with a learner. The page therefore states no duration. The build time of about 60 minutes is also an estimate; the texts are the largest part.
6. Search results after the change are predicted, not run (test 15 decides). If the full title does not put `#start` first, keep only the «фонарик» assertion.
7. The sentence «Есть и другие мерки, с ними выбор может стать другим» is true for squared misses (they pick 6 alone), but the page does not show it. It is a pointer, not a taught fact.
8. The training data fit exactly (total miss 0). This keeps the step to one idea; the imperfect fit was already taught in missions 6 and 7.
9. `text.added || text.rule` in `checkMission` relies on case A having no `added` text; test 5 guards it.
10. The published render tests iterate `Object.keys(missions)` and search the text of the whole page: after the change this includes `p1`. Expected to pass, because the closed project shows none of the forbidden strings (for example «0 + 2 = 2» stands only in the solution and in messages). If the «hidden» loop fails, the cause is a body not drawn from `pageIds`.
11. The closed steps open by component state. A learner who predicted, touched no case and reloaded must predict again (or choose «Пока не знаю»). The outcome of the missions behaves the same way.
12. A screen reader user is not told at the moment of the prediction that two more steps opened; the closed step says in advance what opens it. Not checked with a screen reader.
13. The right option of the choice names the three things to find out, so a learner can recognise it without proposing them. R05 asks that the learner proposes them; a free-text answer cannot be checked in this shell. Not measured with learners.
14. Training hours go up to 21 and № 8 has 24 hours (8 × 3). The multiplication stays inside the table that the missions use, but the numbers are larger than in revision 1.

### 7.3 Out of scope
- A project builder, a second project, a project with own data, file upload, account, backend, server code.
- Averages, squared misses, any second measure; rules with two features; a constant added to the rule; derivatives; code.
- New block types, pictures, sliders or a search animation in the project; changes of CSS.
- Changes of the eight missions other than the bridge line and the last button of mission 8, and the two neutral shell texts of 5.6 item 9.
- Any change of `rustml-first-steps-v1` format, of existing `?topic` ids, practice catalogs, films, migrations, `package.json`.
- Linking a search hit straight to `?topic=p1`; adding the project to `curriculum.ts` or to the map of routes.
- Claims of mastery, a duration promise, a learner study.

---

## 8. Decisions on the critique

- **L1** — accepted. Training rows are now 1/4/3, 4/5/12, 6/7/18, 7/1/21; every 16 became 30; texts, worked line and tests 1–3 follow. Extended: № 8 of case B became 8 batteries / 24 h (the critic's fix left it equal to the new № 2), and the rule «no known record with input 2 or 3» covers both cases at once. Verified by `check-project.mjs`.
- **L2** — accepted, the critic's text (4.5 item 1).
- **L3** — accepted in content, other wording. The right option names the three R05 causes: «Выяснить причину: ошибка в записи, пропущенный признак или другие условия». The critic's text (87 characters against 50 and 42) was the longest option by far; both distractors were lengthened, so the lengths are 73/75/64 (the review of the build changed the first distractor). Solutions end with the critic's sentence.
- **L4** — accepted. The case and the summary of the project wait for the prediction (5.6 item 8), with `!missionIds.includes(id)` instead of the literal `'p1'` (the same test that the position line and the button use). Tests 8 and 9 follow.
- **L5** — accepted, the critic's text (4.5 item 6). The script asserts that the setting comes from the training rows only.
- **L6** — accepted, the critic's text (4.1 item 5).
- **L7** — accepted. Messages as proposed. The summary sentence is worded for both cases: «у каждого из двух записанных чисел и у всех чисел между ними».
- **L8** — accepted (4.1 item 1 and the step list of 4.5).
- **L9** — accepted (4.1 item 3).
- **L10** — accepted; the text is the shorter one of FIT-5 (the sentence is deleted, nothing is put in its place).
- **L11** — accepted, together with FIT-3 (5.6 item 9, test 14, missions.md lines 101 and 104).
- **L12** — accepted, the critic's hints. Corrected proof: the published test lists m1–m8 by name, so it would not have failed for `p1`; test 13 adds the project to it.
- **L13** — accepted: «Закрепляем», «Закрепление»; also in the README sentence of FIT-4. Verified: «иксац» occurs nowhere in the `#start` sources, tests or texts.
- **L14** — accepted, the critic's text. Verified: missions 1 and 5 introduce «вклад» and «добавка». The review of the build changed the pair of words to «баллы за одну штуку» and «вес».
- **L15** — accepted (question of the choice, 4.5 item 2, test 12).
- **FIT-1** — problem accepted, the proposed fix refused; L4 solves it. Verified reasons: (1) with the rows of L1 no sticker setting from 1 to 4 hits any record (asserted in the script), so the option «В одну» has no mistake behind it and its explanation is false; (2) the proposed short question «Какой признак ты взял бы как вход?» would still have its answer on the same page in the case text «за каждую батарейку 3 часа», because that fix leaves the shell as it is; (3) the choice of the feature, a step that R05 names, would become a question outside the prediction. The whole-page form of test 9 is taken from this issue.
- **FIT-2** — accepted: page order 2, 0, 1 in A and B on the real `optionOrder`, the assertion stands in test 4 and in the script. The option text is that of L3, not «Проверить записи и сравнить эти два фонарика»: that text does not name the missing feature and the conditions.
- **FIT-3** — accepted, both neutral texts (5.6 item 9, test 14).
- **FIT-4** — accepted (5.7, test 16), with «закрепление» instead of «фиксация» in the README sentence.
- **FIT-5** — accepted (section 3).
- **FIT-6** — accepted (5.9).
