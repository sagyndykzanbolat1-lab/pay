// Puff Slide — головоломка-скольжение для детей: 99 уровней, 9 миров, шапочки за звёзды.
// Работает в YouTube Playables (ytgame SDK), на Playgama (Kit/Bridge) и просто в браузере.
import { parse, slide, solve, DIRS } from "./sim.mjs";
import { LEVELS } from "./levels.js";

const $ = id => document.getElementById(id);
const cv = $("cv"); let ctx = cv.getContext("2d");
const YT = window.ytgame && window.ytgame.IN_PLAYABLES_ENV ? window.ytgame : null;
const N = LEVELS.length;

// ---------- миры ----------
const WORLDS = [
  { name: "Snowy Meadow", from: 1, sky: ["#a9dcff", "#eef9ff"], ice: "#e4f5ff", ice2: "#c9e8fb", rock: "#8ea4bf", rock2: "#6d84a3", cap: "#ffffff", berry: "#4f7bff", fx: "snow" },
  { name: "Honey Grove", from: 12, sky: ["#ffd98a", "#fff5d6"], ice: "#eaf7ff", ice2: "#cfe7f7", rock: "#b07a4a", rock2: "#86552e", cap: "#7ccf5a", berry: "#ff4f7b", fx: "leaf" },
  { name: "Splash Lake", from: 23, sky: ["#7fd3ff", "#dcfbff"], ice: "#e6fbff", ice2: "#c4ecf6", rock: "#7d9aa8", rock2: "#5c7987", cap: "#9be08a", berry: "#9b5cff", fx: "bubble" },
  { name: "Windy Hills", from: 34, sky: ["#b6ecaa", "#f1ffe9"], ice: "#effbff", ice2: "#d2edf5", rock: "#8c9c74", rock2: "#6a7a54", cap: "#bff09a", berry: "#ff7a2f", fx: "leaf" },
  { name: "Star Caves", from: 45, sky: ["#3a2e78", "#7b5cc4"], ice: "#dfe2ff", ice2: "#b9bff0", rock: "#5b4a99", rock2: "#43357a", cap: "#c7a8ff", berry: "#ffcf3a", fx: "star" },
  { name: "Candy Cliffs", from: 56, sky: ["#ffb8da", "#fff0f7"], ice: "#fff3fa", ice2: "#f5d5e6", rock: "#c77ab0", rock2: "#a3548c", cap: "#fff", berry: "#3fc7ff", fx: "heart" },
  { name: "Moon Garden", from: 67, sky: ["#1d2a5e", "#4a5ca8"], ice: "#dbe6ff", ice2: "#b5c6ee", rock: "#4b5b8f", rock2: "#36446f", cap: "#9fe0c0", berry: "#ff6fa5", fx: "star" },
  { name: "Rainbow Peaks", from: 78, sky: ["#ffcf9e", "#d6efff"], ice: "#f2fbff", ice2: "#d3e9f7", rock: "#a58bd1", rock2: "#8169b3", cap: "#fff", berry: "#ff4f4f", fx: "snow" },
  { name: "Sky Castle", from: 89, sky: ["#7cc6ff", "#fff1c2"], ice: "#f5fbff", ice2: "#d6e8f6", rock: "#c9b27a", rock2: "#a38b52", cap: "#ffffff", berry: "#ffb020", fx: "cloud" }];
const worldOf = n => { let w = 0; for (let i = 0; i < WORLDS.length; i++) if (n >= WORLDS[i].from) w = i; return w; };
const NEWS = { 12: "Honey stops you!", 23: "Don't fall in the water!", 34: "Arrows push you!", 45: "Magic holes teleport!" };

// ---------- шапочки ----------
const HATS = [
  { name: "None", cost: 0 }, { name: "Beanie", cost: 8 }, { name: "Bow", cost: 20 }, { name: "Flower", cost: 36 },
  { name: "Propeller", cost: 56 }, { name: "Chef", cost: 80 }, { name: "Wizard", cost: 110 }, { name: "Headphones", cost: 145 },
  { name: "Pirate", cost: 185 }, { name: "Crown", cost: 230 }, { name: "Halo", cost: 280 }];

// ---------- сохранение ----------
const KEY = "puff-slide-v1";
const DEF = { lv: 1, stars: [], hat: 0, music: true, sound: true, seen: 0, ver: 0 };
let save = JSON.parse(JSON.stringify(DEF));
async function loadSave() {
  if (YT) {
    try { const s = await YT.game.loadData(); if (s) Object.assign(save, JSON.parse(s)); } catch (e) { }
    try { const l = JSON.parse(localStorage.getItem(KEY)); if (l && (l.ver || 0) > (save.ver || 0)) Object.assign(save, l); } catch (e) { }
  } else save = await Kit.load(KEY, DEF);
  if (!Array.isArray(save.stars)) save.stars = [];
}
let saveT = 0;
function store() {
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    if (YT) {
      save.ver = (save.ver || 0) + 1; const s = JSON.stringify(save);
      try { localStorage.setItem(KEY, s); } catch (e) { }
      try { YT.game.saveData(s).catch(() => { }); } catch (e) { }
    } else Kit.store(KEY, save);
  }, 150);
}
const totalStars = () => save.stars.reduce((a, b) => a + (b || 0), 0);

// ---------- звук и музыка ----------
let ytAudio = true;
const applySound = () => Kit.setSound(save.sound && ytAudio || save.music && ytAudio);
const sfx = (f, d, v, t, f2, w) => { if (save.sound) Kit.tone(f, d, v, t, f2, w); };
const S = {
  swish() { if (save.sound) Kit.noise(.22, .07, 1800, .8); },
  bump() { sfx(140, .12, .12, "sine", 80); },
  eat(k) { const f = 660 * Math.pow(2, [0, 4, 7, 12, 16, 19][k % 6] / 12); sfx(f, .14, .14, "triangle"); sfx(f * 2, .1, .05, "sine", 0, .03); },
  honey() { sfx(260, .2, .1, "sine", 180); if (save.sound) Kit.noise(.15, .05, 600, 2); },
  splash() { if (save.sound) { Kit.noise(.5, .16, 900, .6); Kit.noise(.3, .08, 2500, 1, .05); } sfx(500, .3, .06, "sine", 150); },
  wind() { if (save.sound) Kit.noise(.3, .06, 1200, 3); sfx(400, .2, .04, "sine", 900); },
  warp() { sfx(300, .25, .09, "sine", 1200); sfx(900, .2, .05, "triangle", 300, .12); },
  win() { [0, 4, 7, 12, 16].forEach((s, i) => sfx(523 * Math.pow(2, s / 12), .35, .12, "triangle", 0, i * .09)); },
  star(i) { sfx(880 * Math.pow(2, [0, 4, 7][i] / 12), .3, .12, "sine"); sfx(1760 * Math.pow(2, [0, 4, 7][i] / 12), .2, .04, "triangle"); },
  tap() { sfx(700, .06, .07, "sine", 900); },
  oops() { sfx(400, .15, .08, "sine", 260); sfx(300, .2, .06, "sine", 200, .12); }
};
// весёлая музыка: маримба + бас + шейкер, своя тональность у каждого мира
const MUS = { next: 0, beat: 0, on: false };
const SCALE = [0, 2, 4, 7, 9];
const ROOTS = [0, 5, 2, 7, 3, 9, 4, 10, 0];
const CH = [[0, 4, 7], [5, 9, 12], [7, 11, 14], [0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14], [7, 11, 14]];
let melSeed = 1;
const MEL = Array.from({ length: 32 }, (_, i) => { melSeed = (melSeed * 9301 + 49297) % 233280; return i % 8 === 7 ? -1 : (melSeed / 233280 * 7 | 0) + (i % 4 === 0 ? 0 : 2); });
function musicTick() {
  const a = save.music && ytAudio && !paused ? Kit.audio() : null;
  if (!a) { MUS.next = 0; return; }
  const spb = 60 / (112 + worldIdx * 2) / 2;                  // восьмые
  if (MUS.next < a.currentTime) MUS.next = a.currentTime + .05;
  const root = 60 + ROOTS[worldIdx];
  while (MUS.next < a.currentTime + .25) {
    const b = MUS.beat, t = MUS.next - a.currentTime, bar = (b >> 3) % 8, ch = CH[bar];
    const hz = m => 440 * Math.pow(2, (m - 69) / 12);
    const quiet = mode === "play" ? 1 : .75;
    // маримба
    const m = MEL[b % 32];
    if (m >= 0 && (b % 2 === 0 || m % 3 === 0)) {
      const deg = SCALE[m % 5] + 12 * (m / 5 | 0);
      Kit.tone(hz(root + 12 + deg), .32, .05 * quiet, "sine", 0, t);
      Kit.tone(hz(root + 24 + deg), .12, .015 * quiet, "triangle", 0, t);
    }
    // аккорд-подушка в начале такта
    if (b % 8 === 0) ch.forEach(c => Kit.tone(hz(root + c), 1.6, .018 * quiet, "triangle", 0, t));
    // бас
    if (b % 4 === 0) Kit.tone(hz(root - 12 + ch[0] + (b % 8 === 4 ? 7 : 0)), .3, .07 * quiet, "sine", 0, t);
    // шейкер
    if (mode === "play" && b % 2 === 1) Kit.noise(.05, .012, 7000, 1, t);
    MUS.beat++; MUS.next += spb;
  }
}

// ---------- состояние игры ----------
let mode = "title";                    // title | map | play | win
let paused = false, worldIdx = 0;
let cur = 0, L = null, pos = 0, mask = 0, moves = 0, hist = [], usedHint = false, hintDir = -1;
let anim = null;                       // текущее движение
let eatT = [];                         // время, когда съедена вкусняшка (для анимации)
const puff = { x: 0, y: 0, sx: 1, sy: 1, dir: 2, blink: 0, happy: 0, sad: 0, look: [0, 0], vis: 1, spin: 0 };

function startLevel(n) {
  cur = n; L = parse(LEVELS[n].rows); L.par = LEVELS[n].par;
  pos = L.start; mask = 0; moves = 0; hist = []; usedHint = false; hintDir = -1; anim = null;
  eatT = L.fruits.map(() => -1);
  worldIdx = worldOf(n + 1);
  puff.x = pos % L.w; puff.y = (pos / L.w) | 0; puff.vis = 1; puff.sx = puff.sy = 1; puff.happy = 0; puff.sad = 0; puff.spin = 0;
  setMode("play"); layout(); updHud();
  const tip = NEWS[n + 1];
  $("swipe").hidden = n !== 0;
  if (tip) setTimeout(() => toast(tip, 2600), 400);
  levelT = now();
  parts.length = 0;
  document.querySelector('meta[name="theme-color"]').content = WORLDS[worldIdx].sky[0];
}
let levelT = 0;
function updHud() {
  $("hLv").textContent = "Level " + (cur + 1);
  const left = L.fruits.length - popcount(mask);
  $("hBer").textContent = left; $("hMov").textContent = moves; $("hPar").textContent = L.par;
  $("hUndo").classList.toggle("off", !hist.length);
}
const popcount = m => { let c = 0; while (m) { c += m & 1; m >>= 1; } return c; };

function tryMove(d) {
  if (mode !== "play" || paused || anim) return;
  const r = slide(L, pos, mask, d);
  $("swipe").hidden = true; hintDir = -1;
  if (!r) { puff.dir = d; bumpT = now(); bumpD = d; S.bump(); return; }
  hist.push({ pos, mask, moves });
  anim = { r, d, t0: now(), from: pos, i: 0, seg: 0, dead: r.dead };
  puff.dir = d; S.swish(); Kit.vib(8);
}
let bumpT = -9, bumpD = 0;
function undo() {
  if (mode !== "play" || paused || anim || !hist.length) return;
  const h = hist.pop(); pos = h.pos; mask = h.mask; moves = h.moves;
  for (let i = 0; i < L.fruits.length; i++) if (!(mask >> i & 1)) eatT[i] = -1;
  puff.x = pos % L.w; puff.y = (pos / L.w) | 0; S.tap(); updHud();
}
function restart() { if (mode === "play" && !anim) { S.tap(); startLevel(cur); } }
function hint() {
  if (mode !== "play" || paused || anim) return;
  const s = solve(L, pos, mask, 40);
  if (!s || !s.dirs.length) { toast("Try Undo!"); return; }
  usedHint = true; hintDir = s.dirs[0]; hintT = now(); S.tap();
  $("hHint").classList.remove("glow");
}
let hintT = 0;

// анимация движения по пути: клетки path, -1 = телепорт
const SPEED = 15;                       // клеток в секунду
function stepAnim(t) {
  const a = anim, p = a.r.path;
  const el = (t - a.t0) / 1000 * SPEED;
  // идём по сегментам
  while (a.seg < p.length - 1) {
    const segStart = a.segT || 0;
    if (p[a.seg + 1] === -1) {          // телепорт: короткая пауза
      if (!a.warp) { a.warp = t; S.warp(); burst(p[a.seg] % L.w + .5, (p[a.seg] / L.w | 0) + .5, "#b48cff", 14); }
      const k = (t - a.warp) / 260;
      puff.vis = k < .5 ? 1 - k * 2 : (k - .5) * 2;
      if (k < .5) return;
      a.seg += 2; a.warp = 0; a.segT = el;
      const q = p[a.seg]; puff.x = q % L.w; puff.y = q / L.w | 0;
      burst(puff.x + .5, puff.y + .5, "#b48cff", 14);
      if (k >= 1) puff.vis = 1;
      continue;
    }
    puff.vis = 1;
    const e = el - segStart;
    if (e < 1) {
      const A = p[a.seg], B = p[a.seg + 1];
      puff.x = A % L.w + (B % L.w - A % L.w) * e; puff.y = (A / L.w | 0) + ((B / L.w | 0) - (A / L.w | 0)) * e;
      const dx = B % L.w - A % L.w, dy = (B / L.w | 0) - (A / L.w | 0);
      puff.dir = dy < 0 ? 0 : dx > 0 ? 1 : dy > 0 ? 2 : 3;
      puff.sx = dx ? 1.18 : .88; puff.sy = dy ? 1.18 : .88;
      if (Math.random() < .5) dust(puff.x + .5, puff.y + .75);
      return;
    }
    // дошли до клетки B
    a.seg++; a.segT = segStart + 1;
    const c = p[a.seg], cell = L.cells[c];
    const fi = L.fruits.indexOf(c);
    if (fi >= 0 && eatT[fi] < 0) { eatT[fi] = t; S.eat(popcount(mask | a.eaten || 0)); a.eaten = (a.eaten || 0) | 1 << fi; burst(c % L.w + .5, (c / L.w | 0) + .5, WORLDS[worldIdx].berry, 16); puff.happy = t; Kit.vib(15); }
    if ("^>v<".includes(cell)) { S.wind(); burst(c % L.w + .5, (c / L.w | 0) + .5, "#ffffff", 8); }
  }
  // конец движения
  const end = p[p.length - 1];
  puff.x = end % L.w; puff.y = end / L.w | 0;
  if (a.dead) {
    if (!a.sink) { a.sink = t; S.splash(); splash(puff.x + .5, puff.y + .5); Kit.vib([20, 40, 20]); }
    const k = (t - a.sink) / 700;
    puff.vis = Math.max(0, 1 - k * 1.6); puff.sad = t;
    if (k < 1) return;
    // возвращаем на место до хода (без штрафа)
    for (let i = 0; i < L.fruits.length; i++) if ((a.eaten || 0) >> i & 1) eatT[i] = -1;
    const h = hist.pop(); pos = h.pos; mask = h.mask; moves = h.moves;
    puff.x = pos % L.w; puff.y = pos / L.w | 0; puff.vis = 1; puff.sx = 1.3; puff.sy = .7;
    anim = null; S.oops(); toast("Splash! Try again"); updHud(); return;
  }
  pos = end; mask = a.r.mask; moves++;
  anim = null; puff.sx = a.d % 2 ? .75 : 1.25; puff.sy = a.d % 2 ? 1.25 : .75; landT = t;
  if (L.cells[end] === "H") { S.honey(); burst(puff.x + .5, puff.y + .7, "#ffb92e", 10); }
  else S.bump();
  updHud();
  if (mask === (1 << L.fruits.length) - 1) winLevel();
}
let landT = -9;

function starsFor() { if (usedHint) return Math.min(2, moves <= L.par ? 3 : 2); return moves <= L.par ? 3 : moves <= L.par + 3 ? 2 : 1; }
function winLevel() {
  mode = "won"; puff.happy = now() + 99999;
  const st = starsFor(), before = totalStars();
  save.stars[cur] = Math.max(save.stars[cur] || 0, st);
  if (cur + 2 > save.lv) save.lv = Math.min(N, cur + 2);
  store(); S.win(); confetti();
  const after = totalStars(), newHat = HATS.find(h => h.cost > before && h.cost <= after);
  if (YT) try { YT.engagement.sendScore({ value: after }).catch(() => { }); } catch (e) { }
  Kit.setPlaying(false);
  const lvAt = cur;
  setTimeout(() => {
    if (mode !== "won" || cur !== lvAt) return;
    mode = "win"; show("win");
    const ss = [...$("wStars").children];
    ss.forEach(s => { s.classList.remove("on"); s.querySelector("use").setAttribute("href", "#i-star0"); });
    ss.forEach((s, i) => setTimeout(() => { s.classList.add("on"); if (i < st) { s.querySelector("use").setAttribute("href", "#i-star"); S.star(i); } }, 250 + i * 260));
    $("wTitle").textContent = ["Yay!", "Great!", "Super!", "Yummy!", "Awesome!", "Wow!"][cur % 6];
    $("wSub").textContent = st === 3 ? `Perfect! ${moves} moves` : `${moves} moves · best is ${L.par}`;
    $("wHat").hidden = !newHat; if (newHat) $("wHat").textContent = "🎉 New hat: " + newHat.name + "!";
    $("wNext").style.display = cur + 1 < N ? "" : "none";
    // реклама только вне YouTube и не чаще, чем раз в 3 уровня
    if (!YT && (cur + 1) % 3 === 0) Kit.interstitial();
  }, 900);
}

// ---------- частицы ----------
const parts = [];
function burst(x, y, col, n) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, s = 1.5 + Math.random() * 3; parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 1, life: .6 + Math.random() * .3, t: 0, col, r: .07 + Math.random() * .06, g: 6 }); } }
function dust(x, y) { parts.push({ x: x + (Math.random() - .5) * .3, y, vx: (Math.random() - .5), vy: -Math.random() * .6, life: .4, t: 0, col: "#ffffff", r: .06 + Math.random() * .05, g: 0 }); }
function splash(x, y) { for (let i = 0; i < 26; i++) { const a = -Math.PI / 2 + (Math.random() - .5) * 2.2, s = 2 + Math.random() * 4; parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: .8, t: 0, col: i % 2 ? "#7fd3ff" : "#ffffff", r: .06 + Math.random() * .07, g: 12 }); } }
const confs = [];
function confetti() { const cols = ["#ff6fa5", "#ffc93d", "#3fa9ff", "#3ccf7a", "#9b6bff"]; for (let i = 0; i < 90; i++) confs.push({ x: Math.random() * VW, y: -20 - Math.random() * VH * .5, vx: (Math.random() - .5) * 120, vy: 120 + Math.random() * 200, r: Math.random() * 6.28, vr: (Math.random() - .5) * 10, c: cols[i % 5], s: 6 + Math.random() * 6 }); }

// ---------- рисование ----------
let VW = 0, VH = 0, DPR = 1, TS = 40, OX = 0, OY = 0;
function layout() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  VW = innerWidth; VH = innerHeight;
  cv.width = VW * DPR | 0; cv.height = VH * DPR | 0;
  if (!L) return;
  const top = 108, bot = 96, side = 14;
  TS = Math.floor(Math.min((VW - side * 2) / L.w, (VH - top - bot) / L.h, 76));
  OX = Math.round((VW - TS * L.w) / 2); OY = Math.round(top + (VH - top - bot - TS * L.h) / 2);
}
addEventListener("resize", layout);
const now = () => performance.now();
const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); };

// фон: небо + холмы + погода
const bgFx = Array.from({ length: 34 }, () => ({ x: Math.random(), y: Math.random(), s: .5 + Math.random(), p: Math.random() * 6.28 }));
function drawBg(t, W) {
  const g = ctx.createLinearGradient(0, 0, 0, VH); g.addColorStop(0, W.sky[0]); g.addColorStop(1, W.sky[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  const dark = W.fx === "star";
  // далёкие холмы
  for (let k = 0; k < 2; k++) {
    ctx.fillStyle = dark ? (k ? "rgba(255,255,255,.07)" : "rgba(255,255,255,.04)") : (k ? "rgba(255,255,255,.55)" : "rgba(255,255,255,.35)");
    ctx.beginPath(); ctx.moveTo(0, VH);
    for (let x = 0; x <= VW + 20; x += 20) ctx.lineTo(x, VH * (.72 + k * .08) + Math.sin(x / (140 - k * 30) + k * 2 + t * .00005) * 26);
    ctx.lineTo(VW, VH); ctx.fill();
  }
  for (const f of bgFx) {
    const x = ((f.x * VW + Math.sin(t / 1600 + f.p) * 20) % VW + VW) % VW;
    let y = f.y * VH;
    if (W.fx === "snow" || W.fx === "leaf" || W.fx === "heart") y = ((f.y + t * .00003 * f.s) % 1) * VH;
    if (W.fx === "bubble") y = (1 - ((f.y + t * .00003 * f.s) % 1)) * VH;
    if (W.fx === "cloud") { const cx = ((f.x + t * .000008 * f.s) % 1.2 - .1) * VW; if (f.s > 1.2) cloud(cx, f.y * VH * .6, 30 * f.s); continue; }
    ctx.save(); ctx.translate(x, y); ctx.globalAlpha = .7;
    if (W.fx === "snow") { ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(0, 0, 2.5 * f.s, 0, 6.28); ctx.fill(); }
    else if (W.fx === "leaf") { ctx.rotate(t / 900 * f.s + f.p); ctx.fillStyle = W.name === "Honey Grove" ? "#ffb347" : "#7ccf5a"; ctx.beginPath(); ctx.ellipse(0, 0, 6 * f.s, 3 * f.s, 0, 0, 6.28); ctx.fill(); }
    else if (W.fx === "bubble") { ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 5 * f.s, 0, 6.28); ctx.stroke(); }
    else if (W.fx === "star") { ctx.globalAlpha = .5 + .5 * Math.sin(t / 400 + f.p); ctx.fillStyle = "#fff6c8"; star5(0, 0, 3 * f.s, 1.3 * f.s); }
    else if (W.fx === "heart") { ctx.rotate(Math.sin(t / 700 + f.p) * .4); ctx.fillStyle = "#ff8cc0"; heart(0, 0, 5 * f.s); }
    ctx.restore();
  }
}
function cloud(x, y, r) { ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.28); ctx.arc(x + r, y + r * .2, r * .8, 0, 6.28); ctx.arc(x - r, y + r * .25, r * .7, 0, 6.28); ctx.fill(); }
function star5(x, y, R, r) { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r : R; ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } ctx.closePath(); ctx.fill(); }
function heart(x, y, s) { ctx.beginPath(); ctx.moveTo(x, y + s * .9); ctx.bezierCurveTo(x - s * 1.6, y - s * .2, x - s * .6, y - s * 1.4, x, y - s * .4); ctx.bezierCurveTo(x + s * .6, y - s * 1.4, x + s * 1.6, y - s * .2, x, y + s * .9); ctx.fill(); }

function drawBoard(t, W) {
  const { w, h, cells } = L, s = TS;
  // тень и подложка поля
  ctx.fillStyle = "rgba(30,50,110,.18)"; rr(OX - 8, OY - 2, w * s + 16, h * s + 16, 22); ctx.fill();
  ctx.fillStyle = W.ice2; rr(OX - 8, OY - 8, w * s + 16, h * s + 16, 22); ctx.fill();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, c = cells[i], px = OX + x * s, py = OY + y * s;
    ctx.fillStyle = (x + y) % 2 ? W.ice : shade(W.ice, -6);
    rr(px + 1, py + 1, s - 2, s - 2, s * .18); ctx.fill();
    // блик на льду
    ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.fillRect(px + s * .18, py + s * .2, s * .22, s * .05);
    if (c === "H") drawHoney(px, py, s, t);
    else if (c === "W") drawWater(px, py, s, t);
    else if ("^>v<".includes(c)) drawArrow(px, py, s, "^>v<".indexOf(c), t);
    else if (c === "O") drawPortal(px, py, s, t);
  }
  // подсказка
  if (hintDir >= 0) {
    const k = (Math.sin((t - hintT) / 160) + 1) / 2;
    const cx = OX + (puff.x + .5) * s + DIRS[hintDir][0] * s * (.85 + k * .3), cy = OY + (puff.y + .5) * s + DIRS[hintDir][1] * s * (.85 + k * .3);
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(hintDir * Math.PI / 2);
    ctx.fillStyle = "#ffc93d"; ctx.strokeStyle = "#c47a00"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, -s * .34); ctx.lineTo(s * .3, 0); ctx.lineTo(s * .12, 0); ctx.lineTo(s * .12, s * .3); ctx.lineTo(-s * .12, s * .3); ctx.lineTo(-s * .12, 0); ctx.lineTo(-s * .3, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  // камни (рисуем после пола, по строкам, чтобы шапка снега была сверху)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (cells[y * w + x] === "#") drawRock(OX + x * s, OY + y * s, s, W, x * 7 + y * 3);
  // ягоды
  L.fruits.forEach((fi, k) => {
    const et = eatT[k]; let sc = 1;
    if (et >= 0) { sc = 1 - (t - et) / 220; if (sc <= 0) return; }
    const x = OX + (fi % w + .5) * s, y = OY + ((fi / w | 0) + .5) * s + Math.sin(t / 300 + k) * s * .05;
    drawBerry(x, y, s * .3 * sc, W.berry, k);
  });
}
const shade = (hex, d) => { const n = parseInt(hex.slice(1), 16); const c = v => Math.max(0, Math.min(255, v + d)); return `rgb(${c(n >> 16)},${c(n >> 8 & 255)},${c(n & 255)})`; };
function drawRock(px, py, s, W, seed) {
  const j = (seed % 5) / 5;
  ctx.fillStyle = "rgba(30,50,110,.2)"; ctx.beginPath(); ctx.ellipse(px + s / 2, py + s * .86, s * .42, s * .12, 0, 0, 6.28); ctx.fill();
  ctx.fillStyle = W.rock2; rr(px + s * .06, py + s * .1, s * .88, s * .8, s * .3); ctx.fill();
  ctx.fillStyle = W.rock; rr(px + s * .06, py + s * .06, s * .88, s * .7, s * .3); ctx.fill();
  ctx.fillStyle = W.cap; ctx.beginPath();
  ctx.moveTo(px + s * .1, py + s * .3); ctx.quadraticCurveTo(px + s * .1, py + s * .07, px + s * .35, py + s * .07); ctx.lineTo(px + s * .65, py + s * .07);
  ctx.quadraticCurveTo(px + s * .9, py + s * .07, px + s * .9, py + s * .3);
  ctx.quadraticCurveTo(px + s * (.7 + j * .1), py + s * .4, px + s * .55, py + s * .3); ctx.quadraticCurveTo(px + s * .4, py + s * .42, px + s * .1, py + s * .3); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.beginPath(); ctx.ellipse(px + s * .3, py + s * .2, s * .08, s * .04, -.4, 0, 6.28); ctx.fill();
}
function drawBerry(x, y, r, col, k) {
  ctx.fillStyle = "rgba(30,50,110,.18)"; ctx.beginPath(); ctx.ellipse(x, y + r * 1.15, r * .9, r * .3, 0, 0, 6.28); ctx.fill();
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.28); ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,.12)"; ctx.beginPath(); ctx.arc(x + r * .2, y + r * .2, r * .75, 0, 6.28); ctx.fill();
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x - r * .1, y - r * .1, r * .78, 0, 6.28); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.8)"; ctx.beginPath(); ctx.arc(x - r * .38, y - r * .35, r * .22, 0, 6.28); ctx.fill();
  ctx.fillStyle = "#3ccf7a"; ctx.beginPath(); ctx.ellipse(x - r * .35, y - r * 1.05, r * .45, r * .2, -.5, 0, 6.28); ctx.ellipse(x + r * .35, y - r * 1.05, r * .45, r * .2, .5, 0, 6.28); ctx.fill();
}
function drawHoney(px, py, s, t) {
  ctx.fillStyle = "#ffb92e"; ctx.beginPath();
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28, r = s * (.36 + .05 * Math.sin(i * 2.3 + t / 500)); ctx.lineTo(px + s / 2 + Math.cos(a) * r, py + s / 2 + Math.sin(a) * r * .85); }
  ctx.fill(); ctx.fillStyle = "#ffd76a"; ctx.beginPath(); ctx.ellipse(px + s * .42, py + s * .42, s * .16, s * .09, -.4, 0, 6.28); ctx.fill();
}
function drawWater(px, py, s, t) {
  ctx.fillStyle = "#2f8fe0"; rr(px + s * .06, py + s * .06, s * .88, s * .88, s * .3); ctx.fill();
  ctx.fillStyle = "#56b4ff"; rr(px + s * .12, py + s * .14, s * .76, s * .72, s * .26); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,.7)"; ctx.lineWidth = Math.max(1.5, s * .04);
  for (let k = 0; k < 2; k++) { const r = ((t / 1400 + k * .5) % 1); ctx.globalAlpha = 1 - r; ctx.beginPath(); ctx.ellipse(px + s / 2, py + s / 2, s * .32 * r, s * .2 * r, 0, 0, 6.28); ctx.stroke(); }
  ctx.globalAlpha = 1;
}
function drawArrow(px, py, s, d, t) {
  ctx.save(); ctx.translate(px + s / 2, py + s / 2); ctx.rotate(d * Math.PI / 2);
  ctx.fillStyle = "#b6f0a0"; rr(-s * .4, -s * .4, s * .8, s * .8, s * .22); ctx.fill();
  const o = ((t / 500) % 1) * s * .2;
  for (let k = 0; k < 2; k++) {
    ctx.fillStyle = k ? "#2fb36a" : "rgba(47,179,106,.45)"; const yy = s * .12 - o - k * s * .22 + s * .1;
    ctx.beginPath(); ctx.moveTo(0, yy - s * .22); ctx.lineTo(s * .24, yy); ctx.lineTo(s * .12, yy); ctx.lineTo(0, yy - s * .1); ctx.lineTo(-s * .12, yy); ctx.lineTo(-s * .24, yy); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}
function drawPortal(px, py, s, t) {
  ctx.save(); ctx.translate(px + s / 2, py + s / 2);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, s * .42); g.addColorStop(0, "#2a145c"); g.addColorStop(.7, "#7a4cff"); g.addColorStop(1, "rgba(180,140,255,0)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, s * .42, 0, 6.28); ctx.fill();
  ctx.rotate(t / 400); ctx.fillStyle = "#fff6c8";
  for (let k = 0; k < 5; k++) { ctx.rotate(6.28 / 5); star5(s * .24, 0, s * .06, s * .025); }
  ctx.restore();
}

// пушистик Puff
function drawPuff(t, cx, cy, r, opt = {}) {
  const sx = opt.sx || 1, sy = opt.sy || 1, look = opt.look || [0, 0];
  ctx.save(); ctx.translate(cx, cy);
  // тень
  ctx.fillStyle = "rgba(30,50,110,.2)"; ctx.beginPath(); ctx.ellipse(0, r * .95, r * .85 * sx, r * .22, 0, 0, 6.28); ctx.fill();
  ctx.scale(sx, sy); ctx.translate(0, (1 - sy) * r * .9);
  if (opt.spin) ctx.rotate(opt.spin);
  // лапки
  ctx.fillStyle = "#ffd3e3"; ctx.beginPath(); ctx.ellipse(-r * .4, r * .82, r * .24, r * .15, 0, 0, 6.28); ctx.ellipse(r * .4, r * .82, r * .24, r * .15, 0, 0, 6.28); ctx.fill();
  // пушистое тело
  ctx.fillStyle = "#ffffff";
  ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.28, q = r * (1 + .06 * Math.sin(i * 3 + t / 300)); ctx.arc(Math.cos(a) * q * .82, Math.sin(a) * q * .82, r * .28, 0, 6.28); } ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, r * .9, 0, 6.28); ctx.fill();
  ctx.fillStyle = "rgba(160,190,230,.35)"; ctx.beginPath(); ctx.ellipse(r * .1, r * .45, r * .7, r * .38, 0, 0, 3.14); ctx.fill();
  // ушки
  ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.ellipse(-r * .55, -r * .82, r * .2, r * .3, -.5, 0, 6.28); ctx.ellipse(r * .55, -r * .82, r * .2, r * .3, .5, 0, 6.28); ctx.fill();
  ctx.fillStyle = "#ffc2d8"; ctx.beginPath(); ctx.ellipse(-r * .55, -r * .8, r * .1, r * .17, -.5, 0, 6.28); ctx.ellipse(r * .55, -r * .8, r * .1, r * .17, .5, 0, 6.28); ctx.fill();
  // лицо
  const lx = look[0] * r * .14, ly = look[1] * r * .1;
  const happy = opt.happy, sad = opt.sad, blink = opt.blink;
  ctx.fillStyle = "#2b2f4a"; ctx.strokeStyle = "#2b2f4a"; ctx.lineCap = "round"; ctx.lineWidth = r * .1;
  for (const e of [-1, 1]) {
    const ex = e * r * .32 + lx, ey = -r * .12 + ly;
    if (happy) { ctx.beginPath(); ctx.arc(ex, ey + r * .06, r * .13, 3.5, 5.9); ctx.stroke(); }
    else if (blink) { ctx.beginPath(); ctx.moveTo(ex - r * .12, ey); ctx.lineTo(ex + r * .12, ey); ctx.stroke(); }
    else {
      ctx.beginPath(); ctx.ellipse(ex, ey, r * .14, r * .18, 0, 0, 6.28); ctx.fill();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(ex - r * .04, ey - r * .07, r * .055, 0, 6.28); ctx.arc(ex + r * .05, ey + r * .05, r * .025, 0, 6.28); ctx.fill(); ctx.fillStyle = "#2b2f4a";
      if (sad) { ctx.lineWidth = r * .06; ctx.beginPath(); ctx.moveTo(ex - e * r * .15, ey - r * .3); ctx.lineTo(ex + e * r * .05, ey - r * .24); ctx.stroke(); ctx.lineWidth = r * .1; }
    }
  }
  // румянец
  ctx.fillStyle = "rgba(255,120,170,.45)"; ctx.beginPath(); ctx.ellipse(-r * .55 + lx, r * .12 + ly, r * .14, r * .08, 0, 0, 6.28); ctx.ellipse(r * .55 + lx, r * .12 + ly, r * .14, r * .08, 0, 0, 6.28); ctx.fill();
  // рот
  ctx.lineWidth = r * .07;
  if (happy) { ctx.fillStyle = "#ff5c8a"; ctx.beginPath(); ctx.arc(lx, r * .12 + ly, r * .16, 0, 3.14); ctx.closePath(); ctx.fill(); }
  else if (sad) { ctx.beginPath(); ctx.arc(lx, r * .3 + ly, r * .1, 3.5, 5.9); ctx.stroke(); }
  else { ctx.beginPath(); ctx.arc(lx - r * .07, r * .1 + ly, r * .07, .2, 2.9); ctx.arc(lx + r * .07, r * .1 + ly, r * .07, .2, 2.9); ctx.stroke(); }
  drawHat(opt.hat || 0, r, t);
  ctx.restore();
}
function drawHat(h, r, t) {
  if (!h) return;
  ctx.save(); ctx.lineWidth = r * .06; ctx.lineJoin = "round";
  const top = -r * .86;
  if (h === 1) {   // шапка-бини
    ctx.fillStyle = "#ff6fa5"; ctx.beginPath(); ctx.arc(0, top + r * .12, r * .6, 3.14, 6.28); ctx.fill();
    ctx.fillStyle = "#e0457f"; rr(-r * .66, top + r * .05, r * 1.32, r * .2, r * .1); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(0, top - r * .5, r * .16, 0, 6.28); ctx.fill();
  } else if (h === 2) {  // бант
    ctx.fillStyle = "#ff4f7b"; ctx.save(); ctx.translate(r * .42, top + r * .05); ctx.rotate(-.3);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-r * .34, -r * .2); ctx.lineTo(-r * .34, r * .2); ctx.closePath(); ctx.moveTo(0, 0); ctx.lineTo(r * .34, -r * .2); ctx.lineTo(r * .34, r * .2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#e0245e"; ctx.beginPath(); ctx.arc(0, 0, r * .09, 0, 6.28); ctx.fill(); ctx.restore();
  } else if (h === 3) {  // цветок
    ctx.save(); ctx.translate(-r * .35, top + r * .02); ctx.rotate(t / 2000);
    ctx.fillStyle = "#ffd23f"; for (let i = 0; i < 5; i++) { ctx.rotate(1.2566); ctx.beginPath(); ctx.ellipse(r * .16, 0, r * .14, r * .09, 0, 0, 6.28); ctx.fill(); }
    ctx.fillStyle = "#ff7a2f"; ctx.beginPath(); ctx.arc(0, 0, r * .1, 0, 6.28); ctx.fill(); ctx.restore();
  } else if (h === 4) {  // кепка с пропеллером
    ctx.fillStyle = "#3fa9ff"; ctx.beginPath(); ctx.arc(0, top + r * .16, r * .52, 3.14, 6.28); ctx.fill();
    ctx.fillStyle = "#ffc93d"; ctx.beginPath(); ctx.arc(0, top + r * .16, r * .52, 3.6, 4.6); ctx.lineTo(0, top + r * .16); ctx.fill();
    ctx.strokeStyle = "#555"; ctx.beginPath(); ctx.moveTo(0, top - r * .36); ctx.lineTo(0, top - r * .5); ctx.stroke();
    const k = Math.cos(t / 60); ctx.fillStyle = "#ff4f7b"; ctx.beginPath(); ctx.ellipse(0, top - r * .52, r * .45 * Math.abs(k) + r * .03, r * .07, 0, 0, 6.28); ctx.fill();
  } else if (h === 5) {  // колпак повара
    ctx.fillStyle = "#fff"; ctx.strokeStyle = "#d5dcec";
    ctx.beginPath(); ctx.arc(-r * .25, top - r * .3, r * .28, 0, 6.28); ctx.arc(r * .25, top - r * .3, r * .28, 0, 6.28); ctx.arc(0, top - r * .45, r * .3, 0, 6.28); ctx.fill();
    rr(-r * .38, top - r * .25, r * .76, r * .35, r * .06); ctx.fill(); ctx.stroke();
  } else if (h === 6) {  // шляпа волшебника
    ctx.fillStyle = "#6a4cff"; ctx.beginPath(); ctx.moveTo(-r * .5, top + r * .12); ctx.quadraticCurveTo(r * .05, top - r * .4, r * .35, top - r * 1.05); ctx.quadraticCurveTo(r * .2, top - r * .4, r * .5, top + r * .12); ctx.fill();
    ctx.fillStyle = "#4b33c4"; ctx.beginPath(); ctx.ellipse(0, top + r * .12, r * .7, r * .14, 0, 0, 6.28); ctx.fill();
    ctx.fillStyle = "#ffd23f"; star5(r * .02, top - r * .25, r * .12, r * .05); star5(r * .25, top - r * .6, r * .07, r * .03);
  } else if (h === 7) {  // наушники
    ctx.strokeStyle = "#3a3f63"; ctx.lineWidth = r * .1; ctx.beginPath(); ctx.arc(0, -r * .1, r * .88, 3.4, 6.03); ctx.stroke();
    ctx.fillStyle = "#ff6fa5"; rr(-r * 1.02, -r * .35, r * .26, r * .5, r * .12); ctx.fill(); rr(r * .76, -r * .35, r * .26, r * .5, r * .12); ctx.fill();
  } else if (h === 8) {  // пиратская шляпа
    ctx.fillStyle = "#2b2f4a"; ctx.beginPath(); ctx.moveTo(-r * .8, top + r * .1); ctx.quadraticCurveTo(-r * .5, top - r * .55, 0, top - r * .3); ctx.quadraticCurveTo(r * .5, top - r * .55, r * .8, top + r * .1); ctx.quadraticCurveTo(0, top - r * .05, -r * .8, top + r * .1); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(0, top - r * .15, r * .1, 0, 6.28); ctx.fill();
    ctx.fillStyle = "#ffc93d"; ctx.fillRect(-r * .7, top + r * .02, r * 1.4, r * .04);
  } else if (h === 9) {  // корона
    ctx.fillStyle = "#ffc93d"; ctx.strokeStyle = "#e19c00";
    ctx.beginPath(); ctx.moveTo(-r * .45, top + r * .12); ctx.lineTo(-r * .5, top - r * .35); ctx.lineTo(-r * .22, top - r * .1); ctx.lineTo(0, top - r * .45); ctx.lineTo(r * .22, top - r * .1); ctx.lineTo(r * .5, top - r * .35); ctx.lineTo(r * .45, top + r * .12); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ff4f7b"; ctx.beginPath(); ctx.arc(0, top - r * .02, r * .07, 0, 6.28); ctx.fill(); ctx.fillStyle = "#3fa9ff"; ctx.beginPath(); ctx.arc(-r * .26, top + r * .02, r * .05, 0, 6.28); ctx.arc(r * .26, top + r * .02, r * .05, 0, 6.28); ctx.fill();
  } else if (h === 10) { // нимб
    ctx.strokeStyle = "#ffd23f"; ctx.lineWidth = r * .1; ctx.shadowColor = "#fff2a0"; ctx.shadowBlur = r * .5;
    ctx.beginPath(); ctx.ellipse(0, top - r * .3 + Math.sin(t / 400) * r * .05, r * .45, r * .12, 0, 0, 6.28); ctx.stroke();
  }
  ctx.restore();
}

function frame() {
  const t = now(), dt = Math.min(.05, (t - (frame.lt || t)) / 1000); frame.lt = t;
  musicTick();
  const W = WORLDS[worldIdx];
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  drawBg(t, W);
  if (L && (mode === "play" || mode === "won" || mode === "win")) {
    if (anim && !paused) stepAnim(t);
    drawBoard(t, W);
    // пушистик
    puff.sx += (1 - puff.sx) * Math.min(1, dt * 10); puff.sy += (1 - puff.sy) * Math.min(1, dt * 10);
    let bx = 0, by = 0; const bk = (t - bumpT) / 200;
    if (bk < 1) { const a = Math.sin(bk * Math.PI) * TS * .12; bx = DIRS[bumpD][0] * a; by = DIRS[bumpD][1] * a; }
    const blink = (t % 3200) < 120;
    const lk = [DIRS[puff.dir][0], DIRS[puff.dir][1]];
    const hop = mode === "won" || mode === "win" ? Math.abs(Math.sin(t / 180)) * TS * .25 : 0;
    if (puff.vis > 0) {
      ctx.globalAlpha = Math.min(1, puff.vis);
      drawPuff(t, OX + (puff.x + .5) * TS + bx, OY + (puff.y + .5) * TS + by - hop, TS * .36 * (.4 + .6 * puff.vis),
        { sx: puff.sx, sy: puff.sy, look: lk, blink, happy: t - puff.happy < 500 || mode !== "play", sad: t - puff.sad < 900, hat: save.hat });
      ctx.globalAlpha = 1;
    }
  } else {
    // титул / карта: большой пушистик катается
    const r = Math.min(VW, VH) * .14, cx = VW / 2 + Math.sin(t / 1500) * VW * .12, cy = VH * .55;
    const sq = 1 + Math.sin(t / 250) * .04;
    if (mode === "title") {
      drawPuff(t, cx, cy, r, { sx: sq, sy: 2 - sq, look: [Math.cos(t / 1500), 0], blink: (t % 3000) < 130, happy: (t % 6000) > 4500, hat: save.hat });
      // ягодки вокруг
      for (let i = 0; i < 5; i++) { const a = t / 2000 + i * 1.2566; drawBerry(VW / 2 + Math.cos(a) * r * 2.3, cy + Math.sin(a) * r * .9, r * .2, WORLDS[i * 2].berry, i); }
    }
  }
  // частицы
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.t += dt; if (p.t > p.life) { parts.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.g * dt;
    ctx.globalAlpha = 1 - p.t / p.life; ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(OX + p.x * TS, OY + p.y * TS, p.r * TS, 0, 6.28); ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (let i = confs.length - 1; i >= 0; i--) {
    const c = confs[i]; c.x += c.vx * dt; c.y += c.vy * dt; c.r += c.vr * dt; if (c.y > VH + 20) { confs.splice(i, 1); continue; }
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.r); ctx.fillStyle = c.c; ctx.fillRect(-c.s / 2, -c.s / 4, c.s, c.s / 2); ctx.restore();
  }
  if (!frame.first) { frame.first = 1; if (YT) try { YT.game.firstFrameReady(); } catch (e) { } }
  requestAnimationFrame(frame);
}

// ---------- экраны ----------
const LAYERS = ["title", "map", "hud", "pauseCard", "win", "ward"];
function show(...ids) { LAYERS.forEach(l => $(l).hidden = !ids.includes(l)); }
function setMode(m) {
  mode = m; paused = false; $("toast").classList.remove("show");
  if (m === "title") { show("title"); updTitle(); }
  if (m === "map") { show("map"); buildMap(); }
  if (m === "play") show("hud");
  Kit.setPlaying(m === "play");
  if (m !== "play") worldIdx = m === "title" ? 0 : worldIdx;
}
function updTitle() {
  $("tStars").textContent = totalStars();
  $("bPlayT").textContent = save.lv > 1 ? "Play  " + Math.min(save.lv, N) : "Play";
  $("bMusic").classList.toggle("off", !save.music); $("bSound").classList.toggle("off", !save.sound);
  $("pMusic").classList.toggle("off", !save.music); $("pSound").classList.toggle("off", !save.sound);
}
const SVG = (id, cls = "") => `<svg class="${cls}"><use href="#${id}"/></svg>`;
function buildMap() {
  $("mStars").textContent = totalStars();
  let h = "";
  WORLDS.forEach((W, wi) => {
    const to = (WORLDS[wi + 1] ? WORLDS[wi + 1].from : N + 1) - 1;
    let got = 0; for (let n = W.from; n <= to; n++) got += save.stars[n - 1] || 0;
    h += `<div class="world"><h3><span class="dot" style="background:linear-gradient(${W.sky[0]},${W.berry})"></span>${W.name}<small>${SVG("i-star")} ${got}/${(to - W.from + 1) * 3}</small></h3><div class="lvls">`;
    for (let n = W.from; n <= to; n++) {
      const open = n <= save.lv, st = save.stars[n - 1] || 0;
      h += open ? `<button class="lv${n === save.lv ? " cur" : ""}" data-n="${n - 1}" style="background:${W.berry}">${n}<span class="st">${[0, 1, 2].map(i => SVG(i < st ? "i-star" : "i-star0")).join("")}</span></button>`
        : `<button class="lv lock" disabled>${SVG("i-lock", "lk")}</button>`;
    }
    h += `</div></div>`;
  });
  const list = $("mapList"); list.innerHTML = h;
  const c = list.querySelector(".cur"); if (c) list.scrollTop = c.offsetTop - list.clientHeight / 2;
  worldIdx = worldOf(Math.min(save.lv, N));
}
$("mapList").addEventListener("click", e => { const b = e.target.closest(".lv[data-n]"); if (b) { S.tap(); startLevel(+b.dataset.n); } });
function buildWard() {
  const tot = totalStars(), box = $("hats"); box.innerHTML = "";
  HATS.forEach((h, i) => {
    const b = document.createElement("button"), open = tot >= h.cost;
    b.className = "hat" + (i === save.hat ? " sel" : "") + (open ? "" : " lock");
    const c = document.createElement("canvas"); c.width = c.height = 144; b.appendChild(c);
    const lab = document.createElement("span"); lab.innerHTML = open ? h.name : SVG("i-star") + " " + h.cost; b.appendChild(lab);
    const old = ctx; ctx = c.getContext("2d"); drawPuff(0, 72, 80, 42, { hat: i, happy: i === save.hat }); ctx = old; // превью тем же кодом
    b.onclick = () => { if (!open) { toast("Need " + (h.cost - tot) + " more stars"); S.oops(); return; } save.hat = i; store(); S.tap(); buildWard(); };
    box.appendChild(b);
  });
}

let toastT = 0;
function toast(s, ms = 1600) { const el = $("toast"); el.textContent = s; el.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("show"), ms); }

function pause(on) {
  if (mode !== "play" && on) return;
  paused = on; $("pauseCard").hidden = !on; Kit.setPlaying(!on && mode === "play");
  if (on) updTitle();
}

// ---------- ввод ----------
const tapBtn = (id, fn) => $(id).addEventListener("click", () => { Kit.audio(); fn(); });
tapBtn("bPlay", () => { S.tap(); startLevel(Math.min(save.lv, N) - 1); });
tapBtn("bLevels", () => { S.tap(); setMode("map"); });
tapBtn("bWard", () => { S.tap(); buildWard(); $("ward").hidden = false; });
tapBtn("wdBack", () => { S.tap(); $("ward").hidden = true; updTitle(); });
tapBtn("mBack", () => { S.tap(); setMode("title"); });
const togMusic = () => { save.music = !save.music; store(); applySound(); updTitle(); S.tap(); };
const togSound = () => { save.sound = !save.sound; store(); applySound(); updTitle(); S.tap(); };
tapBtn("bMusic", togMusic); tapBtn("pMusic", togMusic); tapBtn("bSound", togSound); tapBtn("pSound", togSound);
tapBtn("hPause", () => { S.tap(); pause(true); });
tapBtn("pResume", () => { S.tap(); pause(false); });
tapBtn("pLevels", () => { S.tap(); setMode("map"); });
tapBtn("hUndo", undo); tapBtn("hRestart", restart); tapBtn("hHint", hint);
tapBtn("wNext", () => { S.tap(); if (cur + 1 < N) startLevel(cur + 1); });
tapBtn("wRetry", () => { S.tap(); startLevel(cur); });
tapBtn("wLevels", () => { S.tap(); setMode("map"); });

let sw = null;
cv.addEventListener("pointerdown", e => { Kit.audio(); sw = { x: e.clientX, y: e.clientY, done: false }; });
addEventListener("pointermove", e => {
  if (!sw || sw.done) return;
  const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
  if (Math.hypot(dx, dy) > 22) { sw.done = true; tryMove(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0)); }
});
addEventListener("pointerup", e => {
  // короткое касание рядом с пушистиком: двигаем в сторону касания
  if (sw && !sw.done && mode === "play" && L) {
    const px = OX + (puff.x + .5) * TS, py = OY + (puff.y + .5) * TS, dx = e.clientX - px, dy = e.clientY - py;
    if (Math.hypot(dx, dy) > TS * .6) tryMove(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0));
  }
  sw = null;
});
const KEYS = { ArrowUp: 0, KeyW: 0, ArrowRight: 1, KeyD: 1, ArrowDown: 2, KeyS: 2, ArrowLeft: 3, KeyA: 3 };
addEventListener("keydown", e => {
  Kit.audio();
  if (e.code in KEYS) { e.preventDefault(); tryMove(KEYS[e.code]); }
  else if (e.code === "KeyZ" || e.code === "Backspace") undo();
  else if (e.code === "KeyR") restart();
  else if (e.code === "KeyH") hint();
  else if (e.code === "Escape" || e.code === "KeyP") { if (mode === "play") pause(!paused); }
  else if ((e.code === "Enter" || e.code === "Space") && mode === "win" && cur + 1 < N) startLevel(cur + 1);
});
// застрял надолго — подсветим подсказку
setInterval(() => { if (mode === "play" && !paused && now() - levelT > 45000 && hintDir < 0) $("hHint").classList.add("glow"); }, 3000);

// ---------- старт ----------
(async () => {
  await Kit.init();
  Kit.onPause = p => { if (p) pause(true); };
  if (YT) {
    try { ytAudio = YT.system.isAudioEnabled(); YT.system.onAudioEnabledChange(on => { ytAudio = on; applySound(); }); } catch (e) { }
    try { YT.system.onPause(() => { pause(true); Kit.setSound(false); }); YT.system.onResume(() => applySound()); } catch (e) { }
  }
  await loadSave();
  applySound(); layout(); setMode("title");
  requestAnimationFrame(frame);
  requestAnimationFrame(() => { if (YT) try { YT.game.gameReady(); } catch (e) { } Kit.ready(); });
})();

window.__ps = { LEVELS, get mode() { return mode; }, get save() { return save; }, startLevel, tryMove, get L() { return L; }, get anim() { return anim; }, get moves() { return moves; }, solve, get pos() { return pos; }, get mask() { return mask; } };
