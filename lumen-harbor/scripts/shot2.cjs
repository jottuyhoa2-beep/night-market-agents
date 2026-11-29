const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const logs = [];
  p.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') logs.push(m.text()); });
  await p.goto('http://localhost:4173/');
  await p.waitForTimeout(2500);
  await p.screenshot({ path: '/tmp/claude-0/shots/t-title.png' });
  const ids = process.argv.slice(2);
  for (const id of ids) {
    await p.evaluate((id) => { const l = window.__lh.ALL.find((x) => x.id === id); window.__lh.startLevel(l); document.querySelector('#chapter-card').click(); }, id);
    await p.waitForTimeout(1800);
    await p.screenshot({ path: `/tmp/claude-0/shots/l${id}.png` });
    await p.evaluate(() => { const s = window.__lh.solutionOf(); window.__lh.applyState({ placed: new Map(s.placed), rotors: new Map(s.rotors) }); });
    await p.waitForTimeout(400);
    await p.screenshot({ path: `/tmp/claude-0/shots/l${id}-solved.png` });
    await p.evaluate(() => document.querySelector('#btn-stay').click());
  }
  console.log(logs.join('\n') || 'no errors');
  await b.close();
})();
