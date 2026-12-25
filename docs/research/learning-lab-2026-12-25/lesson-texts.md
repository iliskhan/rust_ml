# Exact Russian texts for the lesson anatomy (direction lessons-basic)

All numbers were recomputed by hand. Sources of the examples: neuron film fixed example x=[1;2], w=[1;−1], b 0→2 (src/NeuronAnimation.tsx:22); backprop lesson p=q²+q.

## A. Lesson head: replaces the current `<p className="lesson-intro">` (and the second prerequisite paragraph)

Pattern: plain main idea with one counted example (always open) + one line «Точные названия: …» that keeps the existing ConceptLink buttons.

### neuron (Foundations.tsx:46-47)
Нейрон — это маленький расчёт. Он умножает каждое входное число на свой вес, складывает результаты и прибавляет ещё одно число — смещение. Пример: входы 1 и 2, веса 1 и −1, смещение 2. Считаем: 1·1 + 2·(−1) + 2 = 1. Последний шаг — активация: правило, которое решает, что выдать наружу. Правило ReLU пропускает число больше нуля, а остальные заменяет нулём. Здесь выход равен 1.
Точные названия, когда понадобятся: [вектор↗], [скалярное произведение↗], [производная↗].
(check: 1 − 2 + 2 = 1; ReLU(1) = 1)

### loss (Foundations.tsx:147)
Потеря — это одно число. Оно говорит, насколько ответ модели далёк от правильного. Чем оно больше, тем хуже. Пример: правильный ответ 3, модель сказала 5. Промах равен 5 − 3 = 2. Способ MSE возводит промах в квадрат: 2·2 = 4. Если промахов два, 4 и 2, то MSE — среднее их квадратов: (16 + 4) : 2 = 10. В первой части урока — MSE для чисел. Во второй — BCE для ответов «да или нет».
Точные названия, когда понадобятся: [функция потерь↗], [бинарная кросс-энтропия↗].

### backprop (Foundations.tsx:265-266)
Обратный проход отвечает на вопрос: если чуть изменить одно число внутри расчёта, насколько изменится ошибка? Пример: p = q·q + q. Число q участвует в расчёте дважды. При q = 3 получаем p = 3·3 + 3 = 12. Увеличим q до 3,1: p = 3,1·3,1 + 3,1 = 12,71. Число q выросло на 0,1, а p — на 0,71, примерно в 7 раз больше. Эта семёрка складывается из двух путей: 6 даёт q·q и 1 даёт q. Главное правило урока: влияния по разным путям складываются.
Точные названия, когда понадобятся: [обратное распространение↗], [градиент↗], [правило цепочки↗].
(check: 2,1² = 4,41; 4,41 + 2,1 = 6,51; 6,51 − 6 = 0,51; exact slope 2q + 1 = 5 = 4 + 1)

### optimizers (Experiments.tsx:59-60)
Градиент показывает, в какую сторону ошибка растёт. Оптимизатор делает шаг в обратную сторону. Длину шага задаёт скорость обучения. Пример: число равно 2, градиент равен 4, скорость обучения 0,1. Шаг: 0,1 · 4 = 0,4. Новое число: 2 − 0,4 = 1,6. В уроке три способа шагать — SGD, momentum и Adam — стартуют из одной точки на одной поверхности.
Точные названия, когда понадобятся: [градиент↗], [скорость обучения↗], [Adam и AdamW↗].
Move the sentence «При углублении или смене урока автоматические шаги останавливаются; продолжить можно кнопкой «Авто».» to a `.note` directly under the «Авто» button. Move the formula «L = ½(x² + 8y²)» to the caption of the trajectory chart (it is already described there).
(the example deliberately differs from the page's new case y=1, g=8, η=0,20 and from the final question g=−3, η=0,1, so it gives neither answer away)

### network (Experiments.tsx:149, after the reorder of proposal 07)
Сеть — это несколько нейронов, которые вместе проводят границу между двумя группами точек. В уроке два отдельных опыта, у каждого свои веса. Первый: маленькая сеть учится правилу XOR. Ответ 1, когда два входа разные (0 и 1 или 1 и 0). Ответ 0, когда они одинаковые. Второй: лаборатория границ. Там вы выбираете данные и размер сети и смотрите, как линия между группами меняется при обучении.

### architectures (ArchitectureLesson.tsx:216)
Сети отличаются тем, как в них соединены числа. Dense соединяет каждый вход с каждым нейроном. CNN проходит по картинке маленьким окном. RNN читает ряд чисел по одному и помнит прошлое. Выберите семейство и проследите путь одного числа от входа к выходу.
Keep the existing sentence about saved states as a `.note` below the family buttons: «Состояния опытов сохраняются при смене семейства. Варианты, представленные только пояснением, отмечены отдельно.»

### transformer (TransformerCourse.tsx, `.tc-course-intro`)
Transformer читает текст как список чисел. В восьми разделах — весь путь: слово получает номер, номер выбирает набор чисел, внимание смешивает наборы соседних слов, модель выбирает следующее слово. Каждый раздел — один шаг этого пути. Начните с первого или откройте нужный. Незнакомое понятие открывается прямо из текста.

### word2vec — no change (the head already asks a question and has «Первый опыт»).

## B. «Итог урока»: new `<section className="panel lesson-summary">` with `<h3>Итог урока</h3><ul>`, placed directly after the lesson's final `<Exercise>`, because the summary holds its answer; the Exercise gets the eyebrow «Проверьте себя»

### neuron
- Нейрон считает так: каждый вход умножить на вес, всё сложить, прибавить смещение.
- Активация решает, что выйдет наружу. ReLU пропускает число больше нуля, остальное заменяет нулём.
- Слой — это несколько нейронов. Считают они одинаково, но у каждого свои веса.

### loss
- Потеря — одно число: насколько ответы далеки от правильных. Меньше — лучше.
- MSE: каждый промах возвести в квадрат, потом взять среднее. Промах 2 даёт 4, промах 4 даёт 16.
- BCE — для ответов «да или нет». Уверенная ошибка стоит дорого: поставить на верный ответ 1 % — потеря около 4,6; поставить 49 % — около 0,71.
(check: −ln 0,01 = 4,605; −ln 0,49 = 0,713)

### backprop
- Обратный проход идёт от ошибки назад и для каждого числа находит его влияние на ошибку.
- Вдоль одного пути влияния перемножаются.
- Если число участвует в нескольких путях, влияния складываются. Для q·q + q при q = 3 это 6 + 1 = 7.
- Проверка без формул: чуть изменить число и посмотреть, насколько изменилась ошибка.

### optimizers
- Шаг равен скорости обучения, умноженной на градиент. Идём против градиента.
- Слишком большая скорость — перескакиваем через лучшее место. Слишком маленькая — идём долго.
- Momentum помнит прошлые шаги. Adam ещё и подбирает длину шага отдельно для каждого числа.

### network
- Один нейрон проводит прямую линию. Правило XOR прямой линией не разделить.
- Скрытый слой сначала пересчитывает точки в новые числа. В новых числах хватает одной прямой.
- Хороший результат на обучающих примерах ещё не значит, что сеть справится с новыми. Поэтому часть примеров откладывают для проверки.

### architectures (one list under the family switch, not per family)
- Dense: каждый вход связан с каждым нейроном.
- CNN: одно маленькое окно с одними и теми же весами проходит по всей картинке.
- RNN, LSTM, GRU: читают ряд по одному шагу и переносят память дальше.
- Transformer: каждый элемент смотрит на остальные и решает, кого учесть сильнее.

### word2vec (before «Как это связано с Transformer?»)
- Слова с похожими соседями получают похожие наборы чисел.
- Skip-gram угадывает соседей по центральному слову. CBOW угадывает центральное слово по соседям.
- Маленький корпус показывает механизм. Он не доказывает понимание языка.

### transformer — not drafted: eight chapters need eight summaries; see `open`.

## C. Part headings (h2) and outline labels

neuron: «Часть 1. Один нейрон» (before film «Как смещение включает нейрон») · «Часть 2. Активация: что выдать наружу» (before film «Активация и её чувствительность») · «Часть 3. Несколько нейронов сразу» (replaces h3 «Тот же расчёт для пакета и двух нейронов», which becomes the first sentence of the panel).
Outline: «1. Один нейрон» → new h2 id `neuron-part-1`; «2. Активация» → `neuron-part-2`; «3. Несколько нейронов» → `neuron-part-3`; «Итог» → `neuron-summary`. Keep ids neuron-controls / neuron-result / neuron-activation / neuron-batch in place (deep links use them).

loss: «Часть 1. MSE — потеря для чисел» · «Часть 2. BCE — потеря для ответов «да или нет»» · «Итог».
backprop: «Часть 1. Два пути к одной ошибке» · «Часть 2. Проверка: чуть изменить и сравнить» · «Итог».
optimizers: single part, no h2; outline «Пример» · «Опыт» · «Итог».
network: «Часть 1. XOR: маленькая сеть по шагам» · «Часть 2. Лаборатория границ» · «Итог».

## 0. The one lesson anatomy (existing components only)

Lesson head, always open, at most about 80 words: h1 + hint (App.tsx) → plain main idea with one counted example (section A) → one line of exact names (ConceptLink) → LessonOutline with parts and «Итог».

Each part (1 to 3 per lesson), h2 «Часть N. …»:
1. Пример — the film panel (LessonAnimation), open. Under the video only: chapters, «Текст и числа: тот же пример без видео» (closed), the jump button. Everything else in one closed details «Видео и настройки».
2. Новый случай — the film's `practice` Exercise, closed by default (release 1: on a phone the first slider was too far down), last item of the film panel. Eyebrow «Новый случай · без зачёта».
3. Попробуйте сами — ActionExercise (goal and «Начать задание») directly above the lab controls, then the lab panels.
4. Closed, in this order: existing «точнее / формулы / почему» details → «3D: …» → «Практика кодом — по желанию».

Lesson end, always open: final Exercise with eyebrow «Проверьте себя» → «Итог урока» (3 or 4 lines, section B) → the existing «Следующий раздел» link.

Target length with all details closed (measured heights minus the code panels): 4 to 7 screens at 1280×900, 5 to 9 at 390×844; network about 13 and 20.
