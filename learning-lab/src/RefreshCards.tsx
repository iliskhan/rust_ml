import { useEffect, useState } from 'react';
import { CheckQuestion } from './CheckQuestion.tsx';
import { LearningNote, type SavedLearning } from './LearningNote.tsx';
import { dueItems, questionHash, readLearning, recordAnswer, remindLater } from './learning-record.ts';
import { lessonRoute } from './lesson-routing.ts';
import { lessonTitle } from './lessonList.ts';
import { browserStorage } from './practice/local-progress.ts';
import { usePracticeAccount } from './practice/PracticeCloudProvider.tsx';
import { refreshCards, type RefreshCard } from './refreshCardList.ts';
import './refresh-cards.css';

const moment = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

function Card({ card, ownerId }: { card: RefreshCard; ownerId?: string }) {
  const [saved, setSaved] = useState<SavedLearning | null>(null);
  const text = questionHash(card.question, card.options.map(option => option.text)), later = saved?.record.items[card.id].later;
  return <details className="panel refresh-card"><summary>{card.title}</summary>
    <CheckQuestion question={card.question} options={card.options} onAnswer={correct => setSaved(recordAnswer(browserStorage, ownerId, card.id, text, correct))} />
    {/* Before an answer the rule is not in the page at all: otherwise there is nothing to recall. */}
    {saved && <>
      <p><strong>Правило.</strong> {card.rule}</p>
      <div className="formula">{card.formula.map(line => <div key={line}>{line}</div>)}</div>
      <dl>{card.symbols.map(([sign, meaning]) => <div key={sign}><dt>{sign}</dt><dd>{meaning}</dd></div>)}</dl>
      <p><strong>Пример.</strong> {card.example}</p>
      <p><strong>Частая ошибка.</strong> {card.mistake}</p>
      <p><a href={card.href}>Открыть в уроке «{lessonTitle(lessonRoute(card.href).lessonId)}» →</a></p>
      <LearningNote saved={saved} itemId={card.id} />
      <div className="button-row"><button type="button" onClick={() => setSaved(remindLater(browserStorage, ownerId, card.id, text, Date.now() + 2 * 86_400_000))}>Напомнить через 2 дня</button></div>
      <p role="status" className="note">{later !== undefined && (saved.status === 'ok'
        ? `Отложено. ${moment.format(later)} карточка перейдёт в начало списка. Вы увидите это, когда откроете страницу: уведомления не будет.`
        : 'Сохранить напоминание не удалось. Оно пропадёт, когда вы обновите или закроете страницу.')}</p>
    </>}
  </details>;
}

const dueIds = (ownerId?: string) => dueItems(readLearning(browserStorage, ownerId).record, Date.now());

function CardList({ ownerId }: { ownerId?: string }) {
  const [due, setDue] = useState(() => dueIds(ownerId));
  // The page stays mounted while the reader is in the lessons, maybe for days. A card keeps its place after the answer, because the link in it leads away and the reader comes back.
  useEffect(() => {
    const read = () => setDue(before => [...new Set([...before, ...dueIds(ownerId)])]);
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, [ownerId]);
  // The record also holds the checks of the concept pages.
  const asked = due.flatMap(id => refreshCards.find(card => card.id === id) ?? []), others = refreshCards.filter(card => !asked.includes(card));
  const show = (card: RefreshCard) => <Card key={card.id} card={card} ownerId={ownerId} />;
  return <>
    {asked.length > 0 && <div className="section-heading"><h2>Вы просили напомнить</h2></div>}
    {asked.map(show)}
    {asked.length > 0 && others.length > 0 && <div className="section-heading"><h2>Остальные карточки</h2></div>}
    {others.map(show)}
  </>;
}

export function RefreshCards() {
  const ownerId = usePracticeAccount()?.user?.id;
  return <>
    <p className="lesson-intro">Карточка не заменяет урок: она помогает вспомнить то, что вы уже проходили. Откройте тему и ответьте на вопрос. Правило, формула и пример появятся после ответа. Не помните — выберите «Пока не знаю».</p>
    {/* Each account has its own record: nothing of the previous reader stays on the page. */}
    <CardList key={ownerId} ownerId={ownerId} />
  </>;
}
