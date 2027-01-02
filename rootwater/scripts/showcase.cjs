// Lay one of everything on the board and take pictures, to check that each thing reads at a glance.
const { chromium } = require('playwright');
const OUT = process.env.OUT || '/tmp/s', TAG = process.env.TAG || 'a';
const VW = +(process.env.VW || 1366), VH = +(process.env.VH || 768);
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: VW, height: VH } });
  const logs = []; p.on('pageerror', (e) => logs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') logs.push(m.text()); });
  await p.goto('http://localhost:4174/'); await p.waitForTimeout(1500);
  await p.screenshot({ path: `${OUT}/${TAG}-title.png` });
  await p.click('#btn-start'); await p.waitForTimeout(3000);
  await p.screenshot({ path: `${OUT}/${TAG}-start.png` });
  const r = await p.evaluate(() => {
    const r = window.__rw, g = r.g, out = {};
    g.money = 2000;
    const lay = (t, n) => { r.setTool(t); for (let z = 0; z < 14 && n; z++) for (let x = 1; x < 11 && n; x++) { const c = g.cells[z * 12 + x]; if (c.k !== 'none') continue; r.place({ x, z }); if (c.k === t) { n--; out[t] = [x, z]; } } };
    lay('hall', 1); lay('mixed', 2); lay('pond', 3); lay('sluice', 1); lay('dike', 3); lay('mangrove', 8); lay('oyster', 4);
    let k = 0; g.cells.forEach((c) => { if (c.k === 'mangrove') c.s = k++ % 4; });
    const pd = g.cells.find((c) => c.k === 'pond'); pd.sick = 2;
    const rc = g.cells.find((c) => c.k === 'rice'); rc.salt = 2;
    const hs = g.cells.find((c) => c.k === 'house'); hs.dmg = 1;
    g.money = 130; r.board.sync(g); r.updateHUD(); r.setTool("mangrove"); return out;
  });
  await p.waitForTimeout(2500);
  const s = await p.evaluate(([x, z]) => window.__rw.cellScreen(x, z), r.pond);
  await p.mouse.move(s.x, s.y); await p.waitForTimeout(500);
  await p.screenshot({ path: `${OUT}/${TAG}-all.png` });
  await p.keyboard.press('f'); await p.waitForTimeout(700);
  await p.screenshot({ path: `${OUT}/${TAG}-risk.png` });
  console.log(JSON.stringify(r), logs.join('\n') || 'no errors');
  await b.close();
})();
