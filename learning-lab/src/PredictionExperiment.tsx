import { useEffect, useId, useRef, useState } from 'react';
import { optionOrder } from './optionOrder.ts';
import './prediction-experiment.css';

/** `correct: null` shows the explanation without a verdict. */
export type PredictionResult = { correct: boolean | null; before: string; after: string; explanation: string };

/** `unsure` is the label of one more answer for a learner without a guess: it stays last, `run` gets -1 and the answer is not judged. */
export function PredictionExperiment({ question, options, unsure, run, disabled = false, headingLevel = 4 }: {
  question: string; options: string[]; unsure?: string; run: (prediction: number) => PredictionResult; disabled?: boolean; headingLevel?: 3 | 4;
}) {
  const id = useId();
  const Heading = headingLevel === 3 ? 'h3' : 'h4';
  const [choice, setChoice] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [result, setResult] = useState<(PredictionResult & { question: string; options: string[] }) | null>(null);
  const again = useRef<HTMLButtonElement>(null), firstRadio = useRef<HTMLInputElement>(null), heading = useRef<HTMLHeadingElement>(null), moved = useRef(false);
  // The pressed button becomes disabled or disappears, so the keyboard focus moves to the next control.
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    // The experiment itself may have closed the form; a disabled radio cannot take the focus.
    (result ? again : disabled ? heading : firstRadio).current?.focus();
  }, [result]);
  const shown = result?.options ?? options;
  return <section className="prediction-experiment" aria-labelledby={`${id}-title`}>
    <Heading id={`${id}-title`} ref={heading} tabIndex={-1}>Предскажи → измени → сравни</Heading>
    <fieldset disabled={result !== null || disabled}><legend>{result?.question ?? question}</legend>
      {optionOrder(shown).map((index, position) => <label key={shown[index]}>
        <input ref={position === 0 ? firstRadio : undefined} type="radio" name={id} checked={choice === index} onChange={() => setChoice(index)} />{shown[index]}
      </label>)}
      {unsure && <label><input type="radio" name={id} checked={choice === -1} onChange={() => setChoice(-1)} />{unsure}</label>}
    </fieldset>
    <div className="button-row">
      <button type="button" disabled={choice === null || result !== null || disabled} onClick={() => {
        if (choice === null || disabled) return;
        try { const outcome = run(choice); setResult({ ...outcome, correct: choice < 0 ? null : outcome.correct, question, options: [...options] }); setError(''); moved.current = true; }
        catch (cause) { setError(cause instanceof Error ? cause.message : 'Не удалось выполнить опыт. Попробуйте ещё раз.'); }
      }}>Проверить на опыте</button>
      {result && <button ref={again} type="button" onClick={() => { setChoice(null); setResult(null); moved.current = true; }}>Повторить этот опыт</button>}
    </div>
    {error && <p role="alert">Опыт не завершён: {error} Прогноз не оценён.</p>}
    <div role="status" aria-live="polite" aria-atomic="true">
      {result ? <>
        <p className={result.correct === null ? 'note' : result.correct ? 'feedback-correct' : 'feedback-retry'}>{result.correct === null ? 'Хорошо. Посмотрим вместе.' : result.correct ? 'Прогноз подтвердился.' : 'Результат отличается от прогноза.'} {result.explanation}</p>
        <dl><dt>До действия</dt><dd>{result.before}</dd><dt>После действия</dt><dd>{result.after}</dd></dl>
        <p className="note">Это снимок проведённого опыта. Последующие изменения ползунков его не меняют.</p>
      </> : <p className="note">Сначала — прогноз. Кнопка выполнит описанное действие и сохранит сравнение чисел.</p>}
    </div>
  </section>;
}
