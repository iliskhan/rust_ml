// Numbers and answer checks of the missions in #start. No React here, so node tests can import it.
export type Basket = { count: number; points: number }[];
export type InstanceId = 'A' | 'B';

/** Count × points for every kind, plus one extra for the whole basket. */
export const basketTotal = (items: Basket, extra = 0): number => items.reduce((sum, { count, points }) => sum + count * points, extra);

export const missionTitles = { m1: 'Собрать итог из частей', m2: 'Поменять правило' };
export type MissionId = keyof typeof missionTitles;

/** Worked example of both missions: apples, pears. */
export const exampleBasket: Basket = [{ count: 2, points: 3 }, { count: 4, points: 2 }];
/** Mission 1, prediction: both contributions are 12. The example basket has already shown its own contributions. */
export const contributionPrediction: Basket = [{ count: 3, points: 4 }, { count: 6, points: 2 }];
/** Mission 2, prediction: a pear gives 3 points instead of 2. */
export const rulePrediction = { before: exampleBasket, after: [{ count: 2, points: 3 }, { count: 4, points: 3 }] satisfies Basket };

/** New cases. Mission 1 asks for the total of `before`; mission 2 changes one number of the rule and gives `after`. */
export const newCases: Record<InstanceId, { before: Basket; after: Basket }> = {
  // «Огород»: carrots, pumpkins.
  A: { before: [{ count: 5, points: 2 }, { count: 2, points: 4 }], after: [{ count: 5, points: 2 }, { count: 2, points: 5 }] },
  // «Рыбалка»: pikes, crucians.
  B: { before: [{ count: 3, points: 5 }, { count: 2, points: 3 }], after: [{ count: 3, points: 6 }, { count: 2, points: 3 }] },
};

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

/**
 * Answers in the order of the fields: m1 — contribution, contribution, total; m2 — new total, growth.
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
  } else {
    const [total, growth] = answers;
    const right = total === basketTotal(after);
    if (!right || growth !== total - old) return wrong(text.growth[total - old] ?? text.growth[growth] ?? (right ? `Новый итог верный. Теперь сравни его с прежним: было ${old}.` : text.recount));
  }
  return { passed: true, message: '' };
}
