import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { concepts, conceptSources, getConcept } from '../src/concepts.ts';
import { curriculum, curriculumGroups, parseRoute, routeSteps, studyRoutes, topicsForRoute } from '../src/curriculum.ts';
import { topicChapter } from '../src/lesson-routing.ts';
import { lessonList } from '../src/lessonList.ts';
import { MAX_CONCEPT_DEPTH } from '../src/learning-navigation.ts';

test('required concepts exist and every advertised page has real content and an attributed source', () => {
  const required = ['function', 'slope', 'limit', 'derivative', 'partial-derivative', 'gradient', 'chain-rule', 'vector', 'matrix', 'dot-product', 'probability', 'exponential', 'logarithm', 'softmax', 'normalization', 'loss', 'cross-entropy', 'learning-rate', 'backpropagation'];
  required.forEach(id => assert.ok(getConcept(id), `Missing ${id}`));
  assert.equal(new Set(concepts.map(c => c.id)).size, concepts.length);
  for (const concept of concepts) {
    for (const field of ['idea', 'example', 'observe', 'formal', 'limits'] as const) {
      assert.ok(concept[field].length > 40, `${concept.id}.${field} is empty or only a stub`);
    }
    assert.ok(conceptSources[concept.source]?.url.startsWith('https://'), `Missing source: ${concept.id}`);
    concept.prerequisites.forEach(id => assert.ok(getConcept(id), `Broken prerequisite ${concept.id} → ${id}`));
  }
});

test('prerequisite graph has no cycles and includes gradient → derivative → function', () => {
  function visit(id: string, ancestors: Set<string>) {
    assert.ok(!ancestors.has(id), `Cycle at ${id}`);
    const next = new Set(ancestors).add(id);
    getConcept(id)!.prerequisites.forEach(prerequisite => visit(prerequisite, next));
  }
  concepts.forEach(concept => visit(concept.id, new Set()));
  assert.ok(getConcept('gradient')!.prerequisites.includes('derivative'));
  assert.ok(getConcept('derivative')!.prerequisites.includes('function'));
  assert.ok(getConcept('derivative')!.prerequisites.includes('limit'));
  const foundations = (id: string): string[] => getConcept(id)!.prerequisites.flatMap(prerequisite => [prerequisite, ...foundations(prerequisite)]);
  assert.ok(!foundations('loss').includes('probability'), 'B09: MSE does not need probability first');
});

test('every prerequisite chain fits the supported return stack', () => {
  function depth(id: string): number {
    return 1 + Math.max(0, ...getConcept(id)!.prerequisites.map(depth));
  }
  for (const concept of concepts) assert.ok(depth(concept.id) <= MAX_CONCEPT_DEPTH, `Unreachable deepest prerequisite of ${concept.id}`);
});

test('a concept page sends the reader only to the foundations that its text uses', () => {
  const depth = (id: string): number => 1 + Math.max(0, ...getConcept(id)!.prerequisites.map(depth));
  const lists = { graph: [], 'markov-chain': ['probability'], 'bellman-equation': ['discounted-return', 'expectation'] };
  for (const [id, list] of Object.entries(lists)) assert.deepEqual(getConcept(id)!.prerequisites, list, id);
  assert.deepEqual(Object.keys(lists).map(depth), [1, 2, 4]);
});

test('rendered experiment references and demo kinds resolve', () => {
  const source = readFileSync(new URL('../src/ConceptLesson.tsx', import.meta.url), 'utf8');
  for (const match of source.matchAll(/concept="([a-z-]+)"/g)) assert.ok(getConcept(match[1]), `Broken concept link ${match[1]}`);
  const demoKinds = new Set([...source.matchAll(/case '([a-z-]+)':/g)].map(match => match[1]));
  concepts.filter(concept => concept.demo).forEach(concept => assert.ok(demoKinds.has(concept.demo!), `Unimplemented demo: ${concept.id}`));
});

test('curriculum destinations are real, every topic has an experiment and routes are nonempty', () => {
  const lessons = new Set(['neuron', 'loss', 'backprop', 'optimizers', 'network', 'architectures', 'word2vec', 'transformer', 'advanced', 'frontiers', 'vae', 'gan', 'diffusion', 'gnn', 'rl']);
  const groups = new Set(curriculumGroups.map(group => group.id));
  assert.equal(new Set(curriculum.map(topic => topic.id)).size, curriculum.length);
  for (const topic of curriculum) {
    assert.ok(groups.has(topic.group));
    assert.ok(topic.summary.length > 40 && topic.example.length > 40 && topic.limit.length > 40, `Thin topic ${topic.id}`);
    topic.concepts.forEach(id => assert.ok(getConcept(id), `${topic.id} links to missing ${id}`));
    if (topic.lesson) assert.ok(lessons.has(topic.lesson), `Unknown lesson ${topic.lesson}`);
    assert.ok(topic.lesson || (topic.concepts.includes(topic.concept!) && getConcept(topic.concept!)!.demo), `No button that opens the experiment of ${topic.id}`);
    assert.doesNotMatch(`${topic.summary} ${topic.example} ${topic.limit}`, /#[a-z]+/, `Raw route id in ${topic.id}`);
    if (topic.chapter) assert.ok(topicChapter(topic.lesson!, topic.chapter) >= 0, `Unknown chapter ${topic.chapter}`);
    if (topic.lesson === 'frontiers' || topic.lesson === 'advanced') assert.ok(topic.chapter, `${topic.id} opens the lesson root`);
  }
  for (const route of studyRoutes) assert.ok(topicsForRoute(route.id).length > 0, `Empty route ${route.id}`);
  for (const group of groups) assert.ok(curriculum.some(topic => topic.group === group), `Empty group ${group}`);
});

test('every concept is on a card or among the prerequisites of a concept on a card', () => {
  const reachable = new Set<string>();
  const visit = (id: string) => { if (!reachable.has(id)) { reachable.add(id); getConcept(id)!.prerequisites.forEach(visit); } };
  curriculum.flatMap(topic => topic.concepts).forEach(visit);
  assert.deepEqual(concepts.map(concept => concept.id).filter(id => !reachable.has(id)), []);
});

test('implemented architecture directions have destinations and sources', () => {
  for (const id of ['text-representations', 'transfer', 'full-transformer', 'gated-ffn', 'vit', 'moe', 'mla', 'online-attention', 'state-space', 'image-denoisers']) {
    const topic = curriculum.find(item => item.id === id);
    assert.equal(topic?.lesson, 'advanced', id);
    assert.ok(topic?.source?.title);
  }
  for (const [id, lesson] of [['residual', 'transformer'], ['autoencoder-vae', 'vae'], ['gan', 'gan'], ['diffusion', 'diffusion'], ['gnn', 'gnn'], ['rl', 'rl']]) {
    const topic = curriculum.find(item => item.id === id);
    assert.equal(topic?.lesson, lesson);
    assert.ok(topic?.source?.title);
  }
});

test('Word2Vec has a direct destination on the training and Transformer routes with honest scope', () => {
  const topic = curriculum.find(item => item.id === 'word2vec');
  assert.ok(topic);
  assert.equal(topic.lesson, 'word2vec');
  for (const route of ['training', 'transformer', 'beyond'] as const) assert.ok(topicsForRoute(route).includes(topic), route);
  assert.equal(topic.source?.url, 'https://arxiv.org/abs/1310.4546');
  assert.match(topic.summary, /CBOW — центр по среднему вектору контекста/);
  assert.match(topic.example, /полный softmax или negative sampling/);
  assert.match(topic.limit, /SGD для всех четырёх сочетаний/);
  assert.match(topic.limit, /Sigmoid-оценки negative sampling не образуют распределение по словарю/);
  assert.match(topic.limit, /потери разных целей нельзя сравнивать напрямую/);
  assert.match(topic.summary, /независимо от предложения/);
});

test('cards open the laboratory named on the button', () => {
  const chapter = (id: string) => { const topic = curriculum.find(item => item.id === id)!; return [topic.lesson, topicChapter(topic.lesson!, topic.chapter ?? null)]; };
  assert.deepEqual(chapter('kan'), ['frontiers', 11]);
  assert.deepEqual(chapter('preference-dpo'), ['frontiers', 5]);
  assert.deepEqual(chapter('architecture-training'), ['frontiers', 12]);
  assert.deepEqual(chapter('residual'), ['transformer', 4]);
  assert.deepEqual(chapter('data-split'), ['network', 0]);
});

test('routes put foundations before the topics that build on them', () => {
  for (const route of studyRoutes) {
    const topics = topicsForRoute(route.id), order = curriculumGroups.flatMap(group => topics.filter(topic => topic.group === group.id).map(topic => topic.id));
    for (const [first, later] of [['neuron-layer', 'preference-dpo'], ['generalization', 'quantization'], ['text-representations', 'attention-transformer'], ['attention-transformer', 'full-transformer'], ['attention-transformer', 'preference-dpo']])
      if (order.includes(first) && order.includes(later)) assert.ok(order.indexOf(first) < order.indexOf(later), `${route.id}: ${first} before ${later}`);
  }
});

test('every route step is an existing topic id', () => {
  const ids = new Set(curriculum.map(topic => topic.id));
  for (const route of studyRoutes) {
    for (const id of [...route.steps, ...route.optional, ...route.before]) assert.ok(ids.has(id), `${route.id}: ${id}`);
    assert.deepEqual(routeSteps(route.id).map(topic => topic.id), route.steps);
  }
});

test('beginner route has nine steps and starts with neuron-layer', () => {
  const steps = routeSteps('beginner');
  assert.equal(steps.length, 9);
  assert.equal(steps[0].id, 'neuron-layer');
  assert.deepEqual(['all', 'beyond'].map(route => routeSteps(parseRoute(route)).length), [0, 0]);
});

test('steps, optional and before do not overlap', () => {
  for (const { id, steps, optional, before } of studyRoutes) {
    const all = [...steps, ...optional, ...before];
    assert.equal(new Set(all).size, all.length, id);
  }
});

test('an ordered route opens every lesson that a later step says it needs', () => {
  const byTitle = (title: string) => lessonList.find(lesson => lesson.title.startsWith(title))!.id;
  for (const { id, steps, before } of studyRoutes) {
    const lessons = (ids: string[]) => ids.map(topic => curriculum.find(item => item.id === topic)!.lesson), known = lessons(before);
    for (const lesson of lessons(steps)) {
      const need = lessonList.find(item => item.id === lesson)?.need ?? '';
      for (const [, title] of need.matchAll(/«([^»]+)»/g)) assert.ok(known.includes(byTitle(title)), `${id}: ${lesson} needs «${title}»`);
      known.push(lesson);
    }
  }
  // The card of this step leads to the backward pass through a residual block.
  const { steps } = studyRoutes.find(route => route.id === 'transformer')!;
  assert.ok(steps.indexOf('automatic-differentiation') < steps.indexOf('residual'));
});

test('an ordered route drops no topic of the route by accident', () => {
  const left = (id: 'beginner' | 'training' | 'transformer') => {
    const { steps, optional, before } = studyRoutes.find(route => route.id === id)!;
    return topicsForRoute(id).map(topic => topic.id).filter(topic => ![...steps, ...optional, ...before].includes(topic));
  };
  assert.deepEqual(left('beginner'), ['numbers-shapes', 'calculus', 'probability-language'], 'the page shows them as the maths on demand');
  assert.deepEqual(left('training'), []);
  assert.deepEqual(left('transformer'), ['normalization-data'], 'it opens the same chapter as the step «residual»');
});

test('a saved route is restored only when it still exists', () => {
  assert.equal(parseRoute('transformer'), 'transformer');
  assert.equal(parseRoute('removed-route'), 'beginner');
  assert.equal(parseRoute(null), 'beginner');
});

test('the tensor concept says that reshape keeps the element order', () => {
  assert.match(getConcept('tensor')!.formal, /reshape сохраняет порядок обхода/);
});
