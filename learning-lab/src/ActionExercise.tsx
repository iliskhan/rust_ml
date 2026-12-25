import { useId, useRef, useState, type ReactNode } from 'react'
import { checkText, type ActionCheck } from './actionExerciseMath'
import './action-exercise.css'

/** `children` is the lab of the task. The check stands after it and sticks to the bottom of the window, so it stays next to the slider that the learner moves. */
export function ActionExercise({ title, goal, startingConditions, hint, task = 'измените параметры и проверьте действия.', onStart, check, stateKey, children }: {
  title: string; goal: string; startingConditions: string; hint: string; task?: string;
  onStart: () => void; check: () => ActionCheck; stateKey: string; children?: ReactNode;
}) {
  const id = useId()
  const startButton = useRef<HTMLButtonElement>(null)
  const [active, setActive] = useState(false)
  const [directed, setDirected] = useState(false)
  const [checked, setChecked] = useState<{ stateKey: string; passed: boolean; text: string } | null>(null)
  const current = checked?.stateKey === stateKey ? checked : null
  function verify() {
    const result = check()
    setChecked({ stateKey, passed: result.passed, text: checkText(result, directed) })
    if (result.direction) setDirected(true)
  }
  return <>
    <section className="action-exercise" aria-labelledby={`${id}-title`}>
      <span className="eyebrow">Практика с проверкой действий</span>
      <h3 id={`${id}-title`}>{title}</h3>
      <p>{goal}</p>
      <p className="note">Кнопка ниже задаст начало: {startingConditions}</p>
      <div className="button-row">
        <button ref={startButton} type="button" onClick={() => { onStart(); setActive(true); setDirected(false); setChecked(null) }}>{active ? 'Начать заново' : 'Начать задание'}</button>
        {active && <button type="button" onClick={() => { setActive(false); setChecked(null); startButton.current?.focus() }}>Завершить практику</button>}
      </div>
      <details><summary>Подсказка к действию</summary><p>{hint}</p></details>
    </section>
    {children}
    {/* The live region is there before its first message, or a screen reader can miss it. */}
    <div className={active ? 'action-check' : undefined}>
      <p className={current ? (current.passed ? 'feedback-correct' : 'feedback-retry') : undefined} role="status" aria-atomic="true">
        {active && (current ? `${current.passed ? 'Выполнено. ' : 'Пока не выполнено. '}${current.text}` : `Задание: ${task}`)}
      </p>
      {active && <button type="button" onClick={verify}>Проверить действия</button>}
    </div>
  </>
}
