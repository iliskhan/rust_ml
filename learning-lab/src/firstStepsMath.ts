// Numbers and answer checks of the missions in #start. No React here, so node tests can import it.
import { missionTitles, projectTitle } from './lessonList.ts';

export { missionTitles, projectTitle };
export type Basket = { count: number; points: number }[];
export type InstanceId = 'A' | 'B';

/** Count × points for every kind, plus one extra for the whole basket. */
export const basketTotal = (items: Basket, extra = 0): number => items.reduce((sum, { count, points }) => sum + count * points, extra);

/** Every page of #start: the eight missions, then the project. */
export const pageTitles = { ...missionTitles, p1: projectTitle };
export type MissionId = keyof typeof pageTitles;

/** Worked example of missions 1, 2 and 5: apples, pears. */
export const exampleBasket: Basket = [{ count: 2, points: 3 }, { count: 4, points: 2 }];
/** Mission 1, prediction: both contributions are 12. The example basket has already shown its own contributions. */
export const contributionPrediction: Basket = [{ count: 3, points: 4 }, { count: 6, points: 2 }];
/** Mission 2, prediction: a pear gives 3 points instead of 2. */
export const rulePrediction = { before: exampleBasket, after: [{ count: 2, points: 3 }, { count: 4, points: 3 }] satisfies Basket };

/** New cases. Mission 1 asks for the total of `before`, and mission 5 adds a bonus to it; mission 2 changes one number of the rule and gives `after`. */
export const newCases: Record<InstanceId, { before: Basket; after: Basket }> = {
  // «Огород»: carrots, pumpkins.
  A: { before: [{ count: 5, points: 2 }, { count: 2, points: 4 }], after: [{ count: 5, points: 2 }, { count: 2, points: 5 }] },
  // «Рыбалка»: pikes, crucians.
  B: { before: [{ count: 3, points: 5 }, { count: 2, points: 3 }], after: [{ count: 3, points: 6 }, { count: 2, points: 3 }] },
};

/** A machine gives the same number of things, its setting, for every token. An example is a pair: tokens, things. */
export type Examples = [tokens: number, things: number][];
type Machine = { setting: number; examples: Examples };
/** Worked example and predictions of missions 3 and 4. */
export const exampleMachine: Machine = { setting: 3, examples: [[1, 3], [2, 6]] };
/** New cases. Mission 3 asks for the setting; mission 4 gives it and asks for the answer to `input`. */
export const machineCases: Record<InstanceId, Machine & { input: number }> = {
  // Paper clips.
  A: { setting: 5, examples: [[2, 10], [3, 15]], input: 6 },
  // Nuts.
  B: { setting: 2, examples: [[3, 6], [5, 10]], input: 8 },
};
/** Mission 5: points that are added once. The prediction changes `example` into `changed`; A and B belong to `newCases`. */
export const bonuses = { example: 5, changed: 7, A: 3, B: 4 };

/** How many things are missing or extra at every example. */
export const misses = (setting: number, examples: Examples): number[] => examples.map(([tokens, things]) => Math.abs(setting * tokens - things));
export const totalMiss = (setting: number, examples: Examples): number => misses(setting, examples).reduce((sum, miss) => sum + miss, 0);
/** Mission 6: what the owner of a machine wants. No setting fits both examples. The prediction, A and B compare the settings 2 and 3. */
export const missExamples: Record<'example' | InstanceId, Examples> = { example: [[1, 2], [3, 8]], A: [[1, 3], [3, 5]], B: [[2, 5], [3, 10]] };

/** Mission 7: the computer tries `settings` in this order. `input` comes after the search. */
export type Search = { examples: Examples; settings: number[]; input: number };
export const searches: Record<'example' | 'prediction' | InstanceId, Search> = {
  example: { examples: exampleMachine.examples, settings: [1, 2, 3, 4], input: 4 },
  // Setting 2 is the first exact hit, 4 is the last one tried, and 3 wins although no setting fits both examples.
  prediction: { examples: [[1, 2], [3, 9]], settings: [1, 2, 3, 4], input: 4 },
  A: { examples: [[1, 2], [3, 6]], settings: [1, 2, 3, 4], input: 4 },
  B: { examples: [[2, 8], [3, 12]], settings: [2, 3, 4, 5], input: 5 },
};
/** One row for every tried setting. `best` is the setting that the computer keeps after this row. */
export function searchRows({ examples, settings }: Search) {
  let best = settings[0];
  return settings.map(setting => {
    if (totalMiss(setting, examples) < totalMiss(best, examples)) best = setting;
    return { setting, answers: examples.map(([tokens]) => setting * tokens), misses: misses(setting, examples), total: totalMiss(setting, examples), best };
  });
}
/** Roles of mission 7 in the order of the rows in its new case. */
export const roleNames = ['примеры для обучения', 'настройка', 'мерка для сравнения', 'новый случай'];

/** Mission 8: two rules that agree on the examples and differ on some input from 1 to 6. */
export const rulePairs: Record<'example' | InstanceId, [(input: number) => number, (input: number) => number]> = {
  // Machines А and Б.
  example: [input => 2 * input, input => 2 * input + (input > 3 ? 1 : 0)],
  // Rules В and Г.
  A: [input => 3 * input, input => Math.min(3 * input, 9)],
  // Rules П and У. They agree only on 4.
  B: [input => input + 4, input => 2 * input],
};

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

const countsOnly = 'Это число предметов. А спрашивают баллы: каждый предмет приносит несколько баллов.';
/** `total`: wrong total of mission 1 → text. `growth`: wrong growth of mission 2 → text; `recount`: any other answer there with a wrong new total. */
const mistakes: Record<InstanceId, { total: Record<number, string>; growth: Record<number, string>; recount: string }> = {
  A: {
    total: {
      13: 'Похоже, ты сложил все числа подряд. Но 5 морковок по 2 — это не 5 + 2, а 5 раз по 2.',
      7: countsOnly,
      6: 'Ты сложил баллы за одну морковку и одну тыкву. Но морковок 5, а тыкв 2.',
      24: 'Проверь, какое число к чему относится: 2 балла — за морковку, 4 — за тыкву.',
    },
    growth: {
      1: 'Ты прибавил 1 один раз. Но тыкв две, и дороже стала каждая.',
      5: 'Пять — это число морковок. А дороже стали тыквы, их две.',
    },
    recount: 'Посчитай вклад тыкв заново: 2 тыквы по 5. Вклад морковок не изменился.',
  },
  B: {
    total: {
      13: 'Похоже, ты сложил все числа подряд. Но 3 щуки по 5 — это не 3 + 5, а 3 раза по 5.',
      5: countsOnly,
      8: 'Ты сложил баллы за одну щуку и одного карася. Но щук 3, а карасей 2.',
      19: 'Проверь, какое число к чему относится: 5 баллов — за щуку, 3 — за карася.',
    },
    growth: {
      1: 'Ты прибавил 1 один раз. Но щук три, и дороже стала каждая.',
      2: 'Два — это число карасей. А дороже стали щуки, их три.',
    },
    recount: 'Посчитай вклад щук заново: 3 щуки по 6. Вклад карасей не изменился.',
  },
};

const machineMistakes: Record<InstanceId, { setting: Record<number, string>; examples: string; second: string; answer: Record<number, string>; apply: string; fixed: string }> = {
  A: {
    setting: {
      8: '«Прибавить 8» подходит к первому примеру: 2 + 8 = 10. Проверь на втором: 3 + 8 = 11, а нужно 15. Не подходит. И правило автомата другое: одно и то же число за каждый жетон.',
      10: '10 скрепок — это за два жетона. Сколько тогда за один?',
    },
    examples: 'Проверь своё число на обоих примерах: 2 жетона должны дать 10, 3 жетона — 15.',
    second: 'Настройка верная. Теперь проверка: 3 жетона, за каждый по 5 скрепок.',
    answer: { 20: '20 — это ответ для четырёх жетонов. А жетонов 6.', 11: 'Правило не «прибавить 5», а «по 5 за каждый жетон».' },
    apply: 'Настройка 5, вход 6. Ответ — 6 раз по 5.',
    fixed: 'Число скрепок верное. Но настройка закреплена: и в примерах, и сейчас она 5. Другой только вход.',
  },
  B: {
    setting: {
      3: '«Прибавить 3» подходит к первому примеру: 3 + 3 = 6. Проверь на втором: 5 + 3 = 8, а нужно 10. Не подходит.',
      6: '6 орехов — это за три жетона. Сколько тогда за один?',
    },
    examples: 'Проверь своё число на обоих примерах: 3 жетона должны дать 6, 5 жетонов — 10.',
    second: 'Настройка верная. Теперь проверка: 5 жетонов, за каждый по 2 ореха.',
    answer: { 14: '14 — это ответ для семи жетонов. А жетонов 8.', 10: 'Правило не «прибавить 2», а «по 2 за каждый жетон».' },
    apply: 'Настройка 2, вход 8. Ответ — 8 раз по 2.',
    fixed: 'Число орехов верное. Но настройка закреплена: и в примерах, и сейчас она 2. Другой только вход.',
  },
};
/** Mission 5: wrong total → text; `recount`: any other wrong total; `empty`: a wrong answer for nothing but the bonus. */
const bonusMistakes: Record<InstanceId, { total: Record<number, string>; recount: string; empty: string }> = {
  A: {
    total: {
      39: 'Ты прибавил 3 балла к каждому предмету. Но добавка даётся один раз за весь ящик.',
      24: 'Добавка прибавлена дважды — за морковки и за тыквы. Она одна на весь ящик.',
      18: 'Вклады посчитаны верно. Осталось один раз прибавить добавку за ящик.',
    },
    recount: 'Сначала два вклада, потом один раз добавка: морковки, тыквы, +3.',
    empty: 'Вкладов нет, но добавка за ящик остаётся.',
  },
  B: {
    total: {
      41: 'Ты прибавил 4 балла к каждой рыбе. Но добавка даётся один раз за весь улов.',
      29: 'Добавка прибавлена дважды — за щук и за карасей. Она одна на весь улов.',
      21: 'Вклады посчитаны верно. Осталось один раз прибавить добавку за улов.',
    },
    recount: 'Сначала два вклада, потом один раз добавка: щуки, караси, +4.',
    empty: 'Вкладов нет, но добавка за улов остаётся.',
  },
};

const halfMiss = '1 — это промах только в одном примере. Сложи промахи по обоим примерам.';
const oneHit = 'Настройка 3 точно попала в первый пример. Но во втором она дала 9 вместо 5: лишних 4. Общий промах 0 + 4 = 4.';
const bothShort = 'Настройка 2 даёт 4 и 6. Нужно 5 и 10. Не хватает 1 и не хватает 4: всего 5.';
/** Mission 6: setting → wrong total miss → text. */
const missMistakes: Record<InstanceId, { things: string; totals: Record<number, Record<number, string>> }> = {
  A: { things: 'орехов', totals: {
    2: { 0: 'Настройка 2: в первом примере не хватает 1 ореха, во втором 1 лишний. Они не гасят друг друга. Это два промаха: 1 + 1 = 2.', 1: `Настройка 2: ${halfMiss}` },
    3: { 0: oneHit, 1: oneHit },
  } },
  B: { things: 'скрепок', totals: {
    2: { 1: bothShort, 3: bothShort, 4: bothShort },
    3: { 0: 'Настройка 3: в первом примере 1 скрепка лишняя, во втором 1 не хватает. Они не гасят друг друга. Это два промаха: 1 + 1 = 2.', 1: `Настройка 3: ${halfMiss}` },
  } },
};
/** Mission 7: a wrong total miss of setting 3. */
const searchMiss: Record<InstanceId, string> = {
  A: 'Настройка 3 даёт 3 и 9. Нужно 2 и 6. Лишний 1 и лишних 3: всего 4.',
  B: 'Настройка 3 даёт 6 и 9. Нужно 8 и 12. Не хватает 2 и не хватает 3: всего 5.',
};
/** Mission 7: what the row of each role is, without the name of the role. */
const roleHints = ['Это пары «вход → нужный ответ». По ним компьютер проверял настройки.', 'Это число внутри правила. Его компьютер и подбирал.', 'По этому числу компьютер выбирал лучшую настройку.', 'Этот вход дали автомату после перебора. Нужного ответа для него никто не записал.'];

/**
 * The project. `card`: a recorded number instead of the answer of the rule; `added`: the setting is added; `rule`: any other answer. A wrong total miss of the rule — `cancel`: 0, `half`: one flashlight only, `recount`: any other.
 * A wrong total miss of each record as the answer — `exact`: 0, `other`: any other. `middle`: the option that calls the answer of the rule, the middle one, the only best.
 */
const cardMistakes: Record<InstanceId, { card: string; added?: string; rule: string; cancel: string; half: string; recount: string; exact: [string, string]; other: [string, string]; middle: string }> = {
  A: {
    card: 'Это число записано у фонарика. А спрашивают ответ правила: за каждую батарейку 3 часа, батареек 2.',
    // «Прибавить 3» gives 5 here, the same number as a record, so `card` names the rule too.
    rule: 'Настройка 3 закреплена. Ответ правила — число батареек, умноженное на 3.',
    cancel: 'У фонарика № 6 правило дало на 1 час больше, у № 7 — на 1 час меньше. Они не гасят друг друга. Это два промаха: 1 + 1 = 2.',
    half: '1 — это промах только у одного фонарика. Сложи промахи у обоих.',
    recount: 'Правило отвечает 6. Сравни 6 с каждой записью: 5 часов и 7 часов. Потом сложи два промаха.',
    exact: ['Ответ 5 точно попал в запись фонарика № 6. Но у № 7 записано 7: не хватает 2. Общий промах 0 + 2 = 2.', 'Ответ 7 точно попал в запись фонарика № 7. Но у № 6 записано 5: лишних 2. Общий промах 2 + 0 = 2.'],
    other: ['Сравни ответ 5 с каждой записью: 5 часов и 7 часов. Потом сложи два промаха.', 'Сравни ответ 7 с каждой записью: 5 часов и 7 часов. Потом сложи два промаха.'],
    middle: 'Числа верные. Посмотри на них: ответы 5, 6 и 7 дают один и тот же общий промах 2. По этой мерке 6 не лучше, чем 5 или 7.',
  },
  B: {
    card: 'Это число записано у фонарика. А спрашивают ответ правила: за каждую батарейку 3 часа, батареек 3.',
    added: 'Правило не «прибавить 3», а «по 3 часа за каждую батарейку».',
    rule: 'Настройка 3 закреплена. Ответ правила — число батареек, умноженное на 3.',
    cancel: 'У фонарика № 9 правило дало на 2 часа больше, у № 10 — на 2 часа меньше. Они не гасят друг друга. Это два промаха: 2 + 2 = 4.',
    half: '2 — это промах только у одного фонарика. Сложи промахи у обоих.',
    recount: 'Правило отвечает 9. Сравни 9 с каждой записью: 7 часов и 11 часов. Потом сложи два промаха.',
    exact: ['Ответ 7 точно попал в запись фонарика № 9. Но у № 10 записано 11: не хватает 4. Общий промах 0 + 4 = 4.', 'Ответ 11 точно попал в запись фонарика № 10. Но у № 9 записано 7: лишних 4. Общий промах 4 + 0 = 4.'],
    other: ['Сравни ответ 7 с каждой записью: 7 часов и 11 часов. Потом сложи два промаха.', 'Сравни ответ 11 с каждой записью: 7 часов и 11 часов. Потом сложи два промаха.'],
    middle: 'Числа верные. Посмотри на них: ответы 7, 9 и 11 дают один и тот же общий промах 4. По этой мерке 9 не лучше, чем 7 или 11.',
  },
};
/** The project: the option that names a cause and stops there. */
const onlyGuess = 'Числа верные. Но двух фонариков мало, чтобы назвать причину. Может быть, это случайность. А может быть, ошибка в записи или отличие, которого нет в таблице. Сначала это надо выяснить.';

/**
 * Answers in the order of the fields: m1 — contribution, contribution, total; m2 — new total, growth; m3 — setting, answer to the second example;
 * m4 — answer, chosen option (the first one is right); m5 — total, total of an empty basket; m6 — total miss of setting 2, of setting 3, chosen option;
 * m7 — total miss of setting 3, setting, answer, four roles, chosen option; m8 A — input, two answers, chosen option; m8 B — two answers for the input 5, input, chosen option;
 * p1 — answer of the rule, its total miss, total miss of the lower and of the higher record as the answer, chosen option (the first one is right).
 * The caller first makes sure that every field holds a whole number: an unfinished entry is not an attempt.
 * The message is empty when passed, because that text depends on the hints and attempts of the record.
 */
export function checkMission(id: MissionId, instance: InstanceId, answers: number[]): { passed: boolean; message: string } {
  const { before, after } = newCases[instance], text = mistakes[instance], old = basketTotal(before);
  const wrong = (message: string) => ({ passed: false, message });
  if (id === 'm1') {
    const parts = before.map(({ count, points }) => count * points), total = answers[2];
    if (text.total[total]) return wrong(text.total[total]);
    if (parts.some((part, index) => part !== answers[index])) return wrong('Вклад — это число штук, умноженное на баллы за одну штуку.');
    if (parts.includes(total)) return wrong('Это вклад только одного вида. Итог — оба вклада вместе.');
    if (total !== old) return wrong('Оба вклада верные. Сложи их ещё раз.');
  } else if (id === 'm2') {
    const [total, growth] = answers;
    const right = total === basketTotal(after);
    if (!right || growth !== total - old) return wrong(text.growth[total - old] ?? text.growth[growth] ?? (right ? `Новый итог верный. Теперь сравни его с прежним: было ${old}.` : text.recount));
  } else if (id === 'm5') {
    const [total, empty] = answers, bonus = bonuses[instance], { total: known, recount, empty: onlyBonus } = bonusMistakes[instance];
    if (total !== old + bonus) return wrong(known[total] ?? recount);
    if (empty !== bonus) return wrong(onlyBonus);
  } else if (id === 'm6') {
    const { things, totals } = missMistakes[instance];
    for (const [index, setting] of [2, 3].entries())
      if (answers[index] !== totalMiss(setting, missExamples[instance]))
        return wrong(totals[setting][answers[index]] ?? `Проверь общий промах настройки ${setting}: для каждого примера сосчитай, сколько ${things} не хватает или сколько лишних. Потом сложи два числа.`);
    if (answers[2] !== 0) return wrong('Оба общих промаха верные, и они разные. Лучше та настройка, у которой общий промах меньше.');
  } else if (id === 'm7') {
    const [total, setting, answer, ...rest] = answers, { examples, input } = searches[instance], { best } = searchRows(searches[instance]).at(-1)!;
    const row = roleNames.findIndex((_, role) => rest[role] !== role);
    if (total !== totalMiss(3, examples)) return wrong(searchMiss[instance]);
    if (setting !== best) return wrong('Компьютер берёт настройку с самым маленьким общим промахом. Найди ту, которая подходит к обоим примерам точно.');
    if (answer !== best * input) return wrong(examples.some(([, things]) => things === answer) ? 'Это ответ из примеров. Новый вход другой: применяй закреплённую настройку к нему.' : 'Настройка закреплена. Ответ — вход, умноженный на неё.');
    if (row >= 0) return wrong(`Числа верные. Проверь строку ${row + 1} в списке «Что это?». ${roleHints[row]}`);
    if (rest[roleNames.length] !== 0) return wrong('Во время применения настройка закреплена. Она менялась, пока компьютер перебирал варианты.');
  } else if (id === 'm8') {
    const [first, second] = rulePairs[instance], input = answers[instance === 'A' ? 0 : 2], outside = input < 1 || input > 6 ? 'Нужен вход от 1 до 6.' : '';
    if (instance === 'A') {
      if (outside) return wrong(outside);
      if (first(input) === second(input)) return wrong('На этом входе оба правила дают одно и то же: предел 9 ещё не мешает. Нужен вход, где правило В даёт больше 9.');
      if (answers[1] !== first(input)) return wrong('Вход подходит. Проверь правило В: вход умножить на 3.');
      if (answers[2] !== second(input)) return wrong('Правило Г не даёт больше 9 наклеек. Если по счёту выходит больше — ответ 9.');
      if (answers[3] !== 0) return wrong('Оба правила дают на этих примерах одно и то же. По ним правила не различить.');
    } else {
      if (answers[0] !== first(5)) return wrong('Правило П: к входу прибавить 4.');
      if (answers[1] !== second(5)) return wrong('Правило У: вход умножить на 2.');
      if (outside) return wrong(outside);
      if (first(input) !== second(input)) return wrong(`На входе ${input} правила дают разные ответы: ${first(input)} и ${second(input)}. Значит, он как раз помогает. Ищи вход, где ответы одинаковые.`);
      if (answers[3] !== 0) return wrong('Оба правила дают на этом примере одно и то же. По нему правила не различить.');
    }
  } else if (id === 'p1') {
    const { input, hours } = project.cards[instance], text = cardMistakes[instance], rule = project.setting * input, total = answerMiss(rule, hours);
    if (answers[0] !== rule) return wrong(hours.includes(answers[0]) ? text.card : answers[0] === input + project.setting && text.added || text.rule);
    if (answers[1] !== total) return wrong(answers[1] === 0 ? text.cancel : answers[1] === total / 2 ? text.half : text.recount);
    for (const [index, recorded] of hours.entries())
      if (answers[2 + index] !== answerMiss(recorded, hours)) return wrong(answers[2 + index] === 0 ? text.exact[index] : text.other[index]);
    if (answers[4] !== 0) return wrong(answers[4] === 1 ? text.middle : onlyGuess);
  } else {
    const [first, second] = answers, { setting, examples: [, [, things]], input } = machineCases[instance], machine = machineMistakes[instance];
    if (id === 'm3') {
      if (first !== setting) return wrong(machine.setting[first] ?? machine.examples);
      if (second !== things) return wrong(machine.second);
    } else {
      if (first !== setting * input) return wrong(machine.answer[first] ?? machine.apply);
      if (second !== 0) return wrong(machine.fixed);
    }
  }
  return { passed: true, message: '' };
}
