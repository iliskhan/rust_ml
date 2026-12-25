import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { basketTotal, machineCases, newCases, type InstanceId, type MissionId } from '../src/firstStepsMath.ts';
import { missions } from '../src/firstStepsMissions.ts';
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
    const { FirstSteps, judge } = await server.ssrLoadModule('/src/FirstSteps.tsx');
    const missionIds = Object.keys(missions) as MissionId[];
    const render = (hash: string) => { location.hash = hash; const html = renderToStaticMarkup(h(FirstSteps)); return { html, text: html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ') }; };

    await t.test('the five missions keep the promise of this release and use «ты»', () => {
      for (const [hash, titles] of [['#start', /<h2[^>]*>Собрать итог из частей<\/h2>/], ['#start?topic=m2', /<h2[^>]*>Поменять правило<\/h2>/], ['#start?topic=m3', /<h2[^>]*>Найти скрытое число<\/h2>/], ['#start?topic=m4', /<h2[^>]*>Применить правило к новому<\/h2>/], ['#start?topic=m5', /<h2[^>]*>Добавка один раз<\/h2>/], ['#start?topic=m6', /<h2[^>]*>Собрать итог из частей<\/h2>/]] as const) {
        const { html, text } = render(hash);
        assert.match(html, titles);
        assert.ok(text.length > 100);
        assert.doesNotMatch(text, /\bNaN\b|\bundefined\b|\[object Object\]/);
        assert.doesNotMatch(text, /восем|восьми|из 8|миссии 7|Подсказка 3/i);
        assert.doesNotMatch(text, /(?<![а-яё])(?:ваш|вы(?![а-яё]))/i);
        for (const id of [1, 2, 3, 4, 5]) assert.ok(text.includes(`Миссия ${id} из 5 · шаг 4 из 4`));
        assert.match(text, /Здесь пять коротких миссий\./);
        for (const [header] of html.matchAll(/<th\b[^>]*>/g)) assert.match(header, /scope="/);
        const ids = [...html.matchAll(/ id="([^"]+)"/g)].map(match => match[1]);
        assert.equal(new Set(ids).size, ids.length);
      }
    });

    await t.test('the other missions stay in the page, but hidden, and the outline names only the open one', () => {
      for (const open of missionIds) {
        const hash = `#start?topic=${open}`;
        const { html } = render(hash), block = (id: string) => `<section class="panel first-steps-step" aria-labelledby="${id}-example">`;
        for (const id of missionIds) assert.ok(html.includes(`<div${id === open ? '' : ' hidden=""'}>${block(id)}`), `${hash}: ${id}`);
        assert.equal(html.match(/<nav class="lesson-outline".*?<\/nav>/s)![0].match(/<button/g)!.length, 4);
      }
    });

    await t.test('mission 2 has its table, fields and help, and does not give the prediction away', () => {
      const { html, text } = render('#start?topic=m2');
      for (const part of ['Поменять правило', '<caption>Та же корзина: что в ней лежит и что записано в правиле</caption>', 'Пока не знаю', '<label>Новый итог<input', '<label>Итог вырос на<input', 'Показать решение', 'Следующая миссия: «Найти скрытое число» →']) assert.ok(html.includes(part), part);
      assert.match(html, /<fieldset class="first-steps-setting" disabled="">/);
      assert.doesNotMatch(text, /вырос на [24]|Маша/);
    });

    await t.test('missions 3-5 show their tables, fields and sliders, and what gives the prediction away waits for it', () => {
      const { html, text } = render('#start?topic=m3');
      for (const part of ['<label>Настройка: сколько скрепок за один жетон<input', '<label>Сколько скрепок выдаст автомат<input', '<legend>Что ты менял, когда считал ответ?</legend>', '<label>Итог за пустой ящик, баллов<input', 'Наклеек за один жетон', 'Настройка: 3 — закреплена, не меняется.', 'Добавка за корзину', '<b>+5 за корзину</b>'])
        assert.ok(html.includes(part), part);
      assert.equal(html.match(/<fieldset class="first-steps-setting" disabled="">/g)!.length, 4);
      assert.equal(html.match(/<input type="radio" name="m4-choice"/g)!.length, 3);
      assert.match(text, /Ползунок станет свободным после прогноза\./);
      assert.doesNotMatch(text, /Петя|Вася|Настройка 3 подходит|Вход 4 → ответ|Добавка: 7|Что отличает новый случай/);
      // Each mission leads to the next one, and the last one to the neuron lesson.
      assert.deepEqual([...text.matchAll(/Следующая миссия: «([^»]+)» →/g)].map(match => match[1]), ['Поменять правило', 'Найти скрытое число', 'Применить правило к новому', 'Добавка один раз']);
      assert.ok(html.indexOf('href="#neuron"') > html.indexOf('id="m5-summary"') && html.split('href="#neuron"').length === 2);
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
      // The choice of mission 4 follows its field. A right number without the choice is not an attempt.
      assert.deepEqual(judge('m4', 'A', [30, NaN], null, () => assert.fail('stored')), { passed: false, text: '«Что ты менял, когда считал ответ?» — выбери один ответ.', unfinished: [1] });
    });

    // No DOM in these tests: both were seen in a browser at 1280 and 390 px.
    await t.test('a plain link keeps the address of the open mission, and an unfinished answer gets the focus', () => {
      const source = readFileSync(new URL('../src/FirstSteps.tsx', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
      assert.match(source, /if \(window\.location\.hash === '#start' && mission !== 'm1'\) keepAddress\(mission\);/);
      assert.match(source, /removeEventListener\('hashchange', apply\);\n  \}, \[mission\]\);/);
      assert.match(source, /if \(judged\.unfinished\.length\) form\.querySelectorAll\('input'\)\[judged\.unfinished\[0\]\]\.focus\(\);/);
    });

    await t.test('the texts of a case hold its numbers, and only the solution names the answer', () => {
      for (const id of ['m1', 'm2'] as MissionId[]) for (const instance of ['A', 'B'] as InstanceId[]) {
        const { story, hints, solution: worked } = missions[id].cases[instance], { before, after } = newCases[instance], basket = id === 'm1' ? before : after;
        const numbers = (text: string) => (text.match(/\d+/g) ?? []).map(Number);
        const [first, second] = before, total = basketTotal(basket), changed = after.find(({ points }, kind) => points !== before[kind].points)!;
        assert.deepEqual(numbers(story.join(' ')), id === 'm1' ? [first.points, second.points, first.count, second.count] : [first.count, second.count, first.points, second.points, basketTotal(before), changed.points]);
        for (const number of [...basket.map(({ count, points }) => count * points), total]) assert.ok(numbers(worked).includes(number), `${id} ${instance}: no ${number} in the solution`);
        for (const text of [...story, ...hints]) assert.ok(!numbers(text).includes(total), `${id} ${instance}: «${text}» names the answer`);
      }
      for (const id of ['m3', 'm4', 'm5'] as MissionId[]) for (const instance of ['A', 'B'] as InstanceId[]) {
        const { story, hints, solution: worked } = missions[id].cases[instance], { setting, examples, input } = machineCases[instance];
        const numbers = (text: string) => (text.match(/\d+/g) ?? []).map(Number), [first, second] = newCases[instance].before, bonus = { A: 3, B: 4 }[instance];
        const answer = { m3: setting, m4: setting * input, m5: basketTotal([first, second], bonus) }[id as 'm3' | 'm4' | 'm5'];
        assert.deepEqual(numbers(story.join(' ')), id === 'm3' ? examples.flat() : id === 'm4' ? [setting, ...examples.flat(), input] : [first.points, second.points, bonus, first.count, second.count]);
        assert.ok(numbers(worked).includes(answer), `${id} ${instance}: no ${answer} in the solution`);
        for (const text of [...story, ...hints]) assert.ok(!numbers(text).includes(answer), `${id} ${instance}: «${text}» names the answer`);
      }
    });
  } finally { globalThis.window = originalWindow; console.error = originalError; await server.close(); }
});
