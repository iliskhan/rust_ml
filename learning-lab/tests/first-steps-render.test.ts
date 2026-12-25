import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { basketTotal, newCases, type InstanceId, type MissionId } from '../src/firstStepsMath.ts';
import type { Instance, Mission, Result } from '../src/firstStepsRecord.ts';

test('the missions page', async t => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  const originalWindow = globalThis.window, originalError = console.error;
  const location = { hash: '' };
  let raw: string | null = null;
  globalThis.window = { location, localStorage: { getItem: () => raw } } as unknown as Window & typeof globalThis;
  // The server renderer warns about effects; browsers do not use this renderer.
  console.error = () => {};
  try {
    const { FirstSteps, caseTexts, judge } = await server.ssrLoadModule('/src/FirstSteps.tsx');
    const render = (hash: string) => { location.hash = hash; const html = renderToStaticMarkup(h(FirstSteps)); return { html, text: html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ') }; };

    await t.test('both missions keep the promise of this release and use «ты»', () => {
      for (const [hash, titles] of [['#start', /<h2[^>]*>Собрать итог из частей<\/h2>/], ['#start?topic=m2', /<h2[^>]*>Поменять правило<\/h2>/], ['#start?topic=m3', /<h2[^>]*>Собрать итог из частей<\/h2>/]] as const) {
        const { html, text } = render(hash);
        assert.match(html, titles);
        assert.ok(text.length > 100);
        assert.doesNotMatch(text, /\bNaN\b|\bundefined\b|\[object Object\]/);
        assert.doesNotMatch(text, /восем|восьми|из 8|Найти скрытое число|Подсказка 3/i);
        assert.doesNotMatch(text, /(?<![а-яё])(?:ваш|вы(?![а-яё]))/i);
        assert.match(text, /Миссия [12] из 2 · шаг 4 из 4/);
        for (const [header] of html.matchAll(/<th\b[^>]*>/g)) assert.match(header, /scope="/);
        const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(match => match[1]);
        assert.equal(new Set(ids).size, ids.length);
      }
    });

    await t.test('the other mission stays in the page, but hidden, and the outline names only the open one', () => {
      for (const [hash, open, other] of [['#start', 'm1', 'm2'], ['#start?topic=m2', 'm2', 'm1']]) {
        const { html } = render(hash), block = (id: string) => `<section class="panel first-steps-step" aria-labelledby="${id}-example">`;
        assert.ok(html.includes(`<div>${block(open)}`) && html.includes(`<div hidden="">${block(other)}`), hash);
        assert.equal(html.split('<div hidden="">').length, 2);
        assert.equal(html.match(/<nav class="lesson-outline".*?<\/nav>/s)![0].match(/<button/g)!.length, 4);
      }
    });

    await t.test('mission 2 has its table, fields and help, and does not give the prediction away', () => {
      const { html, text } = render('#start?topic=m2');
      for (const part of ['Поменять правило', '<caption>Та же корзина: что в ней лежит и что записано в правиле</caption>', 'Пока не знаю', '<label>Новый итог<input', '<label>Итог вырос на<input', 'Показать решение', 'href="#neuron"']) assert.ok(html.includes(part), part);
      assert.match(html, /<fieldset class="first-steps-setting" disabled="">/);
      assert.doesNotMatch(text, /вырос на [24]|Маша/);
    });

    const item = (result: Result | null, change: Partial<Instance> = {}): Instance => ({ contentVersion: 1, hints: 0, attempts: 1, shown: false, result, at: 1, ...change });
    const reopened = (instances: Mission['instances']) => { raw = JSON.stringify({ version: 1, missions: { m1: { openedAt: 1, instances } } }); return render('#start').text; };
    const hint = 'Сколько баллов принесли только морковки?', solution = 'Итог: 10 + 8 = 18.', lost = 'Этот случай уже не считается самостоятельным.';
    const offer = 'Хочешь проверить себя без подсказок? Есть ещё один случай с другими числами.', none = 'Новых случаев для этой миссии пока нет.', same = 'Отметка остаётся прежней.';
    await t.test('a reopened mission shows the help that already counts and offers the unseen case', () => {
      const has = (text: string, yes: string[], no: string[]) => { for (const part of yes) assert.ok(text.includes(part), part); for (const part of no) assert.ok(!text.includes(part), `not expected: ${part}`); };
      has(reopened({}), ['открыта', 'Подсказки открываются по порядку.'], [hint, offer, none]);
      has(reopened({ A: item(null, { hints: 1 }) }), ['открыта', hint], [solution, offer]);
      has(reopened({ A: item('hinted', { hints: 1 }) }), ['решено с подсказкой', hint, offer], [none]);
      has(reopened({ A: item('alone') }), ['решено самостоятельно', 'Есть ещё один случай с другими числами.'], ['Хочешь проверить себя без подсказок?']);
      has(reopened({ A: item(null, { hints: 2, shown: true }) }), [solution, lost, offer], [none]);
      // The result was stored before the solution was opened, and it stays.
      has(reopened({ A: item('alone', { hints: 2, shown: true }) }), ['решено самостоятельно', solution, `Решение показано. ${same}`], [lost]);
      has(reopened({ A: item('hinted', { hints: 1 }), B: item('alone') }), ['решено самостоятельно', none, same], [offer]);
      has(reopened({ A: item('alone'), B: item('hinted', { hints: 1 }) }), [none], [offer, same]);
    });

    await t.test('the page says when the record cannot be read or stored', () => {
      raw = null;
      assert.doesNotMatch(render('#start').text, /Не удалось|не читается/);
      raw = 'не JSON';
      assert.match(render('#start').text, /Запись о занятиях не читается\. Она оставлена без изменений\. Новые отметки пропадут, если обновить страницу/);
      Object.defineProperty(globalThis.window, 'localStorage', { get() { throw new Error('SecurityError'); } });
      assert.match(render('#start').text, /Не удалось сохранить отметку в этом браузере\. Миссию можно пройти до конца, но отметка пропадёт, если обновить страницу или закрыть вкладку\./);
    });

    await t.test('an unfinished entry is not an attempt, and the verdict repeats the stored result', () => {
      const events: string[] = [];
      const say = (answers: number[], before: Result | null, after: Result | null) => judge('m2', 'A', answers, before, (event: string) => { events.push(event); return after; });
      for (const [answers, unfinished, field] of [[[NaN, NaN], [0, 1], 'Новый итог'], [[20, NaN], [1], 'Итог вырос на'], [[19.5, 2], [0], 'Новый итог']] as [number[], number[], string][])
        assert.deepEqual(say(answers, null, null), { passed: false, text: `«${field}»: введи целое число, например 12.`, unfinished });
      assert.deepEqual(events, []);
      assert.equal(say([19, 1], null, null).text, 'Ты прибавил 1 один раз. Но тыкв две, и дороже стала каждая.');
      assert.equal(say([20, 2], null, 'alone').text, 'Верно. Ты решил это сам, с первой попытки.');
      assert.equal(say([20, 2], null, 'corrected').text, 'Теперь верно. Это решение после исправления.');
      assert.equal(say([20, 2], null, 'hinted').text, 'Верно. Это решение с подсказкой.');
      assert.equal(say([20, 2], null, null).text, 'Верно. Но решение уже показано, поэтому отметки нет.');
      assert.equal(say([20, 2], 'hinted', 'hinted').text, `Верно. ${same}`);
      assert.deepEqual(events, ['wrong', 'right', 'right', 'right', 'right', 'right']);
    });

    // No DOM in these tests: both were seen in a browser at 1280 and 390 px.
    await t.test('a plain link keeps the address of the open mission, and an unfinished answer gets the focus', () => {
      const source = readFileSync(new URL('../src/FirstSteps.tsx', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
      assert.match(source, /if \(window\.location\.hash === '#start' && mission !== 'm1'\) keepAddress\(mission\);/);
      assert.match(source, /removeEventListener\('hashchange', apply\);\n  \}, \[mission\]\);/);
      assert.match(source, /if \(judged\.unfinished\.length\) event\.currentTarget\.querySelectorAll\('input'\)\[judged\.unfinished\[0\]\]\.focus\(\);/);
    });

    await t.test('the texts of a case hold its numbers, and only the solution names the answer', () => {
      for (const id of ['m1', 'm2'] as MissionId[]) for (const instance of ['A', 'B'] as InstanceId[]) {
        const { story, hints, solution: worked } = caseTexts[id][instance], { before, after } = newCases[instance], basket = id === 'm1' ? before : after;
        const numbers = (text: string) => (text.match(/\d+/g) ?? []).map(Number);
        const [first, second] = before, total = basketTotal(basket), changed = after.find(({ points }, kind) => points !== before[kind].points)!;
        assert.deepEqual(numbers(story.join(' ')), id === 'm1' ? [first.points, second.points, first.count, second.count] : [first.count, second.count, first.points, second.points, basketTotal(before), changed.points]);
        for (const number of [...basket.map(({ count, points }) => count * points), total]) assert.ok(numbers(worked).includes(number), `${id} ${instance}: no ${number} in the solution`);
        for (const text of [...story, ...hints]) assert.ok(!numbers(text).includes(total), `${id} ${instance}: «${text}» names the answer`);
      }
    });
  } finally { globalThis.window = originalWindow; console.error = originalError; await server.close(); }
});
