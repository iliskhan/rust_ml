import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createElement as h, type ComponentType } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer, type Plugin, type ViteDevServer } from 'vite';
import { activate, linear, mse, optimizerStep, createOptimizerState, quadratic, sharedGraph } from '../src/math.ts';
import { neuronHeight } from '../src/lessonSceneMath.ts';
import type { PredictionResult } from '../src/PredictionExperiment.tsx';

type Shown = { question: string; options: string[]; unsure?: string; headingLevel?: number; run: (prediction: number) => PredictionResult };
const seen: { predictions: Shown[]; applied: unknown[] } = { predictions: [], applied: [] };
Object.assign(globalThis, { basePredictionsTest: seen });
/** The lessons get these two modules, so a test can run a prediction and see what it puts into the lab. */
const stubs: Record<string, string> = {
  './PredictionExperiment': 'export function PredictionExperiment(props) { basePredictionsTest.predictions.push(props); return "[prediction]"; }',
  './useAnimationExample': 'export const useAnimationExample = () => ({ canRestore: false, onApply() {}, onRestore() {}, apply(value) { basePredictionsTest.applied.push(value); } });',
};
const plugin: Plugin = { name: 'stubs', enforce: 'pre', resolveId: id => id in stubs ? `\0${id}` : undefined, load: id => stubs[id.slice(1)] };

let server: ViteDevServer, stored: string | null = null;
const originalWindow = globalThis.window, originalError = console.error;
before(async () => {
  server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, plugins: [plugin], logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  globalThis.window = { location: { hash: '', origin: 'http://localhost', pathname: '/', search: '', href: 'http://localhost/' }, localStorage: { getItem: () => stored }, addEventListener() {}, removeEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) } as unknown as Window & typeof globalThis;
  // The server renderer warns about effects; browsers do not use this renderer.
  console.error = () => {};
});
after(async () => { globalThis.window = originalWindow; console.error = originalError; Reflect.deleteProperty(globalThis, 'basePredictionsTest'); await server.close(); });

async function render(file: string, name: string) {
  const { LearningProvider } = await server.ssrLoadModule('/src/learning-context.tsx');
  const { PracticeCloudProvider } = await server.ssrLoadModule('/src/practice/PracticeCloudProvider.tsx');
  const Lesson = (await server.ssrLoadModule(`/src/${file}.tsx`))[name] as ComponentType;
  seen.predictions.length = seen.applied.length = 0;
  return renderToStaticMarkup(h(LearningProvider, null, h(PracticeCloudProvider, null, h(Lesson))));
}

const lessons: { file: string; name: string; right: string; before: string; after: string; lab: (value: never) => number; shows: string }[] = [
  { file: 'Foundations', name: 'NeuronLesson', right: 'Станет 2', before: 'b = −2: z = 3 − 2 − 2 = −1, a = 0', after: 'b = 1: z = 3 − 2 + 1 = 2, a = 2', shows: 'a = 2',
    lab: ({ x1, x2, w1, w2, bias, kind }: { x1: number; x2: number; w1: number; w2: number; bias: number; kind: 'relu' }) => activate(linear([[x1, x2]], [[w1, w2]], [bias])[0][0], kind) },
  { file: 'Foundations', name: 'LossLesson', right: 'Один промах на 2', before: 'ŷ = [0; 3; 2]: (1 + 1 + 1) / 3 = 1', after: 'ŷ = [1; 2; 1]: (0 + 0 + 4) / 3 ≈ 1,333', shows: '≈ 1,333',
    lab: (predictions: number[]) => mse(predictions, [1, 2, 3]).loss },
  { file: 'Foundations', name: 'BackpropLesson', right: 'Уменьшится', before: 'w = 0,8: p = 1,882, L = 0,389', after: 'w = 0,7: p = 1,546, L = 0,149', shows: 'L = 0,149',
    lab: ({ x, w, target }: { x: number; w: number; target: number }) => sharedGraph(x, w, target).values.loss },
  { file: 'Experiments', name: 'OptimizerLesson', right: 'Вырастет', before: 'Шаг 0: x = −3, y = 1,5, L = 13,5', after: 'Шаг 1: x = −2,1, y = −2,1, L = 19,845', shows: 'L = 19,845',
    lab: ({ lr, tracks }: { lr: number; tracks: { sgd: { state: { params: number[] } } } }) => { assert.equal(lr, .3); return quadratic(tracks.sgd.state.params).loss; } },
];

for (const { file, name, right, before, after, lab, shows } of lessons) test(`${name}: one prediction before the independent work, and its numbers are the numbers of the lab`, async () => {
  const html = await render(file, name);
  assert.equal(seen.predictions.length, 1);
  const { question, options, unsure, headingLevel, run } = seen.predictions[0];
  assert.deepEqual([unsure, headingLevel], ['Пока не знаю', 3]);
  // Prediction, then the task with a check (not in the optimizer lesson), then the task line and the sliders.
  assert.match(html, file === 'Experiments' ? /\[prediction\]<p class="lesson-intro"><strong>Попробуйте\.<\/strong>/ : /\[prediction\]<section class="action-exercise"/);
  assert.match(html, ['LossLesson', 'BackpropLesson'].includes(name) ? /<div class="lab-grid"><section class="panel"><h3[^>]*>[^<]+<\/h3><p><strong>Попробуйте\.<\/strong> [^<]+<\/p>/ : /<strong>Попробуйте\.<\/strong> [^<]+<\/p><div class="lab-grid">/);
  const results = options.map((_, choice) => run(choice)), guess = run(-1);
  assert.deepEqual(results.map(result => result.correct), options.map(option => option === right));
  if (file === 'Foundations') assert.deepEqual([...new Set([...results, guess].map(result => options[result.right ?? -1]))], [right], 'the result names what happened, also without a guess');
  assert.deepEqual([...results, guess].filter(result => result.before !== before || result.after !== after), []);
  assert.ok([...results, guess].every(result => result.explanation), question);
  assert.ok(results.every(result => result.explanation !== guess.explanation));
  if (name !== 'OptimizerLesson') assert.equal(new Set(results.map(result => result.explanation)).size, options.length, 'each wrong answer has its own explanation');
  assert.equal(seen.applied.length, options.length + 1);
  assert.ok(after.endsWith(shows) && shows.endsWith(String(+lab(seen.applied[0] as never).toFixed(3)).replace('.', ',')), 'the lab shows the result of the experiment');
});

test('the numbers in the explanations are true, and a wrong method does not give the right answer', () => {
  const sum = (b: number) => linear([[3, 1]], [[1, -2]], [b])[0][0];
  assert.deepEqual([sum(-2), sum(1), sum(0)], [-1, 2, 1]);
  assert.notEqual(activate(sum(1), 'relu'), 1, 'the answer is not the new b');
  assert.deepEqual([mse([0, 3, 2], [1, 2, 3]).loss, mse([1, 2, 1], [1, 2, 3]).loss], [1, 4 / 3]);
  const before = sharedGraph(1.2, .8, 1), after = sharedGraph(1.2, .7, 1);
  assert.deepEqual([before.values.loss, after.values.loss, before.gradients.w].map((value, i) => value.toFixed(i < 2 ? 3 : 2)), ['0.389', '0.149', '3.09']);
  const start = createOptimizerState([-3, 1.5]), { loss, grad } = quadratic(start.params), next = optimizerStep(start, grad, 'sgd', { lr: .3 });
  assert.deepEqual([loss, grad[1], +next.params[1].toFixed(9), +quadratic(next.params).loss.toFixed(9)], [13.5, 12, -2.1, 19.845]);
});

test('no page prints the answer of the optimizer prediction before it', () => {
  const source = new URL('../src/', import.meta.url);
  for (const file of readdirSync(source, { recursive: true, encoding: 'utf8' }).filter(name => /\.tsx?$/.test(name))) assert.doesNotMatch(readFileSync(new URL(file.replaceAll('\\', '/'), source), 'utf8'), /0,30: SGD|0,30 координата y|неустойчивость SGD/, file);
});

test('the final question stands above the summary, which holds its answer', async () => {
  for (const [file, name] of [...lessons.map(({ file, name }) => [file, name]), ['Experiments', 'NetworkLesson'], ['ArchitectureLesson', 'ArchitectureLesson'], ['Word2vecLab', 'Word2vecLab']]) {
    const html = await render(file, name), question = html.lastIndexOf('Проверьте себя'), summary = html.indexOf('lesson-summary');
    assert.ok(question > 0 && summary > question, name);
  }
});

test('the task line above the sliders has an answer inside their ranges', async () => {
  const output = (w1: number, b: number) => activate(linear([[2, 3]], [[w1, 1]], [b])[0][0], 'relu');
  assert.ok(output(2, -2) > 0, 'with the basket b alone never gives zero, so the basket has its own task');
  assert.deepEqual([output(2, 1), +output(-1.9, 1).toFixed(9), output(-2, 1)], [8, .2, 0]);
  const start = (b: number) => activate(linear([[1, 2]], [[.8, -.4]], [b])[0][0], 'relu');
  assert.deepEqual([start(0), start(.1) > 0], [0, true], 'the other text, with the first numbers of the lab');
  assert.match(await render('Foundations', 'NeuronLesson'), /<strong>Попробуйте\.<\/strong> Двигайте только смещение b и найдите место, где выход a меняется с нуля на число больше нуля\.<\/p>/);
  // The basket task asks to move w₁, so w₁ must not switch it off.
  const source = readFileSync(new URL('../src/Foundations.tsx', import.meta.url), 'utf8');
  assert.match(source, /const basketTask = x1 === 2 && x2 === 3 && w2 === 1 && bias === 1 && kind === 'relu'\r?\n/);
  assert.match(source, /biasSwitches = weighted > -2 && weighted <= 2\r?\n/); // b from −2 to 2 passes −weighted and leaves room above it
  assert.match(source, /<\/strong> \{basketTask \? 'Корзина даёт 8\. Двигайте вес w₁ влево\. При каком w₁ выход станет нулём\?' : /);
  const zeros = Array.from({ length: 61 }, (_, i) => (i - 30) / 10).filter(w => sharedGraph(1, w, 2).values.loss < 1e-12);
  assert.deepEqual(zeros, [-2, 1]);
  assert.match(await render('Foundations', 'BackpropLesson'), /Поставьте x = 1 и y = 2\. Двигайте только вес w и найдите два места, где потеря L равна нулю\./);
});

test('the live neuron stands between the definition and the film, and its task has two answers', async () => {
  const html = await render('Foundations', 'NeuronLesson');
  assert.match(html, /заменяет нулём\.<\/p><div class="stage live-neuron">[^]*Сделайте сумму равной 8\. Есть два способа\. Какие веса подошли\?[^]*Это новый пример: входы 3 и 2\.[^]*id="neuron-part-1"/);
  const weights = [-3, -2, -1, 0, 1, 2, 3];
  assert.deepEqual(weights.flatMap(w1 => weights.map(w2 => [w1, w2])).filter(w => linear([[3, 2]], [w], [1])[0][0] === 8), [[1, 2], [3, -1]]);
});

// Seen in a browser with real keys: every slider changes the picture at 320, 390 and 1280 px, and at 390×844 the picture stays in view.
test('the picture of a lab stands between its panels with a status of its own, and the line «Сейчас» repeats the result', async () => {
  const neuron = await render('Foundations', 'NeuronLesson'), loss = await render('Foundations', 'LossLesson'), backprop = await render('Foundations', 'BackpropLesson'), status = '<p class="visually-hidden" role="status"></p></div>';
  assert.match(neuron, new RegExp(`Сейчас: z = <strong>0,5</strong> → a = <strong>0,5</strong></p><button[^>]*>[^<]*</button></div></section><div class="lab-stage"><svg class="neuron-figure" role="img" aria-label="Три слагаемых на числовой оси: 0,8, −0,8 и 0,5\\. Сумма 0,5, выход 0,5\\.">[^]*?</svg>${status}<section class="panel"><h3 id="neuron-result"`));
  assert.match(neuron, /<details><summary>Тот же расчёт таблицей<\/summary><table/);
  assert.match(loss, new RegExp(`</section><div class="lab-stage"><div class="mse-squares">[^]*?MSE = \\(0,25 \\+ 0,25 \\+ 1\\) / 3 = 0,5</p>[^]*?${status}<section class="panel">`));
  assert.match(loss, /Сейчас: MSE = <strong>0,5<\/strong><\/p><div class="formula">[^]*?L = \(0,25 \+ 0,25 \+ 1\) \/ 3 = 0,5<\/div>/);
  assert.match(loss, new RegExp(`Сейчас: BCE = <strong>0,356675</strong></p>[^]*?<div class="lab-stage lab-stage-loose"><div class="chart">[^]*?${status}`));
  assert.equal((-Math.log(.7)).toFixed(6), '0.356675');
  assert.match(backprop, new RegExp(`Сейчас: L = <strong>0,389</strong></p>[^]*?</section><div class="lab-stage lab-stage-loose"><div[^>]*><svg class="chart"[^]*?</svg></div><p class="note">Обе стрелки из q [^<]*</p>${status}<section class="panel"><h3 id="backprop-walkthrough"`));
});

test('#backprop opens with the live graph of its first example', async () => {
  assert.match(await render('Foundations', 'BackpropLesson'), /влияния по разным путям складываются\.<\/p><div class="stage live-neuron lesson-opener">[^]*q = 3: q·q = 9, плюс q = 3\.[^]*Итого p = 12\.[^]*id="backprop-part-1"/);
});

test('every part ends with one shelf «По желанию», and its practice buttons name their topics', async () => {
  const shelf = 'По желанию</h3>', scene = '<summary>3D: ', card = 'practice-closed', practice = [shelf, card], withScene = [shelf, scene, card];
  for (const [name, parts, topics] of [
    ['NeuronLesson', [withScene, practice, practice], ['сумма и смещение', 'активация', 'слой для пакета примеров']],
    ['LossLesson', [withScene, practice], ['MSE', 'BCE']],
    ['BackpropLesson', [practice, practice], ['два пути к одной ошибке', 'проверка градиента']],
  ] as const) {
    const html = await render('Foundations', name), chunks = html.split(/<h2\b/).slice(1, -1);
    assert.deepEqual(chunks.map(chunk => chunk.match(/По желанию<\/h3>|<summary>3D: |practice-closed/g)), parts, name);
    for (const chunk of chunks) assert.doesNotMatch(chunk.slice(chunk.indexOf(shelf)), /<video|type="range"|class="lab-/, name);
    assert.deepEqual([...html.matchAll(/<button[^>]*>(Открыть практику.*?)<\/button>/g)].map(match => match[1].replace(/<[^>]*>/g, '')), topics.map(topic => `Открыть практику: ${topic}`));
  }
});

test('the parts and the summary of the three lessons are level 2, and no level is skipped', async () => {
  for (const [name, ids] of [['NeuronLesson', ['neuron-part-1', 'neuron-part-2', 'neuron-batch', 'neuron-summary']], ['LossLesson', ['loss-part-1', 'loss-part-2', 'loss-summary']], ['BackpropLesson', ['backprop-part-1', 'backprop-check', 'backprop-summary']]] as const) {
    const html = await render('Foundations', name), levels = [...html.matchAll(/<h([1-6])\b/g)].map(match => Number(match[1]));
    assert.deepEqual([...html.matchAll(/<h2\b[^>]*? id="([^"]+)"/g)].map(match => match[1]), ids);
    assert.deepEqual(levels.filter((level, i) => level > (levels[i - 1] ?? 1) + 1), [], name);
  }
});

test('the fixed height of the neuron surface holds every ReLU output of the sliders', () => {
  assert.equal(neuronHeight(3, 3, 2, 2, 2, 'relu'), 14);
  assert.match(readFileSync(new URL('../src/Foundations.tsx', import.meta.url), 'utf8'), /max:kind==='relu'\?14:1\}\]\} axisNames=\{\['x₁','x₂','a'\]\}/);
});

test('the check of an action task stands after its lab, and its live region is there before the first message', async () => {
  for (const name of ['NeuronLesson', 'LossLesson', 'BackpropLesson'])
    assert.match(await render('Foundations', name), /<section class="action-exercise"[^]*<div class="lab-grid">[^]*<div><p role="status" aria-atomic="true"><\/p><\/div>/, name);
});

test('the backprop graph shows the numbers of the forward pass, and the shown contributions add up exactly', async () => {
  const [graph] = (await render('Foundations', 'BackpropLesson')).match(/<svg class="chart"[^]*?<\/svg>/)!;
  assert.deepEqual([...graph.matchAll(/<tspan[^>]*>([^<]*)</g)].map(match => match[1]), ['1,2·0,8', '0,96', '0,922', '0,96', '1,882', '0,389']);
  assert.match(graph, /aria-label="[^"]*p = 1,882 [^"]*L = 0,389\./);
  // With three decimals every fourth sum on the slider grid is wrong in the last digit.
  const digits = ['parts.square', 'parts.identity', 'gradients.q'].map(name => Number(readFileSync(new URL('../src/Foundations.tsx', import.meta.url), 'utf8').split(`show(${name}, `)[1][0]));
  assert.equal(new Set(digits).size, 1);
  const shown = (value: number) => Number(value.toFixed(digits[0]));
  for (let x = -20; x <= 20; x++) for (let w = -30; w <= 30; w++) for (const target of [-2, -.7, 1, 4]) {
    const { qContributions, gradients } = sharedGraph(x / 10, w / 10, target);
    assert.ok(Math.abs(shown(qContributions.square) + shown(qContributions.identity) - shown(gradients.q)) < 1e-9, `x ${x}, w ${w}`);
  }
});

test('the greeting opens only after a mission and its basket gives 8', async () => {
  const greeting = async () => (await render('Foundations', 'NeuronLesson')).match(/^<details ([^>]*)><summary[^>]*>Пришли из «Первых шагов»\?[^]*?<\/details>/)!;
  assert.doesNotMatch((await greeting())[1], /open/);
  stored = JSON.stringify({ version: 1, missions: { m1: { openedAt: 1, instances: {} } } });
  const [html, attributes] = await greeting();
  stored = null;
  assert.match(attributes, /open=""/);
  assert.ok(html.replace(/<[^>]*>/g, '').includes('2 яблока по 2 балла, 3 груши по 1 баллу, добавка 1. Итог: 2 × 2 + 3 × 1 + 1 = 8.'));
  assert.match(html, /<tr><th scope="row">добавка<\/th><td>смещение<\/td><td>b<\/td><td>1<\/td><\/tr>/);
  // The button leads to the basket task, not to the sliders below it, where the sticky row hides both.
  assert.match(readFileSync(new URL('../src/Foundations.tsx', import.meta.url), 'utf8'), /onBasket=.*focusLessonSection\('neuron-task'\)[^]*<p id="neuron-task"[^>]*tabIndex=\{-1\}><strong>Попробуйте/);
  const basket = readFileSync(new URL('../src/Foundations.tsx', import.meta.url), 'utf8').match(/onBasket=.*?apply\(\{ x1: (\d), x2: (\d), w1: (\d), w2: (\d), bias: (\d), kind: 'relu' \}\)/)!.slice(1).map(Number);
  assert.deepEqual(basket, [2, 3, 2, 1, 1]);
  assert.equal(linear([[2, 3]], [[2, 1]], [1])[0][0], 8);
  // The basket of the missions gives 14.
  assert.doesNotMatch(html, /та же корзина|Те же числа/);
  // A greeting that opens later moves the text under a reader who comes back to a place below it.
  assert.doesNotMatch(readFileSync(new URL('../src/Foundations.tsx', import.meta.url), 'utf8').match(/function MissionsGreeting[^]*?\n}/)![0], /useEffect/);
});
