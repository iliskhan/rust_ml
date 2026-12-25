import { normalize } from '../../searchConcepts.ts'
import type { PracticeTopic } from '../all-catalog.ts'
import type { LearningProgress } from './learning-progress.ts'

/**
 * Search public catalog text only; selecting a result never changes a draft.
 * The id adds the short English names: «cnn» opens the CNN task, not the first task of a lesson with CNN in its name.
 * Topics found with an earlier set of lesson names stand first: «XOR» is now also the name of a whole lesson.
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
  return rows.filter((row, index) => rows.findIndex(other => other.topic === row.topic) === index)
}

/** Most recent recorded work across languages of this already scoped owner/release. */
export function latestPracticeWork(progress: LearningProgress) {
  return progress.languages.flatMap(row => row.continueWith ? [row.continueWith] : [])
    .sort((a, b) => Date.parse(b.lastActivityAt!) - Date.parse(a.lastActivityAt!))[0] ?? null
}
