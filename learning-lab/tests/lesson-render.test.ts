import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createElement as h, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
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
