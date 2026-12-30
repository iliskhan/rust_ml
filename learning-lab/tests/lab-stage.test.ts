import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

// The place of the stage, its sticking and one status per five key presses were seen in a browser at 320, 390, 860 and 1280 px.
test('the stage holds the picture and an empty status, and a tone colours a slider', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  try {
    const { LabStage } = await server.ssrLoadModule('/src/LabStage.tsx');
    const { Range } = await server.ssrLoadModule('/src/ui.tsx');
    const stage = (props: object) => renderToStaticMarkup(h(LabStage, props, h('svg', { role: 'img' })));
    const status = '<p class="visually-hidden" role="status"></p>';
    assert.equal(stage({ now: 'Сейчас: MSE = 0,5' }), `<div class="lab-stage"><svg role="img"></svg>${status}</div>`, 'an opened page says nothing');
    assert.equal(stage({ loose: true }), `<div class="lab-stage lab-stage-loose"><svg role="img"></svg>${status}</div>`);

    const range = (tone?: number) => renderToStaticMarkup(h(Range, { label: 'Вход x₂', value: 1, min: -3, max: 3, tone, onChange() {} }));
    assert.match(range(2), /^<div class="range-control range-control-toned" style="--tone:var\(--d2\)">/);
    assert.match(range(), /^<div class="range-control"><span/);
  } finally { await server.close(); }
});
