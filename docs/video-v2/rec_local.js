// Records the real Lantern Lane pages (same files as the live GitHub Pages sites, served from the git clones)
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const MIME = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.hocon':'text/plain','.woff2':'font/woff2'};
const ROOTS = [['https://jottuyhoa2-beep.github.io/night-market-agents/', '/home/user/rec/guide/'], ['https://lantern-lane-market.github.io/', '/home/user/rec/stalls/']];
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const out = process.argv[2];
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: {width:1280, height:720}, deviceScaleFactor: 1, timezoneId: 'Asia/Taipei',
    recordVideo: { dir: out, size: {width:1280, height:720} } });

  await ctx.addInitScript(() => {
    const add = () => { if (document.getElementById('__cur')) return; const c = document.createElement('div'); c.id='__cur';
      c.style.cssText='position:fixed;left:-50px;top:-50px;width:22px;height:22px;z-index:2147483647;pointer-events:none;transition:transform .08s';
      c.innerHTML='<svg width="22" height="22" viewBox="0 0 22 22"><path d="M2 1 L2 18 L6.5 13.8 L9.6 20.5 L12.6 19.2 L9.6 12.6 L15.5 12.6 Z" fill="#111" stroke="#fff" stroke-width="1.5"/></svg>';
      document.documentElement.appendChild(c);
      addEventListener('mousemove', e => { c.style.left=e.clientX+'px'; c.style.top=e.clientY+'px'; }, true);
      addEventListener('mousedown', () => c.style.transform='scale(.8)', true); addEventListener('mouseup', () => c.style.transform='', true); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add); else add();
  });
  await ctx.route('**/*', async route => {
    const u = route.request().url().split('#')[0].split('?')[0];
    for (const [base, dir] of ROOTS) if (u.startsWith(base)) {
      let p = dir + decodeURIComponent(u.slice(base.length)); if (p.endsWith('/')) p += 'index.html';
      if (fs.existsSync(p) && fs.statSync(p).isFile()) return route.fulfill({ status:200, body: fs.readFileSync(p), headers:{'content-type': MIME[path.extname(p)]||'application/octet-stream','access-control-allow-origin':'*'} });
      return route.fulfill({status:404, body:'nf'});
    }
    if (u.startsWith('https://fonts.')) return route.continue();
    return route.abort();
  });
  const page = await ctx.newPage();
  const marks = []; const t0 = Date.now(); const mark = n => marks.push([n, (Date.now()-t0)/1000]);
  const wheel = async (dy, steps=30, ms=40) => { for (let i=0;i<steps;i++){ await page.mouse.wheel(0, dy/steps); await sleep(ms);} };
  await page.goto('https://jottuyhoa2-beep.github.io/night-market-agents/'); mark('guide');
  await page.mouse.move(640, 360); await sleep(3000);
  await wheel(560, 40, 45); await sleep(1500); mark('lane');
  const card = page.locator('article', { hasText: 'Ah-Ming Pepper Buns' }).first();
  await card.hover(); await sleep(1200);
  await wheel(300, 25, 40); await sleep(2500);
  const link = card.getByRole('link', { name: 'Open stall page' });
  const box = await link.boundingBox(); await page.mouse.move(box.x+box.width/2, box.y+box.height/2, {steps: 20}); await sleep(600);
  await link.click(); await page.waitForLoadState('load'); mark('stall'); await sleep(2500);
  await wheel(500, 40, 45); await sleep(4000);
  await wheel(250, 25, 40); await sleep(3000); mark('stall_end');
  await page.goto('https://jottuyhoa2-beep.github.io/night-market-agents/#assistant'); await sleep(1500); mark('chat');
  const tb = page.getByRole('textbox', { name: /Type a request/ });
  await page.waitForSelector('textarea, input[placeholder^="Type a request"]', {timeout: 15000}).catch(()=>{});
  await sleep(1500);
  const b2 = await tb.boundingBox(); await page.mouse.move(b2.x+60, b2.y+b2.height/2, {steps: 20}); await tb.click();
  await tb.pressSequentially('Tối nay tôi đi chợ. Tôi ăn chay, có khoảng 150 Đài tệ. Ở quầy bánh hồ tiêu Ah-Ming tôi nên ăn gì? Thêm vào lộ trình giúp tôi.', { delay: 45 });
  await sleep(1500); mark('typed');
  const how = page.getByRole('heading', { name: 'How it works' }); const hb = await how.boundingBox(); await page.mouse.move(900, 500, {steps:10}); await wheel(hb.y - 30, 40, 40); await sleep(5000); mark('how_end');
  fs.writeFileSync(path.join(out, 'marks.json'), JSON.stringify(marks));
  await page.close(); await ctx.close(); await browser.close();
})();
