import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createElement as h, type ComponentType, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { lessonRoute, explanationHref, conceptFromHash, conceptHref, topicChapter, chapterTopic, explanationAnchor, openExplanation, rememberPlace, lastPlace, lessonParts, networkChapter, placeTitle, reloadHash, updateEntry } from '../src/lesson-routing.ts';
import { practiceChapterIds } from '../src/practice/placement.ts';
import { practiceTopics } from '../src/practice/all-catalog.ts';

test('explanation links preserve the stable topic and every placed chapter resolves exactly', () => {
  for (const [lessonId, chapters] of Object.entries(practiceChapterIds)) {
    chapters.forEach((topicId, index) => {
      assert.deepEqual(lessonRoute(explanationHref(lessonId, topicId)), { lessonId, topicId });
      assert.equal(topicChapter(lessonId, topicId), index, topicId);
      assert.equal(topicChapter(lessonId, chapterTopic(lessonId, index)), index, topicId);
    });
  }
  for (const topic of practiceTopics.filter(topic => topic.lessonId !== 'math')) {
    assert.ok(topicChapter(topic.lessonId, topic.id) >= 0, topic.id);
  }
  assert.equal(topicChapter('advanced', 'unit.advanced.lora'), 3);
  assert.equal(topicChapter('neuron', 'unit.neuron.activation.relu'), 1);
  assert.equal(topicChapter('architectures', 'unit.architecture.cnn-training'), 2);
  assert.equal(topicChapter('architectures', 'unit.architecture.cnn-shift'), 3);
  assert.equal(topicChapter('advanced', 'unrelated'), -1);
  assert.deepEqual(lessonRoute('#advanced'), { lessonId: 'advanced', topicId: null });
  assert.equal(explanationAnchor('backprop', 'unit.backprop.check'), 'backprop-check');
  assert.equal(explanationAnchor('network', 'unit.network.split'), 'boundary-experiment', 'a reader trains before the final check');
  assert.equal(explanationAnchor('network', 'unit.network.diagnostics'), 'boundary-lesson-diagnostics');
  const networkPlaces = [
    ['unit.network.xor', 'network-xor'],
    ['unit.network.split', 'unit.network.boundary', 'boundary-example', 'boundary-experiment'],
    ['unit.network.representations', 'network-representations'],
    ['unit.network.diagnostics', 'boundary-lesson-diagnostics', 'boundary-final-evaluation'],
  ];
  networkPlaces.forEach((places, chapter) => places.forEach(place => assert.equal(networkChapter(place), chapter, place)));
  for (const topic of practiceChapterIds.network) assert.equal(networkChapter(explanationAnchor('network', topic)!), networkChapter(topic), `${topic}: its heading is in the chapter that its address opens`);
  assert.equal(chapterTopic('neuron', 99), null);
  assert.equal(chapterTopic('word2vec', 0), null);
});

test('the parts of a lesson with an outline lead back to the topics of its anchors', () => {
  const source = readFileSync(new URL('../src/Foundations.tsx', import.meta.url), 'utf8');
  for (const [lessonId, parts] of Object.entries(lessonParts)) {
    assert.equal(parts.length, practiceChapterIds[lessonId]!.length, lessonId);
    parts.forEach(({ title, from }, index) => {
      const topic = chapterTopic(lessonId, index)!, anchor = explanationAnchor(lessonId, topic)!, place = (id: string) => source.indexOf(` id="${id}"`);
      assert.ok(source.includes(`label: '${index + 1}. ${title}'`), `${title}: the name of the outline`);
      assert.ok(place(from) > 0 && place(from) <= place(anchor), `${topic}: its address opens ${anchor}, which is in the part that begins at ${from}`);
      assert.ok(!index || place(from) > place(explanationAnchor(lessonId, chapterTopic(lessonId, index - 1))!), `${topic}: after the part before`);
    });
  }
  assert.deepEqual(['optimizers', 'start', 'network'].filter(id => id in lessonParts), [], 'their outline or their chapters are not topics in this order');
});

test('a place is named with its part, and a reload of a bare lesson returns to the stored part', () => {
  const titles = { '#network?topic=unit.network.representations': 'Сеть целиком — Что видит скрытый слой', '#network?topic=unit.network.split': 'Сеть целиком — Граница на своих данных', '#network': 'Сеть целиком: XOR и проверка',
    '#loss?topic=unit.loss.bce': 'Функции потерь — BCE для «да или нет»', '#neuron?topic=unknown': 'Нейрон и слои', '#vae?topic=unit.vae.train': 'VAE: скрытый код' };
  for (const [hash, title] of Object.entries(titles)) { const { lessonId, topicId } = lessonRoute(hash); assert.equal(placeTitle(lessonId, topicId), title, hash); }
  const stored = '#loss?topic=unit.loss.bce';
  assert.equal(reloadHash('#loss', stored), stored);
  assert.equal(reloadHash('#loss?concept=softmax', stored), `${stored}&concept=softmax`, 'the open concept stays');
  for (const [hash, place] of [['#loss?topic=unit.loss.mse', stored], ['#neuron', stored], ['#loss', '#loss'], ['#loss', null], ['', stored]] as const) assert.equal(reloadHash(hash, place), hash, `${hash} after ${place}`);
});

test('the last place keeps the lesson and its chapter, never a service page, and survives a refused storage', () => {
  const values = new Map<string, string>(), known = ['map', 'advanced', 'neuron', 'sources'];
  const storage = { getItem: (key: string) => values.get(key) ?? null, setItem: (key: string, value: string) => { values.set(key, value); } };
  assert.equal(lastPlace(storage, known), null);
  rememberPlace(storage, '#advanced?topic=unit.advanced.lora');
  assert.deepEqual([...values], [['rustml-last-lesson', '#advanced?topic=unit.advanced.lora']]);
  for (const hash of ['', '#map', '#curriculum', '#practice?topic=unit.neuron.affine', '#sources', '#access_token=secret&type=signup']) rememberPlace(storage, hash);
  assert.equal(lastPlace(storage, known), '#advanced?topic=unit.advanced.lora');
  assert.equal(lastPlace(storage, ['neuron']), null, 'a lesson that no longer exists');
  rememberPlace(storage, '#neuron');
  assert.equal(lastPlace(storage, known), '#neuron');
  for (const damaged of ['#sources', 'https://example.com/', '{}', '']) { values.set('rustml-last-lesson', damaged); assert.equal(lastPlace(storage, known), null, damaged); }
  const refused = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('denied'); } };
  rememberPlace(refused, '#neuron');
  assert.equal(lastPlace(refused, known), null);
  rememberPlace(undefined, '#neuron');
  assert.equal(lastPlace(undefined, known), null);
});

test('an address names an open concept next to its lesson and chapter, and the last place forgets the concept', () => {
  assert.equal(conceptHref('loss', undefined, 'softmax'), '#loss?concept=softmax');
  assert.equal(conceptHref('loss', 'unit.loss.bce', 'softmax'), '#loss?topic=unit.loss.bce&concept=softmax');
  for (const topicId of [null, 'unit.loss.bce']) {
    const hash = conceptHref('loss', topicId, 'chain-rule');
    assert.equal(conceptFromHash(hash), 'chain-rule');
    assert.deepEqual(lessonRoute(hash), { lessonId: 'loss', topicId });
  }
  assert.equal(conceptFromHash('#loss?concept=softmax&topic=unit.loss.bce'), 'softmax');
  for (const hash of ['', '#loss', '#concept=softmax', '#loss?topic=concept', '#loss?concept=', '#access_token=secret&concept=softmax']) assert.equal(conceptFromHash(hash), null, hash);
  let stored = '';
  const storage = { getItem: () => stored, setItem: (_key: string, value: string) => { stored = value; } };
  for (const [hash, place] of [['#loss?concept=softmax', '#loss'], ['#loss?topic=unit.loss.bce&concept=softmax', '#loss?topic=unit.loss.bce'], ['#sources?concept=softmax', '#loss?topic=unit.loss.bce']]) {
    rememberPlace(storage, hash);
    assert.equal(stored, place, hash);
  }
  assert.equal(lastPlace(storage, ['loss']), '#loss?topic=unit.loss.bce');
});

// The project has no DOM library, so this drives the two real hooks with the few React functions they call.
const hooks = `
let cells = [], index = 0
export const useState = initial => { const cell = cells[index++] ??= { value: typeof initial === 'function' ? initial() : initial }; return [cell.value, next => { cell.value = typeof next === 'function' ? next(cell.value) : next }] }
export const useRef = value => cells[index++] ??= { current: value }
export const useEffect = (run, deps) => { const cell = cells[index++] ??= {}; if (cell.deps?.every((value, i) => value === deps[i])) return; cell.cleanup?.(); cell.deps = deps; cell.cleanup = run() }
export const useLayoutEffect = () => {}
export const jsxDEV = () => null
export const open = hook => { cells = []; return () => { index = 0; return hook() } }
`;
const providerHooks = `${hooks.replace('useLayoutEffect = () => {}', 'useLayoutEffect = (run, deps) => { layout = true; useEffect(run, deps); layout = false }').replace('jsxDEV = () => null', 'jsxDEV = (type, props) => props')}
export const useReducer = (reduce, start, init) => { const [value, set] = useState(() => init(start)); return [value, action => set(state => reduce(state, action))] }
export const createContext = () => ({})
export let layout = false
`;
type Learning = { navigation: { path: string[] }; openConcept: (id: string, trigger: unknown) => void; back: () => void; jump: (index: number) => void; close: () => void };
test('the address names the open concept: it opens with the page, follows the reader and comes back clean', async () => {
  const page = globalThis as unknown as Record<string, unknown>, names = ['window', 'document', 'requestAnimationFrame', 'HTMLElement', 'HashChangeEvent'];
  const originals = names.map(name => [name, Object.getOwnPropertyDescriptor(page, name)] as const);
  let state: Record<string, unknown> | null = null, hash = '', entries = 0, replays = 0, focused = 0, early = false, arrive = () => {}, later = () => {};
  const visit = (address: string, entry: typeof state = null) => { hash = address; state = entry; };
  const values: Record<string, unknown> = {
    window: {
      location: { get hash() { return hash; } },
      history: { get state() { return state; }, replaceState: (next: typeof state, _title: string, href: string) => { entries++; visit(href, next); } },
      addEventListener: (_type: string, listener: typeof arrive) => { arrive = listener; early = react.layout; }, removeEventListener() {},
      setTimeout: (run: typeof later) => { later = run; return 1; }, clearTimeout: () => { later = () => {}; }, dispatchEvent: () => { replays++; },
    },
    document: { activeElement: null, querySelector: () => ({ focus: () => { focused++; } }) },
    requestAnimationFrame: (run: () => void) => { frame = run; return 1; }, HTMLElement: class {}, HashChangeEvent: Event,
  };
  let frame = () => {}, react: { layout: boolean; open: (hook: () => Learning) => () => Learning };
  const server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false }, ssr: { noExternal: ['react'] },
    plugins: [{ name: 'test-hooks', enforce: 'pre', resolveId: id => id === 'react' || id === 'react/jsx-dev-runtime' ? '\0test-hooks' : undefined, load: id => id === '\0test-hooks' ? providerHooks : undefined }],
  });
  try {
    for (const name of names) Object.defineProperty(page, name, { configurable: true, writable: true, value: values[name] });
    react = await server.ssrLoadModule('react') as typeof react;
    const { open } = react, { LearningProvider } = await server.ssrLoadModule('/src/learning-context.tsx');
    const start = (address: string, entry: typeof state = null): (() => Learning) => { visit(address, entry); const render = open(() => LearningProvider({ children: null }).value); render(); return render; };
    /** Runs one action of the reader and returns the address after it. */
    const after = (learning: () => Learning, act: (value: Learning) => void) => { act(learning()); learning(); return hash; };

    const button = { isConnected: true }, chapter = '#loss?topic=unit.loss.bce';
    let learning = start(chapter, { tab: true });
    assert.equal(after(learning, value => value.openConcept('softmax', button)), `${chapter}&concept=softmax`);
    assert.equal(after(learning, value => value.openConcept('vector', button)), `${chapter}&concept=vector`);
    assert.equal(after(learning, value => value.openConcept('nothing', button)), `${chapter}&concept=vector`);
    assert.equal(after(learning, value => value.openConcept('gradient', button)), `${chapter}&concept=gradient`);
    assert.equal(after(learning, value => value.back()), `${chapter}&concept=vector`);
    assert.equal(after(learning, value => value.jump(0)), `${chapter}&concept=softmax`);
    assert.equal(after(learning, value => value.close()), chapter);
    assert.deepEqual(state, { tab: true }, 'the mark of a chapter tab stays, so Back still does not jump');
    frame();
    assert.deepEqual([focused, replays], [0, 0], 'the button that opened the concept gets the focus');

    learning = start(`${chapter}&concept=softmax`);
    assert.deepEqual([learning().navigation.path, hash], [['softmax'], `${chapter}&concept=softmax`]);
    assert.equal(after(learning, value => value.close()), chapter);
    frame();
    assert.deepEqual([focused, replays], [1, 1], 'the link to the chapter moves to its heading only now');
    learning = start(`${chapter}&concept=softmax`, { tab: true });
    after(learning, value => value.close()); frame();
    assert.deepEqual([focused, replays], [2, 1], 'a reload after a chapter tab does not move');

    entries = 0;
    for (const [address, clean] of [['#loss?concept=nothing', '#loss'], ['#loss?concept=__proto__', '#loss'], ['#access_token=secret&type=signup', '#access_token=secret&type=signup']]) {
      learning = start(address);
      assert.deepEqual([learning().navigation.path, hash], [[], clean], address);
    }
    assert.equal(entries, 2, 'an address without a concept is not rewritten');
    learning = start('');
    assert.equal(after(learning, value => value.openConcept('gradient', button)), '#map?concept=gradient');
    assert.equal(after(learning, value => value.close()), '#map');

    learning = start('#loss'); after(learning, value => value.openConcept('gradient', button));
    visit('#advanced?concept=softmax'); arrive();
    assert.equal(early, true, 'the listener is added before those of the shell and the courses, which change the address');
    assert.deepEqual(learning().navigation.path, [], 'the shell sees a closed dialog when it changes the lesson');
    visit('#advanced?topic=unit.advanced.lora', { tab: true }); later(); learning();
    assert.equal(hash, '#advanced?topic=unit.advanced.lora&concept=softmax', 'a course wrote its open chapter in between');
    assert.deepEqual([learning().navigation.path, state], [['softmax'], { tab: true }]);
    frame = () => {}; after(learning, value => value.close()); frame();
    assert.equal(focused, 3, 'the button in the lesson that was left does not count');
    after(learning, value => value.openConcept('gradient', button));
    visit('#advanced'); arrive();
    assert.deepEqual([learning().navigation.path, hash], [[], '#advanced'], 'Back to an address without a concept closes it');
  } finally {
    for (const [name, descriptor] of originals) if (descriptor) Object.defineProperty(page, name, descriptor); else Reflect.deleteProperty(page, name);
    await server.close();
  }
});

test('the header of a concept is one row: lesson and path, a way back only when there is one, and close', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  const originalWindow = globalThis.window, originalError = console.error;
  // The server renderer warns about effects; browsers do not use this renderer.
  console.error = () => {};
  globalThis.window = { location: { hash: '#loss?concept=softmax' } } as unknown as Window & typeof globalThis;
  try {
    const { LearningProvider } = await server.ssrLoadModule('/src/learning-context.tsx'), { PracticeCloudProvider } = await server.ssrLoadModule('/src/practice/PracticeCloudProvider.tsx'), { KnowledgeExplorer } = await server.ssrLoadModule('/src/KnowledgeExplorer.tsx');
    const html = renderToStaticMarkup(h(LearningProvider, null, h(PracticeCloudProvider, null, h(KnowledgeExplorer, { lessonTitle: 'Функции потерь' }))));
    const header = html.match(/<header class="explorer-header">(.*?)<\/header>/s)![1];
    assert.deepEqual([...header.matchAll(/<button[^>]*>(.*?)<\/button>/g)].map(match => match[1].replace(/<[^>]*aria-hidden="true"[^>]*>[^<]*<\/[^>]*>|<[^>]*>/g, '')), ['Функции потерь', 'Вернуться к уроку']);
    assert.match(header, /<span aria-current="page"[^>]*>Softmax<\/span>/);
    assert.match(html, /<h2 id="concept-heading-softmax" tabindex="-1">Softmax: /);
  } finally { globalThis.window = originalWindow; console.error = originalError; await server.close(); }
});

test('the page works on when the browser refuses to write the history', () => {
  const original = globalThis.window, calls: unknown[][] = [];
  try {
    globalThis.window = { history: { state: { kept: 1 }, replaceState: (...call: unknown[]) => { calls.push(call); throw new Error('SecurityError'); } } } as unknown as Window & typeof globalThis;
    updateEntry({ tab: true }, '#vae'); updateEntry({ place: null });
    assert.deepEqual(calls, [[{ kept: 1, tab: true }, '', '#vae'], [{ kept: 1, place: null }, '', undefined]]);
  } finally { globalThis.window = original; }
  // A direct call outside updateEntry would bring the blank page back.
  const sources = readdirSync(new URL('../src/', import.meta.url)).filter(name => /\.tsx?$/.test(name) && name !== 'lesson-routing.ts');
  for (const name of sources) assert.doesNotMatch(readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8'), /history\.(?:replace|push)State/, name);
});

test('a tab rewrites the address of its lesson without a jump, and a link still moves to the heading', async () => {
  const page = globalThis as unknown as Record<string, unknown>, names = ['window', 'document', 'requestAnimationFrame', 'cancelAnimationFrame', 'HTMLDetailsElement'];
  const originals = names.map(name => [name, Object.getOwnPropertyDescriptor(page, name)] as const);
  let state: Record<string, unknown> | null, hash = '', stored = '', arrive = (_event: { isTrusted: boolean }) => {};
  const visit = (address: string, entry: typeof state = null) => { hash = address; state = entry; };
  const values: Record<string, unknown> = { window: {
    location: { get hash() { return hash; } },
    history: { get state() { return state; }, replaceState: (next: typeof state, _title: string, href: string) => visit(href, next) },
    localStorage: { setItem: (_key: string, value: string) => { stored = value; } },
    addEventListener: (_type: string, listener: typeof arrive) => { arrive = listener; }, removeEventListener() {},
  } };
  const server = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false }, ssr: { noExternal: ['react'] },
    plugins: [{ name: 'test-hooks', enforce: 'pre', resolveId: id => id === 'react' || id === 'react/jsx-dev-runtime' ? '\0test-hooks' : undefined, load: id => id === '\0test-hooks' ? hooks : undefined }],
  });
  try {
    for (const name of names) Object.defineProperty(page, name, { configurable: true, writable: true, value: values[name] });
    const { open } = await server.ssrLoadModule('react'), { useCourseSection, useExplanationAnchor } = await server.ssrLoadModule('/src/useCourseSection.ts');
    type Course = () => readonly [section: number, choose: (next: number) => void, heading: unknown, request: number];
    const start = (lessonId: string, initial = 0): Course => open(() => useCourseSection(lessonId, initial));

    visit('#advanced', { kept: 1 });
    const course = start('advanced');
    course()[1](4);
    assert.equal(hash, '#advanced?topic=unit.advanced.vit');
    assert.deepEqual(state!, { kept: 1, tab: true });
    assert.equal(stored, hash);
    assert.deepEqual([course()[0], course()[3]], [4, 0], 'the tab opens without a move');
    visit('#neuron'); course()[1](6);
    assert.equal(hash, '#neuron', 'a hidden course does not touch the address of another lesson');
    visit('#advanced?topic=unit.advanced.vit', { tab: true }); arrive({ isTrusted: true });
    assert.deepEqual([course()[0], course()[3]], [4, 0], 'Back restores the chapter without a move');
    arrive({ isTrusted: false });
    assert.equal(course()[3], 1, 'openExplanation repeats the event for a link to the open chapter');
    visit('#advanced?topic=unit.advanced.lora'); arrive({ isTrusted: true });
    assert.deepEqual([course()[0], course()[3]], [3, 2], 'a link moves to the heading');
    visit('#neuron'); arrive({ isTrusted: true }); visit('#advanced'); arrive({ isTrusted: true });
    assert.deepEqual([course()[0], course()[3], hash, stored], [3, 2, '#advanced?topic=unit.advanced.lora', '#advanced?topic=unit.advanced.lora'], 'the plain link of the menu shows the last chapter, so the address names it');
    assert.equal(state!.tab, true);

    visit('#advanced?topic=unit.advanced.vit', { tab: true });
    assert.deepEqual([start('advanced')()[0], start('advanced')()[3]], [4, 0], 'reload after a tab');
    visit('#advanced?topic=unit.advanced.vit');
    assert.equal(start('advanced')()[3], 1, 'a pasted link');
    visit('#optimizers'); start('optimizers', 0)()[1](0);
    assert.equal(hash, '#optimizers');

    let focused = '';
    class Details { open = false; parentElement = null; }
    const details = new Details(), summary = { parentElement: details, focus: () => { focused = 'summary'; } };
    const block = { parentElement: null, closest: () => null, querySelector: () => summary, focus: () => { focused = 'block'; }, scrollIntoView() {} };
    Object.assign(page, { HTMLDetailsElement: Details, document: { getElementById: (id: string) => id === 'boundary-lesson-diagnostics' ? block : null }, cancelAnimationFrame() {}, requestAnimationFrame: (run: () => void) => { run(); return 1; } });
    visit('#network?topic=unit.network.diagnostics'); open(useExplanationAnchor)();
    assert.deepEqual([details.open, focused], [true, 'summary'], 'the diagnostics link opens the block that it names');
  } finally {
    for (const [name, descriptor] of originals) if (descriptor) Object.defineProperty(page, name, descriptor); else Reflect.deleteProperty(page, name);
    await server.close();
  }
  // Without this condition Back to a chapter that a tab opened loses the scroll position (seen in a browser).
  assert.match(readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8'), /lessonRoute\(window\.location\.hash\)\.topicId && history\.state\?\.tab !== true/);
});

test('the optimizer lesson opens on SGD, and the address of Adam still opens Adam', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  const originalWindow = globalThis.window, originalError = console.error, location = { hash: '' };
  // The server renderer warns about effects; browsers do not use this renderer.
  console.error = () => {};
  globalThis.window = { location } as unknown as Window & typeof globalThis;
  try {
    const { LearningProvider } = await server.ssrLoadModule('/src/learning-context.tsx'), { PracticeCloudProvider } = await server.ssrLoadModule('/src/practice/PracticeCloudProvider.tsx');
    const { OptimizerLesson } = await server.ssrLoadModule('/src/Experiments.tsx');
    for (const [hash, method, formula] of [['#optimizers', 'sgd', 'θₜ = θₜ₋₁ − ηgₜ'], ['#optimizers?topic=unit.optimizer.adam', 'adam', 'θₜ = θₜ₋₁ − η·m̂ₜ / (√v̂ₜ + 10⁻⁸)']]) {
      location.hash = hash;
      const html = renderToStaticMarkup(h(LearningProvider, null, h(PracticeCloudProvider, null, h(OptimizerLesson))));
      assert.equal(html.match(/<option value="(\w+)" selected="">/)![1], method, hash);
      assert.ok(html.includes(formula), hash);
      assert.ok(html.includes('<p class="lab-now">Сейчас: шаг 0. L: SGD 13,5 · momentum 13,5 · Adam 13,5</p>'));
    }
  } finally { globalThis.window = originalWindow; console.error = originalError; await server.close(); }
});

test('in the CNN and RNN lesson the address and the mode on the screen always agree', async () => {
  type Node = ReactElement<{ children?: unknown; onClick?: () => void; onChapter?: (next: number) => void }>;
  const nodes = (node: unknown): Node[] => Array.isArray(node) ? node.flatMap(nodes) : node && typeof node === 'object' && 'props' in node ? [node as Node, ...nodes((node as Node).props.children)] : [];
  const button = (all: Node[], label: string) => all.find(node => node.type === 'button' && node.props.children === label)!.props.onClick!();
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  const originalWindow = globalThis.window, originalError = console.error;
  // The server renderer warns about effects; browsers do not use this renderer.
  console.error = () => {};
  const location = { hash: '' }, history = { state: null as unknown, replaceState: (state: unknown, _title: string, href: string) => { history.state = state; location.hash = href; } };
  globalThis.window = { location, history, addEventListener() {}, removeEventListener() {} } as unknown as Window & typeof globalThis;
  try {
    const { LearningProvider } = await server.ssrLoadModule('/src/learning-context.tsx'), { PracticeCloudProvider } = await server.ssrLoadModule('/src/practice/PracticeCloudProvider.tsx');
    const { ArchitectureLesson } = await server.ssrLoadModule('/src/ArchitectureLesson.tsx') as { ArchitectureLesson: () => Node };
    /** The server renderer repeats a render that changes its state, so every step gets the tree of the step before. */
    const show = (component: () => Node, ...steps: ((all: Node[]) => void)[]) => renderToStaticMarkup(h(LearningProvider, null, h(PracticeCloudProvider, null, h((() => { const tree = component(); steps.shift()?.(nodes(tree)); return tree; }) as ComponentType))));
    const pressed = (html: string) => [...html.matchAll(/<button aria-pressed="true">(Прямой проход|Обучить [^<]+)</g)].map(match => match[1]);
    const shift = /<details class="panel" open=""><summary>Опыт: сдвиг входа/;
    // `tab` marks an address that the page wrote itself: a reload of it does not count as a link.
    for (const [topic, mode] of [['cnn', 'Прямой проход'], ['cnn-training', 'Обучить фильтр'], ['cnn-shift', 'Прямой проход'], ['rnn', 'Прямой проход'], ['bptt', 'Обучить RNN: BPTT']]) for (const state of [null, { tab: true }]) {
      history.replaceState(state, '', `#architectures?topic=unit.architecture.${topic}`);
      const html = show(ArchitectureLesson);
      assert.deepEqual(pressed(html), [mode], topic);
      assert.equal(shift.test(html), topic === 'cnn-shift', topic);
    }

    history.replaceState(null, '', '#architectures');
    const open = (all: Node[], next: number) => all.find(node => node.props.onChapter)!.props.onChapter!(next);
    let Panel: (props: object) => Node;
    const html = show(ArchitectureLesson, all => { Panel = all.find(node => node.props.onChapter)!.type as typeof Panel; button(all, 'CNN'); }, all => open(all, 2), all => button(all, 'RNN'), all => button(all, 'CNN'));
    assert.equal(location.hash, '#architectures?topic=unit.architecture.cnn-training', 'a return to the family names the mode that it shows');
    assert.deepEqual(pressed(html), ['Обучить фильтр', 'Прямой проход'], 'CNN and the hidden RNN');
    for (const [family, chapter, label, next] of [['cnn', 1, 'Обучить фильтр', 2], ['cnn', 2, 'Прямой проход', 1], ['rnn', 4, 'Обучить RNN: BPTT', 5], ['rnn', 5, 'Прямой проход', 4]] as const) {
      const calls: number[] = [];
      show(() => Panel({ family, chapter, shiftRequest: 0, onChapter: (value: number) => calls.push(value) }), all => button(all, label));
      assert.deepEqual(calls, [next], `${family}: ${label}`);
    }
  } finally { globalThis.window = originalWindow; console.error = originalError; await server.close(); }
});

test('returning to the same explanation explicitly replays navigation; modified clicks stay native', () => {
  const hash = explanationHref('advanced', 'unit.advanced.lora');
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const previousHashChange = Object.getOwnPropertyDescriptor(globalThis, 'HashChangeEvent');
  let navigations = 0, prevented = 0;
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { location: { hash }, dispatchEvent: () => { navigations++; } } });
  Object.defineProperty(globalThis, 'HashChangeEvent', { configurable: true, value: Event });
  try {
    const event = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, currentTarget: { hash } as HTMLAnchorElement, preventDefault: () => { prevented++; } };
    openExplanation(event);
    assert.equal(navigations, 1);
    assert.equal(prevented, 1);
    openExplanation({ ...event, ctrlKey: true });
    assert.equal(navigations, 1);
    assert.equal(prevented, 1);
  } finally {
    if (previousWindow) Object.defineProperty(globalThis, 'window', previousWindow); else Reflect.deleteProperty(globalThis, 'window');
    if (previousHashChange) Object.defineProperty(globalThis, 'HashChangeEvent', previousHashChange); else Reflect.deleteProperty(globalThis, 'HashChangeEvent');
  }
});
