import test from 'node:test';
import assert from 'node:assert/strict';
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
  } finally { globalThis.window = original; await server.close(); }
});
