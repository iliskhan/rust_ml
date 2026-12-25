import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { lessonList } from '../src/lessonList.ts';
import { practiceChapterIds } from '../src/practice/placement.ts';

test('the pages of the app are the lesson list in the same order', () => {
  const registry = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8').match(/const lessons = \[([\s\S]*?)\n\];/)![1];
  assert.deepEqual([...registry.matchAll(/\bid: '([^']+)'/g)].map(match => match[1]), lessonList.map(lesson => lesson.id));
});

test('the first page offers a start, a search, the cards and, only after a visit, the last opened place', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  const originalWindow = globalThis.window, originalError = console.error;
  // The server renderer warns about effects; browsers do not use this renderer.
  console.error = () => {};
  try {
    const { App } = await server.ssrLoadModule('/src/App.tsx');
    /** `place` undefined: the browser refuses storage. */
    const page = (hash: string, place?: string | null) => {
      const location = { hash, pathname: '/', search: '' };
      globalThis.window = { location, ...(place === undefined ? {} : { localStorage: { getItem: (key: string) => key === 'rustml-last-lesson' ? place : null } }) } as unknown as Window & typeof globalThis;
      return renderToStaticMarkup(createElement(App));
    };
    const entries = (place?: string | null) => page('#map', place).match(/<nav class="landing-entries".*?<\/nav>/s)![0];

    const topic = practiceChapterIds.advanced![3], place = `#advanced?topic=${topic}`;
    for (const without of [undefined, null, '#sources', '#map', '#no-such-lesson', '{"a":1}', '']) {
      const html = entries(without);
      assert.match(html, /href="#start"/); assert.match(html, /<button type="button" aria-haspopup="dialog"><strong>Одна тема</);
      assert.match(html, /<a href="#refresh"><strong>Вспомнить</);
      assert.doesNotMatch(html, /Продолжить/, String(without));
    }
    const html = entries(place);
    assert.ok(html.includes(`<a href="${place}"><strong>Продолжить</strong><span>Последний открытый раздел: Вокруг Transformer: 10 опытов</span>`), html);
    assert.deepEqual([...html.matchAll(/<strong>(.*?)</g)].map(match => match[1]), ['С нуля', 'Одна тема', 'Продолжить', 'Вспомнить']);
    assert.doesNotMatch(html, /пройден/i);

    const first = page('#map', null), closed = first.replace(/<details>.*?<\/details>/gs, '');
    assert.match(first, /<summary>Чуть подробнее<\/summary><p>Обозначение: <code>W, b, a</);
    assert.doesNotMatch(closed, /[ŷ∂Δ]|<code>/, 'signs wait behind «Чуть подробнее»');

    const stored = 'Если браузер разрешает хранение, в нём остаются отметки миссий и проекта, ответы и напоминания в карточках, ответы на вопросы в разборах понятий, последний раздел, выбранный маршрут, лаборатория границ и черновики практики. Числа в остальных опытах живут до перезагрузки страницы.';
    assert.equal(first.split(stored).length - 1, 2, 'sidebar and footer');
    assert.equal(page('#sources', null).split(stored).length - 1, 3, 'and the page about the limits');
  } finally { globalThis.window = originalWindow; console.error = originalError; await server.close(); }
});
