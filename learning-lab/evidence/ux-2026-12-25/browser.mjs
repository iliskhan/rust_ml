// Drives a private headless browser over the DevTools protocol. No dependencies.
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
const EXE = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(existsSync);
export const BASE = 'http://127.0.0.1:5197/';
export const sleep = ms => new Promise(r => setTimeout(r, ms));
/** open({ width, height, mobile, reducedMotion, dark, base }) → page */
export async function open({ width = 1280, height = 900, mobile = width < 768, reducedMotion = false, dark = false, base = BASE } = {}) {
  const profile = mkdtempSync(join(tmpdir(), 'ux-'));
  const child = spawn(EXE, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--mute-audio', '--hide-scrollbars', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
  const portFile = join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 100 && !existsSync(portFile); i++) await sleep(100);
  await sleep(200);
  const port = readFileSync(portFile, 'utf8').split('\n')[0];
  const target = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page');
  const ws = new WebSocket(target.webSocketDebuggerUrl); await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let id = 0; const waiting = new Map(), errors = [];
  ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); m.error ? w.no(new Error(m.error.message)) : w.ok(m.result); } else if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); };
  const send = (method, params = {}) => new Promise((ok, no) => { waiting.set(++id, { ok, no }); ws.send(JSON.stringify({ id, method, params })); });
  await send('Page.enable'); await send('Runtime.enable'); await send('Accessibility.enable');
  const size = (w, h, m = w < 768) => send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: m });
  await size(width, height, mobile);
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: reducedMotion ? 'reduce' : 'no-preference' }, { name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }] });
  const evaluate = async code => { const r = await send('Runtime.evaluate', { expression: `(async()=>{${/\breturn\b/.test(code) ? code : `return (${code})`}})()`, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; };
  const capture = async (file, clip) => { mkdirSync(dirname(file), { recursive: true }); const { data } = await send('Page.captureScreenshot', { format: file.endsWith('.png') ? 'png' : 'jpeg', ...(file.endsWith('.png') ? {} : { quality: 72 }), ...(clip ? { clip: { ...clip, scale: 1 }, captureBeyondViewport: true } : {}) }); writeFileSync(file, Buffer.from(data, 'base64')); return file; };
  const page = {
    errors, send, eval: evaluate, resize: size,
    /** hash like '#neuron' or '#neuron?topic=…'. Fresh load. */
    async goto(hash = '') { await send('Page.navigate', { url: 'about:blank' }); await send('Page.navigate', { url: base + hash }); await sleep(1500); await page.settle(); },
    /** Scrolls the page once so that lazy blocks (practice, films) load, then returns to the top. */
    async settle() { await evaluate(`const s=ms=>new Promise(r=>setTimeout(r,ms)); for(let y=0;y<document.documentElement.scrollHeight&&y<60000;y+=innerHeight*0.9){scrollTo(0,y);await s(60)} await s(400); scrollTo(0,0); await s(150); return 1`); },
    /** The visible viewport. */
    shot: file => capture(file),
    /** The whole page in slices: name-01.jpg, name-02.jpg … Returns the files. */
    async shots(name, { slice = 1500, max = 12 } = {}) { const [w, h] = await evaluate('[document.documentElement.clientWidth, document.documentElement.scrollHeight]'); const files = []; for (let i = 0; i * slice < h && i < max; i++) files.push(await capture(`${name}-${String(i + 1).padStart(2, '0')}.jpg`, { x: 0, y: i * slice, width: w, height: Math.min(slice, h - i * slice) })); if (h > max * slice) console.log(`(page is ${h}px, only ${max * slice}px captured)`); return files; },
    /** Clicks the first visible button, link or summary whose text starts with (or matches) `label`. */
    async click(label) { const re = label instanceof RegExp ? label.toString() : `/^${label.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&')}/`; const ok = await evaluate(`const e=[...document.querySelectorAll('button,a,summary,label,[role=button]')].find(e=>e.getClientRects().length&&${re}.test(e.textContent.trim())&&!e.disabled); if(!e) return false; e.scrollIntoView({block:'center'}); e.click(); return true`); if (!ok) throw new Error(`nothing to click: ${label}`); await sleep(500); },
    /** Real keyboard key: 'Tab', 'Enter', 'Escape', 'ArrowRight', ' ' … */
    async key(key, modifiers = 0) { const codes = { Tab: 9, Enter: 13, Escape: 27, ' ': 32, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Home: 36, End: 35 }; const p = { key, code: key === ' ' ? 'Space' : key, windowsVirtualKeyCode: codes[key] ?? key.toUpperCase().charCodeAt(0), modifiers, ...(key === 'Enter' ? { text: '\r' } : key.length === 1 ? { text: key } : {}) }; await send('Input.dispatchKeyEvent', { type: 'keyDown', ...p }); await send('Input.dispatchKeyEvent', { type: 'keyUp', ...p }); await sleep(60); },
    focused: () => evaluate(`const e=document.activeElement; const r=e.getBoundingClientRect(); return e.tagName+' '+(e.getAttribute('aria-label')||e.textContent||e.value||'').trim().slice(0,80)+' @'+Math.round(r.x)+','+Math.round(r.y)+' '+Math.round(r.width)+'x'+Math.round(r.height)`),
    text: (selector = 'main') => evaluate(`document.querySelector(${JSON.stringify(selector)})?.innerText ?? document.body.innerText`),
    /** Set an input, select or textarea the way React sees it. */
    set: (selector, value) => evaluate(`const e=document.querySelector(${JSON.stringify(selector)}); const p=e.tagName==='SELECT'?HTMLSelectElement:e.tagName==='TEXTAREA'?HTMLTextAreaElement:HTMLInputElement; Object.getOwnPropertyDescriptor(p.prototype,'value').set.call(e,${JSON.stringify(String(value))}); e.dispatchEvent(new Event('input',{bubbles:true})); e.dispatchEvent(new Event('change',{bubbles:true})); return e.value`),
    async close() { try { await Promise.race([send('Browser.close'), sleep(1500)]); } catch {} try { child.kill(); } catch {} await sleep(300); try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch {} },
  };
  return page;
}
