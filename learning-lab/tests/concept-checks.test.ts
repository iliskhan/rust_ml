import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { chainSquare, dotProduct, secant, stableSoftmax } from '../src/conceptMath.ts';
import { conceptChecks } from '../src/conceptChecks.ts';
import { getConcept } from '../src/concepts.ts';
import { fmt } from '../src/format.ts';
import { activate, linear, mse } from '../src/math.ts';
import { optionOrder } from '../src/optionOrder.ts';
import { refreshCards } from '../src/refreshCardList.ts';

const check = (id: string) => conceptChecks.find(item => item.id === id)!;
const text = (value: number) => fmt(value, 3).replaceAll('-', '−');

test('twenty checks with unique ids, an existing concept and an explanation for every option', () => {
  assert.equal(conceptChecks.length, 20);
  assert.equal(new Set(conceptChecks.map(item => item.id)).size, 20);
  for (const { id, concept, question, options } of conceptChecks) {
    assert.match(id, /^check\.[a-z-]+\.[a-z\d]+\.v\d+$/);
    assert.ok(getConcept(concept), `${id}: ${concept}`);
    assert.ok(options.length >= 3 && new Set(options.map(option => option.text)).size === options.length, id);
    assert.ok([question, ...options.flatMap(option => [option.text, option.why])].every(part => part.trim()), id);
  }
});

test('no check asks a question of «Быстро вспомнить» with the same numbers', () => {
  const numbers = (question: string) => (question.match(/\d+(?:,\d+)?/g) ?? []).sort().join(' ');
  const questions = [...conceptChecks, ...refreshCards].map(item => numbers(item.question)).filter(Boolean);
  assert.equal(new Set(questions).size, questions.length);
});

test('every option with a number is the result of the calculation or of the mistake that its text names', () => {
  const neuron = (x: number[], w: number[], b: number) => linear([x], [w], [b])[0][0];
  const relu = [-2, 0, 3].map(value => activate(value, 'relu')), { terms, loss } = mse([3, 4], [1, 6]), chain = chainSquare(2, 3);
  const square = (value: number) => value * value, triple = ([a, b, c]: number[]) => `${text(a)}, ${text(b)} и ${text(c)}`;
  const expected: Record<string, (number | string)[]> = {
    'check.dot-product.1.v1': [dotProduct([2, 1], [3, 4]).value, (2 + 1) * (3 + 4), 2 * 1 * 3 * 4, 2 * 4 + 1 * 3],
    'check.dot-product.2.v1': [dotProduct([1, 1], [1, -1]).value, 1 + 1, 1 * -1],
    'check.neuron-sum.1.v1': [neuron([2, -1], [3, 4], 5), 2 * 3 + 5 + (-1 * 4 + 5), 2 * 3 + 4 + 5, neuron([2, -1], [3, 4], 0)],
    'check.neuron-sum.2.v1': [neuron([0, 0], [5, 9], 4), 0, 5 + 9 + 4, 5 + 9],
    'check.function.relu.v1': [triple(relu), triple([2, 0, 3]), triple([-2, 0, 3]), triple([0, 0, 1])],
    'check.loss.mse.v1': [loss, (3 - 1 + 4 - 6) / 2, (Math.abs(3 - 1) + Math.abs(4 - 6)) / 2, terms[0] + terms[1]],
    'check.slope.1.v2': [(10 - 2) / (3 - 1), 10 - 2, '1/4', 10 / (3 - 1)],
    'check.limit.1.v2': [secant(1, 1).derivative, 0, secant(1, .01).slope, secant(1, 1).slope],
    'check.derivative.1.v1': [square(2.1) - square(2), 4 * .1, .1, square(2.1) - square(2) - 4 * .1].map(value => `На ${text(value)}`),
    'check.chain-rule.1.v2': [`В ${chain.derivative} раза`, `В ${chain.localInner + chain.localOuter} раз`, `В ${chain.localOuter} раз`, `В ${chain.localInner} раза`],
    'check.gradient.step.v2': [3 - .1 * 5, 3 + .1 * 5, 3 - 5, 3 - .1],
    'check.probability.1.v1': [3 / (3 + 1 + 1), 3, '1/3', 3 / (3 + 1)],
    'check.expectation.1.v1': [0 / 4 + 4 * 3 / 4, (0 + 4) / 2, 4, 0 * 3 / 4 + 4 / 4],
    'check.attention-mix.1.v1': [2 / 4 + 6 * 3 / 4, (2 + 6) / 2, 2 + 6, 6],
    'check.batches-epochs.1.v1': [12 / 4 * 5, 5, 12 * 5, 12 / 4],
  };
  for (const [id, values] of Object.entries(expected)) assert.deepEqual(check(id).options.slice(0, values.length).map(option => option.text), values.map(value => typeof value === 'number' ? text(value) : value), id);

  const has = (id: string, ...parts: string[]) => { const { question, options } = check(id); for (const part of parts) assert.ok(`${question} ${options[0].text} ${options[0].why}`.includes(part), `${id}: ${part}`); };
  has('check.limit.1.v2', `Получили ${[1, .1].map(step => text(secant(1, step).slope)).join('; ')} и ${text(secant(1, .01).slope)}`);
  has('check.chain-rule.1.v2', `возле числа ${chain.u} меняет своё в ${chain.localOuter} раз`, `вход 2,001 даёт ${text(chainSquare(2.001, 3).y)} вместо ${chain.y}`);
  has('check.gradient.step.v2', '3 − 0,5 = 2,5');
  const next = 1 - 1.5 * 2 * 1;
  has('check.learning-rate.1.v1', `1 − 1,5 · 2 = ${text(next)}`, `Выросла с ${square(1)} до ${square(next)}`);
  assert.deepEqual(stableSoftmax([11, 12, 13]), stableSoftmax([1, 2, 3]));
  const [a, b, c] = stableSoftmax([1, 2, 3]).map(value => fmt(value, 2));
  has('check.softmax.1.v1', `примерно ${a}; ${b} и ${c}`);
  assert.deepEqual([.5, .8].map(threshold => [.2, .55, .9].filter(p => p > threshold).length), [2, 1]);
});

test('a concept page asks its first question between the experiment and the exact notation and shows no explanation before an answer', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  try {
    const { LearningProvider } = await server.ssrLoadModule('/src/learning-context.tsx');
    const { PracticeCloudProvider } = await server.ssrLoadModule('/src/practice/PracticeCloudProvider.tsx');
    const { ConceptLesson } = await server.ssrLoadModule('/src/ConceptLesson.tsx');
    const page = (id: string) => renderToStaticMarkup(h(LearningProvider, null, h(PracticeCloudProvider, null, h(ConceptLesson, { id }))));
    for (const concept of new Set(conceptChecks.map(item => item.concept))) {
      const checks = conceptChecks.filter(item => item.concept === concept), [{ question, options }] = checks, html = page(concept);
      assert.deepEqual(html.match(/Вопрос \d из \d/g), checks.length > 1 ? [`Вопрос 1 из ${checks.length}`] : null, concept);
      const answers = [...optionOrder(options.map(option => option.text)).map(index => options[index].text), 'Пока не знаю'];
      let place = 0;
      for (const part of [html.includes('concept-experiment') ? 'class="concept-experiment"' : 'Попробуйте.', `<legend>${question}</legend>`, ...answers.map(answer => `/>${answer}</label>`), '>Проверить</button>', 'Точная запись']) {
        place = html.indexOf(part, place);
        assert.ok(place > 0, `${concept}: ${part}`);
      }
      for (const { why } of checks.flatMap(item => item.options)) assert.ok(!html.includes(why), `${concept}: ${why}`);
      assert.ok(!html.includes('Следующий вопрос'), concept);
    }
    assert.doesNotMatch(page('vector'), /<fieldset|concept-check/, 'a concept without checks has no empty block');
  } finally { await server.close(); }
});
