import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

test('the openers repeat the numbers of the lesson texts, and the side of a square is the miss', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  const originalWindow = globalThis.window;
  try {
    const { missSide, lossLines, twoPaths, pathLines, downhill, stepLines, MseSquares, LossOpener, BackpropOpener, OptimizerOpener } = await server.ssrLoadModule('/src/LessonOpener.tsx');

    assert.equal(lossLines(5).join(' '), 'Правильный ответ 3, модель сказала 5. Промах: 5 − 3 = 2. Квадрат промаха: 2·2 = 4.');
    assert.equal(lossLines(1).join(' '), 'Правильный ответ 3, модель сказала 1. Промах: 1 − 3 = −2. Квадрат промаха: (−2)·(−2) = 4.');
    assert.equal(lossLines(3).join(' '), 'Правильный ответ 3, модель сказала 3. Промах 0. Квадрат промаха: 0.');

    assert.equal(twoPaths(4).p, 20);
    assert.equal(twoPaths(3.1).p, 12.71);
    assert.equal(pathLines(3).join(' '), 'q = 3: q·q = 9, плюс q = 3. Итого p = 12.');
    assert.equal(pathLines(3.1).join(' '), 'q = 3,1: q·q = 9,61, плюс q = 3,1. Итого p = 12,71.');

    const first = downhill(2).next;
    assert.equal(first, 1.6);
    assert.equal(downhill(first).next, 1.28);
    assert.equal(stepLines(2).join(' '), 'Число 2, градиент 4. Шаг: 0,1 · 4 = 0,4. Новое число: 1,6.');
    assert.equal(stepLines(first).join(' '), 'Число 1,6, градиент 3,2. Шаг: 0,1 · 3,2 = 0,32. Новое число: 1,28.');
    // The path of the button «Шаг по кривой»: every printed line can be recomputed from the printed numbers.
    const read = (text: string) => Number(text.replace(',', '.').replace(/\.$/, ''));
    let x = 2, presses = 0;
    for (; x >= .01; x = downhill(x).next, presses++) {
      const [now, gradient, rate, factor, step, next] = stepLines(x).join(' ').match(/\d+(?:,\d+)?/g)!.map(read);
      assert.deepEqual([now, rate, factor], [x, .1, gradient]);
      assert.equal(gradient, Number((2 * now).toFixed(3)));
      assert.ok(Math.abs(step - rate * gradient) <= .000501, `${rate} · ${gradient} gives ${step}`);
      assert.equal(next, Number((now - step).toFixed(3)));
      assert.equal(next, downhill(x).next);
    }
    assert.ok(presses < 30, `${presses} presses`);
    assert.match(stepLines(1.024).join(' '), /Шаг: 0,1 · 2,048 ≈ 0,205\./, 'a rounded product is not called equal');

    const squares = (predictions: number[], targets = [1, 2, 3]) => {
      const html = renderToStaticMarkup(h(MseSquares, { targets, predictions }));
      return { html, text: html.replace(/<[^>]*>/g, ' '), sides: [...html.matchAll(/<rect width="([^"]+)em" height="([^"]+)em"/g)].map(([, width, height]) => { assert.equal(width, height); return Number(width); }) };
    };
    // Both ends of the sliders of the MSE lab.
    assert.deepEqual(squares([-1, -1, -1]).sides, [2, 3, 4]);
    assert.deepEqual(squares([5, 5, 5]).sides, [4, 3, 2]);
    assert.deepEqual(squares([1, 2, 3]).sides, [0, 0, 0]);
    assert.equal(missSide(3, 2.9), .1, 'no float noise');
    const start = squares([.5, 2.5, 2]);
    assert.deepEqual(start.sides, [.5, .5, 1]);
    assert.ok(start.text.includes('MSE = (0,25 + 0,25 + 1) / 3 = 0,5'), start.text);
    assert.match(start.html, /role="img" aria-label="Пример 1: цель 1, ответ 0,5, квадрат промаха 0,25\. Пример 2: [^"]* Пример 3: цель 3, ответ 2, квадрат промаха 1\."/);
    assert.ok(squares([1, 1, 1], [1, 1, 3]).text.includes('/ 3 ≈ 1,333'));
    const one = squares([5], [3]);
    assert.deepEqual(one.sides, [2]);
    assert.doesNotMatch(one.text, /MSE/, 'one example has no mean');
    assert.deepEqual(squares([1], [3]).sides, one.sides, 'the answers 1 and 5 give the same square');
    for (const end of [0, 6]) assert.deepEqual(squares([end], [3]).sides, [3]);

    globalThis.window = { location: { hash: '', pathname: '/', search: '' } } as unknown as Window & typeof globalThis;
    for (const [opener, lines] of [[LossOpener, lossLines(5)], [BackpropOpener, pathLines(3)], [OptimizerOpener, stepLines(2)]]) {
      const html = renderToStaticMarkup(h(opener));
      assert.match(html, /^<div class="stage /);
      assert.ok(html.replace(/<[^>]*>/g, '').includes(lines.join(' ')), html);
      assert.equal(html.split('role="img"').length, 2, 'one named drawing');
      assert.match(html, /<p class="visually-hidden" role="status"><\/p>/, 'an opened page says nothing');
    }
  } finally { globalThis.window = originalWindow; await server.close(); }
});
