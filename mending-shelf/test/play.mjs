// Plays the whole game with real taps and drags: node test/play.mjs [desktop|phone] [en|vi] [level]
import { createRequire } from 'node:module'; import fs from 'node:fs'; import { CHAPTERS } from '../src/story.js';
const { chromium } = createRequire('/opt/node-tools/')('playwright');
const phone = process.argv[2] === 'phone', vi = process.argv[3] === 'vi', dir = `shots/${phone ? 'phone' : 'desktop'}${vi ? '-vi' : ''}`; const only = (process.argv[4] || 1) - 1; fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 720 }, hasTouch: phone, locale: vi ? 'vi-VN' : 'en-US' })).newPage();
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await p.goto('file://' + process.cwd() + '/dist/index.html?fast&level=' + (only + 1)); let n = 0; const shot = (k) => p.screenshot({ path: `${dir}/${String(++n).padStart(2, '0')}-${k}.png` });
const st = () => p.evaluate(() => __shelf.state()), settle = (ms = 900) => p.waitForTimeout(ms * 0.3);
await settle(1500); await shot('intro'); await p.click('#start'); await settle(1500); await shot('note'); await p.click('#ok'); await settle(1500); await shot('bench');
async function pick(id) { const [x, y] = await p.evaluate((i) => __shelf.at(i), id); await p.mouse.click(x, y); await settle(900); const s = await st(); if (s.held !== id) throw Error(`tapped ${id}, got ${s.held}`); }
async function marks(id) { for (let k = 0; k < 12; k++) { if ((await p.evaluate(() => __shelf.marks())).every((x) => x.found)) return; const y = phone ? 330 : 260, c = phone ? 195 : 640; await p.mouse.move(c - 60, y); await p.mouse.down(); await p.mouse.move(c, y, { steps: 3 }); await p.mouse.move(c + 65, y, { steps: 3 }); await p.mouse.up(); await settle(700); } throw Error('marks not reachable on ' + id); }
for (let c = only; c < (process.argv[4] ? only + 1 : CHAPTERS.length); c++) {
  const ch = CHAPTERS[c], sets = [...new Set(ch.parts.map((x) => x.set))]; if (c > only) { await shot('note' + c); await p.click('#ok'); await settle(1500); await shot('bench' + c); }
  for (const x of ch.parts) { await pick(x.id); await marks(x.id); if (['fa', 'd2', 'h2', 'g3'].includes(x.id)) await shot('held-' + x.id); await p.click('#bk'); await settle(600); }
  const fitAll = async (ids) => { for (const id of ids) { await pick(id); await p.click('#ft'); await settle(700); } };
  const wrong = ch.slots.map((s, i) => ch.parts.find((x) => x.slot === s && x.set === (i ? 1 : 0))); await fitAll(wrong.map((x) => x.id)); await p.click('#ring'); await settle(1700); await shot('wrong' + c);
  if (await p.evaluate(() => Object.keys(__shelf.slots()).length) !== ch.slots.length - 1) throw Error('the wrong piece should fall off');
  for (const s of sets) { const now = await p.evaluate(() => __shelf.slots()); await fitAll(ch.parts.filter((x) => x.set === s).map((x) => x.id).filter((id) => !Object.values(now).includes(id))); await p.click('#ring'); await settle(1800); await shot(`true${c}-${s}`); for (let k = 0; k < 60; k++) { await settle(300); const q = await st(); if (!q.busy && (q.done.includes(s) || q.ch > c || q.finale)) break; } await settle(1000); }
}
if (process.argv[4] && only < 2) { console.log('level', only + 1, 'ok', errs); await b.close(); process.exit(errs.length ? 1 : 0); }
await shot('finale-note'); await p.click('#ok'); await settle(); await shot('finale'); await p.click('#fin [data-i="1"]'); await settle(1500); await shot('end');
const s = await st(); console.log(JSON.stringify(s), 'errors:', errs); await p.click('#again'); await settle(); if ((await st()).ch !== 0) throw Error('restart'); await b.close(); if (errs.length || s.found !== CHAPTERS.slice(only).flatMap((c) => c.parts).reduce((a, x) => a + x.marks.length, 0)) process.exitCode = 1;
