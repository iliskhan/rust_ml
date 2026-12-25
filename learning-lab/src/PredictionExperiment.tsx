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
  const again = useRef<HTMLButtonElement>(null), firstRadio = useRef<HTMLInputElement>(null), heading = useRef<HTMLHeadingElement>(null), verdict = useRef<HTMLParagraphElement>(null), moved = useRef(false);
  // The pressed button becomes disabled or disappears, so the keyboard focus moves to the next control.
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    // The experiment itself may have closed the form; a disabled radio cannot take the focus.
    (result ? again : disabled ? heading : firstRadio).current?.focus();
    // In a low window the verdict can stand below the edge. When both do not fit, the focused button stays and the verdict starts under it.
    verdict.current?.scrollIntoView({ block: 'nearest' });
    again.current?.scrollIntoView({ block: 'nearest' });
  }, [result]);
  const shown = result?.options ?? options;
  return <section className="prediction-experiment" aria-labelledby={`${id}-title`}>
    <Heading id={`${id}-title`} ref={heading} tabIndex={-1}>Предскажи → проверь → сравни</Heading>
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
      {/* A click with `detail` above 1 is the second one of a double click on the first button: the page may have moved this button under the pointer. */}
      {result && <button ref={again} type="button" onClick={event => { if (event.detail > 1) return; setChoice(null); setResult(null); moved.current = true; }}>Повторить этот опыт</button>}
    </div>
    {error && <p role="alert">Опыт не завершён: {error} Прогноз не оценён.</p>}
    <div role="status" aria-live="polite" aria-atomic="true">
      {result ? <>
        <p ref={verdict} className={result.correct === null ? 'note' : result.correct ? 'feedback-correct' : 'feedback-retry'}>{result.correct === null ? 'Хорошо. Посмотрим вместе.' : result.correct ? 'Прогноз подтвердился.' : 'Результат отличается от прогноза.'} {result.explanation}</p>
        <dl><dt>В начале опыта</dt><dd>{result.before}</dd><dt>В конце опыта</dt><dd>{result.after}</dd></dl>
        <p className="note">Это запись проведённого опыта: дальше её числа не меняются.</p>
      </> : <p className="note">Сначала — прогноз. Потом кнопка проведёт опыт и покажет числа.</p>}
    </div>
  </section>;
}
