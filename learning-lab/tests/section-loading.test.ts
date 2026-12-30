import test from 'node:test';
import assert from 'node:assert/strict';
import { createElement, Suspense, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

test('a failed section keeps a reload recovery path and does not clear storage', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  const originalWindow = globalThis.window;
  let reloads = 0;
  try {
    const { SectionBoundary, SectionLoadError } = await server.ssrLoadModule('/src/SectionBoundary.tsx');
    const boundary = new SectionBoundary({ title: 'Нейрон', children: createElement('p', null, 'lesson') });
    assert.match(renderToStaticMarkup(boundary.render()), /lesson/);
    boundary.state = SectionBoundary.getDerivedStateFromError(new Error('chunk unavailable'));
    const error = renderToStaticMarkup(boundary.render());
    assert.match(error, /role="alert"/);
    assert.match(error, /произошла ошибка/);
    assert.match(error, /Обновить страницу и повторить/);
    assert.match(error, /Сохранённые черновики и прогресс останутся/);
    assert.match(error, /Настройки опытов.*сбросятся/);
    globalThis.window = { location: { reload: () => reloads++ } } as unknown as Window & typeof globalThis;
    const panel = SectionLoadError({ title: 'Нейрон' });
    panel.props.children.at(-1).props.onClick();
    assert.equal(reloads, 1);
    const closedExplorer = new SectionBoundary({ title: 'Понятие', children: null, fallback: null });
    closedExplorer.state = { failed: true };
    assert.equal(closedExplorer.render(), null);
    // A failed practice chunk must stay inside the practice block and leave the lesson in place.
    const { PracticeSection } = await server.ssrLoadModule('/src/practice/PracticeCloudProvider.tsx');
    let practice!: ReactElement<{ children: ReactElement }>;
    renderToStaticMarkup(createElement(() => { practice = PracticeSection({ lessonId: 'neuron', defaultOpen: true }); return null; }));
    assert.equal(practice.type, SectionBoundary);
    assert.equal(practice.props.children.type, Suspense);
    const { App } = await server.ssrLoadModule('/src/App.tsx');
    globalThis.window = { location: { hash: '#loss', pathname: '/', search: '' } } as unknown as Window & typeof globalThis;
    assert.match(renderToStaticMarkup(createElement(App)), /<section class="panel lesson-loading" role="status"><p>Загружаем раздел «Функции потерь»…<\/p><\/section>/);
  } finally { globalThis.window = originalWindow; await server.close(); }
});

// The look, the 8 s and the layout shift were checked in a browser with the production build.
test('the first screen comes with the HTML, and the open lesson hides the next-section card while it loads', () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
  const html = read('../index.html'), root = html.match(/<div id="root">([\s\S]*)<\/div>\s*<script/)![1];
  const brand = (source: string) => source.match(/<header class(?:Name)?="site-header">.*?RustML ?<small>.*?<\/small>/)![0].replace(/<[^>]*>|\s/g, '');
  assert.equal(brand(root), brand(read('../src/App.tsx')));
  assert.match(root, /<p>Загружаем учебник…<\/p>/);
  // The important inline animation wins over the reduced motion rule, which is important too.
  assert.match(html, /@keyframes late\{from\{visibility:hidden\}\}/);
  assert.match(root, /<p style="animation:late 0s 8s both!important">Страница не открылась\? Проверьте подключение и обновите её\. <a href="" onclick="location\.reload\(\);return false"[^>]*>Обновить страницу<\/a><\/p>/);
  assert.match(read('../src/styles.css'), /main:has\(\.lesson-body:not\(\[hidden\]\) \.lesson-loading\) :is\(nav\.lesson-next,footer\)\{display:none\}/);
});
