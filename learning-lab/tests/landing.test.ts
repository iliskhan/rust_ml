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

test('the first page offers a start, a search and, after a visit, first of all the last opened place', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  const originalWindow = globalThis.window, originalError = console.error;
  // The server renderer warns about effects; browsers do not use this renderer.
  console.error = () => {};
  try {
    const { App } = await server.ssrLoadModule('/src/App.tsx');
    /** `place` undefined: the browser refuses storage. */
    const page = (hash: string, place?: string | null) => {
      const location = { hash, pathname: '/', search: '' };
      globalThis.window = { location, ...(place === undefined ? {} : { localStorage: { getItem: (key: string) => key === 'rustml-last-lesson' ? place : key === 'rustml-opened-v1' ? '["neuron","advanced"]' : null } }) } as unknown as Window & typeof globalThis;
      return renderToStaticMarkup(createElement(App));
    };
    const entries = (place?: string | null) => page('#map', place).match(/<nav class="landing-entries".*?<\/nav>/s)![0];

    const names = (html: string) => [...html.matchAll(/<strong>(.*?)</g)].map(match => match[1]), links = (html: string) => [...html.matchAll(/href="#([^"]+)"/g)].map(match => match[1]);

    const topic = practiceChapterIds.advanced![3], place = `#advanced?topic=${topic}`;
    for (const without of [undefined, null, '#sources', '#map', '#no-such-lesson', '{"a":1}', '']) {
      const html = entries(without);
      assert.match(html, /<a class="primary" href="#start"><strong>Начать с нуля</); assert.match(html, /<button type="button" aria-haspopup="dialog"><strong>Найти тему</);
      assert.deepEqual(names(html), ['Начать с нуля', 'Найти тему'], String(without));
    }
    const html = entries(place);
    assert.ok(html.includes(`<a class="primary" href="${place}"><strong>Продолжить</strong><span>Вокруг Transformer: 10 опытов</span>`), html);
    assert.deepEqual(names(html), ['Продолжить', 'Начать с нуля', 'Найти тему']);
    assert.equal(html.split('class="primary"').length - 1, 1, 'one filled button');
    assert.doesNotMatch(html, /пройден/i);
    assert.ok(entries('#network?topic=unit.network.representations').includes('href="#network?topic=unit.network.representations"><strong>Продолжить</strong><span>Сеть целиком — Что видит скрытый слой</span>'), 'the part that the address names');
    assert.ok(entries('#network').includes('<span>Сеть целиком: XOR и проверка</span>'));
    assert.ok(entries('#start?topic=m3').includes('<span>Первые шаги: миссия 3 из 8, «Найти скрытое число»</span>'));
    assert.ok(entries('#start?topic=p1').includes('<span>Первые шаги: проект «сколько часов светит фонарик»</span>'));
    assert.ok(html.includes('href="#start?topic=m1"><strong>Начать с нуля'), 'the first mission also after another one was open');
    assert.ok(entries('#start?topic=project').includes('<span>Первые шаги</span>'));

    const contents = page('#map', place).match(/<section class="home-contents">.*?<\/section>/s)![0];
    assert.deepEqual(links(contents).sort(), lessonList.map(lesson => lesson.id).filter(id => id !== 'map').sort(), 'every other page once');
    assert.deepEqual([...contents.matchAll(/<small>(.*?)</g)].map(match => match[1]), ['открыт', 'вы остановились здесь'], '«открыт» only where nothing else is known');

    const first = page('#map', null), closed = first.replace(/<details>.*?<\/details>/gs, '');
    assert.deepEqual(links(first.match(/<ul class="home-ways">.*?<\/ul>/s)![0]), ['refresh', 'curriculum', 'practice']);
    assert.match(first, /<summary>Чуть подробнее<\/summary><p>Обозначение: <code>W, b, a</);
    assert.doesNotMatch(closed, /[ŷ∂Δ]|<code>/, 'signs wait behind «Чуть подробнее»');

    const stored = 'Если браузер разрешает хранение, в нём остаются отметки миссий и проекта, ответы и напоминания в карточках, ответы на вопросы в разборах понятий, последний раздел, список открытых разделов, выбранный маршрут, лаборатория границ и черновики практики. Числа в остальных опытах живут до перезагрузки страницы.';
    assert.equal(first.split(stored).length - 1, 1, 'only the footer');
    assert.equal(page('#sources', null).split(stored).length - 1, 2, 'and the page about the limits');
    assert.equal(first.split('<h1').length - 1, 1, 'the stage holds the only h1');
  } finally { globalThis.window = originalWindow; console.error = originalError; await server.close(); }
});
