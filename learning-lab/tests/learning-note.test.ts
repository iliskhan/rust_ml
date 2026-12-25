import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createElement as h } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { questionHash, recordAnswer, remindLater } from '../src/learning-record.ts';
import { refreshCards } from '../src/refreshCardList.ts';

const load = async (check: (module: (path: string) => Promise<Record<string, any>>) => Promise<void>) => {
  const server = await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), configFile: false, logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, watch: null, hmr: false } });
  try { await check(path => server.ssrLoadModule(path)); } finally { await server.close(); }
};
const storage = () => { const items = new Map<string, string>(); return { getItem: (key: string) => items.get(key) ?? null, setItem: (key: string, value: string) => { items.set(key, value); } }; };

test('the note keeps a first wrong answer after a later right one and says plainly what was not stored', () => load(async module => {
  const { LearningNote } = await module('/src/LearningNote.tsx');
  const note = (saved: unknown) => renderToStaticMarkup(h(LearningNote, { saved, itemId: 'q' })).replace(/<[^>]+>/g, '');
  const local = storage(), first = recordAnswer(local, undefined, 'q', 't', false);
  assert.match(note(first), /^Ваша запись в этом браузере\. Первый ответ, \d+ [а-я]+ \d{4} г\.: неверно\.$/);
  assert.match(note(recordAnswer(local, undefined, 'q', 't', true)), /Первый ответ, [^:]+: неверно\. Последний ответ, меньше чем через сутки: верно\.$/);

  const at = Date.now() - 3.5 * 86_400_000;
  local.setItem('rustml-learning:v1:guest', JSON.stringify({ version: 1, items: { q: { text: 't', first: { correct: null, at }, last: { correct: null, at }, help: 0 } } }));
  assert.match(note(recordAnswer(local, undefined, 'q', 't', true)), /: «Пока не знаю»\. Последний ответ, через 3 дня: верно\.$/);

  const refused = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
  assert.match(note(recordAnswer(refused, undefined, 'q', 't', false)), /^Браузер не разрешил сохранить новую запись\. Она пропадёт, когда вы обновите или закроете страницу\. Первый ответ, /);
  const damaged = storage(); damaged.setItem('rustml-learning:v1:guest', '{');
  assert.equal(note(recordAnswer(damaged, undefined, 'q', 't', false)), 'Запись о занятиях не читается. Она оставлена без изменений.');
  assert.equal(damaged.getItem('rustml-learning:v1:guest'), '{');
}));

test('cards with a due reminder stand first, the earliest on top, and the page works without storage', () => load(async module => {
  const { RefreshCards } = await module('/src/RefreshCards.tsx');
  const original = globalThis.window, ids = refreshCards.map(card => card.id);
  const page = (localStorage?: ReturnType<typeof storage>) => {
    globalThis.window = { ...(localStorage ? { localStorage } : {}) } as unknown as Window & typeof globalThis;
    const html = renderToStaticMarkup(h(RefreshCards));
    return [...html.matchAll(/<h2>(.*?)<\/h2>|<summary>(.*?)<\/summary>/g)].map(([, heading, title]) => heading ?? refreshCards.find(card => card.title === title)!.id);
  };
  try {
    assert.deepEqual(page(), ids, 'no storage');
    const local = storage(), now = Date.now();
    const remind = (id: string, at: number) => { const card = refreshCards.find(item => item.id === id); remindLater(local, undefined, id, card ? questionHash(card.question, card.options.map(option => option.text)) : 't', at); };
    remind('mse', now - 1000); remind('softmax', now - 2000); remind('neuron', now + 60_000); remind('check.gradient.1.v1', now - 3000);
    const due = ['softmax', 'mse'];
    assert.deepEqual(page(local), ['Вы просили напомнить', ...due, 'Остальные карточки', ...ids.filter(id => !due.includes(id))]);
    ids.forEach((id, i) => remind(id, now - 100 + i));
    assert.deepEqual(page(local), ['Вы просили напомнить', ...ids], 'no heading above an empty list');
  } finally { globalThis.window = original; }
}));
