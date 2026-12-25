import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { lessonRoute, explanationHref, topicChapter, chapterTopic, explanationAnchor, openExplanation, rememberPlace, lastPlace } from '../src/lesson-routing.ts';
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
  assert.equal(explanationAnchor('network', 'unit.network.split'), 'boundary-final-evaluation');
  assert.equal(explanationAnchor('network', 'unit.network.diagnostics'), 'boundary-lesson-diagnostics');
  assert.equal(chapterTopic('neuron', 99), null);
  assert.equal(chapterTopic('word2vec', 0), null);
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
    visit('#optimizers'); start('optimizers', 2)()[1](0);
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
