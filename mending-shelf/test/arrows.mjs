// A first-time player who only does what the arrow says: node test/arrows.mjs [phone|desktop] [level]
import { createRequire } from 'node:module'; import fs from 'node:fs';
const { chromium } = createRequire('/opt/node-tools/')('playwright'); const phone = process.argv[2] === 'phone', lv = (process.argv[3] || 1) - 1, dir = `shots/arrows${phone ? '-phone' : ''}-${lv + 1}`; fs.mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: phone ? { width: 390, height: 844 } : { width: 1280, height: 720 }, locale: 'vi-VN' }); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto('file://' + process.cwd() + '/dist/index.html?fast&level=' + (process.argv[3] || 1)); await p.click('#start'); let n = 0, steps = 0; const st = () => p.evaluate(() => __shelf.state());
while ((await st()).ch <= lv && !(await st()).finale && steps++ < 260) { if (await p.isVisible('#sheet')) { await p.screenshot({ path: `${dir}/rule${(await st()).ch}.png` }); await p.click('#ok'); await p.waitForTimeout(500); continue; }
  let g = await p.evaluate(() => __shelf.guide()); if (!g) { if (await p.isVisible('#hint')) await p.click('#hint', { timeout: 1500 }).catch(() => {}); else await p.waitForTimeout(250); continue; }
  if (steps % 20 === 0) console.log(steps, g, JSON.stringify(await st()));
  if (n < 9) { await p.waitForTimeout(250); await p.screenshot({ path: `${dir}/${String(++n).padStart(2, '0')}.png` }); }
  if (g === 'turn') { const y = phone ? 330 : 260, c = phone ? 195 : 640; await p.mouse.move(c - 50, y); await p.mouse.down(); await p.mouse.move(c + 50, y, { steps: 4 }); await p.mouse.up(); } else if (g[0] === '#') await p.click(g); else { const [x, y] = await p.evaluate((i) => __shelf.at(i), g); await p.mouse.click(x, y); } await p.waitForTimeout(260); }
const s = await st(); console.log(JSON.stringify(s), 'steps', steps, 'errors', errs); await b.close(); if ((s.ch <= lv && !s.finale) || errs.length) process.exitCode = 1;
