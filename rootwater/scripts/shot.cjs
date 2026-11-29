const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  const logs = [];
  p.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(m.type() + ' ' + m.text()); });
  await p.goto('http://localhost:4174/');
  await p.waitForTimeout(3000);
  await p.screenshot({ path: '/tmp/claude-0/shots/rw-title.png' });
  await p.click('#btn-start');
  await p.waitForTimeout(2500);
  await p.screenshot({ path: '/tmp/claude-0/shots/rw-play.png' });
  console.log(logs.slice(0, 15).join('\n') || 'no errors');
  await b.close();
})();
