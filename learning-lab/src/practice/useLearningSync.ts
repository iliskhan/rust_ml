import { useEffect, useRef, useState } from 'react'
import type { PracticeCloud } from './cloud'
import { browserPracticeStore, browserStorage } from './local-progress'
import { syncLearningProgress } from './progress-sync'

type SyncState = { owner?: string; busy: boolean; message: string; error: boolean }

/** Local writes remain usable offline; every retry sends immutable receipt IDs. */
export function useLearningSync(cloud: PracticeCloud | null, owner?: string) {
  const [state, setState] = useState<SyncState>({ busy: false, message: '', error: false })
  const trigger = useRef<() => void>(() => {})
  useEffect(() => {
    if (!cloud || !owner) { trigger.current = () => {}; return }
    const client = cloud, accountId = owner
    const uploaded = new Set<string>()
    let active = true, running = false, dirty = false, pullNext = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let releaseId: string | undefined
    const store = browserPracticeStore()
    const assertOwner = () => {
      if (!active || client.session?.user.id !== accountId) throw new Error('Аккаунт изменился. Синхронизация будет продолжена после входа.')
    }
    const publish = (next: Omit<SyncState, 'owner'>) => { if (active) setState(previous => previous.owner === owner && previous.busy === next.busy && previous.message === next.message && previous.error === next.error ? previous : { owner, ...next }) }
    const showBusy = () => publish({ busy: true, error: false, message: 'Синхронизируем историю, помощь и основной язык…' })
    // The message is a live region: background runs publish only a changed outcome; the button and the first run also show progress.
    async function run({ announce = false, pushOnly = false } = {}) {
      if (!active) return
      if (running) { dirty = true; if (!pushOnly) pullNext = true; if (announce) showBusy(); return }
      clearTimeout(timer)
      if (!navigator.onLine) { publish({ busy: false, error: false, message: 'Нет сети. Прогресс сохранён на устройстве и отправится при подключении.' }); return }
      running = true; dirty = false; if (!pushOnly) pullNext = false
      if (announce) showBusy()
      try {
        assertOwner()
        const { practiceRelease, practiceTopics } = await import('./all-catalog')
        assertOwner()
        releaseId ??= (await client.progressCatalog(practiceRelease)).releaseId
        assertOwner()
        const result = await syncLearningProgress({ cloud: client, store, storage: browserStorage, topics: practiceTopics, releaseKey: practiceRelease, releaseId, ownerId: accountId, assertOwner, uploaded, pushOnly })
        assertOwner()
        if (result.idle) return
        const held = result.skipped ? ` Не отправлено записей: ${result.skipped}. Причина — повреждение записи или неверная дата; проверьте дату и время на устройстве.` : ''
        publish(result.uploadError
          ? { busy: false, error: true, message: `Облачная история получена. Новые события остаются на устройстве и ещё не отправлены: ${result.uploadError}${held}` }
          : { busy: false, error: false, message: `Прогресс синхронизирован между устройствами. Код сохраняйте кнопкой «Сохранить в аккаунте».${held}` })
      } catch (error) {
        publish({ busy: false, error: true, message: `Прогресс пока сохранён на устройстве. ${error instanceof Error ? error.message : 'Повторите синхронизацию.'}` })
      } finally {
        running = false
        if (active && dirty) schedule()
      }
    }
    // Local edits only need an upload; other devices' changes arrive with the poll, focus or the button.
    const schedule = () => { clearTimeout(timer); timer = setTimeout(() => void run({ pushOnly: !pullNext }), 750) }
    const changed = (event: Event) => {
      if ((event as CustomEvent).detail?.origin === 'cloud') return
      dirty = true; schedule()
    }
    const foreground = () => { if (document.visibilityState === 'visible') void run() }
    const storageChanged = (event: StorageEvent) => { if (event.key === null || event.key.startsWith('rustml-practice:')) changed(event) }
    trigger.current = () => void run({ announce: true })
    void run({ announce: true })
    const poll = setInterval(foreground, 30_000)
    window.addEventListener('rustml-practice-change', changed)
    window.addEventListener('storage', storageChanged)
    window.addEventListener('online', foreground)
    window.addEventListener('focus', foreground)
    document.addEventListener('visibilitychange', foreground)
    return () => {
      active = false; clearTimeout(timer); clearInterval(poll); trigger.current = () => {}
      window.removeEventListener('rustml-practice-change', changed); window.removeEventListener('storage', storageChanged)
      window.removeEventListener('online', foreground); window.removeEventListener('focus', foreground)
      document.removeEventListener('visibilitychange', foreground)
    }
  }, [cloud, owner])
  return { learningSync: state.owner === owner && owner ? state : { busy: false, message: '', error: false }, syncLearningNow: () => trigger.current() }
}
