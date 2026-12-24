// Measures page length, text sizes and controls of every section.
// node evidence/ux-2026-12-25/measure.mjs <base url> <output folder> [widths] [routes] [shots]
import { mkdirSync, writeFileSync } from 'node:fs';
import { open } from './browser.mjs';
const [base, out, w = '1280,390', r = 'map,curriculum,practice,neuron,loss,backprop,optimizers,network,architectures,word2vec,transformer,advanced,frontiers,vae,gan,diffusion,gnn,rl,sources', shots = 'map,curriculum,neuron,network,practice'] = process.argv.slice(2);
const widths = w.split(',').map(Number), routes = r.split(','), rows = [];
mkdirSync(out, { recursive: true });
const METRICS = `
const vis = e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
const main = document.querySelector('main');
const H = document.documentElement.scrollHeight, vh = innerHeight;
const sizes = {}, colors = {};
const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
let chars = 0, small = 0;
while (walker.nextNode()) { const t = walker.currentNode; const n = t.nodeValue.trim().length; if (!n) continue; const p = t.parentElement; if (!vis(p)) continue; const cs = getComputedStyle(p); const fs = Math.round(parseFloat(cs.fontSize) * 10) / 10; sizes[fs] = (sizes[fs] || 0) + n; colors[cs.color] = (colors[cs.color] || 0) + n; chars += n; if (fs < 14) small += n; }
const heads = [...main.querySelectorAll('h1,h2,h3,h4,h5')].filter(vis).map(h => h.tagName + ':' + Math.round(parseFloat(getComputedStyle(h).fontSize)));
const hc = {}; heads.forEach(h => hc[h] = (hc[h] || 0) + 1);
const ps = [...main.querySelectorAll('p')].filter(vis).filter(p => p.innerText.length > 200);
const cpl = ps.map(p => { const cs = getComputedStyle(p); return Math.round(p.getBoundingClientRect().width / (parseFloat(cs.fontSize) * 0.5)); }).sort((a, b) => a - b);
const controls = [...main.querySelectorAll('button,a[href],input,select,textarea,summary')].filter(vis);
const firstVp = controls.filter(e => { const r = e.getBoundingClientRect(); return r.top < vh && r.bottom > 0; }).length;
const smallTargets = controls.filter(e => { const r = e.getBoundingClientRect(); return r.height < 40 && !(e.tagName === 'A' && getComputedStyle(e).display === 'inline'); }).length;
const overflow = document.documentElement.scrollWidth > document.documentElement.clientWidth;
const wide = [...main.querySelectorAll('*')].filter(e => vis(e) && e.getBoundingClientRect().right > innerWidth + 2 && !e.closest('.matrix-scroll,[style*=overflow]')).length;
const h1 = main.querySelector('h1').getBoundingClientRect();
const firstPanel = main.querySelector('.lesson-body:not([hidden]) > *')?.getBoundingClientRect().top + scrollY;
return { H, screens: +(H / vh).toFixed(1), chars, smallPct: Math.round(small / chars * 100), sizes, nColors: Object.keys(colors).length, hc, longP: ps.length, cplMedian: cpl[cpl.length >> 1], cplMax: cpl.at(-1), controls: controls.length, firstVp, smallTargets, overflow, wide, h1Top: Math.round(h1.top), contentTop: Math.round(firstPanel), panels: main.querySelectorAll('.lesson-body:not([hidden]) .panel').length, details: main.querySelectorAll('.lesson-body:not([hidden]) details').length, sticky: [...document.querySelectorAll('*')].filter(e => ['sticky','fixed'].includes(getComputedStyle(e).position) && vis(e)).map(e => e.className).slice(0, 8) };
`;
await Promise.all(widths.map(async w => {
  const p = await open({ width: w, height: w >= 768 ? 900 : w === 390 ? 844 : 568, base });
  try {
    for (const r of routes) {
      await p.goto('#' + r);
      rows.push({ w, r, ...await p.eval(METRICS) });
      if (shots.split(',').includes(r)) await p.shot(`${out}/${r}-${w}.jpg`);
    }
    if (p.errors.length) { console.error(w, p.errors.slice(0, 3)); process.exitCode = 1; }
  } finally { await p.close(); }
}));
rows.sort((a, b) => b.w - a.w || routes.indexOf(a.r) - routes.indexOf(b.r));
writeFileSync(`${out}/metrics.json`, '[\n' + rows.map(x => JSON.stringify(x)).join(',\n') + '\n]\n');
for (const x of rows) console.log(x.w, x.r, x.screens, 'screens', x.smallPct + '% small', x.overflow ? 'OVERFLOW' : '');
