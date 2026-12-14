// Картинки для каталогов игр: node tools/promo.js  →  promo/{ru,en}/...
// Берёт готовую сборку dist/index.html и снимает экраны Playwright'ом.
const { chromium } = require("playwright");
const path = require("path"), fs = require("fs");
const URL = "file://" + path.join(__dirname, "../dist/index.html");
const OUT = path.join(__dirname, "../promo");

const COVER = `.home-body>button,.home-body>.row{display:none!important} .lead{font-size:clamp(17px,2.4vw,26px)!important;max-width:16em}`;

async function shot(b, lang, file, vw, vh, dsf, prep) {
  const ctx = await b.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: dsf, reducedMotion: "reduce" });
  const p = await ctx.newPage();
  await p.goto(URL + "?lang=" + lang);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(300);
  if (prep) await prep(p);
  await p.waitForTimeout(500);
  fs.mkdirSync(path.join(OUT, lang), { recursive: true });
  await p.screenshot({ path: path.join(OUT, lang, file) });
  await ctx.close();
}
// решённый уровень: стоят все детали решения, все кристаллы горят
const level = idx => async p => {
  await p.evaluate(idx => {
    const P = window.__prizma;
    for (let i = 0; i < idx; i++) P.save.done[i] = 3;
    P.openGame("level", idx, P.LV[idx]);
    const G = P.G;
    for (const [i, w] of G.lv.sol) G.place[i] = w;
    G.solved = true; G.tip = ""; G.hist.length = 3;
    P.refresh();
  }, idx);
};
// иконка: отдельный рисунок во весь квадрат (углы скругляет сам каталог)
const ICON = `<!DOCTYPE html><body style="margin:0;background:#0d2629"><canvas id=c width=1024 height=1024 style="width:512px;height:512px"></canvas><script>
const g=c.getContext("2d"),S=1024;
const bg=g.createRadialGradient(S*.5,S*.2,0,S*.5,S*.5,S*.8);bg.addColorStop(0,"#1d4f56");bg.addColorStop(1,"#0a1f22");g.fillStyle=bg;g.fillRect(0,0,S,S);
const px=S*.47,py=S*.56,sz=S*.52,A=[px-sz*.5,py+sz*.38],B=[px+sz*.5,py+sz*.38],C=[px,py-sz*.5];
const beam=(x1,y1,x2,y2,col)=>{for(const[w,a]of[[S*.07,.15],[S*.03,.45],[S*.012,1]]){g.globalAlpha=a;g.strokeStyle=col;g.lineWidth=w;g.lineCap="round";g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();}};
g.globalCompositeOperation="lighter";
beam(-20,py+sz*.42,px-sz*.25,py-sz*.04,"#ffffff");
const o=[px+sz*.2,py];[["#ff4f45",-.32],["#37e07a",0],["#4c8dff",.32]].forEach(([c,k])=>beam(o[0],o[1]+k*sz*.12,S+20,o[1]+k*S*.62+S*.04,c));
g.globalAlpha=1;g.globalCompositeOperation="source-over";
g.beginPath();g.moveTo(...A);g.lineTo(...B);g.lineTo(...C);g.closePath();
const gr=g.createLinearGradient(A[0],C[1],B[0],A[1]);gr.addColorStop(0,"rgba(225,250,255,.55)");gr.addColorStop(1,"rgba(120,200,215,.22)");g.fillStyle=gr;g.fill();
g.strokeStyle="#ecfcff";g.lineWidth=S*.014;g.lineJoin="round";g.stroke();
g.beginPath();g.moveTo(C[0],C[1]+sz*.14);g.lineTo(px-sz*.3,py+sz*.3);g.strokeStyle="rgba(255,255,255,.45)";g.lineWidth=S*.01;g.stroke();
</script>`;

(async () => {
  const b = await chromium.launch();
  {
    const ctx = await b.newContext({ viewport: { width: 512, height: 512 } }), p = await ctx.newPage();
    await p.setContent(ICON); fs.mkdirSync(OUT, { recursive: true });
    await p.screenshot({ path: path.join(OUT, "icon-512.png") }); await ctx.close();
  }
  for (const lang of ["ru", "en"]) {
    await shot(b, lang, "cover-800x470.png", 800, 470, 1, p => p.addStyleTag({ content: COVER }));
    await shot(b, lang, "cover-1920x1080.png", 960, 540, 2, p => p.addStyleTag({ content: COVER }));
    await shot(b, lang, "cover-800x1200.png", 400, 600, 2, p => p.addStyleTag({ content: COVER + ".home-body{padding-bottom:56px!important}" }));
    let n = 1;
    for (const idx of [46, 67, 88, 27]) {
      await shot(b, lang, `screen-desktop-${n}-1920x1080.png`, 1280, 720, 1.5, level(idx));
      await shot(b, lang, `screen-mobile-${n}-1080x1920.png`, 432, 768, 2.5, level(idx));
      n++;
    }
    await shot(b, lang, "screen-desktop-0-home-1920x1080.png", 1280, 720, 1.5);
    await shot(b, lang, "screen-mobile-0-home-1080x1920.png", 432, 768, 2.5);
  }
  await b.close();
  console.log("promo/ ready");
})();
