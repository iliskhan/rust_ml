import { lessonTitle } from './lessonList.ts';
import { practiceChapter, practiceChapterIds } from './practice/placement.ts';

export function lessonRoute(hash: string) {
  const [lessonId, query = ''] = hash.replace(/^#/, '').split('?');
  return { lessonId, topicId: new URLSearchParams(query).get('topic') };
}

export const explanationHref = (lessonId: string, topicId: string) => `#${lessonId}?topic=${encodeURIComponent(topicId)}`;

/** The concept that an address opens over its lesson. */
export const conceptFromHash = (hash: string): string | null => new URLSearchParams(hash.split('?')[1]).get('concept') || null;

export const placeHref = (lessonId: string, topicId: string | null | undefined) => topicId ? explanationHref(lessonId, topicId) : `#${lessonId}`;

export const conceptHref = (lessonId: string, topicId: string | null | undefined, conceptId: string) => `${placeHref(lessonId, topicId)}${topicId ? '&' : '?'}concept=${encodeURIComponent(conceptId)}`;

export function topicChapter(lessonId: string, topicId: string | null) {
  if (!topicId) return -1;
  const chapters = practiceChapterIds[lessonId] ?? [];
  let best = -1;
  chapters.forEach((id, index) => {
    if ((topicId === id || topicId.startsWith(`${id}.`) || topicId.startsWith(`${id}-`)) && id.length > (chapters[best]?.length ?? 0)) best = index;
  });
  return best;
}

/** The inverse of topicChapter. */
export const chapterTopic = (lessonId: string, index: number): string | null => practiceChapter(lessonId, index) ?? null;

/** Safari throws after many calls in a short time. A refused write loses only the way back to the place or the chapter in the address. */
export function updateEntry(state: object, href?: string): void {
  try { window.history.replaceState({ ...window.history.state, ...state }, '', href); } catch { /* The page works without it. */ }
}

const placeKey = 'rustml-last-lesson';

/** The clean address of a lesson, without an open concept; null for service pages and for a hash that is not a lesson id. */
function placeHash(hash: string) {
  const { lessonId, topicId } = lessonRoute(hash);
  if (!/^[a-z0-9-]+$/.test(lessonId) || ['map', 'curriculum', 'practice', 'sources'].includes(lessonId)) return null;
  return placeHref(lessonId, topicId);
}

export function rememberPlace(storage: Pick<Storage, 'setItem'> | undefined, hash: string): void {
  const place = placeHash(hash);
  if (!place) return;
  try { storage?.setItem(placeKey, place); } catch { /* Without storage the lesson works; only the way back to it is lost. */ }
}

export function lastPlace(storage: Pick<Storage, 'getItem'> | undefined, knownIds: string[]): string | null {
  try {
    const place = placeHash(storage?.getItem(placeKey) ?? '');
    return place && knownIds.includes(lessonRoute(place).lessonId) ? place : null;
  } catch { return null; }
}

/** The address after a reload: a bare lesson gets the part that was open in it. A link to a part wins. */
export function reloadHash(hash: string, place: string | null): string {
  const { lessonId, topicId } = lessonRoute(hash), stored = lessonRoute(place ?? ''), concept = conceptFromHash(hash);
  if (topicId || !stored.topicId || stored.lessonId !== lessonId) return hash;
  return concept ? conceptHref(lessonId, stored.topicId, concept) : explanationHref(lessonId, stored.topicId);
}

export function explanationAnchor(lessonId: string, topicId: string | null) {
  const anchors: Record<string, string[]> = {
    neuron: ['neuron-result', 'neuron-activation', 'neuron-batch'],
    loss: ['loss-mse-controls', 'loss-bce-controls'],
    backprop: ['backprop-walkthrough', 'backprop-check'],
    network: ['boundary-experiment', 'boundary-experiment', 'network-representations', 'network-xor', 'boundary-lesson-diagnostics'],
  };
  return anchors[lessonId]?.[topicChapter(lessonId, topicId)];
}

/** The inverse of explanationAnchor for the lessons with an outline: the parts in the order of their topics.
 *  The address of a part holds from the heading `from` on. That of the first part leads past its film, so it does not hold before. */
export const lessonParts: Record<string, { title: string; from: string }[]> = {
  neuron: [{ title: 'Один нейрон', from: 'neuron-result' }, { title: 'Активация', from: 'neuron-part-2' }, { title: 'Несколько нейронов', from: 'neuron-batch' }],
  loss: [{ title: 'MSE для чисел', from: 'loss-mse-controls' }, { title: 'BCE для «да или нет»', from: 'loss-part-2' }],
  backprop: [{ title: 'Два пути', from: 'backprop-walkthrough' }, { title: 'Проверка', from: 'backprop-check' }],
};

/** The chapters of #network in reading order. The first place is the topic that the address of the chapter names. */
export const networkChapters = [
  { title: 'XOR по шагам', heading: 'network-xor', places: ['unit.network.xor'] },
  { title: 'Граница на своих данных', heading: 'boundary-example', places: ['unit.network.boundary', 'unit.network.split', 'boundary-experiment'] },
  { title: 'Что видит скрытый слой', heading: 'network-hidden-layer', places: ['unit.network.representations', 'network-representations'] },
  { title: 'Честная проверка', heading: 'network-final-check', places: ['unit.network.diagnostics', 'boundary-lesson-diagnostics', 'boundary-final-evaluation'] },
];
export const networkChapter = (topicOrAnchor: string) => networkChapters.findIndex(({ heading, places }) => heading === topicOrAnchor || places.includes(topicOrAnchor));

/** The name of a place: the lesson, and its part where the part has a name of its own. */
export function placeTitle(lessonId: string, topicId?: string | null): string {
  const index = topicChapter(lessonId, topicId ?? null);
  const part = lessonId === 'network' ? networkChapters[networkChapter(chapterTopic(lessonId, index) ?? '')] : lessonParts[lessonId]?.[index];
  return part ? `${lessonTitle(lessonId).split(':')[0]} — ${part.title}` : lessonTitle(lessonId);
}

export function openExplanation(event: { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; currentTarget: HTMLAnchorElement; preventDefault: () => void }) {
  if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  const hash = event.currentTarget.hash;
  if (window.location.hash === hash) window.dispatchEvent(new HashChangeEvent('hashchange'));
  else window.location.hash = hash;
}
