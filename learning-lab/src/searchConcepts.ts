import { concepts } from './concepts.ts';

export const normalize = (text: string) => text.toLocaleLowerCase('ru-RU').replace(/ё/g, 'е');

/** Ctrl+K or Cmd+K. Under a Russian layout the K key reports 'л', so the physical key decides there. */
export const isSearchShortcut = (event: Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>) =>
  (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey
  && (event.key.toLowerCase() === 'k' || (event.code === 'KeyK' && !/^[a-z]$/i.test(event.key)));

// ponytail: strips one common Russian ending from longer words; a real stemmer only if learners report misses.
const ending = /(?:иями|ями|ами|иях|ях|ах|ией|ого|ему|ому|ыми|ими|ая|яя|ое|ее|ые|ие|ый|ий|ой|ую|юю|ов|ев|ей|ам|ям|ом|ем|ия|ии|ию|[аяоеыиуюьй])$/;
const stem = (word: string) => word.length > 4 ? word.replace(ending, '') : word;

/** Other common names of a concept. */
const aliases: Record<string, string> = {
  loss: 'mse bce функция потерь',
  'cross-entropy': 'кросс-энтропия перекрестная энтропия',
  backpropagation: 'обратное распространение ошибки backprop',
  'learning-rate': 'градиентный спуск sgd шаг обучения',
  evaluation: 'accuracy precision recall точность полнота метрика',
  regularization: 'dropout l2 weight decay',
};

// Earlier fields rank higher: short title, full title, names, idea, the rest of the explanation.
const index = concepts.map(concept => ({ concept, fields: [
  concept.title.split(':')[0], concept.title, `${concept.id} ${aliases[concept.id] ?? ''}`, concept.idea,
  `${concept.example} ${concept.observe} ${concept.formal} ${concept.limits}`,
].map(normalize) }));

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

export function searchConcepts(query: string) {
  const words = normalize(query).trim().split(/\s+/).filter(Boolean).map(stem);
  return index.map(({ concept, fields }) => ({ concept, ranks: words.map(word => fields.findIndex(field => field.includes(word))) }))
    .filter(({ ranks }) => !ranks.includes(-1))
    .sort((a, b) => sum(a.ranks) - sum(b.ranks)).map(({ concept }) => concept);
}
