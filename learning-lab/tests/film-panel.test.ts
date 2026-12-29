import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

test('the film panel: caption line under the video, start card, closed new case and help, no end panel before the end', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } })
  try {
    const { SharedTopicFilm } = await server.ssrLoadModule('/src/GenerativeTopicFilms.tsx')
    const { Exercise } = await server.ssrLoadModule('/src/ui.tsx')
    const film = (canRestore: boolean) => renderToStaticMarkup(h(SharedTopicFilm, { slug: 'vaeposterior', example: { canRestore, onApply() {}, onRestore() {} } }))
    const html = film(false)
    const place = (part: string) => { assert.equal(html.split(part).length, 2, `${part} appears once`); return html.indexOf(part) }

    assert.match(html, /<\/video><p class="film-caption" aria-hidden="true"><\/p>/)
    const order = ['<summary>Условия примера', '▶ Смотреть ролик', '<video', 'class="film-caption"', '<nav class="lesson-animation-chapters"', '<summary>Текст и числа', '<summary>Новый случай', 'Применить числа ролика в лаборатории', 'Вернуть мои настройки', '<summary>Помощь с видео']
    assert.deepEqual(order.map(place), order.map(place).sort((a, b) => a - b))

    assert.match(html, /<button type="button" hidden="">Вернуть мои настройки</)
    assert.match(film(true), /<button type="button">Вернуть мои настройки</)

    assert.doesNotMatch(html, /<details open/, 'open details push the first control of the lab down')
    assert.match(html, /<span class="eyebrow">Новый случай<\/span>/)
    assert.match(renderToStaticMarkup(h(Exercise, { question: '?', options: ['1', '2'], correct: 0, explanation: '' })), /<span class="eyebrow">Проверьте себя<\/span>/)

    // Only the two helpers are folded: the text version and the return of the settings keep a place of their own.
    const help = html.slice(html.indexOf('<details class="film-service">'))
    assert.match(help, /^<details class="film-service"><summary>Помощь с видео<\/summary><button type="button">Видео не запускается\?<\/button><details><summary>Просмотр и возврат настроек<\/summary><p class="note">[^<]*<\/p><\/details><\/details>/)
    assert.doesNotMatch(html, /Ролик закончился/)
  } finally { await server.close() }
})

test('the end panel stands directly under the video, before the chapters', () => {
  const source = readFileSync(new URL('../src/LessonAnimation.tsx', import.meta.url), 'utf8');
  assert.ok(source.indexOf('className="film-end"') > source.indexOf('className="film-caption"'));
  assert.ok(source.indexOf('className="film-end"') < source.indexOf('className="lesson-animation-chapters"'));
});

// No DOM in these tests: both were seen in a browser at 1280 and 390 px, with a blocked mp4 and with a film played to its end.
test('a film refused before the first render shows the message, and the end is reported once: by the focus or by the status', () => {
  const source = readFileSync(new URL('../src/LessonAnimation.tsx', import.meta.url), 'utf8');
  assert.match(source, /if \(videoRef\.current\?\.error\) \{ showFallback\(\); return \}/);
  assert.match(source, /setEnded\(document\.activeElement === video \? 'focus' : 'status'\)/);
  assert.match(source, /if \(ended === 'focus'\) endPanel\.current\?\.focus\(\)/);
  assert.match(source, /\(playMessage \|\| ended === 'status'\) && <p>/);
});

// Checked in a browser; here only the source, because these tests have no DOM.
test('the answer stays hidden before the first play, and a seek or a play shows the caption line', () => {
  const film = readFileSync(new URL('../src/LessonAnimation.tsx', import.meta.url), 'utf8');
  assert.doesNotMatch(film, /\bposter=/, 'the poster shows the answer');
  assert.match(film, /onSeeking=\{\(\) => \{ setEnded\(false\); setStarted\(true\) \}\}/);
  assert.match(film, /else \{ setStarted\(true\); setQuestionOpen\(false\)/);
  assert.match(film, /onFocus=\{\(\) => setOpened\(true\)\}/);
  assert.match(film, /function continueVideo\(\) \{\s*setOpened\(true\)/);
});

test('a chart measures itself again, a status settles, both sliders and the menu groups stay connected', () => {
  const source = (name: string) => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8');
  assert.match(source('ui.tsx'), /\[xmin, xmax, ymin, ymax, empty\]/);
  assert.match(source('useSettled.ts'), /setSettled\(text\)/);
  assert.match(source('LiveNeuron.tsx'), /value=\{w2\}[^>]*onChange=\{setW2\}/);
  assert.match(source('App.tsx'), /key=\{`\$\{group\}\/\$\{info\.group\}`\}/);
});
