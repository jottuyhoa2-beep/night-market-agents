const { chromium } = require('playwright');
const OUT = process.env.OUT || '/tmp/claude-0/shots';
const VW = +(process.env.VW || 1600), VH = +(process.env.VH || 900), DSF = +(process.env.DSF || 1);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: VW, height: VH }, deviceScaleFactor: DSF });
  const logs = [];
  p.on('pageerror', (e) => logs.push('PAGEERROR ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') logs.push('err ' + m.text()); });
  await p.goto('http://localhost:4174/');
  await p.waitForTimeout(2500);
  await p.click('#btn-start');
  await p.waitForTimeout(1500);
  // plant mangroves on mudflat cells by real clicks
  const cells = await p.evaluate(() => {
    const r = window.__rw, g = r.g, out = [];
    for (let z = 0; z < 14; z++) for (let x = 0; x < 12; x++) { const c = g.cells[z * 12 + x]; const d = c.e - g.sea; if (c.k === 'none' && !c.river && d > -0.3 && d < 0.4) out.push([x, z]); }
    return out;
  });
  await p.keyboard.press('1');
  let placed = 0;
  for (const [x, z] of cells.slice(0, 5)) {
    const s = await p.evaluate(([x, z]) => window.__rw.cellScreen(x, z), [x, z]);
    await p.mouse.move(s.x, s.y); await p.waitForTimeout(80);
    await p.mouse.click(s.x, s.y); placed++;
  }
  await p.waitForTimeout(400);
  const money = await p.evaluate(() => window.__rw.g.money);
  console.log('mudflats', cells.length, 'clicked', placed, 'money now', money);
  await p.screenshot({ path: OUT + '/rw-planted.png' });
  await p.keyboard.press('f'); await p.waitForTimeout(400);
  await p.screenshot({ path: OUT + '/rw-risk.png' });
  await p.keyboard.press('f');
  let shotStorm = false;
  for (let s = 0; s < 30; s++) {
    const st = await p.evaluate(() => ({ mode: window.__rw.mode, season: window.__rw.g.season, f: window.__rw.g.forecast }));
    if (st.mode === 'ending') break;
    if (st.mode !== 'play') { await p.waitForTimeout(300); continue; }
    // plant a few more each season to keep the village alive
    await p.evaluate(() => { const r = window.__rw, g = r.g; r.setTool('mangrove'); for (let z = 13; z >= 0; z--) for (let x = 0; x < 12; x++) { if (g.money < 60) return; const c = g.cells[z*12+x]; if (c.k==='none'&&!c.river){ r.place({x,z}); } } });
    const strong = st.f && st.f.kind === 'storm';
    await p.keyboard.press('Space');
    if (strong && !shotStorm) { await p.waitForTimeout(3600); await p.screenshot({ path: OUT + '/rw-storm.png' }); shotStorm = true; }
    await p.waitForFunction(() => ['report', 'ending'].includes(window.__rw.mode), null, { timeout: 20000 });
    await p.waitForTimeout(500);
    if (s === 1) await p.screenshot({ path: OUT + '/rw-report.png' });
    const m = await p.evaluate(() => window.__rw.mode);
    if (m === 'report') await p.click('#btn-next');
    await p.waitForTimeout(500);
  }
  await p.waitForTimeout(1500);
  const end = await p.evaluate(() => ({ mode: window.__rw.mode, season: window.__rw.g.season, houses: window.__rw.g.cells.filter(c => c.k === 'house').length, end: window.__rw.g.ending }));
  console.log('end', JSON.stringify(end), 'storm shot', shotStorm);
  await p.screenshot({ path: OUT + '/rw-ending.png' });
  console.log(logs.slice(0, 15).join('\n') || 'no errors');
  await b.close();
})();
