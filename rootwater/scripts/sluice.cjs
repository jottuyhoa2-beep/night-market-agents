const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 1366, height: 768 } });
  const logs = []; p.on('pageerror', (e) => logs.push(e.message));
  await p.goto('http://localhost:4174/'); await p.waitForTimeout(2000);
  await p.click('#btn-start'); await p.waitForTimeout(1200);
  const r = await p.evaluate(() => { const r = window.__rw, g = r.g; g.money = 500; g.season = 14; g.forecast = null;
    r.setTool('sluice'); r.place({ x: g.river, z: 4 });
    r.setTool('mixed'); r.place({ x: g.river + 1, z: 2 }); r.place({ x: g.river - 1, z: 3 });
    return { k1: g.cells[4 * 12 + g.river].k, money: g.money }; });
  await p.evaluate(() => { const r = window.__rw; r.g.season = 14; }); 
  console.log(JSON.stringify(r));
  await p.keyboard.press('f'); await p.waitForTimeout(800);
  await p.screenshot({ path: '/tmp/claude-0/shots/s3/sluice.png' });
  console.log(logs.join('\n') || 'no errors'); await b.close();
})();
