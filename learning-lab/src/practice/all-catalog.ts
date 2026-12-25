import { practiceTopics as coreTopics, type PracticeExercise, type PracticeTopic } from './catalog.ts';
import { architecturePracticeTopics } from './architecture-catalog.ts';
import { advancedPracticeTopics } from './advanced-catalog.ts';
import { generativePracticeTopics } from './generative-catalog.ts';
import { advancedConceptPracticeTopics } from './concept-advanced-catalog.ts';
import { conceptCoreTopics } from './concept-core-catalog.ts';
import { contractNotes, extraCases, quizExplanations } from './practice-overlays.ts';

export { practiceRelease } from './catalog.ts';
export type { PracticeTopic, PracticeExercise, PracticeLanguage } from './catalog.ts';

// Условия этих тем обещают для конечных разностей atol=1e−7, rtol=1e−6.
const differenceTopics = ['concept.slope', 'concept.limit', 'concept.partial-derivative'];
function withOverlay(exercise: PracticeExercise): PracticeExercise {
  const { id, topicId, quiz } = exercise;
  const extra = extraCases[id] ?? extraCases[topicId];
  return { ...exercise,
    contractNote: contractNotes[id] ?? contractNotes[topicId] ?? exercise.contractNote,
    quiz: { ...quiz, explanation: quizExplanations[id] ?? quiz.explanation },
    ...(differenceTopics.includes(topicId) && { tolerance: { atol: 1e-7, rtol: 1e-6 } }),
    ...(extra && { extraFixtures: [{ input: JSON.stringify(extra[0]), output: JSON.stringify(extra[1]) }] }) };
}
export const practiceTopics = [...coreTopics, ...architecturePracticeTopics, ...advancedPracticeTopics, ...generativePracticeTopics, ...conceptCoreTopics, ...advancedConceptPracticeTopics]
  .map(topic => ({ ...topic, exercises: topic.exercises.map(withOverlay) }));
/** Где искать полное условие функции: перенос с тем же стартовым кодом, но сокращённой формулой, опирается на разбор темы. */
export const originalExercise = (topic: PracticeTopic, exercise: PracticeExercise) => exercise.mode !== 'transfer' ? undefined :
  topic.exercises.find(e => e.mode === 'guided' && e.starter.python === exercise.starter.python && e.formula !== exercise.formula);
/** Та же функция, что в первом задании темы: новое в таком задании — только пример и вопрос. */
export const sameFunctionAsFirst = (topic: PracticeTopic, exercise: PracticeExercise) => exercise.solution.python === topic.exercises[0].solution.python;
/** Среди вариантов есть «Да…» и «Нет…»: такой ответ легко угадать, поэтому он не считается ответом с первой попытки. */
export const guessableQuiz = ({ quiz }: Pick<PracticeExercise, 'quiz'>) => ['Да', 'Нет'].every(word => quiz.options.some(option => option.startsWith(word)));
/** Открытые примеры по порядку: сначала примеры выпуска, затем дополнительные. Из них строится серверная проверка. */
export const gradedFixtures = (exercise: PracticeExercise) => [...exercise.fixtures, ...(exercise.extraFixtures ?? [])];
