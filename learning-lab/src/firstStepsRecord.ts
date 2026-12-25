import type { InstanceId, MissionId } from './firstStepsMath.ts';
import { browserStorage, type StorageLike } from './practice/local-progress.ts';

const key = 'rustml-first-steps-v1';
export type Result = 'hinted' | 'corrected' | 'alone';
/** `at` is the time of the result; without a result it is the time of the last event. */
export type Instance = { contentVersion: 1; hints: number; attempts: number; shown: boolean; result: Result | null; at: number };
export type Mission = { openedAt: number; instances: Partial<Record<InstanceId, Instance>> };
export type FirstStepsRecord = { version: 1; missions: Record<string, Mission> };
export type MissionEvent = 'open' | 'hint' | 'show' | 'wrong' | 'right';
type Step = { id: MissionId; instance: InstanceId | null; event: MissionEvent; at: number };

const isObject = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value);
const isCount = (value: unknown) => Number.isSafeInteger(value) && (value as number) >= 0;
const isInstance = (value: unknown) => isObject(value) && value.contentVersion === 1 && isCount(value.hints) && isCount(value.attempts)
  && typeof value.shown === 'boolean' && [null, 'hinted', 'corrected', 'alone'].includes(value.result as Result | null) && Number.isFinite(value.at);
const isMission = (value: unknown) => isObject(value) && Number.isFinite(value.openedAt) && isObject(value.instances)
  && Object.entries(value.instances).every(([id, item]) => (id === 'A' || id === 'B') && isInstance(item));
const isRecord = (value: unknown): value is FirstStepsRecord => isObject(value) && value.version === 1 && isObject(value.missions) && Object.values(value.missions).every(isMission);

export function decode(raw: string | null): { status: 'ok' | 'empty' | 'unreadable'; record: FirstStepsRecord } {
  const record: FirstStepsRecord = { version: 1, missions: {} };
  if (raw === null) return { status: 'empty', record };
  try {
    const value: unknown = JSON.parse(raw);
    if (isRecord(value)) return { status: 'ok', record: value };
  } catch { /* The same answer as for a wrong shape. */ }
  return { status: 'unreadable', record };
}

function apply(record: FirstStepsRecord, { id, instance, event, at }: Step) {
  const mission = record.missions[id] ??= { openedAt: at, instances: {} };
  if (event === 'open' || !instance) return;
  const item = mission.instances[instance] ??= { contentVersion: 1, hints: 0, attempts: 0, shown: false, result: null, at };
  if (item.result === null) item.at = at;
  if (event === 'hint') item.hints++;
  else if (event === 'show') item.shown = true;
  else {
    item.attempts++;
    if (event === 'right' && item.result === null && !item.shown) item.result = item.hints > 0 ? 'hinted' : item.attempts > 1 ? 'corrected' : 'alone';
  }
}

/** Events that the browser did not store. They count until the page is reloaded or closed, so a hint is not forgotten when storage is blocked. */
const unsaved = new WeakMap<object, Step[]>();

export function readFirstSteps(storage: Pick<Storage, 'getItem'> = browserStorage): { status: 'ok' | 'empty' | 'unreadable' | 'failed'; record: FirstStepsRecord } {
  let raw: string | null = null, failed = false;
  try { raw = storage.getItem(key); } catch { failed = true; }
  const { status, record } = decode(raw);
  for (const step of unsaved.get(storage) ?? []) apply(record, step);
  return { status: failed ? 'failed' : status, record };
}

/** Pass `browserStorage`: reading `window.localStorage` itself may throw. A value that cannot be read is never overwritten. */
export function writeMission(storage: StorageLike, id: MissionId, instance: InstanceId | null, event: MissionEvent): { status: 'ok' | 'unreadable' | 'failed'; record: FirstStepsRecord } {
  unsaved.set(storage, [...unsaved.get(storage) ?? [], { id, instance, event, at: Date.now() }]);
  const { status, record } = readFirstSteps(storage);
  if (status === 'unreadable' || status === 'failed') return { status, record };
  try { storage.setItem(key, JSON.stringify(record)); } catch { return { status: 'failed', record }; }
  unsaved.delete(storage);
  return { status: 'ok', record };
}

const labels: [Result, string][] = [['alone', 'решено самостоятельно'], ['corrected', 'решено после исправления'], ['hinted', 'решено с подсказкой']];
/** The best result over both cases. An opened hint or a shown solution is not a result. */
export function missionLabel(entry: Mission | undefined): string {
  if (!entry) return 'не открыта';
  const results = Object.values(entry.instances).map(item => item.result);
  return labels.find(([result]) => results.includes(result))?.[1] ?? 'открыта';
}
