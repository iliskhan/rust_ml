# Search index and evidence record — build notes (return direction)

## A. One search (B02, B10 / U05)
Measured on the build at 127.0.0.1:5197, header search, 66 non-empty queries (raw output: search-results.txt): 28 return «Найдено: 0».
Zero for whole topics that the textbook teaches: attention, transformer, трансформер, embedding, эмбеддинг, свёртка, свертка, cnn, rnn, lstm, word2vec, gan, bpe, sigmoid, tokenizer, gradient descent.
Zero for every typo tried except one: градент, градиэнт, софтмакс, сигмойда, бэкпроп, аттеншн, ентропия, softmx, uhflbtyn (wrong keyboard layout). «производня» works only because of the ending stripper.
Zero for the two everyday phrases that uiux-research.md §8 names: «насколько ошиблась сеть», «как менять настройки».
Wrong first result: внимание → «Скалярное произведение» (only result); нейрон → «Скалярное произведение»; картинки → «KL-дивергенция»; lora → «Политика» (substring of "exploration"); адам → «Градиент политики»; relu → «Инициализация»; нейросеть → «Переобучение»; вес → «Математическое ожидание» (24 results).
The practice search (#practice, 18 queries): 8 zero — внимание, свертка, свёртка, cnn, адам, backprop, трансформер, градент.

Index to build in `src/searchConcepts.ts` (rename export to `searchAll`, keep `searchConcepts` for CurriculumView):
1. `lessons` from App.tsx (19: title + hint) → result type «Раздел», target `#id`.
2. `curriculum` from curriculum.ts (33 topics: title + summary) → type «Тема», target `explanationHref(lesson, chapter)` or `#lesson`.
3. `practiceTopics` titles (136) + `practiceLessonLabels` → type «Тема с практикой», target `explanationHref(topic.lessonId, topic.id)` (deep link verified for #loss?topic=unit.loss.bce, #architectures?topic=unit.architecture.lstm, #transformer?topic=unit.transformer.attention).
4. refresh cards (10: title + `words`) → type «Карточка», target `#refresh?topic=id`.
5. concepts (51, as now) → type «Понятие», opens the dialog as now.
Order: exact title word > alias > card `words` > idea/summary > rest. Within equal rank: Карточка, Раздел, Тема, Понятие.
Whole-word match first for queries of 4 letters or fewer (stops lora → exploration, вес → everything).

Aliases to add (each one failed in the measurement):
| query words | target |
|---|---|
| внимание, attention, аттеншн, self-attention | #transformer?topic=unit.transformer.attention |
| трансформер, transformer | #transformer |
| свёртка, свертка, cnn, conv, сверточная | #architectures?topic=unit.architecture.cnn |
| rnn, рекуррентная | #architectures?topic=unit.architecture.rnn |
| lstm | #architectures?topic=unit.architecture.lstm |
| embedding, эмбеддинг, векторы слов, word2vec | #word2vec |
| токен, tokenizer, токенизатор, bpe | #advanced?topic=unit.advanced.bpe |
| gan, ган | #gan |
| sigmoid, сигмоида, relu, активация | #neuron?topic=unit.neuron.activation |
| gradient descent, градиентный спуск, sgd, адам, adam, momentum | #optimizers |
| насколько ошиблась сеть, ошибка сети | concept loss + #loss |
| как менять настройки, как менять веса | concept learning-rate + #optimizers |
| софтмакс, софтмах | concept softmax |
| бэкпроп, бекпроп | concept backpropagation + #backprop |
| нейрон, neuron | #neuron |

Typos, only when the normal search finds nothing (ponytail: no fuzzy library):
1. Wrong layout: map Latin keys to the Russian layout (q→й … m→ь, 33 pairs) and search again. uhflbtyn → градиент.
2. One edit: for each query word of 5+ letters, take index title/alias words with Levenshtein distance 1 (plain 15-line function over about 600 words). градент, градиэнт → градиент; сигмойда → сигмоида; ентропия → энтропия; softmx → softmax.
Show the correction: «Ничего не найдено по «градент». Показаны результаты для «градиент».»
Empty state text: «Ничего не найдено. Попробуйте одно короткое слово, например «градиент», или откройте все разделы.» with a link «Все разделы» → #curriculum.

Check to leave behind: one node test file with the 66 queries of search-results.txt as a table `query → expected first target`; today 28 are empty and 8 are wrong.

## B. Evidence record (B06, B11 / R02 / U06)
Existing, keep unchanged: `rustml-practice:v1:[release, exercise, language(, owner)]` → `{ version: 1, draft, help[], history[], activityAt }` (src/practice/local-progress.ts). It is already versioned and keeps guest and account apart. `readLearningProgress` + `latestPracticeWork` already give the last practice work.
Missing: everything outside practice. After a reload the lesson state, scroll, the in-lesson `Exercise` answer and the film question answer are gone, and localStorage has no key at all (measured on #neuron: slider 1 → 3, scroll 2400 → after reload 1 and 0; `Object.keys(localStorage)` = []).

New, one key per owner, written by one small module `src/learning-record.ts` (reuse `practiceStorageKey`'s owner rule and the `rustml-practice-change` event name pattern):
key guest `rustml-learning:v1:guest`, account `rustml-learning:v1:["<ownerId>"]`. An account never reads the guest key (same rule as practice).
```ts
type LearningRecord = {
  version: 1
  place: { lessonId: string; topicId?: string; heading?: string; at: string } | null   // where the reader was
  opened: Record<string, string>                                  // lessonId → last ISO date. Means "opened", nothing more
  checks: { id: string; source: 'lesson' | 'film' | 'card'; text: number; firstCorrect: boolean; at: string; afterDays?: number }[]  // max 300, oldest dropped
  later: { cardId: string; at: string }[]                         // "remind me later", max 20
}
```
- `id` = `lessonId + '/' + question` hashed with the hash loop that `optionOrder.ts` already has; `text` = the same hash of question + options. A changed question gives a new `text`, so an old answer is never shown as an answer to the new text (version rule of B06).
- Only the FIRST answer to a given `text` is stored (`firstCorrect`). Clicking the other options afterwards changes nothing. This separates "solved" from "found the right button on the third click".
- `afterDays` is set when a card task is answered and the previous check of the same card is 2 or more days old. This is the only "recalled after a pause" evidence; it is shown as a fact, not as a level.
- Unreadable or other-version value: do not overwrite. Show «Запись о занятиях не читается. Она оставлена без изменений.» and work without a record (same rule as `parseRecord`).
- Storage refused: the page works, the continue block is not shown, no error banner (as CurriculumView does for the route).
- Nothing is sent to the server. No cloud sync in this step.

Words for the four kinds of evidence (U06), used on the home block, cards and «Мой прогресс»:
«Открывали» (opened), «Ответили с первой попытки» / «Ответили не с первой попытки» (lesson, film and card checks), «Открывали подсказку» and «Есть черновик» (practice, exist), «Вспомнили через N дн.» (afterDays). No percent, no level, no colour scale.
