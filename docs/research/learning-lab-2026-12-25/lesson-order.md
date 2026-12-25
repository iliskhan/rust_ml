# Proposed order, routes and lesson header texts (direction: path)

Hash ids never change (`#neuron`, `#network?topic=…` keep working). Only titles, group names, array order and route step lists change.

## A. Sidebar: proposed order (today's number in brackets)

| New | Title (new) | id | Group (new) | Was | Move / rename and reason |
|---|---|---|---|---|---|
| 01 | Начало | map | Старт | [01] «Карта обучения» | Rename. The page is a landing with one training cycle, not a map. The real map is page 02 (button «Вся карта»). |
| 02 | Карта и маршруты | curriculum | Старт | [02] «Маршрут с нуля» | Rename. The page holds 5 routes and the whole catalogue (46 cards), not only the from-zero route. |
| 03 | Нейрон и слои | neuron | Основы: как сеть учится | [04] | Up by one: nothing stands between the route page and the first lesson. |
| 04 | Функции потерь | loss | Основы | [05] | Same order. |
| 05 | Обратный проход | backprop | Основы | [06] | Same order. Practice graph: needs neuron.affine. |
| 06 | Оптимизаторы | optimizers | Основы | [07] | Same order. |
| 07 | Сеть целиком: XOR и проверка | network | Основы | [08] «Сеть целиком» | Title names both halves. Practice graph: needs loss, optimizers, neuron, backprop, so it stays last in the group. |
| 08 | CNN и RNN: сетки и последовательности | architectures | После основ: виды сетей | [09] «Семейства сетей» | Rename: the old title does not say what is inside (Dense, CNN, RNN, LSTM, GRU, Transformer preview). |
| 09 | Word2Vec: учим векторы слов | word2vec | После основ: текст | [10] | Same order. |
| 10 | Transformer по шагам | transformer | После основ: текст | [11] | Same order. |
| 11 | Вокруг Transformer: 10 опытов | advanced | После основ: текст | [12] «Новые архитектуры» | Rename. 8 of its 10 labs are parts or variants of a Transformer (full block, BPE, SwiGLU, LoRA, ViT, MoE, MLA, block attention). «Новые архитектуры» and «Новые механизмы и обучение» cannot be told apart by title. |
| 12 | VAE: скрытый код | vae | Генерация | [14] | Up: follows the text group directly. |
| 13 | GAN: игра двух сетей | gan | Генерация | [15] | |
| 14 | Diffusion: из шума | diffusion | Генерация | [16] | |
| 15 | GNN: сеть на графе | gnn | Графы и действия | [17] | |
| 16 | RL: учиться действовать | rl | Графы и действия | [18] | |
| 17 | Свежие идеи: 16 отдельных опытов | frontiers | Свежие идеи (по выбору) | [13] «Новые механизмы и обучение» | Move after RL and rename. Its labs use ideas first taught in later lessons: EGNN needs `graph` (GNN, was 17), DPO needs `kl-divergence` (VAE, was 14), «Диффузионное восстановление текста» and flow matching build on diffusion (was 16). Today «Следующий раздел» sends the reader from Transformer labs into these before VAE, diffusion and GNN. |
| 18 | Практика и прогресс | practice | Справка | [03] | Move down. It is a tool (136 topics, code drafts, account), not a step. Today «Следующий раздел» on page 02 leads to it, and from it to the first lesson. |
| 19 | Источники и границы | sources | Справка | [19] | Same. |

Group labels: «Старт», «Основы: как сеть учится», «После основ: виды сетей», «После основ: текст», «Генерация», «Графы и действия», «Свежие идеи (по выбору)», «Справка».
`practiceLessonLabels` in `src/practice/placement.ts` and the mentions in `TransformerCourse.tsx` (lines 76, 315), `AdvancedArchitecturesCourse.tsx:41`, `FrontierCourse.tsx:53`, `CurriculumView.tsx:46`, `curriculum.ts` (lines 116–136) must use the new titles.

## B. Routes as ordered steps (topic ids from src/curriculum.ts)

Add to each entry of `studyRoutes`: `steps: string[]` (ordered topic ids), `optional: string[]` (unordered «по выбору»), `before: string[]` (shown as «Нужно до начала»). `routes` arrays on topics stay for the «Вся карта» filter.

### beginner — «Начать с нуля»
Description (new): «Девять шагов: один нейрон → ошибка → влияние веса → шаг обучения → маленькая сеть → проверка на новых данных.»
1. `neuron-layer` → `#neuron`
2. `objectives` → `#loss`
3. `automatic-differentiation` → `#backprop`
4. `optimizer-path` → `#optimizers`
5. `full-network` → `#network?topic=unit.network.xor`
6. `data-split` → `#network?topic=unit.network.split` (was card 4, before the neuron; its concept closure is 13 concepts, depth 7)
7. `generalization` → concept page `overfitting` (card has no lesson today)
8. `measure-quality` → `#network?topic=unit.network.diagnostics`
9. `dense-cnn` → `#architectures?topic=unit.architecture.dense`
Below the steps, collapsed: «Математика по требованию» = `numbers-shapes`, `calculus`, `probability-language` (today they are the first three cards with 19 term chips).

### training — «Понять обучение»
before: `neuron-layer`, `objectives`, `attention-transformer` (step 9 opens «Вокруг Transformer», which needs «Transformer по шагам»).
1. `automatic-differentiation` 2. `optimizer-path` 3. `full-network` 4. `data-split` 5. `training-practice` 6. `generalization` 7. `measure-quality` 8. `word2vec` 9. `full-transformer`
optional: `normalization-data` (today card 4, it opens LayerNorm inside the Transformer block before the neuron), `kan`, `transfer`, `quantization`, `preference-dpo`, `long-context`, `architecture-training`, `contrastive-clip`, `flow-matching`, `neural-fields`, `jepa`. Math on demand: `calculus`, `probability-language`.

### transformer — «Дойти до Transformer»
1. `neuron-layer` 2. `objectives` (ADD: missing today; Transformer practice «generation» needs `unit.loss.bce`) 3. `automatic-differentiation` (ADD: missing today; steps 5, 6 and 8 need it: the residual card opens a backward pass, Word2Vec trains two tables, and step 8 trains a whole block and its practice needs `concept.backpropagation`) 4. `attention-transformer` → `#transformer` 5. `residual` → `#transformer?topic=unit.transformer.block` (merge with `normalization-data`: both cards open the same chapter) 6. `word2vec` 7. `text-representations` 8. `full-transformer`
optional: `recurrent` (today card 6, opens BPTT right after the neuron; no Transformer practice topic depends on any `unit.architecture.*`), `gated-ffn`, `vit`, `moe`, `mla`, `online-attention`, `state-space`, `data-split`, `training-practice`, `measure-quality`, `causal-interpretability`, `preference-dpo`, `quantization`, `long-context`, `image-denoisers`, `speculative-decoding`, `masked-text`. Math on demand: `numbers-shapes`, `probability-language`.

### beyond — «После базового курса»
No order. Text above the cards: «Порядка нет. Выбирайте по интересу: у каждой темы написано, что нужно знать.» Cards grouped by the sidebar lesson they open (4 groups: виды сетей, текст, генерация/графы/действия, свежие идеи), 30 cards as today.

### all — «Вся карта»
Unchanged grouped catalogue. Each group is a `<details>`; open by default only «Как сеть учится».

## C. Lesson header strip: «Нужно знать / Научитесь / В уроке»

Three short lines under the subtitle of every lesson (one `<dl className="lesson-meta">` rendered in App.tsx from a new `meta` field on the `lessons` array). «В уроке» is computed: `practiceChapterIds[id].length` тем с заданиями. No minutes: nobody measured them.

| id | Уровень | Нужно знать | Научитесь |
|---|---|---|---|
| neuron | с нуля | Сложение и умножение, в том числе с отрицательными числами. | Считать выход нейрона. Пример: входы 1 и 2, веса 1 и −1, смещение 2. Получаем 1·1 + 2·(−1) + 2 = 1. |
| loss | с нуля | Урок «Нейрон и слои». | Превращать промах в одно число. Пример: промахи −1 и 1. Квадраты: 1 и 1. Среднее: 1. |
| backprop | с нуля | Уроки «Нейрон и слои» и «Функции потерь». | Находить, как сильно одно число влияет на ошибку, и складывать влияние двух путей. |
| optimizers | с нуля | Урок «Обратный проход». | Делать один шаг обучения. Пример: вес 1, градиент −3, шаг 0,1. Новый вес: 1 − 0,1·(−3) = 1,3. |
| network | с нуля | Четыре урока выше. | Обучать сеть из 17 чисел на задаче XOR и проверять сеть на примерах, которых она не видела. |
| architectures | после основ | Урок «Нейрон и слои». Для обучения CNN и RNN — «Обратный проход». | Объяснять разницу: все связи, общий фильтр для картинки, память для последовательности. |
| word2vec | после основ | Уроки «Нейрон и слои», «Функции потерь» и «Обратный проход». | Объяснять, откуда берутся числа в таблице векторов слов. |
| transformer | после основ | Уроки «Нейрон и слои» и «Функции потерь». | Проходить путь от слова до следующего слова: номер → вектор → внимание → прогноз. |
| advanced | продвинутое | Урок «Transformer по шагам». Для опыта 1 — «Обратный проход». | Десять независимых опытов. Начать можно с любого. |
| vae | после основ | Основы: уроки 03–07. Нормальное распределение и математическое ожидание открываются из текста. | Объяснять, как сеть сжимает пример в короткий код и создаёт новый пример из кода. |
| gan | после основ | Основы: уроки 03–07. | Объяснять, как две сети учат друг друга и почему это обучение бывает неустойчивым. |
| diffusion | после основ | Основы: уроки 03–07. | Объяснять, как сеть учится убирать шум и шаг за шагом получает новый пример из шума. |
| gnn | после основ | Уроки «Нейрон и слои» и «Функции потерь». | Считать, как узел графа собирает числа своих соседей. |
| rl | после основ | Вероятность и среднее. Для раздела 4 — «Обратный проход». | Объяснять, как агент учится по наградам: таблица оценок и правило выбора действия. |
| frontiers | продвинутое | Зависит от опыта. Основы нужны для всех. | Шестнадцать независимых опытов. Это не часть основного пути. |

Checked arithmetic: 1·1 + 2·(−1) + 2 = 1; ((−1)² + 1²)/2 = 1; 1 − 0,1·(−3) = 1,3; XOR net 2→4→1 has 2·4 + 4 + 4·1 + 1 = 17 parameters.
The same «Уровень» word is shown as a small tag on each card of «Карта и маршруты» (derived from the lesson the card opens).

## D. Concept prerequisite edges to change (src/concepts.ts)

| Concept | Today | Proposed | Reason (read in the concept text) |
|---|---|---|---|
| `train-validation-test` | loss, probability | loss | Idea and example use counts 700/150/150 only; probability appears only in «formal». Removes `probability` from the closure of beginner cards. |
| `markov-chain` | probability, conditional-expectation | probability | Depth 8 today through conditional-expectation → bayes-rule → likelihood → gaussian. Idea and example use only «следующий переход». |
| `bellman-equation` | discounted-return, conditional-expectation | discounted-return, expectation | Example is 0,75·(2+9)=8,25: a weighted mean. The `conditional-expectation` example needs N(0,1). |
| `graph` | vector | (none) | Idea and example use two objects with features 1 and 3; no vector operation. |
Effect: RL topic closure falls from 23 concepts (the largest of 46 topics); `markov-chain` and `bellman-equation` depth from 8 to 2 and 4.
