import test from 'node:test'
import assert from 'node:assert/strict'
import { practiceTopics, practiceRelease } from '../src/practice/all-catalog.ts'
import { formerPracticeLabels, practiceLessonLabels } from '../src/practice/placement.ts'
import { LocalPracticeStore, practiceStorageKey } from '../src/practice/local-progress.ts'
import { readLearningProgress } from '../src/practice/progress/learning-progress.ts'
import { findPracticeTopics, latestPracticeWork } from '../src/practice/progress/practice-navigation.ts'

test('search matches all query words across topic, exercise and course, with no empty-query results', () => {
  assert.deepEqual(findPracticeTopics(practiceTopics, '  ', practiceLessonLabels), [])
  const result = findPracticeTopics(practiceTopics, '  SOFTMAX  ', practiceLessonLabels)
  assert.ok(result.length > 0)
  assert.ok(result.every(row => `${row.topic.title} ${row.exercise.title}`.toLowerCase().includes('softmax')))
  const topic = practiceTopics[0]
  const exercise = topic.exercises[1]
  const byExercise = findPracticeTopics([topic], exercise.title, practiceLessonLabels)
  assert.equal(byExercise[0].exercise.id, exercise.id, 'a matching transfer exercise is opened directly')
  assert.equal(findPracticeTopics([topic], `${practiceLessonLabels[topic.lessonId]} ${topic.title}`, practiceLessonLabels)[0].topic.id, topic.id)
  assert.deepEqual(findPracticeTopics(practiceTopics, 'softmax неттакогослова', practiceLessonLabels), [])
})

test('search treats е and ё as one letter, in the query and in the titles', () => {
  const ids = (query: string) => findPracticeTopics(practiceTopics, query, practiceLessonLabels).map(row => row.topic.id)
  for (const [plain, dotted] of [['пересчет', 'пересчёт'], ['мертвая', 'мёртвая']]) {
    assert.ok(ids(plain).length > 0, plain)
    assert.deepEqual(ids(plain), ids(dotted))
  }
})

test('a word that no title contains is looked up in the search of the textbook', () => {
  const ids = (query: string) => findPracticeTopics(practiceTopics, query, practiceLessonLabels).map(row => row.topic.id)
  assert.equal(ids('внимание')[0], 'unit.transformer.attention')
  assert.equal(ids('свёртка')[0], 'unit.architecture.cnn')
  assert.ok(ids('диффузия').slice(0, 5).every(id => id.startsWith('unit.diffusion.')))
  assert.deepEqual(['лора', 'кэш', 'функция активации'].map(query => ids(query)[0]), ['unit.advanced.lora', 'unit.transformer.cache', 'unit.neuron.activation'])
  assert.ok(ids('смещение').some(id => id.startsWith('unit.neuron.')))
  assert.equal(new Set(ids('внимание')).size, ids('внимание').length)
  assert.deepEqual(ids('погода в москве'), [])
})

test('the former lesson names still find their topics, and what they find stands first', () => {
  const ids = (query: string, ...names: Record<string, string>[]) => findPracticeTopics(practiceTopics, query, ...names).map(row => row.topic.id)
  const found = (query: string) => ids(query, formerPracticeLabels, practiceLessonLabels)
  assert.deepEqual(['xor', 'transformer', 'cnn', 'rnn'].map(query => found(query)[0]), ['unit.network.xor', 'unit.transformer.tokens', 'unit.architecture.cnn', 'unit.architecture.rnn'])
  assert.deepEqual(['новые архитектуры', 'семейства', 'новые механизмы', 'свежие идеи'].map(query => found(query).length), [10, 9, 16, 16])
  for (const query of ['xor', 'cnn', 'сеть']) assert.deepEqual([...found(query)].sort(), [...new Set([...ids(query, formerPracticeLabels), ...ids(query, practiceLessonLabels)])].sort())
})

test('continuation returns newest work across languages, scoped to owner and release, without writing', async () => {
  const values = new Map<string, string>()
  let clock = 0
  const store = new LocalPracticeStore({ getItem: key => values.get(key) ?? null, setItem: (key, value) => { values.set(key, value) } }, async (_key, action) => action(), () => new Date(Date.UTC(2026, 9, 13, 0, 0, clock++)).toISOString())
  const topics = [practiceTopics[0]]
  const scope = { releaseId: practiceRelease, exerciseId: topics[0].exercises[0].id, language: 'python' as const }
  assert.equal(latestPracticeWork(readLearningProgress(store, topics, practiceRelease)), null)
  await store.saveDraft(scope, 'guest python', 0)
  await store.saveDraft({ ...scope, language: 'rust' }, 'guest rust', 0)
  await store.recordHelp({ ...scope, ownerId: 'account-a' }, 'solution')
  await store.saveDraft({ ...scope, releaseId: 'old-release' }, 'old', 0)
  values.set(practiceStorageKey({ ...scope, language: 'javascript' }), '{broken')
  const before = [...values]
  const guest = latestPracticeWork(readLearningProgress(store, topics, practiceRelease))!
  assert.equal(guest.scope.language, 'rust')
  assert.equal(guest.scope.ownerId, undefined)
  assert.equal(latestPracticeWork(readLearningProgress(store, topics, practiceRelease, 'account-a'))?.scope.ownerId, 'account-a')
  assert.equal(latestPracticeWork(readLearningProgress(store, topics, practiceRelease, 'account-b')), null)
  assert.deepEqual([...values], before, 'navigation never rewrites drafts, history or language preference')
})
