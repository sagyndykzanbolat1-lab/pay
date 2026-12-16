(() => {
"use strict";
// Lantern Vigil — выживание до рассвета: фонарик-дух стреляет сам, игрок только двигается и выбирает улучшения.
const $ = id => document.getElementById(id);
const { hypot, min, max, random: rnd, sin, cos, atan2, PI, sqrt, abs, round, floor } = Math;
const TAU = PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const pick = a => a[(rnd() * a.length) | 0];
const FINE = matchMedia("(pointer: fine)").matches;
const DAWN = 600;                         // 10 минут ночи
const fmt = s => { s = max(0, floor(s)); return floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); };

// ---------------------------------------------------------------- сохранение
const KEY = "lantern-vigil-v1";
let save = { coins: 0, best: 0, wins: 0, runs: 0, sound: true, music: true, meta: { hp: 0, dmg: 0, spd: 0, mag: 0, cd: 0, luck: 0 } };
const persist = () => Kit.store(KEY, save);

// ---------------------------------------------------------------- постоянные улучшения (между забегами)
const META = [
  { k: "hp", ico: "🕯️", name: "Longer Wick", desc: "+15 max light (health)", base: 30 },
  { k: "dmg", ico: "🔆", name: "Brighter Glass", desc: "+8% damage", base: 45 },
  { k: "spd", ico: "👟", name: "Light Feet", desc: "+5% move speed", base: 35 },
  { k: "mag", ico: "🧲", name: "Glow Magnet", desc: "+20% pickup range", base: 25 },
  { k: "cd", ico: "⏱️", name: "Quick Flame", desc: "−5% weapon cooldowns", base: 60 },
  { k: "luck", ico: "🍀", name: "Lucky Coins", desc: "+20% coins after each night", base: 50 },
];
const MAXMETA = 5;
const metaCost = (m, l) => round(m.base * (1 + l * 1.2 + l * l * 0.9));

// ---------------------------------------------------------------- улучшения внутри забега
const WEAP = {
  spark: { ico: "✨", name: "Spark Bolt", info: "Shoots sparks at the nearest creature", up: ["", "+1 spark", "More damage, sparks pierce", "+1 spark, faster", "+1 spark, pierce 2"] },
  flies: { ico: "🌟", name: "Firefly Ring", info: "Fireflies circle around you and sting", up: ["", "+1 firefly", "More damage, wider ring", "+1 firefly", "+1 firefly, spin faster"] },
  flare: { ico: "💥", name: "Flare Burst", info: "A burst of light hits and pushes back everything near you", up: ["", "Bigger burst", "More damage", "Bigger and more often", "Huge burst"] },
  ember: { ico: "🔥", name: "Ember Trail", info: "You leave burning embers as you walk", up: ["", "Embers burn longer", "Bigger embers", "Hotter embers", "Inferno trail"] },
  beam: { ico: "☀️", name: "Sunbeam", info: "A piercing beam of sunlight where you look", up: ["", "Wider beam", "More damage, longer", "A second beam behind you", "Blinding sun"] },
  chain: { ico: "⚡", name: "Wisp Chain", info: "Lightning jumps between creatures", up: ["", "+1 jump", "+1 jump, more damage", "+1 jump, faster", "+1 jump, storm"] },
};
const PASS = {
  hp: { ico: "🕯️", name: "Long Wick", info: "+20 max health and heal 20" },
  might: { ico: "🔆", name: "Bright Glass", info: "+12% damage" },
  haste: { ico: "⏱️", name: "Quick Flame", info: "−8% weapon cooldowns" },
  swift: { ico: "👟", name: "Light Feet", info: "+8% move speed" },
  glow: { ico: "🧲", name: "Wide Glow", info: "+25% pickup range, +10% light" },
  warm: { ico: "💗", name: "Warm Heart", info: "Restore 0.5 health every second" },
};
const MAXW = 5, MAXP = 5, SLOTS = 4;
const WP = {   // параметры оружия по уровням 1..5
  spark: { cd: [0.95, 0.85, 0.85, 0.72, 0.62], n: [1, 2, 2, 3, 4], dmg: [12, 14, 18, 20, 24], pierce: [0, 0, 1, 1, 2] },
  flies: { n: [2, 3, 3, 4, 5], dmg: [9, 10, 14, 16, 19], rad: [66, 70, 82, 86, 94], rot: [2.6, 2.8, 3.0, 3.2, 3.7] },
  flare: { cd: [3.2, 2.9, 2.7, 2.3, 2.0], rad: [105, 125, 135, 155, 190], dmg: [22, 26, 34, 38, 48] },
  ember: { life: [2.0, 2.5, 2.8, 3.1, 3.6], r: [22, 24, 29, 31, 36], dps: [16, 19, 23, 32, 42] },
  beam: { cd: [2.4, 2.2, 1.95, 1.75, 1.45], len: [320, 330, 380, 390, 450], w: [24, 32, 34, 38, 48], dmg: [32, 36, 48, 52, 70], two: [0, 0, 0, 1, 1] },
  chain: { cd: [1.7, 1.55, 1.45, 1.2, 1.0], jumps: [2, 3, 4, 5, 6], dmg: [16, 18, 22, 24, 30] },
};

// ---------------------------------------------------------------- существа ночи
const ET = {
  moth: { hp: 10, spd: 92, dmg: 6, r: 10, xp: 1 },
  shade: { hp: 34, spd: 56, dmg: 10, r: 16, xp: 2 },
  bat: { hp: 16, spd: 170, dmg: 8, r: 11, xp: 1 },
  wisp: { hp: 42, spd: 82, dmg: 12, r: 14, xp: 3 },
  thorn: { hp: 80, spd: 46, dmg: 15, r: 20, xp: 4 },
  elite: { hp: 450, spd: 62, dmg: 18, r: 30, xp: 25 },
};
const BOSSES = [
  { at: 180, name: "The Night Owl", hp: 2400, spd: 72, r: 42, dmg: 20, kind: "owl" },
  { at: 360, name: "The Hollow Stag", hp: 6500, spd: 64, r: 50, dmg: 26, kind: "stag" },
  { at: 540, name: "The Moon Wraith", hp: 13000, spd: 56, r: 54, dmg: 30, kind: "wraith" },
];

// ---------------------------------------------------------------- холст и камера
const cv = $("cv"), g = cv.getContext("2d");
let W = 0, H = 0, dpr = 1, S = 1;           // S — пикселей экрана (css) на единицу мира
function resize() {
  dpr = min(2, window.devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  cv.width = round(W * dpr); cv.height = round(H * dpr);
  S = clamp(min(W / 520, H / 620), 0.55, 2.4);
}
addEventListener("resize", resize);
const cam = { x: 0, y: 0, shake: 0 };

// светящийся спрайт: рисуется в режиме "lighter"
const glowSpr = (() => {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const x = c.getContext("2d"), gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.25, "rgba(255,255,255,.55)"); gr.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return c;
})();
const tinted = {};
function glowOf(col) {
  if (tinted[col]) return tinted[col];
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const x = c.getContext("2d"); x.drawImage(glowSpr, 0, 0); x.globalCompositeOperation = "source-in"; x.fillStyle = col; x.fillRect(0, 0, 64, 64);
  return tinted[col] = c;
}
function glow(x, y, r, col, a) { g.globalAlpha = a; const s = glowOf(col); g.drawImage(s, x - r, y - r, r * 2, r * 2); g.globalAlpha = 1; }

// ---------------------------------------------------------------- звук
const sfx = {
  shot: () => Kit.tone(900 + rnd() * 200, 0.05, 0.012, "triangle", 1400),
  hit: () => Kit.noise(0.05, 0.03, 1800, 2),
  kill: () => Kit.tone(500 + rnd() * 300, 0.08, 0.025, "triangle", 200),
  gem: (k) => Kit.tone(880 * 2 ** (min(k, 12) / 12), 0.07, 0.02, "sine"),
  coin: () => { Kit.tone(1300, 0.07, 0.04, "square"); Kit.tone(1950, 0.1, 0.03, "square", 0, 0.06); },
  hurt: () => { Kit.tone(160, 0.18, 0.09, "sine", 70); Kit.noise(0.12, 0.06, 500, 1); },
  flare: () => { Kit.noise(0.35, 0.07, 900, 0.7); Kit.tone(300, 0.3, 0.04, "sine", 700); },
  beam: () => Kit.tone(600, 0.3, 0.03, "sawtooth", 1200),
  zap: () => Kit.noise(0.12, 0.05, 3000, 3),
  level: () => [0, 4, 7, 12].forEach((s, i) => Kit.tone(523 * 2 ** (s / 12), 0.25, 0.06, "triangle", 0, i * 0.07)),
  warn: () => { Kit.tone(110, 0.9, 0.12, "sawtooth", 90); Kit.tone(165, 0.9, 0.06, "sawtooth", 130, 0.1); },
  chest: () => [0, 7, 12, 16, 19].forEach((s, i) => Kit.tone(659 * 2 ** (s / 12), 0.3, 0.05, "triangle", 0, i * 0.06)),
  click: () => Kit.tone(620, 0.05, 0.04, "triangle"),
  dawn: () => [0, 4, 7, 11, 14, 19].forEach((s, i) => Kit.tone(392 * 2 ** (s / 12), 0.9, 0.05, "sine", 0, i * 0.12)),
};
let gemChain = 0, gemT = 0;

// фоновая музыка: генерируется на лету (ля минор, спокойный ночной мотив)
const MUS = { next: 0, step: 0, bus: null };
const CHORDS = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]];
const mf = n => 440 * 2 ** ((n - 69) / 12);
function musicTick() {
  if (!save.music || !save.sound) return;
  const a = Kit.audio(); if (!a) return;
  if (!MUS.bus) {
    MUS.bus = a.createGain(); MUS.bus.gain.value = 0.9;
    const lp = a.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2600;
    MUS.bus.connect(lp).connect(a.destination);
  }
  const eighth = 60 / 88 / 2;
  if (MUS.next < a.currentTime) MUS.next = a.currentTime + 0.06;
  const busy = mode === "play" || mode === "lvl";
  while (MUS.next < a.currentTime + 0.35) {
    const s = MUS.step, ch = CHORDS[floor(s / 16) % 4], t0 = MUS.next;
    if (s % 16 === 0) ch.forEach((n, i) => pad(a, mf(n - 12 + (i === 0 ? -12 : 0)), t0, eighth * 16));
    const pat = [0, 1, 2, 1, 0, 2, 1, 2][s % 8];
    if (busy || s % 2 === 0) pluck(a, mf(ch[pat] + (s % 16 >= 8 ? 12 : 0)), t0, busy ? 0.022 : 0.014);
    if (busy && s % 4 === 0) { const o = a.createOscillator(), gg = a.createGain(); o.frequency.setValueAtTime(110, t0); o.frequency.exponentialRampToValueAtTime(40, t0 + 0.18); gg.gain.setValueAtTime(0.05, t0); gg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.2); o.connect(gg).connect(MUS.bus); o.start(t0); o.stop(t0 + 0.22); }
    if (s % 32 === 12 && rnd() < 0.6) pluck(a, mf(ch[2] + 24), t0, 0.012, 1.2);
    MUS.step++; MUS.next += eighth;
  }
}
function pad(a, f, t0, dur) {
  for (const det of [-5, 5]) {
    const o = a.createOscillator(), gg = a.createGain();
    o.type = "triangle"; o.frequency.value = f; o.detune.value = det;
    gg.gain.setValueAtTime(0.0001, t0); gg.gain.linearRampToValueAtTime(0.018, t0 + 1.2); gg.gain.linearRampToValueAtTime(0.0001, t0 + dur + 0.6);
    o.connect(gg).connect(MUS.bus); o.start(t0); o.stop(t0 + dur + 0.7);
  }
}
function pluck(a, f, t0, vol, len) {
  const o = a.createOscillator(), gg = a.createGain(); o.type = "triangle"; o.frequency.value = f;
  gg.gain.setValueAtTime(0.0001, t0); gg.gain.exponentialRampToValueAtTime(vol, t0 + 0.01); gg.gain.exponentialRampToValueAtTime(0.0001, t0 + (len || 0.35));
  o.connect(gg).connect(MUS.bus); o.start(t0); o.stop(t0 + (len || 0.35) + 0.05);
}

// ---------------------------------------------------------------- состояние
let mode = "menu", run = null, st = {};
const keys = new Set();
const joy = { on: false, id: null, ox: 0, oy: 0, x: 0, y: 0 };

function recalc() {
  const m = save.meta, p = run.ps;
  st.maxhp = 100 + 15 * m.hp + 20 * (p.hp || 0);
  st.dmg = (1 + 0.08 * m.dmg) * (1 + 0.12 * (p.might || 0));
  st.cd = (1 - 0.05 * m.cd) * (1 - 0.08 * (p.haste || 0));
  st.spd = 168 * (1 + 0.05 * m.spd) * (1 + 0.08 * (p.swift || 0));
  st.mag = 92 * (1 + 0.2 * m.mag) * (1 + 0.25 * (p.glow || 0));
  st.light = 240 * (1 + 0.1 * (p.glow || 0));
  st.regen = 0.5 * (p.warm || 0);
}
const needXp = l => round(5 + (l - 1) * 4 + (l - 1) ** 1.5 * 1.2);

function newRun() {
  run = {
    t: 0, lvl: 1, xp: 0, kills: 0, coins: 0, revived: false, over: false, pend: 0, rerolled: false, doubled: false,
    p: { x: 0, y: 0, vx: 0, vy: 0, hp: 100, r: 14, inv: 0, fx: 1, fy: 0, flash: 0, walk: 0 },
    w: { spark: 1 }, ps: {}, cds: { spark: 0.5, flare: 1, beam: 1, chain: 1 }, emberT: 0,
    en: [], pr: [], ep: [], gems: [], picks: [], zones: [], fx: [], txt: [], parts: [],
    spawnAcc: 0, nextElite: 60, nextRing: 45, bossI: 0, boss: null, warned: -1, dawnT: 0,
  };
  recalc(); run.p.hp = st.maxhp;
}

// ---------------------------------------------------------------- сетка для быстрых столкновений
const CELL = 64; let grid = new Map();
const keyOf = (cx, cy) => cx * 73856093 ^ cy * 19349663;
function buildGrid() {
  grid = new Map();
  for (const e of run.en) {
    if (e.dead) continue;
    const k = keyOf(floor(e.x / CELL), floor(e.y / CELL));
    let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(e);
  }
}
function near(x, y, r, cb) {
  const x0 = floor((x - r) / CELL), x1 = floor((x + r) / CELL), y0 = floor((y - r) / CELL), y1 = floor((y + r) / CELL);
  for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
    const a = grid.get(keyOf(cx, cy)); if (!a) continue;
    for (const e of a) if (!e.dead && cb(e) === false) return;
  }
}

// ---------------------------------------------------------------- появление врагов
function spawnDist() { return max(360, hypot(W, H) / 2 / S + 50); }
function spawn(type, x, y, extra) {
  const b = ET[type], hm = 1 + run.t / 150 + (run.t / 300) ** 2, dm = 1 + run.t / 420;
  const e = { type, x, y, vx: 0, vy: 0, hp: b.hp * hm, maxhp: b.hp * hm, spd: b.spd * (0.9 + rnd() * 0.2), dmg: b.dmg * dm, r: b.r, xp: b.xp, flash: 0, ph: rnd() * TAU, kb: 0, hitT: 0, dead: false };
  if (extra) Object.assign(e, extra);
  run.en.push(e); return e;
}
function ringPos(d) { const a = rnd() * TAU; return [run.p.x + cos(a) * d, run.p.y + sin(a) * d]; }
function spawnTick(dt) {
  const t = run.t, m = t / 60;
  if (run.boss && !run.boss.dead) dt *= 0.45;                 // во время босса волна тише
  const rate = 1.3 + t * 0.016 + m * m * 0.09;
  run.spawnAcc += rate * dt;
  const alive = run.en.length;
  while (run.spawnAcc >= 1) {
    run.spawnAcc -= 1;
    if (alive > 260) continue;
    const ws = [["moth", 10], ["shade", m >= 1 ? 6 + m : 0], ["wisp", m >= 4.5 ? 5 : 0], ["thorn", m >= 6 ? 4 : 0]];
    let tot = 0; for (const w of ws) tot += w[1];
    let r = rnd() * tot, type = "moth"; for (const w of ws) { if ((r -= w[1]) < 0) { type = w[0]; break; } }
    const [x, y] = ringPos(spawnDist() + rnd() * 60); spawn(type, x, y);
  }
  // стая летучих мышей пролетает насквозь
  if (m >= 2 && rnd() < dt * (0.05 + m * 0.01)) {
    const a = rnd() * TAU, d = spawnDist() + 40, sx = run.p.x + cos(a) * d, sy = run.p.y + sin(a) * d;
    const dx = -cos(a), dy = -sin(a), n = 5 + floor(m);
    for (let i = 0; i < n; i++) spawn("bat", sx - dy * (i - n / 2) * 26 - dx * i * 8, sy + dx * (i - n / 2) * 26 - dy * i * 8, { line: true, vx: dx * ET.bat.spd, vy: dy * ET.bat.spd, life: 9 });
  }
  // кольцо мотыльков
  if (t >= run.nextRing) {
    run.nextRing += 75;
    const n = 20 + floor(m * 3), d = spawnDist() * 0.9;
    for (let i = 0; i < n; i++) { const a = i / n * TAU; spawn(m > 5 ? "shade" : "moth", run.p.x + cos(a) * d, run.p.y + sin(a) * d); }
  }
  // элитный монстр раз в минуту (кроме минут босса)
  if (t >= run.nextElite) {
    run.nextElite += 60;
    if (!BOSSES.some(b => abs(b.at - t) < 20)) { const [x, y] = ringPos(spawnDist()); spawn("elite", x, y, { elite: true }); }
  }
  // боссы
  const B = BOSSES[run.bossI];
  if (B) {
    if (t >= B.at - 4 && run.warned !== run.bossI) { run.warned = run.bossI; banner(B.name + " approaches!", "Stay in the light"); sfx.warn(); Kit.vib([60, 60, 60]); }
    if (t >= B.at) {
      run.bossI++;
      const [x, y] = ringPos(spawnDist() * 0.85);
      const hm = 1 + (save.meta.dmg + save.meta.cd) * 0.04;
      run.boss = spawn("elite", x, y, { boss: B, kind: B.kind, hp: B.hp * hm, maxhp: B.hp * hm, spd: B.spd, r: B.r, dmg: B.dmg, xp: 80, act: 3, actT: 0 });
    }
  }
}

// ---------------------------------------------------------------- урон
function hurtEnemy(e, dmg, kx, ky, kb, quiet) {
  if (e.dead) return;
  dmg *= st.dmg * (0.9 + rnd() * 0.2);
  e.hp -= dmg; e.flash = 0.09;
  if (kb && !e.boss) { const l = hypot(kx, ky) || 1; e.vx += kx / l * kb * (e.elite ? 0.25 : 1); e.vy += ky / l * kb * (e.elite ? 0.25 : 1); e.kb = 0.15; }
  if (!quiet && run.txt.length < 45) run.txt.push({ x: e.x + (rnd() - 0.5) * 10, y: e.y - e.r, v: round(dmg), life: 0.6, big: dmg > 60 });
  if (e.hp <= 0) killEnemy(e);
}
function killEnemy(e) {
  e.dead = true; run.kills++;
  burst(e.x, e.y, e.boss ? "#ffe9a8" : e.type === "wisp" ? "#7fe8ff" : e.type === "thorn" ? "#7ddc8a" : "#c9b8ff", e.boss ? 40 : e.elite ? 18 : 7, e.boss ? 260 : 140);
  if (run.gems.length < 380) run.gems.push({ x: e.x, y: e.y, v: e.xp, t: 0 });
  else { const gm = run.gems[(rnd() * run.gems.length) | 0]; gm.v += e.xp; }
  if (rnd() < (e.elite || e.boss ? 1 : 0.025)) run.picks.push({ x: e.x + 8, y: e.y, kind: "coin", v: e.boss ? 40 : e.elite ? 10 : 1 + (rnd() * 2 | 0), t: 0 });
  if (e.elite || e.boss) run.picks.push({ x: e.x - 8, y: e.y, kind: "chest", t: 0 });
  else if (rnd() < 0.006) run.picks.push({ x: e.x, y: e.y, kind: "heal", t: 0 });
  if (e.boss) { run.boss = null; cam.shake = 14; banner(e.boss.name + " defeated!", "A chest of light dropped"); sfx.chest(); Kit.vib([40, 40, 80]); }
  else if (rnd() < 0.5) sfx.kill();
}
function burst(x, y, col, n, sp) {
  if (run.parts.length > 400) n = min(n, 3);
  for (let i = 0; i < n; i++) { const a = rnd() * TAU, v = (0.3 + rnd()) * sp; run.parts.push({ x, y, vx: cos(a) * v, vy: sin(a) * v, life: 0.5 + rnd() * 0.4, col, sz: 2 + rnd() * 3 }); }
}
function nearestEnemy(x, y, maxd, skip) {
  let best = null, bd = maxd * maxd;
  for (const e of run.en) { if (e.dead || (skip && skip.has(e))) continue; const d = (e.x - x) ** 2 + (e.y - y) ** 2; if (d < bd) { bd = d; best = e; } }
  return best;
}

// ---------------------------------------------------------------- оружие
function weapons(dt) {
  const p = run.p, w = run.w, cds = run.cds;
  for (const k in cds) cds[k] -= dt;
  if (w.spark && cds.spark <= 0) {
    const P = WP.spark, L = w.spark - 1, tgt = nearestEnemy(p.x, p.y, 520);
    if (tgt) {
      cds.spark = P.cd[L] * st.cd;
      const base = atan2(tgt.y - p.y, tgt.x - p.x), n = P.n[L];
      for (let i = 0; i < n; i++) { const a = base + (i - (n - 1) / 2) * 0.16; run.pr.push({ k: "spark", x: p.x, y: p.y, vx: cos(a) * 560, vy: sin(a) * 560, dmg: P.dmg[L], pierce: P.pierce[L], life: 1.1, hit: new Set() }); }
      sfx.shot();
    } else cds.spark = 0.15;
  }
  if (w.flies) {
    const P = WP.flies, L = w.flies - 1, n = P.n[L], R = P.rad[L];
    run.flyA = (run.flyA || 0) + P.rot[L] * dt;
    for (let i = 0; i < n; i++) {
      const a = run.flyA + i / n * TAU, fx = p.x + cos(a) * R, fy = p.y + sin(a) * R;
      near(fx, fy, 30, e => { if (e.hitT <= 0 && (e.x - fx) ** 2 + (e.y - fy) ** 2 < (e.r + 9) ** 2) { e.hitT = 0.35; hurtEnemy(e, P.dmg[L], e.x - p.x, e.y - p.y, 90); } });
    }
  }
  if (w.flare && cds.flare <= 0) {
    const P = WP.flare, L = w.flare - 1, R = P.rad[L];
    cds.flare = P.cd[L] * st.cd;
    run.fx.push({ k: "ring", x: p.x, y: p.y, r: R, life: 0.35, max: 0.35 });
    near(p.x, p.y, R + 30, e => { if ((e.x - p.x) ** 2 + (e.y - p.y) ** 2 < (R + e.r) ** 2) hurtEnemy(e, P.dmg[L], e.x - p.x, e.y - p.y, 260); });
    sfx.flare();
  }
  if (w.ember) {
    const P = WP.ember, L = w.ember - 1;
    run.emberT -= dt;
    if (run.emberT <= 0 && hypot(p.vx, p.vy) > 20) { run.emberT = 0.3; run.zones.push({ x: p.x, y: p.y, r: P.r[L], life: P.life[L], max: P.life[L], dps: P.dps[L], tick: 0 }); }
  }
  if (w.beam && cds.beam <= 0) {
    const P = WP.beam, L = w.beam - 1;
    cds.beam = P.cd[L] * st.cd;
    const dirs = [atan2(p.fy, p.fx)]; if (P.two[L]) dirs.push(dirs[0] + PI);
    for (const a of dirs) {
      const dx = cos(a), dy = sin(a), len = P.len[L], wd = P.w[L];
      run.fx.push({ k: "beam", x: p.x, y: p.y, a, len, w: wd, life: 0.28, max: 0.28 });
      for (const e of run.en) {
        if (e.dead) continue;
        const rx = e.x - p.x, ry = e.y - p.y, along = rx * dx + ry * dy;
        if (along < 0 || along > len) continue;
        if (abs(rx * dy - ry * dx) < wd / 2 + e.r) hurtEnemy(e, P.dmg[L], dx, dy, 120);
      }
    }
    sfx.beam();
  }
  if (w.chain && cds.chain <= 0) {
    const P = WP.chain, L = w.chain - 1;
    let cur = nearestEnemy(p.x, p.y, 300);
    if (cur) {
      cds.chain = P.cd[L] * st.cd;
      const seen = new Set(), pts = [[p.x, p.y]];
      for (let j = 0; j <= P.jumps[L] && cur; j++) { seen.add(cur); pts.push([cur.x, cur.y]); hurtEnemy(cur, P.dmg[L], 0, 0, 0); cur = nearestEnemy(cur.x, cur.y, 220, seen); }
      run.fx.push({ k: "zap", pts, life: 0.22, max: 0.22 });
      sfx.zap();
    } else cds.chain = 0.2;
  }
}

// ---------------------------------------------------------------- шаг мира
function step(dt) {
  const R = run, p = R.p;
  if (R.over) {
    for (const q of R.parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.9; q.vy *= 0.9; q.life -= dt; }
    R.parts = R.parts.filter(q => q.life > 0); R.fx = R.fx.filter(f => (f.life -= dt) > 0); R.txt = [];
    return;
  }
  R.t += dt;
  if (R.t >= DAWN) { dawn(); return; }
  // движение игрока
  let ix = 0, iy = 0;
  if (keys.has("ArrowLeft") || keys.has("KeyA")) ix -= 1;
  if (keys.has("ArrowRight") || keys.has("KeyD")) ix += 1;
  if (keys.has("ArrowUp") || keys.has("KeyW")) iy -= 1;
  if (keys.has("ArrowDown") || keys.has("KeyS")) iy += 1;
  if (joy.on) { const dx = joy.x - joy.ox, dy = joy.y - joy.oy, l = hypot(dx, dy); if (l > 6) { const k = min(1, l / 46); ix = dx / l * k; iy = dy / l * k; } }
  if (R.auto) { ix = R.auto.x; iy = R.auto.y; }
  const il = hypot(ix, iy); if (il > 1) { ix /= il; iy /= il; }
  const k = min(1, 14 * dt);
  p.vx += (ix * st.spd - p.vx) * k; p.vy += (iy * st.spd - p.vy) * k;
  p.x += p.vx * dt; p.y += p.vy * dt;
  if (il > 0.1) { p.fx = ix / (il || 1); p.fy = iy / (il || 1); p.walk += dt * 10; }
  p.inv = max(0, p.inv - dt); p.flash = max(0, p.flash - dt);
  if (st.regen) p.hp = min(st.maxhp, p.hp + st.regen * dt);

  spawnTick(dt);
  buildGrid();
  weapons(dt);

  // враги
  for (const e of R.en) {
    if (e.dead) continue;
    e.flash = max(0, e.flash - dt); e.hitT -= dt; e.kb = max(0, e.kb - dt); e.ph += dt * 6;
    const dx = p.x - e.x, dy = p.y - e.y, d = hypot(dx, dy) || 1;
    if (e.line) { e.life -= dt; if (e.life <= 0) { e.dead = true; continue; } }
    else if (e.boss) bossAI(e, dx, dy, d, dt);
    else if (e.kb <= 0) {
      let sp = e.spd;
      if (e.type === "wisp") sp *= 0.7 + 0.6 * (sin(e.ph * 0.5) * 0.5 + 0.5);
      const tx = dx / d * sp, ty = dy / d * sp, kk = min(1, 5 * dt);
      e.vx += (tx - e.vx) * kk; e.vy += (ty - e.vy) * kk;
    } else { e.vx *= 0.9; e.vy *= 0.9; }
    e.x += e.vx * dt; e.y += e.vy * dt;
    // далеко отстал — переносим вперёд
    if (!e.boss && !e.line && d > spawnDist() * 1.7) { const a = atan2(p.fy, p.fx) + (rnd() - 0.5) * 1.6, dd = spawnDist(); e.x = p.x + cos(a) * dd; e.y = p.y + sin(a) * dd; }
    // касание игрока
    if (d < e.r + p.r && p.inv <= 0) hurtPlayer(e.dmg);
  }
  // расталкиваем врагов, чтобы не слипались в одну точку
  for (const e of R.en) {
    if (e.dead || e.boss) continue;
    let n = 0;
    near(e.x, e.y, e.r + 20, o => {
      if (o === e) return;
      const dx = e.x - o.x, dy = e.y - o.y, dd = dx * dx + dy * dy, rr = e.r + o.r;
      if (dd < rr * rr && dd > 0.01) { const d = sqrt(dd), push = (rr - d) * 0.5; e.x += dx / d * push; e.y += dy / d * push; }
      if (++n > 6) return false;
    });
  }
  R.en = R.en.filter(e => !e.dead);

  // снаряды игрока
  for (const b of R.pr) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    near(b.x, b.y, 30, e => {
      if (b.hit.has(e) || (e.x - b.x) ** 2 + (e.y - b.y) ** 2 > (e.r + 6) ** 2) return;
      b.hit.add(e); hurtEnemy(e, b.dmg, b.vx, b.vy, 70); sfx.hit();
      if (b.pierce-- <= 0) { b.life = 0; return false; }
    });
  }
  R.pr = R.pr.filter(b => b.life > 0);
  // снаряды врагов
  for (const b of R.ep) {
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if ((b.x - p.x) ** 2 + (b.y - p.y) ** 2 < (b.r + p.r) ** 2 && p.inv <= 0) { hurtPlayer(b.dmg); b.life = 0; }
  }
  R.ep = R.ep.filter(b => b.life > 0);
  // горящие угольки
  for (const z of R.zones) {
    z.life -= dt; z.tick -= dt;
    if (z.tick <= 0) { z.tick = 0.25; near(z.x, z.y, z.r + 20, e => { if ((e.x - z.x) ** 2 + (e.y - z.y) ** 2 < (z.r + e.r) ** 2) hurtEnemy(e, z.dps * 0.25, 0, 0, 0, true); }); }
  }
  R.zones = R.zones.filter(z => z.life > 0);

  // кристаллы опыта и находки
  const mag2 = st.mag * st.mag, light2 = (st.light * 0.9) ** 2;
  gemT -= dt; if (gemT <= 0) gemChain = 0;
  for (const gm of R.gems) {
    const dx = p.x - gm.x, dy = p.y - gm.y, dd = dx * dx + dy * dy;
    if (gm.pull || dd < mag2) {
      gm.pull = true; const d = sqrt(dd) || 1, sp = 520 + gm.t * 400; gm.t += dt;
      gm.x += dx / d * sp * dt; gm.y += dy / d * sp * dt;
    } else if (dd < light2) {                                  // свет фонаря медленно притягивает кристаллы
      const d = sqrt(dd); gm.x += dx / d * 70 * dt; gm.y += dy / d * 70 * dt;
    }
    if (gm.pull) {
      const d = hypot(p.x - gm.x, p.y - gm.y);
      if (d < p.r + 8) { gm.got = true; addXp(gm.v); gemChain++; gemT = 0.4; if (gemChain % 2) sfx.gem(gemChain); }
    }
  }
  R.gems = R.gems.filter(gm => !gm.got);
  for (const pk of R.picks) {
    pk.t += dt;
    const dx = p.x - pk.x, dy = p.y - pk.y, d = hypot(dx, dy) || 1;
    if (pk.pull || d < st.mag * (pk.kind === "chest" ? 0.8 : 1.2)) { pk.pull = true; pk.x += dx / d * 420 * dt; pk.y += dy / d * 420 * dt; }
    if (d < p.r + 14) {
      pk.got = true;
      if (pk.kind === "coin") { R.coins += pk.v; sfx.coin(); }
      if (pk.kind === "heal") { p.hp = min(st.maxhp, p.hp + 30); toast("+30 health"); sfx.level(); }
      if (pk.kind === "chest") { R.pend++; sfx.chest(); burst(p.x, p.y, "#ffd55a", 24, 200); }
    }
  }
  R.picks = R.picks.filter(pk => !pk.got);

  // эффекты
  for (const f of R.fx) f.life -= dt;
  R.fx = R.fx.filter(f => f.life > 0);
  for (const t of R.txt) { t.y -= 40 * dt; t.life -= dt; }
  R.txt = R.txt.filter(t => t.life > 0);
  for (const q of R.parts) { q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.9; q.vy *= 0.9; q.life -= dt; }
  R.parts = R.parts.filter(q => q.life > 0);
  cam.shake = max(0, cam.shake - dt * 30);

  if (R.pend > 0 && mode === "play") openLevel();
}

function bossAI(e, dx, dy, d, dt) {
  e.actT -= dt;
  const toX = dx / d, toY = dy / d;
  if (e.dash > 0) { e.dash -= dt; }
  else if (e.tele > 0) { e.tele -= dt; e.vx *= 0.85; e.vy *= 0.85; if (e.tele <= 0) { e.dash = e.kind === "stag" ? 0.75 : 0.8; const sp = e.spd * (e.kind === "stag" ? 5 : 4); e.vx = e.dirX * sp; e.vy = e.dirY * sp; } }
  else {
    const kk = min(1, 3 * dt); e.vx += (toX * e.spd - e.vx) * kk; e.vy += (toY * e.spd - e.vy) * kk;
    if (e.actT <= 0) {
      if (e.kind === "owl") { e.actT = 4; e.tele = 0.6; e.dirX = toX; e.dirY = toY; }
      if (e.kind === "stag") {
        e.actT = 5; e.tele = 0.8; e.dirX = toX; e.dirY = toY;
        e.calls = (e.calls || 0) + 1;
        if (e.calls % 2 === 0) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; spawn("shade", e.x + cos(a) * 70, e.y + sin(a) * 70); }
      }
      if (e.kind === "wraith") {
        e.actT = 2.6; e.calls = (e.calls || 0) + 1;
        const n = 12, off = e.calls * 0.26;
        for (let i = 0; i < n; i++) { const a = off + i / n * TAU; run.ep.push({ x: e.x, y: e.y, vx: cos(a) * 150, vy: sin(a) * 150, r: 8, dmg: 12 * (1 + run.t / 600), life: 5 }); }
        if (e.calls % 3 === 0) for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; spawn("wisp", e.x + cos(a) * 80, e.y + sin(a) * 80); }
      }
    }
  }
}

function hurtPlayer(dmg) {
  const p = run.p;
  p.hp -= dmg; p.inv = 0.45; p.flash = 0.25; cam.shake = max(cam.shake, 6);
  sfx.hurt(); Kit.vib(30);
  if (p.hp <= 0) { p.hp = 0; die(); }
}
function addXp(v) {
  run.xp += v;
  while (run.xp >= needXp(run.lvl)) { run.xp -= needXp(run.lvl); run.lvl++; run.pend++; }
}

// ---------------------------------------------------------------- выбор улучшений
let choices = [];
function makeChoices() {
  const pool = [], wN = Object.keys(run.w).length, pN = Object.keys(run.ps).length;
  for (const k in WEAP) { const l = run.w[k] || 0; if (l ? l < MAXW : wN < SLOTS) pool.push({ t: "w", k, l, wt: l ? 1.4 : 1 }); }
  for (const k in PASS) { const l = run.ps[k] || 0; if (l ? l < MAXP : pN < SLOTS) pool.push({ t: "p", k, l, wt: l ? 1.1 : 0.9 }); }
  const out = [];
  while (out.length < 3 && pool.length) {
    let tot = 0; for (const c of pool) tot += c.wt;
    let r = rnd() * tot, i = 0; for (; i < pool.length - 1; i++) if ((r -= pool[i].wt) < 0) break;
    out.push(pool.splice(i, 1)[0]);
  }
  if (!out.length) out.push({ t: "heal" }, { t: "gold" });
  return out;
}
function choiceHtml(c, i) {
  if (c.t === "heal") return `<button class="choice" data-i="${i}"><span class="ico">💗</span><span><b>Warm light</b><small>Restore 50 health</small></span></button>`;
  if (c.t === "gold") return `<button class="choice" data-i="${i}"><span class="ico">🪙</span><span><b>Pocket of coins</b><small>+25 coins</small></span></button>`;
  const D = c.t === "w" ? WEAP[c.k] : PASS[c.k];
  const lv = c.l ? `<span class="lvtag">Lv ${c.l + 1}</span>` : `<span class="tagnew">NEW</span>`;
  const txt = c.l && c.t === "w" ? D.up[c.l] : D.info;
  return `<button class="choice" data-i="${i}"><span class="ico">${D.ico}</span><span><b>${D.name} ${lv}</b><small>${txt}</small></span></button>`;
}
function openLevel() {
  choices = makeChoices();
  $("choices").innerHTML = choices.map(choiceHtml).join("");
  $("bReroll").hidden = run.rerolled || !Kit.canReward(); $("bReroll").disabled = false;
  setMode("lvl"); sfx.level(); Kit.vib(20);
}
$("choices").addEventListener("click", e => {
  const b = e.target.closest(".choice"); if (!b || mode !== "lvl") return;
  const c = choices[+b.dataset.i];
  if (c.t === "w") run.w[c.k] = (run.w[c.k] || 0) + 1;
  if (c.t === "p") { run.ps[c.k] = (run.ps[c.k] || 0) + 1; if (c.k === "hp") run.p.hp += 20; }
  if (c.t === "heal") run.p.hp += 50;
  if (c.t === "gold") run.coins += 25;
  if (c.t === "w" && !run.cds[c.k]) run.cds[c.k] = 0.3;
  recalc(); run.p.hp = min(st.maxhp, run.p.hp);
  run.pend--; sfx.click();
  if (run.pend > 0) openLevel(); else setMode("play");
});
$("bReroll").onclick = () => {
  $("bReroll").disabled = true;
  Kit.rewarded(ok => {
    if (!ok) { $("bReroll").disabled = false; toast("No ad right now — try again later"); return; }
    run.rerolled = true; choices = makeChoices(); $("choices").innerHTML = choices.map(choiceHtml).join(""); $("bReroll").hidden = true;
  });
};

// ---------------------------------------------------------------- конец забега
function die() {
  if (run.over) return;
  if (!run.revived && Kit.canReward()) { $("deadSub").textContent = `You held out for ${fmt(run.t)}. Dawn comes at 10:00.`; setMode("dead"); return; }
  finish(false);
}
$("bRevive").onclick = () => {
  $("bRevive").disabled = true;
  Kit.rewarded(ok => {
    $("bRevive").disabled = false;
    if (!ok) { toast("No ad right now — try again later"); return; }
    const p = run.p; run.revived = true; p.hp = st.maxhp; p.inv = 3;
    for (const e of run.en) { if (hypot(e.x - p.x, e.y - p.y) < 300) { if (e.boss) hurtEnemy(e, 300, 0, 0, 0); else killEnemy(e); } }
    run.ep = []; run.fx.push({ k: "ring", x: p.x, y: p.y, r: 300, life: 0.6, max: 0.6 }); sfx.flare();
    setMode("play");
  });
};
$("bGiveUp").onclick = () => finish(false);
function dawn() {
  run.over = true; run.dawnT = 0.001; sfx.dawn();
  for (const e of run.en) burst(e.x, e.y, "#ffd9a0", 3, 80);
  run.en = []; run.ep = [];
  setTimeout(() => finish(true), 2200);
}
function finish(win) {
  run.over = true;
  const bonus = floor(run.t / 6) + floor(run.kills / 15) + (win ? 100 : 0);
  const gain = round((run.coins + bonus) * (1 + 0.2 * save.meta.luck));
  run.gain = gain;
  save.coins += gain; save.runs++; if (win) save.wins++;
  const newBest = run.t > save.best + 0.5; save.best = max(save.best, floor(run.t));
  persist();
  $("oTitle").textContent = win ? "You survived the night!" : "The night won…";
  $("oSub").textContent = win ? "The sun is up. Your lantern can rest." : run.t < DAWN / 2 ? "Upgrades in the menu make your lantern stronger." : "So close to dawn! Try again.";
  $("oTime").textContent = fmt(run.t); $("oLv").textContent = run.lvl; $("oKills").textContent = run.kills;
  $("oCoins").textContent = "+" + gain; $("newBest").hidden = !newBest || win;
  $("bDouble").hidden = gain < 5 || !Kit.canReward(); $("bDouble").disabled = false; $("bDouble").textContent = "▶ ×2 coins";
  setMode("over");
  Kit.interstitial();
}
$("bDouble").onclick = () => {
  $("bDouble").disabled = true;
  Kit.rewarded(ok => {
    if (!ok) { $("bDouble").disabled = false; toast("No ad right now — try again later"); return; }
    save.coins += run.gain; persist(); sfx.coin();
    $("oCoins").textContent = "+" + run.gain * 2; $("bDouble").textContent = "Coins doubled!";
  });
};
$("bAgain").onclick = () => { sfx.click(); Kit.interstitial(); startRun(); };
$("bMenu").onclick = () => { sfx.click(); Kit.interstitial(); setMode("menu"); };

// ---------------------------------------------------------------- экраны
const LAYERS = { menu: "menu", ups: "ups", play: "hud", lvl: "lvl", pause: "pause", dead: "dead", over: "over" };
function setMode(m) {
  mode = m;
  for (const id of ["menu", "ups", "hud", "lvl", "pause", "dead", "over"]) $(id).hidden = true;
  $(LAYERS[m]).hidden = false;
  if (m === "lvl" || m === "pause" || m === "dead") $("hud").hidden = false;
  if (m === "menu") renderMenu();
  if (m === "ups") renderUps();
  if (m === "pause") $("pBuild").textContent = buildText();
  joy.on = false; keys.clear();
  Kit.setPlaying(m === "play");
}
function buildText() {
  const a = Object.entries(run.w).map(([k, l]) => WEAP[k].ico + " " + l).concat(Object.entries(run.ps).map(([k, l]) => PASS[k].ico + " " + l));
  return a.join("   ");
}
const ICON = {
  sound: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 010 7M18.5 5.5a9 9 0 010 13"/></svg>',
  music: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
  back: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  pause: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="4" width="5" height="16" rx="1.5"/><rect x="14" y="4" width="5" height="16" rx="1.5"/></svg>',
};
$("bSound").innerHTML = ICON.sound; $("bMusic").innerHTML = ICON.music; $("uBack").innerHTML = ICON.back; $("bPause").innerHTML = ICON.pause;
function renderMenu() {
  $("coinsM").textContent = save.coins;
  $("bestM").textContent = save.wins ? `Nights survived: ${save.wins} · Best: ${fmt(save.best)}` : save.best ? `Best: ${fmt(save.best)} of 10:00` : "";
  $("bSound").classList.toggle("off", !save.sound); $("bMusic").classList.toggle("off", !save.music);
  $("upBadge").hidden = !META.some(m => save.meta[m.k] < MAXMETA && save.coins >= metaCost(m, save.meta[m.k]));
}
function renderUps() {
  $("coinsU").textContent = save.coins;
  $("upList").innerHTML = META.map(m => {
    const l = save.meta[m.k], c = metaCost(m, l), pips = Array.from({ length: MAXMETA }, (_, i) => `<i class="${i < l ? "on" : ""}"></i>`).join("");
    const act = l >= MAXMETA ? `<span class="max">MAX</span>` : `<button class="btn primary buy ${save.coins < c ? "poor" : ""}" data-k="${m.k}"><i class="coin"></i>${c}</button>`;
    return `<div class="up"><span class="ico">${m.ico}</span><span class="tx"><b>${m.name}</b><small>${m.desc}</small><span class="pips">${pips}</span></span>${act}</div>`;
  }).join("");
}
$("upList").addEventListener("click", e => {
  const b = e.target.closest(".buy"); if (!b) return;
  const m = META.find(x => x.k === b.dataset.k), l = save.meta[m.k], c = metaCost(m, l);
  if (save.coins < c) { toast("Not enough coins — survive longer to earn more"); return; }
  save.coins -= c; save.meta[m.k] = l + 1; persist(); sfx.coin(); renderUps();
});
$("bPlay").onclick = () => { sfx.click(); startRun(); };
$("bUp").onclick = () => { sfx.click(); setMode("ups"); };
$("uBack").onclick = () => { sfx.click(); setMode("menu"); };
function toggleSound() { save.sound = !save.sound; Kit.setSound(save.sound); persist(); renderMenu(); if (save.sound) sfx.click(); }
function toggleMusic() { save.music = !save.music; persist(); renderMenu(); sfx.click(); toast(save.music ? "Music on" : "Music off"); }
$("bSound").onclick = toggleSound; $("bMusic").onclick = toggleMusic;
$("bPSound").onclick = () => { toggleSound(); toast(save.sound ? "Sound on" : "Sound off"); };
$("bPMusic").onclick = toggleMusic;
$("bPause").onclick = () => { if (mode === "play") { sfx.click(); setMode("pause"); } };
$("bResume").onclick = () => { sfx.click(); setMode("play"); };
$("bQuit").onclick = () => { sfx.click(); finish(false); };

let toastT = 0;
function toast(s) { const t = $("toast"); t.textContent = s; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 2200); }
let banT = 0;
function banner(a, b) { const el = $("banner"); el.innerHTML = a + (b ? `<small>${b}</small>` : ""); el.classList.add("on"); clearTimeout(banT); banT = setTimeout(() => el.classList.remove("on"), 3000); }

function startRun() {
  Kit.audio();
  newRun(); cam.x = 0; cam.y = 0;
  setMode("play");
  const h = $("hint");
  if (save.runs < 3) {
    h.textContent = FINE ? "Move with WASD or arrows · your lantern attacks by itself" : "Drag anywhere to move · your lantern attacks by itself";
    h.classList.remove("gone"); setTimeout(() => h.classList.add("gone"), 6000);
  } else h.classList.add("gone");
}

// ---------------------------------------------------------------- ввод
addEventListener("keydown", e => {
  if (e.code === "Escape" || e.code === "KeyP") { if (mode === "play") setMode("pause"); else if (mode === "pause") setMode("play"); return; }
  if (mode === "lvl" && /^Digit[123]$/.test(e.code)) { const b = $("choices").children[+e.code.slice(5) - 1]; if (b) b.click(); return; }
  if (mode === "play") { keys.add(e.code); if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault(); }
});
addEventListener("keyup", e => keys.delete(e.code));
addEventListener("blur", () => keys.clear());
cv.addEventListener("pointerdown", e => {
  Kit.audio();
  if (mode !== "play") return;
  joy.on = true; joy.id = e.pointerId; joy.ox = joy.x = e.clientX; joy.oy = joy.y = e.clientY;
  try { cv.setPointerCapture(e.pointerId); } catch (er) { }
});
cv.addEventListener("pointermove", e => {
  if (!joy.on || e.pointerId !== joy.id) return;
  joy.x = e.clientX; joy.y = e.clientY;
  const dx = joy.x - joy.ox, dy = joy.y - joy.oy, l = hypot(dx, dy);
  if (l > 70) { joy.ox = joy.x - dx / l * 70; joy.oy = joy.y - dy / l * 70; }   // кружок джойстика едет за пальцем
});
const endJoy = e => { if (e.pointerId === joy.id) joy.on = false; };
cv.addEventListener("pointerup", endJoy); cv.addEventListener("pointercancel", endJoy);
document.addEventListener("visibilitychange", () => { if (document.hidden && mode === "play") setMode("pause"); });
Kit.onPause = p => { if (p && mode === "play") setMode("pause"); };

// ---------------------------------------------------------------- рисование
const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const CH = 300, chunks = new Map();
function chunk(cx, cy) {
  const k = cx + "," + cy; let c = chunks.get(k); if (c) return c;
  c = []; let s = hash(cx, cy) * 1e6 | 0; const r = () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; };
  for (let i = 0; i < 16; i++) {
    const t = r(), x = cx * CH + r() * CH, y = cy * CH + r() * CH;
    c.push({ x, y, k: t < 0.45 ? "grass" : t < 0.62 ? "stone" : t < 0.78 ? "bush" : t < 0.92 ? "shroom" : "flower", s: 0.7 + r() * 0.7, ph: r() * TAU });
  }
  if (chunks.size > 400) chunks.clear();
  chunks.set(k, c); return c;
}
function nightK(t) { return t < 300 ? 0.45 + t / 300 * 0.33 : t < 470 ? 0.78 : max(0.25, 0.78 - (t - 470) / 130 * 0.5); }

let VA = { x: 0, y: 0, s: 1 };                                       // экранная точка, где стоит камера
function drawGround(t, now) {
  const dawnMix = run && run.dawnT ? min(1, run.dawnT / 1.5) : 0;
  g.fillStyle = dawnMix ? `rgb(${round(31 + 90 * dawnMix)},${round(48 + 80 * dawnMix)},${round(58 + 40 * dawnMix)})` : "#1f3040";
  const z = VA.s, L = cam.x - VA.x / z, T = cam.y - VA.y / z;
  g.fillRect(L - 10, T - 10, W / z + 20, H / z + 20);
  const x0 = floor(L / CH) - 1, x1 = floor((L + W / z) / CH) + 1;
  const y0 = floor(T / CH) - 1, y1 = floor((T + H / z) / CH) + 1;
  for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
    // крупные пятна травы
    const hx = cx * CH + hash(cx, cy + 7) * CH, hy = cy * CH + hash(cx + 3, cy) * CH;
    g.fillStyle = "rgba(60,110,90,.18)"; g.beginPath(); g.ellipse(hx, hy, 120, 80, hash(cx, cy) * PI, 0, TAU); g.fill();
    for (const d of chunk(cx, cy)) drawDeco(d, now);
  }
}
function drawDeco(d, now) {
  const { x, y, s } = d;
  if (d.k === "grass") { g.strokeStyle = "#2f5148"; g.lineWidth = 2; g.beginPath(); for (let i = -1; i <= 1; i++) { g.moveTo(x + i * 4 * s, y); g.quadraticCurveTo(x + i * 6 * s, y - 6 * s, x + i * 8 * s, y - 11 * s); } g.stroke(); }
  else if (d.k === "stone") { g.fillStyle = "#2c3a4a"; g.beginPath(); g.ellipse(x, y, 12 * s, 8 * s, 0, 0, TAU); g.fill(); g.fillStyle = "#38495c"; g.beginPath(); g.ellipse(x - 2 * s, y - 2 * s, 7 * s, 4 * s, 0, 0, TAU); g.fill(); }
  else if (d.k === "bush") { g.fillStyle = "#24443d"; for (const [ox, oy, r] of [[-10, 2, 12], [8, 3, 13], [0, -6, 14]]) { g.beginPath(); g.arc(x + ox * s, y + oy * s, r * s, 0, TAU); g.fill(); } g.fillStyle = "#2e564b"; g.beginPath(); g.arc(x - 3 * s, y - 9 * s, 7 * s, 0, TAU); g.fill(); }
  else if (d.k === "shroom") {
    const p = 0.6 + 0.4 * sin(now / 700 + d.ph);
    g.fillStyle = "#d8e6f0"; g.fillRect(x - 1.5 * s, y - 6 * s, 3 * s, 7 * s);
    g.fillStyle = "#53e0d0"; g.beginPath(); g.ellipse(x, y - 7 * s, 7 * s, 4.5 * s, 0, PI, TAU); g.fill();
    g.globalCompositeOperation = "lighter"; glow(x, y - 7 * s, 22 * s, "#53e0d0", 0.35 * p); g.globalCompositeOperation = "source-over";
  } else { g.fillStyle = "#c9a7ff"; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; g.beginPath(); g.arc(x + cos(a) * 3 * s, y + sin(a) * 3 * s, 2.4 * s, 0, TAU); g.fill(); } g.fillStyle = "#ffe27a"; g.beginPath(); g.arc(x, y, 1.8 * s, 0, TAU); g.fill(); }
}

function drawLantern(x, y, sc, now, p) {
  const bob = sin(now / 220 + (p ? p.walk : 0)) * 1.8, flick = 0.85 + 0.15 * sin(now / 60) * sin(now / 97);
  g.save(); g.translate(x, y + bob); g.scale(sc, sc);
  if (p && p.flash > 0 && floor(now / 50) % 2) g.globalAlpha = 0.5;
  g.fillStyle = "rgba(0,0,0,.25)"; g.beginPath(); g.ellipse(0, 18 - bob, 13, 4, 0, 0, TAU); g.fill();
  // ручка
  g.strokeStyle = "#7a5a2e"; g.lineWidth = 2.5; g.beginPath(); g.arc(0, -15, 6, PI, TAU); g.stroke();
  // крышка
  g.fillStyle = "#b07a33"; g.beginPath(); g.moveTo(-12, -9); g.lineTo(12, -9); g.lineTo(7, -15); g.lineTo(-7, -15); g.closePath(); g.fill();
  // стекло
  const gr = g.createRadialGradient(0, 2, 1, 0, 2, 13);
  gr.addColorStop(0, "#fff8d6"); gr.addColorStop(0.45, `rgba(255,205,90,${0.95 * flick})`); gr.addColorStop(1, "#e88a1d");
  g.fillStyle = gr; g.beginPath(); g.roundRect(-10, -9, 20, 22, 6); g.fill();
  g.strokeStyle = "#8a5d22"; g.lineWidth = 2; g.stroke();
  g.beginPath(); g.moveTo(0, -9); g.lineTo(0, 13); g.strokeStyle = "rgba(138,93,34,.45)"; g.lineWidth = 1.5; g.stroke();
  // основание
  g.fillStyle = "#b07a33"; g.beginPath(); g.roundRect(-12, 12, 24, 5, 2); g.fill();
  // мордочка
  const lx = p ? clamp(p.fx * 2, -2, 2) : 0;
  g.fillStyle = "#3a2410"; g.beginPath(); g.arc(-4 + lx, 1, 1.9, 0, TAU); g.arc(4 + lx, 1, 1.9, 0, TAU); g.fill();
  g.strokeStyle = "#3a2410"; g.lineWidth = 1.4; g.beginPath(); g.arc(lx, 4, 2.6, 0.15 * PI, 0.85 * PI); g.stroke();
  g.fillStyle = "rgba(255,120,120,.5)"; g.beginPath(); g.arc(-7 + lx, 5, 1.8, 0, TAU); g.arc(7 + lx, 5, 1.8, 0, TAU); g.fill();
  g.restore();
}

function drawEnemy(e, now) {
  const { x, y, r } = e, fl = e.flash > 0;
  g.save(); g.translate(x, y);
  if (e.boss) { drawBoss(e, now, fl); g.restore(); return; }
  if (e.type === "moth") {
    const fa = abs(sin(e.ph * 2.2));
    g.fillStyle = fl ? "#fff" : "#cbb8f0";
    for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(sd * r * 0.75, -2, r * 0.9, r * (0.35 + 0.55 * fa), sd * 0.5, 0, TAU); g.fill(); }
    g.fillStyle = fl ? "#fff" : "#7a6aa8"; g.beginPath(); g.ellipse(0, 0, r * 0.35, r * 0.75, 0, 0, TAU); g.fill();
    g.fillStyle = "#ffe27a"; g.beginPath(); g.arc(-2, -r * 0.45, 1.5, 0, TAU); g.arc(2, -r * 0.45, 1.5, 0, TAU); g.fill();
  } else if (e.type === "shade" || e.type === "elite") {
    const wob = sin(e.ph) * 0.06;
    g.fillStyle = fl ? "#fff" : e.elite ? "#2b1f4f" : "#4d3d7a";
    g.beginPath(); g.ellipse(0, 0, r * (1 + wob), r * (1 - wob), 0, 0, TAU); g.fill();
    g.beginPath(); for (let i = 0; i < 4; i++) { const xx = -r + (i + 0.5) * r / 2; g.moveTo(xx - r / 4, r * 0.6); g.lineTo(xx, r * (1.05 + 0.15 * sin(e.ph + i))); g.lineTo(xx + r / 4, r * 0.6); } g.fill();
    if (e.elite) { g.fillStyle = "#ff6b6b"; for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(sd * r * 0.5, -r * 0.7); g.lineTo(sd * r * 0.9, -r * 1.35); g.lineTo(sd * r * 0.2, -r * 0.85); g.fill(); } }
    g.fillStyle = e.elite ? "#ff5252" : "#ffe27a"; g.beginPath(); g.ellipse(-r * 0.35, -r * 0.15, r * 0.16, r * 0.22, 0, 0, TAU); g.ellipse(r * 0.35, -r * 0.15, r * 0.16, r * 0.22, 0, 0, TAU); g.fill();
  } else if (e.type === "bat") {
    const fa = sin(e.ph * 3);
    g.rotate(atan2(e.vy, e.vx) + PI / 2);
    g.fillStyle = fl ? "#fff" : "#2a2140";
    g.beginPath(); g.moveTo(0, -r * 0.6); g.lineTo(-r * 1.6, -r * 0.2 + fa * r * 0.6); g.lineTo(-r * 0.9, r * 0.3); g.lineTo(-r * 0.4, r * 0.1); g.lineTo(0, r * 0.7); g.lineTo(r * 0.4, r * 0.1); g.lineTo(r * 0.9, r * 0.3); g.lineTo(r * 1.6, -r * 0.2 + fa * r * 0.6); g.closePath(); g.fill();
    g.fillStyle = "#ff6b8a"; g.beginPath(); g.arc(-2.5, -r * 0.2, 1.6, 0, TAU); g.arc(2.5, -r * 0.2, 1.6, 0, TAU); g.fill();
  } else if (e.type === "wisp") {
    const a = 0.55 + 0.3 * sin(e.ph * 1.3);
    g.globalAlpha = a; g.fillStyle = fl ? "#fff" : "#8fe9ff";
    g.beginPath(); g.arc(0, -2, r, PI, 0); g.lineTo(r, r * 0.6); for (let i = 3; i >= 0; i--) g.lineTo(-r + i * r * 2 / 3, r * (0.6 + 0.35 * ((i % 2) ? 1 : -0.2) * (1 + 0.3 * sin(e.ph + i)))); g.closePath(); g.fill();
    g.globalAlpha = 1; g.fillStyle = "#1b3a55"; g.beginPath(); g.arc(-r * 0.35, -3, 2.4, 0, TAU); g.arc(r * 0.35, -3, 2.4, 0, TAU); g.fill();
  } else if (e.type === "thorn") {
    g.rotate(e.ph * 0.2);
    g.fillStyle = fl ? "#fff" : "#3e7a4c"; g.beginPath();
    for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, rr = i % 2 ? r * 0.72 : r * 1.12; g.lineTo(cos(a) * rr, sin(a) * rr); } g.closePath(); g.fill();
    g.fillStyle = "#2b5a37"; g.beginPath(); g.arc(0, 0, r * 0.55, 0, TAU); g.fill();
    g.rotate(-e.ph * 0.2); g.fillStyle = "#ffe27a"; g.beginPath(); g.arc(-4, -2, 2.4, 0, TAU); g.arc(4, -2, 2.4, 0, TAU); g.fill();
  }
  g.restore();
}
function drawBoss(e, now, fl) {
  const r = e.r;
  if (e.tele > 0) { g.strokeStyle = "rgba(255,80,80,.55)"; g.lineWidth = 6; g.setLineDash([12, 10]); g.beginPath(); g.moveTo(0, 0); g.lineTo(e.dirX * 420, e.dirY * 420); g.stroke(); g.setLineDash([]); }
  if (e.kind === "owl") {
    const fa = sin(e.ph * 1.4) * 0.3;
    g.fillStyle = fl ? "#fff" : "#4a3560";
    for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(sd * r * 0.95, r * 0.1, r * 0.65, r * 0.32, sd * (0.6 + fa), 0, TAU); g.fill(); }
    g.fillStyle = fl ? "#fff" : "#6b4f86"; g.beginPath(); g.ellipse(0, 0, r * 0.8, r, 0, 0, TAU); g.fill();
    g.fillStyle = "#8d72a8"; g.beginPath(); g.ellipse(0, r * 0.3, r * 0.5, r * 0.55, 0, 0, TAU); g.fill();
    for (const sd of [-1, 1]) { g.fillStyle = "#6b4f86"; g.beginPath(); g.moveTo(sd * r * 0.3, -r * 0.8); g.lineTo(sd * r * 0.7, -r * 1.25); g.lineTo(sd * r * 0.75, -r * 0.6); g.fill(); }
    for (const sd of [-1, 1]) { g.fillStyle = "#ffd23f"; g.beginPath(); g.arc(sd * r * 0.32, -r * 0.3, r * 0.24, 0, TAU); g.fill(); g.fillStyle = "#1a1030"; g.beginPath(); g.arc(sd * r * 0.32, -r * 0.3, r * 0.11, 0, TAU); g.fill(); }
    g.fillStyle = "#f0a030"; g.beginPath(); g.moveTo(-5, -r * 0.1); g.lineTo(5, -r * 0.1); g.lineTo(0, r * 0.08); g.fill();
  } else if (e.kind === "stag") {
    g.strokeStyle = fl ? "#fff" : "#b9a27a"; g.lineWidth = 5; g.lineCap = "round";
    for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(sd * r * 0.3, -r * 0.6); g.lineTo(sd * r * 0.8, -r * 1.4); g.moveTo(sd * r * 0.6, -r * 1.05); g.lineTo(sd * r * 1.15, -r * 1.2); g.moveTo(sd * r * 0.72, -r * 1.25); g.lineTo(sd * r * 0.55, -r * 1.7); g.stroke(); }
    g.fillStyle = fl ? "#fff" : "#2e2640"; g.beginPath(); g.ellipse(0, 0, r * 0.85, r, 0, 0, TAU); g.fill();
    g.fillStyle = "#463a5e"; g.beginPath(); g.ellipse(0, r * 0.35, r * 0.4, r * 0.45, 0, 0, TAU); g.fill();
    g.fillStyle = "#7dfcff"; g.beginPath(); g.ellipse(-r * 0.32, -r * 0.2, r * 0.13, r * 0.2, -0.3, 0, TAU); g.ellipse(r * 0.32, -r * 0.2, r * 0.13, r * 0.2, 0.3, 0, TAU); g.fill();
  } else {
    const sway = sin(e.ph * 0.6) * 0.12;
    g.rotate(sway);
    g.fillStyle = fl ? "#fff" : "rgba(190,210,255,.85)";
    g.beginPath(); g.moveTo(0, -r * 1.1); g.quadraticCurveTo(r * 1.1, -r * 0.4, r * 0.9, r * 1.0);
    for (let i = 0; i <= 6; i++) g.lineTo(r * 0.9 - i * r * 0.3, r * (1.0 + (i % 2 ? 0.25 : 0) + 0.1 * sin(e.ph + i)));
    g.quadraticCurveTo(-r * 1.1, -r * 0.4, 0, -r * 1.1); g.fill();
    g.fillStyle = "#1c1838"; g.beginPath(); g.ellipse(0, -r * 0.35, r * 0.48, r * 0.5, 0, 0, TAU); g.fill();
    g.fillStyle = "#ff9ad5"; g.beginPath(); g.arc(-r * 0.2, -r * 0.4, r * 0.09, 0, TAU); g.arc(r * 0.2, -r * 0.4, r * 0.09, 0, TAU); g.fill();
  }
}

let menuZoom = 1;                                              // крупнее для обложек
const WIDE = matchMedia("(min-aspect-ratio:5/4) and (min-height:420px)");
function render(now) {
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const R = run, inGame = R && mode !== "menu" && mode !== "ups";
  // камера
  if (inGame) { cam.x += (R.p.x - cam.x) * 0.18; cam.y += (R.p.y - cam.y) * 0.18; }
  else { cam.x = sin(now / 9000) * 40; cam.y = cos(now / 11000) * 30; }
  const sh = cam.shake ? (rnd() - 0.5) * cam.shake : 0;
  g.save();
  // в меню фонарь стоит рядом с текстом, а не под ним
  const ax = inGame ? W / 2 : WIDE.matches ? W * 0.7 : W / 2, ay = inGame ? H / 2 : WIDE.matches ? H / 2 : H * 0.27;
  VA.x = ax; VA.y = ay; VA.s = inGame ? S : S * menuZoom;
  const zs = inGame ? S : S * menuZoom;
  g.translate(ax + sh, ay + sh); g.scale(zs, zs); g.translate(-cam.x, -cam.y);
  drawGround(R ? R.t : 0, now);
  if (!inGame) { drawMenuScene(now); g.restore(); darkness(ax + (0 - cam.x) * zs, ay + (0 - cam.y) * zs, 250 * menuZoom, 0.72, now); return; }
  const p = R.p;
  // угольки
  for (const z of R.zones) {
    const a = min(1, z.life / z.max * 1.5);
    g.globalCompositeOperation = "lighter"; glow(z.x, z.y, z.r * 1.8, "#ff7a1a", 0.55 * a); g.globalCompositeOperation = "source-over";
    g.fillStyle = `rgba(255,170,60,${0.5 * a})`; g.beginPath(); g.arc(z.x, z.y, z.r * 0.45, 0, TAU); g.fill();
  }
  // кристаллы
  g.globalCompositeOperation = "lighter";
  for (const gm of R.gems) { const col = gm.v >= 20 ? "#ffd55a" : gm.v >= 4 ? "#6fe3ff" : "#a98bff"; glow(gm.x, gm.y, 14, col, 0.7); }
  g.globalCompositeOperation = "source-over";
  for (const gm of R.gems) { const col = gm.v >= 20 ? "#ffe9a8" : gm.v >= 4 ? "#bff4ff" : "#d9ccff", s = gm.v >= 4 ? 6 : 4.5; g.fillStyle = col; g.beginPath(); g.moveTo(gm.x, gm.y - s); g.lineTo(gm.x + s * 0.7, gm.y); g.lineTo(gm.x, gm.y + s); g.lineTo(gm.x - s * 0.7, gm.y); g.fill(); }
  for (const pk of R.picks) drawPick(pk, now);
  // враги
  for (const e of R.en) drawEnemy(e, now);
  // игрок
  drawLantern(p.x, p.y, 1.15, now, p);
  // светлячки
  if (R.w.flies) {
    const P = WP.flies, L = R.w.flies - 1, n = P.n[L];
    for (let i = 0; i < n; i++) {
      const a = (R.flyA || 0) + i / n * TAU, fx = p.x + cos(a) * P.rad[L], fy = p.y + sin(a) * P.rad[L];
      g.globalCompositeOperation = "lighter"; glow(fx, fy, 22, "#d6ff6b", 0.8); g.globalCompositeOperation = "source-over";
      g.fillStyle = "#f4ffb8"; g.beginPath(); g.arc(fx, fy, 4, 0, TAU); g.fill();
    }
  }
  // снаряды
  g.globalCompositeOperation = "lighter";
  for (const b of R.pr) { glow(b.x, b.y, 16, "#ffd26b", 0.9); }
  for (const b of R.ep) { glow(b.x, b.y, 20, "#ff7ac8", 0.9); }
  g.globalCompositeOperation = "source-over";
  for (const b of R.pr) { g.fillStyle = "#fff6d0"; g.beginPath(); g.arc(b.x, b.y, 3.5, 0, TAU); g.fill(); }
  for (const b of R.ep) { g.fillStyle = "#ffd6ee"; g.beginPath(); g.arc(b.x, b.y, 5, 0, TAU); g.fill(); }
  // эффекты оружия
  for (const f of R.fx) {
    const a = f.life / f.max;
    if (f.k === "ring") { g.strokeStyle = `rgba(255,220,140,${a})`; g.lineWidth = 8 * a + 2; g.beginPath(); g.arc(f.x, f.y, f.r * (1.15 - a * 0.5), 0, TAU); g.stroke(); g.globalCompositeOperation = "lighter"; glow(f.x, f.y, f.r * 1.2, "#ffb347", 0.25 * a); g.globalCompositeOperation = "source-over"; }
    if (f.k === "beam") {
      g.save(); g.translate(f.x, f.y); g.rotate(f.a);
      const gr = g.createLinearGradient(0, 0, f.len, 0); gr.addColorStop(0, `rgba(255,250,210,${a})`); gr.addColorStop(1, "rgba(255,220,120,0)");
      g.fillStyle = gr; g.fillRect(0, -f.w / 2, f.len, f.w);
      g.fillStyle = `rgba(255,255,255,${a})`; g.fillRect(0, -f.w / 6, f.len * 0.9, f.w / 3);
      g.restore();
    }
    if (f.k === "zap") {
      g.strokeStyle = `rgba(170,230,255,${a})`; g.lineWidth = 3; g.beginPath();
      for (let i = 0; i < f.pts.length - 1; i++) {
        const [ax, ay] = f.pts[i], [bx, by] = f.pts[i + 1]; g.moveTo(ax, ay);
        for (let k = 1; k < 5; k++) { const tt = k / 5; g.lineTo(ax + (bx - ax) * tt + (rnd() - 0.5) * 14, ay + (by - ay) * tt + (rnd() - 0.5) * 14); }
        g.lineTo(bx, by);
      }
      g.stroke();
    }
  }
  // искры
  for (const q of R.parts) { g.globalAlpha = clamp(q.life * 2, 0, 1); g.fillStyle = q.col; g.fillRect(q.x - q.sz / 2, q.y - q.sz / 2, q.sz, q.sz); }
  g.globalAlpha = 1;
  // цифры урона
  g.textAlign = "center"; g.font = "700 12px Unbounded, system-ui";
  for (const t of R.txt) { g.globalAlpha = clamp(t.life * 2.5, 0, 1); g.fillStyle = t.big ? "#ffd55a" : "#fff"; g.strokeStyle = "rgba(0,0,0,.6)"; g.lineWidth = 3; g.strokeText(t.v, t.x, t.y); g.fillText(t.v, t.x, t.y); }
  g.globalAlpha = 1;
  // полоска здоровья под фонарём
  const hpk = p.hp / st.maxhp;
  g.fillStyle = "rgba(0,0,0,.5)"; g.fillRect(p.x - 18, p.y + 26, 36, 5);
  g.fillStyle = hpk > 0.35 ? "#7cf29a" : "#ff6b6b"; g.fillRect(p.x - 18, p.y + 26, 36 * hpk, 5);
  g.restore();

  // темнота ночи с кругом света вокруг фонаря
  const sx = W / 2 + (p.x - cam.x) * S, sy = H / 2 + (p.y - cam.y) * S;
  if (R.dawnT) R.dawnT += 1 / 60;
  const dk = R.dawnT ? max(0, nightK(R.t) * (1 - R.dawnT / 1.2)) : nightK(R.t);
  darkness(sx, sy, st.light, dk, now);
  if (R.dawnT) { g.fillStyle = `rgba(255,200,120,${min(0.45, R.dawnT * 0.3)})`; g.fillRect(0, 0, W, H); }
  if (p.flash > 0) { g.fillStyle = `rgba(255,40,60,${p.flash * 0.8})`; g.fillRect(0, 0, W, H); }
  // полоса здоровья босса
  if (R.boss && !R.boss.dead) {
    const bw = min(520, W - 40), bx = (W - bw) / 2, by = hudBottom + 14;
    g.fillStyle = "rgba(0,0,0,.55)"; g.beginPath(); g.roundRect(bx, by, bw, 14, 7); g.fill();
    g.fillStyle = "#ff5a7a"; g.beginPath(); g.roundRect(bx, by, bw * max(0, R.boss.hp / R.boss.maxhp), 14, 7); g.fill();
    g.fillStyle = "#fff"; g.font = "700 13px Unbounded, system-ui"; g.textAlign = "center"; g.fillText(R.boss.boss.name, W / 2, by + 32);
  }
  // джойстик
  if (joy.on && !FINE) {
    g.fillStyle = "rgba(255,255,255,.12)"; g.beginPath(); g.arc(joy.ox, joy.oy, 46, 0, TAU); g.fill();
    g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 2; g.stroke();
    const dx = joy.x - joy.ox, dy = joy.y - joy.oy, l = hypot(dx, dy), k = l > 46 ? 46 / l : 1;
    g.fillStyle = "rgba(255,255,255,.5)"; g.beginPath(); g.arc(joy.ox + dx * k, joy.oy + dy * k, 20, 0, TAU); g.fill();
  }
}
function darkness(sx, sy, light, alpha, now) {
  const fl = 1 + 0.025 * sin(now / 90) * sin(now / 143), lr = light * S * fl;
  const gr = g.createRadialGradient(sx, sy, lr * 0.3, sx, sy, lr * 1.3);
  gr.addColorStop(0, "rgba(12,10,32,0)"); gr.addColorStop(0.55, `rgba(12,10,32,${alpha * 0.55})`); gr.addColorStop(1, `rgba(12,10,32,${alpha})`);
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = "lighter";
  const wg = g.createRadialGradient(sx, sy, 0, sx, sy, lr * 0.7);
  wg.addColorStop(0, "rgba(255,170,60,.16)"); wg.addColorStop(1, "rgba(255,170,60,0)");
  g.fillStyle = wg; g.fillRect(sx - lr, sy - lr, lr * 2, lr * 2);
  g.globalCompositeOperation = "source-over";
}
function drawPick(pk, now) {
  const b = sin(now / 200 + pk.x) * 2;
  if (pk.kind === "coin") { g.globalCompositeOperation = "lighter"; glow(pk.x, pk.y + b, 16, "#ffcc33", 0.6); g.globalCompositeOperation = "source-over"; g.fillStyle = "#ffcc33"; g.beginPath(); g.arc(pk.x, pk.y + b, 6, 0, TAU); g.fill(); g.strokeStyle = "#c98a00"; g.lineWidth = 2; g.stroke(); }
  if (pk.kind === "heal") { g.fillStyle = "#ff6b8a"; g.beginPath(); const x = pk.x, y = pk.y + b; g.moveTo(x, y + 6); g.bezierCurveTo(x - 10, y - 2, x - 5, y - 10, x, y - 4); g.bezierCurveTo(x + 5, y - 10, x + 10, y - 2, x, y + 6); g.fill(); }
  if (pk.kind === "chest") {
    g.globalCompositeOperation = "lighter"; glow(pk.x, pk.y + b, 40, "#ffd55a", 0.6 + 0.2 * sin(now / 150)); g.globalCompositeOperation = "source-over";
    g.fillStyle = "#8a5a2a"; g.beginPath(); g.roundRect(pk.x - 13, pk.y - 8 + b, 26, 18, 4); g.fill();
    g.fillStyle = "#b07a33"; g.beginPath(); g.roundRect(pk.x - 13, pk.y - 12 + b, 26, 9, 4); g.fill();
    g.fillStyle = "#ffd55a"; g.fillRect(pk.x - 3, pk.y - 6 + b, 6, 7);
  }
}
const demo = Array.from({ length: 14 }, (_, i) => ({ a: i / 14 * TAU, r: 230 + (i % 3) * 45, sp: 0.15 + (i % 4) * 0.04, type: i % 5 === 0 ? "shade" : i % 7 === 3 ? "wisp" : "moth" }));
function drawMenuScene(now) {
  const t = now / 1000;
  for (const d of demo) {
    const a = d.a + t * d.sp, e = { type: d.type, x: cos(a) * d.r, y: sin(a) * d.r * 0.8, r: ET[d.type].r, ph: t * 6 + d.a * 3, vx: -sin(a), vy: cos(a), flash: 0 };
    drawEnemy(e, now);
  }
  for (let i = 0; i < 3; i++) { const a = t * 2.4 + i / 3 * TAU; g.globalCompositeOperation = "lighter"; glow(cos(a) * 62, sin(a) * 62, 20, "#d6ff6b", 0.8); g.globalCompositeOperation = "source-over"; g.fillStyle = "#f4ffb8"; g.beginPath(); g.arc(cos(a) * 62, sin(a) * 62, 3.5, 0, TAU); g.fill(); }
  drawLantern(0, 0, 1.8, now, null);
}

// ---------------------------------------------------------------- HUD и цикл
let hudT = 0, hudBottom = 70;
function updateHud() {
  const R = run, hr = $("hudRow").getBoundingClientRect();
  if (hr.bottom > 0) hudBottom = hr.bottom;
  $("xpFill").style.width = (100 * R.xp / needXp(R.lvl)).toFixed(1) + "%";
  $("lvH").textContent = "LV " + R.lvl;
  $("timeH").textContent = fmt(DAWN - R.t);
  $("killH").textContent = R.kills + " ☠";
}
let last = 0, acc = 0, musT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000; last = now;
  if (dt > 0.1) dt = 0.1;
  if (mode === "play" && !Kit.paused && !document.hidden) {
    acc += dt;
    while (acc >= 1 / 60) { step(1 / 60); acc -= 1 / 60; if (mode !== "play") { acc = 0; break; } }
    if ((hudT -= dt) <= 0) { hudT = 0.1; updateHud(); }
  }
  if ((musT -= dt) <= 0) { musT = 0.12; musicTick(); }
  render(now);
}

// ---------------------------------------------------------------- запуск
(async () => {
  resize();
  await Kit.init();
  save = await Kit.load(KEY, save);
  save.meta = Object.assign({ hp: 0, dmg: 0, spd: 0, mag: 0, cd: 0, luck: 0 }, save.meta);
  Kit.setSound(save.sound);
  setMode("menu");
  window.__lv = { get run() { return run; }, get mode() { return mode; }, save, step, startRun, newRun, recalc, st, setMode, finish, openLevel, get choices() { return choices; }, g, drawLantern, drawEnemy, glow, ET, updateHud, set menuZoom(v) { menuZoom = v; } };
  requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); Kit.ready(); });
})();
})();
