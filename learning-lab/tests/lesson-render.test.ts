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

test('charts, scenes and concept pages name and mark up their parts correctly', async t => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  const originalError = console.error;
  // The server renderer warns about effects; browsers do not use this renderer.
  console.error = () => {};
  try {
    await t.test('a chart names both axes in the nominative and its title is not empty', async () => {
      const { Chart } = await server.ssrLoadModule('/src/ui.tsx');
      const html = renderToStaticMarkup(h(Chart, { series: [{ name: 'Потеря', points: [{ x: 0, y: 1 }, { x: 1, y: 0 }] }], xLabel: 'Шаг SGD', yLabel: 'Потери' }));
      const name = 'По вертикали: Потери; по горизонтали: Шаг SGD';
      assert.ok(html.includes(`role="img" aria-label="${name}"`) && html.includes(`<title>${name}</title>`), html.slice(0, 400));
      assert.doesNotMatch(html, /в зависимости от/);
    });
    await t.test('a chart with an empty text shows it instead of the axes until a series has a second point', async () => {
      const { Chart } = await server.ssrLoadModule('/src/ui.tsx');
      const point = { x: 0, y: 1 }, render = (points: object[], emptyText?: string) => renderToStaticMarkup(h(Chart, { series: [{ name: 'Потеря', points }, { name: 'Проверка', points: [] }], xLabel: 'Шаг', yLabel: 'Потери', emptyText }));
      const text = 'Нажмите «100 шагов» — здесь появится кривая.';
      for (const points of [[], [point]]) assert.equal(render(points, text), `<div class="chart"><p class="chart-empty">${text}</p></div>`);
      for (const html of [render([point]), render([point, { x: 1, y: 0 }], text)]) assert.ok(html.includes('<svg') && html.includes('<details') && !html.includes('chart-empty'));
    });
    await t.test('a range without a slider is one number field named by the visible label', async () => {
      const { Range } = await server.ssrLoadModule('/src/ui.tsx');
      const render = (props: object) => renderToStaticMarkup(h(Range, { label: 'Seed', value: 42, min: 0, max: 4294967295, step: 1, onChange() {}, ...props }));
      const html = render({ slider: false });
      assert.doesNotMatch(html, /type="range"|<output|aria-label/);
      assert.equal(html.match(/<label for="([^"]+)">Seed</)![1], html.match(/<input type="number" id="([^"]+)"/)![1]);
      const slider = render({ min: -2, max: 1.5 });
      assert.match(slider, /<input type="number" aria-label="Seed \(точное значение\)"[^]*type="range"/);
      assert.doesNotMatch(slider, /<output/, 'the number field shows the value once');
      assert.deepEqual([...slider.matchAll(/<small aria-hidden="true">([^<]+)</g)].map(match => match[1]), ['−2', '1,5']);
      assert.match(render({ value: .6711409395973155, max: 1, step: .1 }), /<input type="number"[^>]* value="0\.671141"/);
    });
    await t.test('a scene explains clipped and missing points in a quiet note', async () => {
      const { default: Scene3D } = await server.ssrLoadModule('/src/Scene3D.tsx');
      const axis = { label: 'x', min: 0, max: 1 };
      const note = (x: number) => renderToStaticMarkup(h(Scene3D, { title: 'Сцена', description: 'Одна точка.', axes: [axis, axis, axis], points: [{ name: 'A', position: [x, 0, 0] }] }));
      assert.match(note(2), /<p class="scene3d-note">Часть данных выходит за диапазон осей/);
      assert.match(note(NaN), /<p class="scene3d-note">Точки с нечисловыми координатами пропущены/);
      assert.doesNotMatch(note(NaN), /выходит за диапазон/);
      assert.doesNotMatch(note(.5), /выходит за диапазон|пропущены/);
      for (const x of [2, NaN]) assert.doesNotMatch(note(x), /role="status"|aria-live="(polite|assertive)"/);
    });
    await t.test('a scene names its axes X, Y, Z unless it gets shorter real names', async () => {
      const { default: Scene3D } = await server.ssrLoadModule('/src/Scene3D.tsx');
      const axis = { label: 'x', min: 0, max: 1 };
      const names = (axisNames?: [string, string, string]) => {
        const html = renderToStaticMarkup(h(Scene3D, { title: 'Сцена', description: 'Одна точка.', axes: [axis, axis, axis], axisNames, points: [{ name: 'A', position: [0, 0, 0] }] }));
        const texts = (pattern: RegExp) => [...html.matchAll(pattern)].map(match => match[1]);
        return { drawing: texts(/class="scene3d-axis-name">([^<]+)</g), key: texts(/<li><strong>([^<]+)<\/strong>/g), table: texts(/<th scope="col">([^<]+)</g).slice(1, 4), buttons: texts(/<button>([^<]+)</g) };
      };
      const xyz = ['X', 'Y', 'Z'], real: [string, string, string] = ['x₁', 'x₂', 'a'];
      assert.deepEqual(names(), { drawing: xyz, key: xyz, table: xyz, buttons: ['Спереди · X–Z', 'Сверху · X–Y', 'Сбросить вид'] });
      assert.deepEqual(names(real), { drawing: real, key: real, table: real, buttons: ['Спереди · x₁–a', 'Сверху · x₁–x₂', 'Сбросить вид'] });
    });
    await t.test('a concept page does not link to itself, use later ideas or announce numbers', async () => {
      const { LearningProvider } = await server.ssrLoadModule('/src/learning-context.tsx');
      const { PracticeCloudProvider } = await server.ssrLoadModule('/src/practice/PracticeCloudProvider.tsx');
      const { ConceptLesson } = await server.ssrLoadModule('/src/ConceptLesson.tsx');
      const page = (id: string) => renderToStaticMarkup(h(LearningProvider, null, h(PracticeCloudProvider, null, h(ConceptLesson, { id }))));
      const links = (id: string) => [...page(id).matchAll(/title="Разобрать понятие: ([^":]+)/g)].map(match => match[1]);
      assert.ok(!links('logarithm').includes('Логарифм') && links('logarithm').includes('Softmax'), String(links('logarithm')));
      assert.ok(links('exponential').includes('Логарифм'));
      for (const [id, title] of [['expectation', 'Математическое ожидание'], ['variance', 'Дисперсия'], ['entropy', 'Энтропия']]) assert.ok(!links(id).includes(title), id);
      assert.ok(page('slope').includes('Секущая') && !/Касательная|Производная 2x/.test(page('slope')) && page('derivative').includes('Касательная'));
      assert.ok(!page('probability').includes('Var(X)') && page('variance').includes('Var(X)'));
      for (const id of ['gradient', 'learning-rate']) assert.match(page(id), /<span role="status">[^<\d]+<\/span>/, id);
      assert.match(page('gradient'), /Проверить себя: вопросы и код — по желанию<\/summary><\/details>/, 'the practice catalogue is requested only when this part is opened');
    });
  } finally { console.error = originalError; await server.close(); }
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

test('a seed of the boundary lab is typed, not chosen on a slider with four billion values', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  const originalError = console.error;
  console.error = () => {};
  try {
    const { LearningProvider } = await server.ssrLoadModule('/src/learning-context.tsx');
    const { BoundaryPlayground } = await server.ssrLoadModule('/src/BoundaryPlayground.tsx');
    const seeds = renderToStaticMarkup(h(LearningProvider, null, h(BoundaryPlayground))).match(/<input[^>]* max="4294967295"[^>]*>/g) ?? [];
    assert.equal(seeds.length, 4);
    for (const input of seeds) assert.match(input, /type="number"/);
  } finally { console.error = originalError; await server.close(); }
});

test('code practice stays closed until asked', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  const original = globalThis.IntersectionObserver;
  try {
    const { PracticeSection } = await server.ssrLoadModule('/src/practice/PracticeCloudProvider.tsx');
    const render = (props: object) => renderToStaticMarkup(h(PracticeSection, { lessonId: 'neuron', ...props }));
    for (const observer of [undefined, class {}]) {
      globalThis.IntersectionObserver = observer as unknown as typeof IntersectionObserver;
      assert.match(render({}), /Открыть практику/);
      assert.doesNotMatch(render({}), /Загружаем практику/);
    }
    assert.match(render({ defaultOpen: true }), /Загружаем практику/);
  } finally { globalThis.IntersectionObserver = original; await server.close(); }
});
