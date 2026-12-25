// Checks every number used in missions.md. Run: node check-numbers.mjs  (exits 1 on any mismatch)
import assert from 'node:assert/strict';
const out = [];
const sum2 = (n1, p1, n2, p2) => n1 * p1 + n2 * p2;
// Wrong methods a beginner plausibly uses on "n1 items at p1 points, n2 items at p2 points".
const wrong2 = (n1, p1, n2, p2) => ({ addAll: n1 + p1 + n2 + p2, countsOnly: n1 + n2, pointsOnly: p1 + p2, cross: n1 * p2 + n2 * p1, sumTimesSum: (n1 + n2) * (p1 + p2), firstOnly: n1 * p1, secondOnly: n2 * p2 });
function basket(name, n1, p1, n2, p2, expect) {
  const ok = sum2(n1, p1, n2, p2), w = wrong2(n1, p1, n2, p2);
  assert.equal(ok, expect, name);
  for (const [k, v] of Object.entries(w)) assert.notEqual(v, ok, `${name}: wrong method ${k} gives the right answer`);
  assert.equal(new Set([w.addAll, w.countsOnly, w.pointsOnly, w.cross]).size, 4, `${name}: feedback answers collide`);
  out.push(`${name}: ${n1}x${p1}+${n2}x${p2}=${ok}; ${JSON.stringify(w)}`);
}
// Collisions in the October drafts (finding, not used in the missions).
for (const [name, a] of Object.entries({ 'plan §4 sample': [2, 3, 4, 1], 'plan §4 faded': [3, 2, 2, 1], 'R02 independent A': [3, 2, 1, 3], 'R02 independent B': [2, 4, 3, 1], 'protocol §5 task 1': [3, 2, 5, 1], 'protocol §5 task 2': [4, 2, 1, 3] }))
  out.push(`DRAFT ${name}: correct ${sum2(...a)}, add-all-four ${a[0] + a[1] + a[2] + a[3]} ${sum2(...a) === a[0] + a[1] + a[2] + a[3] ? '<-- SAME' : ''}`);
// M1
basket('M1 worked', 2, 3, 4, 2, 14); basket('M1 guided', 4, 2, 3, 3, 17); basket('M1 new A', 5, 2, 2, 4, 18); basket('M1 new B', 3, 5, 2, 3, 21);
// M2: [n1,p1,n2,p2] -> change one number
const m2 = (name, before, after, total, diff) => { assert.equal(sum2(...after), total, name); assert.equal(sum2(...after) - sum2(...before), diff, name); out.push(`${name}: ${sum2(...before)} -> ${total} (+${diff})`); };
m2('M2 pear 2->3', [2, 3, 4, 2], [2, 3, 4, 3], 18, 4); m2('M2 one more pear', [2, 3, 4, 2], [2, 3, 5, 2], 16, 2); m2('M2 apple 3->4', [2, 3, 4, 2], [2, 4, 4, 2], 16, 2);
m2('M2 A pumpkin 4->5', [5, 2, 2, 4], [5, 2, 2, 5], 20, 2); m2('M2 A carrot 2->3', [5, 2, 2, 4], [5, 3, 2, 4], 23, 5);
m2('M2 B pike 5->6', [3, 5, 2, 3], [3, 6, 2, 3], 24, 3); m2('M2 B crucian 3->4', [3, 5, 2, 3], [3, 5, 2, 4], 23, 2);
// M3/M4: rule "k per token"
const fits = (k, data) => data.every(([x, t]) => k * x === t);
const only = (data, lo, hi) => { const r = []; for (let k = lo; k <= hi; k++) if (fits(k, data)) r.push(k); return r; };
assert.deepEqual(only([[1, 3], [2, 6]], 1, 6), [3]); assert.deepEqual(only([[2, 8], [3, 12]], 1, 8), [4]); assert.deepEqual(only([[2, 10], [3, 15]], 1, 10), [5]); assert.deepEqual(only([[3, 6], [5, 10]], 1, 10), [2]);
assert.equal(2 + 6, 8); assert.equal(3 + 6, 9); assert.notEqual(3 + 6, 12); // "add 6" fits 2->8, fails 3->12
assert.equal(2 + 8, 10); assert.equal(3 + 8, 11); assert.notEqual(11, 15); assert.equal(3 + 3, 6); assert.equal(5 + 3, 8); assert.notEqual(8, 10);
out.push('M3: settings 3, 4, 5, 2 are unique; additive rivals fail the second example (9 vs 12, 11 vs 15, 8 vs 10)');
assert.equal(3 * 4, 12); assert.equal(3 * 3, 9); assert.equal(5 * 6, 30); assert.equal(5 * 4, 20); assert.equal(2 * 8, 16); assert.equal(2 * 7, 14);
out.push('M4: 4->12 (9 is the answer for 3); A 6->30 (20 is for 4); B 8->16 (14 is for 7)');
// M5
const withBonus = (name, n1, p1, n2, p2, b, expect) => { const ok = sum2(n1, p1, n2, p2) + b, perItem = n1 * (p1 + b) + n2 * (p2 + b), perKind = sum2(n1, p1, n2, p2) + 2 * b, forgot = sum2(n1, p1, n2, p2), perItem2 = ok - b + b * (n1 + n2); assert.equal(ok, expect.ok, name); assert.equal(perItem, expect.perItem, name); assert.equal(perItem, perItem2); assert.equal(perKind, expect.perKind, name); assert.equal(forgot, expect.forgot, name); assert.equal(new Set([ok, perItem, perKind, forgot]).size, 4); out.push(`${name}: ${JSON.stringify({ ok, perItem, perKind, forgot })}`); };
withBonus('M5 worked', 2, 3, 4, 2, 5, { ok: 19, perItem: 44, perKind: 24, forgot: 14 });
assert.equal(2 * (3 + 5), 16); assert.equal(4 * (2 + 5), 28); assert.equal(5 * 6, 30); assert.equal(0 * 3 + 0 * 2 + 5, 5);
assert.equal(sum2(2, 3, 4, 2) + 6, 20); assert.equal(sum2(2, 3, 4, 3) + 5, 23); // bonus 5->6: +1 ; pear 2->3: +4
assert.equal(sum2(2, 3, 4, 2) + 7, 21); assert.equal((7 - 5) * 6, 12); // M5 prediction: bonus 5->7 gives +2, not +7 and not 2 for each of 6 fruits
withBonus('M5 new A', 5, 2, 2, 4, 3, { ok: 21, perItem: 39, perKind: 24, forgot: 18 });
withBonus('M5 new B', 3, 5, 2, 3, 4, { ok: 25, perItem: 41, perKind: 29, forgot: 21 });
withBonus('M5 bridge basket', 2, 2, 3, 1, 1, { ok: 8, perItem: 12, perKind: 9, forgot: 7 });
// M6/M7: total miss = sum of |answer - target|
const miss = (k, data) => data.map(([x, t]) => Math.abs(k * x - t)), total = (k, data) => miss(k, data).reduce((a, b) => a + b, 0);
const table = (name, data, ks, expectMiss, expectTotal) => { assert.deepEqual(ks.map(k => miss(k, data)), expectMiss, name); assert.deepEqual(ks.map(k => total(k, data)), expectTotal, name); out.push(`${name}: ${ks.map(k => `k=${k} answers ${data.map(([x]) => k * x)} misses ${miss(k, data)} total ${total(k, data)}`).join(' | ')}`); };
table('M6 worked (1->2, 3->8)', [[1, 2], [3, 8]], [1, 2, 3, 4], [[1, 5], [0, 2], [1, 1], [2, 4]], [6, 2, 2, 6]);
table('M6 new A (1->3, 3->5)', [[1, 3], [3, 5]], [1, 2, 3], [[2, 2], [1, 1], [0, 4]], [4, 2, 4]);
table('M6 new B (2->5, 3->10)', [[2, 5], [3, 10]], [2, 3, 4], [[1, 4], [1, 1], [3, 2]], [5, 2, 5]);
table('M7 worked (1->3, 2->6)', [[1, 3], [2, 6]], [1, 2, 3, 4], [[2, 4], [1, 2], [0, 0], [1, 2]], [6, 3, 0, 3]);
table('M7 new A (1->2, 3->6)', [[1, 2], [3, 6]], [1, 2, 3, 4], [[1, 3], [0, 0], [1, 3], [2, 6]], [4, 0, 4, 8]);
table('M7 new B (2->8, 3->12)', [[2, 8], [3, 12]], [2, 3, 4, 5], [[4, 6], [2, 3], [0, 0], [2, 3]], [10, 5, 0, 5]);
table('M7 prediction (1->2, 3->9)', [[1, 2], [3, 9]], [1, 2, 3, 4], [[1, 6], [0, 3], [1, 0], [2, 3]], [7, 3, 1, 5]);
assert.equal(3 * 4, 12); assert.equal(2 * 4, 8); assert.equal(4 * 5, 20); assert.equal(5 * 3, 15); // M4 worked 5->15
// M8
const A = x => 2 * x, B = x => 2 * x + (x > 3 ? 1 : 0), C = x => 3 * x, Dd = x => Math.min(3 * x, 9), P = x => x + 4, U = x => 2 * x;
const row = (f, xs) => xs.map(f);
assert.deepEqual(row(A, [1, 2, 3, 4, 5, 6]), [2, 4, 6, 8, 10, 12]); assert.deepEqual(row(B, [1, 2, 3, 4, 5, 6]), [2, 4, 6, 9, 11, 13]);
assert.deepEqual(row(C, [1, 2, 3, 4, 5, 6]), [3, 6, 9, 12, 15, 18]); assert.deepEqual(row(Dd, [1, 2, 3, 4, 5, 6]), [3, 6, 9, 9, 9, 9]);
assert.deepEqual(row(P, [1, 2, 3, 4, 5, 6]), [5, 6, 7, 8, 9, 10]); assert.deepEqual(row(U, [1, 2, 3, 4, 5, 6]), [2, 4, 6, 8, 10, 12]);
assert.deepEqual([1, 2, 3, 4, 5, 6].filter(x => P(x) === U(x)), [4]);
out.push('M8: A/B same on 1..3, differ on 4..6 (8/9, 10/11, 12/13); C/D same on 1..3, differ on 4..6 (12/9, 15/9, 18/9); P/U same only on 4');
// Bridge to the neuron lesson: ranges x in [-3,3], w and b in [-2,2]
const z = 2 * 2 + 3 * 1 + 1; assert.equal(z, 8); assert.equal(Math.max(0, z), 8);
out.push('Neuron bridge: x=(2,3) w=(2,1) b=1 -> z=8, ReLU(8)=8; all inside the slider ranges');
console.log(out.join('\n')); console.log('\nALL CHECKS PASSED');
