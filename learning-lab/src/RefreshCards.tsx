import { useState } from 'react';
import { CheckQuestion } from './CheckQuestion.tsx';
import { lessonRoute } from './lesson-routing.ts';
import { lessonTitle } from './lessonList.ts';
import { refreshCards, type RefreshCard } from './refreshCardList.ts';
import './refresh-cards.css';

function Card({ card }: { card: RefreshCard }) {
  const [answered, setAnswered] = useState(false);
  return <details className="panel refresh-card"><summary>{card.title}</summary>
    <CheckQuestion question={card.question} options={card.options} onAnswer={() => setAnswered(true)} />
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
