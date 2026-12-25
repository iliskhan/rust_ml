import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { optionFeedback, optionOrder, type AnswerOption } from './optionOrder.ts';
import './prediction-experiment.css';

/** One question with radio buttons, for the concept pages and the refresh cards. options[0] is the correct one. The block borrows the look of PredictionExperiment. */
export function CheckQuestion({ question, options, onAnswer, children }: { question: string; options: AnswerOption[]; onAnswer: (correct: boolean | null) => void; children?: ReactNode }) {
  const name = useId();
  const [choice, setChoice] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<ReturnType<typeof optionFeedback> | null>(null);
  const status = useRef<HTMLParagraphElement>(null);
  // On a phone the button often stands at the lower edge, and the answer to the press would appear out of sight.
  useEffect(() => { if (feedback) status.current?.scrollIntoView({ block: 'nearest' }); }, [feedback]);
  return <div className="prediction-experiment">
    <fieldset><legend>{question}</legend>
      {[...optionOrder(options.map(option => option.text)), -1].map(index => <label key={index}>
        {/* Another option hides the feedback of the previous one, so a verdict never stands next to an option it does not belong to. */}
        <input type="radio" name={name} checked={choice === index} onChange={() => { setChoice(index); setFeedback(null); }} />{options[index]?.text ?? 'Пока не знаю'}
      </label>)}
    </fieldset>
    <div className="button-row"><button type="button" disabled={choice === null} aria-disabled={feedback !== null} onClick={() => {
      // A second press on a judged option is not a second answer.
      if (choice === null || feedback) return;
      const next = optionFeedback(options, choice);
      setFeedback(next); onAnswer(next.correct);
    }}>Проверить</button>{children}</div>
    <p ref={status} role="status" className={!feedback || feedback.correct === null ? undefined : feedback.correct ? 'feedback-correct' : 'feedback-retry'}>{feedback?.text}</p>
  </div>;
}
