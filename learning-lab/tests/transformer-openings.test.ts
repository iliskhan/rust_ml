import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { fmt, fmtVector } from '../src/format.ts';
import { topicChapter } from '../src/lesson-routing.ts';
import { practiceChapterIds } from '../src/practice/placement.ts';
import {
  attentionTrace, HEAD_INPUT, groupedAttention, rope, sampleToken, SMALL_INPUT, TOY_EMBEDDINGS, TOY_VOCAB,
} from '../src/transformerMath.ts';
import { transformerOpenings } from '../src/transformerOpenings.ts';

// Written texts use the minus sign, computed numbers a hyphen.
const vector = (values: number[], digits?: number) => fmtVector(values, digits).replaceAll('-', '−');
const topics = practiceChapterIds.transformer!;
const example = (name: string) => transformerOpenings[`unit.transformer.${name}`].example;
const has = (name: string, ...parts: string[]) => { for (const part of parts) assert.ok(example(name).includes(part), `${name}: «${part}» is not in «${example(name)}»`); };

test('every Transformer chapter has an opening with an example and a main idea', () => {
  assert.deepEqual(Object.keys(transformerOpenings), topics);
  for (const topic of topics) for (const name of ['why', 'example', 'main'] as const) {
    assert.ok(transformerOpenings[topic][name].trim(), `${topic}: ${name} is empty`);
    assert.doesNotMatch(transformerOpenings[topic][name], /undefined|\d\.\d|-\d/, `${topic}: ${name}`);
  }
});

test('the numbers of the examples are those of the course model', () => {
  const cat = TOY_VOCAB.indexOf('кот'), sleeps = TOY_VOCAB.indexOf('спит'), eats = TOY_VOCAB.indexOf('ест');
  assert.ok(transformerOpenings['unit.transformer.tokens'].why.includes(`у «кот» номер ${cat}, у «ест» — ${eats}, а «ест» не втрое`));
  assert.equal(eats / cat, 3);
  has('tokens', `номер ${cat}. В начале опыта строка ${cat} таблицы — ${vector(TOY_EMBEDDINGS[cat])}`, `номер ${sleeps}, строка ${sleeps} — ${vector(TOY_EMBEDDINGS[sleeps])}`,
    `2 × ${TOY_EMBEDDINGS[0].length} = ${[cat, sleeps].flatMap(id => TOY_EMBEDDINGS[id]).length} числа`);

  has('attention', `0,75 × 8 + 0,25 × 4 = ${fmt(.75 * 8 + .25 * 4)}`);

  const heads = groupedAttention(HEAD_INPUT, 4), width = heads.heads[0].output[0].length;
  assert.equal(width, 2);
  has('heads', `Здесь ${heads.heads.length} головы`, `${heads.heads.length} × ${width} = ${heads.concatenated[0].length} чисел`, 'из восьми чисел четыре');
  assert.deepEqual([heads.concatenated[0].length, heads.output[0].length, HEAD_INPUT[0].length], [8, 4, 4]);

  const degrees = (radians: number) => fmt(radians * 180 / Math.PI, 1), turned = rope([1, 0], 2);
  has('positions', `${degrees(1)}°`, `${degrees(2)}°`, vector(turned, 2));

  const input = [1, 2], answer = [.5, -.5];
  has('block', `${vector(input)}. Сеть ответила ${vector(answer)}`, `[1 + 0,5; 2 − 0,5] = ${vector(input.map((x, i) => x + answer[i]))}`);

  const links = (causal: boolean) => attentionTrace(SMALL_INPUT, SMALL_INPUT, SMALL_INPUT, { causal }).weights.map(row => row.filter(weight => weight > 0).length);
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
  has('families', `${links(false).length} × ${links(false)[0]} = ${sum(links(false))} связей`, `${links(true).join(' + ')} = ${sum(links(true))} связей`);

  const steps = Array.from({ length: 6 }, (_, i) => i + 1);
  has('cache', `Напишем ${steps.length} слов`, `${steps.join(' + ')} = ${sum(steps)} пара`, `только ${steps.length}`);

  const words = ['спит', 'ест', 'бежит'], chances = [.5, .3, .2];
  has('generation', `«спит» ${fmt(chances[0])}, «ест» — ${fmt(chances[1])}, «бежит» — ${fmt(chances[2])}`, `от ${fmt(chances[0])} до ${fmt(chances[0] + chances[1])}`, `число 0,6 попало в участок «${words[sampleToken(chances, .6)]}»`);
});

test('a chapter shows the opening, the film, the lead of the lab, the main idea, the practice and the named next chapter in this order', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  const originalWindow = globalThis.window, originalError = console.error;
  const location = { hash: '' };
  globalThis.window = { location, addEventListener() {}, removeEventListener() {} } as unknown as Window & typeof globalThis;
  // The server renderer warns about effects; browsers do not use this renderer.
  console.error = () => {};
  const full = 'unit.advanced.full-transformer';
  assert.equal(topicChapter('advanced', full), 0);
  try {
    const { LearningProvider } = await server.ssrLoadModule('/src/learning-context.tsx');
    const { PracticeCloudProvider } = await server.ssrLoadModule('/src/practice/PracticeCloudProvider.tsx');
    const { TransformerCourse } = await server.ssrLoadModule('/src/TransformerCourse.tsx');
    for (const [i, topic] of topics.entries()) {
      location.hash = `#transformer?topic=${topic}`;
      const page = renderToStaticMarkup(h(LearningProvider, null, h(PracticeCloudProvider, null, h(TransformerCourse)))), opening = transformerOpenings[topic];
      // The film asks a question, and the lead of the lab can answer it.
      const parts = ['</h2>', opening.why, opening.example, 'lesson-animation-chapters', 'tc-idea', 'tc-prompt', opening.main, 'Открыть практику', i < 7 ? 'class="primary">Дальше: ' : '←\u00a0KV-cache'];
      const places = parts.map(part => page.indexOf(part));
      assert.ok(places.every((place, i) => place > (places[i - 1] ?? -1)), `${topic}: ${JSON.stringify(parts.map((part, i) => [part.slice(0, 40), places[i]]))}`);
      assert.ok(page.includes(`Глава ${i + 1} из 8<`), topic);
      // On this page a part of the lesson is «глава»; «раздел» is a page of the menu, and its link stands outside the course.
      assert.doesNotMatch(page, /[Рр]аздел(?:[аеуы]|ом|ов|ам|ами|ах)?(?![а-яё])/, topic);
      const links = [...page.matchAll(/href="(#advanced[^"]*)"/g)].map(match => match[1]);
      // Chapter 1 sends to the BPE experiment and chapter 5 to SwiGLU; the sources fold of every chapter names the whole Transformer.
      const exact = [full, ...i === 0 ? ['unit.advanced.bpe'] : [], ...i === 4 ? ['unit.advanced.swiglu'] : []];
      assert.deepEqual([...new Set(links)].sort(), exact.map(id => `#advanced?topic=${id}`).sort(), topic);
      for (const id of exact) assert.ok(topicChapter('advanced', id) >= 0, id);
    }
  } finally { globalThis.window = originalWindow; console.error = originalError; await server.close(); }
});
