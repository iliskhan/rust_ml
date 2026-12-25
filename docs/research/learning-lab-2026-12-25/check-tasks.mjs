// Draft with old numbers. The source is now learning-lab/src/conceptChecks.ts, checked by learning-lab/tests/concept-checks.test.ts.
import assert from 'node:assert/strict';
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
// 1
near(dot([2, 1], [3, 4]), 10); near((2 + 1) * (3 + 4), 21); near(2 * 3 * 1 * 4, 24); near(2 * 4 + 1 * 3, 11);
// 2
near(dot([1, 1], [1, -1]), 0); near(1 + 1, 2);
// 3
near(dot([2, -1], [3, 4]) + 5, 7); near((2 * 3 + 5) + (-1 * 4 + 5), 12); near(6 + 4 + 5, 15); near(dot([2, -1], [3, 4]), 2);
// 4
near(dot([0, 0], [5, 9]) + 4, 4); near(5 + 9 + 4, 18); near(5 + 9, 14);
// 5
assert.deepEqual([-2, 0, 3].map(v => Math.max(0, v)), [0, 0, 3]);
// 6
{ const p = [3, 4], y = [1, 6], e = p.map((v, i) => v - y[i]); assert.deepEqual(e, [2, -2]); near(e.reduce((s, v) => s + v * v, 0) / 2, 4); near(e.reduce((s, v) => s + v, 0), 0); near(e.reduce((s, v) => s + Math.abs(v), 0) / 2, 2); near(e.reduce((s, v) => s + v * v, 0), 8); }
// 7
near((8 - 2) / (3 - 1), 3); near(8 - 2, 6); near((3 - 1) / (8 - 2), 1 / 3); near(8 / (3 - 1), 4);
// 8
for (const [h, s] of [[1, 5], [0.1, 4.1], [0.01, 4.01]]) assert.ok(Math.abs(((2 + h) ** 2 - 4) / h - s) < 1e-9);
// 9
assert.ok(Math.abs(2.1 ** 2 - 4 - 0.41) < 1e-12); near(4 * 0.1, 0.4); assert.ok(Math.abs(0.1 ** 2 - 0.01) < 1e-12);
// 10
{ const f = x => (3 * x + 1) ** 2; near(f(1), 16); near(3 * 1 + 1, 4); near(2 * 4, 8); near(3 * 8, 24); assert.ok(Math.abs((f(1 + 1e-6) - f(1)) / 1e-6 - 24) < 1e-4); }
// 11
near(2 - 0.1 * 4, 1.6); near(2 + 0.1 * 4, 2.4); near(2 - 4, -2); near(2 - 0.1, 1.9);
// 12
{ const w = 1, n = w - 1.5 * 2 * w; near(n, -2); near(w * w, 1); near(n * n, 4); }
// 13
near(3 / (3 + 1 + 1), 0.6); near(3 / 4, 0.75);
// 14
near(0 * 0.25 + 4 * 0.75, 3); near((0 + 4) / 2, 2); near(4 * 0.25, 1);
// 15
{ const sm = z => { const m = Math.max(...z), e = z.map(v => Math.exp(v - m)), s = e.reduce((a, b) => a + b); return e.map(v => v / s); }; sm([1, 1, 1]).forEach(v => near(v, 1 / 3)); const a = sm([1, 2, 3]), b = sm([11, 12, 13]); a.forEach((v, i) => near(v, b[i])); const c = sm([0, 0]), d = sm([2, 0]); near(c[0], 0.5); console.log('softmax [2,0] =', d.map(v => v.toFixed(4)).join(', '), '| [1,2,3] =', a.map(v => v.toFixed(3)).join(', ')); }
// 17
near(2 * 0.25 + 6 * 0.75, 5); near((2 + 6) / 2, 4); near(2 + 6, 8);
// 18 action: x=(2;1), w=(1;-2)
near(dot([2, 1], [1, -2]), 0);
// 19 sigmoid thresholds: probabilities .2 .55 .9 at thresholds .5 and .8
assert.deepEqual([0.2, 0.55, 0.9].map(p => +(p >= 0.5)), [0, 1, 1]); assert.deepEqual([0.2, 0.55, 0.9].map(p => +(p >= 0.8)), [0, 0, 1]);
// 20 batch/epoch: 12 examples, batch 4 -> 3 steps per epoch; 5 epochs -> 15
near(12 / 4, 3); near(12 / 4 * 5, 15); near(12 * 5, 60);
console.log('all task numbers hold');
