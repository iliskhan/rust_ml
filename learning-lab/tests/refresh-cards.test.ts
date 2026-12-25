import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { conv2d } from '../src/architectures.ts';
import { conceptChecks } from '../src/conceptChecks.ts';
import { fmt } from '../src/format.ts';
import { lessonRoute } from '../src/lesson-routing.ts';
import { lessonList } from '../src/lessonList.ts';
import { activate, bceProbability, linear, mse } from '../src/math.ts';
import { practiceChapterIds } from '../src/practice/placement.ts';
import { optionFeedback } from '../src/optionOrder.ts';
import { refreshCards } from '../src/refreshCardList.ts';
import { attentionTrace, temperatureSoftmax } from '../src/transformerMath.ts';

const card = (id: string) => refreshCards.find(item => item.id === id)!;
const text = (value: number, digits = 3) => fmt(value, digits).replaceAll('-', '−');
const vector = (values: number[]) => `[${values.map(value => text(value)).join('; ')}]`;
const has = (source: string, ...parts: string[]) => { for (const part of parts) assert.ok(source.includes(part), `«${part}» is not in «${source}»`); };
/** Growth of f per unit at x, measured on a tiny step to both sides. */
const slope = (f: (x: number) => number, x: number) => Math.round((f(x + 1e-4) - f(x - 1e-4)) / 2e-4 * 1e6) / 1e6;

test('ten cards with whole content, unique ids and options, and every sign of the legend is in the formula', () => {
  assert.equal(refreshCards.length, 10);
  assert.equal(new Set(refreshCards.map(item => item.id)).size, 10);
  for (const { id, title, question, options, rule, formula, symbols, example, mistake } of refreshCards) {
    assert.ok([title, question, rule, ...formula, example, mistake, ...options.flatMap(option => [option.text, option.why])].every(part => part.trim()), id);
    assert.ok(options.length >= 3 && new Set(options.map(option => option.text)).size === options.length, id);
    const own = formula.join('\n');
    for (const [sign, meaning] of symbols) { assert.ok(meaning, id); for (const part of sign.split(/, (?=\S₂)/)) assert.ok(own.includes(part), `${id}: ${part}`); }
  }
});

test('every link opens a registered lesson, and its topic is a chapter of that lesson', () => {
  for (const { id, href } of refreshCards) {
    const { lessonId, topicId } = lessonRoute(href);
    assert.ok(href.startsWith('#') && lessonList.some(lesson => lesson.id === lessonId), `${id}: ${href}`);
    if (href.includes('?')) assert.ok(topicId && practiceChapterIds[lessonId].includes(topicId), `${id}: ${href}`);
  }
});

test('the numbers of the cards follow from the functions of the lessons', async t => {
  const neuron = (x: number[], w: number[], b: number) => linear([x], [w], [b])[0][0];
  const relu = (values: number[]) => values.map(value => activate(value, 'relu'));
  const crossEntropy = (p: number) => bceProbability(p, 1).loss;
  const softmax = (scores: number[]) => temperatureSoftmax(scores);
  const attention = (q: number[]) => attentionTrace([q], [[2, 0], [0, 3]], [[1, 0], [0, 1]], { scale: false }).output[0];
  const convolve = (row: number[], filter: number[], padding = 0) => conv2d([[row]], [[[filter]]], { stride: 1, padding, dilation: 1 }).output[0].at(padding)!;
  const parabola = (w: number) => (w - 3) ** 2, chain = (x: number) => (3 * x) ** 2;

  await t.test('correct option', () => {
    const approx = (values: number[]) => `≈ ${vector(values)}`;
    const w = 1 - .25 * slope(parabola, 1), more = crossEntropy(.2) / crossEntropy(.8);
    const expected: Record<string, string> = {
      neuron: text(neuron([4, 1], [.5, 2], -3)), activation: vector(relu([-1.5, 0, 2])), mse: text(mse([2, 5, 1, 6], [1, 5, 3, 6]).loss),
      'cross-entropy': `У Б, примерно в ${more.toFixed()} раз`, gradient: `${text(slope(parabola, 1))}, увеличивать w`, sgd: text(w), backprop: text(slope(x => (2 * x + 1) ** 2, 1)),
      softmax: approx(softmax([5, 3])), attention: approx(attention([0, 1])), convolution: vector(convolve([1, 4, 4, 0], [1, -1])),
    };
    for (const item of refreshCards) assert.equal(item.options[0].text, expected[item.id], item.id);
    has(card('cross-entropy').options[0].why, text(crossEntropy(.8)), text(crossEntropy(.2)), `≈ ${text(more, 1)}`);
    has(card('softmax').options[0].why, `e⁵ ≈ ${text(Math.exp(5), 1)}`, `e³ ≈ ${text(Math.exp(3), 1)}`, `сумма ${text(Math.exp(5) + Math.exp(3), 1)}`);
  });

  await t.test('wrong option is the result of the mistake that its text names', () => {
    const wrong: Record<string, string[]> = {
      neuron: [text(neuron([4, 1], [.5, 2], 0)), text(neuron([4, 1], [.5, 2], 3))], activation: [vector([-1.5, 0, 2].map(Math.abs)), vector([-1.5, 0, 2])],
      mse: [text((1 + 0 - 2 + 0) / 4), text(1 + 0 + 4 + 0)], sgd: [text(1 - .25 * 4), text(1 + slope(parabola, 1))], backprop: [text(2 * 3 + 2), text(2 * 3)],
      softmax: [`≈ ${vector([5 / 8, 3 / 8])}`, `≈ ${vector(softmax([5, 0]))}`], attention: [`≈ ${vector(attention([1, 0]))}`, vector([0, 1])],
      convolution: [vector(convolve([1, 4, 4, 0], [-1, 1])), vector(convolve([1, 4, 4, 0, 0], [1, -1]))],
    };
    for (const [id, options] of Object.entries(wrong)) assert.deepEqual(card(id).options.slice(1).map(option => option.text), options, id);
  });

  await t.test('example and typical mistake', () => {
    has(card('neuron').example, `= ${text(neuron([3, 2], [1, -.5], 2))}.`); has(card('neuron').mistake, `получится ${text(neuron([3, 2], [1, -.5], 0))}, а не ${text(neuron([3, 2], [1, -.5], 2))}`);
    has(card('activation').example, `ReLU(3) = ${relu([3])}`, `ReLU(−2) = ${relu([-2])}`, `σ(0) = ${text(activate(0, 'sigmoid'))}`);
    const { terms, loss } = mse([4, 6], [1, 5]);
    assert.deepEqual([terms, loss, (9 + 1) / 2], [[9, 1], 5, 5]);
    has(card('mse').example, '[4; 6]', '[1; 5]', 'квадраты 9 и 1, среднее 5.');
    for (const p of [.9, .5, .1]) has(card('cross-entropy').example, `p = ${text(p)} → L ≈ ${text(crossEntropy(p))}.`);
    assert.equal(slope(parabola, 5), 4);
    has(card('gradient').example, '= 4.', `L(5) = ${text(parabola(5))}`, `L(5,1) = ${text(parabola(5.1))}`);
    has(card('sgd').example, `5 − 0,1·4 = ${text(5 - .1 * slope(parabola, 5))}`, `с ${text(parabola(5))} до ${text(parabola(4.6))}`);
    assert.deepEqual([5 - 1 * slope(parabola, 5), parabola(1)], [1, 4]);
    assert.deepEqual([chain(3), slope(chain, 3), 2 * 9 * 3, text(chain(3.01), 2)], [81, 54, 54, '81,54']);
    has(card('backprop').example, 'x = 3: q = 9, L = 81', '(2·9)·3 = 54', 'x = 3,01 потеря ≈ 81,54');
    has(card('softmax').example, `e² ≈ ${text(Math.exp(2))}`, text(Math.exp(2) + 1), vector(softmax([2, 0]))); has(card('softmax').mistake, `отрицательная «вероятность» ${text(-1 / (-1 + 3))}`);
    has(card('attention').example, `Веса ≈ ${vector(softmax([2, 0]))}. Выход ≈ ${vector(attention([1, 0]))}`);
    has(card('convolution').example, `Выход ${vector(convolve([2, 2, 5, 5], [1, -1]))}`);
  });
});

test('the feedback judges only an own answer and never shows the right option after a miss', () => {
  for (const { id, options } of [...refreshCards, ...conceptChecks]) {
    assert.deepEqual(optionFeedback(options, 0), { correct: true, text: `Верно. ${options[0].why}` });
    assert.deepEqual(optionFeedback(options, -1), { correct: null, text: `Хорошо. Посмотрим вместе. ${options[0].why}` });
    const answer = new RegExp(`(?<![\\d,])${options[0].text.replace(/[[\]]/g, '\\$&')}(?![\\d,])`);
    assert.match(options[0].text, answer);
    options.forEach(({ why }, choice) => {
      if (!choice) return;
      const { correct, text } = optionFeedback(options, choice);
      assert.deepEqual([correct, text], [false, `Не совпало. ${why}`]);
      assert.doesNotMatch(text, answer, id);
    });
  }
});

// No DOM in these tests: a double click was seen in a browser.
test('a second press on a judged option is not a second answer', () => {
  assert.match(readFileSync(new URL('../src/CheckQuestion.tsx', import.meta.url), 'utf8'), /if \(choice === null \|\| feedback\) return;/);
});

test('an unanswered card holds the question and nothing of the rule, so there is something to recall', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  try {
    const { RefreshCards } = await server.ssrLoadModule('/src/RefreshCards.tsx');
    const html = renderToStaticMarkup(h(RefreshCards));
    assert.equal(html.match(/<details/g)?.length, 10);
    assert.equal(html.match(/>Пока не знаю<\/label><\/fieldset>/g)?.length, 10, '«Пока не знаю» is the last option');
    assert.doesNotMatch(html, /<dl|<a |class="formula"/);
    for (const { id, title, question, options, rule, formula, example, mistake } of refreshCards) {
      const shown = (part: string) => html.includes(renderToStaticMarkup(h('i', null, part)).slice(3, -4));
      assert.ok([title, question, ...options.map(option => option.text)].every(shown), id);
      // The question of the gradient card gives the loss itself.
      assert.deepEqual([rule, ...formula, example, mistake, ...options.map(option => option.why)].filter(part => shown(part) && !question.includes(part)), [], id);
    }
  } finally { await server.close(); }
});
