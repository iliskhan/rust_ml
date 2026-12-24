import test from 'node:test'
import assert from 'node:assert/strict'
import { practiceTopics, practiceRelease } from '../src/practice/all-catalog.ts'
import { LocalPracticeStore, practiceStorageKey, type PracticeLock, type StorageLike } from '../src/practice/local-progress.ts'
import { collectLearningEvents, mergeLearningEvents, recordLanguagePreference, readLanguagePreference, syncLearningProgress, validateLearningEvents, type CloudLearningEvent, type LearningEvent } from '../src/practice/progress-sync.ts'

const topics = [{ ...practiceTopics[0], exercises: practiceTopics[0].exercises.slice(0, 1) }]
const scope = { ownerId: 'owner-a', releaseId: practiceRelease, exerciseId: topics[0].exercises[0].id, language: 'python' as const }
const at = '2026-10-13T08:00:00.000Z'
const lock: PracticeLock = async (_name, action) => action()
function setup() {
  const values = new Map<string, string>()
  const storage: StorageLike = { getItem: key => values.get(key) ?? null, setItem: (key, value) => { values.set(key, value) } }
  return { values, storage, store: new LocalPracticeStore(storage, lock, () => at) }
}
const cloudRows = (events: LearningEvent[]): CloudLearningEvent[] => events.map((event, index) => ({ ...event, user_id: scope.ownerId, release_id: 'cloud-release', sequence: index + 1 }))

test('two devices merge same-time distinct selfchecks and help without duplicating retries or replacing drafts', async () => {
  const a = setup(), b = setup()
  await a.store.saveDraft(scope, 'a draft', 0)
  await b.store.saveDraft(scope, 'b draft', 0)
  await a.store.recordQuiz(scope, 1, true)
  await b.store.recordQuiz(scope, 1, true)
  await a.store.recordHelp(scope, 'hint:0')
  await b.store.recordHelp(scope, 'solution')
  const ae = await collectLearningEvents(a.store, topics, practiceRelease, scope.ownerId)
  const be = await collectLearningEvents(b.store, topics, practiceRelease, scope.ownerId)
  const union = [...ae, ...be]
  await a.store.mergeLearning(scope, union)
  await b.store.mergeLearning(scope, [...union].reverse())
  assert.deepEqual(a.store.read(scope).history, b.store.read(scope).history)
  assert.equal(a.store.read(scope).history.length, 2)
  assert.equal(a.store.read(scope).draft?.code, 'a draft')
  assert.equal(b.store.read(scope).draft?.code, 'b draft')
  const before = a.store.read(scope)
  await a.store.mergeLearning(scope, union)
  assert.deepEqual(a.store.read(scope), before)
  assert.deepEqual(before.help.map(h => h.kind), ['hint:0', 'solution'])
  assert.equal('mastered' in before, false)
  assert.equal('passed' in before, false)
})

test('legacy receipts acquire stable identities, including identical repeated quiz answers', async () => {
  const a = setup()
  const quiz = { answer: 0, correct: true, at, draftRevision: 0 }
  a.values.set(practiceStorageKey(scope), JSON.stringify({ version: 1, draft: null, help: [], history: [quiz, quiz] }))
  const first = await collectLearningEvents(a.store, topics, practiceRelease, scope.ownerId)
  assert.equal(first.length, 2)
  assert.notEqual(first[0].event_id, first[1].event_id)
  assert.deepEqual(await collectLearningEvents(a.store, topics, practiceRelease, scope.ownerId), first)
  await a.store.mergeLearning(scope, first)
  assert.deepEqual(await collectLearningEvents(a.store, topics, practiceRelease, scope.ownerId).then(e => e.filter(v => v.kind === 'quiz').sort((a,b) => a.event_id.localeCompare(b.event_id))), first.sort((a,b) => a.event_id.localeCompare(b.event_id)))
  assert.equal(a.store.read(scope).history.length, 2)
})

test('guest/account/release data is isolated in uploads and untrusted cloud owner rows fail closed', async () => {
  const a = setup()
  await a.store.recordQuiz({ ...scope, ownerId: undefined }, 0, true)
  await a.store.recordQuiz({ ...scope, ownerId: 'owner-b' }, 0, true)
  await a.store.recordQuiz({ ...scope, releaseId: 'old' }, 0, true)
  assert.deepEqual(await collectLearningEvents(a.store, topics, practiceRelease, scope.ownerId), [])
  await assert.rejects(collectLearningEvents(a.store, topics, practiceRelease, ''), /аккаунт/)
  await a.store.recordQuiz(scope, 0, true)
  const rows = cloudRows(await collectLearningEvents(a.store, topics, practiceRelease, scope.ownerId))
  assert.deepEqual(validateLearningEvents(rows, scope.ownerId, 'cloud-release'), rows)
  for (const row of [{ ...rows[0], user_id: 'owner-b' }, { ...rows[0], release_id: 'old' }, { ...rows[0], sequence: '1' }, { ...rows[0], payload: { ...rows[0].payload, passed: true } }]) {
    assert.throws(() => validateLearningEvents([row], scope.ownerId, 'cloud-release'), /Некорректный/)
  }
  assert.throws(() => validateLearningEvents([rows[0], rows[0]], scope.ownerId, 'cloud-release'), /Некорректный/)
})

test('merged history stays last 100 while new-device resume uses activity without fabricating a draft', async () => {
  const a = setup(), b = setup()
  for (let index = 0; index < 105; index++) await a.store.recordQuiz(scope, index, index % 2 === 0)
  await a.store.saveDraft(scope, 'code', 0)
  const events = await collectLearningEvents(a.store, topics, practiceRelease, scope.ownerId)
  await b.store.mergeLearning(scope, events)
  const record = b.store.read(scope)
  assert.equal(record.history.length, 100)
  assert.equal(record.draft, null)
  assert.equal(record.activityAt, at)
  assert.equal(new Set(record.history.map(h => h.syncId)).size, 100)
})

test('explicit language preference converges and remote merge does not create a new preference event', async () => {
  const a = setup(), b = setup()
  await a.store.setPrimaryLanguage(practiceRelease, 'rust', scope.ownerId)
  const event = readLanguagePreference(a.storage, practiceRelease, scope.ownerId)!
  assert.equal(event.language, 'rust')
  await b.store.mergePrimaryLanguage(practiceRelease, scope.ownerId, [event])
  assert.equal(b.store.getPrimaryLanguage(practiceRelease, scope.ownerId), 'rust')
  assert.deepEqual(readLanguagePreference(b.storage, practiceRelease, scope.ownerId), event)
  const newer = recordLanguagePreference(b.storage, practiceRelease, scope.ownerId, 'javascript', '2026-10-13T08:01:00.000Z')
  await b.store.mergePrimaryLanguage(practiceRelease, scope.ownerId, [event])
  assert.equal(b.store.getPrimaryLanguage(practiceRelease, scope.ownerId), 'javascript')
  await a.store.mergePrimaryLanguage(practiceRelease, scope.ownerId, [newer, event])
  assert.equal(a.store.getPrimaryLanguage(practiceRelease, scope.ownerId), 'javascript')
  assert.equal(b.store.getPrimaryLanguage(practiceRelease, 'owner-b'), 'python')
})

test('conflicting receipt identities preserve local data; an unreadable language preference counts as no choice', async () => {
  const a = setup()
  await a.store.recordQuiz(scope, 1, true)
  const events = await collectLearningEvents(a.store, topics, practiceRelease, scope.ownerId)
  const original = a.store.read(scope)
  await assert.rejects(mergeLearningEvents(original, scope, [{ ...events[0], payload: { answer: 2, correct: false, draftRevision: 0 } }]), /Конфликт/)
  assert.deepEqual(a.store.read(scope), original)
  const event = recordLanguagePreference(a.storage, practiceRelease, scope.ownerId, 'python', at)
  const key = [...a.values.keys()].find(k => k.includes('learning-language'))!
  const server = fakeCloud()
  for (const damaged of ['{oops', JSON.stringify({ ...event, language: 'go' })]) {
    a.values.set(key, damaged)
    await syncLearningProgress(syncOptions(a, server.cloud))
    assert.deepEqual(server.rows.map(row => row.kind), ['quiz'], 'the other history is still sent')
    assert.equal(a.values.get(key), damaged)
    assert.equal(a.store.getPrimaryLanguage(practiceRelease, scope.ownerId), 'python')
  }
  await a.store.setPrimaryLanguage(practiceRelease, 'rust', scope.ownerId)
  assert.equal(a.store.getPrimaryLanguage(practiceRelease, scope.ownerId), 'rust')
})

test('Postgres timestamp normalization retains quiz/help/activity identities on replay', async () => {
  const a = setup()
  await a.store.recordQuiz(scope, 0, true)
  await a.store.recordHelp(scope, 'solution')
  await a.store.saveDraft(scope, 'code', 0)
  const events = await collectLearningEvents(a.store, topics, practiceRelease, scope.ownerId)
  await a.store.mergeLearning(scope, events.map(e => ({ ...e, occurred_at: '2026-10-13T08:00:00+00:00' })))
  const after = await collectLearningEvents(a.store, topics, practiceRelease, scope.ownerId)
  assert.deepEqual(after.map(e => e.event_id).sort(), events.map(e => e.event_id).sort())
  assert.equal(a.store.read(scope).history.length, 1)
})

function fakeCloud() {
  const rows: CloudLearningEvent[] = []
  let loseResponse = false
  const cloud = { async syncLearning(_release: string, events: readonly LearningEvent[], after: number): Promise<unknown> {
    for (const event of events) if (!rows.some(e => e.event_id === event.event_id)) rows.push({ ...event, user_id: scope.ownerId, release_id: 'cloud-release', sequence: rows.length + 1 })
    if (loseResponse) { loseResponse = false; throw new Error('offline after commit') }
    return rows.filter(e => e.sequence > after).slice(0, 500)
  } }
  return { cloud, rows, loseNext: () => { loseResponse = true } }
}
const syncOptions = (a: ReturnType<typeof setup>, cloud: ReturnType<typeof fakeCloud>['cloud']) => ({ cloud, store: a.store, storage: a.storage, topics, releaseKey: practiceRelease, releaseId: 'cloud-release', ownerId: scope.ownerId })

test('ambiguous upload is recovered by pull and subsequent retries remain idempotent', async () => {
  const a = setup(), b = setup(), server = fakeCloud()
  await a.store.recordQuiz(scope, 1, true)
  server.loseNext()
  assert.deepEqual(await syncLearningProgress(syncOptions(a, server.cloud)), { received: 1, uploadError: 'offline after commit' })
  assert.equal(server.rows.length, 1)
  assert.ok([...a.values.entries()].some(([k, v]) => k.includes('learning-cursor') && v === '1'))
  await syncLearningProgress(syncOptions(a, server.cloud))
  assert.equal(server.rows.filter(e => e.kind === 'quiz').length, 1)
  await syncLearningProgress(syncOptions(b, server.cloud))
  assert.equal(b.store.read(scope).history.length, 1)
  await syncLearningProgress(syncOptions(b, server.cloud))
  assert.equal(b.store.read(scope).history.length, 1)
})

test('upload rejection still pulls history without acknowledging unsent receipts', async () => {
  const a = setup(), b = setup(), server = fakeCloud(), uploaded = new Set<string>()
  await a.store.recordQuiz(scope, 1, true)
  await b.store.recordHelp(scope, 'solution')
  await server.cloud.syncLearning('cloud-release', await collectLearningEvents(b.store, topics, practiceRelease, scope.ownerId), 0)
  const pending = (await collectLearningEvents(a.store, topics, practiceRelease, scope.ownerId))[0]
  const sent: number[] = []
  const cloud = { async syncLearning(release: string, events: readonly LearningEvent[], after: number) {
    sent.push(events.length)
    if (events.length) throw new Error('upload quota')
    return server.cloud.syncLearning(release, events, after)
  } }
  assert.deepEqual(await syncLearningProgress({ ...syncOptions(a, cloud), uploaded }), { received: 1, uploadError: 'upload quota' })
  assert.deepEqual(sent, [1, 0])
  assert.deepEqual(a.store.read(scope).help.map(receipt => receipt.kind), ['solution'])
  assert.equal(a.store.read(scope).history.length, 1)
  assert.equal(uploaded.has(pending.event_id), false)
  await syncLearningProgress({ ...syncOptions(a, server.cloud), uploaded })
  assert.equal(server.rows.filter(row => row.event_id === pending.event_id).length, 1)
})

test('a delayed language event keeps its original identity and cannot override a newer choice', async () => {
  const a = setup(), b = setup(), server = fakeCloud()
  const old = recordLanguagePreference(a.storage, practiceRelease, scope.ownerId, 'rust', at)
  const newer = recordLanguagePreference(b.storage, practiceRelease, scope.ownerId, 'javascript', '2026-10-13T08:01:00.000Z')
  await syncLearningProgress(syncOptions(b, server.cloud))
  await syncLearningProgress(syncOptions(a, server.cloud))
  await syncLearningProgress(syncOptions(b, server.cloud))
  await syncLearningProgress(syncOptions(a, server.cloud))
  assert.equal(a.store.getPrimaryLanguage(practiceRelease, scope.ownerId), 'javascript')
  assert.equal(b.store.getPrimaryLanguage(practiceRelease, scope.ownerId), 'javascript')
  assert.deepEqual(server.rows.map(row => row.event_id), [newer.event_id, old.event_id])
  assert.deepEqual(server.rows.map(row => row.occurred_at), [newer.occurred_at, old.occurred_at])
})

test('paginated pull merges more than 500 events and rejects account switches before applying response', async () => {
  const a = setup(), server = fakeCloud()
  const source = setup()
  await source.store.recordQuiz(scope, 0, true)
  const event = (await collectLearningEvents(source.store, topics, practiceRelease, scope.ownerId))[0]
  for (let index = 0; index < 501; index++) server.rows.push({ ...event, event_id: crypto.randomUUID(), user_id: scope.ownerId, release_id: 'cloud-release', sequence: index + 1 })
  assert.deepEqual(await syncLearningProgress(syncOptions(a, server.cloud)), { received: 501 })
  assert.equal(a.store.read(scope).history.length, 100)
  assert.ok([...a.values.entries()].some(([k,v]) => k.includes('learning-cursor') && v === '501'))
  const switched = setup()
  let active = true
  const cloud = { async syncLearning(_release: string, _events: readonly LearningEvent[], _after: number) { active = false; return server.rows.slice(0, 1) } }
  await assert.rejects(syncLearningProgress({ ...syncOptions(switched, cloud), assertOwner: () => { if (!active) throw new Error('owner changed') } }), /owner changed/)
  assert.equal(switched.values.size, 0)
})

test('storage failure after page merge keeps cursor behind and safe replay retains every receipt', async () => {
  const a = setup(), source = setup(), server = fakeCloud()
  await source.store.recordQuiz(scope, 0, true)
  await server.cloud.syncLearning('cloud-release', await collectLearningEvents(source.store, topics, practiceRelease, scope.ownerId), 0)
  let rejectCursor = true
  const storage: StorageLike = { getItem: a.storage.getItem, setItem(key, value) { if (rejectCursor && key.includes('learning-cursor')) throw new Error('quota'); a.storage.setItem(key, value) } }
  await assert.rejects(syncLearningProgress({ ...syncOptions(a, server.cloud), storage }), /quota/)
  assert.equal(a.store.read(scope).history.length, 1)
  assert.ok(![...a.values.keys()].some(k => k.includes('learning-cursor')))
  rejectCursor = false
  await syncLearningProgress({ ...syncOptions(a, server.cloud), storage })
  assert.equal(a.store.read(scope).history.length, 1)
})

test('in-memory acknowledgements skip replay in later cycles, retaining new or unacknowledged uploads', async () => {
  const a = setup(), server = fakeCloud(), uploaded = new Set<string>()
  const sent: number[] = []
  const cloud = { async syncLearning(release: string, events: readonly LearningEvent[], after: number) { sent.push(events.length); return server.cloud.syncLearning(release, events, after) } }
  await a.store.recordQuiz(scope, 0, true)
  await syncLearningProgress({ ...syncOptions(a, cloud), uploaded })
  assert.deepEqual(sent, [1, 0])
  sent.length = 0
  await syncLearningProgress({ ...syncOptions(a, cloud), uploaded })
  assert.deepEqual(sent, [0])
  sent.length = 0
  await a.store.recordQuiz(scope, 1, false)
  await syncLearningProgress({ ...syncOptions(a, cloud), uploaded })
  assert.deepEqual(sent, [1, 0])
  assert.equal(a.store.read(scope).history.length, 2)
})

test('activity changes inside one minute share identity and resume keeps minute precision on a new device', async () => {
  const a = setup(), b = setup()
  await a.store.saveDraft(scope, 'first', 0)
  const first = await collectLearningEvents(a.store, topics, practiceRelease, scope.ownerId)
  a.values.set(practiceStorageKey(scope), JSON.stringify({ ...a.store.read(scope), activityAt: '2026-10-13T08:00:59.999Z' }))
  const later = await collectLearningEvents(a.store, topics, practiceRelease, scope.ownerId)
  assert.deepEqual(later, first)
  await b.store.mergeLearning(scope, later)
  assert.equal(b.store.read(scope).activityAt, at)
})

test('cloud language metadata never returns in uploads after reload or from an existing stored preference', async () => {
  const a = setup(), server = fakeCloud()
  const fields = ['event_id', 'exercise_key', 'kind', 'language', 'occurred_at', 'payload']
  const cloud = { async syncLearning(release: string, events: readonly LearningEvent[], after: number) {
    for (const event of events) assert.deepEqual(Object.keys(event).sort(), fields)
    return server.cloud.syncLearning(release, events, after)
  } }
  await a.store.setPrimaryLanguage(practiceRelease, 'rust', scope.ownerId)
  await syncLearningProgress({ ...syncOptions(a, cloud), uploaded: new Set() })
  const preferenceKey = [...a.values.keys()].find(key => key.includes('learning-language'))!
  assert.deepEqual(Object.keys(JSON.parse(a.values.get(preferenceKey)!)).sort(), fields)
  await syncLearningProgress({ ...syncOptions(a, cloud), uploaded: new Set() })
  assert.equal(server.rows.length, 1)

  // Recover preferences written by an earlier client which persisted the full cloud row.
  a.values.set(preferenceKey, JSON.stringify({ ...server.rows[0], received_at: at }))
  await syncLearningProgress({ ...syncOptions(a, cloud), uploaded: new Set() })
  assert.equal(server.rows.length, 1)
  assert.equal(a.store.getPrimaryLanguage(practiceRelease, scope.ownerId), 'rust')
})

test('receipts with a date the server refuses are held back and do not block the others', async () => {
  const a = setup(), server = fakeCloud()
  const lower = Date.UTC(2000, 0), upper = Date.now() + 86_400_000
  const strict = { async syncLearning(release: string, events: readonly LearningEvent[], after: number) {
    if (events.some(event => Date.parse(event.occurred_at) < lower || Date.parse(event.occurred_at) > upper)) throw new Error('invalid_learning_event')
    return server.cloud.syncLearning(release, events, after)
  } }
  const quiz = (date: number) => ({ answer: 0, correct: true, at: new Date(date).toISOString(), draftRevision: 0, syncId: crypto.randomUUID() })
  const valid = quiz(Date.parse(at))
  a.values.set(practiceStorageKey(scope), JSON.stringify({ version: 1, draft: null, help: [], history: [quiz(0), valid, quiz(Date.now() + 30 * 86_400_000)] }))
  assert.deepEqual(await syncLearningProgress(syncOptions(a, strict)), { received: 1, skipped: 2 })
  assert.deepEqual(server.rows.map(row => row.event_id), [valid.syncId])
  assert.equal(a.store.read(scope).history.length, 3)
})

test('one damaged record does not stop upload or download of the other exercises', async () => {
  const two = [{ ...practiceTopics[0], exercises: practiceTopics[0].exercises.slice(0, 2) }]
  const other = { ...scope, exerciseId: two[0].exercises[1].id }
  const a = setup(), b = setup(), server = fakeCloud()
  await b.store.recordHelp(scope, 'solution'); await b.store.recordHelp(other, 'hint-0')
  await syncLearningProgress({ ...syncOptions(b, server.cloud), topics: two })
  a.values.set(practiceStorageKey(scope), '{broken')
  await a.store.recordQuiz(other, 1, true)
  assert.deepEqual(await syncLearningProgress({ ...syncOptions(a, server.cloud), topics: two }), { received: 3, skipped: 1 })
  assert.equal(server.rows.filter(row => row.kind === 'quiz').length, 1)
  assert.deepEqual(a.store.read(other).help.map(receipt => receipt.kind), ['hint-0'])
  assert.equal(a.values.get(practiceStorageKey(scope)), '{broken')
})

test('help and answers of an account return to a record started in place of a damaged one', async () => {
  const a = setup(), server = fakeCloud()
  await a.store.recordHelp(scope, 'solution'); await a.store.recordQuiz(scope, 1, true)
  await syncLearningProgress(syncOptions(a, server.cloud))
  const { help, history } = a.store.read(scope)
  a.values.set(practiceStorageKey(scope), '{broken')
  await syncLearningProgress(syncOptions(a, server.cloud))
  await a.store.replaceDamaged(scope); await a.store.saveDraft(scope, 'new', 0)
  assert.equal((await syncLearningProgress(syncOptions(a, server.cloud))).received, 3)
  assert.deepEqual([a.store.read(scope).help, a.store.read(scope).history, a.store.read(scope).draft!.code], [help, history, 'new'])
  assert.equal((await syncLearningProgress(syncOptions(a, server.cloud))).received, 0, 'the whole history is downloaded once')
})

test('a new language choice wins over an older one from a device whose clock is ahead', async () => {
  const now = Date.now(), iso = (hours: number) => new Date(now + hours * 3_600_000).toISOString()
  const fast = setup(), exact = setup(), fresh = setup(), server = fakeCloud()
  recordLanguagePreference(fast.storage, practiceRelease, scope.ownerId, 'python', iso(6))
  await syncLearningProgress(syncOptions(fast, server.cloud))
  await syncLearningProgress(syncOptions(exact, server.cloud))
  recordLanguagePreference(exact.storage, practiceRelease, scope.ownerId, 'rust', iso(0))
  for (const device of [exact, fast, fresh]) await syncLearningProgress(syncOptions(device, server.cloud))
  for (const device of [exact, fast, fresh]) assert.equal(device.store.getPrimaryLanguage(practiceRelease, scope.ownerId), 'rust')

  // A date a month ahead never reached the server; following it would hold back the new choice too.
  const wrong = setup(), empty = fakeCloud()
  recordLanguagePreference(wrong.storage, practiceRelease, scope.ownerId, 'python', iso(30 * 24))
  assert.deepEqual(await syncLearningProgress(syncOptions(wrong, empty.cloud)), { received: 0, skipped: 1 })
  const chosen = recordLanguagePreference(wrong.storage, practiceRelease, scope.ownerId, 'rust', iso(0))
  assert.equal(chosen.occurred_at, iso(0))
  assert.deepEqual(await syncLearningProgress(syncOptions(wrong, empty.cloud)), { received: 1 })
})

test('pushOnly stays offline without new receipts, and a page without a newer language changes nothing', async () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'window')
  const target = new EventTarget()
  let changes = 0
  target.addEventListener('rustml-practice-change', () => changes++)
  Object.defineProperty(globalThis, 'window', { value: target, configurable: true })
  try {
    const a = setup(), server = fakeCloud(), uploaded = new Set<string>(), sent: number[] = []
    const cloud = { async syncLearning(release: string, events: readonly LearningEvent[], after: number) { sent.push(events.length); return server.cloud.syncLearning(release, events, after) } }
    const options = { ...syncOptions(a, cloud), uploaded, pushOnly: true }
    await a.store.setPrimaryLanguage(practiceRelease, 'rust', scope.ownerId)
    await syncLearningProgress(options)
    sent.length = 0; changes = 0
    assert.deepEqual(await syncLearningProgress(options), { received: 0, idle: true })
    assert.deepEqual(sent, [])
    await syncLearningProgress({ ...options, pushOnly: false })
    assert.deepEqual(sent, [0]); assert.equal(changes, 0)
    await a.store.recordQuiz(scope, 0, true)
    sent.length = 0
    assert.deepEqual(await syncLearningProgress(options), { received: 1 })
    assert.deepEqual(sent, [1, 0])
  } finally {
    if (original) Object.defineProperty(globalThis, 'window', original)
    else Reflect.deleteProperty(globalThis, 'window')
  }
})
