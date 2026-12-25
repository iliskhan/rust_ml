// Saves the first screen and the Tab path of the states that measure.mjs does not cover.
// node evidence/ux-2026-12-25/states.mjs <base url> <output folder>
import { mkdirSync, writeFileSync } from 'node:fs';
import { open } from './browser.mjs';
const [base, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const scrollTo = (page, selector) => page.eval(`document.querySelector(${JSON.stringify(selector)})?.scrollIntoView({ block: 'start' }) ?? 1`);
const states = {
  'neuron-practice': async p => { await p.goto('#neuron'); await p.eval(`[...document.querySelectorAll('main button')].find(b => b.textContent.trim() === 'Открыть практику')?.click() ?? 1`); await scrollTo(p, '[class*=practice-panel],.practice-shell,.practice'); },
  'neuron-film-question': async p => {
    await p.goto('#neuron');
    await p.eval(`const v = document.querySelector('main video'); v.scrollIntoView({ block: 'center' }); v.muted = true; await v.play(); const end = Date.now() + 25000; while (!v.paused && Date.now() < end) await new Promise(r => setTimeout(r, 200)); return v.currentTime`);
  },
  practice: p => p.goto('#practice'), network: p => p.goto('#network'), vae: p => p.goto('#vae'),
  'neuron-storage-blocked': async p => {
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('blocked', 'SecurityError'); } })` });
    await p.goto('#neuron');
  },
};
const result = {};
await Promise.all([[1280, 900], [390, 844]].flatMap(([width, height]) => Object.entries(states).map(async ([name, prepare]) => {
  const p = await open({ width, height, base }), key = `${name}-${width}`;
  try {
    await prepare(p); await p.shot(`${out}/${key}.jpg`);
    const tab = []; for (let i = 0; i < 15; i++) { await p.key('Tab'); tab.push(await p.focused()); }
    result[key] = { video: await p.eval(`const v = document.querySelector('main video'); return v ? { paused: v.paused, time: +v.currentTime.toFixed(1), ready: v.readyState } : null`), errors: p.errors.slice(0, 3), tab };
  } catch (e) { result[key] = { failed: String(e).slice(0, 300) }; } finally { await p.close(); }
})));
writeFileSync(`${out}/states.json`, JSON.stringify(Object.fromEntries(Object.entries(result).sort()), null, 1) + '\n');
for (const [k, v] of Object.entries(result)) console.log(k, v.failed ?? JSON.stringify(v.video), v.errors?.length ? v.errors : '');
