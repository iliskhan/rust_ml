import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createElement as h, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { courseMain } from '../src/courseMain.ts';
import { practiceChapterIds } from '../src/practice/placement.ts';
import { bellmanSweep, DEFAULT_MDP } from '../src/rlMath.ts';

test('the five courses have 25 main ideas, one per chapter, each under 30 words', () => {
  assert.deepEqual(Object.keys(courseMain), ['vae', 'gan', 'diffusion', 'gnn', 'rl']);
  for (const [lesson, lines] of Object.entries(courseMain)) {
    assert.equal(lines.length, 5, lesson);
    assert.equal(lines.length, practiceChapterIds[lesson].length, lesson);
    for (const line of lines) assert.ok(line.trim() && line.split(/\s+/).length < 30, line);
  }
  assert.equal(new Set(Object.values(courseMain).flat()).size, 25);
});

test('the rule of RL chapter 2: the reward of a move plus γ times the value of the next cell', () => {
  const values = Array(DEFAULT_MDP.width * DEFAULT_MDP.height).fill(0), next = DEFAULT_MDP.start + 1;
  values[next] = 1;
  const right = bellmanSweep({ ...DEFAULT_MDP, slip: 0 }, values).q[DEFAULT_MDP.start][1];
  assert.equal(DEFAULT_MDP.stepReward, -.04);
  assert.equal(DEFAULT_MDP.gamma, .9);
  assert.ok(Math.abs(right - .86) < 1e-12, String(right));
});

test('VAE and GAN: chapter line, main idea after the question, one filled button on and none in the last chapter', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  const originalWindow = globalThis.window, originalError = console.error;
  const location = { hash: '' };
  globalThis.window = { location, addEventListener() {}, removeEventListener() {} } as unknown as Window & typeof globalThis;
  // The server renderer warns about effects; browsers do not use this renderer.
  console.error = () => {};
  try {
    const { LearningProvider } = await server.ssrLoadModule('/src/learning-context.tsx');
    const { PracticeCloudProvider } = await server.ssrLoadModule('/src/practice/PracticeCloudProvider.tsx');
    const courses: Record<string, ComponentType> = {
      vae: (await server.ssrLoadModule('/src/VAECourse.tsx')).VAECourse, gan: (await server.ssrLoadModule('/src/GANCourse.tsx')).GANCourse,
    };
    for (const [lesson, Course] of Object.entries(courses)) for (const [i, topic] of practiceChapterIds[lesson].entries()) {
      location.hash = `#${lesson}?topic=${topic}`;
      const page = renderToStaticMarkup(h(LearningProvider, null, h(PracticeCloudProvider, null, h(Course))));
      assert.ok(page.includes(`>Глава ${i + 1} из 5</p><h2 class="chapter-title" tabindex="-1">`), topic);
      assert.deepEqual([...page.matchAll(/<p class="chapter-main"><strong>Главное\.<\/strong> ([^<]*)<\/p>/g)].map(match => match[1]), [courseMain[lesson][i]], topic);
      const places = ['class="exercise"', 'class="chapter-main"', 'Открыть практику', 'class="chapter-actions'].map(part => page.lastIndexOf(part));
      assert.ok(places.every((place, at) => place > (places[at - 1] ?? -1)), `${topic}: ${places}`);
      const [actions] = page.match(/<div class="chapter-actions[^>]*>.*?<\/div>/)!;
      const buttons = [...actions.matchAll(/<button type="button"([^>]*)>([^<]*)</g)].map(match => `${match[1].trim()}|${match[2].replaceAll('\u00a0', ' ')}`);
      const titles = [...page.matchAll(/aria-pressed="(?:true|false)"[^>]*>\d\. ([^<]*)<\/button>/g)].map(match => match[1]);
      assert.equal(titles.length, 5);
      assert.deepEqual(buttons, [
        ...i < 4 ? [`class="primary"|Дальше: ${titles[i + 1]} · ${i + 2} из 5 →`] : [],
        ...i > 0 ? [`|← ${titles[i - 1]}`] : [],
      ], topic);
      assert.equal(page.includes('data-more-chapters'), i < 4, topic);
    }
  } finally { globalThis.window = originalWindow; console.error = originalError; await server.close(); }
});
