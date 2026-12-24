import type { PracticeTopic } from './catalog.ts'
import type { CloudVariant, PracticeCloud } from './cloud.ts'
import type { GradingSnapshot } from './grading.ts'
import { solutionShown, type LocalPracticeStore, type PracticeScope, type StorageLike } from './local-progress.ts'

type Known = { sessionId: string; revision: number; record?: string }

/** Cloud CAS for the editor. A confirmed revision survives a reload only while the device holds the same text, and never outlives a damaged local record. */
export function createCloudDrafts({ cloud, store, storage, topics }: {
  cloud: Pick<PracticeCloud, 'storageKey' | 'catalog' | 'startSession' | 'openHelp' | 'saveDraft'>
  store: Pick<LocalPracticeStore, 'read'>; storage: StorageLike; topics: () => Promise<readonly PracticeTopic[]>
}) {
  const cache = new Map<string, Known>()
  let tail: Promise<unknown> = Promise.resolve()
  // One request at a time: an overlapping save or load would continue from an outdated revision.
  const queued = <T>(work: () => Promise<T>): Promise<T> => {
    const next = tail.then(work)
    tail = next.catch(() => {})
    return next
  }
  const draftKey = (owner: string, variant: string) => `${cloud.storageKey}:draft:${JSON.stringify([owner, variant])}`
  const remember = (key: string, known: Known, durable: boolean) => {
    cache.set(key, known)
    // Without a local copy the editor shows older text after a reload; that text must be compared with the server again.
    if (durable) try { storage.setItem(key, `${known.revision}${known.record ?? ''}`) } catch { /* a full storage only costs one more comparison after a reload */ }
  }
  const confirmed = (key: string) => { try { return storage.getItem(key) } catch { return null } }
  async function findVariant(scope: PracticeScope, signal?: AbortSignal): Promise<CloudVariant> {
    const variants = await cloud.catalog({ releaseKey: scope.releaseId, exerciseKey: scope.exerciseId, language: scope.language }, signal)
    const variant = variants.find(v => v.language === scope.language && v.practice_exercises.exercise_key === scope.exerciseId && v.practice_releases.release_key === scope.releaseId)
    if (!variant) throw new Error('Это задание ещё не опубликовано в облачном каталоге. Код остаётся в редакторе; скачайте файл.')
    return variant
  }
  return {
    clear() { cache.clear() },
    async save(scope: PracticeScope, source: string, assertOwner: () => void, signal?: AbortSignal): Promise<GradingSnapshot> {
      const stored = () => store.read(scope).draft?.code === source
      const storedAtStart = stored()
      return queued(async () => {
        assertOwner()
        const variant = await findVariant(scope, signal)
        assertOwner()
        const key = draftKey(scope.ownerId!, variant.id)
        // A record started in place of a damaged one does not continue the versions confirmed for its predecessor.
        const { replacedAt } = store.read(scope), record = replacedAt ? ` ${replacedAt}` : ''
        let known = cache.get(key)
        if (!known || (known.record ?? record) !== record) {
          const remote = await cloud.startSession(variant.id, signal)
          assertOwner()
          if (remote.draft.source !== variant.starter_code && remote.draft.source !== source && `${remote.draft.revision}${record}` !== confirmed(key)) {
            throw new Error('В аккаунте есть черновик, которого этот браузер ещё не видел. Ваш код остаётся в редакторе. Нажмите «Открыть облачный черновик», сравните версии и сохраните снова.')
          }
          known = { sessionId: remote.id, revision: remote.draft.revision, record }
          cache.set(key, known)
        }
        const shown = solutionShown(store, await topics(), scope)
        assertOwner()
        for (const kind of new Set([...store.read(scope).help.map(receipt => receipt.kind), ...(shown ? ['solution'] : [])])) {
          const hint = /^hint-(\d+)$/.exec(kind)
          await cloud.openHelp(known.sessionId, hint ? `hint:${Number(hint[1]) + 1}` : kind, signal)
          assertOwner()
        }
        const durable = storedAtStart || stored() // Typing on during the requests moves the local draft past `source`.
        let revision: number
        try { revision = await cloud.saveDraft(known.sessionId, known.revision, source, 'editor', signal) }
        catch (error) { cache.delete(key); throw error } // The next attempt compares with the server again.
        // The server has this revision even if the account changed meanwhile; the key contains the owner.
        remember(key, { ...known, revision, record }, durable)
        assertOwner()
        return { sessionId: known.sessionId, variantId: variant.id, releaseId: variant.release_id, revision }
      })
    },
    load(scope: PracticeScope, assertOwner: () => void): Promise<string> {
      return queued(async () => {
        assertOwner()
        const variant = await findVariant(scope)
        assertOwner()
        const remote = await cloud.startSession(variant.id)
        assertOwner()
        // Opened for comparison only: the local draft does not continue from this revision yet.
        remember(draftKey(scope.ownerId!, variant.id), { sessionId: remote.id, revision: remote.draft.revision }, false)
        return remote.draft.source
      })
    },
  }
}
