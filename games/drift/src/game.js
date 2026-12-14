(() => {
"use strict";
const $ = id => document.getElementById(id);
const { hypot, min, max, random: rnd, sin, cos, atan2, PI, abs, round, floor, sign } = Math;
const TAU = PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// ---------------------------------------------------------------- машины: кузов, полоса, форма (0 спорт, 1 маслкар, 2 формула, 3 фургон, 4 багги)
const CARS = [
  { n: "Rookie", c: "#ff3d5a", s: "#ffffff", f: 0, price: 0 },
  { n: "Lime", c: "#7ed957", s: "#1d2433", f: 0, price: 0 },
  { n: "Sky", c: "#2f80ff", s: "#ffffff", f: 1, price: 60 },
  { n: "Sunny", c: "#ffc83d", s: "#1d2433", f: 4, price: 100 },
  { n: "Grape", c: "#8b5cf6", s: "#ffd166", f: 0, price: 150 },
  { n: "Mint", c: "#2ed3b7", s: "#ffffff", f: 3, price: 200 },
  { n: "Bolt", c: "#ff8a00", s: "#1d2433", f: 2, price: 300 },
  { n: "Night", c: "#2b3140", s: "#ff3d5a", f: 1, price: 400 },
  { n: "Bubblegum", c: "#ff7ac6", s: "#ffffff", f: 4, price: 500 },
  { n: "Ghost", c: "#f1f3f7", s: "#2f80ff", f: 2, price: 700 },
  { n: "Lava", c: "#c81d25", s: "#ffb703", f: 1, price: 900 },
  { n: "Gold", c: "#e9b308", s: "#7a4f00", f: 2, price: 1200 },
];
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); const f = v => clamp(round(k < 0 ? v * (1 + k) : v + (255 - v) * k), 0, 255); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };

// ---------------------------------------------------------------- сохранение
const KEY = "corner-rush-v1";
let save = { coins: 0, car: 0, owned: [0, 1], best: 0, runs: 0, sound: true };

// ---------------------------------------------------------------- звук
const sfx = {
  tap: () => Kit.tone(320, 0.08, 0.05, "square", 180),
  drift: () => Kit.noise(0.35, 0.09, 2200, 0.7),
  perfect: k => { Kit.tone(880 * 2 ** (min(k, 8) / 12), 0.12, 0.07, "triangle"); Kit.tone(1320 * 2 ** (min(k, 8) / 12), 0.12, 0.05, "triangle", 0, 0.06); },
  coin: () => { Kit.tone(1250, 0.06, 0.05, "square"); Kit.tone(1870, 0.1, 0.04, "square", 0, 0.05); },
  crash: () => { Kit.noise(0.6, 0.25, 500, 0.6); Kit.tone(120, 0.4, 0.12, "sawtooth", 50); },
  click: () => Kit.tone(600, 0.05, 0.04, "triangle"),
  buy: () => [0, 4, 7, 12].forEach((s, i) => Kit.tone(660 * 2 ** (s / 12), 0.12, 0.06, "triangle", 0, i * 0.06)),
};

// ---------------------------------------------------------------- трасса: ломаная из прямых по осям, повороты 90°, всегда вверх или вбок
const HALF = 56, RTURN = 74, CAR_W = 26, CAR_L = 44;
const UP = [0, -1], LEFT = [-1, 0], RIGHT = [1, 0];
let track = null;
function newTrack() {
  track = { nodes: [[0, 200]], dirs: [UP], coins: [] };
  track.nodes.push([0, -300]);
  for (let i = 0; i < 12; i++) extend();
}
function extend() {
  const T = track, k = T.dirs.length, last = T.nodes[T.nodes.length - 1], d = T.dirs[k - 1];
  let nd;
  if (d === UP) { const x = last[0]; nd = rnd() < clamp(0.5 - x / 1600, 0.15, 0.85) ? RIGHT : LEFT; }
  else nd = UP;
  const diff = min(1, k / 60);
  const len = round((nd === UP ? 280 + rnd() * (300 - diff * 110) : 250 + rnd() * (300 - diff * 110)) / 10) * 10;
  const p = [last[0] + nd[0] * len, last[1] + nd[1] * len];
  T.dirs.push(nd); T.nodes.push(p);
  // монетки на прямой
  if (k > 2 && rnd() < 0.55) {
    const n = 3 + floor(rnd() * 3), sp = 44, mid = len / 2;
    for (let j = 0; j < n; j++) { const s = mid + (j - (n - 1) / 2) * sp; T.coins.push({ x: last[0] + nd[0] * s, y: last[1] + nd[1] * s, got: false }); }
  }
}
// расстояние от точки до ломаной (рядом с сегментом i)
function distTrack(x, y, i0) {
  let best = 1e9;
  const N = track.nodes;
  for (let i = max(0, i0 - 2); i < min(N.length - 1, i0 + 3); i++) {
    const [ax, ay] = N[i], [bx, by] = N[i + 1];
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy;
    const t = clamp(((x - ax) * dx + (y - ay) * dy) / L2, 0, 1);
    best = min(best, hypot(x - ax - dx * t, y - ay - dy * t));
  }
  return best;
}

// ---------------------------------------------------------------- состояние заезда
let W = 0, H = 0, dpr = 1;
const cv = $("cv"), g = cv.getContext("2d");
let run = null;            // { car, score, coins, combo, ... }
let mode = "menu";         // menu | play | crash | over | garage
const cam = { x: 0, y: 0 };

function newRun(demo) {
  newTrack();
  run = {
    demo, x: 0, y: 120, a: -PI / 2, v: demo ? 300 : 250, seg: 0, turn: null, drift: 0, spin: 0,
    score: 0, coins: 0, combo: 0, crashed: false, crashT: 0, started: demo, revived: false, ghost: 0,
    skids: [], parts: [], texts: [], shake: 0, skin: CARS[demo ? (rnd() * CARS.length) | 0 : save.car],
  };
  cam.x = run.x; cam.y = run.y - 200;
}
const segDir = i => track.dirs[i];             // направление сегмента i (от узла i к узлу i+1)
function tap() {
  const R = run;
  if (!R || R.crashed) return;
  if (!R.started) { R.started = true; $("tapHint").hidden = true; return; }
  if (R.turn) return;
  const i = R.seg, cur = segDir(i), nxt = segDir(i + 1), C = track.nodes[i + 1];
  if (!nxt) return;
  const s = (C[0] - R.x) * cur[0] + (C[1] - R.y) * cur[1];          // сколько осталось до угла
  const cross = cur[0] * nxt[1] - cur[1] * nxt[0];                   // +1 — направо (по часовой), −1 — налево
  R.turn = { sgn: cross, target: atan2(nxt[1], nxt[0]), err: s - RTURN };
  if (!R.demo) { sfx.tap(); sfx.drift(); Kit.vib(8); }
}
function finishTurn() {
  const R = run, e = abs(R.turn.err);
  R.a = R.turn.target; R.turn = null; R.seg++;
  R.score++;
  if (R.demo) return;
  const [sx, sy] = [R.x, R.y];
  if (e < 16) { R.combo++; const b = min(R.combo, 3); R.score += b; popText(sx, sy, `PERFECT +${b + 1}`, "#ffd23f"); sfx.perfect(R.combo); burst(sx, sy, "#ffd23f", 14, 220, 4); }
  else if (e < 30) { R.combo = 0; popText(sx, sy, "GOOD", "#ffffff"); }
  else R.combo = 0;
  R.v = min(480, R.v + 6);
  $("score").textContent = R.score;
  while (track.nodes.length - R.seg < 10) extend();
}
function popText(x, y, s, c) { run.texts.push({ x, y, s, c, life: 1 }); }
function burst(x, y, col, n, sp, sz) { for (let i = 0; i < n; i++) { const a = rnd() * TAU, v = (0.3 + rnd()) * sp; run.parts.push({ x, y, vx: cos(a) * v, vy: sin(a) * v, life: 1, col, sz: sz * (0.6 + rnd() * 0.7), smoke: false }); } }

// ---------------------------------------------------------------- шаг
function step(dt) {
  const R = run;
  if (!R) return;
  if (R.demo) autopilot();
  if (R.crashed) {
    R.crashT += dt;
    const k = max(0, 1 - R.crashT * 1.6);
    R.x += cos(R.a) * R.v * k * dt; R.y += sin(R.a) * R.v * k * dt; R.spin += dt * 9 * k;
    if (rnd() < 0.5) R.parts.push({ x: R.x, y: R.y, vx: (rnd() - 0.5) * 40, vy: (rnd() - 0.5) * 40, life: 1, col: "rgba(80,80,80,.5)", sz: 14 + rnd() * 10, smoke: true });
    if (R.crashT > 1.1 && mode === "crash") gameOver();
    if (R.demo && R.crashT > 1.5) newRun(true);
  } else if (R.started) {
    if (R.turn) {
      const w = R.v / RTURN, da = R.turn.sgn * w * dt;
      let diff = R.turn.target - R.a; diff = atan2(sin(diff), cos(diff));
      if (abs(diff) <= abs(da)) { R.a += diff; finishTurn(); }
      else R.a += da;
      R.drift += ((R.turn ? R.turn.sgn * 0.42 : 0) - R.drift) * min(1, dt * 10);
      // следы шин и дым
      if (R.turn) {
      const bx = R.x - cos(R.a) * CAR_L * 0.35, by = R.y - sin(R.a) * CAR_L * 0.35, nx = -sin(R.a) * CAR_W * 0.42, ny = cos(R.a) * CAR_W * 0.42;
      R.skids.push([bx + nx, by + ny, bx - nx, by - ny]);
      if (rnd() < 0.7) R.parts.push({ x: bx, y: by, vx: (rnd() - 0.5) * 30, vy: (rnd() - 0.5) * 30, life: 1, col: "rgba(235,235,235,.55)", sz: 10 + rnd() * 8, smoke: true });
      }
    } else {
      R.drift += (0 - R.drift) * min(1, dt * 8);
      R.skids.push(null);
      // мягко выравниваем машину к центру полосы на прямой
      const i = R.seg, d = segDir(i), A = track.nodes[i];
      const lat = (R.x - A[0]) * -d[1] + (R.y - A[1]) * d[0];
      const corr = -lat * min(1, dt * 0.9);
      R.x += -d[1] * corr; R.y += d[0] * corr;
    }
    if (R.skids.length > 500) R.skids.splice(0, R.skids.length - 500);
    R.x += cos(R.a) * R.v * dt; R.y += sin(R.a) * R.v * dt;
    if (R.ghost > 0) R.ghost -= dt;
    // монеты
    for (const c of track.coins) if (!c.got && abs(c.x - R.x) < 34 && abs(c.y - R.y) < 34) {
      c.got = true; if (!R.demo) { R.coins++; $("coinsH").textContent = R.coins; sfx.coin(); burst(c.x, c.y, "#ffd23f", 6, 120, 3); }
    }
    // вылет с дороги
    if (distTrack(R.x, R.y, R.seg) > HALF - 8 && R.ghost <= 0) crash();
  }
  for (const p of R.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.95; p.vy *= 0.95; p.life -= dt * (p.smoke ? 1.3 : 2); if (p.smoke) p.sz += dt * 20; }
  R.parts = R.parts.filter(p => p.life > 0);
  for (const t of R.texts) { t.y -= dt * 60; t.life -= dt * 1.2; }
  R.texts = R.texts.filter(t => t.life > 0);
  R.shake *= 0.88;
}
function autopilot() {
  const R = run; if (R.turn || R.crashed) return;
  const i = R.seg, cur = segDir(i), C = track.nodes[i + 1];
  const s = (C[0] - R.x) * cur[0] + (C[1] - R.y) * cur[1];
  if (s <= RTURN + (rnd() - 0.5) * 6) tap();
}
function crash() {
  const R = run; R.crashed = true; R.crashT = 0; R.turn = null; R.shake = 14;
  burst(R.x, R.y, "#ffffff", 18, 260, 5);
  if (R.demo) return;
  sfx.crash(); Kit.vib([60, 40, 60]);
  mode = "crash"; Kit.setPlaying(false);
}

// ---------------------------------------------------------------- рисование
function resize() { dpr = min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = round(W * dpr); cv.height = round(H * dpr); }
window.addEventListener("resize", resize);

function drawCar(c, x, y, a, sk, scale, drift) {
  c.save(); c.translate(x, y); c.rotate(a + PI / 2 + (drift || 0)); c.scale(scale, scale);
  const w = CAR_W, l = CAR_L, f = sk.f;
  // тень
  c.fillStyle = "rgba(0,0,0,.25)"; rr(c, -w / 2 + 3, -l / 2 + 5, w, l, 8); c.fill();
  // колёса
  c.fillStyle = "#15181f";
  const wx = f === 2 ? w / 2 + 2 : w / 2 - 3, wl = f === 4 ? 13 : 11;
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { rr(c, sx * wx - 4, sy * l * 0.3 - wl / 2, 8, wl, 2); c.fill(); }
  // кузов
  const bw = f === 2 ? w * 0.55 : f === 3 ? w * 1.02 : w, bl = f === 3 ? l * 1.05 : l;
  c.fillStyle = sk.c; rr(c, -bw / 2, -bl / 2, bw, bl, f === 3 ? 5 : 9); c.fill();
  c.strokeStyle = shade(sk.c, -0.35); c.lineWidth = 1.5; c.stroke();
  if (f === 2) { c.fillStyle = sk.c; rr(c, -w * 0.62, -l / 2 - 2, w * 1.24, 6, 2); c.fill(); rr(c, -w * 0.62, l / 2 - 5, w * 1.24, 6, 2); c.fill(); }
  // полоса
  c.fillStyle = sk.s; c.fillRect(-3, -bl / 2 + 2, 6, bl - 4);
  // стёкла
  c.fillStyle = "rgba(25,35,55,.85)";
  if (f === 3) { rr(c, -bw / 2 + 3, -bl / 2 + 5, bw - 6, 9, 3); c.fill(); }
  else if (f === 2) { c.beginPath(); c.ellipse(0, 2, 5, 7, 0, 0, TAU); c.fill(); }
  else { rr(c, -bw / 2 + 4, -bl * 0.22, bw - 8, bl * 0.2, 3); c.fill(); rr(c, -bw / 2 + 5, bl * 0.16, bw - 10, bl * 0.13, 3); c.fill(); }
  if (f === 4) { c.strokeStyle = "#1d2433"; c.lineWidth = 2; c.strokeRect(-bw / 2 + 3, -bl * 0.25, bw - 6, bl * 0.5); }
  if (f === 1) { c.fillStyle = sk.s; c.fillRect(-bw / 2 + 2, bl / 2 - 6, bw - 4, 3); }
  // фары и стопы
  c.fillStyle = "#fff6c2"; c.fillRect(-bw / 2 + 2, -bl / 2 + 1, 6, 3); c.fillRect(bw / 2 - 8, -bl / 2 + 1, 6, 3);
  c.fillStyle = "#ff2a2a"; c.fillRect(-bw / 2 + 2, bl / 2 - 3, 5, 2.5); c.fillRect(bw / 2 - 7, bl / 2 - 3, 5, 2.5);
  c.restore();
}
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); }

function render(now) {
  const R = run, c = g, T = now / 1000;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const s = W < H ? min(W / 470, H / 900) : min(H / 640, W / 900);
  // камера смотрит вперёд по ходу
  const ax = R.x + cos(R.a) * 120, ay = R.y + sin(R.a) * 120;
  cam.x += (ax - cam.x) * 0.08; cam.y += (ay - cam.y) * 0.08;
  const sh = R.shake > 0.5 ? R.shake : 0;
  const ox = W / 2 - cam.x * s + (rnd() - 0.5) * sh, oy = H * (W < H ? 0.62 : 0.56) - cam.y * s + (rnd() - 0.5) * sh;
  const x0 = (-ox) / s - 60, x1 = (W - ox) / s + 60, y0 = (-oy) / s - 60, y1 = (H - oy) / s + 60;
  // трава
  c.fillStyle = "#5bb446"; c.fillRect(0, 0, W, H);
  c.save(); c.translate(ox, oy); c.scale(s, s);
  const TS = 160;
  c.fillStyle = "#54a941";
  for (let gx = floor(x0 / TS) * TS; gx < x1; gx += TS) for (let gy = floor(y0 / TS) * TS; gy < y1; gy += TS) if (((gx / TS + gy / TS) & 1) === 0) c.fillRect(gx, gy, TS, TS);
  // кусты и деревья по сетке, подальше от дороги
  for (let gx = floor(x0 / 120) * 120; gx < x1; gx += 120) for (let gy = floor(y0 / 120) * 120; gy < y1; gy += 120) {
    const h = ((gx * 73856093) ^ (gy * 19349663)) >>> 0; if (h % 3) continue;
    const px = gx + (h % 100), py = gy + ((h >> 8) % 100), rr2 = 16 + (h >> 4) % 16;
    if (distTrack(px, py, nearestSeg(px, py)) < HALF + rr2 + 18) continue;
    c.fillStyle = "rgba(0,0,0,.15)"; c.beginPath(); c.arc(px + 5, py + 7, rr2, 0, TAU); c.fill();
    c.fillStyle = h % 2 ? "#2f8f3a" : "#3c9e44"; c.beginPath(); c.arc(px, py, rr2, 0, TAU); c.fill();
    c.fillStyle = "rgba(255,255,255,.12)"; c.beginPath(); c.arc(px - rr2 * 0.3, py - rr2 * 0.3, rr2 * 0.45, 0, TAU); c.fill();
  }
  // дорога
  const N = track.nodes, i0 = max(0, R.seg - 4), i1 = min(N.length - 1, R.seg + 9);
  const path = new Path2D(); path.moveTo(N[i0][0], N[i0][1]); for (let i = i0 + 1; i <= i1; i++) path.lineTo(N[i][0], N[i][1]);
  c.lineJoin = "round"; c.lineCap = "round";
  c.strokeStyle = "#e9e3d0"; c.lineWidth = HALF * 2 + 16; c.stroke(path);
  c.strokeStyle = "#d33a3a"; c.lineWidth = HALF * 2 + 16; c.setLineDash([22, 22]); c.stroke(path); c.setLineDash([]);
  c.strokeStyle = "#454b59"; c.lineWidth = HALF * 2; c.stroke(path);
  c.strokeStyle = "rgba(255,255,255,.85)"; c.lineWidth = 3; c.setLineDash([26, 26]); c.stroke(path); c.setLineDash([]);
  // старт
  if (R.seg < 3) { c.save(); c.translate(0, 60); for (let k = 0; k < 8; k++) for (let j = 0; j < 2; j++) { c.fillStyle = (k + j) % 2 ? "#fff" : "#1d2433"; c.fillRect(-HALF + k * (HALF / 4), j * 12, HALF / 4, 12); } c.restore(); }
  // следы шин
  c.strokeStyle = "rgba(25,25,30,.35)"; c.lineWidth = 5; c.beginPath();
  for (let k = 1; k < R.skids.length; k++) { const p = R.skids[k - 1], q = R.skids[k]; if (!p || !q) continue; c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.moveTo(p[2], p[3]); c.lineTo(q[2], q[3]); }
  c.stroke();
  // монеты
  for (const co of track.coins) {
    if (co.got || co.x < x0 || co.x > x1 || co.y < y0 || co.y > y1) continue;
    const k = abs(cos(T * 4 + co.x * 0.01));
    c.save(); c.translate(co.x, co.y); c.scale(0.25 + 0.75 * k, 1);
    c.beginPath(); c.arc(0, 0, 12, 0, TAU); c.fillStyle = "#ffc83d"; c.fill(); c.lineWidth = 3; c.strokeStyle = "#d48a00"; c.stroke();
    c.fillStyle = "#fff3b0"; c.fillRect(-2, -6, 4, 12); c.restore();
  }
  // дым под машиной
  for (const p of R.parts) if (p.smoke) { c.globalAlpha = clamp(p.life, 0, 1) * 0.8; c.fillStyle = p.col; c.beginPath(); c.arc(p.x, p.y, p.sz, 0, TAU); c.fill(); }
  c.globalAlpha = R.ghost > 0 && ((T * 10) | 0) % 2 ? 0.45 : 1;
  drawCar(c, R.x, R.y, R.a + (R.crashed ? R.spin : 0), R.skin, 1, R.drift);
  c.globalAlpha = 1;
  for (const p of R.parts) if (!p.smoke) { c.globalAlpha = clamp(p.life, 0, 1); c.fillStyle = p.col; c.beginPath(); c.arc(p.x, p.y, p.sz, 0, TAU); c.fill(); }
  c.globalAlpha = 1;
  c.restore();
  // всплывающие надписи
  c.textAlign = "center"; c.font = `700 ${W < 500 ? 22 : 28}px Unbounded, system-ui, sans-serif`; c.lineJoin = "round";
  for (const t of R.texts) {
    const sx = t.x * s + ox, sy = t.y * s + oy - 50;
    c.globalAlpha = clamp(t.life * 1.5, 0, 1); c.lineWidth = 6; c.strokeStyle = "rgba(0,0,0,.45)"; c.strokeText(t.s, sx, sy); c.fillStyle = t.c; c.fillText(t.s, sx, sy);
  }
  c.globalAlpha = 1;
}
function nearestSeg(x, y) { const N = track.nodes; let bi = 0, bd = 1e18; for (let i = max(0, run.seg - 5); i < min(N.length - 1, run.seg + 10); i++) { const d = (N[i][0] - x) ** 2 + (N[i][1] - y) ** 2; if (d < bd) { bd = d; bi = i; } } return bi; }

// ---------------------------------------------------------------- экраны
const LAYERS = ["menu", "garage", "hud", "over"];
function show(id) { for (const l of LAYERS) $(l).hidden = l !== id; }
const toastEl = $("toast"); let toastT = 0;
function toast(s) { toastEl.textContent = s; toastEl.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove("on"), 2200); }
const ic = d => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON = { back: ic('<path d="M15 5l-7 7 7 7"/>'), sound: ic('<path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 010 7M18.5 5.5a9 9 0 010 13"/>'), mute: ic('<path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M22 9l-6 6M16 9l6 6"/>'), home: ic('<path d="M4 11l8-7 8 7"/><path d="M6 10v9h12v-9"/>') };

function toMenu() {
  mode = "menu"; Kit.setPlaying(false); newRun(true); show("menu");
  $("coinsM").textContent = save.coins; $("bestM").textContent = save.best ? `Best: ${save.best}` : "";
  $("bSound").innerHTML = save.sound ? ICON.sound : ICON.mute; $("bSound").classList.toggle("off", !save.sound);
  const mc = $("meCar"), mg = mc.getContext("2d"); mg.setTransform(1, 0, 0, 1, 0, 0); mg.clearRect(0, 0, 96, 64); mg.scale(2, 2); drawCar(mg, 24, 16, 0, CARS[save.car], 0.62, 0);
}
function startRun() {
  Kit.audio(); newRun(false); mode = "play"; show("hud");
  $("score").textContent = "0"; $("coinsH").textContent = "0"; $("tapHint").hidden = false;
  run.started = false;
  Kit.setPlaying(true);
}
let lastGain = 0;
function gameOver() {
  const R = run; mode = "over";
  const isBest = R.score > save.best;
  save.best = max(save.best, R.score); save.runs++;
  lastGain = R.coins + floor(R.score / 5);
  save.coins += lastGain; Kit.store(KEY, save);
  $("newBest").hidden = !isBest || R.score === 0;
  $("oTitle").textContent = R.score >= 50 ? "Legend!" : R.score >= 25 ? "Great drive!" : "Crashed!";
  $("oSub").textContent = R.score < 3 ? "Tap just before the corner to start the drift." : "Tap a bit earlier or later to hit PERFECT.";
  $("oScore").textContent = R.score; $("oBest").textContent = save.best; $("oCoins").textContent = "+" + lastGain;
  $("bContinue").hidden = R.revived || !Kit.canReward();
  $("bDouble").hidden = !Kit.canReward(); $("bDouble").disabled = false; $("bDouble").textContent = "▶ ×2 coins";
  show("over");
}
function revive() {
  const R = run; R.revived = true; R.crashed = false; R.spin = 0; R.turn = null; R.drift = 0;
  const i = R.seg, d = segDir(i), A = track.nodes[i], B = track.nodes[i + 1];
  const L = abs(B[0] - A[0]) + abs(B[1] - A[1]);
  const back = min(L * 0.5, max(40, L - RTURN - 220));
  R.x = A[0] + d[0] * back; R.y = A[1] + d[1] * back; R.a = atan2(d[1], d[0]);
  R.v = max(250, R.v - 40); R.ghost = 1.2; R.skids.push(null); R.started = false; $("tapHint").hidden = false;
  mode = "play"; show("hud"); Kit.setPlaying(true);
}
function renderGarage() {
  $("coinsG").textContent = save.coins;
  $("cars").innerHTML = CARS.map((k, i) => {
    const own = save.owned.includes(i), sel = save.car === i;
    return `<button class="car ${sel ? "sel" : ""} ${!own && save.coins < k.price ? "poor" : ""}" data-i="${i}"><canvas width="192" height="144"></canvas><span>${k.n}</span>${own ? `<small>${sel ? "Selected" : "Select"}</small>` : `<span class="price"><i class="coin"></i>${k.price}</span>`}</button>`;
  }).join("");
  $("cars").querySelectorAll("canvas").forEach(cn => { const i = +cn.parentNode.dataset.i, cg = cn.getContext("2d"); cg.scale(2, 2); drawCar(cg, 48, 37, -0.5, CARS[i], 1.3, 0); });
}
$("cars").addEventListener("click", e => {
  const b = e.target.closest(".car"); if (!b) return;
  const i = +b.dataset.i, k = CARS[i];
  if (save.owned.includes(i)) { save.car = i; sfx.click(); }
  else if (save.coins >= k.price) { save.coins -= k.price; save.owned.push(i); save.car = i; sfx.buy(); }
  else { toast("Not enough coins — drive more!"); return; }
  Kit.store(KEY, save); renderGarage();
});

// ---------------------------------------------------------------- ввод
cv.addEventListener("pointerdown", e => { if (mode === "play") { e.preventDefault(); tap(); } });
window.addEventListener("keydown", e => {
  if ((e.code === "Space" || e.code === "Enter" || e.code === "ArrowUp") && mode === "play") { e.preventDefault(); tap(); }
  if (e.code === "Escape") back();
});
function back() { if (mode === "garage") { toMenu(); return true; } if (mode === "play" || mode === "over" || mode === "crash") { toMenu(); return true; } return false; }
window.appBack = back;

$("bPlay").onclick = () => { sfx.click(); startRun(); };
$("bGarage").onclick = () => { sfx.click(); mode = "garage"; show("garage"); renderGarage(); };
$("gBack").innerHTML = ICON.back; $("gBack").onclick = () => { sfx.click(); toMenu(); };
$("bPause").innerHTML = ICON.home; $("bPause").onclick = () => toMenu();
$("bSound").onclick = () => { save.sound = !save.sound; Kit.setSound(save.sound); Kit.store(KEY, save); toMenu(); sfx.click(); };
$("bAgain").onclick = () => { Kit.interstitial(); startRun(); };
$("bMenu").onclick = () => toMenu();
$("bContinue").onclick = () => Kit.rewarded(ok => { if (ok && mode === "over") { save.coins -= lastGain; Kit.store(KEY, save); revive(); } });
$("bDouble").onclick = () => Kit.rewarded(ok => { if (ok && mode === "over") { save.coins += lastGain; Kit.store(KEY, save); sfx.buy(); $("bContinue").hidden = true; $("oCoins").textContent = "+" + lastGain * 2; $("bDouble").disabled = true; $("bDouble").textContent = "Doubled!"; } });

// ---------------------------------------------------------------- цикл
let last = 0, acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000; last = now; if (dt > 0.1) dt = 0.1;
  if (!Kit.paused && !document.hidden) { acc += dt; while (acc >= 1 / 120) { step(1 / 120); acc -= 1 / 120; } }
  if (run) render(now);
}
Kit.onPause = p => { if (mode === "play") Kit.setPlaying(!p); };
window.__drift = { get run() { return run; }, get track() { return track; }, get mode() { return mode; }, save: () => save, tap, step, drawCar, CARS, newRun };

(async () => {
  resize();
  await Kit.init();
  save = await Kit.load(KEY, save);
  if (!save.owned.includes(save.car)) save.car = 0;
  Kit.setSound(save.sound);
  toMenu();
  requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); Kit.ready(); });
})();
})();
