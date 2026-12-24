import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { policyGradientBandit } from '../src/rlMath.ts';
import { gradientHistogram, policyGradientMoments, policyGradientSamples } from '../src/policyVarianceMath.ts';

test('baseline leaves expected REINFORCE gradient equal to finite difference of reward', () => {
  for (const theta of [-3, 0, 2]) for (const baseline of [-1, .4, 2]) {
    const rewards: [number, number] = [-.3, 1.7], h = 1e-5;
    const derivative = (policyGradientBandit(theta + h, rewards, 0).expected - policyGradientBandit(theta - h, rewards, 0).expected) / (2 * h);
    const result = policyGradientMoments(theta, rewards, baseline, 16);
    assert.ok(Math.abs(result.mean - derivative) < 1e-10);
    assert.ok(Math.abs(result.mean - result.gradient) < 1e-14);
  }
});
test('known moments and sample mean variance; arbitrary baseline can make variance worse', () => {
  const a = policyGradientMoments(0, [0, 1], 0, 1), b = policyGradientMoments(0, [0, 1], 0, 64);
  assert.equal(a.mean, .25); assert.equal(a.variance, .0625); assert.equal(b.meanVariance, .0625 / 64);
  assert.equal(policyGradientMoments(0, [0, 1], .5, 1).variance, 0);
  assert.ok(policyGradientMoments(0, [0, 1], 2, 1).variance > a.variance);
});
test('binary deterministic bandit optimal baseline equalizes both action estimates', () => {
  const result = policyGradientMoments(.7, [-.5, 1.3], 0, 1);
  const optimal = policyGradientMoments(.7, [-.5, 1.3], result.optimalBaseline, 1);
  assert.ok(Math.abs(optimal.leftEstimate - optimal.rightEstimate) < 1e-14);
  assert.ok(optimal.variance < 1e-28);
});
test('repeated samples are reproducible and approach the known mean and variance', () => {
  const a = policyGradientSamples(.7, [0, 1], 0, 16, 71, 6000);
  assert.deepEqual(a, policyGradientSamples(.7, [0, 1], 0, 16, 71, 6000));
  assert.notDeepEqual(a.means, policyGradientSamples(.7, [0, 1], 0, 16, 72, 6000).means);
  assert.ok(Math.abs(a.empiricalMean - a.gradient) < .003);
  assert.ok(Math.abs(a.empiricalVariance - a.meanVariance) < .0002);
  const zeroNoise = policyGradientSamples(0, [0, 1], .5, 64, 71);
  assert.ok(zeroNoise.means.every(value => value === .25));
});
test('histogram counts every endpoint and rejects invalid experiment inputs', () => {
  assert.deepEqual(gradientHistogram([0, .1, .5, 1], [0, 1], 2).map(row => row.count), [2, 2]);
  assert.throws(() => gradientHistogram([2], [0, 1]));
  assert.throws(() => policyGradientMoments(0, [0, 1], 0, 0));
  assert.throws(() => policyGradientSamples(0, [0, 1], 0, 16, NaN));
});
test('independent streams: neighbouring seeds give new samples with the binomial spread', () => {
  const rewards: [number, number] = [-.4, 1], seeds = Array.from({ length: 99 }, (_, i) => i + 1);
  for (const count of [1, 16]) {
    const samples = seeds.map(seed => policyGradientSamples(0, rewards, 0, count, seed, 80, true));
    if (count === 1) assert.ok(new Set(samples.map(sample => sample.means.join())).size > 90);
    // At θ=0 a right action gives .5 and a left action .2, so the mean returns the number of right actions.
    const rights = samples.map(sample => (sample.empiricalMean - .2) / .3 * 80 * count);
    const mean = rights.reduce((a, b) => a + b, 0) / rights.length, deviation = Math.sqrt(rights.reduce((sum, value) => sum + (value - mean) ** 2, 0) / rights.length);
    const expected = Math.sqrt(80 * count / 4);
    assert.ok(Math.abs(deviation / expected - 1) < .3, `N=${count}: ${deviation} instead of ${expected}`);
  }
});
test('an open details block is not a film setting: applying a film must not empty it', () => {
  for (const [file, call, flag] of [['RLCourse', 'slug="rlpolicy"', 'varianceVisited'], ['FlowGeometryLabs', "useFrontierFilm('flowmatching'", 'dataOpen']]) {
    const source = readFileSync(new URL(`../src/${file}.tsx`, import.meta.url), 'utf8');
    const films = source.split('\n').filter(line => line.includes(call));
    assert.equal(films.length, 1, file); assert.ok(source.includes(flag), `${file}: ${flag} was renamed`);
    assert.ok(!films[0].includes(flag), `${file}: ${flag} is in the film snapshot`);
  }
});
