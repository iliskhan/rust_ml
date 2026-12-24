import test from 'node:test';
import assert from 'node:assert/strict';
import { streamSeed } from '../src/streamSeed.ts';

// The generator used by the labs: its first number hardly moves between neighbouring seeds.
const first = (seed: number) => ((Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;

test('stream seed: index 0 keeps the published seed and other indices are distinct unsigned integers', () => {
  assert.equal(streamSeed(17, 0), 17);
  assert.equal(streamSeed(4294967295, 0), 4294967295);
  const seeds = Array.from({ length: 4001 }, (_, i) => streamSeed(701, i - 2000));
  assert.equal(new Set(seeds).size, seeds.length);
  assert.ok(seeds.every(seed => Number.isInteger(seed) && seed >= 0 && seed < 2 ** 32));
});

test('stream seed: neighbouring indices give unrelated first numbers', () => {
  const values = Array.from({ length: 4000 }, (_, i) => first(streamSeed(17, i + 1)));
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const covariance = values.slice(1).reduce((sum, value, i) => sum + (value - mean) * (values[i] - mean), 0) / (values.length - 1);
  assert.ok(Math.abs(mean - .5) < .02);
  assert.ok(Math.abs(covariance * 12) < .05, 'lag-1 correlation');
  for (let bin = 0; bin < 10; bin++) assert.ok(Math.abs(values.filter(value => Math.floor(value * 10) === bin).length - 400) < 100, `bin ${bin}`);
});
