import { concepts } from './concepts.ts';

export const normalize = (text: string) => text.toLocaleLowerCase('ru-RU').replace(/ё/g, 'е');

/** Ctrl+K or Cmd+K. Under a Russian layout the K key reports 'л', so the physical key decides there. */
export const isSearchShortcut = (event: Pick<KeyboardEvent, 'key' | 'code' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>) =>
  (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey
  && (event.key.toLowerCase() === 'k' || (event.code === 'KeyK' && !/^[a-z]$/i.test(event.key)));

// ponytail: one common Russian ending per word; a real stemmer only if learners report misses.
const ending = '(?:иями|ями|ами|иях|ях|ах|ией|ого|ему|ому|ыми|ими|ых|их|ая|яя|ое|ее|ые|ие|ый|ий|ой|ую|юю|ов|ев|ей|ам|ям|ом|ем|ия|ии|ию|[аяоеыиуюьй])';
const lastEnding = new RegExp(`${ending}$`);
/** Three letters always remain: «слой» gives «сло», because «сл» would also begin other words. */
function stem(word: string) {
  if (word.length < 4) return word;
  const short = word.replace(lastEnding, '');
  return short.length > 2 ? short : word.slice(0, -1);
}
const escape = (text: string) => text.replace(/[\^$\\.*+?()[\]{}|/]/g, '\\$&');
/** The start of a word as typed, or a whole word that differs only in its ending. */
const wordPattern = (word: string) => new RegExp(`(?:^|[^\\p{L}\\p{N}])(?:${escape(word)}|${escape(stem(word))}${ending}?(?![\\p{L}\\p{N}]))`, 'u');

const fillers = /^(?:что|такое|как|это|в|и|на|с|для)$/;
/** Words of a query without the quotes and punctuation around them. Signs inside a word stay: «∇L», «E[X]», «dot-product». */
function queryWords(query: string) {
  const words = normalize(query).split(/\s+/).map(word => word.replace(/^[«»"'“”„(.,;:!?…]+|[«»"'“”„).,;:!?…]+$/g, '')).filter(Boolean);
  const meaningful = words.filter(word => !fillers.test(word));
  return meaningful.length ? meaningful : words;
}

export type SearchEntry<T> = { item: T; fields: string[] };
/** Put the fields in order of weight: a match in an earlier field ranks higher. */
export const searchEntry = <T>(item: T, fields: string[]): SearchEntry<T> => ({ item, fields: fields.map(normalize) });

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/** Items that contain every word of the query, the best match first. An empty query gives all items in their own order. */
export function searchEntries<T>(query: string, entries: readonly SearchEntry<T>[]): T[] {
  const words = queryWords(query).map(wordPattern);
  return entries.map(({ item, fields }) => ({ item, ranks: words.map(word => fields.findIndex(field => word.test(field))) }))
    .filter(({ ranks }) => !ranks.includes(-1))
    .sort((a, b) => sum(a.ranks) - sum(b.ranks)).map(({ item }) => item);
}

/** Other common names of a concept. */
const aliases: Record<string, string> = {
  loss: 'mse bce функция потерь лосс насколько ошиблась сеть',
  'cross-entropy': 'кросс-энтропия перекрестная энтропия crossentropy',
  backpropagation: 'обратный ход обратное распространение ошибки backprop бэкпроп',
  'learning-rate': 'градиентный спуск sgd lr шаг обучения как менять настройки',
  evaluation: 'accuracy precision recall f1 точность полнота метрика',
  regularization: 'dropout дропаут l2 weight decay',
  'batches-epochs': 'батч мини-батч',
  softmax: 'софтмакс',
  gaussian: 'нормальное распределение',
  expectation: 'матожидание',
  exponential: 'exp',
  logarithm: 'ln log',
  variance: 'стандартное отклонение',
  'train-validation-test': 'валидация тест',
  tensor: 'shape размерность',
  reparameterization: 'трюк репараметризации',
  'markov-chain': 'цепь маркова',
  'discounted-return': 'дисконтирование',
};

const index = concepts.map(concept => searchEntry(concept, [
  concept.title.split(':')[0], aliases[concept.id] ?? '', concept.title, concept.id, concept.idea,
  `${concept.example} ${concept.observe} ${concept.formal} ${concept.limits}`,
]));

export const searchConcepts = (query: string) => searchEntries(query, index);
