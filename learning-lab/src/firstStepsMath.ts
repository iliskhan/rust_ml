// Numbers and answer checks of the missions in #start. No React here, so node tests can import it.
export type Basket = { count: number; points: number }[];
export type InstanceId = 'A' | 'B';

/** Count × points for every kind, plus one extra for the whole basket. */
export const basketTotal = (items: Basket, extra = 0): number => items.reduce((sum, { count, points }) => sum + count * points, extra);

export const missionTitles = { m1: 'Собрать итог из частей', m2: 'Поменять правило', m3: 'Найти скрытое число', m4: 'Применить правило к новому', m5: 'Добавка один раз' };
export type MissionId = keyof typeof missionTitles;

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
type Machine = { setting: number; examples: [tokens: number, things: number][] };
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

/**
 * Answers in the order of the fields: m1 — contribution, contribution, total; m2 — new total, growth; m3 — setting, answer to the second example;
 * m4 — answer, chosen option (the first one is right); m5 — total, total of an empty basket.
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
    if (total !== old) return wrong('Пока не сходится. Найди вклад каждого вида отдельно, потом сложи два вклада.');
  } else if (id === 'm2') {
    const [total, growth] = answers;
    const right = total === basketTotal(after);
    if (!right || growth !== total - old) return wrong(text.growth[total - old] ?? text.growth[growth] ?? (right ? `Новый итог верный. Теперь сравни его с прежним: было ${old}.` : text.recount));
  } else if (id === 'm5') {
    const [total, empty] = answers, bonus = bonuses[instance], { total: known, recount, empty: onlyBonus } = bonusMistakes[instance];
    if (total !== old + bonus) return wrong(known[total] ?? recount);
    if (empty !== bonus) return wrong(onlyBonus);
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
