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

test('VAE, GAN, Diffusion, GNN and RL: chapter line, main idea after the question, one filled button on and none in the last chapter; experiments: a list with subtitles that folds', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  const originalWindow = globalThis.window, originalError = console.error;
  const location = { hash: '' };
  globalThis.window = { location, addEventListener() {}, removeEventListener() {} } as unknown as Window & typeof globalThis;
  // The server renderer warns about effects; browsers do not use this renderer.
  console.error = () => {};
  try {
    const { LearningProvider, useLearningActive } = await server.ssrLoadModule('/src/learning-context.tsx');
    const { PracticeCloudProvider } = await server.ssrLoadModule('/src/practice/PracticeCloudProvider.tsx');
    const courses: Record<string, ComponentType> = {
      vae: (await server.ssrLoadModule('/src/VAECourse.tsx')).VAECourse, gan: (await server.ssrLoadModule('/src/GANCourse.tsx')).GANCourse,
      diffusion: (await server.ssrLoadModule('/src/DiffusionCourse.tsx')).DiffusionCourse, gnn: (await server.ssrLoadModule('/src/GNNCourse.tsx')).GNNCourse, rl: (await server.ssrLoadModule('/src/RLCourse.tsx')).RLCourse,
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

    const { ChapterShell } = await server.ssrLoadModule('/src/ChapterShell.tsx');
    const titles = ['Полный Transformer', 'BPE', 'SwiGLU'], subtitles = ['градиенты', 'правила', 'вентиль'];
    const Probe = ({ title }: { title: string }) => h('i', null, `${title}: ${useLearningActive()}`);
    const experiments = (hash: string, chapter: number) => {
      location.hash = hash;
      return renderToStaticMarkup(h(LearningProvider, null, h(PracticeCloudProvider, null, h(ChapterShell, { lessonId: 'advanced', titles, subtitles, experiments: [{ title: 'Текст', from: 0, to: 2 }, { title: 'Слои', from: 2, to: 3 }], chapter, onChange() {}, heading: { current: null }, children: titles.map(title => h(Probe, { key: title, title })) }))));
    };
    const open = experiments('#advanced', 1), folded = experiments('#advanced?topic=unit.advanced.swiglu', 2);
    assert.ok(open.includes('<div hidden=""><i>Полный Transformer: false</i></div><div><i>BPE: true</i></div><div hidden=""><i>SwiGLU: false</i></div>'), 'only the open chapter is shown and works');
    assert.ok(open.includes('<details class="experiment-list" open=""><summary><span>Опыт 2 из 3: BPE · </span>Все опыты</summary>'), 'a plain address shows the list');
    assert.ok(folded.includes('<details class="experiment-list"><summary><span>Опыт 3 из 3: SwiGLU · </span>Все опыты</summary>'), 'the address of an experiment folds the list');
    assert.ok(folded.includes('>Опыт 3 из 3</p><h2 class="chapter-title" tabindex="-1">SwiGLU: вентиль</h2>'));
    assert.deepEqual([...open.matchAll(/<button type="button" aria-pressed="(\w+)"[^>]*><strong>([^<]*)<\/strong> <span>([^<]*)/g)].map(match => match.slice(1)), titles.map((title, i) => [String(i === 1), `${i + 1}. ${title}`, subtitles[i]]));
    assert.deepEqual([...open.matchAll(/<optgroup label="([^"]*)">(.*?)<\/optgroup>/g)].map(match => [match[1], [...match[2].matchAll(/>([^<]+)</g)].map(option => option[1])]), [['Текст', ['1. Полный Transformer — градиенты', '2. BPE — правила']], ['Слои', ['3. SwiGLU — вентиль']]]);
  } finally { globalThis.window = originalWindow; console.error = originalError; await server.close(); }
});
