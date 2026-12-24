import test from 'node:test';
import assert from 'node:assert/strict';
import { concepts } from '../src/concepts.ts';
import { isSearchShortcut, searchConcepts } from '../src/searchConcepts.ts';

test('concept search accepts titles, IDs and Russian case independently of route', () => {
  assert.ok(searchConcepts('  ЛОГАРИФМ  ').some(item => item.id === 'logarithm'));
  assert.ok(searchConcepts('dot-product').some(item => item.id === 'dot-product'));
  assert.deepEqual(searchConcepts(''), concepts);
  assert.deepEqual(searchConcepts('несуществующийтермин123'), []);
});

test('several words must all match and ё/е share the same search', () => {
  assert.ok(searchConcepts('градиент чувствительности').some(item => item.id === 'gradient'));
  assert.deepEqual(searchConcepts('градиент несуществующийтермин123'), []);
  assert.ok(searchConcepts('функция её').some(item => item.id === 'function'));
  assert.deepEqual(searchConcepts('функция её'), searchConcepts('ФУНКЦИЯ ее'));
});

test('word forms, abbreviations and common names put the intended concept first', () => {
  for (const [query, id] of Object.entries({
    матрицы: 'matrix', логарифмы: 'logarithm', вектора: 'vector', функции: 'function', градиента: 'gradient', градиентов: 'gradient',
    MSE: 'loss', BCE: 'loss', 'функция потерь': 'loss', accuracy: 'evaluation', dropout: 'regularization',
    'кросс-энтропия': 'cross-entropy', 'перекрёстная энтропия': 'cross-entropy', 'обратное распространение': 'backpropagation',
    'градиентный спуск': 'learning-rate', 'шаг обучения': 'learning-rate', 'learning rate': 'learning-rate',
  })) assert.equal(searchConcepts(query)[0]?.id, id, query);
});

test('the search shortcut follows the physical K key under a non-Latin layout only', () => {
  const press = (key: string, code: string, keys = {}) => isSearchShortcut({ key, code, ctrlKey: true, metaKey: false, altKey: false, shiftKey: false, ...keys });
  assert.ok(press('k', 'KeyK') && press('K', 'KeyK') && press('л', 'KeyK'));
  assert.ok(press('k', 'KeyN'), 'Colemak: the key that types k');
  assert.ok(press('л', 'KeyK', { ctrlKey: false, metaKey: true }));
  assert.ok(!press('e', 'KeyK'), 'Colemak: the physical K key types e');
  assert.ok(!press('л', 'KeyK', { altKey: true }) && !press('k', 'KeyK', { shiftKey: true }) && !press('k', 'KeyK', { ctrlKey: false }));
});
