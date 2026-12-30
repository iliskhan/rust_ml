import { lessonRoute } from '../../lesson-routing.ts'
import { normalize, searchAll } from '../../searchConcepts.ts'
import { guessableQuiz, type PracticeTopic } from '../all-catalog.ts'
import type { ExerciseWork, LearningProgress, TopicWork } from './learning-progress.ts'

/**
 * Search public catalog text only; selecting a result never changes a draft.
 * The id adds the short English names: «cnn» opens the CNN task, not the first task of a lesson with CNN in its name.
 * Topics found with an earlier set of lesson names stand first: «XOR» is now also the name of a whole lesson.
 * A query that no name contains goes to the search of the textbook, which knows «внимание» for attention.
 */
export function findPracticeTopics(topics: readonly PracticeTopic[], query: string, ...names: Readonly<Record<string, string>>[]) {
  const words = normalize(query).trim().split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const rows = names.flatMap(labels => topics.flatMap(topic => {
    const exercise = topic.exercises.find(exercise => {
      const text = normalize(`${labels[topic.lessonId] ?? topic.lessonId} ${topic.title} ${exercise.title} ${topic.id}`)
      return words.every(word => text.includes(word))
    })
    return exercise ? [{ topic, exercise }] : []
  }))
  if (rows.length) return rows.filter((row, index) => rows.findIndex(other => other.topic === row.topic) === index)
  const { hits, near } = searchAll(query)
  return near ? [] : hits.flatMap(hit => topics.filter(topic => hit.kind === 'concept' ? topic.id === `concept.${hit.id}` : hit.kind === 'chapter' ? topic.id === lessonRoute(hit.href!).topicId : topic.lessonId === hit.id))
    .filter((topic, index, all) => all.indexOf(topic) === index).map(topic => ({ topic, exercise: topic.exercises[0] }))
}

/** Most recent recorded work across languages of this already scoped owner/release. */
export function latestPracticeWork(progress: LearningProgress) {
  return progress.languages.flatMap(row => row.continueWith ? [row.continueWith] : [])
    .sort((a, b) => Date.parse(b.lastWorkAt!) - Date.parse(a.lastWorkAt!))[0] ?? null
}

export type ReviewQuestion = ExerciseWork & { topic: PracticeTopic }
export const reviewSize = 3
/**
 * Questions that the reader has already answered, one per topic: topics without activity for the longest time first, and in a topic the question answered longest ago.
 * No date is due and nothing is counted: an answer is activity, so its topic simply moves to the end.
 */
export function reviewQuestions(topics: readonly TopicWork[]): ReviewQuestion[] {
  const answeredAt = (work: ExerciseWork) => Date.parse(work.answers.at(-1)!.at)
  return topics.filter(({ lastActivityAt }) => lastActivityAt !== null).sort((a, b) => Date.parse(a.lastActivityAt!) - Date.parse(b.lastActivityAt!)).flatMap(({ topic, exercises }) =>
    exercises.filter(work => work.answers.length && !guessableQuiz(work.exercise)).sort((a, b) => answeredAt(a) - answeredAt(b)).slice(0, 1).map(work => ({ ...work, topic }))
  ).slice(0, reviewSize)
}
