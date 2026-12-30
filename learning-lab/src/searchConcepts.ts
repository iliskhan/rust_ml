import { concepts } from './concepts.ts';
import { curriculum } from './curriculum.ts';
import { explanationHref } from './lesson-routing.ts';
import { lessonList, lessonTitle, missionTitles, projectTitle } from './lessonList.ts';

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
const wordEnd = '(?![\\p{L}\\p{N}])';
/** The start of a word as typed (unless only whole words count), or a whole word that differs only in its ending. */
const wordPattern = (word: string, whole: boolean) => new RegExp(`(?:^|[^\\p{L}\\p{N}])(?:${escape(word)}${whole ? wordEnd : ''}|${escape(stem(word))}${ending}?${wordEnd})`, 'u');

const fillers = /^(?:что|такое|как|это|в|и|на|с|для|почему|работает)$/;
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
/** The field of each word in every item; -1 is a missing word. */
const rankEntries = <T>(words: RegExp[], entries: readonly SearchEntry<T>[]) =>
  entries.map(({ item, fields }) => ({ item, ranks: words.map(word => fields.findIndex(field => word.test(field))) }));

/** Items that contain every word of the query, the best match first. An empty query gives all items in their own order. */
export function searchEntries<T>(query: string, entries: readonly SearchEntry<T>[], whole = false): T[] {
  return rankEntries(queryWords(query).map(word => wordPattern(word, whole)), entries)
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
  overfitting: 'оверфиттинг',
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
  'adversarial-game': 'discriminator',
  likelihood: 'log likelihood',
  elbo: 'log likelihood',
  'kl-divergence': 'расхождение',
};

const index = concepts.map(concept => searchEntry(concept, [
  concept.title.split(':')[0], aliases[concept.id] ?? '', concept.title, concept.id, concept.idea,
  `${concept.example} ${concept.observe} ${concept.formal} ${concept.limits}`,
]));

export type SearchHit = { kind: 'lesson' | 'chapter' | 'concept'; id: string; title: string; href?: string; conceptId?: string; note: string };

/** Other common words for a lesson or a chapter, by the id of its hit. */
const placeAliases: Record<string, string> = {
  neuron: 'neuron вес смещение bias',
  loss: 'loss лосс ошибка потеря',
  backprop: 'backprop backpropagation бэкпроп бекпроп',
  optimizers: 'sgd adam адам momentum импульс',
  network: 'нейросеть',
  word2vec: 'embedding эмбеддинг',
  transformer: 'трансформер chatgpt gpt',
  transfer: 'дообучение лора',
  quantization: 'квантование',
  gan: 'ган',
  diffusion: 'диффузия диффузионная',
  gnn: 'граф',
  rl: 'q-learning награда',
  'text-representations': 'bpe токен tokenizer токенизатор',
  recurrent: 'рекуррентная память',
};
/** Phrases that lead to a place only as a whole: «градиент» alone means the concept, not the optimizers. */
const phrases: [phrase: string, id: string][] = [
  ['с чего начать', 'start'],
  ['насколько ошиблась сеть', 'loss'], ['ошибка сети', 'loss'], ['почему сеть ошибается', 'loss'],
  ['gradient descent', 'optimizers'], ['градиентный спуск', 'optimizers'], ['как менять настройки', 'optimizers'], ['как менять веса', 'optimizers'],
  ['функция активации', 'unit.neuron.activation'], ['рекуррентная сеть', 'unit.architecture.rnn'],
  ['векторы слов', 'word2vec'], ['слова в числа', 'text-representations'],
];
/** Chapters that readers look for by name and that have no card of their own in the curriculum. */
const namedChapters = [
  { lesson: 'neuron', chapter: 'unit.neuron.activation', title: 'Активация: ReLU, sigmoid и tanh', names: 'relu sigmoid tanh сигмоида' },
  { lesson: 'architectures', chapter: 'unit.architecture.cnn', title: 'CNN: окно свёртки', names: 'свёртка сверточная conv картинки' },
  { lesson: 'architectures', chapter: 'unit.architecture.rnn', title: 'RNN: один шаг', names: 'рекуррентная' },
  { lesson: 'architectures', chapter: 'unit.architecture.lstm', title: 'LSTM: память и ворота', names: 'память' },
  { lesson: 'transformer', chapter: 'unit.transformer.attention', title: 'Внимание (attention)', names: 'self-attention аттеншн' },
  { lesson: 'transformer', chapter: 'unit.transformer.cache', title: 'KV-cache: память при генерации', names: 'кэш кеш' },
  { lesson: 'transformer', chapter: 'unit.transformer.generation', title: 'Генерация текста: обучение и выбор токена', names: 'сэмплирование' },
];

const mainName = (title: string) => title.split(':')[0];
const conceptHit = ({ id, title, idea }: typeof concepts[number]): SearchHit => ({ kind: 'concept', id, title: mainName(title), conceptId: id, note: idea });
const chapterHit = (id: string, title: string, lesson: string, chapter: string): SearchHit =>
  ({ kind: 'chapter', id, title, href: explanationHref(lesson, chapter), note: `${lesson === 'advanced' || lesson === 'frontiers' ? 'Опыт' : 'Глава'} урока «${lessonTitle(lesson)}»` });
const named = (hit: SearchHit, title: string, names = '', text: string[] = []) => ({ hit, names: [mainName(title), names], text: [title, ...text] });

const targets = [
  ...lessonList.map(({ id, title, hint }) => named({ kind: 'lesson', id, title, href: `#${id}`, note: hint }, title, placeAliases[id],
    // A card without a chapter opens the lesson itself: it describes the lesson and is not one more result. The hint of «Первые шаги» has no room for the names of its missions and its project.
    [hint, id === 'start' ? [...Object.values(missionTitles), projectTitle].join('. ') : '', ...curriculum.filter(topic => topic.lesson === id && !topic.chapter).flatMap(topic => [topic.title, topic.summary])])),
  ...namedChapters.map(({ lesson, chapter, title, names }) => named(chapterHit(chapter, title, lesson, chapter), title, names)),
  ...curriculum.flatMap(({ id, title, summary, lesson, chapter }) => lesson && chapter ? [named(chapterHit(id, title, lesson, chapter), title, placeAliases[id], [summary])] : []),
  ...concepts.map(concept => named(conceptHit(concept), concept.title, `${aliases[concept.id] ?? ''} ${concept.id}`)),
];
/** What the search shows before a query: the lesson list, then the concepts. */
export const contents = targets.map(({ hit }) => hit).filter(hit => hit.kind !== 'chapter');
const byName = targets.map(({ hit, names }) => searchEntry(hit, names));
const byText = targets.map(({ hit, names, text }) => searchEntry(hit, [...names, ...text]));

/** Lessons and chapters are found by name; their descriptions count only when no name fits, not even the name of a concept. */
function lookup(query: string, whole = query.trim().length <= 4): SearchHit[] {
  if (!queryWords(query).length) return [];
  const asked = phrases.filter(([phrase]) => searchEntries(phrase, [searchEntry(true, [query])], true).length)
    .flatMap(([, id]) => targets.filter(({ hit }) => hit.id === id && hit.kind !== 'concept').map(({ hit }) => hit));
  const best = [searchEntries(query, byName, true), searchEntries(query, byName, whole), searchEntries(query, byText, whole)].find(list => list.length) ?? [];
  const places = [...new Set([...asked, ...best])];
  const hits = [...places.filter(hit => hit.kind === 'lesson'), ...places.filter(hit => hit.kind === 'chapter'), ...searchEntries(query, index, whole).map(conceptHit)];
  // A short query that is no whole word is still being typed.
  return hits.length || !whole ? hits.slice(0, 12) : lookup(query, false);
}

const kindOrder = ['lesson', 'chapter', 'concept'];
/** Up to five places with the most words of a query that no place has in full. Descriptions count only when no name fits, as in `lookup`. */
function nearest(query: string): SearchHit[] {
  // A short word counts only whole; a Russian one of two letters says nothing («не», «от»).
  const words = queryWords(query).filter(word => !fillers.test(word) && !/^[а-я]{1,2}$/.test(word)).map(word => wordPattern(word, word.length <= 4));
  const ranked = rankEntries(words, byText).map(({ item, ranks }) => ({ item, ranks, found: ranks.filter(rank => rank >= 0).length }));
  const most = Math.max(1, ...ranked.map(({ found }) => found)), best = ranked.filter(({ found }) => found === most);
  const inNames = best.filter(({ ranks }) => ranks.every(rank => rank < 2));
  return (inNames.length ? inNames : best).sort((a, b) => sum(a.ranks) - sum(b.ranks)).slice(0, 5)
    .map(({ item }) => item).sort((a, b) => kindOrder.indexOf(a.kind) - kindOrder.indexOf(b.kind));
}

const latin = "qwertyuiop[]asdfghjkl;'zxcvbnm,.`", russian = 'йцукенгшщзхъфывапролджэячсмитьбюё';
const otherLayout = (query: string) => [...query.toLowerCase()].map(key => russian[latin.indexOf(key)] ?? latin[russian.indexOf(key)] ?? key).join('');

const vocabulary = [...new Set(targets.flatMap(({ names, text }) => normalize([...names, text[0]].join(' ')).match(/[\p{L}\p{N}]{4,}/gu) ?? []))];
/** One letter replaced, missing or extra. */
function oneEdit(a: string, b: string) {
  let same = 0;
  while (same < a.length && a[same] === b[same]) same++;
  return a.slice(same + 1) === b.slice(same + 1) || a.slice(same) === b.slice(same + 1) || a.slice(same + 1) === b.slice(same);
}
const repairTypos = (query: string) => queryWords(query)
  .map(word => word.length < 5 || lookup(word).length ? word : vocabulary.find(known => oneEdit(word, known)) ?? word).join(' ');

/** Lessons, then chapters, then concepts. `corrected` is the query that was used when the typed one finds nothing; `near` hits lack some of its words. */
export function searchAll(query: string): { hits: SearchHit[]; corrected?: string; near?: boolean } {
  const hits = lookup(query);
  if (hits.length) return { hits };
  for (const corrected of [otherLayout(query.trim()), repairTypos(query)]) {
    const repaired = lookup(corrected);
    if (repaired.length) return { hits: repaired, corrected };
  }
  const near = nearest(repairTypos(query));
  return near.length ? { hits: near, near: true } : { hits: [] };
}
