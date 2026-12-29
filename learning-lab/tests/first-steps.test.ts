import test from 'node:test';
import assert from 'node:assert/strict';
import { answerMiss, basketTotal, bonuses, checkMission, contributionPrediction, exampleBasket, exampleMachine, machineCases, misses, missExamples, missionTitles, newCases, pageTitles, project, projectTitle, roleNames, rulePairs, rulePrediction, searches, searchRows, totalMiss, type Basket, type Examples, type InstanceId, type MissionId } from '../src/firstStepsMath.ts';
import { missions, searchTable } from '../src/firstStepsMissions.ts';
import { optionOrder } from '../src/optionOrder.ts';
import { decode, missionLabel, readFirstSteps, writeMission, type MissionEvent } from '../src/firstStepsRecord.ts';

const parts = (items: Basket) => items.map(({ count, points }) => count * points);
/** Wrong methods that a beginner plausibly uses on two kinds of things. */
function wrongTotals([a, b]: Basket) {
  return {
    addAll: a.count + a.points + b.count + b.points, countsOnly: a.count + b.count, pointsOnly: a.points + b.points, swapped: a.count * b.points + b.count * a.points,
    sumTimesSum: (a.count + b.count) * (a.points + b.points), firstOnly: a.count * a.points, secondOnly: b.count * b.points,
  };
}

test('no wrong method reaches the right total, and every wrong method that has its own text gives another number', () => {
  const guided = [{ count: 4, points: 2 }, { count: 3, points: 3 }];
  for (const [items, expected] of [[exampleBasket, 14], [guided, 17], [newCases.A.before, 18], [newCases.B.before, 21]] as [Basket, number][]) {
    assert.equal(basketTotal(items), expected);
    const { sumTimesSum, firstOnly, secondOnly, ...named } = wrongTotals(items);
    for (const wrong of [sumTimesSum, firstOnly, secondOnly, ...Object.values(named)]) assert.notEqual(wrong, expected);
    assert.equal(new Set(Object.values(named)).size, 4);
  }
  assert.equal(basketTotal(exampleBasket, 5), 19);
});

test('the prediction of mission 1 has two equal contributions, so neither more things nor a higher price is the answer', () => {
  assert.deepEqual(parts(contributionPrediction), [12, 12]);
  const [apples, pears] = contributionPrediction;
  assert.ok(apples.count < pears.count && apples.points > pears.points);
  assert.deepEqual(parts(exampleBasket), [6, 8]);
});

test('mission 2: one more point for a thing adds the number of these things, one more thing adds its points', () => {
  const change = (before: Basket, after: Basket) => [basketTotal(after), basketTotal(after) - basketTotal(before)];
  const [apples, pears] = exampleBasket, { A, B } = newCases;
  assert.deepEqual(change(rulePrediction.before, rulePrediction.after), [18, 4]);
  assert.deepEqual(change(exampleBasket, [apples, { ...pears, count: 5 }]), [16, 2]);
  assert.deepEqual(change(exampleBasket, [{ ...apples, points: 4 }, pears]), [16, 2]);
  assert.deepEqual(change(A.before, A.after), [20, 2]);
  assert.deepEqual(change(A.before, [{ ...A.before[0], points: 3 }, A.before[1]]), [23, 5]);
  assert.deepEqual(change(B.before, B.after), [24, 3]);
  assert.deepEqual(change(B.before, [B.before[0], { ...B.before[1], points: 4 }]), [23, 2]);
  assert.deepEqual(missionTitles, { m1: 'Собрать итог из частей', m2: 'Поменять правило', m3: 'Найти скрытое число', m4: 'Применить правило к новому', m5: 'Добавка один раз', m6: 'Сосчитать промах', m7: 'Что делает компьютер', m8: 'Не верить слишком рано' });
  // The project is the last page and not a ninth mission.
  assert.deepEqual(Object.entries(pageTitles), [...Object.entries(missionTitles), ['p1', projectTitle]]);
});

test('mission 1 names the mistake behind each wrong total', () => {
  const texts: Record<InstanceId, Record<'addAll' | 'countsOnly' | 'pointsOnly' | 'swapped', string>> = {
    A: {
      addAll: 'Похоже, ты сложил все числа подряд. Но 5 морковок по 2 — это не 5 + 2, а 5 раз по 2.',
      countsOnly: 'Это число предметов. А спрашивают баллы: каждый предмет приносит несколько баллов.',
      pointsOnly: 'Ты сложил баллы за одну морковку и одну тыкву. Но морковок 5, а тыкв 2.',
      swapped: 'Проверь, какое число к чему относится: 2 балла — за морковку, 4 — за тыкву.',
    },
    B: {
      addAll: 'Похоже, ты сложил все числа подряд. Но 3 щуки по 5 — это не 3 + 5, а 3 раза по 5.',
      countsOnly: 'Это число предметов. А спрашивают баллы: каждый предмет приносит несколько баллов.',
      pointsOnly: 'Ты сложил баллы за одну щуку и одного карася. Но щук 3, а карасей 2.',
      swapped: 'Проверь, какое число к чему относится: 5 баллов — за щуку, 3 — за карася.',
    },
  };
  for (const instance of ['A', 'B'] as const) {
    const items = newCases[instance].before, [first, second] = parts(items), wrong = wrongTotals(items);
    const say = (...answers: number[]) => checkMission('m1', instance, answers);
    assert.deepEqual(say(first, second, first + second), { passed: true, message: '' });
    for (const method of ['addAll', 'countsOnly', 'pointsOnly', 'swapped'] as const) assert.deepEqual(say(first, second, wrong[method]), { passed: false, message: texts[instance][method] });
    for (const part of [first, second]) assert.deepEqual(say(first, second, part), { passed: false, message: 'Это вклад только одного вида. Итог — оба вклада вместе.' });
    assert.deepEqual(say(first, second, 99), { passed: false, message: 'Оба вклада верные. Сложи их ещё раз.' });
    // Two wrong contributions may add up to the right total or to the number of one kind.
    for (const answers of [[second, first, first + second], [first - 1, second + 1, first + second], [1, first - 1, first]]) assert.deepEqual(say(...answers), { passed: false, message: 'Вклад — это число штук, умноженное на баллы за одну штуку.' });
    assert.equal(say(first, second, NaN).passed, false);
  }
});

test('mission 2 names the mistake behind a wrong new total or a wrong growth', () => {
  const expected = {
    A: { key: [20, 2], once: 'Ты прибавил 1 один раз. Но тыкв две, и дороже стала каждая.', otherKind: [23, 5, 'Пять — это число морковок. А дороже стали тыквы, их две.'], recount: 'Посчитай вклад тыкв заново: 2 тыквы по 5. Вклад морковок не изменился.' },
    B: { key: [24, 3], once: 'Ты прибавил 1 один раз. Но щук три, и дороже стала каждая.', otherKind: [23, 2, 'Два — это число карасей. А дороже стали щуки, их три.'], recount: 'Посчитай вклад щук заново: 3 щуки по 6. Вклад карасей не изменился.' },
  } as const;
  for (const instance of ['A', 'B'] as const) {
    const { key: [total, growth], once, otherKind: [otherTotal, otherGrowth, otherText], recount } = expected[instance];
    const say = (...answers: number[]) => checkMission('m2', instance, answers);
    assert.deepEqual(say(total, growth), { passed: true, message: '' });
    for (const answers of [[total - growth + 1, 1], [total - growth + 1, growth], [total, 1]]) assert.deepEqual(say(...answers), { passed: false, message: once });
    for (const answers of [[otherTotal, otherGrowth], [total, otherGrowth]]) assert.deepEqual(say(...answers), { passed: false, message: otherText });
    // The new total is right, so the message must not send the learner back to it.
    for (const wrong of [0, 99, total, total - growth]) assert.deepEqual(say(total, wrong), { passed: false, message: `Новый итог верный. Теперь сравни его с прежним: было ${total - growth}.` });
    for (const answers of [[99, growth], [99, 99], [total - growth, 0]]) assert.deepEqual(say(...answers), { passed: false, message: recount });
  }
});

/** Every setting from 1 to 12 that fits all examples. */
const fitting = (examples: [number, number][]) => Array.from({ length: 12 }, (_, i) => i + 1).filter(setting => examples.every(([tokens, things]) => setting * tokens === things));

test('mission 3: one setting fits both examples, and a rule that adds a number fits only the first one', () => {
  const second: [number, number][] = [[2, 8], [3, 12]];
  for (const [{ setting, examples }, expected] of [[exampleMachine, 3], [{ setting: 4, examples: second }, 4], [machineCases.A, 5], [machineCases.B, 2]] as const) {
    assert.deepEqual([setting, fitting(examples)], [expected, [expected]]);
    const [[firstIn, firstOut], [nextIn, nextOut]] = examples;
    assert.notEqual(nextIn + firstOut - firstIn, nextOut);
  }
  assert.deepEqual([[1, 2], [2, 4]], exampleMachine.examples.map(([tokens]) => [tokens, 2 * tokens]));
  const expected = {
    A: { key: [5, 15], added: [8, '«Прибавить 8» подходит к первому примеру: 2 + 8 = 10. Проверь на втором: 3 + 8 = 11, а нужно 15. Не подходит. И правило автомата другое: одно и то же число за каждый жетон.'], whole: [10, '10 скрепок — это за два жетона. Сколько тогда за один?'], other: 'Проверь своё число на обоих примерах: 2 жетона должны дать 10, 3 жетона — 15.', second: 'Настройка верная. Теперь проверка: 3 жетона, за каждый по 5 скрепок.' },
    B: { key: [2, 10], added: [3, '«Прибавить 3» подходит к первому примеру: 3 + 3 = 6. Проверь на втором: 5 + 3 = 8, а нужно 10. Не подходит.'], whole: [6, '6 орехов — это за три жетона. Сколько тогда за один?'], other: 'Проверь своё число на обоих примерах: 3 жетона должны дать 6, 5 жетонов — 10.', second: 'Настройка верная. Теперь проверка: 5 жетонов, за каждый по 2 ореха.' },
  } as const;
  for (const instance of ['A', 'B'] as const) {
    const { key: [setting, check], added, whole, other, second } = expected[instance], [[tokens, things]] = machineCases[instance].examples;
    const say = (...answers: number[]) => checkMission('m3', instance, answers);
    assert.deepEqual([things - tokens, things], [added[0], whole[0]]);
    assert.deepEqual(say(setting, check), { passed: true, message: '' });
    for (const [wrong, message] of [added, whole]) for (const last of [check, 0]) assert.deepEqual(say(wrong, last), { passed: false, message });
    for (const wrong of [0, setting + 2, 99]) assert.deepEqual(say(wrong, check), { passed: false, message: other });
    // The setting is right, so the message must not send the learner back to it.
    for (const wrong of [0, setting, things]) assert.deepEqual(say(setting, wrong), { passed: false, message: second });
  }
});

test('mission 4: the setting stays, and the number alone is not enough', () => {
  const expected = {
    A: { key: 30, before: [20, '20 — это ответ для четырёх жетонов. А жетонов 6.'], added: [11, 'Правило не «прибавить 5», а «по 5 за каждый жетон».'], other: 'Настройка 5, вход 6. Ответ — 6 раз по 5.', fixed: 'Число скрепок верное. Но настройка закреплена: и в примерах, и сейчас она 5. Другой только вход.' },
    B: { key: 16, before: [14, '14 — это ответ для семи жетонов. А жетонов 8.'], added: [10, 'Правило не «прибавить 2», а «по 2 за каждый жетон».'], other: 'Настройка 2, вход 8. Ответ — 8 раз по 2.', fixed: 'Число орехов верное. Но настройка закреплена: и в примерах, и сейчас она 2. Другой только вход.' },
  } as const;
  for (const instance of ['A', 'B'] as const) {
    const { key, before, added, other, fixed } = expected[instance], { setting, examples, input } = machineCases[instance];
    const say = (...answers: number[]) => checkMission('m4', instance, answers);
    assert.deepEqual([setting * input, setting * { A: 4, B: 7 }[instance], setting + input], [key, before[0], added[0]]);
    assert.ok(examples.every(([tokens]) => tokens !== input), 'the input is new');
    assert.deepEqual(say(key, 0), { passed: true, message: '' });
    for (const [wrong, message] of [before, added]) for (const choice of [0, 1]) assert.deepEqual(say(wrong, choice), { passed: false, message });
    assert.deepEqual(say(99, 0), { passed: false, message: other });
    for (const choice of [1, 2]) assert.deepEqual(say(key, choice), { passed: false, message: fixed });
    assert.equal(missions.m4.cases[instance].choice!.options[0], 'Только вход');
  }
});

test('mission 5: the bonus is added once, and every other way gives its own number and message', () => {
  const ways = (items: Basket, bonus: number) => ({ once: basketTotal(items, bonus), perItem: basketTotal(items.map(({ count, points }) => ({ count, points: points + bonus }))), perKind: basketTotal(items, 2 * bonus), forgotten: basketTotal(items) });
  assert.deepEqual(ways(exampleBasket, bonuses.example), { once: 19, perItem: 44, perKind: 24, forgotten: 14 });
  assert.deepEqual([2 * (3 + 5), 4 * (2 + 5)], [16, 28]);
  // The prediction, then one more point of the bonus and one more point for a pear.
  const [apples, pears] = exampleBasket, items = pears.count + apples.count, growth = bonuses.changed - bonuses.example;
  assert.deepEqual([basketTotal(exampleBasket, bonuses.changed), growth, items, growth * items], [21, 2, 6, 12]);
  assert.deepEqual([basketTotal(exampleBasket, 6), basketTotal([apples, { ...pears, points: 3 }], 5)], [20, 23]);
  const expected = {
    A: { key: 21, empty: 3, perItem: [39, 'Ты прибавил 3 балла к каждому предмету. Но добавка даётся один раз за весь ящик.'], perKind: [24, 'Добавка прибавлена дважды — за морковки и за тыквы. Она одна на весь ящик.'], forgotten: [18, 'Вклады посчитаны верно. Осталось один раз прибавить добавку за ящик.'], other: 'Сначала два вклада, потом один раз добавка: морковки, тыквы, +3.', nothing: 'Вкладов нет, но добавка за ящик остаётся.' },
    B: { key: 25, empty: 4, perItem: [41, 'Ты прибавил 4 балла к каждой рыбе. Но добавка даётся один раз за весь улов.'], perKind: [29, 'Добавка прибавлена дважды — за щук и за карасей. Она одна на весь улов.'], forgotten: [21, 'Вклады посчитаны верно. Осталось один раз прибавить добавку за улов.'], other: 'Сначала два вклада, потом один раз добавка: щуки, караси, +4.', nothing: 'Вкладов нет, но добавка за улов остаётся.' },
  } as const;
  for (const instance of ['A', 'B'] as const) {
    const { key, empty, perItem, perKind, forgotten, other, nothing } = expected[instance], found = ways(newCases[instance].before, bonuses[instance]);
    const say = (...answers: number[]) => checkMission('m5', instance, answers);
    assert.deepEqual(found, { once: key, perItem: perItem[0], perKind: perKind[0], forgotten: forgotten[0] });
    assert.equal(basketTotal(newCases[instance].before.map(({ points }) => ({ count: 0, points })), bonuses[instance]), empty);
    assert.deepEqual(say(key, empty), { passed: true, message: '' });
    for (const [wrong, message] of [perItem, perKind, forgotten]) for (const last of [empty, 0]) assert.deepEqual(say(wrong, last), { passed: false, message });
    assert.deepEqual(say(key + 1, empty), { passed: false, message: other });
    for (const wrong of [0, key]) assert.deepEqual(say(key, wrong), { passed: false, message: nothing });
  }
});

/** Every message of a new case: wrong answers → text. The caller gives the right answers first. */
function says(id: MissionId, instance: InstanceId, right: number[][], wrong: [answers: number[], message: string][]) {
  for (const answers of right) assert.deepEqual(checkMission(id, instance, answers), { passed: true, message: '' }, `${id} ${instance}: ${answers}`);
  for (const [answers, message] of wrong) assert.deepEqual(checkMission(id, instance, answers), { passed: false, message }, `${id} ${instance}: ${answers}`);
}

test('mission 6: misses are counted without a sign, no setting fits, and the worked example ends in a tie', () => {
  const table = (examples: Examples, settings: number[]) => settings.map(setting => [...misses(setting, examples), totalMiss(setting, examples)]);
  assert.deepEqual(table(missExamples.example, [1, 2, 3, 4]), [[1, 5, 6], [0, 2, 2], [1, 1, 2], [2, 4, 6]]);
  assert.deepEqual(table(missExamples.A, [1, 2, 3]), [[2, 2, 4], [1, 1, 2], [0, 4, 4]]);
  assert.deepEqual(table(missExamples.B, [2, 3, 4]), [[1, 4, 5], [1, 1, 2], [3, 2, 5]]);
  for (const examples of Object.values(missExamples)) assert.deepEqual(fitting(examples), []);
});

test('mission 6 names the setting whose total miss is wrong, and a wrong choice does not send the learner back to right totals', () => {
  const recount = (setting: number, things: string) => `Проверь общий промах настройки ${setting}: для каждого примера сосчитай, сколько ${things} не хватает или сколько лишних. Потом сложи два числа.`;
  const half = (setting: number) => `Настройка ${setting}: 1 — это промах только в одном примере. Сложи промахи по обоим примерам.`;
  const oneHit = 'Настройка 3 точно попала в первый пример. Но во втором она дала 9 вместо 5: лишних 4. Общий промах 0 + 4 = 4.', choice = 'Оба общих промаха верные, и они разные. Лучше та настройка, у которой общий промах меньше.';
  says('m6', 'A', [[2, 4, 0]], [
    [[0, 4, 0], 'Настройка 2: в первом примере не хватает 1 ореха, во втором 1 лишний. Они не гасят друг друга. Это два промаха: 1 + 1 = 2.'], [[1, 4, 0], half(2)], [[8, 0, 1], recount(2, 'орехов')],
    [[2, 0, 1], oneHit], [[2, 1, 1], oneHit], [[2, 14, 0], recount(3, 'орехов')], [[2, 4, 1], choice], [[2, 4, 2], choice],
  ]);
  const short = 'Настройка 2 даёт 4 и 6. Нужно 5 и 10. Не хватает 1 и не хватает 4: всего 5.';
  says('m6', 'B', [[5, 2, 0]], [
    [[1, 2, 0], short], [[3, 2, 0], short], [[4, 2, 0], short], [[10, 0, 0], recount(2, 'скрепок')],
    [[5, 0, 0], 'Настройка 3: в первом примере 1 скрепка лишняя, во втором 1 не хватает. Они не гасят друг друга. Это два промаха: 1 + 1 = 2.'], [[5, 1, 0], half(3)], [[5, 5, 0], recount(3, 'скрепок')], [[5, 2, 1], choice],
  ]);
  for (const [instance, best] of [['A', 2], ['B', 3]] as const) assert.equal(missions.m6.cases[instance].choice!.options[0], `Настройка ${best}`);
});

test('mission 7: the computer tries the settings in order and keeps the one with the smallest total miss', () => {
  const run = (name: keyof typeof searches) => searchRows(searches[name]).map(({ setting, answers, misses: missed, total, best }) => [setting, ...answers, ...missed, total, best]);
  assert.deepEqual(run('example'), [[1, 1, 2, 2, 4, 6, 1], [2, 2, 4, 1, 2, 3, 2], [3, 3, 6, 0, 0, 0, 3], [4, 4, 8, 1, 2, 3, 3]]);
  // The first exact hit is setting 2 and the last tried is 4, but 3 wins without a perfect fit.
  assert.deepEqual(run('prediction'), [[1, 1, 3, 1, 6, 7, 1], [2, 2, 6, 0, 3, 3, 2], [3, 3, 9, 1, 0, 1, 3], [4, 4, 12, 2, 3, 5, 3]]);
  assert.deepEqual(run('A').map(row => row.slice(-2)), [[4, 1], [0, 2], [4, 2], [8, 2]]);
  assert.deepEqual(run('B').map(row => row.slice(-2)), [[10, 2], [5, 3], [0, 4], [5, 4]]);
  // A row that is not tried yet keeps its place and shows no numbers.
  const rows = (tried?: number) => { const block = searchTable(searches.example, tried); return typeof block === 'object' && 'table' in block ? block.table.rows : []; };
  assert.deepEqual(rows(), [[1, '1 и 2', '2 и 4', 6, 1], [2, '2 и 4', '1 и 2', 3, 2], [3, '3 и 6', '0 и 0', 0, 3], [4, '4 и 8', '1 и 2', 3, 3]]);
  assert.deepEqual(rows(1), [[1, '1 и 2', '2 и 4', 6, 1], ...[2, 3, 4].map(setting => [setting, '…', '…', '…', '…'])]);
});

test('mission 7: three numbers, four roles and the choice are all needed, and the message names the wrong one', () => {
  const roles = [0, 1, 2, 3], again = 'Настройка закреплена. Ответ — вход, умноженный на неё.', seen = 'Это ответ из примеров. Новый вход другой: применяй закреплённую настройку к нему.';
  const chosen = 'Компьютер берёт настройку с самым маленьким общим промахом. Найди ту, которая подходит к обоим примерам точно.';
  const row = (number: number, text: string) => `Числа верные. Проверь строку ${number} в списке «Что это?». ${text}`;
  for (const [instance, right, miss, others, fromExamples] of [
    ['A', [4, 2, 8], 'Настройка 3 даёт 3 и 9. Нужно 2 и 6. Лишний 1 и лишних 3: всего 4.', [0, 1, 3, 10], [2, 6]],
    ['B', [5, 4, 20], 'Настройка 3 даёт 6 и 9. Нужно 8 и 12. Не хватает 2 и не хватает 3: всего 5.', [0, 2, 3, 15], [8, 12]],
  ] as [InstanceId, number[], string, number[], number[]][]) {
    const [total, setting, answer] = right;
    says('m7', instance, [[...right, ...roles, 0]], [
      ...others.map(wrong => [[wrong, setting, answer, ...roles, 0], miss] as [number[], string]),
      [[total, 3, answer, ...roles, 0], chosen], [[total, 1, answer, ...roles, 0], chosen],
      ...fromExamples.map(wrong => [[total, setting, wrong, ...roles, 0], seen] as [number[], string]), [[total, setting, 3 * answer / setting, ...roles, 0], again],
      [[...right, 3, 1, 2, 0, 0], row(1, 'Это пары «вход → нужный ответ». По ним компьютер проверял настройки.')], [[...right, 0, 2, 1, 3, 0], row(2, 'Это число внутри правила. Его компьютер и подбирал.')],
      [[...right, 0, 1, 1, 3, 0], row(3, 'По этому числу компьютер выбирал лучшую настройку.')], [[...right, 0, 1, 2, 0, 0], row(4, 'Этот вход дали автомату после перебора. Нужного ответа для него никто не записал.')],
      ...[1, 2].map(choice => [[...right, ...roles, choice], 'Во время применения настройка закреплена. Она менялась, пока компьютер перебирал варианты.'] as [number[], string]),
    ]);
    assert.equal(missions.m7.cases[instance].roles!.length, roleNames.length);
    assert.equal(missions.m7.cases[instance].choice!.options[0], 'Только во время обучения');
  }
  assert.deepEqual(roleNames, ['примеры для обучения', 'настройка', 'мерка для сравнения', 'новый случай']);
});

test('mission 8: the rules agree on the examples and differ where the texts say', () => {
  const answers = (name: keyof typeof rulePairs) => rulePairs[name].map(rule => [1, 2, 3, 4, 5, 6].map(rule));
  assert.deepEqual(answers('example'), [[2, 4, 6, 8, 10, 12], [2, 4, 6, 9, 11, 13]]);
  assert.deepEqual(answers('A'), [[3, 6, 9, 12, 15, 18], [3, 6, 9, 9, 9, 9]]);
  assert.deepEqual(answers('B'), [[5, 6, 7, 8, 9, 10], [2, 4, 6, 8, 10, 12]]);
});

test('mission 8 accepts every input that tells the rules apart, and names what is wrong', () => {
  const same = 'На этом входе оба правила дают одно и то же: предел 9 ещё не мешает. Нужен вход, где правило В даёт больше 9.', range = 'Нужен вход от 1 до 6.', limit = 'Правило Г не даёт больше 9 наклеек. Если по счёту выходит больше — ответ 9.';
  says('m8', 'A', [[4, 12, 9, 0], [5, 15, 9, 0], [6, 18, 9, 0]], [
    [[0, 0, 0, 0], range], [[7, 21, 9, 0], range], [[1, 3, 3, 0], same], [[2, 6, 6, 0], same], [[3, 9, 9, 0], same],
    [[4, 9, 9, 0], 'Вход подходит. Проверь правило В: вход умножить на 3.'], [[4, 12, 12, 0], limit], [[5, 15, 15, 0], limit], [[4, 12, 9, 1], 'Оба правила дают на этих примерах одно и то же. По ним правила не различить.'],
  ]);
  const helps = (input: number, first: number, second: number) => `На входе ${input} правила дают разные ответы: ${first} и ${second}. Значит, он как раз помогает. Ищи вход, где ответы одинаковые.`;
  says('m8', 'B', [[9, 10, 4, 0]], [
    [[10, 9, 4, 0], 'Правило П: к входу прибавить 4.'], [[9, 7, 4, 0], 'Правило У: вход умножить на 2.'], [[9, 10, 5, 0], helps(5, 9, 10)], [[9, 10, 1, 0], helps(1, 5, 2)],
    [[9, 10, 0, 0], range], [[9, 10, 8, 0], range], [[9, 10, 4, 1], 'Оба правила дают на этом примере одно и то же. По нему правила не различить.'],
  ]);
  for (const instance of ['A', 'B'] as const) assert.deepEqual(missions.m8.cases[instance].choice!.options, ['Нельзя', 'Можно']);
});

test('the numbers of the experiments in missions 3-8 come out as the texts say', () => {
  // The sentences and the tables. tests/first-steps-render.test.ts reads the pictures.
  const words = (id: MissionId, ...values: number[]) => missions[id].predict.lab!.view(...values).filter(block => typeof block === 'string' || !('label' in block)).map(block => typeof block === 'string' ? block : JSON.stringify(block)).join(' ');
  for (const [setting, answers, fits] of [[1, [1, 2], false], [2, [2, 4], false], [3, [3, 6], true], [5, [5, 10], false]] as const) {
    const text = words('m3', setting), verdict = fits ? 'да' : 'нет';
    assert.ok(text.includes(JSON.stringify([[1, 3, answers[0], verdict], [2, 6, answers[1], verdict]])), text);
    assert.ok(text.endsWith(`Настройка ${setting} ${fits ? 'подходит к обоим примерам' : 'не подходит ни к одному примеру'}.`), text);
  }
  assert.equal(words('m4', 6), 'Вход 6 → ответ 3 × 6 = 18. Настройка 3 не менялась.');
  assert.equal(words('m5', 0, 5), 'Вклад яблок: 6. Вклад груш: 4 × 5 = 20. Добавка: 0. Итог: 6 + 20 + 0 = 26.');
  for (const [setting, rows, total] of [[1, [[1, 2, 1, '1 (не хватает)'], [3, 8, 3, '5 (не хватает)']], 6], [2, [[1, 2, 2, '0 (совпало)'], [3, 8, 6, '2 (не хватает)']], 2], [3, [[1, 2, 3, '1 (лишняя)'], [3, 8, 9, '1 (лишняя)']], 2], [4, [[1, 2, 4, '2 (лишние)'], [3, 8, 12, '4 (лишние)']], 6]] as const)
    assert.ok(words('m6', setting).includes(`"rows":${JSON.stringify(rows)},"total":["Общий промах",${total}]`), words('m6', setting));
  assert.equal(words('m8', 3), 'Вход 3: А — 6, Б — 6. Ответы одинаковые. Этот вход ничего нового не сказал: его мы уже видели.');
  assert.equal(words('m8', 4), 'Вход 4: А — 8, Б — 9. Ответы разные.');
  for (const { predict: { options, explanations, lab } } of Object.values(missions)) {
    assert.equal(explanations.length, options.length);
    for (const { min, max, from, to } of lab?.ranges ?? []) assert.ok(min <= from && from <= max && min <= to && to <= max);
  }
  // The experiment leaves the sliders at the numbers that «В конце опыта» names.
  for (const [id, total] of [['m2', 18], ['m4', 12], ['m5', 21]] as const) {
    const { after, lab } = missions[id].predict;
    assert.ok(after.includes(String(total)) && words(id, ...lab!.ranges.map(({ to }) => to)).includes(`${total}.`), id);
  }
});

const key = 'rustml-first-steps-v1';
function memory(raw: string | null = null) {
  const state = { raw, full: false, getItem: (name: string) => name === key ? state.raw : null, setItem: (name: string, value: string) => { assert.equal(name, key); if (state.full) throw new Error('QuotaExceededError'); state.raw = value; } };
  return state;
}
const play = (storage: ReturnType<typeof memory>, instance: InstanceId, ...events: MissionEvent[]) => events.map(event => writeMission(storage, 'm1', instance, event)).at(-1)!;
const solve = (...events: MissionEvent[]) => { const { m1 } = play(memory(), 'A', ...events).record.missions; return [m1.instances.A?.result, missionLabel(m1)]; };

test('a result says how the case was solved: alone, after a wrong answer or with a hint', () => {
  assert.equal(missionLabel(undefined), 'не открыта');
  assert.deepEqual(solve('open'), [undefined, 'открыта']);
  assert.deepEqual(solve('hint'), [null, 'открыта']);
  assert.deepEqual(solve('wrong'), [null, 'открыта']);
  assert.deepEqual(solve('right'), ['alone', 'решено самостоятельно']);
  assert.deepEqual(solve('wrong', 'right'), ['corrected', 'решено после исправления']);
  assert.deepEqual(solve('hint', 'right'), ['hinted', 'решено с подсказкой']);
  assert.deepEqual(solve('wrong', 'hint', 'right'), ['hinted', 'решено с подсказкой']);
});

test('a shown solution never gives a result', () => {
  assert.deepEqual(solve('show', 'right'), [null, 'открыта']);
  assert.deepEqual(solve('show', 'right', 'right'), [null, 'открыта']);
});

test('reopening, hints and answers after a result change neither the result nor its time', t => {
  t.mock.timers.enable({ apis: ['Date'], now: 1000 });
  const storage = memory();
  writeMission(storage, 'm1', null, 'open');
  t.mock.timers.setTime(2000);
  play(storage, 'A', 'right');
  t.mock.timers.setTime(3000);
  writeMission(storage, 'm1', null, 'open');
  play(storage, 'A', 'hint', 'wrong', 'right', 'show');
  assert.deepEqual(readFirstSteps(storage), { status: 'ok', record: { version: 1, missions: { m1: { openedAt: 1000, instances: { A: { contentVersion: 1, hints: 1, attempts: 3, shown: true, result: 'alone', at: 2000 } } } } } });
});

test('cases A and B are stored apart, and the label shows the better result', () => {
  const storage = memory();
  play(storage, 'A', 'hint', 'right');
  play(storage, 'B', 'right');
  const { m1, m2 } = readFirstSteps(storage).record.missions;
  assert.deepEqual([m1.instances.A?.result, m1.instances.B?.result, missionLabel(m1)], ['hinted', 'alone', 'решено самостоятельно']);
  assert.equal(missionLabel(m2), 'не открыта');
});

/** The rows of a table on the page. */
const rowsOf = (block: unknown) => (block as { table: { rows: (string | number)[][] } }).table.rows;
test('project: the batteries fit with setting 3 and the stickers fit with none, as the table and the texts say', () => {
  const { settings, setting, train } = project, totals = (examples: Examples) => settings.map(value => totalMiss(value, examples));
  assert.deepEqual([totals(train.batteries), totals(train.stickers)], [[36, 18, 0, 18], [39, 30, 33, 48]]);
  // One best setting for each feature, and the frozen one is the best for the batteries.
  for (const list of [totals(train.batteries), totals(train.stickers)]) assert.equal(list.filter(total => total === Math.min(...list)).length, 1);
  assert.equal(totalMiss(setting, train.batteries), Math.min(...totals(train.batteries)));
  const { outcome, after, options, correct } = missions.p1.predict;
  assert.equal(options[correct], 'С числом батареек');
  assert.deepEqual(rowsOf(outcome[0]), [[1, 36, 39], [2, 18, 30], [3, 0, 33], [4, 18, 48]]);
  assert.equal(after, 'Батарейки: лучшая настройка 3, общий промах 0. Наклейки: лучшая настройка 2, общий промах 30.');
  assert.deepEqual(rowsOf(missions.p1.example[3]), [['№ 1', 1, 4, 3], ['№ 2', 4, 5, 12], ['№ 3', 6, 7, 18], ['№ 4', 7, 1, 21]]);
});

test('project: the worked line and flashlight 5 come out as the texts say', () => {
  const { train, setting } = project, texts = missions.p1.predict.outcome.filter(block => typeof block === 'string').join('\n'), list = (numbers: number[]) => `${numbers.slice(0, -1).join(', ')} и ${numbers.at(-1)}`;
  const answers = train.stickers.map(([input]) => 2 * input), missed = misses(2, train.stickers);
  for (const part of [`Настройка 2, вход — наклейки: правило отвечает ${list(answers)} часа.`, `Записано ${list(train.stickers.map(([, hours]) => hours))}.`, `Промахи ${list(missed)}. Вместе ${totalMiss(2, train.stickers)}.`]) assert.ok(texts.includes(part), part);
  const [batteries, stickers, hours] = texts.match(/(\d+) батареек, (\d+) наклейки, светил (\d+) часов/)!.slice(1).map(Number), byBatteries = setting * batteries, byStickers = 2 * stickers;
  assert.deepEqual([byBatteries, Math.abs(byBatteries - hours), byStickers, Math.abs(byStickers - hours)], [15, 0, 4, 11]);
  for (const part of [`${batteries} × ${setting} = ${byBatteries}. Совпало.`, `${stickers} × 2 = ${byStickers}: промах ${Math.abs(byStickers - hours)} часов.`]) assert.ok(texts.includes(part), part);
  // A new flashlight shares no input with the four known ones.
  assert.ok(train.batteries.every(([input]) => input !== batteries) && train.stickers.every(([input]) => input !== stickers));
});

test('project: no answer hits both records, every answer between them ties, and no known record breaks the tie', () => {
  for (const instance of ['A', 'B'] as const) {
    const { hours } = project.cards[instance], [low, high] = hours;
    for (let answer = 0; answer <= 20; answer++) {
      const total = answerMiss(answer, hours);
      assert.ok(total > 0, `${instance}: ${answer}`);
      assert.ok(answer < low || answer > high ? total > high - low : total === high - low, `${instance}: ${answer} → ${total}`);
    }
    assert.ok(missions.p1.cases[instance].solution.includes(`А ответ ${low - 1} или ${high + 1} дал бы ${answerMiss(low - 1, hours)}.`));
    const known = rowsOf(missions.p1.cases[instance].picture).filter(row => row.at(-1) !== '?').map(row => row[1]);
    assert.equal(known.length, 1);
    for (const input of [...known, ...project.train.batteries.map(([batteries]) => batteries)]) for (const { input: open } of Object.values(project.cards)) assert.notEqual(input, open, `${instance}: a third record with ${open} batteries`);
    // The table shows the two records of the numbers above.
    assert.deepEqual(rowsOf(missions.p1.cases[instance].picture).slice(1).map(row => row.slice(1, 3)), hours.map(recorded => [project.cards[instance].input, recorded]));
  }
  // The case that R05 asks for: input 2, records 5 and 7.
  assert.deepEqual([4, 5, 6, 7, 8].map(answer => answerMiss(answer, project.cards.A.hours)), [4, 2, 2, 2, 4]);
});

const guess = 'Числа верные. Но двух фонариков мало, чтобы назвать причину. Может быть, это случайность. А может быть, ошибка в записи или отличие, которого нет в таблице. Сначала это надо выяснить.';
const frozen = 'Настройка 3 закреплена. Ответ правила — число батареек, умноженное на 3.';
test('project: every wrong number and choice gets its own text, and the right option is neither the first nor the longest', () => {
  says('p1', 'A', [[6, 2, 2, 2, 0]], [
    ...[5, 7].map((record): [number[], string] => [[record, 0, 0, 0, 1], 'Это число записано у фонарика. А спрашивают ответ правила: за каждую батарейку 3 часа, батареек 2.']),
    [[8, 2, 2, 2, 0], frozen],
    [[6, 0, 0, 0, 1], 'У фонарика № 6 правило дало на 1 час больше, у № 7 — на 1 час меньше. Они не гасят друг друга. Это два промаха: 1 + 1 = 2.'],
    [[6, 1, 2, 2, 0], '1 — это промах только у одного фонарика. Сложи промахи у обоих.'],
    [[6, 3, 2, 2, 0], 'Правило отвечает 6. Сравни 6 с каждой записью: 5 часов и 7 часов. Потом сложи два промаха.'],
    [[6, 2, 0, 0, 1], 'Ответ 5 точно попал в запись фонарика № 6. Но у № 7 записано 7: не хватает 2. Общий промах 0 + 2 = 2.'],
    [[6, 2, 1, 0, 1], 'Сравни ответ 5 с каждой записью: 5 часов и 7 часов. Потом сложи два промаха.'],
    [[6, 2, 2, 0, 1], 'Ответ 7 точно попал в запись фонарика № 7. Но у № 6 записано 5: лишних 2. Общий промах 2 + 0 = 2.'],
    [[6, 2, 2, 4, 1], 'Сравни ответ 7 с каждой записью: 5 часов и 7 часов. Потом сложи два промаха.'],
    [[6, 2, 2, 2, 1], 'Числа верные. Посмотри на них: ответы 5, 6 и 7 дают один и тот же общий промах 2. По этой мерке 6 не лучше, чем 5 или 7.'],
    [[6, 2, 2, 2, 2], guess],
  ]);
  says('p1', 'B', [[9, 4, 4, 4, 0]], [
    ...[7, 11].map((record): [number[], string] => [[record, 0, 0, 0, 1], 'Это число записано у фонарика. А спрашивают ответ правила: за каждую батарейку 3 часа, батареек 3.']),
    [[6, 4, 4, 4, 0], 'Правило не «прибавить 3», а «по 3 часа за каждую батарейку».'],
    [[8, 4, 4, 4, 0], frozen],
    [[9, 0, 0, 0, 1], 'У фонарика № 9 правило дало на 2 часа больше, у № 10 — на 2 часа меньше. Они не гасят друг друга. Это два промаха: 2 + 2 = 4.'],
    [[9, 2, 4, 4, 0], '2 — это промах только у одного фонарика. Сложи промахи у обоих.'],
    [[9, 3, 4, 4, 0], 'Правило отвечает 9. Сравни 9 с каждой записью: 7 часов и 11 часов. Потом сложи два промаха.'],
    [[9, 4, 0, 0, 1], 'Ответ 7 точно попал в запись фонарика № 9. Но у № 10 записано 11: не хватает 4. Общий промах 0 + 4 = 4.'],
    [[9, 4, 2, 0, 1], 'Сравни ответ 7 с каждой записью: 7 часов и 11 часов. Потом сложи два промаха.'],
    [[9, 4, 4, 0, 1], 'Ответ 11 точно попал в запись фонарика № 10. Но у № 9 записано 7: лишних 4. Общий промах 4 + 0 = 4.'],
    [[9, 4, 4, 2, 1], 'Сравни ответ 11 с каждой записью: 7 часов и 11 часов. Потом сложи два промаха.'],
    [[9, 4, 4, 4, 1], 'Числа верные. Посмотри на них: ответы 7, 9 и 11 дают один и тот же общий промах 4. По этой мерке 9 не лучше, чем 7 или 11.'],
    [[9, 4, 4, 4, 2], guess],
  ]);
  for (const instance of ['A', 'B'] as const) {
    const { options } = missions.p1.cases[instance].choice!;
    assert.notEqual(optionOrder(options)[0], 0);
    assert.ok(options[0].length < Math.max(...options.map(option => option.length)));
  }
});

test('project: no named mistake reaches the right number, and «plus the setting» has its own text only where it is no record', () => {
  for (const [instance, added] of [['A', 5], ['B', 6]] as const) {
    const { input, hours } = project.cards[instance], rule = project.setting * input, total = answerMiss(rule, hours);
    assert.equal(input + project.setting, added);
    for (const wrong of [...hours, added]) assert.notEqual(wrong, rule);
    const signed = hours.reduce((sum, recorded) => sum + rule - recorded, 0), one = Math.abs(rule - hours[0]);
    assert.deepEqual([signed, one * 2, new Set([signed, one, total]).size], [0, total, 3]);
    for (const recorded of hours) assert.notEqual(answerMiss(recorded, hours), 0);
  }
  assert.ok(project.cards.A.hours.includes(5) && !project.cards.B.hours.includes(6));
  assert.match(checkMission('p1', 'A', [5, 2, 2, 2, 0]).message, /^Это число записано у фонарика\. .*за каждую батарейку 3 часа/);
  assert.match(checkMission('p1', 'B', [6, 4, 4, 4, 0]).message, /^Правило не «прибавить 3»/);
});

test('the project is one more entry of the same record: a mission leaves it alone, and a record of release 2 reads as before', () => {
  const storage = memory();
  writeMission(storage, 'p1', null, 'open');
  // The page opens the case of the project when the entry has an instance.
  assert.deepEqual(decode(storage.raw).record.missions.p1.instances, {});
  writeMission(storage, 'p1', 'A', 'right');
  const { status, record } = decode(storage.raw);
  assert.deepEqual([status, missionLabel(record.missions.p1), Object.keys(JSON.parse(storage.raw!))], ['ok', 'решено самостоятельно', ['version', 'missions']]);
  writeMission(storage, 'm3', 'A', 'right');
  assert.deepEqual(decode(storage.raw).record.missions.p1, record.missions.p1);
  // The shape that release 2 writes: missions only.
  const raw = '{"version":1,"missions":{"m8":{"openedAt":1000,"instances":{"B":{"contentVersion":1,"hints":2,"attempts":1,"shown":true,"result":null,"at":2000}}}}}';
  assert.deepEqual(readFirstSteps(memory(raw)), { status: 'ok', record: JSON.parse(raw) });
});

test('a record of release 1 is still read, and a new mission does not change it', () => {
  // Written by the page of release 1.
  const raw = '{"version":1,"missions":{"m1":{"openedAt":1000,"instances":{"A":{"contentVersion":1,"hints":0,"attempts":1,"shown":false,"result":"alone","at":2000}}},"m2":{"openedAt":3000,"instances":{"A":{"contentVersion":1,"hints":1,"attempts":2,"shown":false,"result":"hinted","at":4000}}}}}';
  assert.deepEqual(decode(raw), { status: 'ok', record: JSON.parse(raw) });
  const storage = memory(raw), { status, record } = writeMission(storage, 'm5', 'A', 'right');
  assert.deepEqual([status, ...['m1', 'm2', 'm3', 'm5'].map(id => missionLabel(record.missions[id]))], ['ok', 'решено самостоятельно', 'решено с подсказкой', 'не открыта', 'решено самостоятельно']);
  const { m1, m2 } = JSON.parse(storage.raw!).missions;
  assert.deepEqual({ m1, m2 }, JSON.parse(raw).missions);
});

test('a value that cannot be read stays as it is, and the page counts in memory', () => {
  const good = memory();
  play(good, 'A', 'right');
  assert.equal(decode(good.raw).status, 'ok');
  assert.deepEqual(decode(null), { status: 'empty', record: { version: 1, missions: {} } });
  const changed = (change: (record: any) => void) => { const record = JSON.parse(good.raw!); change(record); return JSON.stringify(record); };
  const unreadable = [
    '', 'не JSON', 'null', '[]', '{"version":1}', '{"version":1,"missions":[]}',
    changed(record => { record.version = 2; }), changed(record => { record.missions.m1.openedAt = null; }), changed(record => { delete record.missions.m1.instances; }),
    changed(record => { record.missions.m1.instances.C = record.missions.m1.instances.A; }), changed(record => { record.missions.m1.instances.A.contentVersion = 2; }),
    changed(record => { record.missions.m1.instances.A.result = 'mastered'; }), changed(record => { record.missions.m1.instances.A.attempts = -1; }),
    changed(record => { record.missions.m1.instances.A.hints = '1'; }), changed(record => { delete record.missions.m1.instances.A.shown; }), changed(record => { delete record.missions.m1.instances.A.at; }),
  ];
  for (const raw of unreadable) {
    assert.deepEqual(decode(raw), { status: 'unreadable', record: { version: 1, missions: {} } }, raw);
    const storage = memory(raw), { status, record } = play(storage, 'A', 'hint', 'right');
    assert.deepEqual([status, storage.raw, missionLabel(record.missions.m1)], ['unreadable', raw, 'решено с подсказкой']);
  }
});

test('when storage refuses, a hint still counts, and the next write that works saves everything', () => {
  const storage = memory();
  play(storage, 'B', 'right');
  const before = storage.raw;
  storage.full = true;
  const { status, record } = play(storage, 'A', 'hint', 'right');
  assert.deepEqual([status, record.missions.m1.instances.A?.result, storage.raw], ['failed', 'hinted', before]);
  assert.equal(readFirstSteps(storage).record.missions.m1.instances.A?.result, 'hinted');
  storage.full = false;
  assert.equal(writeMission(storage, 'm2', null, 'open').status, 'ok');
  const { m1, m2 } = decode(storage.raw).record.missions;
  assert.deepEqual([m1.instances.A?.result, m1.instances.A?.hints, m1.instances.B?.result, missionLabel(m2)], ['hinted', 1, 'alone', 'открыта']);
  assert.equal(play(storage, 'B', 'wrong').record.missions.m1.instances.A?.attempts, 1, 'a saved event is not counted twice');

  const denied = { getItem: () => { throw new Error('SecurityError'); }, setItem: () => { throw new Error('SecurityError'); } };
  assert.deepEqual(readFirstSteps(denied), { status: 'failed', record: { version: 1, missions: {} } });
  writeMission(denied, 'm1', 'A', 'hint');
  const blocked = writeMission(denied, 'm1', 'A', 'right');
  assert.deepEqual([blocked.status, missionLabel(blocked.record.missions.m1)], ['failed', 'решено с подсказкой']);
  // Without an argument the page uses window.localStorage; node has no window, so this is a storage that throws.
  assert.equal(readFirstSteps().status, 'failed');
});
