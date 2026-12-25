import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeLearning, dueItems, questionHash, readLearning, recordAnswer, recordHelp, remindLater } from '../src/learning-record.ts';

const day = 86_400_000, guestKey = 'rustml-learning:v1:guest', ownerKey = 'rustml-learning:v1:["ann"]';
const foreign = { 'rustml-practice:v1:["r","e","python"]': 'practice', 'rustml-first-steps-v1': 'missions' };
function memory(raw?: string) {
  const values = new Map(Object.entries(foreign));
  if (raw !== undefined) values.set(guestKey, raw);
  const state = { values, full: false, getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { if (state.full) throw new Error('QuotaExceededError'); values.set(key, value); } };
  return state;
}
const items = (storage: ReturnType<typeof memory>, ownerId?: string) => readLearning(storage, ownerId).record.items;

test('the first answer stays after later answers, also when it was «Пока не знаю»', t => {
  t.mock.timers.enable({ apis: ['Date'], now: 1000 });
  const storage = memory();
  assert.deepEqual(readLearning(storage), { status: 'empty', record: { version: 1, items: {} } });
  recordAnswer(storage, undefined, 'mse', 'q1', false);
  recordAnswer(storage, undefined, 'unsure', 'q1', null);
  assert.equal(items(storage).mse.afterDays, undefined, 'a single answer is not a delayed one');
  t.mock.timers.setTime(2000);
  recordAnswer(storage, undefined, 'mse', 'q1', null);
  t.mock.timers.setTime(3000);
  recordAnswer(storage, undefined, 'mse', 'q1', true);
  assert.equal(recordAnswer(storage, undefined, 'unsure', 'q1', true).status, 'ok');
  assert.deepEqual(readLearning(storage), { status: 'ok', record: { version: 1, items: {
    mse: { text: 'q1', help: 0, first: { correct: false, at: 1000 }, last: { correct: true, at: 3000 }, afterDays: 0 },
    unsure: { text: 'q1', help: 0, first: { correct: null, at: 1000 }, last: { correct: true, at: 3000 }, afterDays: 0 },
  } } });
  assert.deepEqual(Object.fromEntries([...storage.values].filter(([key]) => key !== guestKey)), foreign, 'other records stay');
});

test('help is counted apart from answers and is not an answer', () => {
  const storage = memory();
  recordHelp(storage, undefined, 'mse', 'q1');
  assert.deepEqual(items(storage).mse, { text: 'q1', help: 1 });
  recordAnswer(storage, undefined, 'mse', 'q1', true);
  recordHelp(storage, undefined, 'mse', 'q1');
  const { help, first, last } = items(storage).mse;
  assert.deepEqual([help, first?.correct, last?.correct], [2, true, true]);
});

test('guest and accounts keep separate records', () => {
  const storage = memory();
  recordAnswer(storage, undefined, 'mse', 'q1', false);
  assert.deepEqual(items(storage, 'ann'), {}, 'an account does not take over guest answers');
  recordAnswer(storage, 'ann', 'mse', 'q1', true);
  recordAnswer(storage, 'guest', 'relu', 'q1', true);
  assert.deepEqual([...storage.values.keys()].slice(2), [guestKey, ownerKey, 'rustml-learning:v1:["guest"]']);
  assert.deepEqual([items(storage).mse.first?.correct, items(storage, 'ann').mse.first?.correct], [false, true]);
});

test('a changed question starts a new item, and each text keeps its own answers', () => {
  const storage = memory();
  recordAnswer(storage, undefined, 'mse', 'q1', false);
  recordHelp(storage, undefined, 'mse', 'q1');
  remindLater(storage, undefined, 'mse', 'q1', 5);
  recordHelp(storage, undefined, 'mse', 'q2');
  assert.deepEqual(items(storage).mse, { text: 'q2', help: 1, later: 5 }, 'the reminder is about the card, not about the old text');
  assert.deepEqual(dueItems(readLearning(storage).record, 5), ['mse']);
  recordAnswer(storage, undefined, 'mse', 'q2', true);
  assert.deepEqual([items(storage).mse.first?.correct, items(storage)['mse@q1'].first?.correct, items(storage)['mse@q1'].help], [true, false, 1]);
  // A tab with the previous release is still open: its answer is a later answer to the old text.
  recordAnswer(storage, undefined, 'mse', 'q1', true);
  assert.deepEqual(Object.keys(items(storage)).sort(), ['mse', 'mse@q2']);
  assert.deepEqual([items(storage).mse.first?.correct, items(storage).mse.last?.correct, items(storage)['mse@q2'].first?.correct], [false, true, true]);
});

test('the question hash depends on the question and on every option', () => {
  const hash = questionHash('Сколько?', ['1', '2']);
  assert.equal(questionHash('Сколько?', ['1', '2']), hash);
  const others = [questionHash('Сколько', ['1', '2']), questionHash('Сколько?', ['2', '1']), questionHash('Сколько?', ['12']), questionHash('Сколько?', ['1', '2', '3']), questionHash('Сколько?', ['1,2'])];
  assert.equal(new Set([hash, ...others]).size, 6);
});

test('a later answer stores the whole days after the first one', t => {
  t.mock.timers.enable({ apis: ['Date'], now: 10 * day });
  const storage = memory();
  const daysAt = (now: number) => { t.mock.timers.setTime(now); recordAnswer(storage, undefined, 'mse', 'q1', true); return items(storage).mse.afterDays; };
  assert.equal(daysAt(10 * day), undefined);
  assert.equal(daysAt(13 * day - 1), 2);
  assert.equal(daysAt(13 * day), 3);
  assert.equal(daysAt(9 * day), 0, 'the clock went back');
  assert.equal(readLearning(storage).status, 'ok');
});

test('a value that cannot be read is reported and never overwritten', () => {
  const good = memory();
  recordAnswer(good, undefined, 'mse', 'q1', true);
  recordAnswer(good, undefined, 'mse', 'q1', true);
  remindLater(good, undefined, 'mse', 'q1', 5);
  const text = good.values.get(guestKey)!;
  assert.equal(decodeLearning(text).status, 'ok');
  assert.deepEqual(decodeLearning(null), { status: 'empty', record: { version: 1, items: {} } });
  const changed = (change: (item: any, record: any) => void) => { const record = JSON.parse(text); change(record.items.mse, record); return JSON.stringify(record); };
  const unreadable = [
    '', 'не JSON', 'null', '[]', '{"version":1}', '{"version":1,"items":[]}', '{"version":1,"items":{"mse":null}}',
    changed((_, record) => { record.version = 2; }), changed(item => { delete item.text; }), changed(item => { item.help = -1; }), changed(item => { item.help = '1'; }),
    changed(item => { delete item.first; }), changed(item => { delete item.last; }), changed(item => { item.first.correct = 'да'; }), changed(item => { item.last.at = null; }),
    changed(item => { item.later = '5'; }), changed(item => { item.afterDays = .5; }),
  ];
  for (const raw of unreadable) {
    assert.deepEqual(decodeLearning(raw), { status: 'unreadable', record: { version: 1, items: {} } }, raw);
    const storage = memory(raw);
    for (const { status } of [recordAnswer(storage, undefined, 'mse', 'q1', false), recordHelp(storage, undefined, 'mse', 'q1'), remindLater(storage, undefined, 'mse', 'q1', 5)]) assert.equal(status, 'unreadable');
    assert.equal(storage.values.get(guestKey), raw);
    assert.equal(recordAnswer(storage, 'ann', 'mse', 'q1', true).status, 'ok', 'the record of another owner still works');
  }
});

test('when storage refuses, a second answer does not become the first one', () => {
  const storage = memory();
  storage.full = true;
  recordAnswer(storage, 'ann', 'mse', 'q1', true);
  recordAnswer(storage, undefined, 'mse', 'q1', false);
  const { status, record } = recordAnswer(storage, undefined, 'mse', 'q1', true);
  assert.deepEqual([status, record.items.mse.first?.correct, record.items.mse.last?.correct, storage.values.has(guestKey)], ['failed', false, true, false]);
  storage.full = false;
  assert.equal(recordHelp(storage, undefined, 'mse', 'q1').status, 'ok');
  assert.equal(recordHelp(storage, undefined, 'mse', 'q1').record.items.mse.help, 2, 'a saved step is not counted twice');
  assert.equal(decodeLearning(storage.values.get(guestKey)!).record.items.mse.first?.correct, false);
  assert.deepEqual([storage.values.has(ownerKey), items(storage, 'ann').mse.first?.correct], [false, true], 'the step of another owner still waits');

  const denied = { getItem: () => { throw new Error('SecurityError'); }, setItem: () => { throw new Error('SecurityError'); } };
  assert.deepEqual(readLearning(denied), { status: 'failed', record: { version: 1, items: {} } });
  recordAnswer(denied, undefined, 'mse', 'q1', null);
  const blocked = recordAnswer(denied, undefined, 'mse', 'q1', true);
  assert.deepEqual([blocked.status, blocked.record.items.mse.first?.correct], ['failed', null]);
});

test('due reminders come earliest first; an answer closes a reminder only when it is due', t => {
  t.mock.timers.enable({ apis: ['Date'], now: 1000 });
  const storage = memory();
  for (const [id, at] of [['late', 3000], ['early', 2000], ['future', 9000]] as const) remindLater(storage, undefined, id, 'q1', at);
  recordAnswer(storage, undefined, 'answered', 'q1', true);
  recordAnswer(storage, undefined, 'early', 'q1', false);
  assert.deepEqual(dueItems(readLearning(storage).record, 1999), []);
  assert.deepEqual(dueItems(readLearning(storage).record, 3000), ['early', 'late'], 'an answer before the time does not cancel the reminder');
  t.mock.timers.setTime(3000);
  recordAnswer(storage, undefined, 'early', 'q1', true);
  assert.deepEqual(dueItems(readLearning(storage).record, 3000), ['late']);
});
