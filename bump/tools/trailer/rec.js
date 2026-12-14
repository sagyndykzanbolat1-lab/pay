const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: 'vid', size: { width: 1280, height: 720 } } });
  const p = await ctx.newPage();
  const t0 = Date.now(); const mark = s => console.log(s, ((Date.now() - t0) / 1000).toFixed(1));
  await p.goto('file:///home/user/pay/bump/dist-web-en/index.html');
  await p.evaluate(() => document.fonts.ready);
  mark('loaded');
  await p.waitForTimeout(3500);
  mark('play');
  await p.click('#bPlay');
  await p.evaluate(() => {
    const B = window.__bump; window.__log = [];
    document.getElementById('ctrlhint')?.classList.add('gone');
    // для записи: игрок не падает с края (подстраховка автопилота)
    const guard = () => { const me = B.me, w = B.world; if (me && me.alive) { const d = Math.hypot(me.x, me.y); if (d > w.R - me.r * 0.5 - 30) { const k = (w.R - me.r * 0.5 - 30) / d; me.x *= k; me.y *= k; me.vx = -me.x / d * 160; me.vy = -me.y / d * 160; } } requestAnimationFrame(guard); };
    guard();
    setInterval(() => {
      const me = B.me, w = B.world; if (!me || !me.alive) return;
      let tx, ty, dash = false;
      const dc = Math.hypot(me.x, me.y);
      if (dc > w.R - me.r - 90) { tx = -me.x; ty = -me.y; }
      else {
        let best = null, bs = 1e9;
        for (const e of w.ents) { if (e === me || !e.alive || e.inv > 0) continue; const d = Math.hypot(e.x - me.x, e.y - me.y); if (e.r < me.r * 1.15 && d < 420 && d < bs) { bs = d; best = e; } }
        if (best) { tx = best.x - me.x; ty = best.y - me.y; if (bs < me.r + best.r + 110 && me.dashCd <= 0) dash = true; }
        else {
          let bo = null, bd = 1e9; for (const o of w.orbs) { const d = Math.hypot(o.x - me.x, o.y - me.y) - (o.gold ? 150 : 0); if (d < bd) { bd = d; bo = o; } }
          if (bo) { tx = bo.x - me.x; ty = bo.y - me.y; } else { tx = -me.x; ty = -me.y; }
        }
      }
      const l = Math.hypot(tx, ty) || 1;
      window.dispatchEvent(new PointerEvent('pointermove', { clientX: innerWidth / 2 + tx / l * 220, clientY: innerHeight / 2 + ty / l * 220, pointerType: 'mouse', bubbles: true }));
      if (dash) window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true }));
    }, 50);
  });
  for (let k = 0; k < 40; k++) { await p.waitForTimeout(1000); const st = await p.evaluate(() => { const B = window.__bump; return { alive: B.me.alive, m: Math.round(B.me.m), kills: B.me.kills, R: Math.round(B.world.R) }; }); console.log(k, JSON.stringify(st)); }
  await ctx.close(); await b.close();
})();
