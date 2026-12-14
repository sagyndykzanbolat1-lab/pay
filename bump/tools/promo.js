// Картинки для каталогов: node tools/promo.js  →  promo/icon-512.png, promo/{ru,en}/...
const { chromium } = require("playwright");
const path = require("path"), fs = require("fs");
const URL = "file://" + path.join(__dirname, "../dist/index.html");
const OUT = path.join(__dirname, "../promo");
const COVER = `.top,#bPlay,#bShop,.best{display:none!important}`;

async function open(b, lang, vw, vh, dsf) {
  const ctx = await b.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: dsf, hasTouch: vw < vh });
  const p = await ctx.newPage();
  await p.goto(URL + "?lang=" + lang);
  if (lang === "en") await p.addStyleTag({ content: "#bLang{display:none!important}" });
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(400);
  return [ctx, p];
}
async function shot(b, lang, file, vw, vh, dsf, prep) {
  const [ctx, p] = await open(b, lang, vw, vh, dsf);
  if (prep) await prep(p);
  await p.waitForTimeout(900);
  fs.mkdirSync(path.join(OUT, lang), { recursive: true });
  await p.screenshot({ path: path.join(OUT, lang, file) });
  await ctx.close();
}
// идёт раунд: игрок подрос, рядом соперники, кто-то в рывке
const round = sec => async p => {
  await p.evaluate(sec => {
    const B = window.__bump; B.startRound();
    const me = B.me; me.inv = 999;
    for (let i = 0; i < sec * 60; i++) { me.ix = -me.x; me.iy = -me.y; me.mag = 0.6; B.step(1 / 60); }
    me.m = 34; me.r = 20 * Math.sqrt(3.4); me.inv = 0;
    // поставить пару соперников рядом
    const near = B.world.ents.filter(e => e !== me && e.alive).slice(0, 3);
    near.forEach((e, k) => { const a = k * 2.1 + 0.6; e.x = me.x + Math.cos(a) * (me.r + 90 + k * 30); e.y = me.y + Math.sin(a) * (me.r + 90 + k * 30); e.vx = e.vy = 0; });
    near[0].dashT = 0.2; near[0].vx = -300;
    document.getElementById("ctrlhint").classList.add("gone");
  }, sec);
};
const ICON = async p => {
  await p.addStyleTag({ content: `.layer{display:none!important}` });
  await p.evaluate(() => {
    const c = document.createElement("canvas"); c.width = c.height = 1024; c.style.cssText = "position:fixed;left:0;top:0;width:512px;height:512px;z-index:99";
    document.body.appendChild(c);
    const g = c.getContext("2d"), S = 1024, B = window.__bump;
    g.fillStyle = "#0f6f8c"; g.fillRect(0, 0, S, S);
    g.strokeStyle = "rgba(255,255,255,.18)"; g.lineWidth = 10; g.lineCap = "round";
    for (const [x, y] of [[120, 830], [300, 930], [860, 880], [700, 960]]) { g.beginPath(); g.arc(x, y, 50, 1.15 * Math.PI, 1.85 * Math.PI); g.stroke(); }
    g.beginPath(); g.arc(380, 250, 760, 0, Math.PI * 2); g.fillStyle = "rgba(255,255,255,.25)"; g.fill();
    g.beginPath(); g.arc(380, 250, 730, 0, Math.PI * 2); g.fillStyle = "#f1d58f"; g.fill();
    g.beginPath(); g.arc(380, 250, 680, 0, Math.PI * 2); g.fillStyle = "#62c370"; g.fill();
    // большой оранжевый с короной толкает маленького синего к воде
    for (const k of [0, 1, 2]) { g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = 20; g.beginPath(); g.moveTo(90 + k * 30, 250 + k * 90); g.lineTo(170 + k * 30, 300 + k * 90); g.stroke(); }
    B.drawBlob(g, 420, 470, 230, B.SKINS[0], 0.8, 0.5, 0, 1, { dash: true, crown: true, squash: 0.06 });
    B.drawBlob(g, 820, 760, 115, B.SKINS[1], -0.5, -0.5, 0, 1, { squash: -0.06 });
  });
};

(async () => {
  const b = await chromium.launch();
  { const [ctx, p] = await open(b, "ru", 512, 512, 1); await ICON(p); await p.waitForTimeout(200); fs.mkdirSync(OUT, { recursive: true }); await p.screenshot({ path: path.join(OUT, "icon-512.png") }); await ctx.close(); }
  for (const lang of ["ru", "en"]) {
    const cover = p => p.addStyleTag({ content: COVER });
    await shot(b, lang, "cover-800x470.png", 800, 470, 1, cover);
    await shot(b, lang, "cover-1920x1080.png", 960, 540, 2, cover);
    await shot(b, lang, "cover-800x1200.png", 400, 600, 2, cover);
    await shot(b, lang, "cover-800x800.png", 400, 400, 2, cover);
    await shot(b, lang, "cover-1080x1920.png", 432, 768, 2.5, cover);
    let n = 1;
    for (const sec of [6, 25, 70]) {
      await shot(b, lang, `screen-desktop-${n}-1920x1080.png`, 1280, 720, 1.5, round(sec));
      await shot(b, lang, `screen-mobile-${n}-1080x1920.png`, 432, 768, 2.5, round(sec));
      n++;
    }
    await shot(b, lang, "screen-desktop-0-menu-1920x1080.png", 1280, 720, 1.5);
    await shot(b, lang, "screen-mobile-0-menu-1080x1920.png", 432, 768, 2.5);
  }
  await b.close();
  console.log("promo/ ready");
})();
