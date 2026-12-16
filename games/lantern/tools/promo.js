// Картинки для каталогов: node tools/promo.js  →  promo/icon-512.png, covers, screens
const { chromium } = require("playwright");
const path = require("path"), fs = require("fs");
const URL = "file://" + path.join(__dirname, "../dist/index.html");
const OUT = path.join(__dirname, "../promo");
const COVER = `.top,.stack,.best,.tag{display:none!important}`;
// простой автопилот: убегать от врагов, собирать кристаллы
const BOT = `const L = window.__lv, r = L.run; let ax = 0, ay = 0;
  for (const e of r.en) { const dx = r.p.x - e.x, dy = r.p.y - e.y, d2 = dx * dx + dy * dy + 1; if (d2 < 40000) { const w = (e.boss ? 6 : 1) / d2; ax += dx * w * 4000; ay += dy * w * 4000; } }
  let gb = null, gd = 1e9; for (const gm of r.gems) { const d = (gm.x - r.p.x) ** 2 + (gm.y - r.p.y) ** 2; if (d < gd) { gd = d; gb = gm; } }
  if (gb && gd < 122500) { const d = Math.sqrt(Math.max(1, gd)); ax += (gb.x - r.p.x) / d; ay += (gb.y - r.p.y) / d; }
  const l = Math.hypot(ax, ay); r.auto = l > 0.05 ? { x: ax / l, y: ay / l } : { x: 0, y: 0 };`;

async function shot(b, file, vw, vh, dsf, prep, touch) {
  const ctx = await b.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: dsf, hasTouch: !!touch });
  const p = await ctx.newPage();
  await p.goto(URL);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(600);
  if (prep) await prep(p);
  await p.waitForTimeout(500);
  fs.mkdirSync(OUT, { recursive: true });
  await p.screenshot({ path: path.join(OUT, file) });
  await ctx.close();
}
// забег до нужной секунды; prefer — какое оружие брать первым
const play = (secs, prefer, opts = {}) => async p => {
  await p.addStyleTag({ content: `#hint,.toast{display:none!important}` });
  await p.evaluate(({ secs, prefer, BOT, opts }) => {
    const L = window.__lv; Object.assign(L.save.meta, { hp: 5, dmg: 4, spd: 3, mag: 3, cd: 3, luck: 1 });
    document.getElementById("bPlay").click();
    const bot = new Function(BOT);
    for (let i = 0; i < secs * 60; i++) {
      if (L.mode === "lvl") {
        const c = L.choices; let j = -1;
        for (const k of prefer) { j = c.findIndex(x => x.k === k); if (j >= 0) break; }
        if (j < 0) j = c.findIndex(x => x.t === "w"); if (j < 0) j = 0;
        document.querySelectorAll("#choices .choice")[j].click();
      }
      if (L.mode !== "play") break;
      if (L.run.p.hp < 40) L.run.p.hp = L.st.maxhp;               // для картинки фонарь не гаснет
      bot(); L.step(1 / 60);
    }
    L.run.auto = { x: 0.4, y: -0.3 };
  }, { secs, prefer, BOT, opts });
  await p.waitForTimeout(350);
  if (opts.level) await p.evaluate(() => { window.__lv.run.pend = 1; });
  await p.waitForTimeout(300);
  await p.evaluate(() => { window.__lv.updateHud(); Kit.paused = true; });
};
const ICON = async p => {
  await p.addStyleTag({ content: `.layer{display:none!important}` });
  await p.evaluate(() => {
    const L = window.__lv, g = L.g, now = 1000;
    const raf = window.requestAnimationFrame; window.requestAnimationFrame = () => 0;   // стоп-кадр
    setTimeout(() => {
      g.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
      const S = 512;
      const bg = g.createRadialGradient(256, 250, 20, 256, 256, 380);
      bg.addColorStop(0, "#3a2c5c"); bg.addColorStop(0.55, "#1a1838"); bg.addColorStop(1, "#0b0a1c");
      g.fillStyle = bg; g.fillRect(0, 0, S, S);
      g.globalCompositeOperation = "lighter";
      L.glow(256, 262, 230, "#ffaa3c", 0.55); L.glow(256, 262, 120, "#ffd890", 0.5);
      g.globalCompositeOperation = "source-over";
      // мотыльки и тени тянутся к свету
      const mobs = [["moth", 92, 110, 2.6, 0.6], ["moth", 420, 96, 2.4, 2.4], ["shade", 78, 410, 2.4, -0.6], ["moth", 432, 420, 2.2, 3.6], ["wisp", 448, 262, 1.9, 3.1]];
      for (const [type, x, y, sc, a] of mobs) {
        g.save(); g.translate(x, y); g.scale(sc, sc);
        L.drawEnemy({ type, x: 0, y: 0, r: L.ET[type].r, ph: a * 3, vx: Math.cos(a), vy: Math.sin(a), flash: 0 }, now);
        g.restore();
      }
      // светлячки-искры
      for (let i = 0; i < 3; i++) { const a = -1.2 + i * 2.1, x = 256 + Math.cos(a) * 150, y = 262 + Math.sin(a) * 130;
        g.globalCompositeOperation = "lighter"; L.glow(x, y, 34, "#d6ff6b", 0.9); g.globalCompositeOperation = "source-over";
        g.fillStyle = "#f4ffb8"; g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.fill(); }
      L.drawLantern(256, 262, 8.2, 0, null);
    }, 120);
  });
};
const menu = cover => async p => { if (cover) { await p.addStyleTag({ content: COVER }); await p.evaluate(() => { window.__lv.menuZoom = 1.6; }); } };

(async () => {
  const b = await chromium.launch();
  await shot(b, "icon-512.png", 512, 512, 1, ICON);
  await shot(b, "cover-800x470.png", 800, 470, 1, menu(true));
  await shot(b, "cover-1920x1080.png", 960, 540, 2, menu(true));
  await shot(b, "cover-800x1200.png", 400, 600, 2, menu(true));
  await shot(b, "cover-800x800.png", 400, 400, 2, menu(true));
  await shot(b, "cover-1080x1920.png", 432, 768, 2.5, menu(true));
  const runs = [[75, ["flies", "spark", "flare"]], [190, ["flare", "flies", "spark", "ember"]], [420, ["beam", "chain", "flare", "flies", "ember"]]];
  let n = 1;
  for (const [secs, pref] of runs) {
    await shot(b, `screen-desktop-${n}-1920x1080.png`, 1280, 720, 1.5, play(secs, pref));
    await shot(b, `screen-mobile-${n}-1080x1920.png`, 432, 768, 2.5, play(secs, pref), true);
    n++;
  }
  await shot(b, "screen-desktop-4-levelup-1920x1080.png", 1280, 720, 1.5, play(130, ["ember", "flies"], { level: 1 }));
  await shot(b, "screen-mobile-4-levelup-1080x1920.png", 432, 768, 2.5, play(130, ["ember", "flies"], { level: 1 }), true);
  await shot(b, "screen-desktop-0-menu-1920x1080.png", 1280, 720, 1.5, menu(false));
  await shot(b, "screen-mobile-0-menu-1080x1920.png", 432, 768, 2.5, menu(false), true);
  await b.close();
  console.log("promo/ ready");
})();
