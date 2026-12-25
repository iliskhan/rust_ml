import { useId, useState } from 'react';
import { lessonRoute } from './lesson-routing.ts';
import { lessonTitle } from './lessonList.ts';
import { optionOrder } from './optionOrder.ts';
import { cardFeedback, refreshCards, type RefreshCard } from './refreshCardList.ts';
import './prediction-experiment.css';
import './refresh-cards.css';

/** The question block borrows the look of PredictionExperiment: both are a fieldset with radio buttons. */
function Question({ question, options, onAnswer }: Pick<RefreshCard, 'question' | 'options'> & { onAnswer: () => void }) {
  const name = useId();
  const [choice, setChoice] = useState<number | null>(null);
  // Another option hides the feedback of the previous one, so a verdict never stands next to an option it does not belong to.
  const [checked, setChecked] = useState(false);
  const feedback = checked && choice !== null ? cardFeedback(options, choice) : null;
  return <div className="prediction-experiment">
    <fieldset><legend>{question}</legend>
      {[...optionOrder(options.map(option => option.text)), -1].map(index => <label key={index}>
        <input type="radio" name={name} checked={choice === index} onChange={() => { setChoice(index); setChecked(false); }} />{options[index]?.text ?? 'Пока не знаю'}
      </label>)}
    </fieldset>
    <div className="button-row"><button type="button" disabled={choice === null} onClick={() => { setChecked(true); onAnswer(); }}>Проверить</button></div>
    <p role="status" className={!feedback || feedback.correct === null ? undefined : feedback.correct ? 'feedback-correct' : 'feedback-retry'}>{feedback?.text}</p>
  </div>;
}

function Card({ card }: { card: RefreshCard }) {
  const [answered, setAnswered] = useState(false);
  return <details className="panel refresh-card"><summary>{card.title}</summary>
    <Question question={card.question} options={card.options} onAnswer={() => setAnswered(true)} />
    {/* Before an answer the rule is not in the page at all: otherwise there is nothing to recall. */}
    {answered && <>
      <p><strong>Правило.</strong> {card.rule}</p>
      <div className="formula">{card.formula.map(line => <div key={line}>{line}</div>)}</div>
      <dl>{card.symbols.map(([sign, meaning]) => <div key={sign}><dt>{sign}</dt><dd>{meaning}</dd></div>)}</dl>
      <p><strong>Пример.</strong> {card.example}</p>
      <p><strong>Частая ошибка.</strong> {card.mistake}</p>
      <p><a href={card.href}>Открыть в уроке «{lessonTitle(lessonRoute(card.href).lessonId)}» →</a></p>
    </>}
  </details>;
}

export function RefreshCards() {
  return <>
    <p className="lesson-intro">Карточка не заменяет урок: она помогает вспомнить то, что вы уже проходили. Откройте тему и ответьте на вопрос. Правило, формула и пример появятся после ответа. Не помните — выберите «Пока не знаю».</p>
    {refreshCards.map(card => <Card key={card.id} card={card} />)}
  </>;
}
