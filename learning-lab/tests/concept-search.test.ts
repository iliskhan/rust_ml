import test from 'node:test';
import assert from 'node:assert/strict';
import { concepts } from '../src/concepts.ts';
import { lessonList } from '../src/lessonList.ts';
import { contents, isSearchShortcut, searchAll, searchEntries, searchEntry } from '../src/searchConcepts.ts';

/** The concepts that the search dialog shows for a query. */
const searchConcepts = (query: string) => { const { hits, near } = searchAll(query); return near ? [] : hits.filter(hit => hit.kind === 'concept'); };

test('concept search accepts titles, IDs and Russian case independently of route', () => {
  assert.ok(searchConcepts('  ЛОГАРИФМ  ').some(item => item.id === 'logarithm'));
  assert.ok(searchConcepts('dot-product').some(item => item.id === 'dot-product'));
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
    слой: 'matrix', слои: 'matrix', слоя: 'matrix', слоёв: 'matrix', производных: 'derivative', софтмакс: 'softmax', лосс: 'loss', батч: 'batches-epochs',
    тест: 'train-validation-test', валидация: 'train-validation-test', lr: 'learning-rate', f1: 'evaluation', бэкпроп: 'backpropagation', матожидание: 'expectation',
    'нормальное распределение': 'gaussian', 'стандартное отклонение': 'variance',
    'обратный ход': 'backpropagation', репараметризация: 'reparameterization', 'трюк репараметризации': 'reparameterization', shape: 'tensor', размерность: 'tensor',
    'цепь Маркова': 'markov-chain', 'марковская цепь': 'markov-chain', дисконтирование: 'discounted-return',
    'насколько ошиблась сеть': 'loss', 'как менять настройки': 'learning-rate', 'что такое градиент': 'gradient',
  })) assert.equal(searchConcepts(query)[0]?.id, id, query);
});

test('punctuation around a word is ignored and mathematical signs are kept', () => {
  for (const query of ['Градиент,', '«градиент».', '(градиент)', 'градиент?']) assert.equal(searchConcepts(query)[0]?.id, 'gradient', query);
  assert.ok(searchConcepts('∇L').some(item => item.id === 'gradient'));
  assert.ok(searchConcepts('∇L').length < 10 && searchConcepts('∂L').length < 10);
  assert.ok(searchConcepts('E[X]').some(item => item.id === 'expectation'));
  // Signs with a meaning in regular expressions are plain text here.
  for (const query of ['c++', '[', '\\', 'a|b', '^', '$', '*', '{', '/', '-']) assert.doesNotThrow(() => searchConcepts(query), query);
});

test('a query matches from the start of a word, so a short one does not find unrelated words', () => {
  assert.equal(searchConcepts('exp')[0].id, 'exponential');
  assert.equal(searchConcepts('log')[0].id, 'logarithm');
  assert.equal(searchConcepts('предел')[0].id, 'limit');
  assert.ok(searchConcepts('предел').length < 10, 'not «определение» or «распределение»');
  assert.equal(searchConcepts('градиен')[0].id, 'gradient', 'an unfinished word');
  // The words of the VAE and GAN lessons.
  for (const [query, id] of [['ELBO', 'elbo'], ['энкодер', 'elbo'], ['декодер', 'elbo'], ['генератор', 'adversarial-game'], ['дискриминатор', 'adversarial-game']]) assert.ok(searchConcepts(query).some(item => item.id === id), query);
});

test('the same search works for other entries: an earlier field ranks higher', () => {
  const lessons = [
    searchEntry('vae', ['VAE: скрытый код', '', 'Распределение и внимание к деталям']),
    searchEntry('transformer', ['Transformer по шагам', 'трансформер attention', 'От токенов к вниманию']),
    searchEntry('gan', ['GAN: игра двух сетей', '', 'Генератор и различитель']),
  ];
  assert.deepEqual(searchEntries('Трансформеры', lessons), ['transformer']);
  assert.deepEqual(searchEntries('внимание', lessons), ['vae', 'transformer']);
  assert.deepEqual(searchEntries('токены attention', lessons), ['transformer']);
  assert.deepEqual(searchEntries(' ', lessons), ['vae', 'transformer', 'gan']);
});

test('one search finds lessons, chapters and concepts', () => {
  assert.deepEqual(searchAll('Свежие идеи').hits[0], { kind: 'lesson', id: 'frontiers', title: 'Свежие идеи: 16 отдельных опытов', href: '#frontiers', note: 'CLIP, flow matching, EGNN, DPO, JEPA, KAN и обучение архитектур' });
  const lora = searchAll('LoRA').hits[0];
  assert.deepEqual([lora.kind, lora.href, lora.note], ['chapter', '#advanced?topic=unit.advanced.lora', 'Опыт урока «Вокруг Transformer: 10 опытов»']);
  assert.equal(searchAll('CNN').hits.find(hit => hit.kind === 'chapter')!.note.slice(0, 11), 'Глава урока');
  const slope = searchAll('наклон').hits[0];
  assert.deepEqual([slope.kind, slope.conceptId, slope.title, slope.href], ['concept', 'slope', 'Наклон', undefined]);
});

test('everyday questions and other names lead to their place', () => {
  const first = (query: string) => { const [hit] = searchAll(query).hits; return hit?.href ?? hit?.conceptId; };
  for (const [query, target] of Object.entries({
    оверфиттинг: 'overfitting', дообучение: '#advanced?topic=unit.advanced.lora', chatgpt: '#transformer', gpt: '#transformer', 'как работает ChatGPT': '#transformer',
    диффузия: '#diffusion', импульс: '#optimizers', лора: '#advanced?topic=unit.advanced.lora', квантование: '#frontiers?topic=unit.frontier.quantization', кэш: '#transformer?topic=unit.transformer.cache',
    'функция активации': '#neuron?topic=unit.neuron.activation', 'рекуррентная сеть': '#architectures?topic=unit.architecture.rnn', 'генерация текста': '#transformer?topic=unit.transformer.generation',
    'почему сеть ошибается': '#loss', 'с чего начать': '#start', 'С чего мне начать?': '#start',
  })) { assert.equal(first(query), target, query); assert.equal(searchAll(query).near, undefined, query); }
});

test('without a full match the search gives at most five places with the most words and says so', () => {
  const near = (query: string) => { const { hits, near } = searchAll(query); assert.ok(near && hits.length <= 5, query); return hits.map(hit => hit.id); };
  assert.equal(near('почему градиент взрывается')[0], 'gradient', 'a name goes before a description');
  assert.deepEqual(near('зачем нужен bias в нейроне'), ['neuron'], 'two words go before one');
  assert.deepEqual(near('галлюцинации chatgpt'), ['transformer']);
  assert.equal(near('почему градент взрывается')[0], 'gradient', 'the repaired word counts');
  const kinds = searchAll('как сеть запоминает прошлые слова').hits.map(hit => ['lesson', 'chapter', 'concept'].indexOf(hit.kind));
  assert.deepEqual(kinds, [...kinds].sort(), 'the order of the dialog, so Enter opens the first one');
  for (const query of ['галлюцинации', 'погода в москве', 'не от котлет', 'как работает']) assert.deepEqual(searchAll(query), { hits: [] }, query);
});

test('before a query the lesson list comes first and the concepts below', () => {
  assert.deepEqual(contents.map(hit => hit.id), [...lessonList, ...concepts].map(item => item.id));
});

test('the search shortcut follows the physical K key under a non-Latin layout only', () => {
  const press = (key: string, code: string, keys = {}) => isSearchShortcut({ key, code, ctrlKey: true, metaKey: false, altKey: false, shiftKey: false, ...keys });
  assert.ok(press('k', 'KeyK') && press('K', 'KeyK') && press('л', 'KeyK'));
  assert.ok(press('k', 'KeyN'), 'Colemak: the key that types k');
  assert.ok(press('л', 'KeyK', { ctrlKey: false, metaKey: true }));
  assert.ok(!press('e', 'KeyK'), 'Colemak: the physical K key types e');
  assert.ok(!press('л', 'KeyK', { altKey: true }) && !press('k', 'KeyK', { shiftKey: true }) && !press('k', 'KeyK', { ctrlKey: false }));
});
