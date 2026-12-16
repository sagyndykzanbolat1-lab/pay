// Картинки для магазинов: node hop/tools/promo.js → hop/promo/*.png
const { chromium } = require("playwright"), path = require("path");
const OUT = path.join(__dirname, "../promo"), URL = "file://" + path.join(__dirname, "../dist/index.html");
(async () => {
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const bot = () => setInterval(() => { const P = __hr.P; if (__hr.mode !== "play") return; const n = __hr.pads.find(q => q.z0 > P.z + .5); const t = P.ground && P.z < P.ground.z1 - 3 ? P.ground : n; P.steer = Math.max(-1, Math.min(1, (t.x - P.x) * 1.5)); if (P.ground || P.vy < 0) { __hr.jumpPress(); __hr.jumpRelease(); } }, 16);
  const shot = async (w, h, name, run, theme) => {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    await p.addInitScript(() => localStorage.setItem("bunny-hop-rush-v1", JSON.stringify({ best: 1240, coins: 380, skin: 0, own: [0], music: false, sound: false, runs: 9, ver: 1 })));
    await p.goto(URL); await p.waitForTimeout(1200);
    if (run) { await p.evaluate(() => __hr.startRun()); await p.evaluate(bot); await p.waitForTimeout(run); if (theme != null) await p.evaluate(t => __hr.setTheme(t), theme); await p.waitForTimeout(300); }
    await p.screenshot({ path: path.join(OUT, name) }); await p.close();
  };
  await shot(540, 960, "screen-1-title.png");
  await shot(540, 960, "screen-2-run.png", 9000);
  await shot(540, 960, "screen-3-candy.png", 14000, 1);
  await shot(540, 960, "screen-4-night.png", 14000, 4);
  await shot(960, 540, "cover-960x540.png", 12000, 2);
  await shot(512, 512, "icon-512.png");
  await b.close(); console.log("ok");
})();
