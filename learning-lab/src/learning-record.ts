import type { StorageLike } from './practice/local-progress.ts';

/** `correct: null` is the answer «Пока не знаю». */
export type LearningAnswer = { correct: boolean | null; at: number };
export type LearningItem = {
  /** The `questionHash` that the answers belong to. */
  text: string;
  /** `first` never changes. Without an answer both are absent: the item then holds only opened help or a reminder. */
  first?: LearningAnswer;
  last?: LearningAnswer;
  /** How many times help was opened, before or after the answers. */
  help: number;
  /** The reminder is due from this time on. */
  later?: number;
  /** Whole days from the first answer to the last one. Absent after a single answer. */
  afterDays?: number;
};
export type LearningRecord = { version: 1; items: Record<string, LearningItem> };
type Step = { key: string; itemId: string; text: string; change: (item: LearningItem) => void };

const day = 86_400_000;
// The owner rule of practiceStorageKey: an account never reads the guest record.
const storageKey = (ownerId?: string) => `rustml-learning:v1:${ownerId ? JSON.stringify([ownerId]) : 'guest'}`;
const isObject = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
const isCount = (value: unknown) => Number.isSafeInteger(value) && (value as number) >= 0;
const isAnswer = (value: unknown) => isObject(value) && (value.correct === null || typeof value.correct === 'boolean') && Number.isFinite(value.at);
const isItem = (value: unknown) => isObject(value) && typeof value.text === 'string' && isCount(value.help)
  && (value.first === undefined ? value.last === undefined : isAnswer(value.first) && isAnswer(value.last))
  && (value.later === undefined || Number.isFinite(value.later)) && (value.afterDays === undefined || isCount(value.afterDays));
const isRecord = (value: unknown): value is LearningRecord => isObject(value) && value.version === 1 && isObject(value.items) && Object.values(value.items).every(isItem);

/** A short name of one version of a question: FNV-1a over the question and its options. It has 32 bits, so two versions almost never share a name. */
export function questionHash(question: string, options: readonly string[]): string {
  let hash = 0x811c9dc5;
  for (const symbol of JSON.stringify([question, ...options])) hash = Math.imul(hash ^ symbol.codePointAt(0)!, 0x01000193);
  return (hash >>> 0).toString(36);
}

export function decodeLearning(raw: string | null): { status: 'ok' | 'empty' | 'unreadable'; record: LearningRecord } {
  const record: LearningRecord = { version: 1, items: {} };
  if (raw === null) return { status: 'empty', record };
  try {
    const value: unknown = JSON.parse(raw);
    if (isRecord(value)) return { status: 'ok', record: value };
  } catch { /* The same answer as for a wrong shape. */ }
  return { status: 'unreadable', record };
}

/** The item of exactly this question text. The item of another text waits under `itemId@text`; a reminder belongs to the card and stays with `itemId`. */
function itemOf({ items }: LearningRecord, itemId: string, text: string): LearningItem {
  const current = items[itemId], kept = `${itemId}@${text}`;
  if (current?.text === text) return current;
  const item = items[kept] ?? { text, help: 0 };
  delete items[kept];
  if (current) {
    if (current.later !== undefined) item.later = current.later;
    delete current.later;
    items[`${itemId}@${current.text}`] = current;
  }
  return items[itemId] = item;
}

/** Steps that the browser did not store. They count until the tab closes, so a second answer is not shown as the first one when storage is blocked. */
const unsaved = new WeakMap<object, Step[]>();

export function readLearning(storage: Pick<Storage, 'getItem'>, ownerId?: string): { status: 'ok' | 'empty' | 'unreadable' | 'failed'; record: LearningRecord } {
  const key = storageKey(ownerId);
  let raw: string | null = null, failed = false;
  try { raw = storage.getItem(key); } catch { failed = true; }
  const { status, record } = decodeLearning(raw);
  for (const step of unsaved.get(storage) ?? []) if (step.key === key) step.change(itemOf(record, step.itemId, step.text));
  return { status: failed ? 'failed' : status, record };
}

/** Pass `browserStorage`: reading `window.localStorage` itself may throw. A value that cannot be read is never overwritten. */
function write(storage: StorageLike, ownerId: string | undefined, itemId: string, text: string, change: Step['change']): { status: 'ok' | 'unreadable' | 'failed'; record: LearningRecord } {
  const key = storageKey(ownerId), steps = [...unsaved.get(storage) ?? [], { key, itemId, text, change }];
  unsaved.set(storage, steps);
  const { status, record } = readLearning(storage, ownerId);
  if (status === 'unreadable' || status === 'failed') return { status, record };
  try { storage.setItem(key, JSON.stringify(record)); } catch { return { status: 'failed', record }; }
  unsaved.set(storage, steps.filter(step => step.key !== key));
  return { status: 'ok', record };
}

/** `text` is the `questionHash` of the question on the screen. An answer closes a reminder that is already due. */
export function recordAnswer(storage: StorageLike, ownerId: string | undefined, itemId: string, text: string, correct: boolean | null) {
  const answer = { correct, at: Date.now() };
  return write(storage, ownerId, itemId, text, item => {
    // The computer clock may go back; a negative number of days would make the record unreadable.
    if (item.first) item.afterDays = Math.max(0, Math.floor((answer.at - item.first.at) / day));
    else item.first = answer;
    item.last = answer;
    if (item.later !== undefined && item.later <= answer.at) delete item.later;
  });
}

export const recordHelp = (storage: StorageLike, ownerId: string | undefined, itemId: string, text: string) =>
  write(storage, ownerId, itemId, text, item => { item.help++; });

/** `at` is the time from which `dueItems` returns the item. */
export const remindLater = (storage: StorageLike, ownerId: string | undefined, itemId: string, text: string, at: number) =>
  write(storage, ownerId, itemId, text, item => { item.later = at; });

/** The ids whose reminder is due, the earliest first. */
export const dueItems = ({ items }: LearningRecord, now: number): string[] =>
  Object.entries(items).flatMap(([id, { later }]) => later !== undefined && later <= now ? [{ id, later }] : [])
    .sort((a, b) => a.later - b.later).map(({ id }) => id);
