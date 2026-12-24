import test from 'node:test'
import assert from 'node:assert/strict'
import { practiceTopics, practiceRelease } from '../src/practice/all-catalog.ts'
import { createCloudDrafts } from '../src/practice/cloud-drafts.ts'
import { LocalPracticeStore, practiceStorageKey, type StorageLike } from '../src/practice/local-progress.ts'

const scope = { ownerId: 'user-a', releaseId: practiceRelease, exerciseId: 'unit.optimizer.sgd.transfer-a', language: 'python' as const }
const sibling = { ...scope, exerciseId: 'unit.optimizer.sgd.guided' }

function setup() {
  const values = new Map<string, string>(), help: string[] = []
  const storage: StorageLike = { getItem: key => values.get(key) ?? null, setItem: (key, value) => { values.set(key, value) } }
  const store = new LocalPracticeStore(storage, async (_name, action) => action())
  const remote = { source: 'starter', revision: 0 }
  let failSave: Error | undefined, afterSave = () => {}
  const cloud = {
    storageKey: 'rustml-auth:https://practice.supabase.co',
    async catalog() { return [{ id: 'variant', exercise_id: 'exercise', release_id: 'release', language: scope.language, starter_code: 'starter', practice_exercises: { exercise_key: scope.exerciseId }, practice_releases: { release_key: practiceRelease } }] },
    async startSession() { return { id: 'session', variant_id: 'variant', release_id: 'release', draft: { session_id: 'session', source: remote.source, revision: remote.revision, origin: 'editor', updated_at: '' } } },
    async openHelp(_session: string, kind: string) { help.push(kind); return '' },
    async saveDraft(_session: string, revision: number, source: string) {
      await Promise.resolve()
      if (failSave) { const error = failSave; failSave = undefined; throw error }
      if (revision !== remote.revision) throw new Error('draft_conflict')
      remote.source = source; remote.revision++; afterSave()
      return remote.revision
    },
  }
  const topics = async () => practiceTopics
  // The editor saves on the device first; the revision there is irrelevant for the cloud.
  const write = async (code: string, at = scope) => { await store.saveDraft(at, code, store.read(at).draft?.revision ?? 0); return code }
  return { write, store, storage, values, remote, help, failNext: (error: Error) => { failSave = error }, onSaved: (action: () => void) => { afterSave = action },
    open: () => createCloudDrafts({ cloud, store, storage, topics }) } // A new instance is a page reload.
}
const owner = () => {}

test('changed code saves after a page reload, but an unseen cloud version is never overwritten', async () => {
  const state = setup()
  assert.deepEqual(await state.open().save(scope, await state.write('one'), owner), { sessionId: 'session', variantId: 'variant', releaseId: 'release', revision: 1 })
  assert.equal((await state.open().save(scope, await state.write('two'), owner)).revision, 2)
  Object.assign(state.remote, { source: 'from another device', revision: 3 })
  const drafts = state.open()
  for (let attempt = 0; attempt < 2; attempt++) await assert.rejects(drafts.save(scope, 'three', owner), /ещё не видел.*Открыть облачный черновик/)
  assert.deepEqual(state.remote, { source: 'from another device', revision: 3 })
  assert.equal(await drafts.load(scope, owner), 'from another device')
  assert.equal((await drafts.save(scope, 'three', owner)).revision, 4)
  await assert.rejects(state.open().save({ ...scope, ownerId: 'user-b' }, 'four', owner), /ещё не видел/)
})

test('a cloud version that this device does not hold survives a reload and an older editor text', async () => {
  const state = setup()
  // The browser storage was full, so only the cloud has the long text.
  await state.write('short')
  await state.open().save(scope, 'long', owner)
  await assert.rejects(state.open().save(scope, await state.write('short and one line'), owner), /ещё не видел/)
  assert.equal(state.remote.source, 'long')
  // Opened only for comparison, then the page was reloaded.
  const drafts = state.open()
  assert.equal(await drafts.load(scope, owner), 'long')
  await assert.rejects(state.open().save(scope, 'short and one line', owner), /ещё не видел/)
  // Typing on while the request runs still counts as a local copy.
  const saving = drafts.save(scope, await state.write('merged'), owner)
  await state.write('merged and typed on')
  await saving
  assert.equal((await state.open().save(scope, 'merged and typed on', owner)).revision, 3)
})

test('a record started in place of a damaged one does not overwrite the version its predecessor saved', async () => {
  const state = setup(), samePage = state.open()
  await samePage.save(scope, await state.write('good solution'), owner)
  state.values.set(practiceStorageKey(scope), '{broken')
  await state.store.replaceDamaged(scope)
  await state.write('one line')
  for (const drafts of [samePage, state.open()]) await assert.rejects(drafts.save(scope, 'one line', owner), /ещё не видел/)
  assert.equal(state.remote.source, 'good solution')
  assert.equal(await samePage.load(scope, owner), 'good solution')
  assert.equal((await samePage.save(scope, 'one line', owner)).revision, 2, 'after the comparison it is the choice of the learner')
  assert.equal((await state.open().save(scope, await state.write('two lines'), owner)).revision, 3, 'the new record then survives a reload like any other')
})

test('a version saved elsewhere during this page session is refused, then compared again', async () => {
  const state = setup(), drafts = state.open()
  await drafts.save(scope, 'one', owner)
  Object.assign(state.remote, { source: 'from another device', revision: 2 })
  await assert.rejects(drafts.save(scope, 'two', owner), /draft_conflict/)
  await assert.rejects(drafts.save(scope, 'two', owner), /ещё не видел/)
  assert.equal(state.remote.source, 'from another device')
})

test('overlapping saves continue from each other, and a failed save does not stop the queue', async () => {
  const state = setup(), drafts = state.open()
  assert.deepEqual((await Promise.all([drafts.save(scope, 'one', owner), drafts.save(scope, await state.write('two'), owner)])).map(saved => saved.revision), [1, 2])
  state.failNext(new Error('offline'))
  const results = await Promise.allSettled([drafts.save(scope, 'three', owner), drafts.save(scope, 'four', owner)])
  assert.deepEqual(results.map(result => result.status), ['rejected', 'fulfilled'])
  assert.deepEqual(state.remote, { source: 'four', revision: 3 })
})

test('a confirmed save is remembered even when the account changes before its answer is used', async () => {
  const state = setup()
  let current = true
  state.onSaved(() => { current = false })
  await state.write('one')
  await assert.rejects(state.open().save(scope, 'one', () => { if (!current) throw new Error('account changed') }), /account changed/)
  assert.equal((await state.open().save(scope, 'two', owner)).revision, 2)
})

test('help receipts are uploaded before the save, including a solution opened in an identical sibling', async () => {
  const state = setup(), drafts = state.open()
  await state.store.recordHelp(scope, 'hint-0'); await state.store.recordHelp(scope, 'explanation')
  await drafts.save(scope, 'one', owner)
  assert.deepEqual(state.help, ['hint:1', 'explanation'])
  state.help.length = 0
  await state.store.recordHelp(sibling, 'solution')
  await drafts.save(scope, 'two', owner)
  assert.deepEqual(state.help, ['hint:1', 'explanation', 'solution'])
  state.help.length = 0
  await state.store.recordHelp(scope, 'solution')
  await drafts.save(scope, 'three', owner)
  assert.deepEqual(state.help, ['hint:1', 'explanation', 'solution'])
})
