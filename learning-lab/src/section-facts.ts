import { readFirstSteps } from './firstStepsRecord.ts';
import { lessonRoute } from './lesson-routing.ts';
import { missionTitles } from './lessonList.ts';
import { browserStorage, hasStoredPractice } from './practice/local-progress.ts';
import { practiceChapterIds } from './practice/placement.ts';

const openedKey = 'rustml-opened-v1';
/** `browserStorage` that can also list its keys. Reading `window.localStorage` itself may throw, so it is read inside each call. */
export const factStorage = { ...browserStorage, key: (index: number) => window.localStorage.key(index), get length() { return window.localStorage.length; } };

function openedIds(storage: Pick<Storage, 'getItem'> | undefined): unknown[] {
  try {
    const ids: unknown = JSON.parse(storage?.getItem(openedKey) ?? '[]');
    return Array.isArray(ids) ? ids : [];
  } catch { return []; }
}

export function rememberOpened(storage: Pick<Storage, 'getItem' | 'setItem'> | undefined, id: string): void {
  const ids = openedIds(storage);
  if (ids.includes(id)) return;
  try { storage?.setItem(openedKey, JSON.stringify([...ids, id])); } catch { /* Without storage the lesson works; only its mark is lost. */ }
}

/** Each record counts for one chapter: its key also matches a shorter chapter id, such as `cnn` for a record of `cnn-training`. */
function startedChapters(storage: Pick<Storage, 'length' | 'key'>, chapters: string[], ownerId?: string): number {
  const started = new Set<string>();
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i), found = chapters.filter(chapter => hasStoredPractice({ length: 1, key: () => key }, chapter, ownerId));
    if (found.length) started.add(found.reduce((a, b) => b.length > a.length ? b : a));
  }
  return started.size;
}

/** The facts as one line. «открыт» stands alone or not at all: every other fact says more. */
export const factLine = (id: string, last: string | null, ownerId?: string) => sectionFacts(factStorage, id, last, ownerId).filter((fact, _, all) => fact !== 'открыт' || all.length === 1).join(' · ');

/** All true facts about the reader's work in a section, in a fixed order. `last` is the result of lastPlace.
 *  Pass `factStorage`: `browserStorage` cannot list the keys of the practice records. */
export function sectionFacts(storage: Pick<Storage, 'getItem' | 'length' | 'key'> | undefined, id: string, last: string | null, ownerId?: string): string[] {
  if (!storage) return [];
  const facts: string[] = [], chapters = practiceChapterIds[id] ?? [];
  if (last && lessonRoute(last).lessonId === id) facts.push('вы остановились здесь');
  if (openedIds(storage).includes(id)) facts.push('открыт');
  if (id === 'start') {
    const { missions } = readFirstSteps(storage).record, all = Object.keys(missionTitles);
    const solved = all.filter(mission => Object.values(missions[mission]?.instances ?? {}).some(item => item.result)).length;
    if (solved) facts.push(`решено ${solved} из ${all.length}`);
  }
  try {
    const started = startedChapters(storage, chapters, ownerId);
    if (started) facts.push(`практика начата: ${started} из ${chapters.length} тем`);
  } catch { /* Storage that refuses to list its keys gives no fact. */ }
  return facts;
}
