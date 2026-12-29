import test from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { guessableQuiz, practiceTopics, practiceRelease } from '../src/practice/all-catalog.ts'
import { LocalPracticeStore, practiceStorageKey, primaryLanguageKey, type PracticeScope, type StorageLike } from '../src/practice/local-progress.ts'
import { countFirstTries, describeTopicWork, readLearningProgress, readAccountProgress } from '../src/practice/progress/learning-progress.ts'
import { latestPracticeWork, reviewQuestions } from '../src/practice/progress/practice-navigation.ts'

const subset = [{ ...practiceTopics[0], exercises: practiceTopics[0].exercises.slice(0, 2) }]
const scope: PracticeScope = { releaseId: practiceRelease, exerciseId: subset[0].exercises[0].id, language: 'python' }
function setup() {
  const values = new Map<string, string>()
  let clock = 0
  const storage: StorageLike = { getItem: key => values.get(key) ?? null, setItem: (key, value) => { values.set(key, value) } }
  const store = new LocalPracticeStore(storage, async (_name, action) => action(), () => new Date(Date.UTC(2026, 9, 13, 0, 0, clock++)).toISOString())
  return { values, storage, store }
}
const python = (store: LocalPracticeStore, ownerId?: string) => readLearningProgress(store, subset, practiceRelease, ownerId).languages[0]
const catalog = { releaseKey: practiceRelease, releaseId: 'release-uuid', topicIds: { 'semantic-topic': 'topic-uuid' } }
const row = { user_id: 'owner-a', release_id: catalog.releaseId, topic_id: 'topic-uuid', language: 'python', is_primary_language: true, required_total: 2, required_completed: 0, required_passed: 0 }

test('current complete catalog supplies 136 topics and 412 exercises separately for each language', () => {
  const { store, values } = setup()
  const result = readLearningProgress(store, practiceTopics, practiceRelease)
  assert.equal(result.primaryLanguage, 'python')
  assert.deepEqual(result.languages.map(language => language.language), ['python', 'javascript', 'rust'])
  for (const language of result.languages) {
    assert.equal(language.topics.length, 136)
    assert.deepEqual(language.counts, { exercisesTotal: 412, drafts: 0, helped: 0, quizExercises: 0, latestCorrect: 0, quizAttempts: 0, unreadable: 0 })
    assert.equal(language.topicsStarted, 0)
    assert.equal(language.continueWith, null)
  }
  assert.equal(values.size, 0, 'summary does not initialize or migrate storage')
})

test('subset and release filter out removed exercises and older release records', async () => {
  const { store } = setup()
  await store.saveDraft(scope, 'current', 0)
  await store.recordQuiz({ ...scope, releaseId: 'older-release' }, 0, true)
  await store.saveDraft({ ...scope, exerciseId: 'removed-exercise' }, 'old content', 0)
  const current = python(store)
  assert.equal(current.counts.exercisesTotal, 2)
  assert.equal(current.counts.drafts, 1)
  assert.equal(current.counts.quizAttempts, 0)
  const old = readLearningProgress(store, subset, 'older-release').languages[0]
  assert.equal(old.counts.drafts, 0)
  assert.equal(old.counts.quizAttempts, 1)
})

test('guest, accounts and languages remain isolated after reload, including primary preference', async () => {
  const { store, storage, values } = setup()
  await store.saveDraft(scope, 'guest', 0)
  await store.recordQuiz(scope, 0, true)
  await store.setPrimaryLanguage(practiceRelease, 'javascript')
  const ownerScope = { ...scope, ownerId: 'owner-a', language: 'rust' as const }
  await store.saveDraft(ownerScope, 'private rust', 0)
  await store.recordHelp(ownerScope, 'solution')
  await store.recordQuiz(ownerScope, 1, false)
  await store.setPrimaryLanguage(practiceRelease, 'rust', 'owner-a')
  const before = [...values.entries()]
  const reload = new LocalPracticeStore(storage)
  const guest = readLearningProgress(reload, subset, practiceRelease)
  assert.equal(guest.primaryLanguage, 'javascript')
  assert.equal(guest.languages[0].counts.latestCorrect, 1)
  assert.equal(guest.languages[2].counts.drafts, 0)
  const a = readLearningProgress(reload, subset, practiceRelease, 'owner-a')
  assert.equal(a.primaryLanguage, 'rust')
  assert.equal(a.languages[0].counts.drafts, 0)
  assert.deepEqual(a.languages[2].counts, { exercisesTotal: 2, drafts: 1, helped: 1, quizExercises: 1, latestCorrect: 0, quizAttempts: 1, unreadable: 0 })
  assert.equal(a.languages[2].continueWith?.scope.ownerId, 'owner-a')
  assert.deepEqual(a.languages[2].continueWith?.helpKinds, ['solution'])
  const b = readLearningProgress(reload, subset, practiceRelease, 'owner-b')
  assert.equal(b.primaryLanguage, 'python')
  assert.ok(b.languages.every(language => language.counts.drafts === 0 && language.counts.quizAttempts === 0 && language.counts.helped === 0))
  assert.deepEqual([...values.entries()], before, 'read-only reload retains all owners unchanged')
})

test('saved history is bounded, latest answer controls formative counts, and newest activity guides continuation', async () => {
  const { store } = setup()
  await store.saveDraft(scope, 'unverified code', 0)
  await store.recordHelp(scope, 'solution')
  for (let index = 0; index < 105; index++) await store.recordQuiz(scope, index % 2, index < 104)
  let result = python(store)
  assert.equal(result.counts.quizAttempts, 100)
  assert.equal(result.counts.quizExercises, 1)
  assert.equal(result.counts.latestCorrect, 0)
  assert.equal(result.continueWith?.latestQuizCorrect, false)
  const other = { ...scope, exerciseId: subset[0].exercises[1].id }
  await store.recordQuiz(other, 1, true)
  result = python(store)
  assert.equal(result.counts.latestCorrect, 1)
  assert.equal(result.counts.quizAttempts, 101)
  assert.equal(result.topicsStarted, 1)
  assert.equal(result.continueWith?.scope.exerciseId, other.exerciseId)
  assert.equal(result.continueWith?.lastActivityAt, store.read(other).history.at(-1)?.at)
  assert.ok(!('completed' in result.counts) && !('passed' in result.counts) && !('mastered' in result))
  assert.equal(readAccountProgress([row], catalog, 'owner-a')[0].completed, 0, 'local answers/help/drafts cannot close server requirements')
})

test('corrupt records and corrupt primary language remain unchanged and explicitly incomplete', async () => {
  const { store, values } = setup()
  const brokenKey = practiceStorageKey(scope)
  values.set(brokenKey, '{broken')
  values.set(primaryLanguageKey(practiceRelease), 'unknown-language')
  await store.saveDraft({ ...scope, exerciseId: subset[0].exercises[1].id }, 'readable', 0)
  const before = [...values.entries()]
  const result = readLearningProgress(store, subset, practiceRelease)
  assert.equal(result.primaryLanguage, 'python')
  assert.match(result.primaryError!, /повреждена/)
  assert.equal(result.languages[0].counts.unreadable, 1)
  assert.equal(result.languages[0].counts.drafts, 1)
  assert.match(result.languages[0].topics[0].exercises[0].error!, /повреждена/)
  assert.deepEqual([...values.entries()], before)
})

test('a topic row states stored facts of all languages, and the first try is the first answer in any of them', async () => {
  const topic = practiceTopics.find(topic => topic.exercises.filter(guessableQuiz).length === 1 && topic.exercises.length === 3)!
  const { store, values } = setup(), row = (...account: Parameters<typeof describeTopicWork>[1] & object[]) => describeTopicWork(readLearningProgress(store, [topic], practiceRelease).topics[0], account).slice(topic.title.length)
  const at = (exercise: object, language: PracticeScope['language']) => ({ ...scope, exerciseId: (exercise as { id: string }).id, language })
  const [first, second] = topic.exercises.filter(exercise => !guessableQuiz(exercise)), discussion = topic.exercises.find(guessableQuiz)!
  assert.equal(row(), ' — вопросы 0 из 3; с первой попытки 0; код: нет')
  await store.recordQuiz(at(first, 'rust'), 0, false); await store.recordQuiz(at(first, 'python'), 1, true)
  assert.equal(row(), ' — вопросы 1 из 3; с первой попытки 0; код: нет', 'the question was first answered while the code was in Rust')
  await store.recordQuiz(at(second, 'python'), 1, true); await store.recordQuiz(at(discussion, 'python'), 1, true)
  await store.saveDraft(at(second, 'rust'), 'mine', 0)
  assert.equal(row(), ' — вопросы 3 из 3; с первой попытки 1; код: черновик (Rust)', 'a question that is easy to guess is answered but not counted as a first try')
  assert.deepEqual(countFirstTries(readLearningProgress(store, [topic], practiceRelease).topics[0].exercises), { right: 1, answered: 2, total: 2 })
  const server = { topicId: topic.id, language: 'python' as const, isPrimary: true, total: 2, completed: 2, passed: 2 }
  assert.match(row(server), /; код: проверен сервером \(Python\), черновик \(Rust\)$/)
  assert.match(row({ ...server, completed: 1 }), /; код: проверен с помощью \(Python\), черновик \(Rust\)$/)
  assert.match(row({ ...server, language: 'rust', completed: 1, passed: 1 }), /; код: проверен сервером \(Rust, требования: 1 из 2\)$/)
  assert.match(row({ ...server, completed: 0, passed: 0 }, { ...server, topicId: 'another' }), /; код: черновик \(Rust\)$/)
  const repeat = practiceTopics.find(topic => topic.exercises.some(exercise => exercise.evidenceScope === 'repeat'))!
  assert.match(describeTopicWork(readLearningProgress(store, [repeat], practiceRelease).topics[0], [{ ...server, topicId: repeat.id, completed: 0 }]), /код: проверен сервером/, 'here the server withholds independence without any help')
  values.set(practiceStorageKey(at(first, 'javascript')), '{broken')
  assert.equal(row(), ' — часть записей не читается, поэтому счёта ответов нет; код: черновик (Rust)')
})

test('the map gives each started topic one mark per question, the code state and the question to continue', async context => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } })
  context.after(() => server.close())
  const { PracticeProgress } = await server.ssrLoadModule('/src/practice/progress/PracticeProgress.tsx')
  const { store, storage, values } = setup()
  const view = (props = {}) => {
    const html = renderToStaticMarkup(createElement(PracticeProgress, { store: new LocalPracticeStore(storage), onOpenExercise() {}, ...props })), plain = (part: string) => part.replace(/<[^>]*>/g, '')
    const [shown, rules] = html.split(/<button type="button" class="practice-progress-rules" aria-expanded="(?=false)/)
    return { shown: plain(shown), rules, sections: shown.split('<h4>').slice(1).map(part => [plain(part.split('</h4>')[0]), ...part.split('<li><strong>').slice(1).map(row => [
      plain(row.split('</strong>')[0]), [...row.split('</ol>')[0].matchAll(/hidden">([^<]+)</g)].map(match => match[1]).join(', '), plain(row.split('</ol>')[1].split('</span>')[0]), plain(/<button.*?<\/button>/.exec(row)![0])])]) }
  }
  const at = (exerciseId: string, language: PracticeScope['language'] = 'python', ownerId?: string) => ({ ...scope, exerciseId, language, ownerId })
  const empty = view()
  assert.match(empty.shown, /Записей о практике пока нет\. Откройте любую тему: порядок свободный\.Показать все 136 тем$/); assert.deepEqual(empty.sections, [])

  await store.recordQuiz(at('concept.dot-product.guided'), 1, true); await store.recordQuiz(at('concept.dot-product.guided'), 0, false)
  await store.recordQuiz(at('unit.loss.mse.guided'), 0, false)
  for (const id of ['guided', 'transfer-a', 'transfer-b']) await store.recordQuiz(at(`unit.loss.mse.${id}`, 'rust'), 1, true)
  await store.recordQuiz(at('unit.neuron.affine.guided'), 1, true); await store.recordQuiz(at('unit.neuron.affine.transfer-a'), 0, false); await store.recordQuiz(at('unit.neuron.affine.transfer-b'), 1, true)
  await store.saveDraft(at('unit.neuron.dense.transfer-b', 'rust'), 'mine', 0)
  await store.recordQuiz(at('unit.gan.game.guided', 'python', 'user-a'), 1, true)
  const guest = view()
  assert.deepEqual(guest.sections, [
    ['Нейрон и слои', ['Linear для пакета', 'нет ответа, нет ответа, нет ответа', 'код: черновик (Rust)', 'Продолжить: Сохранить оси batch и output'],
      ['Взвешенная сумма и bias', 'ответ верный, можно вернуться, ответ верный', 'код: нет', 'Продолжить: Контроль A · подобрать bias под новый target']],
    ['Функции потерь', ['MSE и средняя ошибка', 'ответ верный, ответ верный, ответ верный', 'код: нет', 'Продолжить: Квадраты ошибок и mean reduction']],
    ['Математические основания', ['Скалярное произведение', 'можно вернуться, нет ответа, нет ответа', 'код: нет', 'Продолжить: Контроль A · ортогональные направления']],
  ], 'the last answer decides, in whatever language it was given')
  const moved = [practiceRelease, 'Гостевые записи на этом устройстве.', 'Черновик и верный ответ не подтверждают', 'с первой попытки', 'Подтверждение в аккаунте', 'Обновить прогресс']
  for (const text of moved) { assert.ok(!guest.shown.includes(text), text); assert.ok(guest.rules.split(' hidden="">')[1].includes(text), text) }
  assert.doesNotMatch(guest.shown, /%|освоен|подряд|уров/i)

  const cloud = { session: { user: { id: 'user-a' } }, gradingAvailable: true }, owner = view({ ownerId: 'user-a', cloud, accountCatalog: catalog })
  assert.deepEqual(owner.sections.map(([name, ...rows]) => [name, rows.length]), [['GAN', 1]], 'the guest records stay apart'); assert.match(owner.shown, /Подтверждение в аккаунтеЗагружаем прогресс текущего аккаунта…$/)

  values.set(practiceStorageKey(at('unit.neuron.affine.transfer-b', 'rust')), '{broken')
  const html = renderToStaticMarkup(createElement(PracticeProgress, { store, onOpenExercise() {} }))
  assert.match(html, /запись не читается<\/span><\/li><\/ol><span>код: нет сведений<\/span><p class="note">Запись не читается\. Откройте задание: там её можно скачать и начать заново\.<\/p><button type="button">Продолжить<span class="visually-hidden">: Контроль B · компенсировать сдвиг входа</)
  assert.match(html, /aria-expanded="true"[^>]*>Что здесь записано/, 'the alert names a button that stands there')
})

test('the review takes one met question per topic, the topic that rested longest first, and never a question that is easy to guess', async () => {
  const { store } = setup(), read = () => readLearningProgress(store, practiceTopics, practiceRelease), ids = () => reviewQuestions(read().topics).map(question => question.exercise.id)
  const guessable = practiceTopics.find(topic => guessableQuiz(topic.exercises[0]))!, at = (exerciseId: string, language: PracticeScope['language'] = 'rust') => ({ ...scope, exerciseId, language })
  assert.deepEqual(ids(), [])
  await store.recordQuiz(at(guessable.exercises[0].id), 0, true)
  await store.saveDraft(at('unit.neuron.dense.guided'), 'code without an answer', 0)
  await store.recordQuiz(at('unit.loss.mse.transfer-a'), 0, false); await store.recordQuiz(at('unit.loss.mse.transfer-a'), 1, true); await store.recordQuiz(at('unit.loss.mse.guided'), 0, true)
  for (const id of ['concept.dot-product.guided', 'unit.neuron.affine.guided', 'unit.optimizer.sgd.guided']) await store.recordQuiz(at(id), 0, true)
  assert.deepEqual(ids(), ['unit.loss.mse.transfer-a', 'concept.dot-product.guided', 'unit.neuron.affine.guided'], 'at most three')
  await store.saveDraft(at('concept.dot-product.transfer-b', 'python'), 'later work', 0)
  assert.deepEqual(ids(), ['unit.loss.mse.transfer-a', 'unit.neuron.affine.guided', 'unit.optimizer.sgd.guided'], 'any work on a topic lets it rest')
  const before = countFirstTries(read().topics.flatMap(topic => topic.exercises)), place = latestPracticeWork(read())!.scope
  await store.recordQuiz(reviewQuestions(read().topics)[0].answers.at(-1)!.scope, 1, true)
  assert.deepEqual(ids(), ['unit.neuron.affine.guided', 'unit.optimizer.sgd.guided', 'concept.dot-product.guided'], 'an answer moves the topic to the end')
  assert.deepEqual(countFirstTries(read().topics.flatMap(topic => topic.exercises)), before, 'the first answers stay')
  assert.deepEqual(latestPracticeWork(read())!.scope, place, 'a solved question that is repeated does not replace the work to continue')
  const missed = at('unit.optimizer.momentum.guided')
  await store.recordQuiz(missed, 0, false); await store.recordQuiz(at('unit.vae.idea.guided'), 0, true); await store.recordQuiz(missed, 1, true)
  assert.deepEqual(latestPracticeWork(read())!.scope, { ...missed, ownerId: undefined }, 'a second try after a miss is work')
})

test('denied storage yields visible read failures without writes or fabricated activity', () => {
  let writes = 0
  const store = new LocalPracticeStore({ getItem() { throw new Error('SecurityError') }, setItem() { writes++ } })
  const result = readLearningProgress(store, subset, practiceRelease)
  assert.match(result.primaryError!, /прочитать/)
  for (const language of result.languages) {
    assert.equal(language.counts.unreadable, 2)
    assert.equal(language.counts.exercisesTotal, 2)
    assert.equal(language.topicsStarted, 0)
    assert.equal(language.continueWith, null)
  }
  assert.equal(writes, 0)
})

test('account results filter owner, release and unknown topics, preserve SQL counts and ignore client mastery flags', () => {
  const rows = [
    { ...row, user_id: 'owner-b', required_total: 'malformed' },
    { ...row, release_id: 'old-release', required_total: 'malformed' },
    { ...row, topic_id: 'unknown-topic', required_total: 'malformed' },
    { ...row, required_passed: 1, completed: true, mastered: true },
    { ...row, language: 'rust', is_primary_language: false, required_total: 2, required_completed: 2, required_passed: 2 },
  ]
  assert.deepEqual(readAccountProgress(rows, catalog, 'owner-a'), [
    { topicId: 'semantic-topic', language: 'python', isPrimary: true, total: 2, completed: 0, passed: 1 },
    { topicId: 'semantic-topic', language: 'rust', isPrimary: false, total: 2, completed: 2, passed: 2 },
  ], 'A/B is already an OR group in SQL; assisted pass is not independent completion')
})

test('account response rejects malformed selected rows, unsafe counts and duplicate topic/language rows', () => {
  for (const invalid of [null, undefined, 'row', 1]) assert.throws(() => readAccountProgress([invalid], catalog, 'owner-a'), /Некорректный ответ/)
  for (const changes of [
    { language: 'go' }, { is_primary_language: 'true' },
    { required_total: -1 }, { required_total: 1.5 }, { required_total: Number.MAX_SAFE_INTEGER + 1 },
    { required_total: Infinity }, { required_total: NaN }, { required_total: '2' },
    { required_completed: 1, required_passed: 0 }, { required_passed: 3 },
    { required_completed: -1 }, { required_passed: -1 }, { required_completed: undefined },
  ]) assert.throws(() => readAccountProgress([{ ...row, ...changes }], catalog, 'owner-a'), /Некорректные числа/)
  assert.throws(() => readAccountProgress([row, { ...row }], catalog, 'owner-a'), /повторную запись/)
})

test('empty account data and zero requirements do not fabricate completion', () => {
  assert.deepEqual(readAccountProgress([], catalog, 'owner-a'), [])
  assert.deepEqual(readAccountProgress([{ ...row, required_total: 0 }], catalog, 'owner-a'), [
    { topicId: 'semantic-topic', language: 'python', isPrimary: true, total: 0, completed: 0, passed: 0 },
  ])
  assert.throws(() => readAccountProgress([{ ...row, required_total: 0, required_passed: 1 }], catalog, 'owner-a'), /Некорректные числа/)
})
