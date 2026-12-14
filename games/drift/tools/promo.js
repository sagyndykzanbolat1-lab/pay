// Картинки для каталогов: node tools/promo.js  →  promo/icon-512.png, covers, screens
const { chromium } = require("playwright");
const path = require("path"), fs = require("fs");
const URL = "file://" + path.join(__dirname, "../dist/index.html");
const OUT = path.join(__dirname, "../promo");
const COVER = `.top,#bPlay,#bGarage,#bestM,.tag{display:none!important}`;

async function shot(b, file, vw, vh, dsf, prep) {
  const ctx = await b.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: dsf, hasTouch: vw < vh });
  const p = await ctx.newPage();
  await p.goto(URL);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(500);
  if (prep) await prep(p);
  await p.waitForTimeout(700);
  fs.mkdirSync(OUT, { recursive: true });
  await p.screenshot({ path: path.join(OUT, file) });
  await ctx.close();
}
// меню: демо-машина в середине заноса, кадр заморожен
const freezeMenu = (car) => async p => {
  await p.evaluate(car => {
    const D = window.__drift; D.newRun(true); D.run.skin = D.CARS[car];
    for (let k = 0; k < 4000; k++) { D.step(1 / 120); const R = D.run; if (R.seg >= 3 && R.turn) { let d = R.turn.target - R.a; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < 0.8) break; } }
    Kit.paused = true;
  }, car);
};
// заезд: N поворотов идеально, кадр — посреди заноса
const race = (corners, car, cover) => async p => {
  if (cover) await p.addStyleTag({ content: COVER });
  await p.evaluate(([corners, car]) => {
    const D = window.__drift; const S = D.save(); S.car = car; S.owned.push(car);
    document.getElementById("bPlay").click(); D.tap();
    const T = () => D.track;
    for (let k = 0; k < 60000; k++) {
      const R = D.run;
      if (!R.turn) { const i = R.seg, cur = T().dirs[i], C = T().nodes[i + 1]; const s = (C[0] - R.x) * cur[0] + (C[1] - R.y) * cur[1]; if (s <= 75) D.tap(); }
      D.step(1 / 120);
      if (R.seg >= corners && R.turn) { let d = R.turn.target - R.a; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < 0.75) break; }
    }
    // текст о прошлом идеальном повороте ещё виден
    Kit.paused = true;
  }, [corners, car]);
};
const ICON = async p => {
  await p.addStyleTag({ content: `.layer{display:none!important}` });
  await p.evaluate(() => {
    const c = document.createElement("canvas"); c.width = c.height = 1024; c.style.cssText = "position:fixed;left:0;top:0;width:512px;height:512px;z-index:99";
    document.body.appendChild(c);
    const g = c.getContext("2d"), S = 1024, D = window.__drift;
    g.fillStyle = "#5bb446"; g.fillRect(0, 0, S, S);
    g.fillStyle = "#54a941"; for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) if ((x + y) % 2 == 0) g.fillRect(x * 256, y * 256, 256, 256);
    // дорога: снизу вверх и поворот направо
    const path = new Path2D(); path.moveTo(330, 1100); path.lineTo(330, 360); path.lineTo(1100, 360);
    g.lineJoin = "round"; g.lineCap = "butt";
    g.strokeStyle = "#e9e3d0"; g.lineWidth = 380; g.stroke(path);
    g.strokeStyle = "#d33a3a"; g.setLineDash([60, 60]); g.stroke(path); g.setLineDash([]);
    g.strokeStyle = "#454b59"; g.lineWidth = 330; g.stroke(path);
    // следы шин
    g.strokeStyle = "rgba(20,20,25,.45)"; g.lineWidth = 16;
    for (const o of [-40, 40]) { g.beginPath(); g.arc(560, 600, 230 + o, Math.PI * 1.02, Math.PI * 1.36); g.stroke(); }
    // дым
    for (let k = 0; k < 12; k++) { const a = Math.PI * (1.0 + k * 0.03), r = 230; g.globalAlpha = 0.25 + k * 0.04; g.fillStyle = "#f2f2f2"; g.beginPath(); g.arc(560 + Math.cos(a) * r - 20, 600 + Math.sin(a) * r + 30, 40 + k * 3, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = 1;
    D.drawCar(g, 470, 400, -0.75, D.CARS[0], 6.2, 0.35);
    // искры «PERFECT»
    g.fillStyle = "#ffd23f"; for (const [x, y, r] of [[760, 170, 22], [840, 250, 14], [700, 120, 12], [880, 160, 10]]) { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
  });
};

(async () => {
  const b = await chromium.launch();
  await shot(b, "icon-512.png", 512, 512, 1, ICON);
  await shot(b, "cover-800x470.png", 800, 470, 1, async p => { await p.addStyleTag({ content: COVER }); await freezeMenu(0)(p); });
  await shot(b, "cover-1920x1080.png", 960, 540, 2, async p => { await p.addStyleTag({ content: COVER }); await freezeMenu(0)(p); });
  await shot(b, "cover-800x1200.png", 400, 600, 2, async p => { await p.addStyleTag({ content: COVER }); await freezeMenu(0)(p); });
  await shot(b, "cover-800x800.png", 400, 400, 2, async p => { await p.addStyleTag({ content: COVER }); await freezeMenu(0)(p); });
  await shot(b, "cover-1080x1920.png", 432, 768, 2.5, async p => { await p.addStyleTag({ content: COVER }); await freezeMenu(0)(p); });
  let n = 1;
  for (const [corners, car] of [[6, 0], [18, 6], [35, 11]]) {
    await shot(b, `screen-desktop-${n}-1920x1080.png`, 1280, 720, 1.5, race(corners, car));
    await shot(b, `screen-mobile-${n}-1080x1920.png`, 432, 768, 2.5, race(corners, car));
    n++;
  }
  await shot(b, "screen-desktop-0-menu-1920x1080.png", 1280, 720, 1.5, freezeMenu(2));
  await shot(b, "screen-mobile-0-menu-1080x1920.png", 432, 768, 2.5, freezeMenu(2));
  await shot(b, "screen-desktop-4-garage-1920x1080.png", 1280, 720, 1.5, async p => { await p.evaluate(() => { const S = window.__drift.save(); S.coins = 640; S.owned.push(2, 3, 4); }); await freezeMenu(1)(p); await p.click("#bGarage"); });
  await b.close();
  console.log("promo/ ready");
})();
