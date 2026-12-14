// Картинки для каталогов: node tools/promo.js  →  promo/
const { chromium } = require("playwright");
const path = require("path"), fs = require("fs");
const URL = "file://" + path.join(__dirname, "../dist/index.html");
const OUT = path.join(__dirname, "../promo");
// богатый магазин: всё открыто, помощники, очередь
const RICH = { money: 2480, prod: [true, true, true, true, true], hands: [true, true, true, false, false], cashier: true, cap: 3, spd: 2, bought: 14, sold: 400, tut: 9, shelf: [6, 5, 7, 4, 3], pile: 60, ver: 999 };
const MID = { money: 186, prod: [true, true, true, false, false], hands: [true, false, false, false, false], cashier: true, cap: 2, spd: 1, bought: 6, sold: 80, tut: 9, shelf: [5, 3, 2, 0, 0], pile: 35, ver: 999 };

async function shot(b, file, vw, vh, dsf, st, prep) {
  const ctx = await b.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: dsf, hasTouch: vw < vh });
  const p = await ctx.newPage();
  if (st) await ctx.addInitScript(s => localStorage.setItem("harvest-shop-v1", s), JSON.stringify(st));
  await p.goto(URL);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(500);
  if (prep) await prep(p);
  await p.waitForTimeout(600);
  fs.mkdirSync(OUT, { recursive: true });
  await p.screenshot({ path: path.join(OUT, file) });
  await ctx.close();
}
// игрок в нужной точке со стопкой; прогон, чтобы покупатели разошлись по магазину
const play = (x, y, stack, sec) => async p => {
  await p.click("#bStart");
  await p.evaluate(([x, y, stack, sec]) => {
    const S = window.__shop;
    for (let k = 0; k < sec * 60; k++) S.step(1 / 60);
    S.P.x = x; S.P.y = y; S.P.stack = stack.slice(); S.P.face = -1;
    for (let k = 0; k < 40; k++) S.step(1 / 60);
    S.P.stack = stack.slice();
    Kit.paused = true;
  }, [x, y, stack, sec]);
  await p.addStyleTag({ content: ".goal,.toast{display:none!important}" });
};
const ICON = async p => {
  await p.addStyleTag({ content: `.layer{display:none!important}` });
  await p.evaluate(() => {
    const c = document.createElement("canvas"); c.width = c.height = 1024; c.style.cssText = "position:fixed;left:0;top:0;width:512px;height:512px;z-index:99";
    document.body.appendChild(c);
    const g = c.getContext("2d"), S = window.__shop;
    const gr = g.createLinearGradient(0, 0, 0, 1024); gr.addColorStop(0, "#8fd16a"); gr.addColorStop(1, "#4f9a35"); g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
    g.fillStyle = "rgba(255,255,255,.15)"; g.beginPath(); g.arc(512, 470, 380, 0, Math.PI * 2); g.fill();
    // ящик с урожаем
    g.save(); g.translate(512, 560); g.scale(4.6, 4.6);
    g.fillStyle = "#c99263"; g.beginPath(); g.roundRect(-52, -6, 104, 52, 10); g.fill();
    g.fillStyle = "#b07a4a"; g.fillRect(-52, 12, 104, 6); g.fillRect(-52, 30, 104, 6);
    S.drawItem(g, 4, -26, -14, 2.1); S.drawItem(g, 1, 6, -22, 1.9); S.drawItem(g, 0, 32, -14, 1.9); S.drawItem(g, 3, -2, -8, 1.6); S.drawItem(g, 2, 22, -2, 1.5);
    g.restore();
    // ценник $
    g.fillStyle = "#22a55b"; g.beginPath(); g.arc(800, 250, 120, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#fff"; g.lineWidth = 16; g.stroke();
    g.fillStyle = "#fff"; g.font = "800 170px Manrope, system-ui"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("$", 800, 262);
  });
};

(async () => {
  const b = await chromium.launch();
  await shot(b, "icon-512.png", 512, 512, 1, null, ICON);
  const hideStart = p => p.addStyleTag({ content: "#start .btn,#start .tag{display:none!important}" });
  await shot(b, "cover-800x470.png", 800, 470, 1, RICH, hideStart);
  await shot(b, "cover-1920x1080.png", 960, 540, 2, RICH, hideStart);
  await shot(b, "cover-800x1200.png", 400, 600, 2, RICH, hideStart);
  await shot(b, "cover-800x800.png", 400, 400, 2, RICH, hideStart);
  await shot(b, "cover-1080x1920.png", 432, 768, 2.5, RICH, hideStart);
  await shot(b, "screen-desktop-1-1920x1080.png", 1280, 720, 1.5, MID, play(300, 700, [0, 0, 0, 1, 1], 25));
  await shot(b, "screen-mobile-1-1080x1920.png", 432, 768, 2.5, MID, play(300, 700, [0, 0, 0, 1, 1], 25));
  await shot(b, "screen-desktop-2-1920x1080.png", 1280, 720, 1.5, RICH, play(560, 330, [1, 1, 1, 0, 0, 0, 2, 2], 25));
  await shot(b, "screen-mobile-2-1080x1920.png", 432, 768, 2.5, RICH, play(560, 330, [1, 1, 1, 0, 0, 0, 2, 2], 25));
  await shot(b, "screen-desktop-3-1920x1080.png", 1280, 720, 1.5, RICH, play(500, 900, [3, 3, 4, 4], 30));
  await shot(b, "screen-mobile-3-1080x1920.png", 432, 768, 2.5, RICH, play(500, 900, [3, 3, 4, 4], 30));
  await b.close();
  console.log("promo/ ready");
})();
