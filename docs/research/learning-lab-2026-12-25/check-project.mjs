// Recomputes every number that the project page «Проект: сколько часов светит фонарик» shows or checks.
// Run here: node check-project.mjs ../../../learning-lab   (the path adds the checks against the record code and optionOrder)
// L1, L4, L5, FIT-1 and FIT-2 are the issues of section 8 in project-plan.md.
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

const sum = list => list.reduce((a, b) => a + b, 0);
const misses = (setting, examples) => examples.map(([input, hours]) => Math.abs(setting * input - hours));
const totalMiss = (setting, examples) => sum(misses(setting, examples));
const uniqueBest = (settings, examples) => {
  const totals = settings.map(s => totalMiss(s, examples)), min = Math.min(...totals);
  assert.equal(totals.filter(t => t === min).length, 1, 'the best setting must be unique');
  return { totals, best: settings[totals.indexOf(min)], min };
};

// ---- Data of the page -------------------------------------------------------
const settings = [1, 2, 3, 4];
// Flashlights 1-4: [batteries, stickers, hours of light].
const train = [[1, 4, 3], [4, 5, 12], [6, 7, 18], [7, 1, 21]];
const byBatteries = train.map(([b, , h]) => [b, h]), byStickers = train.map(([, s, h]) => [s, h]);
const fresh = { batteries: 5, stickers: 2, hours: 15 };           // flashlight 5
// `exact` is the checking flashlight that the rule hits; `hours` are the two records with the same input.
const cards = { A: { input: 2, hours: [5, 7], exact: { n: 5, batteries: 5, hours: 15 } }, B: { input: 3, hours: [7, 11], exact: { n: 8, batteries: 8, hours: 24 } } };

// ---- Step «Пример»: the table ------------------------------------------------
assert.equal(new Set(train.map(([b]) => b)).size, 4, 'no two training flashlights share the number of batteries');
assert.equal(new Set(train.map(([, s]) => s)).size, 4, 'no two training flashlights share the number of stickers');
assert.ok(train.every(row => row.every(n => Number.isInteger(n) && n > 0 && n <= 21)), 'small whole numbers');
// L1: a known record with the input of the two cards would break the tie (see the last block). No training row and no exact
// checking flashlight of EITHER case may have 2 or 3 batteries: a learner can open both cases.
const cardInputs = [cards.A.input, cards.B.input];
for (const input of [...train.map(([b]) => b), fresh.batteries, cards.A.exact.batteries, cards.B.exact.batteries]) assert.ok(!cardInputs.includes(input), `a known record has the card input ${input}`);

// ---- Step «Прогноз и опыт»: both features, every setting ----------------------
const bat = uniqueBest(settings, byBatteries), stick = uniqueBest(settings, byStickers);
assert.deepEqual(bat.totals, [36, 18, 0, 18]);
assert.deepEqual(stick.totals, [39, 30, 33, 48]);
assert.deepEqual([bat.best, bat.min], [3, 0]);          // «лучшая настройка 3, общий промах 0»
assert.deepEqual([stick.best, stick.min], [2, 30]);     // «лучшая настройка 2, общий промах 30»
// A wider search does not rescue the stickers: every setting from 1 to 12 misses by at least 30.
assert.equal(Math.min(...Array.from({ length: 12 }, (_, i) => totalMiss(i + 1, byStickers))), 30);
// Worked line in the outcome: setting 2 with stickers.
assert.deepEqual(byStickers.map(([s]) => 2 * s), [8, 10, 14, 2]);
assert.deepEqual(byStickers.map(([, h]) => h), [3, 12, 18, 21]);
assert.deepEqual(misses(2, byStickers), [5, 2, 4, 19]);
// Explanation 0: setting 3 with batteries hits all four records.
assert.deepEqual(byBatteries.map(([b]) => 3 * b), [3, 12, 18, 21]);
assert.deepEqual(misses(3, byBatteries), [0, 0, 0, 0]);
// Explanation 1: flashlight 3 has the most stickers (7) and 18 hours; flashlight 4 has the fewest (1) and the longest light (21).
assert.equal(Math.max(...train.map(([, s]) => s)), train[2][1]);
assert.equal(Math.min(...train.map(([, s]) => s)), train[3][1]);
assert.equal(Math.max(...train.map(([, , h]) => h)), train[3][2]);
assert.deepEqual([train[2][1], train[2][2], train[3][1], train[3][2]], [7, 18, 1, 21]);
assert.notEqual(bat.min, stick.min);
// FIT-1 (refused fix): with these rows NO sticker setting hits any record, so «В одну» would be an option without a mistake behind it.
assert.deepEqual(settings.map(s => byStickers.filter(([x, y]) => s * x === y).length), [0, 0, 0, 0]);
// The final check separates the two frozen rules: flashlight 5.
const freshBat = bat.best * fresh.batteries, freshStick = stick.best * fresh.stickers;
assert.deepEqual([freshBat, freshStick], [15, 4]);
assert.deepEqual([Math.abs(freshBat - fresh.hours), Math.abs(freshStick - fresh.hours)], [0, 11]);
assert.ok(!train.some(([b, s]) => b === fresh.batteries || s === fresh.stickers), 'flashlight 5 shares no input with a training row');

// ---- Step «Новый случай»: two cards with the same recorded input ---------------
const cardTotal = (answer, hours) => sum(hours.map(h => Math.abs(answer - h)));
const expected = { A: { rule: 6, total: 2, outside: [4, 8, 4] }, B: { rule: 9, total: 4, outside: [6, 12, 6] } };
for (const id of ['A', 'B']) {
  const { input, hours: [low, high], exact } = cards[id], hours = cards[id].hours, rule = bat.best * input, want = expected[id];
  assert.equal(rule, want.rule);
  assert.equal(bat.best * exact.batteries, exact.hours);                      // the exact checking flashlight: 15 = 15, 24 = 24
  assert.ok(!train.some(([b]) => b === exact.batteries), 'the exact checking flashlight has an input that the training rows lack');
  assert.notEqual(low, high);
  for (let answer = 0; answer <= 20; answer++) assert.ok(cardTotal(answer, hours) > 0, 'no answer hits both cards');
  // The tie: every whole answer from the lower record to the higher one has the same total miss.
  for (let answer = low; answer <= high; answer++) assert.equal(cardTotal(answer, hours), want.total, `${id}: answer ${answer}`);
  assert.equal(cardTotal(rule, hours), want.total);
  assert.equal(want.total, high - low);
  const [below, above, worse] = want.outside;
  assert.deepEqual([below, above], [low - 1, high + 1]);
  assert.deepEqual([cardTotal(below, hours), cardTotal(above, hours)], [worse, worse]);
  for (let answer = 0; answer <= 20; answer++) if (answer < low || answer > high) assert.ok(cardTotal(answer, hours) > want.total);
  // Fields: [answer of the rule, total miss of the rule, total miss of the answer `low`, total miss of the answer `high`].
  const right = [rule, want.total, want.total, want.total];
  const signed = sum(hours.map(h => rule - h));                             // misses with their signs cancel
  const oneCard = Math.abs(rule - low);                                      // the miss of one card only
  const added = input + bat.best;                                            // «прибавить 3» instead of «по 3 за каждую»
  assert.equal(signed, 0); assert.equal(oneCard, want.total / 2); assert.notEqual(signed, oneCard);
  for (const wrong of [low, high]) assert.notEqual(wrong, right[0]);
  for (const wrong of [signed, oneCard]) assert.notEqual(wrong, right[1]);
  assert.notEqual(0, right[2]); assert.notEqual(0, right[3]);
  // «Прибавить 3»: in case A it gives 5, the same number as the first card, so that message must name the rule too; in case B it gives 6 and has its own text.
  if (id === 'A') assert.equal(added, low); else { assert.equal(added, 6); assert.ok(added !== low && added !== high && added !== rule); }
  console.log(`case ${id}: rule ${rule}; totals for answers ${low - 1}..${high + 1}:`, Array.from({ length: high - low + 3 }, (_, i) => cardTotal(low - 1 + i, hours)).join(' '), '| right fields', right.join(' '), `| exact № ${exact.n}: ${exact.batteries} × 3 = ${exact.hours}`);
}
// The required case of R05, word for word: recorded input 2, targets 5 and 7; the answers 5, 6 and 7 give the total miss 2.
assert.deepEqual([5, 6, 7].map(answer => cardTotal(answer, [5, 7])), [2, 2, 2]);
assert.deepEqual([4, 8].map(answer => cardTotal(answer, [5, 7])), [4, 4]);
// L1, the mutation that the rule above forbids: one more known record «2 batteries, 6 hours» makes 6 the only best answer.
assert.deepEqual([5, 6, 7].map(answer => cardTotal(answer, [5, 6, 7])), [3, 2, 3]);
// L5: the setting is fitted on the training rows only, so a corrected checking record cannot change it.
assert.equal(uniqueBest(settings, byBatteries).best, 3);

console.log('batteries totals', bat.totals.join(' '), '→ best', bat.best, '| stickers totals', stick.totals.join(' '), '→ best', stick.best);
console.log('flashlight 5: batteries rule', freshBat, 'stickers rule', freshStick, 'recorded', fresh.hours);

if (process.argv[2]) {
  // ---- The order of the options on the page (FIT-2): the right one, index 0 in the data, is not the first radio button and not the longest text.
  const { optionOrder } = await import(pathToFileURL(`${process.argv[2]}/src/optionOrder.ts`).href);
  // Both cases have the same options. None of them names the answer of the rule: the first field asks for it.
  const options = ['Выяснить причину: ошибка в записи, пропущенный признак или другие условия', 'Считать ответ правила единственным лучшим: его общий промах самый маленький', 'Записать, что причина — случайность, и больше ничего не выяснять'], order = optionOrder(options);
  assert.notEqual(order[0], 0, 'the right option is the first on the page');
  assert.ok(options[0].length < Math.max(...options.map(o => o.length)), 'the right option is the longest');
  for (const option of options) assert.doesNotMatch(option, /\d|посередине/);
  console.log(`choice: page order ${order.join(' ')} | lengths ${options.map(o => o.length).join('/')}`);
  const predict = ['С числом батареек', 'С числом наклеек', 'Одинаково'];
  assert.notEqual(optionOrder(predict)[0], 0);
  console.log('prediction: page order', optionOrder(predict).map(i => predict[i]).join(' | '));

  // ---- The record: the published code reads and keeps an entry «p1» ---------------
  const { decode, readFirstSteps, writeMission, missionLabel } = await import(pathToFileURL(`${process.argv[2]}/src/firstStepsRecord.ts`).href);
  const memory = raw => ({ raw, getItem() { return this.raw; }, setItem(_, value) { this.raw = value; } });
  const storage = memory(null);
  for (const event of ['open', 'hint', 'wrong', 'right']) writeMission(storage, 'p1', event === 'open' ? null : 'A', event);
  writeMission(storage, 'p1', 'B', 'right');
  assert.equal(decode(storage.raw).status, 'ok', 'the published decoder accepts the entry p1');
  const p1 = JSON.parse(storage.raw).missions.p1;
  assert.deepEqual([p1.instances.A.result, p1.instances.B.result, missionLabel(p1)], ['hinted', 'alone', 'решено самостоятельно']);
  // An opened project without any case event has no instances: this is what keeps the case closed until the prediction (L4).
  const opened = memory(null); writeMission(opened, 'p1', null, 'open');
  assert.deepEqual(Object.keys(JSON.parse(opened.raw).missions.p1.instances), []);
  assert.equal(missionLabel(JSON.parse(opened.raw).missions.p1), 'открыта');
  assert.equal(missionLabel(undefined), 'не открыта');
  // With blocked storage the record still comes back from the write, so the page works to the end.
  const blocked = writeMission({ getItem() { throw new Error('SecurityError'); }, setItem() { throw new Error('SecurityError'); } }, 'p1', 'A', 'right');
  assert.deepEqual([blocked.status, blocked.record.missions.p1.instances.A.result], ['failed', 'alone']);
  // The published page then writes a mission; the project entry stays as it was.
  writeMission(storage, 'm3', 'A', 'right');
  assert.deepEqual(JSON.parse(storage.raw).missions.p1, p1);
  assert.equal(readFirstSteps(storage).status, 'ok');
  // Any other instance id would make the whole record unreadable for the published page, so the project keeps A and B.
  assert.equal(decode('{"version":1,"missions":{"p1":{"openedAt":1,"instances":{"C":{"contentVersion":1,"hints":0,"attempts":0,"shown":false,"result":null,"at":1}}}}}').status, 'unreadable');
  console.log('record: the published firstStepsRecord.ts reads, labels and keeps missions.p1');
}
console.log('all assertions passed');
