import test from 'node:test';
import assert from 'node:assert/strict';
import { autoDomain, axisTicks, fitTicks, linePath, seriesDashes } from '../src/chartScale.ts';

const plain = (text: string) => text.replace(/\s/g, ' ');
const texts = (low: number, high: number, integer = false) => axisTicks(low, high, integer).map(tick => plain(tick.text));

test('automatic domain never pads across zero', () => {
  for (const values of [[.01, .99], [0, 100], [0, 0], [0], [5], [1e-9, 3e-9]]) {
    const [low, high] = autoDomain(values);
    assert.ok(low >= 0 && low <= Math.min(...values) && high >= Math.max(...values) && high > low, `${values}: ${low}…${high}`);
  }
  assert.deepEqual(autoDomain([0, 100]), [0, 108]);
  assert.deepEqual(autoDomain([-50, 0]), [-54, 0]);
  assert.deepEqual(autoDomain([-1, 1]), [-1.16, 1.16]);
  assert.deepEqual(autoDomain([]), [0, 1]);
  assert.deepEqual(autoDomain([NaN, Infinity]), [0, 1]);
});

test('automatic domain treats float noise as a constant', () => {
  const [low, high] = autoDomain([.6931471805599452, .693147180559945]);
  assert.ok(high - low > .1);
});

test('axis ticks are distinct, round and never negative for non-negative data', () => {
  for (const [low, high] of [[0, .01], [.311, .313], [0, 100], [0, 20000], [0, 3], [.31100001, .31100003], [0, 5e6], [1e-9, 5e-8]]) {
    const domain = autoDomain([low, high]), ticks = axisTicks(...domain);
    assert.ok(ticks.length >= 3 && ticks.length <= 8, `${low}…${high}: ${ticks.length} ticks`);
    assert.equal(new Set(ticks.map(tick => tick.text)).size, ticks.length, `${low}…${high}: ${ticks.map(tick => tick.text)}`);
    assert.ok(ticks.every(tick => tick.value >= 0 && tick.value >= domain[0] - 1e-9 && tick.value <= domain[1] * (1 + 1e-9)));
  }
  assert.deepEqual(texts(...autoDomain([0, 100])), ['0', '20', '40', '60', '80', '100']);
  assert.deepEqual(texts(...autoDomain([.01, .99])), ['0', '0,2', '0,4', '0,6', '0,8', '1,0']);
  assert.deepEqual(texts(-4, 4), ['-4', '-2', '0', '2', '4']);
});

test('integer axes have no fractional ticks and a point domain has one tick', () => {
  assert.deepEqual(texts(...autoDomain([0, 1, 2, 3]), true), ['0', '1', '2', '3']);
  assert.deepEqual(texts(-.5, .5, true), ['0']);
  assert.deepEqual(texts(5, 5), ['5']);
});

test('ticks are thinned out from zero when the labels do not fit', () => {
  const ticks = axisTicks(-3, 3, true);
  assert.equal(fitTicks(ticks, 100, 40), ticks);
  assert.deepEqual(fitTicks(ticks, 30, 40).map(tick => tick.value), [-2, 0, 2]);
  assert.equal(fitTicks(axisTicks(1, 3, true), 1, 400).length, 1);
});

test('line patterns differ without colour', () => {
  const line = { points: [1, 2, 3] }, point = { points: [1] };
  assert.equal(new Set(seriesDashes([line, line, line, line, line])).size, 5);
  assert.equal(new Set(seriesDashes([line, { ...line, dashed: true }, line, { ...line, dashed: true }])).size, 4);
  assert.deepEqual(seriesDashes([point, line, { ...line, dashed: true }, point, line]), [undefined, undefined, '6 4', undefined, '2 4']);
});

test('a missing point breaks the line', () => {
  const path = (ys: number[]) => linePath(ys.map((y, x) => ({ x, y })), x => x, y => y);
  assert.equal(path([1, 2, 3]), 'M0,1 L1,2 L2,3');
  assert.equal(path([1, NaN, 3, 4]), 'M0,1 M2,3 L3,4');
  assert.equal(path([Infinity, 1]), 'M1,1');
});
