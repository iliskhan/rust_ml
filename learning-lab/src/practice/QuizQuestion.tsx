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
 * `explanation` is the link that a miss without its own text ends with; `remind` names the earlier answers until the next one is checked.
 */
export function QuizQuestion({ exercise, answers, explained, explanation, remind, onAnswer, onExplain, children }: { exercise: PracticeExercise; answers: boolean[]; explained: boolean; explanation?: ReactNode; remind?: boolean; onAnswer: (answer: number, right: boolean) => Promise<unknown>; onExplain: () => void; children: (correct: boolean) => ReactNode }) {
  const id = useId()
  const [answer, setAnswer] = useState<number | null>(null)
  const [checked, setChecked] = useState(false)
  // Without a title it is the explanation that the reader asked for, not the result of an answer.
  const [verdict, setVerdict] = useState<{ title?: string; text: string; link?: boolean; lost?: boolean } | null>(null)
  const { quiz } = exercise, discussion = guessableQuiz(exercise)
  const correct = checked && answer === quiz.correctIndex, misses = answers.filter(right => !right).length
  async function checkAnswer() {
    if (answer === null || checked) return
    const right = answer === quiz.correctIndex, mistake = right ? undefined : quizMistakes[exercise.id]?.[answer]
    setChecked(true)
    setVerdict(right ? {
      title: explained ? 'Верно, но уже после разбора' : discussion || answers.includes(true) ? 'Верно' : answers.length < 2 ? `Верно ${answers.length ? 'со второй' : 'с первой'} попытки` : `Верно с ${answers.length + 1}-й попытки`,
      text: `${explained ? 'Это не считается ответом без помощи. ' : ''}${quiz.explanation}${discussion ? ' Проверьте себя: объясните вслух, почему. Здесь легко угадать, поэтому этот вопрос не входит в счёт «с первой попытки».' : ''}`,
    } : {
      title: misses ? 'Снова не совпало' : 'Пока не совпало', link: !mistake,
      text: !mistake ? `Сверьте свой ответ с формулой или объяснением и выберите снова${explanation ? ':' : '.'}` : misses ? mistake : `${mistake} Попробуйте ещё раз.`,
    })
    try { await onAnswer(answer, right) }
    catch { setVerdict(verdict => verdict && { ...verdict, lost: true }) }
  }
  const showExplanation = () => { onExplain(); setVerdict({ text: `Правильный ответ: «${quiz.options[quiz.correctIndex]}». ${quiz.explanation}` }) }
  return <fieldset className="practice-quiz"><legend>{discussion ? 'Вопрос для обсуждения' : 'Вопрос на понимание'}</legend><p>{quiz.question}</p>{quizNeedsExample.has(exercise.id) && <p className="note">Дано: <code>{shownValue(JSON.parse(exercise.fixtures[0].input)).replaceAll(' ', '\u00a0').replaceAll('\n', ', ')}</code></p>}{optionOrder(quiz.options).map(index => <label key={index}><input type="radio" name={`${id}-quiz`} checked={answer === index} onChange={() => { setAnswer(index); setVerdict(null); setChecked(false) }} /><span>{quiz.options[index]}</span></label>)}
    <div className="button-row">
      <button type="button" disabled={answer === null} aria-disabled={checked} onClick={() => void checkAnswer()}>Проверить ответ</button>
      {misses > 1 && !correct && <button type="button" onClick={showExplanation}>Показать разбор</button>}
    </div>
    <div className={verdict ? `practice-verdict${verdict.title ? correct ? ' feedback-correct' : ' feedback-retry' : ''}` : undefined}>
      <p role="status" aria-live="polite">{verdict && <>
        {verdict.title && <strong><span aria-hidden="true">{correct ? '✓' : '↻'} </span>{verdict.title}</strong>}{verdict.text}{verdict.link && explanation && <> {explanation}</>}
        {verdict.lost && ' Ответ не записан: хранилище браузера его не приняло. Сам ответ проверен, но в истории его не будет.'}
      </>}</p>
      {remind && !verdict && answers.length > 0 && <p className="note">Вы уже отвечали: {!answers.at(-1) ? 'пока не совпало' : discussion ? 'верно' : answers[0] ? 'верно с первой попытки' : 'верно, но не с первой попытки'}. Можно ответить ещё раз.</p>}
      {children(correct)}
    </div>
  </fieldset>
}
