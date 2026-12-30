import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createElement as h, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer, type ViteDevServer } from 'vite';
import { curriculum, routeSteps, topicsForRoute, type StudyRoute } from '../src/curriculum.ts';
import { lessonList, lessonTitle } from '../src/lessonList.ts';

type Item = { type: unknown; props: Record<string, any> };
const originalWindow = globalThis.window, originalError = console.error;
const stored = new Map<string, string>(), location = { hash: '' };
let server: ViteDevServer, blocked = false;
let CurriculumView: () => ReactNode, ConceptSearch: (props: { open: boolean; onOpenChange: () => void; lessonId: string }) => ReactNode, LearningProvider: (props: { children?: ReactNode }) => ReactNode;
let searchList: (query: string) => { hits: { kind: string; id: string; title: string }[]; enter: number; status: string };

before(async () => {
  server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  globalThis.window = {
    location, localStorage: {
      getItem: (key: string) => { if (blocked) throw new Error('blocked'); return stored.get(key) ?? null; },
      setItem: (key: string, value: string) => { if (blocked) throw new Error('blocked'); stored.set(key, value); },
    },
  } as unknown as Window & typeof globalThis;
  // The server renderer warns about effects; browsers do not use this renderer.
  console.error = () => {};
  ({ CurriculumView } = await server.ssrLoadModule('/src/CurriculumView.tsx') as any);
  ({ ConceptSearch, searchList } = await server.ssrLoadModule('/src/ConceptSearch.tsx') as any);
  ({ LearningProvider } = await server.ssrLoadModule('/src/learning-context.tsx') as any);
});
after(async () => { globalThis.window = originalWindow; console.error = originalError; await server.close(); });

/** The HTML of the page and its elements, whose handlers a test can call. */
function render(route?: StudyRoute, records: Record<string, string> = {}) {
  stored.clear();
  for (const [key, value] of Object.entries(records)) stored.set(key, value);
  if (route) stored.set('rustml-study-route', route);
  const items: Item[] = [];
  const collect = (node: any): void => { if (Array.isArray(node)) node.forEach(collect); else if (node?.props) { items.push(node); collect(node.props.children); } };
  const Page = () => { const page = CurriculumView(); collect(page); return page; };
  return { html: renderToStaticMarkup(h(LearningProvider, null, h(Page))), items };
}
const click = (item: Item) => item.props.onClick({ button: 0, preventDefault() {}, currentTarget: { hash: item.props.href } });
const title = (id: string) => curriculum.find(topic => topic.id === id)!.title;
/** The rows of the ordered list: number, name, text and fact. */
const stepRows = (html: string) => [...html.match(/<ol class="route-rows">(.*?)<\/ol>/s)![1].matchAll(/<li class="route-row"><span class="route-number">(\d)<\/span><h3>(.*?)<\/h3><p>(.*?)<\/p>(?:<p>Раздел «.*?»<\/p>)?(?:<p class="route-fact">(.*?)<\/p>)?/g)].map(match => match.slice(1));

test('without a stored route the page shows the nine steps from zero, in order, and maths only on demand', () => {
  const { html } = render();
  const steps = html.match(/<ol class="route-rows">(.*?)<\/ol>/s)![1];
  assert.deepEqual(stepRows(html), routeSteps('beginner').map((topic, i) => [String(i + 1), topic.lesson === 'network' ? topic.title : topic.lesson ? lessonTitle(topic.lesson) : 'Переобучение', topic.summary, undefined]), 'names of the menu, and no fact without records');
  assert.match(html, /<h3>Метрики, утечки и сдвиг данных<\/h3><p>[^<]*<\/p><p>Раздел «Сеть целиком — Честная проверка»<\/p>/);
  assert.match(html, /<div class="route-row"><h3>Первые шаги<\/h3>.*<a class="route-start-link" href="#start">Открыть.*<ol class="route-rows">/s);
  for (const topic of routeSteps('beginner')) assert.ok(steps.includes(`<strong>Попробуйте.</strong> ${topic.example}`) && steps.includes(`<strong>Что здесь упрощено.</strong> ${topic.limit}`), topic.id);
  const maths = html.match(/<details><summary>Математика по требованию<\/summary>(.*)<\/details><\/section>/s)![1];
  for (const id of ['numbers-shapes', 'calculus', 'probability-language']) assert.ok(maths.includes(title(id)) && !steps.includes(title(id)), id);
  assert.doesNotMatch(html, /По выбору|Нужно до начала/);
  assert.equal(stored.size, 0, 'looking at the page is not a choice');
  for (const route of ['beginner', 'training', 'transformer'] as const) {
    const names = stepRows(render(route).html).map(row => row[1]);
    assert.equal(names.length, routeSteps(route).length);
    assert.equal(new Set(names).size, names.length, `every step of «${route}» has its own name`);
  }
});

test('a tab only shows a route; the button under the tabs stores it', () => {
  const { items, html } = render('training');
  const tabs = items.filter(item => item.type === 'button' && item.props.className !== 'route-follow');
  assert.equal(tabs.length, 5);
  for (const tab of tabs) { tab.props.onClick(); assert.equal(stored.get('rustml-study-route'), 'training', tab.props.children); }
  const pressed = (page: string) => page.match(/<button class="route-follow" aria-pressed="(true|false)">Идти по этому маршруту</)![1];
  assert.equal(pressed(html), 'true');
  const fresh = render();
  assert.equal(pressed(fresh.html), 'false', 'the beginner route is only shown');
  click(fresh.items.find(item => item.props.className === 'route-follow')!);
  assert.equal(stored.get('rustml-study-route'), 'beginner');
});

test('the steps carry the facts of the home page, and only one step is the last place', () => {
  const facts = (place: string) => stepRows(render('beginner', { 'rustml-last-lesson': place, 'rustml-opened-v1': '["loss","network"]' }).html).map(row => row[3]);
  assert.deepEqual(facts('#network?topic=unit.network.diagnostics'), [undefined, 'открыт', undefined, undefined, 'открыт', undefined, undefined, 'вы остановились здесь', undefined]);
  assert.equal(facts('#network?topic=unit.network.boundary')[5], 'вы остановились здесь', 'the button of the second chapter writes another topic of it than the step');
  assert.deepEqual(facts('#network')[4], 'вы остановились здесь', 'the first step of the section when the address names no step');
  assert.match(render(undefined, { 'rustml-last-lesson': '#start?topic=m3' }).html, /<h3>Первые шаги<\/h3><p>[^<]*<\/p><p class="route-fact">вы остановились здесь<\/p>/);
});

test('following the first button or a step stores the shown route; other cards do not', () => {
  const inOrder = (items: Item[]) => items.filter(item => String(item.props.className) === 'curriculum-open' && !item.props.target);
  const { items } = render();
  const links = [items.find(item => item.props.className === 'route-start-link')!, ...inOrder(items).slice(0, 9)];
  assert.equal(links.filter(link => link.type === 'a').length, 9, 'the first button and eight steps are links; the step «Переобучение» opens a concept');
  for (const link of links) { stored.clear(); click(link); assert.equal(stored.get('rustml-study-route'), 'beginner', String(link.props.href)); }
  for (const link of inOrder(items).slice(9)) { stored.clear(); link.props.onClick?.({}); assert.equal(stored.size, 0); }
});

test('without storage a step still opens', () => {
  const { items } = render();
  blocked = true;
  try {
    click(items.find(item => item.props.href === '#loss')!);
    assert.equal(location.hash, '#loss');
    assert.match(renderToStaticMarkup(h(LearningProvider, null, h(CurriculumView))), /<span class="route-number">9<\/span>/);
  } finally { blocked = false; }
});

test('an ordered route names what to know first and keeps the other topics closed', () => {
  const training = render('training').html;
  assert.match(training, /Нужно до начала: <span><a href="#neuron">Нейрон и слои<\/a><\/span><span>, <a href="#loss">Функции потерь<\/a><\/span>/);
  assert.equal(training.match(/<details><summary>По выбору \(13\)<\/summary>(.*)<\/details><\/section>/s)![1].match(/<li class="route-row"/g)!.length, 13);
  const transformer = render('transformer').html;
  assert.equal(stepRows(transformer).length, 8);
  assert.doesNotMatch(transformer, /Нужно до начала|Математика по требованию/);
});

test('the whole map is a catalogue with one open group; the topics after the base course say what to know', () => {
  const all = render('all').html;
  assert.deepEqual([...all.matchAll(/<details class="curriculum-stage"( open="")?><summary><h2>(.*?)<\/h2>/g)].map(match => [!!match[1], match[2]]).filter(([open]) => open), [[true, 'Как сеть учится (5)']]);
  assert.equal(all.match(/<details class="curriculum-stage"/g)!.length, 6);
  assert.equal(all.match(/<li class="route-row"/g)!.length, curriculum.length);
  const beyond = render('beyond').html, topics = topicsForRoute('beyond').length;
  assert.match(beyond, /Порядка нет\. Выбирайте по интересу: у каждой темы написано, что нужно знать\./);
  assert.equal(beyond.match(/<strong>Нужно знать перед уроком:<\/strong> [^<]{10,}<\/p>/g)!.length, topics);
  for (const html of [all, beyond]) assert.doesNotMatch(html, /<ol|Новые механизмы/);
  assert.ok(all.includes(`Раздел «${lessonTitle('frontiers')}» добавляет`));
});

test('the search dialog covers the whole textbook and lists the lessons, then the concepts before a query', () => {
  const html = renderToStaticMarkup(h(LearningProvider, null, h(ConceptSearch, { open: false, onOpenChange() {}, lessonId: 'neuron' })));
  assert.match(html, /^<button type="button" class="concept-search-trigger"[^>]*>Поиск <kbd/);
  assert.match(html, /<h2 id="([^"]+)-title">Поиск по учебнику<\/h2>/);
  assert.match(html, /placeholder="Раздел, глава или понятие"/);
  assert.match(html, /role="status"[^>]*><\/p>/, 'nothing was searched yet');
  assert.deepEqual([...html.matchAll(/<h3[^>]*>(.*?)<\/h3>/g)].map(match => match[1]), ['Разделы', 'Понятия'], 'an empty group has no heading');
  assert.deepEqual([...html.matchAll(/<li><a href="#([^"]+)">/g)].map(match => match[1]), lessonList.map(lesson => lesson.id));
  assert.equal(html.match(/<li><button /g)!.length, 51);
});

test('Enter opens the hit with exactly the typed title, otherwise the first one', () => {
  const enter = (query: string) => { const { hits, enter: index } = searchList(query); return hits[index] && `${hits[index].kind} ${hits[index].id}`; };
  assert.equal(searchList('softmax').hits[0].kind, 'chapter');
  assert.equal(enter('softmax'), 'concept softmax');
  assert.equal(enter(' Функция '), 'concept function');
  assert.equal(enter('softmx'), 'concept softmax', 'the corrected query counts');
  assert.equal(enter('lora'), 'chapter transfer');
  assert.equal(enter('ytqhjy'), 'lesson neuron');
  for (const query of ['', '  ', 'погода']) assert.equal(enter(query), undefined, query);
});

test('the status line says what was corrected and what to do when nothing is found', () => {
  assert.equal(searchList(' ytqhjy ').status, 'Ничего не найдено по «ytqhjy». Показаны результаты для «нейрон».');
  assert.equal(searchList('погода').status, 'Ничего не найдено. Попробуйте одно короткое слово, например «градиент».');
  assert.equal(searchList('почему градиент взрывается').status, 'Точного совпадения нет. Ближе всего:');
  assert.equal(searchList('softmax').status, 'Найдено: 3');
  assert.equal(searchList('вес').status, 'Показаны первые 12 результатов.', 'the list is cut there');
});
