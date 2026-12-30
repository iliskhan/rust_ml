import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createElement as h, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { denoisingTrainingData, evaluateVit, initialArchitectureParameters, moeTrainingData, ssmTrainingData, visionTrainingData } from '../src/architectureTrainingMath.ts';
import { chapterBase, chapterConcepts, chapterOpenings, chapterTraining, placeLink } from '../src/chapterOpenings.ts';
import { getConcept } from '../src/concepts.ts';
import { attentionFixture, memoryComparison, memoryTokens, mlaTrace, tiledAttention } from '../src/efficientSequenceMath.ts';
import { createFlowModel, orthogonalVector } from '../src/flowGeometryMath.ts';
import { MASK_SEQUENCES, MASK_VOCAB, quantizationWeights, quantizeWeights, speculativeKernel } from '../src/inferenceFrontierMath.ts';
import { topicChapter } from '../src/lesson-routing.ts';
import { practiceChapterIds } from '../src/practice/placement.ts';
import { CLIP_PAIRS, JEPA_IMAGES, jepaInitial, jepaTrace, superpositionInitial } from '../src/representationFrontierMath.ts';
import { TINY_PARAMETER_COUNT } from '../src/tinyTransformerMath.ts';
import { activation, adaptationInitial, FFN_DOWN, FFN_GATE, FFN_UP, trainBpe } from '../src/tokenAdaptationMath.ts';
import { EXPERTS, IMAGE_NOISE, imageDenoiserTrace, imagePatches, mixtureExpertsTrace, MOE_INPUT, VISION_IMAGE } from '../src/visionRoutingMath.ts';

const topics = [...practiceChapterIds.advanced!, ...practiceChapterIds.frontiers!];

test('every chapter has an opening, and every opening belongs to a chapter and has four texts without editor notes', () => {
  assert.deepEqual(topics.filter(topic => !chapterOpenings[topic]), [], 'chapters without an opening');
  for (const [topic, opening] of Object.entries(chapterOpenings)) {
    assert.ok(topics.includes(topic), `${topic}: no such chapter`);
    for (const name of ['why', 'example', 'first', 'main'] as const) {
      assert.ok(opening[name]?.trim(), `${topic}: ${name} is empty`);
      assert.doesNotMatch(opening[name], /undefined|\[lab text/, `${topic}: ${name}`);
    }
  }
});

test('a chapter offers existing concepts and lessons; a lab and its training lab lead to each other', () => {
  for (const topic of topics) {
    const concepts = chapterConcepts(topic);
    assert.ok(concepts.every(id => getConcept(id)), topic);
    // The lab about pairs of tokens uses no concept that has a page.
    assert.equal(concepts.length === 0, topic === 'unit.advanced.bpe', topic);
  }
  assert.deepEqual([...Object.keys(chapterBase), ...Object.keys(chapterTraining)].filter(topic => !topics.includes(topic)), []);
  assert.deepEqual(Object.keys(chapterTraining), ['vit', 'moe', 'ssm', 'denoisers'].map(name => `unit.advanced.${name}`));
  for (const [topic, [training]] of Object.entries(chapterTraining)) assert.equal(chapterBase[training][0][0], topic);
  const titles = (file: string) => [...readFileSync(new URL(`../src/${file}.tsx`, import.meta.url), 'utf8').matchAll(/\{ title: '([^']+)', subtitle: /g)].map(match => match[1]);
  const chapters: Record<string, string[]> = { transformer: titles('TransformerCourse'), advanced: titles('AdvancedArchitecturesCourse'), frontiers: titles('FrontierCourse') };
  for (const place of [...Object.values(chapterBase).flat(), ...Object.values(chapterTraining)]) {
    const { href, text } = placeLink(place), [lesson, topic] = href.slice(1).split('?topic=');
    if (!topic) { assert.match(text, /^урок «[^»]+»$/); continue; }
    const index = topicChapter(lesson, topic);
    assert.ok(text.includes(` ${index + 1} «${chapters[lesson][index]}» урока «`), text);
  }
  assert.equal(placeLink(['unit.transformer.cache', 'KV-cache']).text, 'раздел 7 «KV-cache» урока «Transformer по шагам»');
});

test('every number of an example comes from the math of its lab', () => {
  const size = (matrix: readonly (readonly unknown[])[]) => matrix.flat().length;
  const round = (value: number, digits = 3) => Number(value.toFixed(digits)) + 0;
  const patches = imagePatches(VISION_IMAGE);
  const experts = mixtureExpertsTrace(MOE_INPUT, 1), router = experts.routerParameters, expert = experts.expertParameters;
  const { unet, dit } = imageDenoiserTrace(VISION_IMAGE, IMAGE_NOISE, .6);
  const corpus = /«([^»]+)»/.exec(chapterOpenings['unit.advanced.bpe'].example)![1];
  const lora = adaptationInitial(1), cache = mlaTrace(6, 5).cache, attention = attentionFixture(8);
  const feature = superpositionInitial().weights, weights = quantizationWeights(), packed = quantizeWeights(weights, 4, 'tensor', 4, 'symmetric');
  // The picture size and the points per ray are constants of the component, not of the math module.
  const fieldLab = readFileSync(new URL('../src/FlowGeometryLabs.tsx', import.meta.url), 'utf8');
  const side = Number(/const imageSize = (\d+);/.exec(fieldLab)![1]), points = Number(/setSamples\] = useState\((\d+)\)/.exec(fieldLab)![1]);
  const jepa = jepaTrace(jepaInitial(), JEPA_IMAGES[0], 1);
  const vision = visionTrainingData('validation'), untrained = evaluateVit(initialArchitectureParameters('vit'), vision).accuracy;
  const memory = ssmTrainingData('validation')[0], clean = denoisingTrainingData('train')[0].clean;
  const numbers: Record<string, number[]> = {
    'unit.advanced.full-transformer': [TINY_PARAMETER_COUNT],
    'unit.advanced.bpe': [corpus.length, trainBpe(corpus, 3).tokens.length],
    'unit.advanced.swiglu': [-.4, activation(-.4, 'relu'), activation(.7, 'relu'), size(FFN_UP) + size(FFN_GATE) + size(FFN_DOWN), size(FFN_UP) + size(FFN_DOWN)],
    'unit.advanced.lora': [size(lora.w), size(lora.w), size(lora.a) + size(lora.b), size(lora.a), size(lora.b)],
    'unit.advanced.vit': [VISION_IMAGE.length, VISION_IMAGE[0].length, size(VISION_IMAGE), patches.length, patches[2].row, patches[1].column, patches[0].pixels.length],
    'unit.advanced.moe': [EXPERTS.length, expert, router, router, expert, expert, expert, router + EXPERTS.length * expert, router, expert, experts.tokens[0].activeParameters],
    'unit.advanced.mla': [cache.cachedTokens, cache.latentScalars, cache.expandedScalars],
    'unit.advanced.online-attention': [attention.k.length, 3, ...tiledAttention(attention.q, attention.k, attention.v, 3).trace.map(tile => tile.end - tile.start)],
    'unit.advanced.ssm': [.8, .8, .8, .8, memoryComparison(memoryTokens('impulse'), .8, .7, 0)[3].ssd.output[0]],
    'unit.advanced.denoisers': [VISION_IMAGE.length, VISION_IMAGE[0].length, size(VISION_IMAGE), size(unet.encoder4), size(unet.down2), size(unet.bottleneck), size(unet.bottleneck), size(unet.decoder2), size(unet.decoder4), size(dit.prediction), dit.patchPredictions.length],
    'unit.frontier.clip': [CLIP_PAIRS.length, CLIP_PAIRS.length, CLIP_PAIRS.length ** 2, CLIP_PAIRS.length],
    'unit.frontier.flow': [createFlowModel().weights.length],
    'unit.frontier.interpretability': [feature[0].length, feature.length],
    'unit.frontier.egnn': [2, 0, 0, 90, ...orthogonalVector([2, 0, 0], 90, 0)],
    'unit.frontier.neural-fields': [side, side, side * side, points],
    'unit.frontier.dpo': [],
    'unit.frontier.quantization': [size(weights), size(weights) * 32, packed.payloadBits, packed.metadataBits],
    'unit.frontier.speculative': [.5, .4, .4, .5, speculativeKernel([.4, .6], [.5, .5]).acceptance[0]],
    'unit.frontier.long-context': [],
    'unit.frontier.jepa': [JEPA_IMAGES[0].length, JEPA_IMAGES[0].length - 1, jepa.prediction.length],
    'unit.frontier.masked-text': [],
    'unit.frontier.kan': [],
    'unit.frontier.vit-training': [untrained * vision.length, vision.length, untrained * 100],
    'unit.frontier.moe-training': moeTrainingData('validation').filter(({ x }) => Number.isInteger(round(x))).flatMap(({ x, target }) => [x, target]),
    'unit.frontier.ssm-training': [memory.input.length, ...memory.input.map(x => round(x, 2)), round(memory.target, 2)],
    'unit.frontier.denoiser-training': [clean.length, clean.filter(x => x > 0).length, Math.max(...clean), clean.filter(x => x < 0).length, Math.min(...clean)],
  };
  assert.deepEqual(Object.keys(numbers), topics);
  for (const topic of topics) assert.deepEqual(chapterOpenings[topic].example.match(/−?\d+(?:,\d+)?/g) ?? [], numbers[topic].map(value => String(round(value)).replace('.', ',').replace('-', '−')), topic);

  const masked = chapterOpenings['unit.frontier.masked-text'].example, rows = MASK_SEQUENCES.map(row => row.map(token => MASK_VOCAB[token]).join(''));
  assert.deepEqual(masked.match(/[А-Г]{4}/g), rows);
  const hidden = /[А-Г?]*\?[А-Г?]*/.exec(masked)![0], fits = rows.filter(row => [...hidden].every((letter, i) => letter === '?' || letter === row[i]));
  assert.equal(fits.length, 1);
  assert.ok(masked.endsWith(`Подходит только ${fits[0][hidden.indexOf('?')]}.`));
});

test('a chapter shows its opening above the lab, its main idea below it and the name of the next chapter; quoted labels exist in the lab', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  const originalWindow = globalThis.window, originalError = console.error;
  const location = { hash: '' };
  globalThis.window = { location, addEventListener() {}, removeEventListener() {} } as unknown as Window & typeof globalThis;
  // The server renderer warns about effects; browsers do not use this renderer.
  console.error = () => {};
  try {
    const { LearningProvider } = await server.ssrLoadModule('/src/learning-context.tsx');
    const { PracticeCloudProvider } = await server.ssrLoadModule('/src/practice/PracticeCloudProvider.tsx');
    const html = (component: ComponentType) => renderToStaticMarkup(h(LearningProvider, null, h(PracticeCloudProvider, null, h(component))));
    const render = (component: ComponentType) => html(component).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
    let checked = 0;
    for (const [lesson, file] of [['advanced', 'AdvancedArchitecturesCourse'], ['frontiers', 'FrontierCourse']] as const) {
      const source = readFileSync(new URL(`../src/${file}.tsx`, import.meta.url), 'utf8');
      const labs = new Map([...source.matchAll(/const (\w+) = lazy\(\(\) => import\('\.\/(\w+)'\)\.then\(m => \(\{ default: m\.(\w+) \}\)\)\)/g)].map(([, name, module, exported]) => [name, { module, exported }]));
      const chapters = [...source.matchAll(/\{ title: '([^']+)', subtitle: '([^']+)', component: (\w+) \}/g)].map(([, title, subtitle, lab]) => ({ title, subtitle, ...labs.get(lab)! }));
      assert.equal(chapters.length, practiceChapterIds[lesson]!.length, file);
      const Course = (await server.ssrLoadModule(`/src/${file}.tsx`))[file] as ComponentType;
      location.hash = `#${lesson}`;
      const course = html(Course), names = chapters.map((chapter, i) => `${i + 1}. ${chapter.title} — ${chapter.subtitle}`);
      assert.deepEqual([...course.matchAll(/<button[^>]*><strong>(\d+\. [^<]+)<\/strong> <span>([^<]+)/g)].map(match => `${match[1]} — ${match[2]}`), names, 'the buttons keep their order and say what is inside');
      assert.deepEqual([...course.matchAll(/<option value="(\d+)"[^>]*>([^<]+)/g)].map(match => [Number(match[1]), match[2]]), names.map((name, i) => [i, name]));
      const first = lesson === 'advanced' ? 1 : 0;
      assert.ok(course.includes(`>${chapters[first].title}: ${chapters[first].subtitle}</h2>`), `#${lesson} opens ${chapters[first].title}`);
      if (lesson === 'frontiers') {
        const labels = [...course.matchAll(/<optgroup label="([^"]+)"/g)].map(match => match[1]);
        assert.equal(labels.length, 4);
        assert.deepEqual([...course.matchAll(/role="group" aria-labelledby="([^"]+)"><p id="([^"]+)">([^<]+)<\/p><button/g)].map(match => [match[1] === match[2], match[3]]), labels.map(label => [true, label]));
      }
      for (const [index, topic] of practiceChapterIds[lesson]!.entries()) {
        location.hash = `#${lesson}?topic=${topic}`;
        const page = render(Course), chapter = chapters[index], opening = chapterOpenings[topic];
        const parts = [` Опыт ${index + 1} из ${chapters.length} ${chapter.title}: ${chapter.subtitle} `, opening.why, opening.example, opening.first, ...(chapterConcepts(topic).length ? ['Пригодится:'] : []), ...(chapterBase[topic] ?? []).map(place => placeLink(place).text), 'Загружается лаборатория…', opening.main, ...(chapterTraining[topic] ? [placeLink(chapterTraining[topic]).text] : []), 'Открыть практику', ...(chapters[index + 1] ? [` Дальше: ${chapters[index + 1].title} · ${index + 2} из ${chapters.length} →`] : []), ...(index ? [`← ${chapters[index - 1].title} `] : [])];
        const places = parts.map(part => page.indexOf(part));
        assert.ok(places.every((place, i) => place > (places[i - 1] ?? -1)), `${topic}: ${JSON.stringify(parts.map((part, i) => [part.slice(0, 40), places[i]]))}`);
        const labels = [...opening.first.matchAll(/«([^»]+)»/g)].map(match => match[1]);
        const Lab = (await server.ssrLoadModule(`/src/${chapters[index].module}.tsx`))[chapters[index].exported] as ComponentType;
        const text = render(Lab);
        for (const label of labels) { assert.ok(text.includes(label), `${topic}: the lab has no «${label}»`); checked++; }
      }
    }
    assert.ok(checked >= 16, `${checked} labels checked`);
  } finally { globalThis.window = originalWindow; console.error = originalError; await server.close(); }
});
