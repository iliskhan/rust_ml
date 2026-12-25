import { useId, useState, type ReactNode } from 'react'
import { ConceptLink } from '../learning-context'
import { explanationHref, openExplanation } from '../lesson-routing'
import { optionOrder } from '../optionOrder'
import { guessableQuiz, type PracticeExercise, type PracticeTopic } from './all-catalog'
import { quizMistakes, quizNeedsExample } from './practice-overlays'

/** «x = [1, 2]», one key per line, in the notation of the published statements. */
export const shownValue = (value: unknown): string => value && typeof value === 'object' && !Array.isArray(value)
  ? Object.entries(value).map(([key, item]) => `${key} = ${shownValue(item)}`).join('\n')
  : JSON.stringify(value).replaceAll(',', ', ').replaceAll('-', '−')

export const ExplanationLink = ({ topic, children }: { topic: PracticeTopic; children?: ReactNode }) => topic.id.startsWith('concept.')
  ? <ConceptLink concept={topic.id.slice(8)}>{children ?? 'К объяснению'}</ConceptLink>
  : <a href={explanationHref(topic.lessonId, topic.id)} onClick={openExplanation}>{children ?? '← К объяснению'}</a>

/**
 * The question of one exercise with its feedback, for the practice panel and for the review.
 * `answers` says whether each answer given so far was right, oldest first; the parent adds the new one and stores it in `onAnswer`.
 */
export function QuizQuestion({ exercise, answers, explained, onAnswer, onExplain, children }: { exercise: PracticeExercise; answers: boolean[]; explained: boolean; onAnswer: (answer: number, right: boolean) => Promise<unknown>; onExplain: () => void; children: (correct: boolean) => ReactNode }) {
  const id = useId()
  const [answer, setAnswer] = useState<number | null>(null)
  const [checked, setChecked] = useState(false)
  const [feedback, setFeedback] = useState('')
  const { quiz } = exercise, discussion = guessableQuiz(exercise)
  const correct = checked && answer === quiz.correctIndex, misses = answers.filter(right => !right).length
  async function checkAnswer() {
    if (answer === null || checked) return
    const right = answer === quiz.correctIndex, mistake = right ? undefined : quizMistakes[exercise.id]?.[answer]
    setChecked(true)
    setFeedback(right ? `${explained ? 'Верно, но уже после разбора. Это не считается ответом без помощи.'
      : discussion || answers.includes(true) ? 'Верно.' : answers.length < 2 ? `Верно ${answers.length ? 'со второй' : 'с первой'} попытки.` : `Верно с ${answers.length + 1}-й попытки.`} ${quiz.explanation}${discussion ? ' Проверьте себя: объясните вслух, почему. Здесь легко угадать, поэтому этот вопрос не входит в счёт «с первой попытки».' : ''}`
      : misses ? `Снова не совпало.${mistake ? ` ${mistake}` : ''}`
      : mistake ? `Не совпало. ${mistake} Попробуйте ещё раз.` : 'Не совпало. Ответ пока не показываем: подумайте ещё раз и выберите снова.')
    try { await onAnswer(answer, right) }
    catch { setFeedback(text => `${text} Ответ не записан: хранилище браузера его не приняло. Сам ответ проверен, но в истории его не будет.`) }
  }
  const showExplanation = () => { onExplain(); setFeedback(`Правильный ответ: «${quiz.options[quiz.correctIndex]}». ${quiz.explanation}`) }
  return <fieldset className="practice-quiz"><legend>{discussion ? 'Вопрос для обсуждения' : 'Вопрос на понимание'}</legend><p>{quiz.question}</p>{quizNeedsExample.has(exercise.id) && <p className="note">Дано: <code>{shownValue(JSON.parse(exercise.fixtures[0].input)).replaceAll(' ', '\u00a0').replaceAll('\n', ', ')}</code></p>}{optionOrder(quiz.options).map(index => <label key={index}><input type="radio" name={`${id}-quiz`} checked={answer === index} onChange={() => { setAnswer(index); setFeedback(''); setChecked(false) }} /><span>{quiz.options[index]}{checked && answer === index && <strong className={correct ? 'feedback-correct' : 'feedback-retry'}>{correct ? ' ✓ верно' : ' ✗ не совпало'}</strong>}</span></label>)}
    <div className="button-row">
      <button type="button" disabled={answer === null} aria-disabled={checked} onClick={() => void checkAnswer()}>Проверить ответ</button>
      {misses > 1 && !correct && <button type="button" onClick={showExplanation}>Показать разбор</button>}
    </div>
    <p role="status" aria-live="polite">{feedback}</p>
    {children(correct)}
  </fieldset>
}
