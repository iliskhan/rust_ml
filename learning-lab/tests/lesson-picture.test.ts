import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { lessonList } from '../src/lessonList.ts';

test('every lesson has its own wordless picture, and the service pages have none', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  try {
    const { LessonPicture, hasPicture } = await server.ssrLoadModule('/src/LessonPicture.tsx');
    const pictures = new Set<string>();
    for (const { id, level } of lessonList) {
      const svg = renderToStaticMarkup(createElement(LessonPicture, { id }));
      assert.equal(hasPicture(id), !!level, id);
      if (!level) { assert.equal(svg, '', id); continue; }
      assert.match(svg, /^<svg class="lesson-picture" viewBox="0 0 160 96" aria-hidden="true"><g/, id);
      assert.doesNotMatch(svg, /<(?!\/?(?:svg|g|path)\b)|>[^<]|NaN|undefined|stroke|fill|style/, id);
      pictures.add(svg);
    }
    assert.equal(pictures.size, 15);
    for (const id of ['', 'toString', 'no-such-lesson']) assert.equal(renderToStaticMarkup(createElement(LessonPicture, { id })), '', id);
  } finally { await server.close(); }
});

test('the pictures share one line weight, four data colours and one grey', () => {
  const css = readFileSync(new URL('../src/lesson-picture.css', import.meta.url), 'utf8');
  assert.deepEqual(css.match(/stroke-width:[^;}]+/g), ['stroke-width:3']);
  assert.deepEqual([...css.matchAll(/color:(var\(--d\d|#)/g)].map(match => match[1]), ['#', 'var(--d1', 'var(--d2', 'var(--d3', 'var(--d4']);
});
