// Картинки для каталогов: node tools/promo.js  →  promo/icon-512.png, covers, screens
const { chromium } = require("playwright");
const path = require("path"), fs = require("fs");
const URL = "file://" + path.join(__dirname, "../dist/index.html");
const OUT = path.join(__dirname, "../promo");
const GL = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"];
const COVER_CSS = `.layer,.toast{display:none!important}
#cov{position:fixed;left:0;right:0;top:7%;text-align:center;pointer-events:none}
#cov h1{font-size:min(15vw,13vh)}#cov p{margin:8px 0 0;font:700 min(4.5vw,4vh) var(--title);color:#ffe2b0;letter-spacing:.12em;text-shadow:0 3px 8px #000}`;

async function shot(b, file, vw, vh, dsf, prep, mobile) {
  const ctx = await b.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: dsf, hasTouch: !!mobile, isMobile: !!mobile });
  const p = await ctx.newPage();
  p.on("pageerror", e => console.log("ERR", e.message));
  await p.goto(URL);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(1500);
  if (prep) await prep(p);
  fs.mkdirSync(OUT, { recursive: true });
  await p.screenshot({ path: path.join(OUT, file) });
  await ctx.close();
}
// бой: противник замахивается, игрок закрывается или бьёт; кадр замирает в момент удара
const duel = (o) => async p => {
  await p.addStyleTag({ content: o.cover ? COVER_CSS : `#call,#hint{display:none!important}` });
  if (o.cover) await p.evaluate(() => { const d = document.createElement("div"); d.id = "cov"; d.innerHTML = `<h1>SAND <span>&amp;</span> STEEL</h1><p>ARENA DUELS</p>`; document.body.appendChild(d); });
  await p.evaluate(o => {
    const A = window.__ar; A.save.level = o.lvl; A.save.fights = 5; A.toIntro(); A.startFight(); A.fight.started = true;
    const P = A.player, E = A.enemy;
    P.x = 0; P.z = -.95; P.yaw = 0; E.x = 0; E.z = .95 * E.S; E.yaw = Math.PI;
    P.hp = P.maxHp * (o.php || .7); E.hp = E.maxHp * (o.ehp || .45); A.excite = 1;
    if (o.cam) A.camOverride = o.cam;
    window.__stage = o;
  }, o);
  await p.waitForTimeout(300);
  await p.evaluate(o => new Promise(res => {
    const A = window.__ar, P = A.player, E = A.enemy;
    if (o.e) E.attack(o.e);
    if (o.p) setTimeout(() => P.attack(o.p), o.pDelay || 0);
    if (o.block) { P.blocking = true; P.blockT = 5; }
    const iv = setInterval(() => {
      const who = o.waitP ? P : E;
      if (o.block) { P.blocking = true; P.blockT = 5; }
      if (who.state === "atk" && who.phase === "act" && who.t > .05) { clearInterval(iv); setTimeout(() => { Kit.paused = true; res(); }, o.hold || 60); }
    }, 5);
    setTimeout(() => { clearInterval(iv); Kit.paused = true; res(); }, 4000);
  }), o);
  await p.waitForTimeout(o.settle || 250);
};
const ICON = async p => {
  await p.addStyleTag({ content: `.layer,.toast{display:none!important}` });
  await p.evaluate(() => {
    const A = window.__ar; A.save.level = 7; A.toIntro(); A.startFight();
    const P = A.player, E = A.enemy; P.x = 0; P.z = 0; P.yaw = .35; E.x = 0; E.z = 40; P.state = "victory"; A.excite = 1;
    A.camOverride = [.9, .75, 2.3, 0, 1.45, 0];
    Kit.paused = true;
  });
  await p.waitForTimeout(1500);
};

(async () => {
  const b = await chromium.launch({ args: GL });
  await shot(b, "icon-512.png", 512, 512, 1, ICON);
  // обложки: вид сбоку на схватку, сверху название
  const side = (r, h) => [3.4 * r, h, .2 * r, 0, 1.25, 0];
  const covs = [["cover-800x470.png", 800, 470, 1, side(1, 1.4)], ["cover-1920x1080.png", 960, 540, 2, side(1, 1.4)], ["cover-800x800.png", 400, 400, 2, side(1.25, 1.5)],
    ["cover-800x1200.png", 400, 600, 2, side(1.55, 1.7)], ["cover-1080x1920.png", 432, 768, 2.5, side(1.75, 1.8)]];
  for (const [f, w, h, d, cam] of covs) await shot(b, f, w, h, d, duel({ lvl: 4, e: "ax2", block: 1, cover: 1, cam, hold: 40 }));
  // скриншоты игры
  const scenes = [
    { lvl: 0, e: "s1", block: 1 },
    { lvl: 2, p: "hv", waitP: 1, e: null },
    { lvl: 6, e: "slam", php: .5, ehp: .6 },
    { lvl: 7, e: "s2", p: "l1", waitP: 1, php: .4, ehp: .2 },
  ];
  let n = 1;
  for (const s of scenes) {
    await shot(b, `screen-desktop-${n}-1920x1080.png`, 1280, 720, 1.5, duel(s));
    await shot(b, `screen-mobile-${n}-1080x1920.png`, 432, 768, 2.5, duel(s), true);
    n++;
  }
  const intro = lvl => async p => { await p.evaluate(l => { window.__ar.save.level = l; window.__ar.toIntro(); }, lvl); await p.waitForTimeout(1900); };
  await shot(b, "screen-desktop-5-intro-1920x1080.png", 1280, 720, 1.5, intro(5));
  await shot(b, "screen-mobile-5-intro-1080x1920.png", 432, 768, 2.5, intro(5), true);
  await shot(b, "screen-desktop-0-menu-1920x1080.png", 1280, 720, 1.5, async p => { await p.waitForTimeout(1500); });
  await shot(b, "screen-mobile-0-menu-1080x1920.png", 432, 768, 2.5, async p => { await p.waitForTimeout(1500); }, true);
  await b.close();
  console.log("promo/ ready");
})();
