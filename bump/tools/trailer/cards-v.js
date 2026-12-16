const { chromium } = require('playwright');
const fs = require('fs');
const F = '/home/user/pay/prizma/fonts/';
const fonts = JSON.parse(fs.readFileSync(F + 'fonts.json', 'utf8')).filter(f => f.file.includes('latin') && f.fam === 'Unbounded');
const ff = fonts.map(f => `@font-face{font-family:U;font-weight:${f.wt};src:url(file://${F}${f.file});unicode-range:${f.range}}`).join('');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
  const caps = [['c1', 'Can you survive<br>the <span>sinking</span> island?'], ['c2', 'Bump rivals<br>into the <span>sea!</span>'], ['c3', 'Become the<br><span>biggest</span> one 👑']];
  for (const [name, txt] of caps) {
    fs.writeFileSync(__dirname + '/cap.html', `<html><head><style>${ff} html,body{margin:0;background:transparent}
      div{position:absolute;left:18px;right:18px;top:150px;text-align:center;font:700 40px/1.15 U,"Noto Color Emoji";color:#fff;text-shadow:0 4px 0 #0b3b4a,0 8px 24px rgba(0,0,0,.5);letter-spacing:.01em}
      span{color:#ffd23f}</style></head><body><div>${txt}</div></body></html>`);
    await p.goto('file://' + __dirname + '/cap.html');
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(200);
    await p.screenshot({ path: name + '.png', omitBackground: true });
  }
  await p.goto('file:///home/user/pay/bump/dist-web-en/index.html');
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(2500);
  await p.addStyleTag({ content: '.top,#bPlay,#bShop,#bBig,#bTasks,.row2,.best,.tag,p{display:none!important}' });
  await p.evaluate(() => {
    const h = document.querySelector('#home h1');
    const s = document.createElement('div'); s.textContent = 'Free in your browser'; s.style.cssText = 'margin-top:18px;text-align:center;color:#fff;font:800 24px/1.2 Manrope,system-ui;text-shadow:0 2px 0 rgba(0,0,0,.25)';
    const d = document.createElement('div'); d.textContent = 'PLAY NOW!'; d.style.cssText = 'margin-top:22px;display:inline-block;padding:14px 38px;border-radius:20px;background:#ff7a3d;color:#fff;font:700 34px/1 Unbounded,system-ui;box-shadow:0 7px 0 #c9541f';
    const w = document.createElement('div'); w.style.textAlign = 'center'; w.append(s, d); h.after(w);
  });
  await p.waitForTimeout(400);
  await p.screenshot({ path: 'end.png' });
  await b.close();
})();
