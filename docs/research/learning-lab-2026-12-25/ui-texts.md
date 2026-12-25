# Exact Russian UI texts for the practice proposals (practice-02 … practice-11)

## A. Panel head (replaces eyebrow "Практика · 2026-10-V1", h2 "Напишите свой фрагмент" and the two notes under it)
- eyebrow: `Практика`
- h2: `{topic.title}`
- one line under it, guest: `Без входа ответы и код не отправляются на сервер. Вопрос проверяет понимание. Код проверяет сервер, и только после входа в аккаунт.`
- same line, signed in: `Ответы и история помощи сохраняются в аккаунте. Вопрос проверяет понимание. Код проверяет сервер на открытых примерах.`
- release id `2026-10-v1` moves into the collapsed history block: `Версия заданий: 2026-10-v1`.

## B. Exercise picker (select "Задание" → three buttons, aria-pressed; titles stay as published)
- `1 · С разбором` / `2 · Новый пример` / `3 · Новый пример` (four-exercise topics: `4 · Новый пример`)
- under the picker, for exercise 2/3 when its starter equals the starter of exercise 1 (133 of 136 topics):
  `Функция та же, что в задании 1. Новое здесь — пример. Сначала посчитайте его руками.`
- evidenceScope === 'repeat' (47 topics), instead of the long accounting sentence:
  `Задания 2 и 3 — повторение: примеры в них те же, что в задании 1. Поэтому зачёт «сам» (код прошёл проверку без помощи) эта тема пока не даёт.`

## C. Order inside one exercise
1. `Что тренируем: {exercise.title}` (strip the prefixes «Контроль A · », «Перенос B · », «Разбор · », «По шагам · », «Вычисление · »)
2. task-specific part of the prompt (see practice-03) + formula
3. block `Посчитайте сами` (practice-05)
4. block `Вопрос на понимание` (was «Самопроверка понимания»)
5. `<details>` summary: `Написать код — по желанию · Python` → requirements, editor, save buttons, server check
6. `<details>` summary: `Нужна помощь` → the ladder (practice-08)
7. `<details>` summary: `Мои ответы и версии` → history + per-language table
- `<details>` summary for the contract tail: `Точные требования к коду`
- link back, always visible above block 2: `← К объяснению: {topic.title}`

## D. "Посчитайте сами" (open examples with hidden results)
- caption: `Посчитайте пример сами, потом сверьте.`
- column heads: `Дано` / `Ваш ответ` / `Результат`
- number input label (scalar result): `Ваш ответ`; button `Сверить`
- non-scalar result: button `Показать результат`
- match: `Совпало: {output}.`
- mismatch, first time: `Не совпало. У вас {value}. Пересчитайте по формуле выше и сверьте ещё раз.`
- mismatch, second time: `Не совпало. Ожидается {output}. Найдите шаг, где числа разошлись.`
- not a number: `Введите число, например 6 или −0,5.`
- note: `Это проверка счёта руками. Код здесь не запускается.`

## E. Question feedback (quiz in the panel and the new concept checks)
- wrong, first try, per-option text exists: `Не совпало. {why выбранного варианта} Попробуйте ещё раз.`
- wrong, first try, no per-option text: `Не совпало. Ответ пока не показываем: подумайте ещё раз и выберите снова.`
- wrong, second try: `Снова не совпало.` + button `Показать разбор`
- after `Показать разбор`: `Правильный ответ: «{option}». {explanation}`
- right, first try: `Верно с первой попытки. {explanation}`
- right after a miss, explanation not opened: `Верно со второй попытки. {explanation}`
- right after the explanation was opened: `Верно, но уже после разбора. Это не считается ответом без помощи. {explanation}`
- button: `Проверить ответ` (was «Проверить понимание»)
- storage failure: `Ответ не записан: в браузере нет места. Сам ответ проверен, но в истории его не будет.`

## F. What happens next (one row under the feedback, never blocks anything)
- after a right answer on exercise 1 or 2: button `Следующий пример →` and link `← К объяснению`
- after a right answer on the last exercise: `В этой теме вы ответили на все вопросы.` + link `К следующему разделу урока ↓` (existing next anchor) + link `Повторить знакомое` (to `#practice`, only if practice-10 is built)
- after `Показать разбор`: `Вернитесь к объяснению и попробуйте следующий пример: в нём другие числа.` + the same two controls
- honest summary line, replaces «Подтверждённое освоение: данных серверной проверки пока нет. Чтение следующих тем доступно.»:
  - nothing done: `В этой теме пока нет ответов. Все следующие темы открыты.`
  - questions only: `Вопросы: {n} из {m} с первой попытки. Код не проверялся. Все следующие темы открыты.`
  - help opened: append `Помощь открывалась: {подсказка | разбор | решение}.`
  - server pass without help: `Код прошёл {k} из {k} открытых примеров без помощи.`
  - server pass with help: `Код прошёл открытые примеры. Перед этим вы открывали {подсказку | решение}, поэтому зачёт «сам» не выдан.`

## G. Server check messages (grading.ts `gradeMessage`, `failures`)
- queued: `Код отправлен. Ждём проверку.`
- running: `Сервер запускает ваш код на открытых примерах.`
- error: `Проверка сейчас не работает. Код сохранён. Отправьте его позже ещё раз.`
- pass, no help: `Все открытые примеры совпали: {p} из {n}. Помощь не открывалась. Сервер проверил только эти примеры, а не любые входы.`
- pass, with help: `Все открытые примеры совпали: {p} из {n}. Помощь открывалась, поэтому зачёт «сам» не выдан.`
- fail, wrong result: `Совпало {p} из {n} открытых примеров. Посчитайте каждый пример руками в блоке «Посчитайте сами» и сравните с тем, что возвращает ваш код.`
- compile_error: `Код не запустился: ошибка в записи. Проверьте скобки, отступы и имя функции. Оно должно остаться таким, как в стартовом коде.`
- runtime_error: `Код запустился и остановился с ошибкой. Частые причины: деление на ноль, выход за конец списка, другое имя функции.`
- time_limit: `Код работал слишком долго. Проверьте, что цикл заканчивается.`
- memory_limit: `Коду не хватило памяти. Проверьте, не растёт ли список без конца.`
- output_limit: `Код напечатал слишком много. Уберите лишний print.`
- executor not connected, guest: `Проверка кода на этом сайте пока выключена. Вопрос и «Посчитайте сами» работают без неё.`
- not signed in: `Проверка кода работает после входа в аккаунт. Вопрос и «Посчитайте сами» работают без входа.`

## H. Help ladder (one vertical list, each step unlocks the next; the first is always enabled)
- heading: `Нужна помощь`
- one note instead of three: `Каждый открытый шаг запоминается. После шага 3 эта тема не даёт зачёт «сам».`
- step buttons: `Шаг 1. Намёк` · `Шаг 2. Ещё намёк` (only if a second hint exists) · `Шаг {k}. Разбор` · `Шаг {k+1}. Готовый код`
- opened mark: ` · открыт`
- under the code solution: `В этом коде первые строки проверяют входные данные. Формула темы — в последней строке.` (show only when the solution has a `raise`/`throw`/`Err(` line)
- state line: `Помощь не открывалась.` / `Открыто: {шаг 1 | шаги 1–2 | разбор | готовый код}.`

## I. Mixed review on #practice (B11)
- heading: `Повторить знакомое`
- intro: `{n} вопросов из тем, где вы уже отвечали. Числа в вопросах вы уже видели: это повторение, а не новая проверка.`
- fewer than 3 met questions: `Здесь появятся вопросы из тем, где вы уже отвечали. Пока таких тем меньше трёх.`
- button: `Начать` ; per question header: `Вопрос {i} из {n} · {topic.title}`
- end: `Повторение закончено. С первой попытки: {k} из {n}.`
- per missed question: `{topic.title} — ` link `← к объяснению`
- nothing due: `Сегодня вы уже повторили всё знакомое. Новые вопросы появятся, когда откроете новые темы.`
- note: `Пропуски не считаются. Повторять можно когда угодно.`

## J. Progress view (#practice → «Показать мой прогресс»)
- zero state instead of 136 rows: `Вы ещё не начинали ни одной темы. Откройте любую: порядок свободный.` + button `Показать все 136 тем`
- summary, one line for the main language: `Python: вопросы с первой попытки — {a} из {b} отвеченных; темы с кодом — {c}; помощь открывалась в {d} заданиях.`
- other languages only when they have records; else link `Другие языки`
- row: `{topic.title} — вопросы {x} из {y}; с первой попытки {z}; код: {нет | черновик | проверен сервером | проверен с помощью}`
