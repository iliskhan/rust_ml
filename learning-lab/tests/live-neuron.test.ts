import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

test('the live neuron: sum, scale, names of the parts, and grey only for the output 0', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  const originalWindow = globalThis.window;
  try {
    const { neuronSum, axisRange, axisX, NeuronFigure, LiveNeuron } = await server.ssrLoadModule('/src/LiveNeuron.tsx');
    assert.equal(neuronSum(3, 2, 2, -1, 1), 5);
    assert.equal(neuronSum(3, 2, 1, -3, 1), -2);
    assert.equal(neuronSum(1, 2, 1.2, -.8, .4), 0, 'no float noise');

    const lab = { x1: 1, x2: 2, w1: .8, w2: -.4, b: .5 };
    assert.deepEqual(axisRange([0, .8, 0, .5]), [-4, 4]);
    assert.deepEqual(axisRange([0, 6, 2, 3]), [-15, 16]);
    assert.deepEqual(axisRange([0, .8, 0, .5], true), [-15, 16]);
    // The drawing has no viewBox: a place is a percentage of its width. Weights (−3, −3) and (3, 3) reach the two ends.
    for (let w1 = -3; w1 <= 3; w1++) for (let w2 = -3; w2 <= 3; w2++) for (const stop of [3 * w1, 3 * w1 + 2 * w2, neuronSum(3, 2, w1, w2, 1)]) {
      const place = axisX(stop, axisRange([], true));
      assert.ok(place >= 0 && place <= 100, `weights ${w1}, ${w2}: ${stop} stands at ${place} %`);
    }
    assert.ok((axisX(.8, [-4, 4]) - axisX(0, [-4, 4])) / 100 * 250 >= 25, 'the first arrow of the lab in a drawing 250 px wide');

    const figure = (props: object) => renderToStaticMarkup(h(NeuronFigure, props));
    const start = figure({ x1: 3, x2: 2, w1: 2, w2: -1, b: 1, wide: true });
    assert.match(start, /^<svg class="neuron-figure" role="img" aria-label="Три слагаемых на числовой оси: 6, −2 и 1\. Сумма 5, выход 5\."/);
    for (const text of ['3·2 = 6', '2·(−1) = −2', '+1', 'сумма 5', 'ReLU', '→ выход 5', '−15', '0', '16']) assert.ok(start.includes(`>${text}</text>`), text);
    assert.equal(start.split('stroke-dasharray').length - 1, 1, 'only the negative arrow is dashed');
    assert.doesNotMatch(start, /nf-off/);

    const closed = figure({ x1: 3, x2: 2, w1: 1, w2: -3, b: 1, wide: true });
    assert.match(closed, />сумма −2<.*class="nf-off"[^>]*>→ выход 0</);
    const sigmoid = figure({ ...lab, output: .622, activation: 'сигмоида' });
    assert.match(sigmoid, />−4<.*>4<.*>сигмоида<.*class="nf-out"[^>]*>→ выход 0,622</);
    assert.doesNotMatch(sigmoid, /nf-off/);

    globalThis.window = { location: { hash: '', pathname: '/', search: '' } } as unknown as Window & typeof globalThis;
    const live = renderToStaticMarkup(h(LiveNeuron, { task: 'Задание', caption: 'Подпись' })), text = live.replace(/<[^>]*>/g, '');
    assert.ok(text.includes('3·2 + 2·(−1) + 1 = 5 → выход 5'), text);
    assert.match(live, /<p>Задание<\/p>.*<p class="ln-caption">Подпись<\/p>/);
    assert.match(live, /<p class="visually-hidden" role="status"><\/p>/, 'an opened page says nothing');
  } finally { globalThis.window = originalWindow; await server.close(); }
});
