import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createElement as h, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { createBoundaryExperiment, initialBoundarySettings } from '../src/boundaryExperiment.ts';
import { createLessonRecord } from '../src/boundaryLessonStorage.ts';
import { createNetwork, createOptimizerState } from '../src/math.ts';
import { networkParameterName } from '../src/networkTrace.ts';
import { practiceChapterIds } from '../src/practice/placement.ts';

const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
const modules = new Map([...app.matchAll(/const (\w+) = lazy\(\(\) => import\('\.\/([^']+)'\)\.then\(module => \(\{ default: module\.(\w+) \}\)\)\)/g)].map(([, name, file, exported]) => [name, { file, exported }]));
const lessons = [...app.matchAll(/\{ id: '([^']+)'[^}]*component: (\w+)/g)].map(([, id, component]) => ({ id, module: modules.get(component) })).filter(lesson => lesson.module);

test('every lesson and every chapter renders without a crash, NaN or duplicate ids', async () => {
  assert.ok(lessons.length >= 16, `App.tsx: found ${lessons.length} lazy lessons`);
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  const originalWindow = globalThis.window, originalError = console.error;
  const location = { hash: '', origin: 'http://localhost', pathname: '/', search: '', href: 'http://localhost/' };
  globalThis.window = { location, addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) } as unknown as Window & typeof globalThis;
  // The server renderer warns about effects and title children; browsers do not use this renderer.
  console.error = () => {};
  try {
    const { LearningProvider, LearningActivity } = await server.ssrLoadModule('/src/learning-context.tsx');
    const { PracticeCloudProvider } = await server.ssrLoadModule('/src/practice/PracticeCloudProvider.tsx');
    let pages = 0;
    for (const { id, module } of lessons) {
      const Lesson = (await server.ssrLoadModule(`/src/${module!.file}.tsx`))[module!.exported] as ComponentType;
      for (const topic of [null, ...(practiceChapterIds[id] ?? [])]) {
        location.hash = topic ? `#${id}?topic=${topic}` : `#${id}`;
        const html = renderToStaticMarkup(h(LearningProvider, null, h(PracticeCloudProvider, null, h(LearningActivity, { active: true, children: h(Lesson) }))));
        const text = html.replace(/<[^>]*>/g, ' ');
        assert.ok(text.trim().length > 100, `${location.hash}: almost no text`);
        assert.doesNotMatch(text, /\bNaN\b|\bundefined\b|\[object Object\]/, location.hash);
        // Snapshot tables print exact values on purpose; film tables of the frontier labs must not.
        if (id === 'frontiers') assert.doesNotMatch(html, /<t[dh][^>]*>[^<]*\d[.,]\d{8,}/, `${location.hash}: unrounded number in a table`);
        // A link to one chapter must not also load the first one (the transformer renders one idea block per chapter).
        if (id === 'transformer') assert.equal(html.match(/tc-idea/g)?.length, 1, location.hash);
        const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(match => match[1]);
        assert.deepEqual(ids.filter((value, index) => ids.indexOf(value) !== index), [], `${location.hash}: duplicate ids`);
        pages++;
      }
    }
    assert.ok(pages > 60, `${pages} pages rendered`);
  } finally { globalThis.window = originalWindow; console.error = originalError; await server.close(); }
});

test('Transformer tables name what their rows are, and the VAE says that its model is untrained', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  const originalWindow = globalThis.window, originalError = console.error;
  const location = { hash: '', origin: 'http://localhost', pathname: '/', search: '', href: 'http://localhost/' };
  globalThis.window = { location, addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) } as unknown as Window & typeof globalThis;
  console.error = () => {};
  try {
    const { LearningProvider, LearningActivity } = await server.ssrLoadModule('/src/learning-context.tsx');
    const { PracticeCloudProvider } = await server.ssrLoadModule('/src/practice/PracticeCloudProvider.tsx');
    const render = async (id: string, topics: readonly (string | null)[]) => {
      const module = lessons.find(lesson => lesson.id === id)!.module!;
      const Lesson = (await server.ssrLoadModule(`/src/${module.file}.tsx`))[module.exported] as ComponentType;
      return topics.map(topic => {
        location.hash = topic ? `#${id}?topic=${topic}` : `#${id}`;
        return renderToStaticMarkup(h(LearningProvider, null, h(PracticeCloudProvider, null, h(LearningActivity, { active: true, children: h(Lesson) }))));
      }).join('');
    };
    const transformer = await render('transformer', practiceChapterIds.transformer!);
    const header = (caption: string) => transformer.match(new RegExp(`<caption>${caption}[^<]*</caption><thead><tr><th scope="col">([^<]*)`))?.[1];
    for (const caption of ['Таблица embeddings E', 'Embeddings: строки по ID']) assert.equal(header(caption), 'Токен', caption);
    for (const caption of ['Два способа нормировать', 'Четырёхмерные шаги', 'Внутри FFN', 'Logits → softmax']) assert.equal(header(caption), 'Величина', caption);
    assert.equal(header('X: три позиции'), 'Позиция');
    assert.match(transformer, /<caption>X: три позиции × два признака · можно ввести от −4 до 4</);
    assert.match(await render('vae', [null]), /Модель ещё не обучалась: 0 шагов/);
  } finally { globalThis.window = originalWindow; console.error = originalError; await server.close(); }
});

test('masked-text rows name the visible tokens and the closed table of hidden vectors is not built', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  const originalError = console.error;
  console.error = () => {};
  try {
    const { LearningProvider } = await server.ssrLoadModule('/src/learning-context.tsx');
    const { MaskedTextLab } = await server.ssrLoadModule('/src/InferenceFrontierLabs.tsx');
    const { BoundaryPlayground } = await server.ssrLoadModule('/src/BoundaryPlayground.tsx');
    // Rendered directly: inside a lesson page both are lazy, and the server renderer stops at the loading text.
    const render = (component: ComponentType) => renderToStaticMarkup(h(LearningProvider, null, h(component)));
    const masked = render(MaskedTextLab);
    assert.match(masked, />1 · MASK</); assert.match(masked, />3 · видим В</);
    const map = render(BoundaryPlayground);
    assert.match(map, /Все точки и точные координаты/); assert.doesNotMatch(map, /Векторы приведены целиком/);
  } finally { console.error = originalError; await server.close(); }
});

test('the snapshot card says whether sums are rounded and prints a decimal comma', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  try {
    const { LearningProvider } = await server.ssrLoadModule('/src/learning-context.tsx');
    const { SnapshotAnalysis } = await server.ssrLoadModule('/src/SnapshotAnalysis.tsx');
    const card = (grid: boolean) => renderToStaticMarkup(h(LearningProvider, null, h(SnapshotAnalysis, { snapshot: { kind: 'dot-product', origin: 'Нейрон', detail: 'Проверка', inputs: [.1, 1], weights: [.3, -.4], bias: 0, grid } })));
    assert.match(card(true), /округлены до 10 знаков/);
    assert.match(card(true), /<td>0,03<\/td>/);
    assert.doesNotMatch(card(true), /без округления/);
    assert.match(card(false), /без округления/);
    assert.match(card(false), /<td>-0,4<\/td>/);
  } finally { await server.close(); }
});

test('the network scheme keeps its weights in one keyboard order', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  const originalError = console.error;
  console.error = () => {};
  try {
    const { LearningProvider } = await server.ssrLoadModule('/src/learning-context.tsx');
    const { NetworkFlow3D } = await server.ssrLoadModule('/src/NetworkFlow3D.tsx');
    const html = renderToStaticMarkup(h(LearningProvider, null, h(NetworkFlow3D, { state: createOptimizerState(createNetwork(42)), kind: 'sgd', lr: .1, sample: 0 })));
    assert.deepEqual([...html.matchAll(/aria-label="Вес ([^:]+):/g)].map(match => match[1]), [0, 1, 2, 3, 4, 5, 6, 7, 12, 13, 14, 15].map(networkParameterName));
  } finally { console.error = originalError; await server.close(); }
});

test('the live text of the boundary lesson does not change with every training step', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  const originalWindow = globalThis.window;
  const record = JSON.stringify({ ...createLessonRecord('guest'), mode: 'hidden' });
  globalThis.window = { localStorage: { getItem: () => record, setItem() {} } } as unknown as Window & typeof globalThis;
  try {
    const { LearningProvider } = await server.ssrLoadModule('/src/learning-context.tsx');
    const { BoundaryLessons } = await server.ssrLoadModule('/src/BoundaryLessons.tsx');
    const { params } = createBoundaryExperiment(initialBoundarySettings).optimizer;
    const render = (step: number) => renderToStaticMarkup(h(LearningProvider, null, h(BoundaryLessons, { settings: initialBoundarySettings, step, threshold: .5, probe: [.5, .5], params })));
    const live = (html: string) => html.match(/<p[^>]* role="status"[^>]*>.*?<\/p>/gs) ?? [];
    assert.match(render(10), /Текущий бюджет: 10 \/ 700/);
    assert.ok(live(render(10)).some(text => text.includes('Условия образца')));
    assert.deepEqual(live(render(20)), live(render(10)));
  } finally { globalThis.window = originalWindow; await server.close(); }
});

test('practice waits until it is near the viewport when the browser can tell', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  const original = globalThis.IntersectionObserver;
  try {
    const { PracticeSection } = await server.ssrLoadModule('/src/practice/PracticeCloudProvider.tsx');
    const render = (props: object) => renderToStaticMarkup(h(PracticeSection, { lessonId: 'neuron', ...props }));
    assert.match(render({}), /Загружаем практику/);
    globalThis.IntersectionObserver = class {} as unknown as typeof IntersectionObserver;
    assert.match(render({}), /Открыть практику/);
    assert.doesNotMatch(render({}), /Загружаем практику/);
  } finally { globalThis.IntersectionObserver = original; await server.close(); }
});
