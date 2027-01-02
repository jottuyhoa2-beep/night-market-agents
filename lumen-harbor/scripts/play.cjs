const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  const logs = [];
  p.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') logs.push(m.text()); });
  await p.goto('http://localhost:4173/');
  await p.waitForTimeout(1500);
  await p.click('#btn-play');
  await p.waitForTimeout(500);
  await p.click('#chapter-card');
  await p.waitForTimeout(2500); // camera settles
  // project cell (2,2) to screen and click it
  const pt = await p.evaluate(() => {
    const lh = window.__lh; return lh.cellScreen(2, 2);
  });
  await p.mouse.move(pt.x, pt.y);
  await p.waitForTimeout(300);
  await p.screenshot({ path: '/tmp/claude-0/shots/p-hover.png' });
  await p.mouse.click(pt.x, pt.y);
  await p.waitForTimeout(600);
  const st = await p.evaluate(() => ({ mode: window.__lh.mode, placed: [...window.__lh.state.placed] }));
  console.log('after click', JSON.stringify(st));
  await p.waitForTimeout(2500);
  await p.screenshot({ path: '/tmp/claude-0/shots/p-after.png' });
  // endless
  await p.evaluate(() => window.__lh.act('menu'));
  await p.waitForTimeout(300);
  await p.click('.x');
  await p.waitForTimeout(300);
  const t0 = Date.now();
  await p.click('#btn-endless');
  await p.waitForFunction(() => window.__lh.mode === 'play' && window.__lh.current.endless, null, { timeout: 30000 });
  console.log('endless generated in', Date.now() - t0, 'ms');
  await p.waitForTimeout(2000);
  await p.screenshot({ path: '/tmp/claude-0/shots/p-endless.png' });
  // fps estimate
  const fps = await p.evaluate(() => new Promise((r) => { let n = 0; const s = performance.now(); const f = () => { n++; if (performance.now() - s < 3000) requestAnimationFrame(f); else r(n / 3); }; f(); }));
  console.log('fps (swiftshader)', fps.toFixed(1));
  console.log(logs.join('\n') || 'no errors');
  await b.close();
})();
