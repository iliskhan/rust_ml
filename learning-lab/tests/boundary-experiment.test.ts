import assert from 'node:assert/strict';
import test from 'node:test';
import { advanceBoundaryExperiment, BoundaryStorageWriter, boundaryComparisonDifferences, boundaryFileLimit, boundaryStepLimit, boundaryStorageKey, createBoundaryExperiment, decodeBoundaryWorkspace, encodeBoundaryWorkspace, initialBoundarySettings, readBoundaryStorage, resizeBoundaryBatch, restoreBoundaryRun, saveBoundaryRun, type BoundaryWorkspace } from '../src/boundaryExperiment.ts';
import { freezeBoundaryEvaluation, revealBoundaryEvaluation } from '../src/boundaryEvaluation.ts';
import { boundaryLossGradient, boundaryMetrics, makeBoundaryDataset, type BoundaryConfig } from '../src/boundaryNetworkMath.ts';
import { optimizerStep, type OptimizerKind } from '../src/math.ts';

function fixture(): BoundaryWorkspace {
  const experiment = advanceBoundaryExperiment(createBoundaryExperiment(initialBoundarySettings), 17);
  const current = saveBoundaryRun(experiment, .63, [.24, .81]);
  return { format: 'rustml-boundary', version: 2, current, slots: { A: structuredClone(current), B: null } };
}

test('saved Boundary: exact JSON roundtrip, dataset order and next optimizer step for every optimizer', () => {
  const configs: BoundaryConfig[] = [{ layers: [] }, { layers: [{ width: 3, activation: 'relu' }, { width: 4, activation: 'tanh' }, { width: 2, activation: 'sigmoid' }] }];
  for (const method of ['sgd', 'momentum', 'adam'] as OptimizerKind[]) for (const config of configs) for (const seed of [7, 42, 4294967295]) {
    const before = advanceBoundaryExperiment(createBoundaryExperiment({ ...initialBoundarySettings, config, seed, method }), 23);
    assert.equal(before.error, null);
    const saved = saveBoundaryRun({ ...before, auto: true, remaining: 99 }, .63, [.24, .81]);
    const parsed = decodeBoundaryWorkspace(encodeBoundaryWorkspace(saved, { A: saved, B: null }));
    assert.deepEqual(parsed.current, saved);
    const restored = restoreBoundaryRun(parsed.current);
    assert.equal(restored.auto, false);
    assert.equal(restored.remaining, 0);
    assert.equal(restored.error, null);
    assert.deepEqual(restored.dataset, before.dataset);
    assert.deepEqual(restored.dataset, makeBoundaryDataset('moons', seed));
    const expected = optimizerStep(before.optimizer, boundaryLossGradient(before.optimizer.params, config, before.dataset.train).grad, method, { lr: before.settings.lr });
    const continued = advanceBoundaryExperiment(restored, 1);
    assert.deepEqual(continued.optimizer, expected);
    assert.deepEqual(continued.optimizer, advanceBoundaryExperiment(before, 1).optimizer);
    assert.deepEqual(continued.history.at(-1), { step: 24,
      train: boundaryMetrics(expected.params, config, before.dataset.train).loss,
      validation: boundaryMetrics(expected.params, config, before.dataset.validation).loss });
  }
});

test('saved Boundary: snapshots stay independent through training, reset, restore and source edits', () => {
  let current = advanceBoundaryExperiment(createBoundaryExperiment(initialBoundarySettings), 10);
  const A = saveBoundaryRun(current, .5, [.2, .8]), expectedA = structuredClone(A);
  current = advanceBoundaryExperiment(current, 10);
  const B = saveBoundaryRun(current, .7, [.3, .6]), expectedB = structuredClone(B);
  current.optimizer.params[0] = 900;
  current.settings.config.layers[0].width = 1;
  current.history[0].train = 200;
  assert.deepEqual(A, expectedA);
  assert.deepEqual(B, expectedB);
  const restored = restoreBoundaryRun(A);
  restored.optimizer.m[0] = 500;
  restored.history[0].train = 40;
  restored.settings.config.layers[0].width = 2;
  assert.deepEqual(A, expectedA);
  const reset = createBoundaryExperiment(A.settings);
  assert.equal(reset.optimizer.step, 0);
  assert.equal(reset.history.length, 1);
  assert.equal(reset.auto, false);
  assert.equal(reset.remaining, 0);
  assert.ok(reset.optimizer.m.every(value => value === 0));
  assert.ok(reset.optimizer.v.every(value => value === 0));
  assert.deepEqual(A, expectedA);
  assert.deepEqual(B, expectedB);
});

test('changing the training size keeps a full batch full and a chosen mini-batch unchanged', () => {
  const small = resizeBoundaryBatch(96, 96, 24);
  assert.equal(small, 24);
  assert.equal(resizeBoundaryBatch(small, 24, 96), 96);
  assert.equal(resizeBoundaryBatch(8, 96, 24), 8);
  assert.equal(resizeBoundaryBatch(8, 24, 96), 8);
  assert.equal(resizeBoundaryBatch(48, 96, 24), 24);
});

test('saved Boundary: malformed, version, shape, range and history imports reject atomically', () => {
  const file = fixture(), original = structuredClone(file);
  const invalidChanges: Array<(value: any) => void> = [
    value => { value.version = 3; }, value => { value.format = 'another-lab'; }, value => { value.current = null; },
    value => { value.current.settings.kind = 'xor'; }, value => { value.current.settings.seed = -1; },
    value => { value.current.settings.seed = 4.2; }, value => { value.current.settings.seed = 4294967296; },
    value => { value.current.settings.method = 'unknown'; }, value => { value.current.settings.lr = 2; },
    value => { value.current.settings.config.layers[0].width = 17; }, value => { value.current.settings.config.layers[0].activation = 'sin'; },
    value => { value.current.settings.config.layers.push({}, {}); },
    value => { value.current.optimizer.params.pop(); }, value => { value.current.optimizer.m.pop(); }, value => { value.current.optimizer.v.pop(); },
    value => { value.current.optimizer.v[0] = -1; }, value => { value.current.optimizer.params[0] = null; },
    value => { value.current.optimizer.params[0] = '1'; }, value => { value.current.optimizer.m[0] = 1e101; },
    value => { value.current.optimizer.step = boundaryStepLimit + 1; }, value => { value.current.optimizer.step = 1.5; },
    value => { value.current.threshold = 1; }, value => { value.current.probe = [.5]; }, value => { value.current.probe[1] = -1; },
    value => { value.current.history = []; }, value => { value.current.history[0].step = 1; },
    value => { value.current.history.push(value.current.history.at(-1)); }, value => { value.current.history.at(-1).step = 16; },
    value => { value.current.history[0].train = -1; }, value => { value.current.history.at(-1).validation += .1; },
    value => { value.current.history = Array(4002).fill(value.current.history[0]); },
    value => { delete value.slots.B; }, value => { value.slots.A.optimizer.params = []; },
  ];
  for (const change of invalidChanges) {
    const damaged = structuredClone(file); change(damaged);
    assert.throws(() => decodeBoundaryWorkspace(JSON.stringify(damaged)), Error);
    assert.deepEqual(file, original);
  }
  for (const text of ['', '{', 'null', '[]', JSON.stringify(file).replace('"seed":42', '"seed":1e999')]) assert.throws(() => decodeBoundaryWorkspace(text), Error);
  assert.throws(() => decodeBoundaryWorkspace(' '.repeat(boundaryFileLimit + 1)), /2 МиБ/);
  assert.throws(() => decodeBoundaryWorkspace('я'.repeat(boundaryFileLimit / 2 + 1)), /2 МиБ/);
});

test('saved Boundary: finite values that overflow the input domain cannot enter the UI', () => {
  const config: BoundaryConfig = { layers: Array.from({ length: 3 }, () => ({ width: 16, activation: 'relu' })) };
  const current = saveBoundaryRun(createBoundaryExperiment({ ...initialBoundarySettings, config }), .5, [.5, .5]);
  current.optimizer.params.fill(1e100);
  assert.throws(() => decodeBoundaryWorkspace(encodeBoundaryWorkspace(current, { A: null, B: null })), /численное состояние.*Переполнение/);
});

test('saved Boundary: a revealed test result tolerates only the last digits of another browser', () => {
  const experiment = createBoundaryExperiment(initialBoundarySettings);
  const finalResult = revealBoundaryEvaluation(freezeBoundaryEvaluation(experiment, .5, 'Выбор', 314159));
  const text = encodeBoundaryWorkspace(saveBoundaryRun({ ...experiment, finalResult }, .5, [.5, .5]), { A: null, B: null });
  const decode = (change: (metrics: any) => void) => {
    const file = JSON.parse(text); change(file.current.finalResult.metrics);
    return decodeBoundaryWorkspace(JSON.stringify(file)).current.finalResult;
  };
  assert.notEqual(finalResult.metrics!.loss * (1 + 3e-16), finalResult.metrics!.loss);
  assert.deepEqual(decode(metrics => { metrics.loss *= 1 + 3e-16; }), finalResult);
  for (const change of [
    (metrics: any) => { metrics.correct++; }, (metrics: any) => { metrics.total--; },
    (metrics: any) => { metrics.loss += 1e-6; }, (metrics: any) => { delete metrics.loss; },
    (metrics: any) => { metrics.loss = String(metrics.loss); }, (metrics: any) => { metrics.accuracy = null; },
  ]) assert.throws(() => decode(change), /результат test/);
});

test('saved Boundary: local storage reports read denial, corrupt data and quota instead of claiming success', async () => {
  const file = fixture(), lock = async <T>(_name: string, action: () => T) => action(); let stored: string | null = null;
  const storage = { getItem(key: string) { assert.equal(key, boundaryStorageKey); return stored; }, setItem(key: string, value: string) { assert.equal(key, boundaryStorageKey); stored = value; } };
  assert.deepEqual(readBoundaryStorage(storage), { raw: null, saved: null, error: null });
  await new BoundaryStorageWriter(storage, null, lock).save(file.current, file.slots);
  assert.deepEqual(readBoundaryStorage(storage), { raw: stored, saved: file, error: null });
  const before = stored;
  assert.deepEqual(readBoundaryStorage({ getItem() { throw new Error('SecurityError'); } }), { raw: null, saved: null, error: 'SecurityError' });
  await assert.rejects(new BoundaryStorageWriter({ ...storage, setItem() { throw new Error('QuotaExceededError'); } }, before, lock).save(file.current, file.slots), /QuotaExceededError/);
  assert.equal(stored, before);
  stored = '{"broken":';
  const damaged = readBoundaryStorage(storage);
  assert.equal(damaged.raw, '{"broken":'); assert.equal(damaged.saved, null); assert.match(damaged.error!, /JSON/);
  assert.equal(stored, '{"broken":');
});

test('saved Boundary: comparison labels changed conditions without treating equal seed as equal weights', () => {
  const A = fixture().current, B = structuredClone(A);
  assert.deepEqual(boundaryComparisonDifferences(A, B), []);
  B.settings.kind = 'spiral'; B.settings.seed = 7; B.optimizer.step++; B.threshold = .5;
  assert.deepEqual(boundaryComparisonDifferences(A, B), ['разные наборы данных', 'разные seed данных', 'разное число обновлений', 'разный бюджет train-примеров', 'разные пороги решения']);
});

test('saved Boundary: reaching the limit does not append duplicate history or restart a run', () => {
  const current = createBoundaryExperiment(initialBoundarySettings);
  const atLimit = { ...current, optimizer: { ...current.optimizer, step: boundaryStepLimit }, auto: true, remaining: 10 };
  const next = advanceBoundaryExperiment(atLimit, 1);
  assert.equal(next.auto, false); assert.equal(next.remaining, 0);
  assert.deepEqual(next.optimizer, atLimit.optimizer);
  assert.deepEqual(next.history, atLimit.history);
});
