import { guessableQuiz, type PracticeExercise, type PracticeLanguage, type PracticeTopic } from '../all-catalog.ts'
import type { LocalPracticeRecord, LocalPracticeStore, PracticeScope } from '../local-progress.ts'

export const progressLanguages: PracticeLanguage[] = ['python', 'javascript', 'rust']
export const progressLanguageLabels: Record<PracticeLanguage, string> = { python: 'Python', javascript: 'JavaScript', rust: 'Rust' }
export type ExerciseLearningProgress = {
  scope: PracticeScope; topicId: string; title: string; hasDraft: boolean; helpKinds: string[]
  quizAttempts: number; latestQuizCorrect: boolean | null; lastActivityAt: string | null; error: string | null
  history: LocalPracticeRecord['history']
  /** Like `lastActivityAt`, but answers are work only up to the first right one: repeating a solved question does not move the place to continue. */
  lastWorkAt: string | null
}
/** What this browser holds about one exercise in all three languages of the code. Its question is the same in each, so the answers stand together, oldest first. */
export type ExerciseWork = {
  exercise: PracticeExercise; answers: { correct: boolean; at: string; scope: PracticeScope }[]; help: string[]; drafts: PracticeLanguage[]
  unreadable: boolean; lastActivityAt: string | null
  /** The record to open: a damaged one, else the newest one, else the empty one of the main language. */
  scope: PracticeScope
}
export type TopicWork = { topic: PracticeTopic; exercises: ExerciseWork[]; lastActivityAt: string | null }
export type LearningCounts = {
  exercisesTotal: number; drafts: number; helped: number; quizExercises: number
  latestCorrect: number; quizAttempts: number; unreadable: number
}
export type TopicLearningProgress = { id: string; lessonId: string; title: string; exercises: ExerciseLearningProgress[]; counts: LearningCounts }
export type LanguageLearningProgress = { language: PracticeLanguage; topics: TopicLearningProgress[]; counts: LearningCounts; topicsStarted: number; continueWith: ExerciseLearningProgress | null }
export type LearningProgress = { releaseId: string; ownerId?: string; primaryLanguage: PracticeLanguage; primaryError: string | null; languages: LanguageLearningProgress[]; topics: TopicWork[] }

const message = (error: unknown) => error instanceof Error ? error.message : 'Не удалось прочитать локальную запись.'
const latest = (dates: (string | null | undefined)[]) => dates.filter((at): at is string => !!at).sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? null
export function countLearningExercises(exercises: ExerciseLearningProgress[]): LearningCounts {
  return {
    exercisesTotal: exercises.length,
    drafts: exercises.filter(e => e.hasDraft).length,
    helped: exercises.filter(e => e.helpKinds.length > 0).length,
    quizExercises: exercises.filter(e => e.quizAttempts > 0).length,
    latestCorrect: exercises.filter(e => e.latestQuizCorrect === true).length,
    quizAttempts: exercises.reduce((sum, e) => sum + e.quizAttempts, 0),
    unreadable: exercises.filter(e => e.error !== null).length,
  }
}

/** Counts only this catalog/release/owner; reading never writes or migrates records. */
export function readLearningProgress(store: LocalPracticeStore, topics: readonly PracticeTopic[], releaseId: string, ownerId?: string): LearningProgress {
  let primaryLanguage: PracticeLanguage = 'python', primaryError: string | null = null
  try { primaryLanguage = store.getPrimaryLanguage(releaseId, ownerId) } catch (error) { primaryError = message(error) }
  const languages = progressLanguages.map(language => {
    const topicProgress = topics.map(topic => {
      const exercises = topic.exercises.map(exercise => {
        const scope = { releaseId, exerciseId: exercise.id, language, ownerId }
        const base: ExerciseLearningProgress = { scope, topicId: topic.id, title: exercise.title, hasDraft: false, helpKinds: [], quizAttempts: 0, latestQuizCorrect: null, lastActivityAt: null, error: null, history: [], lastWorkAt: null }
        try {
          const record = store.read(scope), work = [record.activityAt, record.draft?.updatedAt, ...record.help.map(h => h.openedAt)]
          return { ...base, history: record.history, lastWorkAt: latest([...work, ...record.history.slice(0, record.history.findIndex(h => h.correct) + 1 || undefined).map(h => h.at)]), hasDraft: record.draft !== null, helpKinds: record.help.map(h => h.kind), quizAttempts: record.history.length,
            latestQuizCorrect: record.history.at(-1)?.correct ?? null,
            lastActivityAt: latest([...work, ...record.history.map(h => h.at)]) }
        } catch (error) { return { ...base, error: message(error) } }
      })
      return { id: topic.id, lessonId: topic.lessonId, title: topic.title, exercises, counts: countLearningExercises(exercises) }
    })
    const exercises = topicProgress.flatMap(t => t.exercises)
    return { language, topics: topicProgress, counts: countLearningExercises(exercises),
      topicsStarted: topicProgress.filter(t => t.exercises.some(e => e.lastActivityAt !== null)).length,
      continueWith: exercises.filter(e => e.lastWorkAt !== null).sort((a, b) => Date.parse(b.lastWorkAt!) - Date.parse(a.lastWorkAt!))[0] ?? null }
  })
  const work = topics.map((topic, t): TopicWork => {
    const exercises = topic.exercises.map((exercise, e): ExerciseWork => {
      const records = languages.map(({ topics }) => topics[t].exercises[e]), lastActivityAt = latest(records.map(record => record.lastActivityAt))
      return {
        exercise, lastActivityAt, help: [...new Set(records.flatMap(record => record.helpKinds))], unreadable: records.some(record => record.error !== null),
        answers: records.flatMap(({ history, scope }) => history.map(({ correct, at }) => ({ correct, at, scope }))).sort((a, b) => Date.parse(a.at) - Date.parse(b.at)),
        drafts: records.filter(record => record.hasDraft).map(record => record.scope.language),
        scope: (records.find(record => record.error !== null) ?? records.find(record => lastActivityAt !== null && record.lastActivityAt === lastActivityAt) ?? records.find(record => record.scope.language === primaryLanguage)!).scope,
      }
    })
    return { topic, exercises, lastActivityAt: latest(exercises.map(exercise => exercise.lastActivityAt)) }
  })
  return { releaseId, ownerId, primaryLanguage, primaryError, languages, topics: work }
}

export const readTopicWork = (store: LocalPracticeStore, topic: PracticeTopic, releaseId: string, ownerId?: string) => readLearningProgress(store, [topic], releaseId, ownerId).topics[0].exercises

const refused = new Map<string, boolean[]>()
const questionKey = ({ releaseId, exerciseId, ownerId }: PracticeScope) => JSON.stringify([releaseId, exerciseId, ownerId])
/** Whether each answer to this question was right, oldest first. Answers that storage refused count until the page is closed, so a second one is not called the first. */
export function knownAnswers(scope: PracticeScope, stored: readonly { correct: boolean }[]): boolean[] {
  const kept = refused.get(questionKey(scope)) ?? []
  return kept.length > stored.length ? kept : stored.map(({ correct }) => correct)
}
/** Whether the last answer was right; undefined without an answer. An unreadable record may hide a later one. */
export const lastAnswer = ({ scope, answers, unreadable }: ExerciseWork) => unreadable ? undefined : knownAnswers(scope, answers).at(-1)
/** `known` holds the answers before this one. */
export async function recordAnswer(store: LocalPracticeStore, scope: PracticeScope, known: readonly boolean[], answer: number, right: boolean) {
  const key = questionKey(scope), all = [...known, right]
  if (refused.has(key)) refused.set(key, all)
  try { return await store.recordQuiz(scope, answer, right) } catch (error) {
    refused.set(key, all)
    // A stored answer tells the other open panels itself; a refused one has to be announced here.
    if (typeof window !== 'undefined') window.dispatchEvent(new Event('rustml-practice-change'))
    throw error
  }
}

/** The one meaning of «с первой попытки»: the first known answer was right. Questions that are easy to guess are left out. */
export function countFirstTries(work: readonly Pick<ExerciseWork, 'exercise' | 'answers'>[]) {
  const counted = work.filter(({ exercise }) => !guessableQuiz(exercise)), answered = counted.filter(({ answers }) => answers.length)
  return { right: answered.filter(({ answers }) => knownAnswers(answers[0].scope, answers)[0]).length, answered: answered.length, total: counted.length }
}

export const helpNames = (kinds: readonly string[]) => [['hint-', 'намёк'], ['explanation', 'разбор'], ['solution', 'готовый код']].filter(([start]) => kinds.some(kind => kind.startsWith(start))).map(([, name]) => name).join(', ')

/** One line of stored facts about a topic. It never says that the topic is learned. */
export function describeTopicWork({ topic, exercises }: TopicWork, account: readonly AccountTopicProgress[] = []) {
  const unreadable = exercises.some(work => work.unreadable)
  const code = progressLanguages.flatMap(language => {
    const label = progressLanguageLabels[language], server = account.find(row => row.topicId === topic.id && row.language === language && row.passed > 0)
    if (!server) return exercises.some(work => work.drafts.includes(language)) ? [`черновик (${label})`] : []
    // The server never calls the work of a repeat topic independent, so there the difference does not mean opened help.
    const helped = server.completed < server.passed && !topic.exercises.some(exercise => exercise.evidenceScope === 'repeat')
    return [`проверен ${helped ? 'с помощью' : 'сервером'} (${label}${server.passed < server.total ? `, требования: ${server.passed} из ${server.total}` : ''})`]
  })
  return `${topic.title} — ${unreadable ? 'часть записей не читается, поэтому счёта ответов нет' : `вопросы ${exercises.filter(work => work.answers.length).length} из ${exercises.length}; с первой попытки ${countFirstTries(exercises).right}`}; код: ${code.join(', ') || (unreadable ? 'нет сведений' : 'нет')}`
}

/** Public metadata must come from the selected release's authorized/public catalog, never guessed UUIDs. */
export type AccountProgressCatalog = { releaseKey: string; releaseId: string; topicIds: Readonly<Record<string, string>> }
export type AccountTopicProgress = { topicId: string; language: PracticeLanguage; isPrimary: boolean; total: number; completed: number; passed: number }
export function readAccountProgress(rows: readonly unknown[], catalog: AccountProgressCatalog, ownerId: string): AccountTopicProgress[] {
  const topics = new Map(Object.entries(catalog.topicIds).map(([key, id]) => [id, key]))
  const seen = new Set<string>()
  const result: AccountTopicProgress[] = []
  for (const row of rows) {
    if (!row || typeof row !== 'object') throw new Error('Некорректный ответ прогресса аккаунта.')
    const value = row as Record<string, unknown>
    if (value.user_id !== ownerId || value.release_id !== catalog.releaseId || typeof value.topic_id !== 'string' || !topics.has(value.topic_id)) continue
    const { language, required_total: total, required_completed: completed, required_passed: passed } = value
    if (!progressLanguages.includes(language as PracticeLanguage) || typeof value.is_primary_language !== 'boolean' ||
      ![total, completed, passed].every(n => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0) ||
      (completed as number) > (passed as number) || (passed as number) > (total as number)) throw new Error('Некорректные числа прогресса аккаунта.')
    const topicId = topics.get(value.topic_id)!
    const key = `${topicId}/${language}`
    if (seen.has(key)) throw new Error('Сервер вернул повторную запись прогресса темы.')
    seen.add(key)
    result.push({ topicId, language: language as PracticeLanguage, isPrimary: value.is_primary_language, total: total as number, completed: completed as number, passed: passed as number })
  }
  return result
}
