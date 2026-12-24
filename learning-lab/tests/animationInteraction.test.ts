import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { answerFeedback, chapterFrame, createSharedFilmCopy, crossesAnimationQuestion, leaveFullscreen, saveAnimationSettings } from '../src/animationInteraction.ts'

const source = (name: string) => readFileSync(new URL(`../src/${name}`, import.meta.url), 'utf8')

test('film questions interrupt playback once at the crossing, never a seek or a paused chapter', () => {
  assert.equal(crossesAnimationQuestion(13.9, 14.1, 14, true, false), true)
  assert.equal(crossesAnimationQuestion(0, 24, 14, true, true), false)
  assert.equal(crossesAnimationQuestion(13.9, 14.1, 14, false, false), false)
  assert.equal(crossesAnimationQuestion(14.1, 14.3, 14, true, false), false)
  assert.equal(crossesAnimationQuestion(20, 2, 14, true, false), false)
})

test('a film question leaves the fullscreen of the video, which would hide it', async () => {
  const calls: string[] = []
  const page = (fullscreenElement: object | null, exit = async () => {}) => ({ fullscreenElement: fullscreenElement as Element | null, exitFullscreen: () => { calls.push('document'); return exit() } })
  const phone = (webkitDisplayingFullscreen: boolean) => ({ webkitDisplayingFullscreen, webkitExitFullscreen: () => { calls.push('phone') } })
  await leaveFullscreen(page(null), {})
  await leaveFullscreen(page(null), phone(false))
  assert.deepEqual(calls, [], 'an ordinary page stays as it is')
  await leaveFullscreen(page({}), phone(true))
  assert.deepEqual(calls.splice(0), ['document'])
  await leaveFullscreen(page({}, () => Promise.reject(new TypeError('not in fullscreen'))), {})
  assert.deepEqual(calls.splice(0), ['document'], 'a refused exit does not stop the question')
  await leaveFullscreen(page(null), phone(true))
  assert.deepEqual(calls, ['phone'])
  assert.match(source('LessonAnimation.tsx'), /video\.pause\(\)\s+void leaveFullscreen\(document, video\)\.then\(/)
})

test('film apply preserves the first full snapshot and does not share mutable arrays', () => {
  const original = { tracks: [{ params: [1, 2], step: 8 }], selected: 1 }
  const saved = saveAnimationSettings(null, original)
  original.tracks[0].params[0] = 9
  assert.deepEqual(saved, { tracks: [{ params: [1, 2], step: 8 }], selected: 1 })
  assert.equal(saveAnimationSettings(saved, { tracks: [{ params: [7], step: 0 }], selected: 0 }), saved)
})

test('films over one shared state never return the numbers of another film', () => {
  const film = { world: 'film' }, own = { world: 'own' }, later = { world: 'later' }
  let copy = createSharedFilmCopy(film)
  assert.deepEqual(copy.apply(own), film)
  copy.apply(film)
  assert.deepEqual(copy.restore(film, film), own, 'apply A, apply B, restore B')
  assert.deepEqual(copy.restore(own, own), own, 'then restore A')
  copy = createSharedFilmCopy(film)
  copy.apply(own); copy.apply(later)
  assert.deepEqual(copy.restore(later, film), later, 'work done after film A belongs to the learner')
  assert.deepEqual(copy.restore(own, later), own)
  copy = createSharedFilmCopy(film)
  copy.apply(film)
  assert.deepEqual(copy.restore(film, later), film, 'the learner may own the same numbers as the film')
  copy.apply(own); copy.apply(film); copy.restore(own, film)
  assert.deepEqual(copy.restore(film, later), later, 'the copy is already returned')
  copy = createSharedFilmCopy(film)
  copy.apply(own); copy.apply(film); copy.restore(film, film)
  assert.deepEqual(copy.restore(own, later), later, 'work continued after film B returned the state stays when film A is restored')
  copy.apply(later)
  assert.deepEqual(copy.restore(own, film), own, 'a new application starts over')
  // Selecting another node of the film's graph does not make the graph the learner's own.
  const graph = createSharedFilmCopy({ world: 'film', node: 2 }, ({ world }) => world)
  graph.apply({ world: 'own', node: 0 }); graph.apply({ world: 'film', node: 4 })
  assert.deepEqual(graph.restore({ world: 'film', node: 4 }, { world: 'film', node: 2 }), { world: 'own', node: 0 })
  assert.match(source('GNNCourse.tsx'), /createSharedFilmCopy<FilmGraph>\(.+\(\{ adjacency, features, model \}\) => \(\{ adjacency, features, model \}\)\)/)
})

test('playback from the question chapter still meets the question', () => {
  type Chapter = { start: number; frame: number }
  const films: { name: string; time: number; chapters: Chapter[] }[] = [
    // Films whose chapters live in tsx files.
    { name: 'neuron', time: 22.8, chapters: [{ start: 18, frame: 22 }, { start: 26, frame: 34 }] },
    { name: 'attention', time: 21.8, chapters: [{ start: 18, frame: 24 }, { start: 26, frame: 33 }] },
    { name: 'backprop', time: 17, chapters: [{ start: 12, frame: 14 }, { start: 18, frame: 29 }] },
    { name: 'descent and xor', time: 14, chapters: [{ start: 10, frame: 14 }, { start: 18, frame: 24 }] },
    { name: 'rope and generation', time: 20.5, chapters: [{ start: 18, frame: 21 }, { start: 26, frame: 29 }] },
    { name: 'heads', time: 28, chapters: [{ start: 26, frame: 29 }, { start: 36, frame: 39 }] },
  ]
  const root = new URL('../animations/', import.meta.url)
  for (const name of readdirSync(root)) {
    const file = new URL(`${name}/fixture.json`, root)
    const lesson = existsSync(file) && JSON.parse(readFileSync(file, 'utf8')).lesson
    if (lesson) films.push({ name, time: lesson.question.time, chapters: lesson.chapters })
  }
  assert.equal(films.length, 6 + 63)
  for (const { name, time, chapters } of films) {
    const opened = chapters.filter(chapter => chapter.start <= time).at(-1)!, frame = chapterFrame(opened, time)
    assert.ok(frame >= opened.start && frame <= opened.frame, name)
    assert.equal(crossesAnimationQuestion(frame, time + .2, time, true, false), true, `${name}: the question is skipped`)
    for (const chapter of chapters.filter(chapter => chapter.start > time)) assert.equal(chapterFrame(chapter, time), chapter.frame, name)
  }
})

test('a wrong answer names the correct option once', () => {
  const question = { options: ['Нулевой', 'Одна треть.'], correct: 1, explanation: 'Scores равны.' }
  assert.equal(answerFeedback(question, 1), 'Верно. Scores равны.')
  assert.equal(answerFeedback(question, 0), 'Разберём ответ. Правильный ответ: «Одна треть». Scores равны.')
  assert.equal(answerFeedback({ options: ['Нет', 'Да'], correct: 0, explanation: 'Нет, сумма остаётся прежней.' }, 1), 'Разберём ответ. Нет, сумма остаётся прежней.')
})

test('film snapshots hold experiment settings, not open panels', () => {
  const flags = /\b(?!set[A-Z])\w+(?:Open|Opened|Visited)\b|\bshow\w+Scene\b/g, found: string[] = []
  let films = 0
  for (const name of readdirSync(new URL('../src/', import.meta.url)).filter(name => name.endsWith('.tsx'))) {
    const text = source(name)
    for (const match of text.matchAll(/<(?:Core|Generative)TopicFilm\b|\b(?:useFrontierFilm|useAnimationExample)\(/g)) {
      // The opening tag or the argument list, up to its own closing bracket.
      const start = match.index + match[0].length
      let end = start, depth = 0
      while (depth > 0 || !'>)'.includes(text[end])) { if ('([{'.includes(text[end])) depth++; else if (')]}'.includes(text[end])) depth--; end++ }
      films++
      found.push(...new Set([...text.slice(start, end).matchAll(flags)].map(flag => `${name}: ${flag[0]}`)))
    }
  }
  assert.ok(films > 30, `${films} films found`)
  assert.deepEqual(found, [])
})

test('both films of the neuron lesson restore the same settings of the learner', () => {
  const lesson = source('Foundations.tsx').split(/^export function /m).find(part => part.startsWith('NeuronLesson'))!
  assert.equal(lesson.split('useAnimationExample(').length - 1, 1, 'one snapshot per shared state')
})

test('the player renders live regions before their messages, rounded tables and a named jump target', async () => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } })
  try {
    const { SharedTopicFilm } = await server.ssrLoadModule('/src/GenerativeTopicFilms.tsx')
    const { useFrontierFilm } = await server.ssrLoadModule('/src/FrontierTopicFilms.tsx')
    const example = { canRestore: false, onApply() {}, onRestore() {} }
    const generative = renderToStaticMarkup(h(SharedTopicFilm, { slug: 'vaeposterior', example }))
    const frontier = renderToStaticMarkup(h(() => useFrontierFilm('speculative', {}, () => {}).animation))
    for (const html of [generative, frontier]) {
      assert.ok(html.split('<div role="status"></div>').length > 2)
      assert.doesNotMatch(html, /<t[dh][^>]*>(?:-?\d+\.\d+|[^<]*\d,\d{7,})</, 'raw number in a table')
    }
    assert.match(frontier, /<p id="speculative-controls"[^>]* tabindex="-1">Ваш опыт<\/p>/)
  } finally { await server.close() }
})
