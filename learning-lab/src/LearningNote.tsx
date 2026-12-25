import { plural } from './format.ts';
import type { recordAnswer } from './learning-record.ts';

/** What `recordAnswer` and `remindLater` return: the record after the change, and whether the browser stored it. */
export type SavedLearning = ReturnType<typeof recordAnswer>;

const date = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long', year: 'numeric' });
const result = (correct: boolean | null) => correct === null ? '«Пока не знаю»' : correct ? 'верно' : 'неверно';

/** The record of one answered question: two results with their time and no conclusion about the reader. */
export function LearningNote({ saved: { status, record }, itemId }: { saved: SavedLearning; itemId: string }) {
  if (status === 'unreadable') return <p className="note">Запись о занятиях не читается. Она оставлена без изменений.</p>;
  const { first, last, afterDays } = record.items[itemId];
  return first && last && <p className="note">
    {status === 'ok' ? 'Ваша запись в этом браузере.' : 'Браузер не разрешил сохранить новую запись. Она пропадёт, когда вы обновите или закроете страницу.'}
    {` Первый ответ, ${date.format(first.at)}: ${result(first.correct)}.`}
    {afterDays !== undefined && ` Последний ответ, ${afterDays ? `через ${afterDays} ${plural(afterDays, 'день', 'дня', 'дней')}` : 'меньше чем через сутки'}: ${result(last.correct)}.`}
  </p>;
}
