import { useEffect, useId, useRef, useState } from 'react'
import { plural } from '../../format'
import type { LocalPracticeStore } from '../local-progress'
import { ExplanationLink, QuizQuestion } from '../QuizQuestion'
import { knownAnswers, recordAnswer, type TopicWork } from './learning-progress'
import { reviewQuestions, reviewSize, type ReviewQuestion } from './practice-navigation'

/** `first` says whether the first answer of this round was right without the explanation; an explanation opened before any answer counts as «not right», a skipped question has none. */
type Round = { questions: ReviewQuestion[]; at: number; first: (boolean | undefined)[] }

function Question({ question, store, last, onAnswer, onNext }: { question: ReviewQuestion; store: LocalPracticeStore; last: boolean; onAnswer: (right: boolean) => void; onNext: () => void }) {
  const { exercise } = question, { scope } = question.answers.at(-1)!
  const [before] = useState(() => knownAnswers(scope, question.answers))
  const [answers, setAnswers] = useState(before)
  const [explained, setExplained] = useState(false)
  const skipped = answers === before && !explained
  return <>
    <details><summary>Условие задания</summary><p>{exercise.prompt}</p>{exercise.contractNote && <p className="note">{exercise.contractNote}</p>}<div className="formula">{exercise.formula}</div></details>
    <QuizQuestion exercise={exercise} answers={answers} explained={explained} onExplain={() => { setExplained(true); onAnswer(false) }} onAnswer={(answer, right) => {
      setAnswers([...answers, right]); onAnswer(right && !explained)
      // A later entry of a history that already has an answer, so the first answer stays the first.
      return recordAnswer(store, scope, answers, answer, right)
    }}>{correct => <div className="practice-next"><div className="button-row">
      <button type="button" onClick={onNext}>{last ? 'Закончить повторение' : skipped ? 'Пропустить вопрос →' : 'Следующий вопрос →'}</button>{(correct || explained) && <ExplanationLink topic={question.topic} />}
    </div></div>}</QuizQuestion>
  </>
}

/** A few questions that the reader has already answered. Nothing is due, and a skipped question costs nothing. */
export function PracticeReview({ topics, store }: { topics: TopicWork[]; store: LocalPracticeStore }) {
  const id = useId()
  const [round, setRound] = useState<Round | null>(null)
  const title = useRef<HTMLHeadingElement>(null)
  // The pressed button leaves with its question, so the heading of the next step takes the focus.
  useEffect(() => { title.current?.focus() }, [round?.questions, round?.at])
  // A browser that blocks storage keeps no answers, so there would never be anything to repeat.
  if (topics.every(({ exercises }) => exercises.every(work => work.unreadable))) return null
  const ready = reviewQuestions(topics), question = round?.questions[round.at]
  const start = (label: string) => <div className="button-row"><button type="button" onClick={() => setRound({ questions: ready, at: 0, first: [] })}>{label}</button></div>
  const answered = round?.first.filter(right => right !== undefined) ?? []
  return <section className="panel practice-panel practice-review" aria-labelledby={`${id}-title`}>
    <h2 id={`${id}-title`}>Повторить знакомое</h2>
    {round && question ? <>
      <h3 ref={title} tabIndex={-1}>Вопрос {round.at + 1} из {round.questions.length} · {question.topic.title}</h3>
      <Question key={question.exercise.id} question={question} store={store} last={round.at + 1 === round.questions.length} onNext={() => setRound({ ...round, at: round.at + 1 })}
        onAnswer={right => setRound({ ...round, first: Object.assign([...round.first], { [round.at]: round.first[round.at] ?? right }) })} />
    </> : round ? <>
      <h3 ref={title} tabIndex={-1}>Повторение закончено</h3>
      <p>{answered.length ? `Сразу верно: ${answered.filter(Boolean).length} из ${answered.length}.` : 'Все вопросы пропущены.'}</p>
      {answered.includes(false) && <ul>{round.questions.filter((_, i) => round.first[i] === false).map(({ topic }) => <li key={topic.id}>{topic.title} — <ExplanationLink topic={topic}>к объяснению</ExplanationLink></li>)}</ul>}
      {start('Начать ещё раз')}
    </> : ready.length < reviewSize ? <p>Здесь появятся вопросы из тем, где вы уже отвечали. {topics.filter(({ exercises }) => exercises.some(work => work.answers.length)).length < reviewSize ? 'Пока таких тем меньше трёх.' : 'Вопросы для обсуждения не повторяются, поэтому подходящих тем пока меньше трёх.'}</p> : <>
      <p>{ready.length} {plural(ready.length, 'вопрос', 'вопроса', 'вопросов')} из тем, где вы уже отвечали. Числа в вопросах вы уже видели: это повторение, а не новая проверка.</p>
      {start('Начать')}
      <p className="note">Пропуски не считаются. Повторять можно когда угодно. Счёт «с первой попытки» повторение не меняет.</p>
    </>}
  </section>
}
