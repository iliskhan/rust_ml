import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createElement as h, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { chapterOpenings } from '../src/chapterOpenings.ts';
import { practiceChapterIds } from '../src/practice/placement.ts';

test('every opening belongs to a chapter and has four texts without editor notes', () => {
  const topics = [...practiceChapterIds.advanced!, ...practiceChapterIds.frontiers!];
  assert.ok(Object.keys(chapterOpenings).length > 0);
  for (const [topic, opening] of Object.entries(chapterOpenings)) {
    assert.ok(topics.includes(topic), `${topic}: no such chapter`);
    for (const name of ['why', 'example', 'first', 'main'] as const) {
      assert.ok(opening[name]?.trim(), `${topic}: ${name} is empty`);
      assert.doesNotMatch(opening[name], /undefined|\[lab text/, `${topic}: ${name}`);
    }
  }
});

test('a chapter shows its opening above the lab, its main idea below it and the name of the next chapter; quoted labels exist in the lab', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  const originalWindow = globalThis.window, originalError = console.error;
  const location = { hash: '' };
  globalThis.window = { location, addEventListener() {}, removeEventListener() {} } as unknown as Window & typeof globalThis;
  // The server renderer warns about effects; browsers do not use this renderer.
  console.error = () => {};
  try {
    const { LearningProvider } = await server.ssrLoadModule('/src/learning-context.tsx');
    const { PracticeCloudProvider } = await server.ssrLoadModule('/src/practice/PracticeCloudProvider.tsx');
    const render = (component: ComponentType) => renderToStaticMarkup(h(LearningProvider, null, h(PracticeCloudProvider, null, h(component)))).replace(/<(?!div[^>]* data-\w+-lab=)[^>]*>/g, ' ').replace(/\s+/g, ' ');
    let checked = 0;
    for (const [lesson, file] of [['advanced', 'AdvancedArchitecturesCourse'], ['frontiers', 'FrontierCourse']] as const) {
      const source = readFileSync(new URL(`../src/${file}.tsx`, import.meta.url), 'utf8');
      const labs = new Map([...source.matchAll(/const (\w+) = lazy\(\(\) => import\('\.\/(\w+)'\)\.then\(m => \(\{ default: m\.(\w+) \}\)\)\)/g)].map(([, name, module, exported]) => [name, { module, exported }]));
      const chapters = [...source.matchAll(/\{ title: '([^']+)', subtitle: '([^']+)', component: (\w+) \}/g)].map(([, title, subtitle, lab]) => ({ title, subtitle, ...labs.get(lab)! }));
      assert.equal(chapters.length, practiceChapterIds[lesson]!.length, file);
      const Course = (await server.ssrLoadModule(`/src/${file}.tsx`))[file] as ComponentType;
      for (const [index, topic] of practiceChapterIds[lesson]!.entries()) {
        location.hash = `#${lesson}?topic=${topic}`;
        const page = render(Course), chapter = chapters[index], opening = chapterOpenings[topic];
        const parts = [` ${chapter.title}: ${chapter.subtitle} `, ...(opening ? [opening.why, opening.example, opening.first] : []), '-lab=', ...(opening ? [opening.main] : []), 'Открыть практику', index ? `← ${chapters[index - 1].title} ` : '← Предыдущая лаборатория ', chapters[index + 1] ? ` Дальше: ${chapters[index + 1].title} →` : ' Следующая лаборатория →'];
        const places = parts.map(part => page.indexOf(part));
        assert.ok(places.every((place, i) => place > (places[i - 1] ?? -1)), `${topic}: ${JSON.stringify(parts.map((part, i) => [part.slice(0, 40), places[i]]))}`);
        if (!opening) { assert.doesNotMatch(page, /Сначала\.|Главное\./, topic); continue; }
        const labels = [...opening.first.matchAll(/«([^»]+)»/g)].map(match => match[1]);
        const Lab = (await server.ssrLoadModule(`/src/${chapters[index].module}.tsx`))[chapters[index].exported] as ComponentType;
        const text = render(Lab);
        for (const label of labels) { assert.ok(text.includes(label), `${topic}: the lab has no «${label}»`); checked++; }
      }
    }
    assert.ok(checked >= 16, `${checked} labels checked`);
  } finally { globalThis.window = originalWindow; console.error = originalError; await server.close(); }
});
