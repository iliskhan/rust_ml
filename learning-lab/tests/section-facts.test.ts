import test from 'node:test';
import assert from 'node:assert/strict';
import { writeMission } from '../src/firstStepsRecord.ts';
import type { MissionId } from '../src/firstStepsMath.ts';
import { lastPlace, rememberPlace } from '../src/lesson-routing.ts';
import { lessonList } from '../src/lessonList.ts';
import { practiceStorageKey } from '../src/practice/local-progress.ts';
import { practiceChapterIds } from '../src/practice/placement.ts';
import { factStorage, rememberOpened, sectionFacts } from '../src/section-facts.ts';

type Stub = Parameters<typeof sectionFacts>[0];
const memory = (values: Record<string, string> = {}) => ({
  get length() { return Object.keys(values).length; }, key: (index: number) => Object.keys(values)[index] ?? null,
  getItem: (key: string) => values[key] ?? null, setItem: (key: string, value: string) => { values[key] = value; },
});
const practice = (exerciseId: string, ownerId?: string) => practiceStorageKey({ releaseId: 'any', exerciseId, language: 'python', ownerId });
const solve = (storage: ReturnType<typeof memory>, ...ids: MissionId[]) => ids.forEach(id => writeMission(storage, id, 'A', 'right'));
const ids = lessonList.map(lesson => lesson.id);
const withFacts = (storage: Stub, last: string | null, ownerId?: string) => ids.filter(id => sectionFacts(storage, id, last, ownerId).length);

test('a clean profile, blocked storage and a storage with only getItem give no fact and no error', () => {
  const refuse = () => { throw new DOMException('denied', 'SecurityError'); };
  const blocked = { get length() { return refuse(); }, key: refuse, getItem: refuse, setItem: refuse };
  const onlyGetItem = { getItem: () => null } as unknown as Stub;
  for (const storage of [undefined, memory(), blocked, onlyGetItem]) assert.deepEqual(withFacts(storage, null), []);
  assert.deepEqual(withFacts(undefined, '#loss'), []);
  for (const storage of [undefined, blocked]) assert.doesNotThrow(() => rememberOpened(storage, 'loss'));
  for (const damaged of ['{', '{}', 'null', '7', '"loss"']) assert.deepEqual(withFacts(memory({ 'rustml-opened-v1': damaged, 'rustml-first-steps-v1': damaged }), null), [], damaged);
});

test('factStorage reads the browser at each call, also when the browser refuses it', () => {
  const original = globalThis.window;
  const browser = (localStorage: () => unknown) => { globalThis.window = { get localStorage() { return localStorage(); } } as Window & typeof globalThis; };
  try {
    browser(() => { throw new DOMException('denied', 'SecurityError'); });
    assert.deepEqual(withFacts(factStorage, null), []);
    assert.doesNotThrow(() => rememberOpened(factStorage, 'loss'));
    const stored = memory({ [practice('unit.loss.mse.guided')]: '' }); browser(() => stored);
    rememberOpened(factStorage, 'gan');
    assert.deepEqual(withFacts(factStorage, null), ['loss', 'gan']);
  } finally { globalThis.window = original; }
});

test('records that a storage without a key list can read still give their facts', () => {
  const values = memory(); solve(values, 'm1'); rememberOpened(values, 'start');
  assert.deepEqual(sectionFacts({ getItem: values.getItem } as unknown as Stub, 'start', '#start'), ['вы остановились здесь', 'открыт', 'решено 1 из 8']);
});

test('one solved mission and one answer about loss mark exactly these two sections', () => {
  const storage = memory({ [practice('unit.loss.mse.guided')]: '' });
  solve(storage, 'm1');
  assert.deepEqual(withFacts(storage, null), ['start', 'loss']);
  assert.deepEqual(sectionFacts(storage, 'start', null), ['решено 1 из 8']);
  assert.deepEqual(sectionFacts(storage, 'loss', null), ['есть ответы или код: 1 из 2 тем']);
});

test('only missions with a result count, each of them once, and the project is not a mission', () => {
  const storage = memory();
  solve(storage, 'm1', 'm3', 'm8', 'p1');
  writeMission(storage, 'm1', 'B', 'right');
  writeMission(storage, 'm2', null, 'open'); writeMission(storage, 'm4', 'A', 'wrong'); writeMission(storage, 'm5', 'A', 'show');
  assert.deepEqual(sectionFacts(storage, 'start', null), ['решено 3 из 8']);
  assert.deepEqual(sectionFacts(storage, 'neuron', null), []);
});

test('practice is counted by chapter and stays with its owner', () => {
  const [first, second] = practiceChapterIds.gan;
  const storage = memory({ [practice(`${first}.guided`)]: '', [practice(`${first}.transfer-a`)]: '', [practice(`${second}.guided`)]: '{damaged', [practice(`${second}.guided`, 'user-a')]: '' });
  assert.deepEqual(sectionFacts(storage, 'gan', null), ['есть ответы или код: 2 из 5 тем']);
  assert.deepEqual(sectionFacts(storage, 'gan', null, 'user-a'), ['есть ответы или код: 1 из 5 тем']);
  assert.deepEqual(sectionFacts(storage, 'gan', null, 'user-b'), []);
  // The id of the chapter `cnn` is the beginning of the id of `cnn-training`.
  const training = { [practice('unit.architecture.cnn-training.guided')]: '' }, both = { ...training, [practice('unit.architecture.cnn.guided')]: '' };
  assert.deepEqual([training, both].map(records => sectionFacts(memory(records), 'architectures', null)), [['есть ответы или код: 1 из 9 тем'], ['есть ответы или код: 2 из 9 тем']]);
  // «N из M тем»: these words are right for every number of chapters except 1, 21, 31…
  for (const [id, chapters] of Object.entries(practiceChapterIds)) assert.ok(chapters.length > 1 && chapters.length < 21, id);
});

test('an opened section is stored once, and the last place is found by its chapter address', () => {
  const values: Record<string, string> = {}, storage = memory(values), place = `#loss?topic=${practiceChapterIds.loss[1]}`;
  rememberOpened(storage, 'loss'); rememberOpened(storage, 'loss'); rememberOpened(storage, 'gan');
  assert.equal(values['rustml-opened-v1'], '["loss","gan"]');
  rememberPlace(storage, place);
  const last = lastPlace(storage, ids);
  assert.equal(last, place);
  assert.deepEqual(sectionFacts(storage, 'loss', last), ['вы остановились здесь', 'открыт']);
  assert.deepEqual(sectionFacts(storage, 'gan', last), ['открыт']);
  assert.deepEqual(withFacts(storage, last), ['loss', 'gan']);
});
