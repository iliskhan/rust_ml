import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { concepts } from '../src/concepts.ts';
import { curriculum } from '../src/curriculum.ts';
import { lessonList, lessonTitle, missionTitles, projectTitle } from '../src/lessonList.ts';
import { lessonRoute, topicChapter } from '../src/lesson-routing.ts';
import { searchAll } from '../src/searchConcepts.ts';

const first = (query: string) => { const hit = searchAll(query).hits[0]; return hit && (hit.href ?? hit.conceptId); };

const attention = '#transformer?topic=unit.transformer.attention', cnn = '#architectures?topic=unit.architecture.cnn', lstm = '#architectures?topic=unit.architecture.lstm';
const activation = '#neuron?topic=unit.neuron.activation', bpe = '#advanced?topic=unit.advanced.bpe', xor = '#network?topic=unit.network.xor';

/** The 66 queries measured in the study of 2026-12-25: 28 found nothing and 8 put a wrong result first. The first hits here are the engineer's choice. */
const measured: Record<string, string> = {
  'насколько ошиблась сеть': '#loss', ошибка: '#loss', 'как менять настройки': '#optimizers', 'шаг обучения': 'learning-rate', внимание: attention,
  наклон: 'slope', 'скорость обучения': 'learning-rate', переобучение: 'overfitting', нейрон: '#neuron', вес: '#neuron',
  нейросеть: '#network', обучение: xor, свёртка: cnn, свертка: cnn, картинки: cnn, память: lstm,
  'слова в числа': bpe, вероятность: 'probability', softmax: '#advanced?topic=unit.advanced.online-attention', relu: activation, attention,
  'learning rate': 'learning-rate', 'cross entropy': 'cross-entropy', 'cross-entropy': 'cross-entropy', backprop: '#backprop', 'gradient descent': '#optimizers',
  gradient: 'gradient', adam: '#optimizers', embedding: '#word2vec', dropout: 'regularization', 'batch norm': 'normalization',
  transformer: '#transformer', lstm, cnn: '#architectures', rnn: '#architectures', word2vec: '#word2vec', gan: '#gan', vae: '#vae', diffusion: '#diffusion',
  'q-learning': '#rl', lora: '#advanced?topic=unit.advanced.lora', bpe, mse: 'loss', sigmoid: activation, loss: '#loss',
  'chain rule': 'chain-rule', overfitting: 'overfitting', tokenizer: bpe, kl: 'kl-divergence',
  градент: 'gradient', софтмакс: 'softmax', сигмойда: activation, бэкпроп: '#backprop', трансформер: '#transformer', аттеншн: attention,
  ентропия: 'entropy', градиэнт: 'gradient', softmx: '#advanced?topic=unit.advanced.online-attention', uhflbtyn: 'gradient', производня: 'derivative',
  оптимизатор: '#optimizers', адам: '#optimizers', эмбеддинг: '#word2vec', свертки: cnn, граф: '#gnn', награда: '#rl',
};

test('every measured query finds something and the first hit is the expected one', () => {
  assert.equal(Object.keys(measured).length, 66);
  for (const [query, target] of Object.entries(measured)) assert.equal(first(query), target, query);
});

test('every title in the lesson list finds its own page, and a concept keeps its place in the list', () => {
  for (const { id, title } of lessonList) assert.equal(first(title), `#${id}`, title);
  for (const { id, title } of concepts) assert.ok(searchAll(title.split(':')[0]).hits.slice(0, 4).some(hit => hit.conceptId === id), title);
});

test('words that left a visible text still find their page', () => {
  assert.equal(first('discriminator'), 'adversarial-game');
  assert.equal(first('расхождение'), 'kl-divergence');
  for (const query of ['likelihood', 'log likelihood']) assert.deepEqual(searchAll(query).hits.map(hit => hit.conceptId), ['likelihood', 'elbo'], query);
  // Words that name another page do not lead to the missions.
  for (const query of ['собрать итог', 'Собрать итог из частей', 'поменять правило', 'итог']) assert.equal(first(query), '#start', query);
  assert.equal(first('правило'), 'chain-rule');
});

test('the name of every mission and of the project finds «Первые шаги»', () => {
  for (const title of [...Object.values(missionTitles), projectTitle, 'фонарик', 'проект']) assert.equal(first(title), '#start', title);
});

test('a phrase leads to a lesson only as a whole', () => {
  assert.equal(first('градиентный спуск'), '#optimizers');
  assert.equal(first('как менять веса'), '#optimizers');
  assert.equal(first('градиент'), 'gradient');
  assert.equal(first('ошибка сети'), '#loss');
  assert.equal(first('векторы слов'), '#word2vec');
  assert.equal(first('вектор'), 'vector');
});

test('hits are lessons, then chapters, then concepts, at most 12 and each target once', () => {
  const order = ['lesson', 'chapter', 'concept'];
  for (const query of [...Object.keys(measured), 'модель', 'данные', 'о', 'с']) {
    const { hits } = searchAll(query), kinds = hits.map(hit => order.indexOf(hit.kind));
    assert.deepEqual(kinds, [...kinds].sort((a, b) => a - b), query);
    assert.ok(hits.length <= 12, query);
    assert.equal(new Set(hits.map(hit => hit.href ?? hit.conceptId)).size, hits.length, `the same target twice: ${query}`);
  }
  assert.equal(searchAll('вес').hits.length, 12);
});

test('a word from the description of a chapter leads to the chapter, not to its whole lesson', () => {
  assert.equal(first('параметры'), xor);
});

test('every link opens a known page and chapter', () => {
  const queries = [...Object.keys(measured), ...lessonList.map(lesson => lesson.title), ...curriculum.map(topic => topic.title)];
  for (const { href } of queries.flatMap(query => searchAll(query).hits)) {
    if (!href) continue;
    const { lessonId, topicId } = lessonRoute(href);
    assert.ok(lessonList.some(lesson => lesson.id === lessonId), href);
    if (topicId) assert.ok(topicChapter(lessonId, topicId) >= 0, href);
  }
});

test('a short query matches whole words; one that is no word yet matches beginnings', () => {
  const titles = (query: string) => searchAll(query).hits.map(hit => hit.title);
  assert.ok(titles('входной').includes('Масштаб и нормализация') && !titles('вход').includes('Масштаб и нормализация'), '«вход» is not «входной»');
  assert.deepEqual(titles('lora'), ['Transfer learning и LoRA']);
  assert.ok(titles('нейр').includes('Нейрон и слои'));
});

test('the wrong keyboard layout is repaired in both directions', () => {
  assert.equal(first('ytqhjy'), '#neuron');
  assert.equal(searchAll('ytqhjy').corrected, 'нейрон');
  assert.equal(searchAll(',fnx').corrected, 'батч');
  assert.equal(searchAll('Дщкф').corrected, 'lora');
});

test('one wrong letter is repaired in words of five letters or more', () => {
  for (const [query, corrected] of [['градент', 'градиент'], ['градиэнт', 'градиент'], ['ентропия', 'энтропия'], ['softmx', 'softmax'], ['градиеннт', 'градиент'], ['Градент политики', 'градиент политики']])
    assert.equal(searchAll(query).corrected, corrected, query);
  assert.equal(searchAll('градиент').corrected, undefined);
  assert.deepEqual(searchAll('грав'), { hits: [] }, 'four letters: «граф» is not guessed');
});

test('nothing is found for an empty query, for signs alone and for an unknown word', () => {
  for (const query of ['', '  ', '?', '…', 'несуществующийтермин123', 'погода', 'котлета']) assert.deepEqual(searchAll(query), { hits: [] }, query);
  for (const query of ['c++', '[', '\\', 'a|b', '^', '$', '*', '{', '/', '-']) assert.doesNotThrow(() => searchAll(query), query);
});

test('the lesson list has unique ids, keeps each group together and names no lesson by number', () => {
  assert.equal(new Set(lessonList.map(lesson => lesson.id)).size, lessonList.length);
  const groups = lessonList.map(lesson => lesson.group).filter((group, i, all) => group !== all[i - 1]);
  assert.equal(new Set(groups).size, groups.length);
  for (const lesson of lessonList) {
    assert.doesNotMatch(Object.values(lesson).join(' '), /\b\d\d[–-]\d\d\b|[Уу]рок\S*\s\d/, lesson.id);
    assert.equal(!!lesson.level, !!lesson.need && !!lesson.gain, lesson.id);
  }
  assert.equal(lessonTitle('start'), 'Первые шаги');
});

test('pages registered in the app are all in the lesson list', () => {
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  const registry = app.match(/const lessons = \[([\s\S]*?)\n\];/)![1];
  const ids = [...registry.matchAll(/\bid: '([^']+)'/g)].map(match => match[1]);
  assert.ok(ids.length >= 19);
  for (const id of ids) assert.ok(lessonList.some(lesson => lesson.id === id), id);
});
