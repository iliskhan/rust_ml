import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { routeSteps, studyRoutes, type CurriculumTopic, type StudyRoute } from '../src/curriculum.ts';
import { explanationHref, lessonRoute } from '../src/lesson-routing.ts';
import { lessonList } from '../src/lessonList.ts';
import { practiceChapterIds } from '../src/practice/placement.ts';

test('narrow screens get a button that controls the lesson links instead of a list that navigates on input', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  const original = globalThis.window;
  globalThis.window = { location: { hash: '#loss', pathname: '/', search: '' } } as unknown as Window & typeof globalThis;
  try {
    const { App } = await server.ssrLoadModule('/src/App.tsx');
    const menu = () => renderToStaticMarkup(createElement(App)).match(/<aside.*?<\/aside>/s)![0], sidebar = menu();
    assert.doesNotMatch(sidebar, /<select/);
    assert.match(sidebar, /<button type="button" class="mobile-lesson-nav" aria-expanded="false" aria-controls="lesson-nav">Разделы: Функции потерь.*<\/button><nav id="lesson-nav" class="desktop-lesson-nav"/);
    assert.match(sidebar, /href="#loss" aria-current="page"/);
    const links = [...sidebar.matchAll(/<a href="#([a-z0-9]+)"[^>]*><span>([^<]+)</g)].map(([, id, title]) => ({ id, title }));
    assert.equal(links.length, 21);
    assert.deepEqual(links, lessonList.map(({ id, title }) => ({ id, title })));

    const folded = (html: string) => [...html.matchAll(/<details class="nav-group"( open="")?><summary class="nav-group-title">([^<]+)<\/summary>/g)].map(([, open, title]) => `${title}${open ? ' open' : ''}`);
    const groups = ['После основ: виды сетей · 1', 'После основ: текст · 3', 'Генерация · 3', 'Графы и действия · 2', 'Свежие идеи (по выбору) · 1', 'Справка · 2'];
    assert.deepEqual(folded(sidebar), groups);
    window.location.hash = '#vae';
    assert.deepEqual(folded(menu()), groups.map(title => title === 'Генерация · 3' ? `${title} open` : title), 'only the group of the current lesson is open');
  } finally { globalThis.window = original; await server.close(); }
});

test('a lesson shows its place on the chosen route, and one card leads out of it to the next step', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  const originalWindow = globalThis.window, originalError = console.error;
  // The server renderer warns about effects; browsers do not use this renderer.
  console.error = () => {};
  try {
    const { App } = await server.ssrLoadModule('/src/App.tsx');
    /** `route` undefined: the browser refuses storage. */
    const page = (hash: string, route?: string | null) => {
      globalThis.window = { location: { hash, pathname: '/', search: '' }, ...(route === undefined ? {} : { localStorage: { getItem: (key: string) => key === 'rustml-study-route' ? route : null } }) } as unknown as Window & typeof globalThis;
      const html = renderToStaticMarkup(createElement(App)), card = html.match(/<nav class="lesson-next" aria-label="Что дальше">(.*?)<\/nav>/s)?.[1];
      return { html, line: html.match(/<p class="lesson-route">(.*?)<\/p>/)?.[1], strip: html.match(/<details class="lesson-meta"( open="")?>.*?<\/details>/s)?.[0], card, label: card?.match(/^<span>(.*?)<\/span>/)?.[1], next: card?.match(/<a class="lesson-next-step" href="([^"]+)">/)?.[1], back: !!card?.includes('<a href="#curriculum">Все шаги маршрута</a>') };
    };
    const href = (step: CurriculumTopic) => step.chapter ? explanationHref(step.lesson!, step.chapter) : `#${step.lesson}`;

    for (const without of [undefined, null, '']) {
      const { line, card, back } = page('#loss', without);
      assert.equal(line, undefined, 'nobody has chosen a route');
      assert.equal(card, '<span>Следующий раздел</span><a class="lesson-next-step" href="#backprop">Обратный проход →</a>');
      assert.equal(back, false);
    }
    assert.equal(page('#vae', 'beginner').label, 'Следующий раздел', 'a lesson outside the route');
    for (const route of [null, ...studyRoutes.map(item => item.id)]) {
      assert.equal(page('#start', route).card, '<span>Другой раздел</span><a class="lesson-next-step lesson-next-quiet" href="#neuron">Сразу к уроку «Нейрон и слои» →</a>');
      for (const hash of ['#map', '#refresh', '#practice', '#sources']) assert.deepEqual(page(hash, route).card, undefined, hash);
    }

    const loss = page('#loss', 'beginner');
    assert.deepEqual([loss.line, loss.label, loss.next, loss.back], ['Маршрут «Начать с нуля»: шаг 2 из 9', 'Следующий шаг маршрута', '#backprop', true]);
    const network = page('#network', 'beginner');
    assert.deepEqual([network.line, network.label, network.next], ['Маршрут «Начать с нуля»: шаги 5, 6 и 8 из 9', 'Следующий шаг маршрута', href(routeSteps('beginner')[8]!)]);
    assert.ok(network.card!.includes('</span><a href="#network?concept=overfitting" aria-haspopup="dialog">Шаг 7: переобучение →</a><a class="lesson-next-step"'), 'a step without a lesson has its own link');
    assert.doesNotMatch(loss.card!, /concept=/);
    const training = page('#network', 'training');
    assert.deepEqual([training.line, training.label], ['Маршрут «Понять обучение»: шаги 3, 4, 5 и 7 из 9', 'Следующий шаг маршрута']);
    assert.match(training.card!, />Шаг 6: переобучение →</);
    const last = page('#architectures', 'beginner');
    assert.deepEqual([last.line, last.label, last.next, last.back], ['Маршрут «Начать с нуля»: шаг 9 из 9', 'Это последний шаг маршрута', undefined, true]);
    assert.equal(page('#transformer', 'transformer').next, href(routeSteps('transformer')[5]!));
    const advanced = page('#advanced', 'transformer');
    assert.deepEqual([advanced.line, advanced.label, advanced.next], ['Маршрут «Дойти до Transformer»: шаги 7–8 из 8', 'Маршрут заканчивается в этом уроке', undefined]);

    for (const { id } of studyRoutes) {
      const steps = routeSteps(id as StudyRoute).filter(step => step.lesson);
      if (!steps.length) continue;
      const opened = [href(steps[0]!)];
      for (let next: string | undefined; (next = page(opened.at(-1)!, id).next) && opened.length <= steps.length;) {
        assert.notEqual(lessonRoute(next).lessonId, lessonRoute(opened.at(-1)!).lessonId, `${id}: the card of ${opened.at(-1)} leads to the open page`);
        opened.push(next);
      }
      assert.equal(lessonRoute(opened.at(-1)!).lessonId, steps.at(-1)!.lesson, `${id}: ${opened.join(' → ')}`);
      assert.deepEqual(steps.filter(step => !opened.some(place => lessonRoute(place).lessonId === step.lesson)), [], `${id}: the cards pass by a lesson of the route`);
    }

    for (const { id, need, level } of lessonList) {
      const { html, strip } = page(`#${id}`, null), topics = practiceChapterIds[id]?.length;
      assert.equal(html.includes('class="lesson-header"'), id !== 'map', `${id}: only the home page has its own heading`);
      assert.equal(html.includes('<div class="lesson-header"><svg class="lesson-picture"'), !!level, `${id}: picture beside the title`);
      assert.equal(!!strip, !!need, id);
      if (!strip) continue;
      assert.ok(strip.startsWith(`<details class="lesson-meta"><summary>Что нужно знать и чему научитесь · ${level}</summary>`), `${id}: closed`);
      assert.equal(strip.match(/<dt>В уроке<\/dt><dd>(\d+) (?:тема|темы|тем) с практикой/)?.[1], topics && String(topics), id);
    }
    assert.match(page('#neuron', null).strip!, /<dd>3 темы с практикой<\/dd>/);
  } finally { globalThis.window = originalWindow; console.error = originalError; await server.close(); }
});

// No DOM in these tests: the behaviour itself was seen in a browser at 1280, 390 and 320 px.
test('the shell keeps the address of the open chapter and the last place, and the tab title names the chapter', () => {
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  assert.match(app, /if \(l\.id === lesson\.id && !\([^)]*\)\) event\.preventDefault\(\)/, 'a click on the current lesson must not drop ?topic');
  assert.match(app, /if \(id !== 'refresh' && lessonInfo\.has\(id\)\) rememberPlace\(/, '«Продолжить» leads to the last lesson, not to the cards');
  assert.match(app, /if \(lessonInfo\.has\(id\)\) rememberOpened\(browserStorage, id\);/, 'an unknown address is not an opened lesson');
  assert.match(app, /closest\('details'\)\?\.setAttribute\('open', ''\)/, 'a group that the reader folded opens for the next lesson in it');
  assert.match(app, /const handle = \(event: HashChangeEvent\) => \{\s*remember\(\);[^}]*if \(next\.id === previousRoute\.current\) \{/, 'a chapter link inside the open lesson is a new place too');
  assert.match(app, /useLayoutEffect\(\(\) => \{ document\.title = /, 'the title of the lesson comes first');
  assert.match(readFileSync(new URL('../src/useCourseSection.ts', import.meta.url), 'utf8'), /useEffect\(\(\) => \{[^;]*heading\.current\.closest\('\[hidden\]'\)[^;]*return;\s*document\.title = [^;]*;\s*\}\);/, 'then the open course adds its chapter, also when the reader returns to it; a hidden course does not');
});

// Seen in a browser at 1280 and 390 px: a reload, Back between lessons and between chapters, Back to the home page.
test('the history entry keeps the reading place, and the concept link of the card gets the focus back', () => {
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  assert.match(app, /if \(entryPlace\(\) === undefined\) return;\s*setEntryPlace\(readingPlace\(/, 'a late scrollend does not write into the entry of a link');
  assert.match(app, /window\.location\.hash === '#network'[^]{0,200}rememberPlace\(browserStorage, explanationHref\('network', places\[0\]\)\)/, 'the plain address of #network is its first chapter for «Продолжить»');
  assert.match(app, /if \(event\.isTrusted\) enter\(\);/, 'a click on a link to the open chapter moves');
  assert.match(app, /visit\?\.type === 'reload' \? reloadHash\(/, 'only a reload changes a bare address');
  assert.match(app, /event\.preventDefault\(\);\s*openConcept\(place\.concept!\.id, event\.currentTarget\);/);
});

test('a part with its own address is a chapter: the course files say no «раздел» with a number', () => {
  for (const name of ['DiffusionCourse.tsx', 'VAECourse.tsx', 'GANCourse.tsx', 'GNNCourse.tsx', 'RLCourse.tsx', 'TransformerCourse.tsx', 'transformerOpenings.ts', 'lessonList.ts'])
    assert.doesNotMatch(readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8'), /раздел[а-я]* \d/i, name);
});

// Seen in a browser at 700, 390 and 320 px with real Tab and Shift+Tab keys and with a mouse.
test('on a phone the page keeps the height of the header row free for every jump and focus', () => {
  const read = (name: string) => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
  const styles = read('styles.css'), ux = read('learning-ux.css'), sticky = '(max-width:800px) and (min-height:561px){\n';
  const row = styles.match(/#root>\.site-header\{height:([\d.]+rem)/)![1];
  assert.ok(styles.includes(`@media screen and ${sticky}  :root{--bar-1:${row}}\n  html{scroll-padding-top:calc(var(--bar-1) + `), 'pages without the row of the lesson too');
  assert.ok(styles.includes(`@media screen and ${sticky}  .site-header,.sidebar{position:fixed}\n`), 'the row sticks exactly where the page knows its height');
  assert.ok(ux.includes('.lesson-body>.lesson-outline{position:sticky;top:var(--bar-1);'));
  const phone = ux.split(`@media${sticky}`)[1].split('\n}')[0];
  assert.match(phone, /\{scroll-padding-top:calc\(5rem \+ var\(--bar-1\)\)\}/);
  assert.match(phone, /\.lesson-outline button\{scroll-margin-top:calc\(-5rem - var\(--bar-1\)\)\}/, 'the opposite of the padding: "-calc(...)" is not valid CSS');
});
