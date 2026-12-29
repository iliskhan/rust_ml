import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { basketTotal, machineCases, missExamples, newCases, searches, type InstanceId, type MissionId } from '../src/firstStepsMath.ts';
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
    const { FirstSteps, Sliders, judge } = await server.ssrLoadModule('/src/FirstSteps.tsx');
    const missionIds = Object.keys(missions) as MissionId[];
    const render = (hash: string) => { location.hash = hash; const html = renderToStaticMarkup(h(FirstSteps)); return { html, text: html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ') }; };

    await t.test('the eight missions keep the promise of this release and use «ты»', () => {
      for (const [hash, titles] of [['#start', /<h2[^>]*>Собрать итог из частей<\/h2>/], ['#start?topic=m2', /<h2[^>]*>Поменять правило<\/h2>/], ['#start?topic=m3', /<h2[^>]*>Найти скрытое число<\/h2>/], ['#start?topic=m4', /<h2[^>]*>Применить правило к новому<\/h2>/], ['#start?topic=m5', /<h2[^>]*>Добавка один раз<\/h2>/], ['#start?topic=m6', /<h2[^>]*>Сосчитать промах<\/h2>/], ['#start?topic=m7', /<h2[^>]*>Что делает компьютер<\/h2>/], ['#start?topic=m8', /<h2[^>]*>Не верить слишком рано<\/h2>/], ['#start?topic=p1', /<h2[^>]*>Проект: сколько часов светит фонарик<\/h2>/], ['#start?topic=m9', /<h2[^>]*>Собрать итог из частей<\/h2>/]] as const) {
        const { html, text } = render(hash);
        assert.match(html, titles);
        assert.ok(text.length > 100);
        assert.doesNotMatch(text, /\bNaN\b|\bundefined\b|\[object Object\]/);
        assert.doesNotMatch(text, /пять коротких|пяти миссий|из 5 ·|Подсказка 3/i);
        assert.doesNotMatch(text, /(?<![а-яё])(?:ваш|вы(?![а-яё]))/i);
        for (const id of [1, 2, 3, 4, 5, 6, 7, 8]) assert.ok(text.includes(`Миссия ${id} из 8 · шаг 4 из 4`));
        assert.match(text, /Восемь миссий и маленький проект\..*После восьми миссий ты будешь понимать.*В миссии 7 это сделает компьютер\./s);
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

    await t.test('missions 6-8 explain the word «вход» before they use it, so any of them can be the first one', () => {
      for (const id of ['m6', 'm7', 'm8'] as MissionId[]) assert.match(JSON.stringify(missions[id].example).replace(/^.*?(?=вход)/i, ''), /^Вход — это сколько жетонов положили\./, id);
    });

    await t.test('mission 2 has its table, fields and help, and does not give the prediction away', () => {
      const { html, text } = render('#start?topic=m2');
      for (const part of ['Поменять правило', '<caption>Та же корзина: что в ней лежит и что записано в правиле</caption>', 'Пока не знаю', '<label>Новый итог<input', '<label>Итог вырос на<input', 'Подсказка 1 из 2', 'Следующая миссия: «Найти скрытое число» →']) assert.ok(html.includes(part), part);
      assert.match(html, /<fieldset class="first-steps-setting" disabled="">/);
      assert.doesNotMatch(text, /вырос на [24]|Маша/);
    });

    await t.test('missions 3-5 show their tables, fields and sliders, and what gives the prediction away waits for it', () => {
      const { html, text } = render('#start?topic=m3');
      for (const part of ['<label>Настройка: сколько скрепок за один жетон<input', '<label>Сколько скрепок выдаст автомат<input', '<legend>Что ты менял, когда считал ответ?</legend>', '<label>Итог за пустой ящик, баллов<input', 'Наклеек за один жетон', 'Настройка: 3 — закреплена, не меняется.', 'Добавка за корзину', '<b>+5 за корзину</b>'])
        assert.ok(html.includes(part), part);
      assert.equal(html.match(/<fieldset class="first-steps-setting" disabled="">/g)!.length, 6);
      assert.equal(html.match(/<input type="radio" name="m4-choice"/g)!.length, 3);
      assert.match(text, /Ползунок станет свободным после прогноза\./);
      assert.doesNotMatch(text, /Петя|Вася|Настройка 3 подходит|Вход 4 → ответ|Добавка: 7|Что отличает новый случай/);
      // Each mission leads to the next one, the last one to the project, and the project to the neuron lesson, also before its prediction.
      assert.deepEqual([...text.matchAll(/Следующая миссия: «([^»]+)» →/g)].map(match => match[1]), ['Поменять правило', 'Найти скрытое число', 'Применить правило к новому', 'Добавка один раз', 'Сосчитать промах', 'Что делает компьютер', 'Не верить слишком рано']);
      assert.deepEqual([...text.matchAll(/Дальше — «[^»]+» →/g)].map(match => match[0]), ['Дальше — «Проект: сколько часов светит фонарик» →']);
      assert.ok(html.indexOf('>Дальше — ') > html.indexOf('id="m8-summary"') && html.indexOf('>Дальше — ') < html.indexOf('id="p1-example"'));
      assert.ok(html.indexOf('href="#neuron"') > html.indexOf('id="p1-summary"') && html.split('href="#neuron"').length === 2);
    });

    await t.test('mission 1 draws the new basket above its question, and in missions 2, 4 and 5 the picture follows the slider', () => {
      const { html } = render('#start'), basket = html.indexOf('aria-label="Новая корзина: три яблока, на каждом число 4, и шесть груш, на каждой число 2."');
      assert.ok(basket > html.indexOf('id="m1-predict"') && basket < html.indexOf('Что принесло больше баллов'));
      const picture = (id: MissionId, ...values: number[]) => {
        const [, label, shapes] = renderToStaticMarkup(h(Sliders, { lab: missions[id].predict.lab, values, free: true, onChange() {} })).match(/role="img" aria-label="([^"]*)">(.*)<p>/s)!;
        return { label, count: (shape: string) => shapes.split(shape).length - 1 };
      };
      for (const points of [1, 5]) {
        const { label, count } = picture('m2', points);
        assert.ok(label.endsWith(`На грушах число 2 зачёркнуто, рядом число ${points}.`), label);
        assert.equal(count(`<s>2</s>${points}</span>`), 4);
      }
      assert.equal(picture('m2', 2).count('<s>'), 0);
      for (const [tokens, words] of [[1, '1 жетон — 3 наклейки.'], [6, '6 жетонов — 18 наклеек.']] as const) {
        const { label, count } = picture('m4', tokens);
        assert.ok(label.endsWith(words), label);
        assert.equal(count('<span></span>'), tokens + 3 * tokens);
      }
      for (const [bonus, points] of [[0, 5], [10, 1]]) {
        const { label, count } = picture('m5', bonus, points);
        assert.ok(label.endsWith(`рядом число ${points}. У корзины отдельный ярлык «плюс ${bonus} за корзину».`), label);
        assert.deepEqual([count(`<b>+${bonus} за корзину</b>`), count(`<s>2</s>${points}</span>`)], [1, 4]);
      }
    });

    await t.test('the case and the summary of the project wait for its prediction, so nothing on the page gives it away', () => {
      const { html, text } = render('#start?topic=p1');
      for (const part of ['за каждую батарейку 3 часа', 'Выбор признака', '0 против 30', 'Настройка 3 закреплена. Правило', 'Вместе 30']) assert.ok(!text.includes(part), `not expected: ${part}`);
      for (const part of ['Проект после восьми миссий · шаг 3 из 4 Этот шаг продолжает опыт. Сначала сделай прогноз в шаге «Прогноз и опыт». Можно выбрать «Пока не знаю».', 'Проект после восьми миссий · шаг 4 из 4 Итог откроется после прогноза.']) assert.ok(text.includes(part), part);
      assert.doesNotMatch(html, /name="p1-choice"/);
    });

    await t.test('missions 6-8 show their pictures, menus and search, and what gives the prediction away waits for it', () => {
      const { html, text } = render('#start?topic=m7');
      for (const part of ['<label>Общий промах настройки 2<input', '<legend>Какая настройка лучше по общему промаху?</legend>', '<strong>Автомат: настройка 2 или 3</strong>', '<label>Вход от 1 до 6, где ответы разные<input', '<caption>Ответы двух закрытых автоматов</caption>'])
        assert.ok(html.includes(part), part);
      // Three squares of the lower bar have a pair, five have none.
      assert.ok(html.includes(`<div>${'<span></span>'.repeat(3)}${'<span class="unpaired"></span>'.repeat(5)}</div>`));
      const menus = html.match(/<label class="first-steps-role">.*?<\/label>/g)!;
      assert.deepEqual(menus.map(menu => menu.match(/«.*»/)![0]), missions.m7.cases.A.roles!.map(role => `«${role}»`).map(role => role.replace(/([\d]) (?=[а-яё])/g, '$1\u00a0')));
      for (const menu of menus) {
        // Nothing is chosen at the start, and the options do not follow the order of the rows.
        assert.match(menu, /<option value="" disabled="" selected="">выбери<\/option>/);
        assert.deepEqual([...menu.matchAll(/<option value="(\d)">([^<]+)</g)].map(match => match.slice(1)), [['1', 'настройка'], ['3', 'новый случай'], ['0', 'примеры для обучения'], ['2', 'мерка для сравнения']]);
      }
      // The search has not started: its rows are empty and only «Сначала» has nothing to do.
      assert.match(text, /Следующая настройка Запустить Сначала .* 1 … … … … 2 … … … … 3 … … … … 4 … … … … Пока не проверена ни одна настройка\./);
      assert.match(html, />Следующая настройка<\/button><button type="button">Запустить<\/button><button type="button" aria-disabled="true">Сначала<\/button>/);
      assert.doesNotMatch(text, /Настройка 3 закреплена\. Новый вход|Перебор закончен|Ни одна настройка не подошла|Осталась настройка|Мы договорились|Открываем крышки|правило Б: удвоить|0 \+ 2 = 2/);
      assert.match(text, /Что это\? Выбери для каждой строки/);
    });

    const item = (result: Result | null, change: Partial<Instance> = {}): Instance => ({ contentVersion: 1, hints: 0, attempts: 1, shown: false, result, at: 1, ...change });
    const reopened = (instances: Mission['instances']) => { raw = JSON.stringify({ version: 1, missions: { m1: { openedAt: 1, instances } } }); return render('#start').text; };
    await t.test('a project with a started case shows its texts, and the list names it last and without a number', () => {
      const list = (html: string) => [...html.match(/<details class="first-steps-list">.*?<\/details>/s)![0].match(/<div role="group" aria-label="Миссии и проект">.*?<\/div>/s)![0].matchAll(/<button.*?<\/button>/g)].map(([button]) => button.replace(/<[^>]*>/g, ''));
      raw = null;
      const fresh = list(render('#start').html);
      assert.equal(fresh.length, 9);
      assert.ok(render('#start').text.includes('После миссий — один маленький проект о данных.'));
      assert.deepEqual(fresh.slice(-2), ['8. Не верить слишком рано не открыта', 'Проект: сколько часов светит фонарик не открыт']);
      const label = (instances: Mission['instances']) => { raw = JSON.stringify({ version: 1, missions: { p1: { openedAt: 1, instances } } }); const page = render('#start?topic=p1'); return { ...page, last: list(page.html).at(-1)!.replace('Проект: сколько часов светит фонарик ', '') }; };
      assert.deepEqual([label({}).last, label({ A: item('hinted', { hints: 1 }) }).last], ['открыт', 'решено с подсказкой']);
      // Opening the page writes an entry without cases; that is not work on a case, so the steps still wait.
      assert.ok(label({}).text.includes('Итог откроется после прогноза.'));
      const { html, text } = label({ A: item(null, { hints: 1 }) });
      assert.match(html, /<h2[^>]*>Проект: сколько часов светит фонарик<\/h2>/);
      for (const part of ['Проект после восьми миссий · шаг 4 из 4', 'Миссия 8 из 8 · шаг 4 из 4', ...missions.p1.cases.A.fields.map(field => field.replace(/\s/g, ' ')), 'Подсказка 2 из 2', 'Запомни одно: правило знает только свой вход.']) assert.ok(text.includes(part), part);
      assert.ok(html.includes('<caption>Записи о четырёх фонариках (придуманные)</caption>'));
      assert.ok(html.includes('А у фонариков №\u00a06\u00a0и №\u00a07\u00a0записано'), '«№» stays with its number');
      assert.equal(html.match(/<input type="radio" name="p1-choice"/g)!.length, 3);
      assert.doesNotMatch(text, /\bNaN\b|\bundefined\b|\[object Object\]|Итог откроется после прогноза/);
      assert.doesNotMatch(text, /(?<![а-яё])(?:ваш|вы(?![а-яё]))/i);
      raw = null;
    });

    const hint = 'Сколько баллов принесли только морковки?', solution = 'Итог: 10 + 8 = 18.', lost = 'Этот случай уже не считается самостоятельным.';
    const offer = 'Хочешь проверить себя без подсказок? Есть ещё один случай с другими числами.', none = 'Новых случаев здесь пока нет.', same = 'Отметка остаётся прежней.';
    await t.test('a reopened mission shows the help that already counts and offers the unseen case', () => {
      const has = (text: string, yes: string[], no: string[]) => { for (const part of yes) assert.ok(text.includes(part), part); for (const part of no) assert.ok(!text.includes(part), `not expected: ${part}`); };
      has(reopened({}), ['открыта', 'Подсказки открываются по порядку.'], [hint, offer, none]);
      has(reopened({ A: item(null, { hints: 1 }) }), ['открыта', hint], [solution, offer]);
      has(reopened({ A: item('hinted', { hints: 1 }) }), ['Миссия 1: решено с подсказкой', hint, offer], [none]);
      has(reopened({ A: item('alone') }), ['решено самостоятельно', 'Есть ещё один случай с другими числами.'], ['Хочешь проверить себя без подсказок?']);
      has(reopened({ A: item(null, { hints: 2, shown: true }) }), [solution, lost, offer], [none]);
      // The result was stored before the solution was opened, and it stays.
      has(reopened({ A: item('alone', { hints: 2, shown: true }) }), ['решено самостоятельно', solution, `Решение показано. ${same}`], [lost]);
      has(reopened({ A: item('hinted', { hints: 1 }), B: item('alone') }), ['решено самостоятельно', none, same], [offer]);
      has(reopened({ A: item('alone'), B: item('hinted', { hints: 1 }) }), [none], [offer, same]);
    });

    await t.test('one button names the next help, and every opened text stands above it with its title', () => {
      const card = () => render('#start').html.match(/aria-labelledby="m1-case".*?<\/section>/s)![0];
      const names = ['Подсказка 1: на что смотреть', 'Подсказка 2: как считать', 'Решение'];
      for (const [opened, name] of ['Подсказка 1 из 2', 'Подсказка 2 из 2', 'Показать решение', 'Показать решение'].entries()) {
        reopened({ A: item(null, { hints: Math.min(opened, 2), shown: opened === 3 }) });
        const html = card(), [button, ...others] = [...html.matchAll(/<button type="button"([^>]*)>([^<]*)<\/button>/g)].filter(([, , text]) => text !== 'Другой случай');
        assert.deepEqual([button[2], button[1].includes('aria-disabled="true"'), others.length], [name, opened === 3, 0]);
        assert.deepEqual([...html.slice(0, button.index).matchAll(/<p><strong>([^<]*)<\/strong><br\/>/g)].map(match => match[1]), names.slice(0, opened));
      }
      raw = null;
    });

    await t.test('the closed list counts the solved missions, and the strip tells a shown solution from an opened mission', () => {
      const entry = (A?: Instance): Mission => ({ openedAt: 1, instances: A ? { A } : {} });
      const summary = (html: string) => html.match(/<summary>(.*?)<\/summary>/)![1];
      const strips = (html: string) => [...html.matchAll(/<ol class="mission-strip">(.*?)<\/ol>/g)].map(([, strip]) => [...strip.matchAll(/<li( class="[a-z]+")?( aria-current="step")?><span aria-hidden="true">([^<]*)<\/span><span class="visually-hidden">([^<]*)<\/span><\/li>/g)].map(([, look = '', current = '', mark, text]) => [mark, text, look.slice(8, -1), current !== '']));
      raw = null;
      const fresh = render('#start').html;
      assert.equal(summary(fresh), 'Миссия 1 из 8 · решено 0 · все миссии');
      // An empty verdict would be a coloured box with a mark.
      assert.doesNotMatch(fresh, /class="feedback-(?:retry|correct)"/);
      assert.deepEqual(strips(fresh).map(strip => strip.length), Array(9).fill(9));
      raw = JSON.stringify({ version: 1, missions: { m1: entry(item('alone')), m2: entry(item('hinted', { hints: 1 })), m3: entry(item(null, { hints: 2, shown: true })), m4: entry(item('corrected', { attempts: 2, shown: true })), m5: entry(),
        m6: { openedAt: 1, instances: { A: item(null, { shown: true }), B: item('hinted', { hints: 1 }) } }, p1: entry(item('alone')) } });
      const { html } = render('#start?topic=m3');
      assert.equal(summary(html), 'Миссия 3 из 8 · решено 4 · все миссии');
      assert.deepEqual(strips(html)[2], [
        ['1 ✓', 'Миссия 1: решено самостоятельно', 'solved', false], ['2 ✓•', 'Миссия 2: решено с подсказкой', 'solved', false], ['3', 'Миссия 3: разобрано с решением', 'shown', true], ['4 ✓', 'Миссия 4: решено после исправления', 'solved', false],
        ['5', 'Миссия 5: открыта', '', false], ['6 ✓•', 'Миссия 6: решено с подсказкой', 'solved', false], ['7', 'Миссия 7: не открыта', '', false], ['8', 'Миссия 8: не открыта', '', false], ['Проект ✓', 'Проект: решено самостоятельно', 'solved', false],
      ]);
      const project = render('#start?topic=p1').html;
      assert.equal(summary(project), 'Проект · решено 4 из 8 · все миссии');
      assert.deepEqual(strips(project)[8].map(([, , , current]) => current), [...Array(8).fill(false), true]);
      raw = null;
    });

    await t.test('the page says when the record cannot be read or stored', () => {
      raw = null;
      assert.doesNotMatch(render('#start').text, /Не удалось|не читается/);
      raw = 'не JSON';
      // The closed list must not hide this message.
      assert.match(render('#start').html, /<\/details><div role="status"><p class="note">Запись о занятиях не читается/);
      assert.match(render('#start').text, /Запись о занятиях не читается\. Она оставлена без изменений\. Новые отметки пропадут, если обновить страницу/);
      Object.defineProperty(globalThis.window, 'localStorage', { get() { throw new Error('SecurityError'); } });
      assert.match(render('#start').text, /Не удалось сохранить отметку в этом браузере\. Дойти до конца можно, но отметка пропадёт, если обновить страницу или закрыть вкладку\./);
      // These two texts also stand on the page of the project.
      assert.doesNotMatch(readFileSync(new URL('../src/FirstSteps.tsx', import.meta.url), 'utf8'), /для этой миссии пока нет|Миссию можно пройти до конца/);
    });

    await t.test('an unfinished entry is not an attempt, and the verdict repeats the stored result', () => {
      const events: string[] = [];
      const say = (answers: number[], before: Result | null, after: Result | null) => judge('m2', 'A', answers, before, (event: string) => { events.push(event); return after; });
      for (const [answers, unfinished, field] of [[[NaN, NaN], [0, 1], 'Новый итог'], [[20, NaN], [1], 'Итог вырос на'], [[19.5, 2], [0], 'Новый итог']] as [number[], number[], string][])
        assert.deepEqual(say(answers, null, null), { passed: false, text: `«${field}»: введи целое число цифрами.`, unfinished });
      assert.deepEqual(events, []);
      assert.equal(say([19, 1], null, null).text, 'Пока нет. Ты прибавил 1 один раз. Но тыкв две, и дороже стала каждая.');
      assert.equal(say([20, 2], null, 'alone').text, 'Верно. Ты решил это сам, с первой попытки.');
      assert.equal(say([20, 2], null, 'corrected').text, 'Теперь верно. Это решение после исправления.');
      assert.equal(say([20, 2], null, 'hinted').text, 'Верно. Это решение с подсказкой.');
      assert.equal(say([20, 2], null, null).text, 'Верно. Но решение уже показано, поэтому отметки нет.');
      assert.equal(say([20, 2], 'hinted', 'hinted').text, `Верно. ${same}`);
      assert.deepEqual(events, ['wrong', 'right', 'right', 'right', 'right', 'right']);
      // The choice of mission 4 follows its field. A right number without the choice is not an attempt.
      assert.deepEqual(judge('m4', 'A', [30, NaN], null, () => assert.fail('stored')), { passed: false, text: '«Что ты менял, когда считал ответ?» — выбери один ответ.', unfinished: [1] });
      // The roles of mission 7 stand between its three numbers and its choice.
      const role = judge('m7', 'A', [4, 2, 8, 0, NaN, 2, 3, NaN], null, () => assert.fail('stored'));
      assert.deepEqual(role, { passed: false, text: '«сколько орехов за один жетон» — выбери, что это.', unfinished: [4, 7] });
      assert.equal(judge('m7', 'A', [4, 2, 8, 0, 1, 2, 3, NaN], null, () => assert.fail('stored')).text, '«Когда менялась настройка?» — выбери один ответ.');
      assert.deepEqual(judge('p1', 'A', [6, 2, NaN, 2, 0], null, () => assert.fail('stored')), { passed: false, text: '«Общий промах на них же, если бы правило ответило 5»: введи целое число цифрами.', unfinished: [2] });
      assert.deepEqual(judge('p1', 'A', [6, 2, 2, 2, NaN], null, () => assert.fail('stored')), { passed: false, text: '«Представь, что эти записи настоящие. Что стоит сделать дальше?» — выбери один ответ.', unfinished: [4] });
    });

    // No DOM in these tests: these were seen in a browser at 1280 and 390 px.
    await t.test('a plain link keeps the address of the open mission, and an unfinished answer gets the focus', () => {
      const source = readFileSync(new URL('../src/FirstSteps.tsx', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
      assert.match(source, /if \(window\.location\.hash === '#start' && mission !== 'm1'\) keepAddress\(mission\);/);
      assert.match(source, /removeEventListener\('hashchange', apply\);\n  \}, \[mission\]\);/);
      assert.match(source, /if \(judged\.unfinished\.length\) form\.querySelectorAll<HTMLElement>\('input, select'\)\[judged\.unfinished\[0\]\]\.focus\(\);/);
      // The message of an unfinished answer also stands at that answer and is scrolled into view; the answer refers to it only after the focus has left.
      // Without one the status line with the verdict is, and that line follows the form.
      assert.match(source, /\(form\.querySelector\('\.first-steps-gap'\) \?\? form\.nextElementSibling\)\?\.scrollIntoView\(\{ block: 'nearest' \}\);\n    setLeft\(false\);/);
      assert.match(source, /<\/form>\n(?: *\{\/\*[^\n]*\n)? *<p id=\{`\$\{id\}-message`\} role="status"/);
      // The second click of a double click neither changes an option nor checks again.
      assert.match(source, /<form key=\{instance\} [^\n]*onClick=\{event => \{ if \(event\.detail > 1\) event\.preventDefault\(\); \}\}>/);
      // Its press does not take the focus from the unfinished answer, but in a field it selects the number.
      assert.match(source, /onMouseDown=\{event => \{ if \(event\.detail > 1 && !\(event\.target as Element\)\.closest\('input, select'\)\) event\.preventDefault\(\); \}\}/);
      // The second press of a double click on a button that has moved away does not take its focus.
      assert.match(source, /<section className="panel first-steps-step" [^\n]*onMouseDown=\{event => \{ if \(event\.detail > 1 && document\.activeElement\?\.matches\('button'\)\) event\.preventDefault\(\); \}\}>/);
      // New help is scrolled into view, and a double click opens one help only.
      assert.match(source, /if \(shown \|\| detail > 1\) return;\n    flushSync\([^\n]*\n[^\n]*\n    currentTarget\.scrollIntoView\(\{ block: 'nearest' \}\);\n    help\.current\?\.children\[opened\]\.scrollIntoView\(\{ block: 'nearest' \}\);/);
      // So does a held Enter: the same button opens the next help.
      assert.match(source, /onClick=\{openHelp\} onKeyDown=\{event => \{ if \(event\.repeat && event\.key === 'Enter'\) event\.preventDefault\(\); \}\}/);
      assert.match(source, /<div ref=\{help\} aria-live="polite">\n      \{\[\.\.\.hints, solution\]/);
      // Shift+Tab stops at a field with its label in view.
      assert.match(readFileSync(new URL('../src/first-steps.css', import.meta.url), 'utf8'), /\.first-steps-answers :is\(input,select\)\{scroll-margin-block:3\.75rem\}/);
      for (const place of ['{field}{gap(index)}<input', '</select>{gap(fields.length + index)}', '</label>)}{gap(choiceIndex)}</fieldset>']) assert.ok(source.includes(place), place);
      // An option that comes true by luck gets no verdict: «Прогноз подтвердился» would praise the wrong reason, and the other verdict would be false.
      // The pressed button wins over the status line when a low window cannot hold both.
      assert.match(source, /status\.current\?\.scrollIntoView\(\{ block: 'nearest' \}\);\n[^\n]*\n    button\.scrollIntoView\(\{ block: 'nearest' \}\);/);
      assert.match(source, /correct: choice === lucky \? null : choice === correct/);
      assert.equal(missions.m8.predict.options[missions.m8.predict.lucky!], 'Нет, точно');
      // An empty menu is an unfinished answer, not role 0.
      assert.match(source, /value === '' \? NaN : Number\(value\)/);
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
      const numbers = (text: string) => (text.match(/\d+/g) ?? []).map(Number);
      for (const [id, instance, inStory, inSolution] of [
        ['m6', 'A', [...missExamples.A.flat(), 2, 3], ['общий промах 2', 'общий промах 4', 'Лучше настройка 2.']], ['m6', 'B', [...missExamples.B.flat(), 2, 3], ['общий промах 5', 'общий промах 2', 'Лучше настройка 3.']],
        ['m7', 'A', [...searches.A.examples.flat(), ...searches.A.settings, searches.A.input], ['4, 0, 4, 8', 'Выбрана настройка 2', '4 × 2 = 8']], ['m7', 'B', [...searches.B.examples.flat(), ...searches.B.settings, searches.B.input], ['10, 5, 0, 5', 'Выбрана настройка 4', '5 × 4 = 20']],
        ['m8', 'A', [3, 3, 9, 1, 3, 2, 6, 3, 9, 1, 6], ['4 × 3 = 12', 'правило Г даёт 9', 'не различить']], ['m8', 'B', [4, 8, 4, 5], ['5 + 4 = 9', '5 × 2 = 10', 'Вход 4 не помогает: оба дают 8']],
      ] as [MissionId, InstanceId, number[], string[]][]) {
        const { story, hints, solution: worked } = missions[id].cases[instance];
        assert.deepEqual(numbers(story.join(' ')), inStory, `${id} ${instance}`);
        for (const part of inSolution) assert.ok(worked.includes(part), `${id} ${instance}: ${part}`);
        for (const text of [...story, ...hints]) for (const part of [...inSolution, /[Лл]учше настройка|[Вв]ыбран|[Оо]бщий промах \d|= (?:12|15|18|10)\b/]) assert.ok(typeof part === 'string' ? !text.includes(part) : !part.test(text), `${id} ${instance}: «${text}» names the answer`);
      }
      for (const [instance, inSolution] of [['A', ['2 × 3 = 6', '0 + 2 = 2']], ['B', ['3 × 3 = 9', '0 + 4 = 4']]] as const) {
        const { story, hints, choice, solution: worked } = missions.p1.cases[instance];
        for (const part of inSolution) assert.ok(worked.includes(part), `p1 ${instance}: ${part}`);
        for (const text of [...story, ...hints]) assert.doesNotMatch(text, /(?:отвечает|промах|=) \d/, `p1 ${instance}: «${text}» names the answer`);
        for (const option of choice!.options) assert.doesNotMatch(option, /\d|посередине/, `p1 ${instance}: «${option}» names the answer`);
      }
    });
  } finally { globalThis.window = originalWindow; console.error = originalError; await server.close(); }
});
