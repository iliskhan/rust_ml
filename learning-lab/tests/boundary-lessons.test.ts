import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { BoundaryLessonStore, boundaryLessonStorageKey, createLessonRecord, currentLessonAttempt, decodeLessonRecord, newThresholdAttempt, type BoundaryLessonLock } from '../src/boundaryLessonStorage.ts';
import { checkThresholdLesson, createLessonAttempt, hiddenComparisonMismatches, hiddenLessonMismatches, lessonEvidence, thresholdLessonQuestion, thresholdObservationMismatches, type LessonObservation } from '../src/boundaryLessonMath.ts';
import { networkChapters } from '../src/lesson-routing.ts';
import { advanceBoundaryExperiment, createBoundaryExperiment, decodeBoundaryWorkspace, encodeBoundaryWorkspace, initialBoundarySettings, restoreBoundaryRun, saveBoundaryRun, type BoundarySettings } from '../src/boundaryExperiment.ts';

function memory() {
  const values = new Map<string, string>();
  return { values, getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } };
}
const locks = new Map<string, Promise<unknown>>();
const testLock: BoundaryLessonLock = <T>(name: string, action: () => T): Promise<T> => {
  const next = (locks.get(name) ?? Promise.resolve()).then(action);
  locks.set(name, next.catch(() => undefined));
  return next;
};
class TestStore extends BoundaryLessonStore {
  constructor(storage: Pick<Storage, 'getItem' | 'setItem'>, scope: string) { super(storage, scope, testLock); }
}
test('the outline of #optimizers and the four chapters of #network name existing parts in page order, XOR before the boundary lab', () => {
  const read = (name: string) => readFileSync(new URL(`../src/${name}.tsx`, import.meta.url), 'utf8');
  const [, optimizers, network] = read('Experiments').split(/export function (?:Optimizer|Network)Lesson/);
  const lab = read('BoundaryPlayground').replace('<BoundaryFinalEvaluation ', () => read('BoundaryFinalEvaluation'));
  const outline = (page: string) => {
    const ids = [...page.match(/<LessonOutline items=\{\[(.+?)\]\}/)![1].matchAll(/id: '([^']+)'/g)].map(match => match[1]);
    const places = ids.map(id => page.indexOf(` id="${id}"`));
    assert.ok(ids.length > 1 && places.every((place, i) => place > (places[i - 1] ?? 0)), `${ids.map((id, i) => `${id} ${places[i]}`)}`);
    return ids;
  };
  outline(optimizers);
  assert.match(network, /<nav className="vg-chapters[^>]*>\{networkChapters\.map\(/);
  assert.deepEqual(networkChapters.map(({ title }) => title), ['XOR по шагам', 'Граница на своих данных', 'Что видит скрытый слой', 'Честная проверка']);
  const page = network.replace('<BoundaryPlayground chapter={chapter} />', () => lab);
  const headings = networkChapters.map(({ heading }) => page.indexOf(` id="${heading}"`));
  assert.ok(headings.every((place, i) => place > (headings[i - 1] ?? 0)), String(headings));
  for (const id of networkChapters.flatMap(({ places }) => places).filter(place => !place.startsWith('unit.'))) assert.ok(page.includes(` id="${id}"`), id);
  const places = ['boundary-map-figure', 'boundary-legend', 'boundary-scores', 'boundary-threshold', 'boundary-lesson-start', 'boundary-map-notes'].map(name => lab.search(new RegExp(` (id|className)="${name}"`)));
  assert.ok(places.every((place, i) => place > (places[i - 1] ?? 0)), String(places));
  const jumps = [...read('BoundaryLessons').matchAll(/targetId="([^"]+)"/g)].map(match => match[1]);
  assert.ok(jumps.includes('boundary-threshold'));
  // A summary takes the focus itself. A tabindex of -1 on it or on its details would take the fold out of the Tab order.
  for (const id of jumps) assert.match(lab, new RegExp(` id="${id}" tabIndex=\\{-1\\}|<summary id="${id}">`));
  assert.doesNotMatch(lab, /<details[^>]*tabIndex/);
});

test('every part of the boundary lab is on the screen in exactly one chapter, and all of them stay mounted', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  const originalError = console.error;
  // The server renderer warns about effects; browsers do not use this renderer.
  console.error = () => {};
  try {
    const { LearningProvider } = await server.ssrLoadModule('/src/learning-context.tsx'), { PracticeCloudProvider } = await server.ssrLoadModule('/src/practice/PracticeCloudProvider.tsx');
    const { BoundaryPlayground } = await server.ssrLoadModule('/src/BoundaryPlayground.tsx');
    /** The outer blocks of the lab. Whatever stands outside of them would be on the screen in every chapter. */
    const blocks = (chapter: number) => {
      const html = renderToStaticMarkup(h(LearningProvider, null, h(PracticeCloudProvider, null, h(BoundaryPlayground, { chapter }))));
      const found: string[] = []; let depth = 0, start = 0;
      for (const match of html.matchAll(/<(\/?)div\b[^>]*>/g)) {
        if (!match[1]) { if (depth++ === 0) { assert.equal(html.slice(start, match.index), ''); start = match.index; } }
        else if (--depth === 0) { found.push(html.slice(start, match.index)); start = match.index + match[0].length; }
      }
      assert.equal(html.slice(start), '');
      return found;
    };
    const open = [0, 1, 2, 3].map(chapter => blocks(chapter).map(block => !block.startsWith('<div hidden="">')));
    assert.deepEqual(open, [[false, false, false], [true, false, false], [false, true, false], [false, false, true]]);
    const [lab, hidden, check] = blocks(1).map(block => block.replace(/<[^>]+>/g, ' '));
    for (const [block, texts] of [[lab, ['Лаборатория границ', 'Данные и сеть', '3D: граница выбранной сети', 'один шаг обучения', 'обучение и проверка']], [hidden, ['3. Что видит скрытый слой', 'Как сеть преобразует точки', 'скрытый слой']], [check, ['4. Честная проверка', 'Уменьшается ли ошибка на новых точках?', 'Итоговая проверка на новых данных', 'порог и ошибки']]] as const)
      for (const text of texts) assert.ok(block.includes(text), text);
  } finally { console.error = originalError; await server.close(); }
});

test('the guided questions are three buttons, a question shows one step, and the sample keeps every seed', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  const originalWindow = globalThis.window;
  try {
    const { LearningProvider } = await server.ssrLoadModule('/src/learning-context.tsx');
    const { BoundaryLessons, boundarySampleSettings } = await server.ssrLoadModule('/src/BoundaryLessons.tsx');
    const { params } = createBoundaryExperiment(initialBoundarySettings).optimizer;
    const render = (mode: 'free' | 'hidden' | 'threshold') => {
      const record = { ...createLessonRecord('guest'), mode };
      record.attempts.forEach(attempt => { attempt.prediction = 'Старый прогноз'; });
      globalThis.window = { localStorage: { getItem: () => JSON.stringify(record), setItem: () => assert.fail('must not write') } } as unknown as Window & typeof globalThis;
      return renderToStaticMarkup(h(LearningProvider, null, h(BoundaryLessons, { settings: initialBoundarySettings, step: 0, threshold: .5, probe: [.5, .5], params, onApplySample() {}, onTrainTo() {} })));
    };
    const [free, hidden, threshold] = (['free', 'hidden', 'threshold'] as const).map(render);
    const choice = (html: string) => [...html.matchAll(/<button type="button" aria-pressed="(\w+)">([^<]+)</g)].map(match => `${match[2]} ${match[1]}`);
    assert.deepEqual(choice(free), ['Свободный опыт true', 'Зачем скрытый слой? false', 'Порог и обучение false']);
    assert.deepEqual(choice(threshold), ['Свободный опыт false', 'Зачем скрытый слой? false', 'Порог и обучение true']);
    assert.ok(!free.includes('<select') && !free.includes('Дальше'));
    for (const html of [hidden, threshold]) assert.match(html, /Шаг 1 из 4<.*Старый прогноз<\/textarea>.*Назад<.*Дальше</s);
    assert.match(hidden, /Сохраните текущую работу в A\/B или JSON.*Поставить условия образца</s);
    for (const later of ['семь раз', 'Затем «Обучить до шага 700»', 'Объясните наблюдение']) assert.ok(!hidden.includes(later), later);
    assert.match(threshold.replace(/<[^>]+>/g, ''), /Остановите обучение\. Ползунком «Порог решения τ» рядом с картой измените τ\. Снимите результат без изменения весов и пробы\./);

    const own: BoundarySettings = { kind: 'spiral', seed: 7, initSeed: 8, batchSeed: 9, config: { layers: [{ width: 3, activation: 'relu' }], features: 'radial' }, method: 'sgd', lr: .1, batchSize: 16, lambda: .2, data: { version: 2, trainSize: 48, labelNoise: .2 } };
    const [a, b] = [false, true].map(hiddenLayer => {
      const run = advanceBoundaryExperiment(createBoundaryExperiment(boundarySampleSettings(own, hiddenLayer)), 700);
      assert.deepEqual([run.settings.seed, run.settings.initSeed, run.settings.batchSeed], [7, 8, 9]);
      return { name: '', step: run.optimizer.step, settings: run.settings, threshold: .5, probe: [.5, .5], probability: .5, params: run.optimizer.params, trainLoss: null, validationLoss: null } satisfies LessonObservation;
    });
    assert.deepEqual(hiddenComparisonMismatches(a, b), []);
  } finally { globalThis.window = originalWindow; await server.close(); }
});

test('no-code roundtrip preserves identity, draft, prediction, answer exposure, help and scope separately from workspace', async () => {
  const storage = memory(), store = new TestStore(storage, 'guest');
  const record = createLessonRecord('guest');
  record.mode = 'threshold';
  Object.assign(record.attempts[1], { prediction: 'До действия', explanation: 'Мой текст', predictionBeforeAction: true, answers: ['0'], exposed: true, help: true });
  assert.equal(await store.save(record), true);
  const restored = new TestStore(storage, 'guest');
  assert.deepEqual(restored.record, { ...record, revision: 1 });
  assert.equal(currentLessonAttempt(restored.record, 'threshold').instanceId, 'boundary-threshold-v1-0');
  assert.notEqual(boundaryLessonStorageKey('guest'), 'rustml-boundary-v1');
  assert.equal(new TestStore(storage, 'account:17').record.attempts[1].exposed, false);
  assert.throws(() => decodeLessonRecord(storage.values.get(store.key)!, 'account:17'), /scope/);
  const wrongVersion = JSON.parse(storage.values.get(store.key)!); wrongVersion.version = 2;
  assert.throws(() => decodeLessonRecord(JSON.stringify(wrongVersion), 'guest'), /версию/);
  const foreign = new TestStore(memory(), 'guest');
  assert.equal(await foreign.save(createLessonRecord('account:17')), false);
  assert.match(foreign.error!, /Scope/);
});
test('changing forms and reload never silently creates a new unseen instance', async () => {
  const storage = memory(), store = new TestStore(storage, 'guest');
  let record = createLessonRecord('guest');
  record.attempts[1].exposed = true; record.attempts[1].help = true;
  record = { ...record, mode: 'hidden' }; await store.save(record);
  const returned = { ...store.record, mode: 'threshold' as const }; await store.save(returned);
  const restored = new TestStore(storage, 'guest');
  assert.equal(restored.record.attempts.length, 2);
  assert.equal(currentLessonAttempt(restored.record, 'threshold').exposed, true);
  assert.equal(currentLessonAttempt(restored.record, 'threshold').help, true);
});
test('new numerical case has a distinct list and identity; historical exposure survives repeated New', async () => {
  let record = createLessonRecord('guest'); record.attempts[1].exposed = true;
  const old = structuredClone(record.attempts[1]);
  const lists = new Set<string>();
  for (let i = 0; i < 10000; i++) lists.add(JSON.stringify(thresholdLessonQuestion(i).probabilities));
  assert.equal(lists.size, 10000);
  record = newThresholdAttempt(record); record = newThresholdAttempt(record);
  assert.deepEqual(record.attempts[1], old);
  assert.equal(currentLessonAttempt(record, 'threshold').instanceId, 'boundary-threshold-v1-2');
  assert.equal(currentLessonAttempt(record, 'threshold').exposed, false);
  assert.notDeepEqual(thresholdLessonQuestion(0).probabilities, thresholdLessonQuestion(1).probabilities);
  assert.throws(() => createLessonAttempt('threshold', 10000), /закончились/);
  const broken = createLessonRecord('guest'); broken.attempts.push(createLessonAttempt('threshold', 2));
  assert.throws(() => decodeLessonRecord(JSON.stringify(broken), 'guest'), /история/);
});
test('a new numerical case drops the weights of finished snapshots and keeps their numbers', () => {
  const run = createBoundaryExperiment(initialBoundarySettings), record = createLessonRecord('guest');
  const observation: LessonObservation = { name: 'До действия', step: 5, settings: run.settings, threshold: .5, probe: [.2, .5], probability: .4, params: run.optimizer.params, trainLoss: .69, validationLoss: .7 };
  record.attempts[0].observations = [observation]; record.attempts[1].observations = [observation];
  const next = newThresholdAttempt(record);
  assert.deepEqual(next.attempts[1].observations, [{ ...observation, params: [] }]);
  assert.deepEqual(next.attempts[0].observations, [observation]);
  assert.deepEqual(record.attempts[1].observations, [observation]);
  assert.deepEqual(decodeLessonRecord(JSON.stringify(next), 'guest'), next);
});
test('damaged, denied and quota-limited storage remain intact and never claim independent evidence', async () => {
  for (const raw of ['{oops', JSON.stringify({ ...createLessonRecord('guest'), version: 999 }), JSON.stringify({ ...createLessonRecord('guest'), attempts: [] })]) {
    const storage = memory(); storage.setItem(boundaryLessonStorageKey('guest'), raw);
    const store = new TestStore(storage, 'guest');
    assert.equal(store.verified, false); assert.ok(store.error);
    store.record.attempts[1].checked = true;
    assert.equal(await store.save(store.record), false);
    assert.equal(storage.getItem(store.key), raw);
    assert.match(lessonEvidence(store.record.attempts[1], store.verified), /не установлена/);
  }
  assert.throws(() => decodeLessonRecord('{oops', 'guest'), /^Error: Учебная запись повреждена: не удалось прочитать JSON\. Прежняя запись сохранена/);
  const denied = new TestStore({ getItem() { throw new Error('denied'); }, setItem() { assert.fail('must not write'); } }, 'guest');
  assert.equal(denied.verified, false);
  const quota = new TestStore({ getItem() { return null; }, setItem() { throw new Error('quota exceeded'); } }, 'guest');
  quota.record.attempts[1].explanation = 'Не терять';
  assert.equal(await quota.save(quota.record), false);
  assert.equal(quota.record.attempts[1].explanation, 'Не терять');
  assert.match(quota.error!, /quota/);
});
test('stale writers and external deletion cannot overwrite or renew the stored history', async () => {
  const storage = memory(), a = new TestStore(storage, 'guest'), b = new TestStore(storage, 'guest');
  a.record.attempts[1].exposed = true; assert.equal(await a.save(a.record), true);
  const expected = storage.getItem(a.key);
  assert.equal(await b.save(b.record), false); assert.match(b.error!, /другой вкладке/);
  assert.equal(storage.getItem(a.key), expected);
  a.observeExternalChange(null); assert.equal(a.verified, false);
  assert.equal(await a.save(a.record), false);
});
test('simultaneous tabs serialize under a shared lock; unsupported locking never writes', async () => {
  const storage = memory(), a = new TestStore(storage, 'guest'), b = new TestStore(storage, 'guest');
  a.record.attempts[1].exposed = true;
  b.record.attempts[1].help = true;
  const results = await Promise.all([a.save(a.record), b.save(b.record)]);
  assert.deepEqual(results, [true, false]);
  assert.equal(new TestStore(storage, 'guest').record.attempts[1].exposed, true);
  assert.equal(b.verified, false);
  const unsupported = new BoundaryLessonStore(storage, 'other', async () => { throw new Error('Web Locks unavailable'); });
  assert.equal(await unsupported.save(unsupported.record), false);
  assert.equal(storage.getItem(unsupported.key), null);
  assert.equal(unsupported.verified, false);
});
test('queued drafts keep the latest answer with monotonic revisions', async () => {
  const storage = memory(), store = new TestStore(storage, 'guest');
  const first = createLessonRecord('guest'); first.attempts[1].prediction = 'п';
  const last = structuredClone(first); last.attempts[1].prediction = 'прогноз'; last.attempts[1].help = true;
  assert.deepEqual(await Promise.all([store.save(first), store.save(last)]), [true, true]);
  const restored = new TestStore(storage, 'guest');
  assert.equal(restored.record.revision, 2);
  assert.equal(restored.record.attempts[1].prediction, 'прогноз');
  assert.equal(restored.record.attempts[1].help, true);
});
test('pending or failed disclosure never enters confirmed visibility; queued drafts preserve committed exposure', async () => {
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  const storage = memory();
  const delayed: BoundaryLessonLock = async (_name, action) => { await gate; return action(); };
  const store = new BoundaryLessonStore(storage, 'guest', delayed);
  const disclosure = createLessonRecord('guest'); disclosure.attempts[1].exposed = true; disclosure.attempts[1].help = true;
  const pending = store.save(disclosure);
  assert.equal(store.confirmed.attempts[1].exposed, false);
  assert.equal(store.confirmed.attempts[1].help, false);
  assert.equal(new TestStore(storage, 'guest').record.attempts[1].exposed, false);
  const draft = createLessonRecord('guest'); draft.attempts[1].explanation = 'Ввожу, пока ожидается lock';
  const queued = store.save(draft);
  release();
  assert.equal(await pending, true); assert.equal(await queued, true);
  assert.equal(store.confirmed.attempts[1].exposed, true);
  assert.equal(store.confirmed.attempts[1].help, true);
  assert.equal(new TestStore(storage, 'guest').record.attempts[1].exposed, true);
  assert.equal(new TestStore(storage, 'guest').record.attempts[1].explanation, draft.attempts[1].explanation);
  const failed = new TestStore({ getItem: () => null, setItem() { throw new Error('quota'); } }, 'guest');
  assert.equal(await failed.save(disclosure), false);
  assert.equal(failed.confirmed.attempts[1].exposed, false);
  assert.equal(failed.confirmed.attempts[1].help, false);
});
test('objective answers include threshold equality; exposure and help never become mastery', async () => {
  for (let i = 0; i < 200; i++) {
    const q = thresholdLessonQuestion(i);
    const answers = [...q.answers, 'same', 'training'];
    assert.equal(checkThresholdLesson(i, answers), true);
    answers[0] = '1'; assert.equal(checkThresholdLesson(i, answers), false);
    assert.deepEqual(q.answers, q.thresholds.flatMap(t => q.probabilities.map(p => p >= t ? '1' : '0')));
  }
  const attempt = createLessonAttempt('threshold'); attempt.checked = true;
  assert.match(lessonEvidence(attempt, true), /не подтверждены/);
  assert.match(lessonEvidence(attempt, true), /Число проверок не записывается/);
  attempt.exposed = true; assert.match(lessonEvidence(attempt, true), /образцом/);
  attempt.exposed = false; attempt.help = true; assert.match(lessonEvidence(attempt, true), /помощь/);
});
test('a reload of the experiment does not look like changed settings in the threshold lesson', () => {
  const own = createBoundaryExperiment({ ...initialBoundarySettings, data: { labelNoise: .1, trainSize: 48, version: 2 }, batchSize: 16 });
  const reloaded = restoreBoundaryRun(decodeBoundaryWorkspace(encodeBoundaryWorkspace(saveBoundaryRun(own, .5, [.2, .5]), { A: null, B: null })).current);
  assert.notEqual(JSON.stringify(own.settings), JSON.stringify(reloaded.settings)); // the key order is different
  const before: LessonObservation = { name: 'До действия', step: 0, settings: own.settings, threshold: .5, probe: [.2, .5], probability: .5, params: own.optimizer.params, trainLoss: .69, validationLoss: .7 };
  const after = { ...before, name: 'После порога', settings: reloaded.settings, params: reloaded.optimizer.params, threshold: .7 };
  assert.deepEqual(thresholdObservationMismatches(before, after, 'threshold'), []);
  for (const change of [{ lr: .03 }, { data: { version: 2 as const, trainSize: 48 as const, labelNoise: .2 } }, { lambda: .001 }]) {
    assert.deepEqual(thresholdObservationMismatches(before, { ...after, settings: { ...reloaded.settings, ...change } }, 'threshold'), ['настройки сети/данных изменились']);
  }
});
test('hidden-layer comparison rejects unequal seeds, budget and noncanonical controls', async () => {
  const settings = { ...initialBoundarySettings, kind: 'circles' as const, config: { layers: [] } };
  assert.deepEqual(hiddenLessonMismatches(settings), []);
  assert.ok(hiddenLessonMismatches({ ...settings, lambda: .2 }).length);
  const a: LessonObservation = { name: 'A', step: 700, settings, threshold: .5, probe: [.2, .5], probability: .5, params: [1, 2, 3], trainLoss: .69, validationLoss: .7 };
  const b: LessonObservation = { ...structuredClone(a), name: 'B', settings: { ...settings, config: { layers: [{ width: 8, activation: 'tanh' }] } } };
  assert.deepEqual(hiddenComparisonMismatches(a, b), []);
  assert.match(hiddenComparisonMismatches(a, { ...b, step: 699 }).join(), /700/);
  // Touching the data selects and returning them writes explicit defaults; the points are the same.
  const withData = (trainSize: 48 | 96) => ({ ...b, settings: { ...b.settings, data: { version: 2 as const, trainSize, labelNoise: 0 } } });
  assert.deepEqual(hiddenComparisonMismatches(a, withData(96)), []);
  assert.match(hiddenComparisonMismatches(a, withData(48)).join(), /96 train/);
  assert.match(hiddenComparisonMismatches(a, { ...b, settings: { ...b.settings, seed: 77 } }).join(), /seed данных/);
  assert.deepEqual(thresholdObservationMismatches(a, { ...a, threshold: .7 }, 'threshold'), []);
  assert.match(thresholdObservationMismatches(a, { ...a, threshold: .7, step: 701 }, 'threshold').join(), /шаг обучения/);
  assert.deepEqual(thresholdObservationMismatches(a, { ...a, probe: [.3, .5] }, 'input'), []);
  assert.deepEqual(thresholdObservationMismatches(a, { ...a, step: 701 }, 'training'), []); // a zero gradient can leave every parameter unchanged
  assert.match(thresholdObservationMismatches(a, { ...a, step: 702 }, 'training').join(), /ровно один/);
});
