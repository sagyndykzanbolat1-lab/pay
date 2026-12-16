// Картинки для магазинов: node slide/tools/promo.js → slide/promo/*.png
const { chromium } = require("playwright"), path = require("path");
const OUT = path.join(__dirname, "../promo"), URL = "file://" + path.join(__dirname, "../dist/index.html");
(async () => {
  const b = await chromium.launch();
  const shot = async (w, h, name, fn) => {
    const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await p.addInitScript(() => localStorage.setItem("puff-slide-v1", JSON.stringify({ lv: 60, stars: Array(59).fill(3), hat: 9, music: false, sound: false, ver: 1 })));
    await p.goto(URL); await p.waitForTimeout(700); await fn(p); await p.screenshot({ path: path.join(OUT, name) }); await p.close();
  };
  const lvl = n => async p => { await p.evaluate(n => __ps.startLevel(n), n); await p.evaluate(() => document.getElementById("swipe").hidden = true); await p.waitForTimeout(3200); };
  await shot(1080, 1920, "screen-1-title.png", async () => { });
  await shot(1080, 1920, "screen-2-meadow.png", lvl(8));
  await shot(1080, 1920, "screen-3-caves.png", lvl(50));
  await shot(1080, 1920, "screen-4-castle.png", lvl(92));
  await shot(1080, 1920, "screen-5-map.png", async p => { await p.click("#bLevels", { force: true }); await p.waitForTimeout(400); });
  await shot(1080, 1920, "screen-6-hats.png", async p => { await p.click("#bWard", { force: true }); await p.waitForTimeout(500); });
  await shot(1920, 1080, "cover-1920x1080.png", async () => { });
  // иконка: только пушистик в короне
  await shot(512, 512, "icon-512.png", async p => {
    await p.evaluate(() => { document.getElementById("title").hidden = true; });
    await p.addStyleTag({ content: "#title{display:none!important}" });
    await p.waitForTimeout(300);
  });
  await b.close(); console.log("ok");
})();
