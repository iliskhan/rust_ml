import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createElement as h, type ComponentType, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer, type ViteDevServer } from 'vite';
import { optionOrder } from '../src/optionOrder.ts';

type Outline = typeof import('../src/LessonOutline.tsx');
type Prediction = typeof import('../src/PredictionExperiment.tsx');
type Exercise = typeof import('../src/ActionExercise.tsx');
let server: ViteDevServer, outline: Outline, prediction: Prediction, exercise: Exercise;
before(async () => {
  server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  outline = await server.ssrLoadModule('/src/LessonOutline.tsx') as Outline;
  prediction = await server.ssrLoadModule('/src/PredictionExperiment.tsx') as Prediction;
  exercise = await server.ssrLoadModule('/src/ActionExercise.tsx') as Exercise;
});
after(() => server.close());

test('the outline marks the last part whose heading is above 40 % of the window', () => {
  const { currentPart } = outline;
  assert.equal(currentPart([-900, 72, 900], 800), 1, 'a click puts the heading at 72 px');
  assert.equal(currentPart([500, 900, 1300], 800), -1, 'before the first part');
  assert.equal(currentPart([-900, 320, 900], 800), 1, 'on the line');
  assert.equal(currentPart([-900, 321, 900], 800), 0, 'scrolled up into the previous part');
  assert.equal(currentPart([-900, null, 100, null], 800), 2, 'a part that is not loaded is skipped');
  assert.equal(currentPart([null, null], 800), -1);
});

test('the outline keeps the part that was clicked when the position alone would mark another one', () => {
  const { currentPart } = outline;
  assert.equal(currentPart([72, 72, 900], 800, 0), 0, 'two headings side by side');
  assert.equal(currentPart([-900, 100, 600], 800, 2, true), 2, 'the page ends before the heading reaches the line');
  assert.equal(currentPart([-900, 100, 600], 800, 2), 1, 'the learner scrolled up from the clicked part');
  assert.equal(currentPart([-10, 200, 900], 800, 0), 1, 'the learner scrolled down from the clicked part');
});

test('the outline is a named nav with one button per part and marks nothing before it knows the positions', () => {
  const html = renderToStaticMarkup(h(outline.LessonOutline, { items: [{ id: 'a', label: 'Первая' }, { id: 'b', label: 'Вторая' }] }));
  assert.match(html, /^<nav [^>]*aria-label="[^"]+"/);
  assert.deepEqual([...html.matchAll(/<button type="button" disabled="">([^<]+)<\/button>/g)].map(match => match[1]), ['Первая', 'Вторая']);
  assert.doesNotMatch(html, /aria-current/);
});

// No DOM in these tests: the row was seen in a browser at 320, 390 and 1280 px with real Shift+Tab keys.
test('the row keeps the focused button in view, returns to the marked one, and a focus in the stuck row does not scroll the page', () => {
  const read = (name: string) => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8'), source = read('LessonOutline.tsx');
  assert.match(source, /querySelector<HTMLElement>\(':focus-visible'\) \?\? marked\(\)\), \[current\]\)/);
  assert.match(source, /onBlur=\{event => \{ if \(!event\.currentTarget\.contains\(event\.relatedTarget\)\) show\(marked\(\)\); \}\}/);
  // The margin must cancel exactly the padding of the page, and only where that padding exists.
  const css = read('learning-ux.css'), scope = 'html:has(.lesson-body:not([hidden])>.lesson-outline)';
  const padding = css.split(`${scope}{scroll-padding-top:`)[1]?.split('}')[0];
  assert.ok(padding && css.includes(`${scope} .lesson-outline button{scroll-margin-top:-${padding}}`));
});

// Seen in a browser at 320 and 390 px with real Shift+Tab keys and with a mouse press.
test('the path of a concept dialog shows the link that a keyboard reader reaches', () => {
  assert.match(readFileSync(new URL('../src/KnowledgeExplorer.tsx', import.meta.url), 'utf8'), /onFocus=\{event => \{ if \(event\.target\.matches\(':focus-visible'\)\) event\.target\.scrollIntoView\(\{ block: 'nearest', inline: 'nearest' \}\); \}\}/);
});

type Props = Parameters<Prediction['PredictionExperiment']>[0];
const base: Props = { question: 'Что изменится?', options: ['Вырастет', 'Упадёт', 'Останется'], run: () => ({ correct: true, before: '1', after: '2', explanation: 'Объяснение.' }) };
const labels = (html: string) => [...html.matchAll(/<input[^>]*type="radio"[^>]*\/>([^<]*)</g)].map(match => match[1]);

test('«Пока не знаю» is always the last answer and appears only on request', () => {
  const firsts = new Set<number>();
  for (const options of [base.options, ['На 1', 'На 3', 'На 4'], ['2', '3', '6'], ['7', '9', '12'], ['Да', 'Нет']]) {
    const shuffled = optionOrder(options).map(index => options[index]);
    firsts.add(optionOrder(options)[0]);
    assert.deepEqual(labels(renderToStaticMarkup(h(prediction.PredictionExperiment, { ...base, options, unsure: 'Пока не знаю' }))), [...shuffled, 'Пока не знаю']);
    assert.deepEqual(labels(renderToStaticMarkup(h(prediction.PredictionExperiment, { ...base, options }))), shuffled);
  }
  assert.ok(firsts.size > 1, 'the examples cover only one order');
});

/** The server renderer applies a state change made during the render, so a test can press controls without a DOM. */
function press(props: Props, answer: string) {
  type Node = ReactElement<{ children?: unknown; onChange?: () => void; onClick?: () => void }>;
  const nodes = (node: unknown): Node[] => Array.isArray(node) ? node.flatMap(nodes) : node && typeof node === 'object' && 'props' in node ? [node as Node, ...nodes((node as Node).props.children)] : [];
  const steps = [
    (all: Node[]) => all.find(node => node.type === 'label' && [node.props.children].flat().includes(answer))!.props.children as Node[],
    (all: Node[]) => all.filter(node => node.type === 'button'),
  ];
  const Driver: ComponentType = () => {
    const tree = prediction.PredictionExperiment(props), target = steps.shift()?.(nodes(tree))[0].props;
    (target?.onChange ?? target?.onClick)?.();
    return tree;
  };
  return renderToStaticMarkup(h(Driver));
}

test('the fixed texts suit an experiment without a slider and without a change', () => {
  const before = renderToStaticMarkup(h(prediction.PredictionExperiment, base)), after = press(base, 'Вырастет');
  assert.match(before, /<p class="note">Сначала — прогноз\./);
  assert.match(after, /<dt>В начале опыта<\/dt><dd>1<\/dd><dt>В конце опыта<\/dt><dd>2<\/dd>/);
  for (const html of [before, after]) assert.doesNotMatch(html, /действи|ползун/i);
});

test('the answers close to the guess, and to what happened only when the experiment names it', () => {
  const show = (answer: string, right?: number) => press({ ...base, unsure: 'Пока не знаю', run: () => ({ ...base.run(0), correct: false, right }) }, answer);
  const lines = (html: string) => html.match(/<p class="prediction-answer">(.*?)<\/p>/)![1];
  const named = show('Упадёт', 0);
  assert.equal(lines(named), 'Прогноз: <strong>Упадёт</strong><br/>Получилось: <strong>Вырастет</strong>');
  assert.equal(lines(show('Упадёт')), 'Прогноз: <strong>Упадёт</strong>');
  assert.equal(lines(show('Пока не знаю', 2)), 'Прогноз: <strong>Пока не знаю</strong><br/>Получилось: <strong>Останется</strong>');
  assert.deepEqual(labels(named), []);
  assert.match(named, /<p class="prediction-question">Что изменится\?<\/p>/);
});

test('each of the two cards has one filled button', () => {
  const filled = (html: string) => [...html.matchAll(/<button [^>]*class="primary"[^>]*>([^<]*)</g)].map(match => match[1]);
  assert.deepEqual(filled(renderToStaticMarkup(h(prediction.PredictionExperiment, base))), ['Проверить на опыте']);
  assert.deepEqual(filled(press(base, 'Вырастет')), []);
  const task = { title: 'Задание', goal: '', startingConditions: '', hint: '', task: '', stateKey: '', onStart() {}, check: () => ({ passed: false, feedback: '' }) };
  assert.deepEqual(filled(renderToStaticMarkup(h(exercise.ActionExercise, task))), ['Начать задание']);
});

// No DOM in these tests: seen in a browser at 1280, 844, 390, 360 and 320 px on #start and #neuron.
test('the result is scrolled into view only after a press, the focused button stays, and a double click does not clear the result', () => {
  const source = readFileSync(new URL('../src/PredictionExperiment.tsx', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
  assert.match(source, /if \(!moved\.current\) return;[^]*?\.current\?\.focus\(\{ preventScroll: result !== null \}\);\n[^\n]*\n    answer\.current\?\.scrollIntoView\(\{ block: 'nearest' \}\);\n    again\.current\?\.scrollIntoView\(\{ block: 'nearest' \}\);\n  \}, \[result\]\);/);
  assert.match(source, /<p ref=\{answer\} className="prediction-answer">/);
  assert.match(source, /<button ref=\{again\} type="button" onClick=\{event => \{ if \(event\.detail > 1\) return;/);
});

test('an answer without a guess runs the experiment with -1 and gets the explanation without a verdict', () => {
  const calls: number[] = [];
  const show = (answer: string, correct: boolean | null) => press({ ...base, unsure: 'Пока не знаю', run: choice => { calls.push(choice); return { ...base.run(choice), correct }; } }, answer);
  // Even when `run` compares -1 with the right answer and returns false.
  assert.match(show('Пока не знаю', false), /<p class="note">Хорошо\. Посмотрим вместе\. Объяснение\.<\/p>/);
  assert.match(show('Упадёт', false), /<p class="feedback-retry">Результат отличается от прогноза\. Объяснение\.<\/p>/);
  const right = show('Вырастет', true);
  assert.match(right, /<p class="feedback-correct">Прогноз подтвердился\. Объяснение\.<\/p>/);
  // The button repeats the same numbers, so it must not promise a new case.
  assert.match(right, />Повторить этот опыт<\/button>/);
  assert.deepEqual(calls, [-1, 1, 0]);
});
