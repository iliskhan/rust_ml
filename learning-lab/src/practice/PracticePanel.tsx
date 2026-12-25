import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { getConcept } from '../concepts'
import { ConceptLink } from '../learning-context'
import { explanationHref, openExplanation } from '../lesson-routing'
import { optionOrder } from '../optionOrder'
import { gradedFixtures, originalExercise, practiceRelease, practiceTopics, type PracticeExercise, type PracticeLanguage } from './all-catalog'
import { browserPracticeStore, browserStorage, practiceStorageKey, primaryLanguageKey, PracticeStorageError, shouldAdoptDraft, solutionShown, type LocalPracticeStore, type LocalPracticeRecord, type PracticeScope } from './local-progress'
import './practice.css'
import type { GradeCode } from './grading'
import { hideExamplesUntilQuiz } from './practice-overlays'
import { languagePreferenceKey } from './progress-sync'

const languageLabels: Record<PracticeLanguage, string> = { python: 'Python', javascript: 'JavaScript', rust: 'Rust' }
const extensions: Record<PracticeLanguage, string> = { python: 'py', javascript: 'js', rust: 'rs' }
export type SaveCloudDraft = (scope: PracticeScope, source: string, revision: number) => Promise<string | void>
export type LoadCloudDraft = (scope: PracticeScope) => Promise<string>
export type PracticeSelection = { topicId: string; scope: PracticeScope }
const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Не удалось сохранить данные. Скачайте код в файл.'
// Size, quota and access errors are retried by the next edit; these two need a decision from the learner.
const needsDecision = (error: unknown) => error instanceof PracticeStorageError && (error.kind === 'conflict' || error.kind === 'corrupt')
type OpenEdit = { code: string; revision: number; dirty: boolean; blocked: boolean; status: string; error: string; conflict: PracticeStorageError | null; queue: Promise<void>; saves: number; views: Set<() => void> }
// One edit per exercise, language and owner: every editor of it on this page shows the same text, so no copy can replace another.
// `error` says why the text is not stored here; it stays until a save succeeds, whatever `status` reports.
// A dirty edit holds text that is not stored (its revision is the saved version that this text continues) and survives closing the editors.
const openEdits = new Map<string, OpenEdit>()
const releaseEdit = (key: string, edit: OpenEdit) => { if (!edit.views.size && !edit.saves && !edit.dirty) openEdits.delete(key) }
const scopeKey = (scope: PracticeScope) => JSON.stringify(scope)
// The published explanations are frozen; this last sentence of some of them predates the server check of the same examples.
const outdatedNote = / (?:Публичные примеры и quiz служат самопроверкой, не серверным зачётом|Это открытая formative самопроверка; quiz\/fixture не создают server pass)\.$/
// Twelve digits hide floating-point noise such as 0.33000000000000007 from the reader; grading compares the exact value.
const shownOutput = (json: string) => JSON.stringify(JSON.parse(json, (_key, value) => typeof value === 'number' ? Number(value.toPrecision(12)) : value))
const blankRecord = (): LocalPracticeRecord => ({ version: 1, draft: null, help: [], history: [] })
const prerequisiteTitle = (key: string) => practiceTopics.find(topic => topic.id === key)?.title ?? getConcept(key.replace(/^concept\./, ''))?.title ?? ({ 'concept.chain-rule': 'Правило цепочки', 'concept.partial-derivative': 'Частная производная' } as Record<string, string>)[key] ?? 'Основание из объяснения темы'

export function PracticePanel({ lessonId, topicId: chapterTopic, ownerId, initialSelection, onSaveCloudDraft, onLoadCloudDraft, onGradeCode, hasPendingGrade, signInAvailable, headingLevel = 2 }: { lessonId: string; topicId?: string; ownerId?: string; initialSelection?: PracticeSelection; onSaveCloudDraft?: SaveCloudDraft; onLoadCloudDraft?: LoadCloudDraft; onGradeCode?: GradeCode; hasPendingGrade?: (scope: PracticeScope) => boolean; signInAvailable?: boolean; headingLevel?: 2 | 3 }) {
  const id = useId()
  const Heading = headingLevel === 3 ? 'h3' : 'h2'
  const [store] = useState(browserPracticeStore)
  const topics = practiceTopics.filter(topic => topic.lessonId === lessonId && (!chapterTopic || topic.id === chapterTopic || topic.id.startsWith(chapterTopic + '.') || topic.id.startsWith(chapterTopic + '-')))
  const selected = initialSelection && initialSelection.scope.ownerId === ownerId && initialSelection.scope.releaseId === practiceRelease ? initialSelection : undefined
  const [topicId, setTopicId] = useState(selected?.topicId ?? '')
  const [exerciseId, setExerciseId] = useState(selected?.scope.exerciseId ?? '')
  const [preference] = useState(() => {
    try { return { language: store.getPrimaryLanguage(practiceRelease, ownerId), error: '' } }
    catch (error) { return { language: 'python' as PracticeLanguage, error: errorMessage(error) } }
  })
  const [primary, setPrimary] = useState(preference.language)
  const [language, setLanguage] = useState(selected?.scope.language ?? preference.language)
  const [notice, setNotice] = useState(preference.error)
  const [saving, setSaving] = useState(false)
  // Only the exercise requested by «Продолжить» or by the search takes focus; later select changes keep it.
  const focusFirst = useRef(Boolean(selected))
  useEffect(() => { focusFirst.current = false }, [])
  useEffect(() => {
    const syncPrimary = () => {
      try { setPrimary(store.getPrimaryLanguage(practiceRelease, ownerId)) }
      catch (error) { setNotice(errorMessage(error)) }
    }
    const syncStorage = (event: StorageEvent) => { if (event.key === null || event.key === primaryLanguageKey(practiceRelease, ownerId) || (ownerId && event.key === languagePreferenceKey(practiceRelease, ownerId))) syncPrimary() }
    window.addEventListener('rustml-practice-language', syncPrimary)
    window.addEventListener('rustml-practice-change', syncPrimary)
    window.addEventListener('storage', syncStorage)
    return () => { window.removeEventListener('rustml-practice-language', syncPrimary); window.removeEventListener('rustml-practice-change', syncPrimary); window.removeEventListener('storage', syncStorage) }
  }, [store, ownerId])
  const topic = topics.find(t => t.id === topicId) ?? topics[0]
  const exercise = topic?.exercises.find(e => e.id === exerciseId) ?? topic?.exercises[0]

  return <section className="practice-panel panel" id={`${id}-practice`} aria-labelledby={`${id}-title`}>
    <span className="eyebrow">Практика</span>
    <Heading id={`${id}-title`}>{topic?.title ?? 'Заданий пока нет'}</Heading>
    <p>{ownerId ? 'Ответы и история помощи сохраняются в аккаунте.' : 'Без входа ответы и код не отправляются на сервер.'} Вопрос проверяет понимание.</p>
    {!topic || !exercise ? <p className="note">Для этого урока в текущем выпуске ещё нет практики. Чтение урока доступно без ограничений.</p> : <>
      <div className="practice-selectors">
        <label htmlFor={`${id}-topic`}>Тема<select id={`${id}-topic`} value={topic.id} disabled={saving} onChange={event => { setTopicId(event.target.value); setExerciseId('') }}>{topics.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}</select></label>
        <label htmlFor={`${id}-exercise`}>Задание<select id={`${id}-exercise`} value={exercise.id} disabled={saving} onChange={event => setExerciseId(event.target.value)}>{topic.exercises.map(e => <option key={e.id} value={e.id}>{e.evidenceScope === 'repeat' ? 'Повторение · ' : e.mode === 'transfer' && !e.title.startsWith('Перенос') ? 'Перенос · ' : ''}{e.title}</option>)}</select></label>
        <label htmlFor={`${id}-language`}>Язык черновика<select id={`${id}-language`} value={language} disabled={saving} onChange={event => setLanguage(event.target.value as PracticeLanguage)}>{Object.entries(languageLabels).map(([key, title]) => <option value={key} key={key}>{title}{key === primary ? ' · основной' : ''}</option>)}</select></label>
      </div>
      {/* A concept dialog embeds the practice of its own concept, so a link to it would lead nowhere. */}
      {topic.sourceSection && !(topic.id === chapterTopic && topic.id.startsWith('concept.')) && <p>{topic.id.startsWith('concept.') ? <ConceptLink concept={topic.id.slice(8)}>Разобрать основание: {topic.title}</ConceptLink> : <a href={explanationHref(lessonId, topic.id)} onClick={openExplanation}>Вернуться к объяснению: {topic.title}</a>}</p>}
      <p className="note">Предпосылки: {topic.prerequisites.map(prerequisiteTitle).join(', ') || 'достаточно текущего объяснения'}.</p>
      <details>
        <summary>Настройки практики</summary>
        <p className="note">Основной маршрут: {languageLabels[primary]}. Работа на других языках сохраняется отдельно. Смена языка открывает его собственный черновик.</p>
        <div className="button-row"><button type="button" disabled={language === primary || saving} onClick={async () => {
          setSaving(true)
          try {
            await store.setPrimaryLanguage(practiceRelease, language, ownerId); setPrimary(language); window.dispatchEvent(new Event('rustml-practice-language'))
            setNotice(`Основной язык на этом устройстве: ${languageLabels[language]}. ${ownerId ? 'Выбор отправится при синхронизации прогресса. ' : ''}История других языков сохранена.`)
          } catch (error) { setNotice(errorMessage(error)) }
          finally { setSaving(false) }
        }}>Сделать {languageLabels[language]} основным</button></div>
        <p className="note">Версия заданий: {practiceRelease}.</p>
      </details>
      <PracticeEditor key={`${ownerId || 'guest'}/${practiceRelease}/${exercise.id}/${language}`} exercise={exercise} original={originalExercise(topic, exercise)} scope={{ releaseId: practiceRelease, exerciseId: exercise.id, language, ownerId }} store={store} autoFocus={focusFirst.current} onSaving={setSaving} onSaveCloudDraft={onSaveCloudDraft} onLoadCloudDraft={onLoadCloudDraft} onGradeCode={onGradeCode} hasPendingGrade={hasPendingGrade} signInAvailable={signInAvailable} headingLevel={headingLevel} />
    </>}
    {notice && <p role="status" aria-live="polite" className="practice-notice">{notice}</p>}
  </section>
}

function PracticeEditor({ exercise, original, scope, store, autoFocus, onSaving, onSaveCloudDraft, onLoadCloudDraft, onGradeCode, hasPendingGrade, signInAvailable, headingLevel }: { exercise: PracticeExercise; original?: PracticeExercise; scope: PracticeScope; store: LocalPracticeStore; autoFocus: boolean; onSaving: (saving: boolean) => void; onSaveCloudDraft?: SaveCloudDraft; onLoadCloudDraft?: LoadCloudDraft; onGradeCode?: GradeCode; hasPendingGrade?: (scope: PracticeScope) => boolean; signInAvailable?: boolean; headingLevel: 2 | 3 }) {
  const id = useId()
  const Title = headingLevel === 3 ? 'h4' : 'h3', HelpTitle = headingLevel === 3 ? 'h5' : 'h4'
  const [initial] = useState(() => {
    try { return { record: store.read(scope), error: '', blocked: false } }
    catch (error) { return { record: blankRecord(), error: errorMessage(error), blocked: needsDecision(error) } }
  })
  const [edit] = useState(() => {
    const open = openEdits.get(scopeKey(scope))
    if (open) return open
    const draft = initial.record.draft
    const created: OpenEdit = { code: draft?.code ?? exercise.starter[scope.language], revision: draft?.revision ?? 0, dirty: false, blocked: initial.blocked, status: '', error: initial.error, conflict: null, queue: Promise.resolve(), saves: 0, views: new Set() }
    openEdits.set(scopeKey(scope), created)
    return created
  })
  const { code, conflict } = edit, status = [edit.error, edit.status].filter(Boolean).join(' ')
  const [, redraw] = useState(0)
  const [record, setRecord] = useState(initial.record)
  const [busy, setBusy] = useState(false)
  const [answer, setAnswer] = useState<number | null>(null)
  const [checked, setChecked] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [visibleHelp, setVisibleHelp] = useState<string[]>(initial.record.help.map(h => h.kind))
  const [historyOpen, setHistoryOpen] = useState(false)
  const [answered, setAnswered] = useState(false)
  const [resultsShown, setResultsShown] = useState(false)
  // An untouched starter is not work, an unreadable record is. Drafts in the other languages are named only in the table inside the code block.
  const hasWork = (answers: boolean) => (Object.keys(languageLabels) as PracticeLanguage[]).some(language => {
    try {
      const { draft, help, history } = store.read({ ...scope, language })
      return help.length > 0 || (answers && history.length > 0) || (draft !== null && draft.code !== exercise.starter[language])
    } catch { return true }
  })
  // The code starts open when it holds work or a message about it; a closed editor could not take the requested focus.
  const [codeOpen, setCodeOpen] = useState(() => {
    if (autoFocus || initial.error || edit.dirty || edit.conflict || hasWork(true)) return true
    try { return Boolean(hasPendingGrade?.(scope)) } catch { return false } // The effect below reports this error.
  })
  // Work can appear later in #practice or in another tab, while the lesson keeps this editor. An answer given here must not open the code.
  const workShown = useRef(codeOpen)
  const title = useRef<HTMLHeadingElement>(null)
  // The requested focus goes to the reader's own text; without it, to the task, because the starter stands far below it.
  const ownText = code !== exercise.starter[scope.language]
  useEffect(() => { if (autoFocus && !ownText) title.current?.focus() }, [])
  const [cloudCode, setCloudCode] = useState<string | null>(null)
  const [gradeStatus, setGradeStatus] = useState('')
  const [gradingBusy, setGradingBusy] = useState(false)
  const [helpBusy, setHelpBusy] = useState(false)
  const [helpStatus, setHelpStatus] = useState('')
  // Every practice change in this browser renews the record, so help opened in another exercise is seen too.
  const solutionKnown = useMemo(() => solutionShown(store, practiceTopics, scope), [record])
  const gradeAbort = useRef<AbortController | null>(null)
  const gradeCallback = useRef(onGradeCode)
  gradeCallback.current = onGradeCode
  const show = () => edit.views.forEach(view => view())
  const setStatus = (text: string) => { edit.status = text; show() }
  async function checkCode() {
    if (!gradeCallback.current || gradingBusy || helpBusy || edit.blocked || conflict) return
    const control = new AbortController(); gradeAbort.current?.abort(); gradeAbort.current = control
    setGradingBusy(true); setGradeStatus('Сохраняем код и историю помощи перед отправкой…')
    try {
      await edit.queue
      if (edit.blocked) throw new Error('Разрешите конфликт черновика перед отправкой.')
      // A pending submission only fetches its result, so it does not need the text of this editor.
      if (edit.dirty && edit.code === code && !hasPendingGrade?.(scope)) throw new Error('Код не сохранён на этом устройстве, поэтому проверка не отправлена. Освободите место или сократите код и повторите.')
      await gradeCallback.current(scope, code, control.signal, message => { if (!control.signal.aborted) setGradeStatus(message) })
    }
    catch (error) { if (!control.signal.aborted) setGradeStatus(errorMessage(error)) }
    finally { if (!control.signal.aborted) setGradingBusy(false) }
  }
  useEffect(() => {
    let pending = false
    try { pending = Boolean(hasPendingGrade?.(scope)) } catch (error) { setGradeStatus(errorMessage(error)) }
    if (pending && gradeCallback.current) void checkCode()
    return () => { gradeAbort.current?.abort() }
    // This editor is keyed by owner/release/exercise/language; updates must not restart polling.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const update = () => {
      try {
        const next = store.read(scope)
        setRecord(next)
        setVisibleHelp(current => [...new Set([...current, ...next.help.map(receipt => receipt.kind)])])
        // The damaged record was replaced, here or in another tab; the revisions of the new one start again.
        const replaced = edit.blocked && !edit.conflict
        if (replaced) { edit.revision = 0; edit.blocked = false; edit.error = '' }
        // The same exercise can be open in another tab. A save of this page answers for itself in persist().
        if (!edit.saves && shouldAdoptDraft(next.draft, edit)) {
          edit.revision = next.draft.revision; edit.code = next.draft.code; edit.dirty = false; edit.status = edit.error = ''
        } else if (replaced && edit.dirty) persist(edit.code)
      } catch (error) { edit.error ||= errorMessage(error) }
      if (!workShown.current && (edit.dirty || hasWork(false))) { workShown.current = true; setCodeOpen(true) }
      redraw(count => count + 1)
    }
    if (edit.dirty && !edit.views.size && !edit.error) edit.status = 'Есть несохранённый код из этой сессии. Сохраните или скачайте файл.'
    openEdits.set(scopeKey(scope), edit); edit.views.add(update)
    show() // The stored record may have changed between the first render and this subscription.
    window.addEventListener('rustml-practice-change', update)
    window.addEventListener('storage', update)
    return () => {
      window.removeEventListener('rustml-practice-change', update); window.removeEventListener('storage', update)
      edit.views.delete(update); releaseEdit(scopeKey(scope), edit)
    }
  }, [store, scope.releaseId, scope.exerciseId, scope.language, scope.ownerId])

  function persist(nextCode: string, saved = '') {
    if (edit.code !== nextCode) edit.status = ''
    edit.code = nextCode; edit.dirty = true; show()
    if (edit.blocked) return
    edit.saves++
    edit.queue = edit.queue.then(async () => {
      try {
        if (edit.blocked) return
        const draft = await store.saveDraft(scope, nextCode, edit.revision)
        edit.revision = draft.revision
        edit.dirty = edit.code !== nextCode // also after an earlier queued save of the same text
        if (!edit.dirty) { edit.error = ''; edit.status = saved }
      } catch (error) {
        edit.blocked = needsDecision(error); edit.error = errorMessage(error)
        if (error instanceof PracticeStorageError && error.kind === 'conflict') edit.conflict = error
      } finally { edit.saves--; show(); releaseEdit(scopeKey(scope), edit) }
    })
  }

  function download(source = code, suffix = '', extension = extensions[scope.language]) {
    const url = URL.createObjectURL(new Blob([source], { type: 'text/plain;charset=utf-8' }))
    const link = document.createElement('a')
    link.href = url; link.download = `${exercise.id}${suffix}.${extension}`; link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  async function replaceDamaged() {
    try {
      download(browserStorage.getItem(practiceStorageKey(scope)) ?? '', '-damaged', 'txt')
      if (!await store.replaceDamaged(scope)) return show() // A second press or another tab has already started the new record.
      persist(edit.code, 'Код сохранён на этом устройстве.')
      // The pressed button disappears with its block, so the editor takes the focus; it cannot do that while it is closed.
      const details = document.getElementById(`${id}-details`) as HTMLDetailsElement | null
      if (details) details.open = true
      document.getElementById(`${id}-code`)?.focus()
    } catch (error) { setStatus(errorMessage(error)) }
  }

  async function openHelp(kind: string, title: string) {
    if (helpBusy || gradingBusy || visibleHelp.includes(kind)) return
    setHelpBusy(true)
    try { const next = await store.recordHelp(scope, kind); setRecord(next); setVisibleHelp(current => [...new Set([...current, kind])]); setHelpStatus(`${title}: текст открыт ниже кнопки.`) }
    catch (error) {
      setHelpStatus(`${errorMessage(error)} Помощь не открыта: её просмотр сначала нужно сохранить. Освободите место или восстановите хранилище и повторите нажатие.`)
    }
    finally { setHelpBusy(false) }
  }

  // In a few exercises an example contains the answer to the question: there the examples follow it, so opening them moves nothing above.
  const examplesLast = hideExamplesUntilQuiz.has(exercise.id)
  const examples = <div className="practice-examples">
    <table className="data-table"><caption>Открытые примеры для ручного разбора; код здесь не запускается</caption><thead><tr><th scope="col">Вход</th><th scope="col">Ожидаемый результат</th></tr></thead><tbody>{gradedFixtures(exercise).map((f, i) => <tr key={i}><td><code>{f.input}</code>{i >= exercise.fixtures.length && <div>дополнительный пример</div>}</td><td>{resultsShown ? <code>{shownOutput(f.output)}</code> : '…'}</td></tr>)}</tbody></table>
    <button type="button" onClick={() => setResultsShown(!resultsShown)}>{resultsShown ? 'Скрыть результат' : 'Показать результат'}</button>
  </div>
  // One set of messages: next to the buttons while the code is open, and right under it while it is closed.
  const messages = <>
    <p role="status" aria-live="polite" aria-atomic="true" className="practice-save">{status}</p>
    {gradeStatus && <p role="status" aria-live="polite" aria-atomic="true" className="practice-save">{gradeStatus}</p>}
    {cloudCode !== null && <div className="practice-conflict">
      <label htmlFor={`${id}-cloud`}>Облачная версия · только для чтения</label>
      <textarea id={`${id}-cloud`} readOnly value={cloudCode} rows={8} wrap="off" />
      <p>Перед заменой скачайте свой локальный код. Можно скопировать нужные строки облачной версии и объединить их в основном редакторе.</p>
      <div className="button-row"><button type="button" onClick={() => download()}>Скачать мой локальный код</button><button type="button" onClick={() => download(cloudCode, '-cloud')}>Скачать облачный код</button><button type="button" disabled={busy || Boolean(conflict)} onClick={() => { edit.blocked = false; persist(cloudCode, 'Облачный код сохранён на этом устройстве.') }}>Заменить локальный код облачным и сохранить</button><button type="button" onClick={() => setCloudCode(null)}>Закрыть сравнение</button></div>
    </div>}
    {edit.blocked && !conflict && <div className="practice-conflict">
      <p>Запись этого задания на этом языке не читается, поэтому код, помощь и ответы не сохраняются. Кнопка скачает её файлом и начнёт новую запись с кодом из редактора. {scope.ownerId ? 'Помощь и ответы, уже отправленные в аккаунт, вернутся при синхронизации. Код, сохранённый в аккаунте, остаётся там: посмотрите его кнопкой «Открыть облачный черновик». Остальное останется только в этом файле.' : 'Прежний черновик, открытая помощь и ответы останутся только в этом файле.'}</p>
      <button type="button" onClick={() => void replaceDamaged()}>Скачать повреждённую запись и начать заново</button>
    </div>}
    {conflict && <div className="practice-conflict" role="alert">
      <p>Конфликт версий. Ваш код сохранён в редакторе, а другая версия показана ниже. Скачайте обе или объедините их вручную.</p>
      <label htmlFor={`${id}-conflict`}>Другая сохранённая версия · {conflict.current?.revision ?? 0}</label>
      <textarea id={`${id}-conflict`} readOnly value={conflict.current?.code ?? ''} rows={8} wrap="off" />
      <div className="button-row"><button type="button" onClick={() => download(conflict.current?.code ?? '', '-other')}>Скачать другую версию</button><button type="button" onClick={() => {
        edit.revision = conflict.current?.revision ?? 0; edit.blocked = false; edit.conflict = null; persist(code, 'Код сохранён на этом устройстве.')
      }}>Сохранить мой объединённый код поверх версии {conflict.current?.revision ?? 0}</button></div>
    </div>}
  </>

  return <div className="practice-editor">
    <Title ref={title} tabIndex={-1}>{exercise.title}</Title>
    <p className="practice-mode">{exercise.evidenceScope === 'repeat' ? 'Повторение известных примеров: разбор и варианты A/B используют общий банк. Результаты сохраняются, но самостоятельный перенос этой темы пока не подтверждается.' : exercise.mode === 'transfer' ? 'Перенос на новые условия. Подсказки учитываются в каждом варианте отдельно, а открытое полное решение — во всех заданиях с таким же решением.' : 'Разберите правило и напишите небольшой фрагмент.'}</p>
    <div className="practice-statement">
      <p>{exercise.prompt}</p>{exercise.contractNote && <p className="note">{exercise.contractNote}</p>}<div className="formula">{exercise.formula}</div>
      {original && <details><summary>Исходное условие этой функции</summary><p>{original.prompt}</p>{original.contractNote && <p className="note">{original.contractNote}</p>}<div className="formula">{original.formula}</div></details>}
      {!examplesLast && examples}
    </div>
    <fieldset className="practice-quiz"><legend>Самопроверка понимания</legend><p>{exercise.quiz.question}</p>{optionOrder(exercise.quiz.options).map(index => <label key={index}><input type="radio" name={`${id}-quiz`} checked={answer === index} onChange={() => { setAnswer(index); setFeedback(''); setChecked(false) }} />{exercise.quiz.options[index]}</label>)}
      <button type="button" disabled={answer === null} aria-disabled={checked} onClick={async () => {
        if (answer === null || checked) return
        setChecked(true); setAnswered(true)
        const correct = answer === exercise.quiz.correctIndex
        setFeedback(`${correct ? 'Ответ совпал с учебным разбором.' : 'Попробуйте объяснить правило ещё раз.'} ${exercise.quiz.explanation}`)
        try { setRecord(await store.recordQuiz(scope, answer, correct)) }
        catch (error) { setChecked(false); setStatus(errorMessage(error)) }
      }}>Проверить понимание</button><p role="status" aria-live="polite">{feedback}</p>
    </fieldset>
    {examplesLast && (answered || record.history.length ? examples : <p className="note">Примеры откроются после ответа на вопрос.</p>)}
    <details id={`${id}-details`} className="practice-code" open={codeOpen} onToggle={event => setCodeOpen(event.currentTarget.open)}>
      <summary>Написать код</summary>
      <label htmlFor={`${id}-code`}>Ваш код · {languageLabels[scope.language]}</label>
      <textarea id={`${id}-code`} autoFocus={autoFocus && ownText} value={code} spellCheck={false} autoCapitalize="off" autoCorrect="off" wrap="off" rows={16} aria-describedby={`${id}-save ${id}-execution`} onChange={event => persist(event.target.value)} />
      <p id={`${id}-save`} className="note">{record.draft ? `На этом устройстве сохранена версия ${record.draft.revision}.` : code === exercise.starter[scope.language] ? 'Стартовый фрагмент. Дополните свою функцию.' : 'Этот код ещё не сохранён на устройстве.'}</p>
      <p className="note">{onSaveCloudDraft ? 'Автосохранение — в этом браузере. Чтобы перенести текущий код на другое устройство, нажмите «Сохранить в аккаунте».' : 'Чтобы перенести код на другое устройство, скачайте файл.'}{onGradeCode && ' Сохранение не проверяет код и не подтверждает освоение.'}</p>
      <div className="button-row">
        <button type="button" onClick={() => download()}>Скачать .{extensions[scope.language]}</button>
        <button type="button" disabled={busy || Boolean(conflict)} onClick={() => { edit.blocked = false; persist(code, 'Код сохранён на этом устройстве.') }}>Сохранить на устройстве</button>
        {onSaveCloudDraft && <button type="button" disabled={busy || Boolean(conflict)} onClick={async () => {
          setBusy(true); onSaving(true)
          try { const message = await onSaveCloudDraft(scope, code, edit.revision); setStatus(`${message || 'Черновик сохранён в аккаунте. Код не проверен.'}${edit.code === code || edit.error ? '' : ' Последние правки пока только на этом устройстве.'}`) }
          catch (error) { setStatus(errorMessage(error)) }
          finally { setBusy(false); onSaving(false) }
        }}>Сохранить в аккаунте</button>}
        {onLoadCloudDraft && <button type="button" disabled={busy} onClick={async () => {
          setBusy(true); onSaving(true)
          try { setCloudCode(await onLoadCloudDraft(scope)); setStatus('Облачный черновик открыт для сравнения. Код в редакторе не изменён.') }
          catch (error) { setStatus(errorMessage(error)) }
          finally { setBusy(false); onSaving(false) }
        }}>Открыть облачный черновик</button>}
        {onGradeCode && <button type="button" disabled={busy || gradingBusy || helpBusy || Boolean(conflict) || edit.blocked} aria-describedby={`${id}-execution`} onClick={() => void checkCode()}>{gradingBusy ? 'Проверяем открытые примеры…' : 'Проверить код на сервере'}</button>}
      </div>
      <p id={`${id}-execution`} className="note">{onGradeCode ? 'Сервер сверяет код с открытыми примерами; сколько их проверено, показывает результат. Отклонение неверных входов он не проверяет.'
        : scope.ownerId ? 'Серверный исполнитель ещё не подключён. Вопрос выше — самопроверка понимания; он не запускает и не оценивает ваш код.'
        : signInAvailable ? 'Войдите, чтобы сохранять код в аккаунте. Вопрос на понимание работает без входа.'
        : 'Вход сейчас недоступен. Вопрос на понимание работает без входа.'}</p>
      {codeOpen && messages}
      <section className="practice-help" aria-labelledby={`${id}-help`}>
        <HelpTitle id={`${id}-help`}>Помощь по шагам</HelpTitle>
        <p className="note">Открытие подсказки или решения записывается для этого задания и языка.</p>
        {/* A hint that repeats the formula shown above would only cost independence; the others keep their index. */}
        {exercise.hints.map((hint, index) => hint === exercise.formula ? null : <div key={index}><button type="button" disabled={index > 0 && !visibleHelp.includes(`hint-${index - 1}`)} aria-disabled={gradingBusy || helpBusy || visibleHelp.includes(`hint-${index}`)} onClick={() => void openHelp(`hint-${index}`, `Подсказка ${index + 1}`)}>Подсказка {index + 1}{visibleHelp.includes(`hint-${index}`) ? ' · открыта' : ''}</button>{visibleHelp.includes(`hint-${index}`) && <p>{hint}</p>}</div>)}
        <p id={`${id}-solution-note`} className="note">Открытое полное решение учитывается как помощь во всех заданиях на этом языке с таким же решением: они уже не подтвердят самостоятельную работу.</p>
        <div className="button-row"><button type="button" aria-disabled={gradingBusy || helpBusy || visibleHelp.includes('explanation')} onClick={() => void openHelp('explanation', 'Разбор')}>Открыть разбор</button><button type="button" aria-disabled={gradingBusy || helpBusy || visibleHelp.includes('solution')} aria-describedby={`${id}-solution-note`} onClick={() => void openHelp('solution', 'Полное решение')}>Открыть полное решение</button></div>
        <p role="status" aria-live="polite">{helpStatus}</p>
        {visibleHelp.includes('explanation') && <p>{exercise.explanation.replace(outdatedNote, '')}</p>}
        {visibleHelp.includes('solution') && <><label htmlFor={`${id}-solution`}>Эталон для разбора · {languageLabels[scope.language]}</label><textarea id={`${id}-solution`} readOnly value={exercise.solution[scope.language]} rows={10} wrap="off" /></>}
        {solutionKnown && !visibleHelp.includes('solution') && <p className="note">Такое же решение уже открывали в другом задании, поэтому проверка учтёт помощь и здесь.</p>}
        <p className="note">Помощь: {visibleHelp.length ? 'открыта в этом варианте' : initial.error ? 'историю не удалось прочитать' : solutionKnown ? 'учтено решение, открытое в другом задании' : 'в этом задании на этом языке ещё не открывалась'}.</p>
      </section>
      <button type="button" aria-expanded={historyOpen} aria-controls={`${id}-history`} onClick={() => setHistoryOpen(!historyOpen)}>{scope.ownerId ? 'История аккаунта' : 'История на этом устройстве'} · самопроверок: {record.history.length}</button>
      <div id={`${id}-history`} hidden={!historyOpen} className="practice-history"><p>Это ответы на вопрос, а не проверки кода и не подтверждённые достижения. Последние 100 записей хранятся отдельно для каждого языка и версии практики.</p>{record.history.length ? <ol>{[...record.history].reverse().map((entry, i) => <li key={i}>{new Date(entry.at).toLocaleString('ru-RU')} · {languageLabels[scope.language]} · {entry.correct ? 'ответ совпал' : 'нужно повторить'} · версия черновика {entry.draftRevision}</li>)}</ol> : <p>Самопроверок пока нет.</p>}</div>
      <table className="data-table"><caption>Локальная работа по языкам · только это задание, без зачёта освоения</caption><thead><tr><th scope="col">Язык</th><th scope="col">Черновик</th><th scope="col">Самопроверки понимания</th></tr></thead><tbody>{(Object.keys(languageLabels) as PracticeLanguage[]).map(language => {
        try {
          const local = language === scope.language ? record : store.read({ ...scope, language })
          return <tr key={language}><th scope="row">{languageLabels[language]}</th><td>{local.draft ? `версия ${local.draft.revision}` : 'не сохранён'}</td><td>Совпало ответов: {local.history.filter(h => h.correct).length} · записей: {local.history.length}</td></tr>
        } catch { return <tr key={language}><th scope="row">{languageLabels[language]}</th><td colSpan={2}>Локальная история недоступна</td></tr> }
      })}</tbody></table>
    </details>
    {!codeOpen && messages}
    <p className="note">{onGradeCode ? 'Результат относится к открытым примерам отправленной версии. Прогресс тем учитывается в аккаунте вместе с историей помощи.' : 'Подтверждённое освоение: данных серверной проверки пока нет.'} Чтение следующих тем доступно.</p>
  </div>
}
