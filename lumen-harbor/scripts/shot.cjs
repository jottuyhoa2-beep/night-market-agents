const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const logs = [];
  p.on('console', (m) => logs.push(m.type() + ': ' + m.text()));
  p.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message));
  await p.goto('http://localhost:4173/');
  await p.waitForTimeout(3000);
  await p.screenshot({ path: '/tmp/claude-0/shots/01-title.png' });
  await p.click('#btn-play');
  await p.waitForTimeout(800);
  await p.screenshot({ path: '/tmp/claude-0/shots/02-card.png' });
  await p.click('#chapter-card');
  await p.waitForTimeout(2500);
  await p.screenshot({ path: '/tmp/claude-0/shots/03-level1.png' });
  // solve level 1 using stored solution
  const ok = await p.evaluate(() => { const s = window.__lh.solutionOf(); window.__lh.applyState({ placed: new Map(s.placed), rotors: new Map(s.rotors) }); return window.__lh.mode; });
  await p.waitForTimeout(300);
  await p.screenshot({ path: '/tmp/claude-0/shots/04-solved.png' });
  await p.waitForTimeout(2500);
  await p.screenshot({ path: '/tmp/claude-0/shots/05-win.png' });
  console.log(ok, logs.join('\n'));
  await b.close();
})();
