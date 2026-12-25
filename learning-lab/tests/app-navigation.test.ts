import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

test('narrow screens get a button that controls the lesson links instead of a list that navigates on input', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  const original = globalThis.window;
  globalThis.window = { location: { hash: '#loss', pathname: '/', search: '' } } as unknown as Window & typeof globalThis;
  try {
    const { App } = await server.ssrLoadModule('/src/App.tsx');
    const sidebar = renderToStaticMarkup(createElement(App)).match(/<aside.*?<\/aside>/s)![0];
    assert.doesNotMatch(sidebar, /<select/);
    assert.match(sidebar, /<button type="button" class="mobile-lesson-nav" aria-expanded="false" aria-controls="lesson-nav">Разделы: Функции потерь.*<\/button><nav id="lesson-nav" class="desktop-lesson-nav"/);
    assert.match(sidebar, /href="#loss" aria-current="page"/);
    const links = [...sidebar.matchAll(/<a href="#([a-z0-9]+)"[^>]*><span class="nav-number" aria-hidden="true">(\d\d)<\/span><span>([^<]+)</g)].map(([, id, number, title]) => ({ id, number: Number(number), title }));
    assert.deepEqual(links.map(link => link.number), links.map((_, i) => i + 1));
    assert.deepEqual(links.slice(0, 5).map(link => link.id), ['map', 'curriculum', 'start', 'neuron', 'loss']);
    assert.deepEqual(links.slice(-3).map(link => link.id), ['frontiers', 'practice', 'sources']);
    assert.equal(links[2].title, 'Первые шаги');
  } finally { globalThis.window = original; await server.close(); }
});

// No DOM in these tests: the behaviour itself was seen in a browser at 1280, 390 and 320 px.
test('the shell keeps the address of the open chapter, the last place and the position left through the phone list', () => {
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  assert.match(app, /if \(l\.id === lesson\.id && !\([^)]*\)\) event\.preventDefault\(\)/, 'a click on the current lesson must not drop ?topic');
  assert.match(app, /const handle = \(\) => \{\s*remember\(\);[^}]*if \(next\.id === previousRoute\.current\) return;/, 'a chapter link inside the open lesson is a new place too');
  assert.match(app, /focus\(\{ preventScroll: true \}\);\s*window\.scrollTo\(\{ top: navOpenedAt\.current/, 'focus on the button of the list must not become the stored position');
});
