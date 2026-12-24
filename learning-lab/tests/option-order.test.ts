import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { optionOrder } from '../src/optionOrder.ts';

test('option order is a stable permutation of the original indices', () => {
  for (const options of [['Да'], ['Нет', 'Да'], ['A', 'B', 'C'], ['0', '1', '2', '3']]) {
    const order = optionOrder(options);
    assert.deepEqual([...order].sort(), options.map((_, i) => i));
    assert.deepEqual(optionOrder([...options]), order);
  }
  assert.deepEqual(optionOrder([]), []);
});

test('the correct film answer has no predictable place', () => {
  type Question = { options: string[]; correct: number };
  const root = new URL('../animations/', import.meta.url), questions: Question[] = [];
  const collect = (value: unknown) => {
    if (!value || typeof value !== 'object') return;
    const question = value as Question;
    if (Array.isArray(question.options) && Number.isInteger(question.correct)) questions.push(question);
    Object.values(value).forEach(collect);
  };
  for (const name of readdirSync(root)) {
    const file = new URL(`${name}/fixture.json`, root);
    if (existsSync(file)) collect(JSON.parse(readFileSync(file, 'utf8')));
  }
  assert.ok(questions.length > 100);
  const share = (items: Question[]) => Math.max(...[0, 1, 2].map(place => items.filter(({ options, correct }) => optionOrder(options)[place] === correct).length / items.length));
  assert.ok(share(questions) < .6);
  assert.ok(share(questions.filter(question => question.options.length === 3)) < .5);
});
