/**
 * Original indices of the options in display order. The rotation depends only on the option texts,
 * so it is stable between renders and visits. State, aria-pressed and `correct` keep the original index.
 */
export function optionOrder(options: readonly string[]): number[] {
  let hash = 7;
  for (const symbol of options.join('|')) hash = (Math.imul(hash, 31) + symbol.codePointAt(0)!) >>> 0;
  return options.map((_, i) => (i + hash % options.length) % options.length);
}

/** `why` explains the option: the solution of the correct one, the mistake behind a wrong one. */
export type AnswerOption = { text: string; why: string };

/** Text after «Проверить», where options[0] is the correct one. A choice of -1 is «Пока не знаю»: the reader gets the explanation and is not judged. */
export function optionFeedback(options: readonly AnswerOption[], choice: number): { correct: boolean | null; text: string } {
  if (choice < 0) return { correct: null, text: `Хорошо. Посмотрим вместе. ${options[0].why}` };
  return { correct: choice === 0, text: `${choice === 0 ? 'Верно.' : 'Не совпало.'} ${options[choice].why}` };
}
