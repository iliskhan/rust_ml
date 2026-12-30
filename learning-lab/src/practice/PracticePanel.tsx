import { useEffect, useId, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { getConcept } from '../concepts'
import { gradedFixtures, originalExercise, practiceRelease, practiceTopics, sameFunctionAsFirst, type PracticeExercise, type PracticeLanguage, type PracticeTopic } from './all-catalog'
import { browserPracticeStore, browserStorage, practiceStorageKey, PracticeStorageError, shouldAdoptDraft, solutionShown, type LocalPracticeStore, type LocalPracticeRecord, type PracticeScope } from './local-progress'
import './practice.css'
import type { CloudAttempt } from './cloud'
import type { GradeCode } from './grading'
import { hideExamplesUntilQuiz, taskParts } from './practice-overlays'
import { countFirstTries, helpNames, knownAnswers, readTopicWork, recordAnswer, type ExerciseWork } from './progress/learning-progress'
import { ExplanationLink, QuizQuestion, shownValue } from './QuizQuestion'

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
const readOutput = (json: string): unknown => JSON.parse(json, (_key, value) => typeof value === 'number' ? Number(value.toPrecision(12)) : value)
/** A number typed by hand, with a comma or a dot and either minus sign; null for any other text. */
const typedNumber = (text: string) => /^[+−-]?(\d+([.,]\d+)?|[.,]\d+)$/.test(text) ? Number(text.replace('−', '-').replace(',', '.')) : null
/** A long fraction may be rounded to two or more decimals. */
const matches = (text: string, value: number, expected: number) => {
  const decimals = text.split(/[.,]/)[1]?.length ?? 0
  return Math.abs(value - expected) <= (decimals >= 2 ? .5 * 10 ** -decimals : 0) + 1e-6
}
/** One field per number of a result, as [name, number]; the only number needs no name. No fields for a result that is not one to six numbers. */
const answerFields = (result: unknown): [string, number][] => {
  const numbers = typeof result === 'number' ? [['', result] as const] : Object.entries(result as object)
  return numbers.length > 6 || numbers.some(([, number]) => typeof number !== 'number') ? []
    : numbers.map(([key, number]) => [numbers.length < 2 ? '' : Array.isArray(result) ? `${Number(key) + 1}-е число` : key, number])
}
const judge = (text: string, expected: number) => {
  const number = typedNumber(text)
  return !text ? 'empty' : number === null ? 'unreadable' : matches(text, number, expected) ? 'right' : 'wrong'
}
/** The mark of a checked field: a sign, words and a colour. */
const marks = { right: ['✓ ', 'Совпало', 'feedback-correct'], wrong: ['↻ ', 'Пока не совпало', 'feedback-retry'], empty: ['', 'не заполнено'], unreadable: ['', 'не число'] }
const ordinals = ['первое', 'второе', 'третье', 'четвёртое', 'пятое', 'шестое']
/** What the published exercise is in its topic; its own title stays the heading below. */
const exerciseKind = (topic: PracticeTopic, exercise: PracticeExercise) => exercise === topic.exercises[0] ? 'С разбором' : exercise.evidenceScope === 'repeat' ? 'Повторение' : sameFunctionAsFirst(topic, exercise) ? 'Новый пример' : 'Новая функция'
/** Whether the last answer was right, as in «Мой прогресс». An unreadable record may hide a later one. */
const lastAnswer = ({ scope, answers, unreadable }: ExerciseWork) => unreadable ? undefined : knownAnswers(scope, answers).at(-1)
const blankRecord = (): LocalPracticeRecord => ({ version: 1, draft: null, help: [], history: [] })
const prerequisiteTitle = (key: string) => practiceTopics.find(topic => topic.id === key)?.title ?? getConcept(key.replace(/^concept\./, ''))?.title ?? ({ 'concept.chain-rule': 'Правило цепочки', 'concept.partial-derivative': 'Частная производная' } as Record<string, string>)[key] ?? 'Основание из объяснения темы'

export function PracticePanel({ lessonId, topicId: chapterTopic, ownerId, initialSelection, onSaveCloudDraft, onLoadCloudDraft, onGradeCode, hasPendingGrade, signInAvailable, headingLevel = 2 }: { lessonId: string; topicId?: string; ownerId?: string; initialSelection?: PracticeSelection; onSaveCloudDraft?: SaveCloudDraft; onLoadCloudDraft?: LoadCloudDraft; onGradeCode?: GradeCode; hasPendingGrade?: (scope: PracticeScope) => boolean; signInAvailable?: boolean; headingLevel?: 2 | 3 }) {
  const id = useId()
  const Heading = headingLevel === 3 ? 'h3' : 'h2'
  const [store] = useState(browserPracticeStore)
  const topics = practiceTopics.filter(topic => topic.lessonId === lessonId && (!chapterTopic || topic.id === chapterTopic || topic.id.startsWith(chapterTopic + '.') || topic.id.startsWith(chapterTopic + '-')))
  const selected = initialSelection && initialSelection.scope.ownerId === ownerId && initialSelection.scope.releaseId === practiceRelease ? initialSelection : undefined
  // A chapter opens the exercise that holds the reader's work. Code that storage refused exists only here, so it goes first and also names its language.
  const [started] = useState(() => {
    if (selected || !chapterTopic) return undefined
    const work = topics.flatMap(topic => readTopicWork(store, topic, practiceRelease, ownerId).map(({ exercise, unreadable, lastActivityAt }) => ({
      topicId: topic.id, exerciseId: exercise.id, recorded: unreadable || lastActivityAt !== null,
      unsaved: (Object.keys(languageLabels) as PracticeLanguage[]).find(language => openEdits.get(scopeKey({ releaseId: practiceRelease, exerciseId: exercise.id, language, ownerId }))?.dirty),
    })))
    return work.find(({ unsaved }) => unsaved) ?? work.find(({ recorded }) => recorded)
  })
  const [topicId, setTopicId] = useState(selected?.topicId ?? started?.topicId ?? '')
  const [exerciseId, setExerciseId] = useState(selected?.scope.exerciseId ?? started?.exerciseId ?? '')
  const [preference] = useState(() => {
    try { return { language: store.getPrimaryLanguage(practiceRelease, ownerId), error: '' } }
    catch (error) { return { language: 'python' as PracticeLanguage, error: errorMessage(error) } }
  })
  const [primary, setPrimary] = useState(preference.language)
  const [language, setLanguage] = useState(selected?.scope.language ?? started?.unsaved ?? preference.language)
  const [notice, setNotice] = useState(preference.error)
  const [saving, setSaving] = useState(false)
  // Only the exercise requested by «Продолжить» or by the search takes focus; a later choice above it keeps the focus there.
  const focusFirst = useRef(Boolean(selected))
  // «Следующее задание» disappears with its exercise, so the title of the next one takes the focus.
  const focusTitle = useRef(false)
  // The list of languages stands in the code block of the editor, which another language replaces: the block stays open, and the new list takes the focus and the place of the old one, although the card of the last answer above it is gone.
  const oldListTop = useRef<number | null>(null), languageList = useRef<HTMLSelectElement>(null)
  useEffect(() => { focusFirst.current = false }, [])
  useEffect(() => {
    const list = languageList.current
    if (list && oldListTop.current !== null) {
      list.focus({ preventScroll: true });
      (list.closest('.explorer-frame') ?? document.scrollingElement!).scrollTop += list.getBoundingClientRect().top - oldListTop.current
    }
    oldListTop.current = null
  }, [language])
  const [, redraw] = useState(0)
  useEffect(() => {
    const update = () => {
      redraw(count => count + 1) // The marks on the exercise buttons.
      try { setPrimary(store.getPrimaryLanguage(practiceRelease, ownerId)) }
      catch (error) { setNotice(errorMessage(error)) }
    }
    const events = ['rustml-practice-language', 'rustml-practice-change', 'storage']
    events.forEach(name => window.addEventListener(name, update))
    return () => events.forEach(name => window.removeEventListener(name, update))
  }, [store, ownerId])
  const topic = topics.find(t => t.id === topicId) ?? topics[0]
  const exercise = topic?.exercises.find(e => e.id === exerciseId) ?? topic?.exercises[0]
  // A concept dialog embeds the practice of its own concept, so a link to it would lead nowhere.
  const explanation = topic?.sourceSection && !(topic.id.startsWith('concept.') && topic.id === chapterTopic) && <ExplanationLink topic={topic} />
  const settings = <>
    <div className="practice-selectors"><label htmlFor={`${id}-language`}>Язык черновика<select id={`${id}-language`} ref={languageList} value={language} disabled={saving} onChange={event => { oldListTop.current = event.target.getBoundingClientRect().top; setLanguage(event.target.value as PracticeLanguage) }}>{Object.entries(languageLabels).map(([key, title]) => <option value={key} key={key}>{title}{key === primary ? ' · основной' : ''}</option>)}</select></label></div>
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
  </>

  return <section className="practice-panel panel" id={`${id}-practice`} aria-labelledby={`${id}-title`}>
    <Heading id={`${id}-title`}>{topic?.title ?? 'Заданий пока нет'}</Heading>
    {!topic || !exercise ? <p className="note">Для этого урока в текущем выпуске ещё нет практики. Чтение урока доступно без ограничений.</p> : <>
      {explanation && <p className="practice-source">{explanation}</p>}
      {topics.length > 1 && <div className="practice-selectors"><label htmlFor={`${id}-topic`}>Тема<select id={`${id}-topic`} value={topic.id} disabled={saving} onChange={event => { setTopicId(event.target.value); setExerciseId('') }}>{topics.map(t => <option key={t.id} value={t.id}>{t.title}</option>)}</select></label></div>}
      <div role="group" aria-label="Задание" className="practice-exercises button-row">{readTopicWork(store, topic, practiceRelease, ownerId).map((work, index) => {
        const e = work.exercise, right = lastAnswer(work)
        return <button type="button" key={e.id} aria-pressed={e === exercise} disabled={saving} onClick={() => setExerciseId(e.id)}>{index + 1} · {exerciseKind(topic, e)}{right !== undefined && <><span aria-hidden="true"> {right ? '✓' : '↻'}</span><span className="visually-hidden">{right ? 'ответ верный' : 'можно вернуться'}</span></>}</button>
      })}</div>
      {exercise.evidenceScope === 'repeat' ? <p className="practice-mode">Задания 2 и 3 — повторение: примеры в них те же, что в задании 1. Поэтому зачёт «сам» (код прошёл проверку без помощи) эта тема пока не даёт.</p>
        : exercise !== topic.exercises[0] && sameFunctionAsFirst(topic, exercise) && <p className="practice-mode">Функция та же, что в задании 1. Новое здесь — пример. Сначала посчитайте его руками.</p>}
      <PracticeEditor key={`${ownerId || 'guest'}/${practiceRelease}/${exercise.id}/${language}`} topic={topic} exercise={exercise} original={originalExercise(topic, exercise)} explanation={explanation} settings={settings} keepCodeOpen={oldListTop.current !== null} focusTitle={focusTitle} onExercise={next => { focusTitle.current = true; setExerciseId(next) }} scope={{ releaseId: practiceRelease, exerciseId: exercise.id, language, ownerId }} store={store} autoFocus={focusFirst.current} onSaving={setSaving} onSaveCloudDraft={onSaveCloudDraft} onLoadCloudDraft={onLoadCloudDraft} onGradeCode={onGradeCode} hasPendingGrade={hasPendingGrade} signInAvailable={signInAvailable} headingLevel={headingLevel} />
    </>}
    {notice && <p role="status" aria-live="polite" className="practice-notice">{notice}</p>}
  </section>
}

/** One open example as a task: the result is not in the page until the reader has an answer or asks for it. */
function Example({ input, output, extra, column }: { input: string; output: string; extra: boolean; column: string }) {
  const id = useId()
  const expected = readOutput(output), fields = answerFields(expected)
  const [values, setValues] = useState(() => fields.map(() => ''))
  // The texts of the last check: a verdict never stands next to another number.
  const [checked, setChecked] = useState<string[]>([])
  const [misses, setMisses] = useState(0)
  const [shown, setShown] = useState(false)
  const given = <td id={id}><code>{shownValue(JSON.parse(input))}</code>{extra && <div>ещё пример</div>}</td>
  const request = <button type="button" className={fields.length ? 'quiet' : undefined} aria-describedby={id} onClick={() => setShown(!shown)}>{shown ? 'Скрыть результат' : 'Показать результат'}</button>
  const result = shown && <code>{shownValue(expected)}</code>
  if (!fields.length) return <tr>{given}<td>{request}{result}</td></tr>
  const verdicts = fields.map(([, number], index) => judge(values[index].trim(), number))
  const count = (verdict: string) => verdicts.filter(item => item === verdict).length
  const right = count('right'), wrong = ordinals.filter((_, index) => verdicts[index] === 'wrong'), several = fields.length > 1, sample = 'Введите число, например 13 или −0,7.'
  const message = values.some((value, index) => value !== checked[index]) ? ''
    : !right && !wrong.length ? sample
    : right === fields.length ? several ? 'Совпало.' : `Совпало: ${shownValue(fields[0][1])}.`
    : several ? [`Совпало ${right} из ${fields.length}.`,
      wrong.length && `Проверьте ${new Intl.ListFormat('ru').format(wrong)} число${misses > 1 ? ': ожидаемое стоит под полем' : ''}.`,
      count('empty') && `Не заполнено ${count('empty')}.`, count('unreadable') && sample].filter(Boolean).join(' ')
    : misses > 1 ? `Снова не совпало. Ожидается ${shownValue(fields[0][1])}. Найдите шаг, где числа разошлись.` : `Пока не совпало. У вас ${values[0].trim()}. Пересчитайте по формуле выше и сверьте ещё раз.`
  function compare() {
    setChecked(values)
    // A wrong number that stays from the last check is not a second mistake.
    if (values.some((value, index) => verdicts[index] === 'wrong' && value !== checked[index])) setMisses(misses + 1)
  }
  const inputs = fields.map(([name, number], index) => {
    const verdict = values[index] === checked[index] && verdicts[index], mark = `${id}-mark-${index}`
    // No inputMode: the decimal keyboard of iOS has no minus sign.
    const field = <input key={index} type="text" autoComplete="off" maxLength={24} aria-labelledby={`${several ? `${id}-name-${index}` : column} ${id}`} aria-describedby={several ? verdict ? mark : undefined : message ? `${id}-verdict` : undefined} value={values[index]} onChange={event => setValues(values => values.map((value, other) => other === index ? event.target.value : value))} />
    return several ? <label key={index}>
      <span id={`${id}-name-${index}`}>{name}</span>{field}
      {verdict && <span id={mark} className={marks[verdict][2]}><span aria-hidden="true">{marks[verdict][0]}</span>{marks[verdict][1]}{verdict === 'wrong' && misses > 1 && `. Ожидается ${shownValue(number)}`}</span>}
    </label> : field
  })
  return <tr>{given}
    <td><form onSubmit={event => { event.preventDefault(); compare() }}>
      {several ? <div className="practice-fields">{inputs}</div> : inputs}
      <button aria-describedby={id}>Сверить</button>{typeof expected !== 'number' && request}
    </form><p role="status" id={`${id}-verdict`} className={!message ? undefined : wrong.length ? 'feedback-retry' : right === fields.length ? 'feedback-correct' : undefined}>{message}</p>{result}</td>
  </tr>
}

function PracticeEditor({ topic, exercise, explanation, settings, keepCodeOpen, focusTitle, onExercise, original, scope, store, autoFocus, onSaving, onSaveCloudDraft, onLoadCloudDraft, onGradeCode, hasPendingGrade, signInAvailable, headingLevel }: { topic: PracticeTopic; exercise: PracticeExercise; explanation: ReactNode; settings: ReactNode; keepCodeOpen: boolean; focusTitle: RefObject<boolean>; onExercise: (exerciseId: string) => void; original?: PracticeExercise; scope: PracticeScope; store: LocalPracticeStore; autoFocus: boolean; onSaving: (saving: boolean) => void; onSaveCloudDraft?: SaveCloudDraft; onLoadCloudDraft?: LoadCloudDraft; onGradeCode?: GradeCode; hasPendingGrade?: (scope: PracticeScope) => boolean; signInAvailable?: boolean; headingLevel: 2 | 3 }) {
  const id = useId()
  const Title = headingLevel === 3 ? 'h4' : 'h3', PartTitle = headingLevel === 3 ? 'h5' : 'h4'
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
  const readWork = () => readTopicWork(store, topic, scope.releaseId, scope.ownerId)
  const storedAnswers = () => knownAnswers(scope, readWork().find(work => work.exercise === exercise)!.answers)
  // Whether each answer to this question was right, oldest first.
  const [answers, setAnswers] = useState(storedAnswers)
  // Opening the explanation is not stored: the server accepts only the help steps below, and the first answer is already a miss.
  const [explained, setExplained] = useState(false)
  const [visibleHelp, setVisibleHelp] = useState<string[]>(initial.record.help.map(h => h.kind))
  const [historyOpen, setHistoryOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(visibleHelp.length > 0)
  // An untouched starter is not code of the reader, an unreadable record may hold some. Drafts in the other languages are named only in the table inside the code block. Answers and opened help show themselves above and below it.
  const hasCode = () => (Object.keys(languageLabels) as PracticeLanguage[]).some(language => {
    try {
      const { draft } = store.read({ ...scope, language })
      return draft !== null && draft.code !== exercise.starter[language]
    } catch { return true }
  })
  // The code starts open when it holds the reader's text or a message about it: only then the editor takes the requested focus.
  const [codeOpen, setCodeOpen] = useState(() => {
    if (keepCodeOpen || initial.error || edit.dirty || edit.conflict || hasCode()) return true
    try { return Boolean(hasPendingGrade?.(scope)) } catch { return false } // The effect below reports this error.
  })
  // Code can appear later in #practice or in another tab, while the lesson keeps this editor.
  const workShown = useRef(codeOpen)
  const title = useRef<HTMLHeadingElement>(null)
  // The requested focus goes to the reader's own text; without it, to the task, because the starter stands far below it.
  const ownText = code !== exercise.starter[scope.language]
  useEffect(() => { if (focusTitle.current || autoFocus && !ownText) title.current?.focus(); focusTitle.current = false }, [])
  const [cloudCode, setCloudCode] = useState<string | null>(null)
  const [gradeStatus, setGradeStatus] = useState('')
  const [graded, setGraded] = useState<CloudAttempt | null>(null)
  const [gradingBusy, setGradingBusy] = useState(false)
  const [helpBusy, setHelpBusy] = useState(false)
  const [helpStatus, setHelpStatus] = useState('')
  // Every practice change in this browser renews the record, so help opened in another exercise is seen too.
  const solutionKnown = useMemo(() => solutionShown(store, practiceTopics, scope), [record])
  const topicWork = useMemo(readWork, [record])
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
      const attempt = await gradeCallback.current(scope, code, control.signal, message => { if (!control.signal.aborted) setGradeStatus(message) })
      if (!control.signal.aborted) setGraded(attempt)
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
      // A lesson stays mounted while the same question is answered in #practice, in another tab or on another device. This comes first: it also works when storage cannot be read.
      const stored = storedAnswers()
      setAnswers(current => stored.length > current.length ? stored : current)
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
      if (!workShown.current && (edit.dirty || hasCode())) { workShown.current = true; setCodeOpen(true) }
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
        // Nothing was stored, so only this event tells the closed card of the lesson that code exists.
        window.dispatchEvent(new CustomEvent('rustml-practice-change', { detail: { exerciseId: scope.exerciseId, ownerId: scope.ownerId } }))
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

  const { task, contract } = taskParts(exercise)
  const following = topic.exercises[topic.exercises.indexOf(exercise) + 1]
  // After the last exercise the only step left in the topic is a question without an answer.
  const next = following ?? topicWork.find(work => work.exercise !== exercise && !knownAnswers({ ...scope, exerciseId: work.exercise.id }, work.answers).length)?.exercise
  const nextStep = (correct: boolean) => (correct || explained) && <div className="practice-next">
    {!correct ? <p>{following ? 'Вернитесь к объяснению и попробуйте следующее задание: в нём другой вопрос.' : 'Вернитесь к объяснению, а потом выберите верный ответ.'}</p> : !next && <p>В этой теме вы ответили на все вопросы.</p>}
    <div className="button-row">{next && <button type="button" disabled={busy} onClick={() => onExercise(next.id)}>{following ? 'Следующее задание →' : `Ответить на вопрос задания ${topic.exercises.indexOf(next) + 1} →`}</button>}{explanation}</div>
  </div>
  // The count of first answers leaves out the questions that are easy to guess.
  const firstTries = countFirstTries(topicWork), openedHelp = helpNames(topicWork.flatMap(work => work.help))
  const summary = [
    ...topicWork.some(work => work.unreadable) ? ['Записи этой темы не удалось прочитать, поэтому счёта ответов нет.'] : [
      topicWork.some(work => work.answers.length) ? `Вопросы: ${firstTries.right} из ${firstTries.total} с первой попытки.${firstTries.total < topicWork.length ? ' Вопросы для обсуждения в счёт не входят.' : ''}` : 'В этой теме пока нет записанных ответов.',
      openedHelp && `Помощь открывалась: ${openedHelp}.`,
    ],
    graded?.verdict === 'pass' ? graded.assistance === 'none' ? `Отправленный код прошёл ${graded.passed_tests} из ${graded.expected_tests} открытых примеров без помощи.` : 'Отправленный код прошёл открытые примеры, но после открытой помощи, поэтому зачёт «сам» не выдан.'
      : !scope.ownerId ? 'Код не проверялся.' : onGradeCode && 'Итоги проверок кода хранит аккаунт: раздел «Практика и прогресс», кнопка «Показать мой прогресс».',
    'Все следующие темы открыты.',
  ].filter(Boolean).join(' ')

  // In a few exercises an example contains the answer to the question: there the examples follow it, so opening them moves nothing above.
  const examplesLast = hideExamplesUntilQuiz.has(exercise.id), examplesHidden = examplesLast && !explained && !answers.includes(true), fixtures = gradedFixtures(exercise), byHand = fixtures.some(fixture => answerFields(readOutput(fixture.output)).length)
  const examples = <div className="practice-examples">
    <PartTitle>Посчитайте сами</PartTitle>
    {examplesHidden ? <p className="note">Примеры откроются после верного ответа или кнопки «Показать разбор» (она появляется после второй ошибки): в них есть ответ на вопрос.</p> : <>
      <table className="data-table"><caption>Посчитайте пример сами, потом сверьте.</caption><thead><tr><th scope="col">Дано</th><th scope="col" id={`${id}-answer`}>{byHand ? 'Ваш ответ' : 'Результат'}</th></tr></thead>
        <tbody>{fixtures.map((fixture, index) => <Example key={index} input={fixture.input} output={fixture.output} extra={index >= exercise.fixtures.length} column={`${id}-answer`} />)}</tbody></table>
      <p className="note">{byHand && 'Длинную дробь можно округлить до сотых. '}Это проверка счёта руками. Код здесь не запускается.</p>
    </>}
  </div>
  const steps = [
    // A hint that repeats the formula shown above would only cost independence; the others keep their stored index.
    ...exercise.hints.flatMap((hint, index) => hint === exercise.formula ? [] : [{ kind: `hint-${index}`, name: index ? 'Ещё намёк' : 'Намёк', content: <p>{hint}</p> }]),
    { kind: 'explanation', name: 'Разбор', content: <p>{exercise.explanation.replace(outdatedNote, '')}</p> },
    { kind: 'solution', name: 'Готовый код', content: <><label htmlFor={`${id}-solution`}>Эталон для разбора · {languageLabels[scope.language]}</label><textarea id={`${id}-solution`} readOnly value={exercise.solution[scope.language]} rows={10} wrap="off" /><p className="note">Сначала этот код проверяет входные данные. Формула темы — после этой проверки.</p></> },
  ]
  // Records made before the ladder may hold a later step without the earlier ones: those stay available.
  const reached = steps.map(step => visibleHelp.includes(step.kind)).lastIndexOf(true) + 1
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
    <div className="practice-statement">
      <div className="formula">{exercise.formula}</div><p>{task}</p>{exercise.contractNote && <p className="note">{exercise.contractNote}</p>}
      {original && <details><summary>Исходное условие этой функции</summary><p>{original.prompt}</p>{original.contractNote && <p className="note">{original.contractNote}</p>}<div className="formula">{original.formula}</div></details>}
      {!examplesLast && examples}
    </div>
    <QuizQuestion exercise={exercise} answers={answers} explained={explained} explanation={!explained && explanation} remind={!topicWork.find(work => work.exercise === exercise)!.unreadable} onExplain={() => setExplained(true)} onAnswer={async (answer, right) => { setAnswers([...answers, right]); setRecord(await recordAnswer(store, scope, answers, answer, right)) }}>{nextStep}</QuizQuestion>
    {examplesLast && examples}
    <details id={`${id}-details`} className="practice-code" open={codeOpen} onToggle={event => setCodeOpen(event.currentTarget.open)}>
      <summary>Написать код</summary>
      {settings}
      <div className="formula">{exercise.formula}</div>
      {!examplesHidden && <table className="data-table practice-examples"><caption className="visually-hidden">Первый пример</caption><thead><tr><th scope="col">Дано</th><th scope="col" id={`${id}-needed`}>Нужно</th></tr></thead><tbody><Example input={fixtures[0].input} output={fixtures[0].output} extra={false} column={`${id}-needed`} /></tbody></table>}
      {contract && <><PartTitle>Точные требования к коду</PartTitle><p>{contract}</p></>}
      <div className="practice-code-label"><label htmlFor={`${id}-code`}>Ваш код · {languageLabels[scope.language]}</label><button type="button" className="quiet" onClick={() => title.current?.focus()}>К условию ↑</button></div>
      <textarea id={`${id}-code`} autoFocus={autoFocus && ownText} value={code} spellCheck={false} autoCapitalize="off" autoCorrect="off" wrap="off" rows={16} aria-describedby={`${id}-save ${id}-execution`} onChange={event => persist(event.target.value)} />
      <p id={`${id}-save`} className="note">{record.draft ? `На этом устройстве сохранена версия ${record.draft.revision}.` : code === exercise.starter[scope.language] ? 'Стартовый фрагмент. Дополните свою функцию.' : 'Этот код ещё не сохранён на устройстве.'}</p>
      <p className="note">{scope.ownerId ? 'Ответы и история помощи сохраняются в аккаунте.' : 'Без входа ответы и код не отправляются на сервер.'} {onSaveCloudDraft ? 'Автосохранение — в этом браузере. Чтобы перенести текущий код на другое устройство, нажмите «Сохранить в аккаунте».' : 'Чтобы перенести код на другое устройство, скачайте файл.'}{onGradeCode && ' Сохранение не проверяет код.'}</p>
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
        : !scope.ownerId && signInAvailable && hasPendingGrade ? 'Проверка кода работает после входа в аккаунт. Вопрос и «Посчитайте сами» работают без входа.'
        : `${scope.ownerId ? '' : signInAvailable ? 'Войдите, чтобы сохранять код в аккаунте. ' : 'Вход сейчас недоступен. '}Проверка кода на этом сайте пока выключена. Вопрос и «Посчитайте сами» работают без неё.`}</p>
      {codeOpen && messages}
      <button type="button" aria-expanded={historyOpen} aria-controls={`${id}-history`} onClick={() => setHistoryOpen(!historyOpen)}>{scope.ownerId ? 'История аккаунта' : 'История на этом устройстве'} · ответов: {record.history.length}</button>
      <div id={`${id}-history`} hidden={!historyOpen} className="practice-history">{graded && <p>Последняя проверка: версия {graded.draft_revision} из аккаунта.</p>}<p>Это ответы на вопрос, а не проверки кода. Последние 100 записей хранятся отдельно для каждого языка и версии практики.</p>{record.history.length ? <ol>{[...record.history].reverse().map((entry, i) => <li key={i}>{new Date(entry.at).toLocaleString('ru-RU')} · {languageLabels[scope.language]} · {entry.correct ? 'ответ совпал' : 'нужно повторить'} · версия черновика {entry.draftRevision}</li>)}</ol> : <p>Ответов пока нет.</p>}</div>
      <table className="data-table"><caption>Работа по языкам на этом устройстве · только это задание</caption><thead><tr><th scope="col">Язык</th><th scope="col">Черновик</th><th scope="col">Ответы на вопрос</th></tr></thead><tbody>{(Object.keys(languageLabels) as PracticeLanguage[]).map(language => {
        try {
          const local = language === scope.language ? record : store.read({ ...scope, language })
          return <tr key={language}><th scope="row">{languageLabels[language]}</th><td>{local.draft ? `версия ${local.draft.revision}` : 'не сохранён'}</td><td>Верных: {local.history.filter(h => h.correct).length} из {local.history.length}</td></tr>
        } catch { return <tr key={language}><th scope="row">{languageLabels[language]}</th><td colSpan={2}>Локальная история недоступна</td></tr> }
      })}</tbody></table>
    </details>
    {!codeOpen && messages}
    <details className="practice-help" open={helpOpen} onToggle={event => setHelpOpen(event.currentTarget.open)}>
      <summary>Нужна помощь</summary>
      {topic.prerequisites.length > 0 && <p className="note">Сначала посмотрите: {topic.prerequisites.map(prerequisiteTitle).join(', ')}.</p>}
      <p className="note">Каждый открытый шаг запоминается. Зачёт «сам» значит, что код прошёл проверку без помощи. После любого шага он за это задание на этом языке не ставится, а после шага «Готовый код» — и за другие задания с таким же решением.</p>
      <ol>{steps.map(({ kind, name, content }, index) => { const opened = visibleHelp.includes(kind); return <li key={kind}>
        <button type="button" disabled={index > reached} aria-disabled={gradingBusy || helpBusy || opened} onClick={() => void openHelp(kind, `Шаг ${index + 1}. ${name}`)}>Шаг {index + 1}. {name}{opened && ' · открыт'}</button>
        {opened && content}
      </li> })}</ol>
      <p role="status" aria-live="polite">{helpStatus}</p>
      {solutionKnown && !visibleHelp.includes('solution') && <p className="note">Такое же решение уже открывали в другом задании, поэтому проверка учтёт помощь и здесь.</p>}
      <p className="note">{visibleHelp.length ? `Открыто: ${helpNames(visibleHelp)}.` : initial.error ? 'Историю помощи не удалось прочитать.' : 'В этом задании на этом языке помощь не открывалась.'}</p>
    </details>
    <p className="note practice-summary">{summary}</p>
  </div>
}
