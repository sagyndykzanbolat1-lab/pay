const { chromium } = require('playwright');
const fs = require('fs');
const F = '/home/user/pay/prizma/fonts/';
const fonts = JSON.parse(fs.readFileSync(F + 'fonts.json', 'utf8')).filter(f => f.file.includes('latin') && f.fam === 'Unbounded');
const ff = fonts.map(f => `@font-face{font-family:U;font-weight:${f.wt};src:url(file://${F}${f.file});unicode-range:${f.range}}`).join('');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  for (const [name, txt] of [['c1', 'Eat berries, grow bigger'], ['c2', 'Dash into rivals!'], ['c3', 'Push them off the sinking island!']]) {
    fs.writeFileSync(__dirname + '/cap.html', `<html><head><style>${ff} html,body{margin:0;background:transparent}
      div{position:absolute;left:0;right:0;bottom:70px;text-align:center;font:700 54px/1.1 U;color:#fff;text-shadow:0 5px 0 #0b3b4a,0 10px 30px rgba(0,0,0,.45);letter-spacing:.01em}</style></head><body><div>${txt}</div></body></html>`); await p.goto('file://' + __dirname + '/cap.html');
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(200);
    await p.screenshot({ path: name + '.png', omitBackground: true });
  }
  // финальная заставка на фоне меню игры
  await p.goto('file:///home/user/pay/bump/dist-web-en/index.html');
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(2500);
  await p.addStyleTag({ content: '.top,#bPlay,#bShop,.best,.tag,p{display:none!important}' });
  await p.evaluate(() => { const h = document.querySelector('#home h1') || document.querySelector('h1'); const d = document.createElement('div'); d.textContent = 'PLAY NOW!'; d.style.cssText = 'margin-top:26px;display:inline-block;padding:14px 38px;border-radius:20px;background:#ff7a3d;color:#fff;font:700 40px/1 Unbounded,system-ui;box-shadow:0 7px 0 #c9541f'; h.after(d); });
  await p.waitForTimeout(400);
  await p.screenshot({ path: 'end.png' });
  await b.close();
})();
