import { useEffect, useId, useState } from 'react'
import { practiceTopics, practiceRelease, type PracticeLanguage, type PracticeTopic } from '../all-catalog'
import { browserPracticeStore, type LocalPracticeStore } from '../local-progress'
import type { PracticeCloud } from '../cloud'
import { practiceLessonLabels } from '../placement'
import { plural } from '../../format'
import { countFirstTries, countLearningExercises, describeTopicWork, helpNames, progressLanguageLabels, progressLanguages, readAccountProgress, readLearningProgress, type AccountProgressCatalog, type AccountTopicProgress, type ExerciseLearningProgress, type ExerciseWork, type TopicWork } from './learning-progress'
import './practice-progress.css'

export type PracticeProgressProps = {
  ownerId?: string; store?: LocalPracticeStore; topics?: readonly PracticeTopic[]; releaseId?: string
  cloud?: PracticeCloud | null; accountCatalog?: AccountProgressCatalog
  onOpenExercise?: (exercise: Pick<ExerciseLearningProgress, 'scope' | 'topicId'>) => void
}
type AccountState = { status: 'loading' | 'ready' | 'error'; rows: AccountTopicProgress[]; message?: string }
const cloudOwnerId = (cloud?: PracticeCloud | null) => { try { return cloud?.session?.user.id } catch { return undefined } }
const time = ({ lastActivityAt }: TopicWork) => lastActivityAt ? Date.parse(lastActivityAt) : 0
const verdict = ({ correct }: { correct: boolean }) => correct ? 'верен' : 'неверен'
const describeExercise = ({ answers, help, drafts }: ExerciseWork) => [
  answers.length ? `Ответов на вопрос: ${answers.length}, первый ${verdict(answers[0])}${answers.length > 1 ? `, последний ${verdict(answers.at(-1)!)}` : ''}` : 'Ответа на вопрос нет',
  help.length ? `помощь открывалась: ${helpNames(help)}` : 'помощь не открывалась',
  drafts.length ? `черновик на этом устройстве: ${drafts.map(language => progressLanguageLabels[language]).join(', ')}` : 'черновика на этом устройстве нет',
].join('; ') + '.'

/** Standalone view: parent supplies the current owner and cloud catalog metadata. */
export function PracticeProgress({ ownerId, store: suppliedStore, topics = practiceTopics, releaseId = practiceRelease, cloud, accountCatalog, onOpenExercise }: PracticeProgressProps) {
  const id = useId()
  const [browserStore] = useState(browserPracticeStore)
  const store = suppliedStore ?? browserStore
  const [, refreshLocal] = useState(0)
  const [accountRevision, refreshAccount] = useState(0)
  const [selection, select] = useState<{ ownerId?: string; releaseId: string; language: PracticeLanguage } | null>(null)
  const [lessonId, setLessonId] = useState('')
  const [showAll, setShowAll] = useState(false)
  const [account, setAccount] = useState<{ ownerId: string; catalog: AccountProgressCatalog; state: AccountState } | null>(null)
  const local = readLearningProgress(store, topics, releaseId, ownerId)
  const language = selection && selection.ownerId === ownerId && selection.releaseId === releaseId ? selection.language : local.primaryLanguage
  const lessons = [...new Set(topics.map(topic => topic.lessonId))]
  const selectedLesson = lessons.includes(lessonId) ? lessonId : ''
  const inCourse = (topic: { lessonId: string }) => !selectedLesson || topic.lessonId === selectedLesson
  const shownTopics = topics.filter(inCourse)
  const languages = local.languages.map(row => { const shown = row.topics.filter(inCourse); return { language: row.language, withCode: shown.filter(topic => topic.counts.drafts > 0).length, ...countLearningExercises(shown.flatMap(topic => topic.exercises)) } })
  const unreadable = languages.reduce((sum, row) => sum + row.unreadable, 0)
  // A browser that blocks storage makes every record unreadable; then nothing is known about any topic.
  const blocked = topics.length > 0 && local.topics.every(({ exercises }) => exercises.every(work => work.unreadable))

  useEffect(() => {
    let timer = 0
    const update = () => { window.clearTimeout(timer); timer = window.setTimeout(() => refreshLocal(n => n + 1), 300) }
    window.addEventListener('storage', update)
    window.addEventListener('rustml-practice-change', update)
    window.addEventListener('rustml-practice-language', update)
    window.addEventListener('focus', update)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('storage', update); window.removeEventListener('rustml-practice-change', update)
      window.removeEventListener('rustml-practice-language', update); window.removeEventListener('focus', update)
    }
  }, [])
  useEffect(() => {
    const graded = (event: Event) => { if ((event as CustomEvent<{ ownerId?: string }>).detail?.ownerId === ownerId) refreshAccount(n => n + 1) }
    window.addEventListener('rustml-practice-grade', graded)
    return () => window.removeEventListener('rustml-practice-grade', graded)
  }, [ownerId])
  useEffect(() => {
    if (!cloud || !ownerId || !accountCatalog || accountCatalog.releaseKey !== releaseId || cloudOwnerId(cloud) !== ownerId) { setAccount(null); return }
    let active = true
    const catalog = accountCatalog
    const publish = (state: AccountState) => { if (active && cloudOwnerId(cloud) === ownerId) setAccount({ ownerId, catalog, state }) }
    publish({ status: 'loading', rows: [] })
    void cloud.progress().then(rows => publish({ status: 'ready', rows: readAccountProgress(rows, catalog, ownerId) }))
      .catch(() => publish({ status: 'error', rows: [], message: 'Не удалось загрузить прогресс аккаунта. Локальная практика доступна; повторите загрузку.' }))
    return () => { active = false }
  }, [cloud, ownerId, accountCatalog, releaseId, accountRevision])
  const accountState = cloudOwnerId(cloud) === ownerId && accountCatalog?.releaseKey === releaseId && account && account.ownerId === ownerId && account.catalog === accountCatalog ? account.state : null
  const accountRows = accountState?.rows.filter(row => row.language === language && shownTopics.some(topic => topic.id === row.topicId)) ?? []
  const repeatTopics = new Set(topics.filter(topic => topic.exercises.some(exercise => exercise.evidenceScope === 'repeat')).map(topic => topic.id))
  const independentRows = accountRows.filter(row => !repeatTopics.has(row.topicId))
  const accountTotal = independentRows.reduce((sum, row) => sum + row.total, 0)
  const accountCompleted = independentRows.reduce((sum, row) => sum + row.completed, 0)
  const accountPrimary = accountState?.rows.find(row => row.isPrimary)?.language
  const work = local.topics.filter(({ topic }) => inCourse(topic))
  const started = blocked ? [] : work.filter(({ topic, exercises, lastActivityAt }) => lastActivityAt !== null || exercises.some(exercise => exercise.unreadable) || accountState?.rows.some(row => row.topicId === topic.id && row.passed > 0)).sort((a, b) => time(b) - time(a))
  const untouched = work.filter(topic => !started.includes(topic)), firstTries = countFirstTries(started.flatMap(({ exercises }) => exercises))
  const row = (item: TopicWork) => <details key={item.topic.id} className="practice-progress-topic">
    <summary>{describeTopicWork(item, accountState?.rows)}</summary>
    <ul>{item.exercises.map(exercise => <li key={exercise.exercise.id}>
      <strong>{exercise.exercise.title}</strong>. {blocked ? 'Запись недоступна.' : exercise.unreadable ? 'Запись не читается. Откройте задание: там её можно скачать и начать заново.' : describeExercise(exercise)}
      {onOpenExercise && <button type="button" onClick={() => onOpenExercise({ topicId: item.topic.id, scope: exercise.scope })}>Открыть {exercise.exercise.title}</button>}
    </li>)}</ul>
  </details>

  return <section className="panel practice-progress" aria-labelledby={`${id}-title`}>
    <span className="eyebrow">Учебный прогресс · {releaseId}</span>
    <h2 id={`${id}-title`}>Мой прогресс</h2>
    <p>{ownerId && cloud ? 'История текущего аккаунта синхронизируется между устройствами. Состояние синхронизации показано рядом с аккаунтом.' : ownerId ? 'Локальные записи текущего аккаунта на этом устройстве.' : 'Гостевые записи на этом устройстве.'} Основной язык: {progressLanguageLabels[local.primaryLanguage]}. Код и помощь записываются отдельно для каждого языка, ответы на вопросы считаются вместе.</p>
    {local.primaryError && <p role="alert">{local.primaryError}</p>}
    <div className="practice-progress-controls">
      <label htmlFor={`${id}-course`}>Курс<select id={`${id}-course`} value={selectedLesson} onChange={event => setLessonId(event.target.value)}>
        <option value="">Все курсы</option>{lessons.map(value => <option key={value} value={value}>{practiceLessonLabels[value] ?? value}</option>)}
      </select></label>
      <button type="button" onClick={() => { refreshLocal(n => n + 1); refreshAccount(n => n + 1) }}>Обновить прогресс</button>
    </div>
    <p className="note">{ownerId && cloud ? 'Черновики показаны только с этого устройства. ' : ''}Черновик и верный ответ не подтверждают проверку кода или самостоятельное освоение темы. {cloud?.gradingAvailable ? 'Серверный зачёт учитывает проверенные открытые примеры и историю помощи.' : 'Серверная оценка кода пока отключена.'}</p>
    {topics.length === 0 ? <p role="status">В этом выпуске нет упражнений.</p> : <>
      {blocked ? <p role="alert">Браузер не даёт прочитать записи практики, поэтому прогресса здесь нет.</p>
        : unreadable > 0 && <p role="alert">Не удалось прочитать записей: {unreadable}. Их данные не изменены; числа могут быть неполными. Повторите чтение кнопкой «Обновить прогресс».</p>}
      {started.length ? <>
        <h3>Начатые темы: {started.length}</h3>
        <div role="status">
          {firstTries.answered > 0 && <p>Вопросы: {firstTries.right} из {firstTries.answered} отвеченных верно с первой попытки.</p>}
          {languages.filter(row => row.language === local.primaryLanguage || row.drafts + row.helped > 0).map(row => <p key={row.language}>{progressLanguageLabels[row.language]}: темы с кодом — {row.withCode}; помощь открывалась в {row.helped} {plural(row.helped, 'задании', 'заданиях', 'заданиях')}.</p>)}
        </div>
        <p className="note">«С первой попытки» значит, что первый ответ на вопрос был верным. Вопросы для обсуждения, где есть варианты «Да…» и «Нет…», сюда не входят: их легко угадать.</p>
        {started.map(row)}
      </> : !blocked && <p role="status">Записей о практике{selectedLesson && ' этого курса'} пока нет. Откройте любую тему: порядок свободный.</p>}
      {untouched.length > 0 && <>
        <button type="button" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>{showAll ? 'Скрыть' : 'Показать'} {started.length ? `не начатые темы: ${untouched.length}` : `все ${untouched.length} ${plural(untouched.length, 'тему', 'темы', 'тем')}`}</button>
        {showAll && untouched.map(row)}
      </>}
    </>}
    <h3>Подтверждение в аккаунте</h3>
    {!!accountState?.rows.length && <div className="practice-progress-controls"><label htmlFor={`${id}-language`}>Язык кода<select id={`${id}-language`} value={language} onChange={event => select({ ownerId, releaseId, language: event.target.value as PracticeLanguage })}>
      {progressLanguages.map(value => <option key={value} value={value}>{progressLanguageLabels[value]}{value === local.primaryLanguage ? ' · основной' : ''}</option>)}
    </select></label></div>}
    {!ownerId ? <p>Проверки кода на сервере есть только у аккаунта. Гостевые записи хранятся отдельно от него.</p> :
      !cloud ? <p>Облачный прогресс ещё не подключён. Показаны локальные записи этого аккаунта.</p> :
      !accountCatalog || accountCatalog.releaseKey !== releaseId ? <p>Для этого выпуска ещё не загружена карта серверных тем.</p> :
      cloudOwnerId(cloud) !== ownerId ? <p>Сессия текущего аккаунта недоступна. Войдите снова для загрузки прогресса.</p> :
      !accountState || accountState.status === 'loading' ? <p role="status">Загружаем прогресс текущего аккаунта…</p> :
      accountState.status === 'error' ? <p role="alert">{accountState.message}</p> :
      accountRows.length === 0 ? <p role="status">В аккаунте ещё нет данных прогресса для выбранного выпуска, курса и языка.</p> : <>
        <p role="status">Серверные требования вне повторного банка: {accountCompleted} / {accountTotal}. Данные есть для {accountRows.length} / {shownTopics.length} {plural(shownTopics.length, 'темы', 'тем', 'тем')} на {progressLanguageLabels[language]}. Основной язык аккаунта: {accountPrimary ? progressLanguageLabels[accountPrimary] : 'не указан в ответе сервера'}.</p>
        <ul>{accountRows.map(row => <li key={row.topicId}>{shownTopics.find(topic => topic.id === row.topicId)?.title}: {repeatTopics.has(row.topicId)
          ? `повторение, проверено ${row.passed} / ${row.total} заданий. Самостоятельное освоение этим банком не подтверждается. История попыток сохранена.`
          : <>выполнено {row.completed} / {row.total} требований; проверка кода пройдена: {row.passed}, включая решения с помощью. {row.total > 0 && row.completed === row.total ? 'Тема подтверждена сервером.' : 'Остались требования, включая самостоятельный перенос, если он обязателен.'}</>}</li>)}</ul>
      </>}
  </section>
}
