import test from 'node:test';
import assert from 'node:assert/strict';
import { basketTotal, checkMission, contributionPrediction, exampleBasket, missionTitles, newCases, rulePrediction, type Basket, type InstanceId } from '../src/firstStepsMath.ts';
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
  assert.deepEqual(missionTitles, { m1: 'Собрать итог из частей', m2: 'Поменять правило' });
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
    assert.deepEqual(say(first, second, 99), { passed: false, message: 'Пока не сходится. Найди вклад каждого вида отдельно, потом сложи два вклада.' });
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
