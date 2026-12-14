(() => {
"use strict";
const $ = id => document.getElementById(id);
const { hypot, min, max, random: rnd, sin, cos, atan2, PI, sqrt, abs, round } = Math;
const TAU = PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const pick = a => a[(rnd() * a.length) | 0];

// ---------------------------------------------------------------- платформа (Playgama Bridge есть только в веб-сборке)
const BR = window.bridge && typeof window.bridge.initialize === "function" ? window.bridge : null;
const msg = (m, d) => { if (BR) try { BR.platform.sendMessage(m, d).catch(() => { }); } catch (e) { } };
const canReward = () => !!(BR && BR.advertisement.isRewardedSupported);
function interstitial() { if (BR && BR.advertisement.isInterstitialSupported) try { BR.advertisement.showInterstitial(); } catch (e) { } }

// ---------------------------------------------------------------- языки
const RU_LIKE = ["ru", "be", "kk", "uk", "uz", "ky", "tg", "hy", "az", "tk"];
const pickLang = c => RU_LIKE.includes(String(c || "").slice(0, 2).toLowerCase()) ? "ru" : "en";
const FORCED = window.FORCE_LANG || "";        // английская сборка для зарубежных сайтов задаёт язык жёстко
let LANG = FORCED || pickLang(new URLSearchParams(location.search).get("lang") || navigator.language);
const FINE = matchMedia("(pointer: fine)").matches;
const STR = {
  ru: {
    title: "Толкай!", tagline: "Сталкивай соперников в воду, ешь ягоды и стань самым большим на тонущем острове.",
    langBtn: "Язык: русский. Нажми — English", play: "Играть", skins: "Скины", back: "Назад", sound: "Звук", exit: "В меню", dash: "Рывок",
    best: n => `Рекорд: ${n}`, bestS: "Рекорд", size: "Размер", kills: "Столкнул",
    sinking: "Остров тонет!", last30: "30 секунд!", you: "Ты",
    fell: "Ты в воде!", deadBy: n => `Тебя столкнул ${n}.`, deadSelf: "Осторожно с краем острова!",
    revive: "Ещё шанс", reviveAd: "▶ Продолжить", finish: "Завершить",
    win: "Победа!", top3: "Отлично!", over: "Раунд окончен",
    place: (p, n) => `Место ${p} из ${n}`, again: "Ещё раунд", home: "В меню", x2: "▶ Удвоить монеты", doubled: "Монеты удвоены!",
    pushed: n => `${n} в воде!`, buy: "Купить", sel: "Выбран", choose: "Выбрать", noCoins: "Не хватает монет — сыграй ещё раунд",
    adFail: "Реклама сейчас недоступна — попробуй позже.",
    big: "▶ Начать большим", missions: "Задания", daily: "Задания на день", claim: n => `Забрать +${n}`, claimed: "Готово",
    mDone: "Задание выполнено!", mClaim: "Задание готово! Забери награду в меню", newIn: (h, m) => `Новые задания через ${h} ч ${m} мин`,
    m_kills: n => `Столкни в воду ${n} соперников`, m_berries: n => `Съешь ${n} ягод`, m_gold: n => `Съешь ${n} золотых ягод`,
    m_rounds: n => `Сыграй ${n} раунд${n < 5 ? "а" : "ов"}`, m_top3: n => n > 1 ? `Займи место в тройке ${n} раза` : "Займи место в тройке",
    m_size: n => `Вырасти до размера ${n}`, m_win: () => "Выиграй раунд",
    ctrl: FINE ? "Мышь — двигаться · клик или пробел — рывок" : "Веди пальцем — двигаться · кнопка — рывок",
    names: ["Пончик", "Бублик", "Кексик", "Тефтеля", "Ватрушка", "Пельмень", "Сырник", "Блинчик", "Пряник", "Колобок", "Бурундук", "Шарик", "Тапок", "Мармелад", "Огурчик", "Батон", "Помидорка", "Ёжик", "Плюшка", "Зефирка"],
  },
  en: {
    title: "Shove Isle", tagline: "Bump rivals into the sea, eat berries and become the biggest on a sinking island.",
    langBtn: "Language: English. Tap — русский", play: "Play", skins: "Skins", back: "Back", sound: "Sound", exit: "Menu", dash: "Dash",
    best: n => `Best: ${n}`, bestS: "Best", size: "Size", kills: "Bumped",
    sinking: "The island is sinking!", last30: "30 seconds!", you: "You",
    fell: "Splash!", deadBy: n => `${n} bumped you off.`, deadSelf: "Watch the edge of the island!",
    revive: "One more chance", reviveAd: "▶ Continue", finish: "Finish",
    win: "Victory!", top3: "Great!", over: "Round over",
    place: (p, n) => `Place ${p} of ${n}`, again: "Next round", home: "Menu", x2: "▶ Double coins", doubled: "Coins doubled!",
    pushed: n => `${n} is in the water!`, buy: "Buy", sel: "Selected", choose: "Select", noCoins: "Not enough coins — play another round",
    adFail: "No ad available right now — try again later.",
    big: "▶ Start big", missions: "Missions", daily: "Daily missions", claim: n => `Claim +${n}`, claimed: "Done",
    mDone: "Mission complete!", mClaim: "Mission done! Claim it in the Menu", newIn: (h, m) => `New missions in ${h}h ${m}m`,
    m_kills: n => `Bump ${n} rivals into the sea`, m_berries: n => `Eat ${n} berries`, m_gold: n => `Eat ${n} golden berries`,
    m_rounds: n => `Play ${n} rounds`, m_top3: n => n > 1 ? `Finish in the top 3, ${n} times` : "Finish in the top 3",
    m_size: n => `Reach size ${n}`, m_win: () => "Win a round",
    ctrl: FINE ? "Mouse — move · click or space — dash" : "Drag to move · button — dash",
    names: ["Muffin", "Bagel", "Noodle", "Pickle", "Waffle", "Biscuit", "Dumpling", "Pretzel", "Nugget", "Bubbles", "Peanut", "Taco", "Marshmallow", "Pancake", "Jellybean", "Meatball", "Cupcake", "Potato", "Sprout", "Donut"],
  },
};
const t = (k, ...a) => { const v = STR[LANG][k] ?? STR.ru[k]; return typeof v === "function" ? v(...a) : v; };
function applyLang() {
  document.documentElement.lang = LANG;
  document.title = t("title");
  document.querySelectorAll("[data-t]").forEach(el => { el.textContent = t(el.dataset.t); });
  document.querySelectorAll("[data-ta]").forEach(el => { el.setAttribute("aria-label", t(el.dataset.ta)); });
  $("ctrlhint").textContent = t("ctrl");
}

// ---------------------------------------------------------------- сохранение
const KEY = "bump-v1";
const save = { coins: 0, skin: 0, owned: [0, 1], best: 0, wins: 0, rounds: 0, sound: true };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { }
function store() {
  const s = JSON.stringify(save);
  try { localStorage.setItem(KEY, s); } catch (e) { }
  if (BR) try { BR.storage.set(KEY, s).catch(() => { }); } catch (e) { }
}

// ---------------------------------------------------------------- задания на день: 3 штуки, меняются в полночь по местному времени
const MDEF = { kills: [3, 5, 8], berries: [100, 200, 300], gold: [5, 8, 12], rounds: [3, 4, 5], top3: [1, 2, 3], size: [40, 60, 80], win: [1] };
const MAXED = { size: 1 };                                  // прогресс = лучший результат, а не сумма
const dayKey = () => { const d = new Date(); return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); };
function daily() {
  const day = dayKey();
  if (!save.daily || save.daily.day !== day) {
    let seed = 0; for (const ch of day) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
    const r = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
    const kinds = Object.keys(MDEF).sort((a, b) => a < b ? -1 : 1), list = [];
    while (list.length < 3) {
      const k = kinds[(r() * kinds.length) | 0]; if (list.some(m => m.k === k)) continue;
      const lv = (r() * MDEF[k].length) | 0;
      list.push({ k, n: MDEF[k][lv], p: 0, c: 0, rw: k === "win" ? 120 : 50 + lv * 25 });
    }
    save.daily = { day, list };
  }
  return save.daily.list;
}
const claimable = () => daily().filter(m => m.p >= m.n && !m.c).length;
function mission(k, v) {                                    // v — прибавка (или текущее значение для MAXED)
  if (!world || world.mode !== "play") return;
  for (const m of daily()) {
    if (m.k !== k || m.p >= m.n) continue;
    m.p = MAXED[k] ? max(m.p, v) : m.p + v;
    if (m.p >= m.n) { m.p = m.n; if (ui === "hud") feed(t("mDone")); sfx.gold(); }
  }
}
function claimMission(i, mult) {
  const m = daily()[i]; if (!m || m.p < m.n || m.c) return;
  m.c = 1; save.coins += m.rw * mult; store(); sfx.coin(); renderMissions();
}

// ---------------------------------------------------------------- скины: цвет, узор (0 нет, 1 пятна, 2 полосы, 3 два цвета), аксессуар (0 нет, 1 кепка, 2 рожки, 3 бант, 4 очки, 5 нимб, 6 корона-цветок)
const SKINS = [
  { c: "#ffb547", p: 0, a: 0, price: 0 }, { c: "#5ed1ff", p: 0, a: 0, price: 0 },
  { c: "#ff6f91", p: 1, a: 0, price: 50 }, { c: "#8be36b", p: 2, a: 0, price: 80 },
  { c: "#b48cff", p: 0, a: 1, price: 120 }, { c: "#ffd84d", p: 3, a: 0, price: 150 },
  { c: "#ff8a3d", p: 0, a: 2, price: 200 }, { c: "#4de0b5", p: 1, a: 3, price: 250 },
  { c: "#f4f1ea", p: 2, a: 4, price: 300 }, { c: "#ff5a5a", p: 3, a: 1, price: 350 },
  { c: "#3f7bff", p: 0, a: 5, price: 450 }, { c: "#2c3447", p: 1, a: 2, price: 550 },
  { c: "#ff9ad5", p: 3, a: 6, price: 650 }, { c: "#7be0ff", p: 2, a: 5, price: 800 },
  { c: "#ffe066", p: 1, a: 6, price: 1000 }, { c: "#9b5de5", p: 3, a: 4, price: 1200 },
];
const shade = (hex, k) => { const n = parseInt(hex.slice(1), 16); const f = v => clamp(round(k < 0 ? v * (1 + k) : v + (255 - v) * k), 0, 255); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };

// ---------------------------------------------------------------- звук
let ac = null, extMute = false, platAudio = true, noiseBuf = null;
function audio() {
  if (!save.sound || extMute) return null;
  try {
    if (!ac) {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.6, ac.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1;
    }
    if (ac.state === "suspended") ac.resume();
  } catch (e) { ac = null; }
  return ac;
}
function setExtMute(m) { extMute = m; if (ac) try { m || !save.sound ? ac.suspend() : ac.resume(); } catch (e) { } }
document.addEventListener("visibilitychange", () => setExtMute(document.hidden || !platAudio));
function tone(f, dur, vol, type, f2, when) {
  const a = audio(); if (!a) return;
  const t0 = a.currentTime + (when || 0), o = a.createOscillator(), g = a.createGain();
  o.type = type || "sine"; o.frequency.setValueAtTime(f, t0); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + dur + 0.05);
}
function noise(dur, vol, f, q) {
  const a = audio(); if (!a || !noiseBuf) return;
  const t0 = a.currentTime, s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain();
  s.buffer = noiseBuf; b.type = "bandpass"; b.frequency.setValueAtTime(f, t0); b.Q.value = q || 1;
  g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  s.connect(b).connect(g).connect(a.destination); s.start(t0); s.stop(t0 + dur);
}
let lastEat = 0;
const sfx = {
  eat: () => { const n = performance.now(); if (n - lastEat < 45) return; lastEat = n; tone(700 + rnd() * 300, 0.07, 0.05, "triangle", 1200); },
  gold: () => { tone(880, 0.1, 0.07, "triangle"); tone(1320, 0.14, 0.06, "triangle", 0, 0.06); },
  dash: () => noise(0.22, 0.12, 900, 0.8),
  hit: k => { tone(140, 0.12, 0.05 + 0.1 * k, "sine", 70); noise(0.08, 0.05 + 0.08 * k, 400, 1); },
  splash: () => { noise(0.5, 0.18, 1200, 0.5); tone(300, 0.25, 0.05, "sine", 90); },
  kill: () => [0, 4, 7].forEach((s, i) => tone(523 * 2 ** (s / 12), 0.18, 0.07, "triangle", 0, i * 0.07)),
  win: () => [0, 4, 7, 12].forEach((s, i) => tone(523 * 2 ** (s / 12), 0.3, 0.08, "triangle", 0, i * 0.1)),
  coin: () => { tone(1100, 0.08, 0.06, "square"); tone(1650, 0.12, 0.05, "square", 0, 0.07); },
  click: () => tone(600, 0.05, 0.04, "triangle"),
};

// ---------------------------------------------------------------- экраны и мелочи интерфейса
const LAYERS = ["home", "shop", "tasks", "hud", "dead", "result"];
let ui = "home";
function show(id) {
  for (const l of LAYERS) $(l).hidden = !(l === id || (l === "hud" && (id === "dead")));
  ui = id;
  syncPlaying();
  if (id === "home") renderHome();
  if (id === "shop") renderShop();
  if (id === "tasks") renderMissions();
}
const toastEl = $("toast"); let toastT = 0;
function toast(s) { toastEl.textContent = s; toastEl.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove("on"), 2400); }
let feedT = 0;
function feed(s) { $("feed").textContent = s; $("feed").classList.add("on"); clearTimeout(feedT); feedT = setTimeout(() => $("feed").classList.remove("on"), 1600); }
const ic = d => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON = {
  back: ic('<path d="M15 5l-7 7 7 7"/>'),
  sound: ic('<path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 010 7M18.5 5.5a9 9 0 010 13"/>'),
  mute: ic('<path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M22 9l-6 6M16 9l6 6"/>'),
  exit: ic('<path d="M15 5l-7 7 7 7"/>'),
};

function renderHome() {
  $("bLang").textContent = LANG === "ru" ? "EN" : "RU"; $("bLang").hidden = !!FORCED;
  $("coinsH").textContent = save.coins;
  $("bestH").textContent = save.best ? t("best", save.best) : "";
  $("bSound").innerHTML = save.sound ? ICON.sound : ICON.mute; $("bSound").classList.toggle("off", !save.sound);
  $("bBig").hidden = !canReward();
  const n = claimable(); $("mBadge").textContent = n; $("mBadge").hidden = !n;
  const c = $("meSkin"), g = c.getContext("2d"); g.clearRect(0, 0, 64, 64);
  drawBlob(g, 32, 34, 24, SKINS[save.skin], 0.6, 0.3, 0, 1);
}
function renderMissions() {
  const L = daily();
  $("mList").innerHTML = L.map((m, i) => {
    const done = m.p >= m.n, pct = round(100 * m.p / m.n);
    const act = m.c ? `<span class="mok">✓ ${t("claimed")}</span>`
      : done ? `<button class="btn primary sm" data-c="${i}">${t("claim", m.rw)}</button>${canReward() ? `<button class="btn ad sm" data-x="${i}">▶ ×2</button>` : ""}`
      : `<span class="mrw"><i class="coin"></i>${m.rw}</span>`;
    return `<div class="mrow ${m.c ? "fin" : ""}"><div class="mtxt">${t("m_" + m.k, m.n)}<div class="mbar"><i style="width:${pct}%"></i></div><small>${m.p} / ${m.n}</small></div><div class="mact">${act}</div></div>`;
  }).join("");
  const now = new Date(), mid = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1), left = max(0, mid - now);
  $("mNext").textContent = t("newIn", (left / 36e5) | 0, ((left / 6e4) | 0) % 60);
  $("coinsM").textContent = save.coins;
}
$("mList").addEventListener("click", e => {
  const c = e.target.closest("[data-c]"), x = e.target.closest("[data-x]");
  if (c) claimMission(+c.dataset.c, 1);
  if (x) rewarded("m" + x.dataset.x);
});
function renderShop() {
  $("coinsS").textContent = save.coins;
  $("skins").innerHTML = SKINS.map((s, i) => {
    const own = save.owned.includes(i), sel = save.skin === i;
    return `<button class="skin ${sel ? "sel" : ""} ${own ? "" : "lock"} ${!own && save.coins < s.price ? "poor" : ""}" data-i="${i}"><canvas width="128" height="128"></canvas>${own ? `<span>${sel ? t("sel") : t("choose")}</span>` : `<span class="price"><i class="coin"></i>${s.price}</span>`}</button>`;
  }).join("");
  $("skins").querySelectorAll("canvas").forEach(c => { const i = +c.parentNode.dataset.i, g = c.getContext("2d"); g.scale(2, 2); drawBlob(g, 32, 35, 23, SKINS[i], 0.5, 0.25, 0, 1); });
}
$("skins").addEventListener("click", e => {
  const b = e.target.closest(".skin"); if (!b) return;
  const i = +b.dataset.i, s = SKINS[i];
  if (save.owned.includes(i)) { save.skin = i; sfx.click(); }
  else if (save.coins >= s.price) { save.coins -= s.price; save.owned.push(i); save.skin = i; sfx.coin(); }
  else { toast(t("noCoins")); return; }
  store(); renderShop();
});

// ---------------------------------------------------------------- мир
const R0 = 760, RMIN = 300, ROUND = 120, SHRINK_AT = 15, NBOTS = 11;
const MAXM = 200;
let W = 0, H = 0, dpr = 1;
const cv = $("cv"), g = cv.getContext("2d");
let world = null, me = null;
const cam = { x: 0, y: 0, s: 1 };

const rad = m => 20 * sqrt(m / 10);
function makeEnt(name, skin, bot) {
  return { name, skin, bot, x: 0, y: 0, vx: 0, vy: 0, m: 10, r: 20, ix: 0, iy: 0, mag: 0, fx: 1, fy: 0,
    dashCd: 0, dashT: 0, stun: 0, hits: null, lastBy: null, lastAt: -9, alive: true, fall: 0, kills: 0, inv: 0,
    think: rnd() * 0.3, aggr: 0.35 + rnd() * 0.6, skill: 0.4 + rnd() * 0.55, wob: rnd() * 10, respawn: 0, peak: 10 };
}
function spawnPos(R, near) {
  for (let k = 0; k < 40; k++) {
    const a = rnd() * TAU, d = sqrt(rnd()) * R * (near || 0.75), x = cos(a) * d, y = sin(a) * d;
    if (world.ents.every(o => !o.alive || hypot(o.x - x, o.y - y) > o.r + 90)) return [x, y];
  }
  return [0, 0];
}
function newWorld(mode) {
  const names = STR[LANG].names.slice().sort(() => rnd() - 0.5);
  world = { mode, t: 0, R: R0, ents: [], orbs: [], parts: [], rings: [], over: false, shrinkSaid: false, last30: false, revived: false, deathMass: 0 };
  const n = mode === "play" ? NBOTS : 10;
  for (let i = 0; i < n; i++) {
    const e = makeEnt(names[i % names.length], SKINS[(rnd() * SKINS.length) | 0], true);
    const [x, y] = spawnPos(R0); e.x = x; e.y = y;
    if (mode === "demo") { e.m = 10 + rnd() * 40; e.r = rad(e.m); }
    world.ents.push(e);
  }
  me = null;
  if (mode === "play") {
    me = makeEnt(t("you"), SKINS[save.skin], false);
    const [x, y] = spawnPos(R0, 0.45); me.x = x; me.y = y;
    world.ents.push(me);
    cam.x = me.x; cam.y = me.y;
  }
  for (let i = 0; i < 130; i++) addOrb();
}
const ORB_COL = ["#ff4d6d", "#ffb703", "#8338ec", "#3a86ff", "#06d6a0", "#ff7b00"];
function addOrb(x, y, gold) {
  if (x === undefined) { const a = rnd() * TAU, d = sqrt(rnd()) * (world.R - 30); x = cos(a) * d; y = sin(a) * d; }
  gold = gold ?? rnd() < 0.06;
  world.orbs.push({ x, y, v: gold ? 3 : 0.5, r: gold ? 11 : 7, c: gold ? "#ffd23f" : pick(ORB_COL), gold, ph: rnd() * TAU });
}
function burst(x, y, col, n, sp, sz) {
  for (let i = 0; i < n; i++) { const a = rnd() * TAU, v = (0.3 + rnd()) * sp; world.parts.push({ x, y, vx: cos(a) * v, vy: sin(a) * v, life: 1, col, sz: sz * (0.6 + rnd() * 0.6) }); }
}

function doDash(e) {
  if (e.dashCd > 0 || !e.alive || e.fall) return;
  const l = hypot(e.ix, e.iy);
  let dx = e.fx, dy = e.fy;
  if (l > 0.1) { dx = e.ix / l; dy = e.iy / l; }
  const p = 560 * (10 / e.m) ** 0.08;
  e.vx += dx * p; e.vy += dy * p;
  e.dashT = 0.26; e.dashCd = 1.5; e.hits = new Set();
  if (e === me) { sfx.dash(); vib(15); }
  burst(e.x - dx * e.r, e.y - dy * e.r, "rgba(255,255,255,.8)", 6, 90, e.r * 0.25);
}

// ---------------------------------------------------------------- боты
function think(b) {
  const W_ = world, R = W_.R, d = hypot(b.x, b.y) || 1;
  let tx = 0, ty = 0, dash = false;
  const edge = R - d;
  if (edge < b.r * 1.1 + 70) { tx = -b.x / d; ty = -b.y / d; }
  else {
    let threat = null, td = 1e9, prey = null, ps = -1e9;
    for (const o of W_.ents) {
      if (o === b || !o.alive || o.fall) continue;
      const dx = o.x - b.x, dy = o.y - b.y, dd = hypot(dx, dy);
      if (dd > 460) continue;
      if (o.m > b.m * 1.3 && dd < td) { threat = o; td = dd; }
      if (o.m < b.m * 1.15 || b.aggr > 0.8) {
        const pe = R - hypot(o.x, o.y);
        const s = b.aggr * 320 - dd * 0.55 - pe * 0.45 + (o.m > b.m ? -60 : 30) + (o === me ? 25 : 0) - (o.inv > 0 ? 999 : 0);
        if (s > ps) { ps = s; prey = o; }
      }
    }
    if (threat && td < 230 && !(prey && ps > 120)) {
      const ax = b.x - threat.x, ay = b.y - threat.y, al = hypot(ax, ay) || 1;
      tx = ax / al * 0.6 - b.x / d * 0.6; ty = ay / al * 0.6 - b.y / d * 0.6;
      if (td < threat.r + b.r + 40 && rnd() < 0.3) dash = true;
    } else if (prey && ps > 0) {
      const pd = hypot(prey.x, prey.y) || 1, ox = prey.x / pd, oy = prey.y / pd;
      const myRad = b.x * ox + b.y * oy;
      const dx = prey.x - b.x, dy = prey.y - b.y, dd = hypot(dx, dy) || 1;
      if (myRad < pd - prey.r * 0.5) {                         // я со стороны центра — толкаю наружу
        tx = dx / dd; ty = dy / dd;
        const outward = (dx * ox + dy * oy) / dd;
        if (dd < b.r + prey.r + 110 && outward > 0.25 && rnd() < b.skill) dash = true;
      } else {                                                 // захожу со стороны центра
        const ax = prey.x - ox * (prey.r + b.r + 50) - b.x, ay = prey.y - oy * (prey.r + b.r + 50) - b.y, al = hypot(ax, ay) || 1;
        tx = ax / al; ty = ay / al;
      }
    } else {
      let best = null, bd = 1e9;
      for (const o of W_.orbs) {
        const dd = hypot(o.x - b.x, o.y - b.y) - (o.gold ? 120 : 0) + (R - hypot(o.x, o.y) < 60 ? 200 : 0);
        if (dd < bd) { bd = dd; best = o; }
      }
      if (best) { const dx = best.x - b.x, dy = best.y - b.y, l = hypot(dx, dy) || 1; tx = dx / l; ty = dy / l; }
      else { tx = -b.x / d; ty = -b.y / d; }
    }
  }
  const jit = (1 - b.skill) * 0.9 * (rnd() - 0.5), a = atan2(ty, tx) + jit;
  b.ix = cos(a); b.iy = sin(a); b.mag = 1;
  if (dash) doDash(b);
}

// ---------------------------------------------------------------- шаг мира
function killFeed(e) {
  if (e.lastBy && world.t - e.lastAt < 4 && e.lastBy.alive && !e.lastBy.fall) {
    const k = e.lastBy; k.kills++;
    k.m = min(MAXM, k.m + e.m * 0.3); k.r = rad(k.m); k.peak = max(k.peak, k.m);
    if (k === me) { feed(t("pushed", e.name)); sfx.kill(); vib([20, 40, 20]); mission("kills", 1); mission("size", round(me.m)); }
    return k;
  }
  return null;
}
function step(dt) {
  const W_ = world;
  W_.t += dt;
  const play = W_.mode === "play";
  if (play) {
    const k = clamp((W_.t - SHRINK_AT) / (ROUND - SHRINK_AT - 12), 0, 1);
    W_.R = R0 + (RMIN - R0) * (k * (2 - k));
    if (W_.t > SHRINK_AT && !W_.shrinkSaid) { W_.shrinkSaid = true; if (me.alive) feed(t("sinking")); }
    if (W_.t > ROUND - 30 && !W_.last30) { W_.last30 = true; if (me.alive) feed(t("last30")); }
  }
  for (const e of W_.ents) {
    if (!e.alive) {
      if (e.bot && (e.respawn -= dt) <= 0 && (!play || W_.t < ROUND - 20)) {
        const used = new Set(W_.ents.map(o => o.name)), free = STR[LANG].names.filter(n => !used.has(n));
        Object.assign(e, makeEnt(free.length ? pick(free) : e.name, SKINS[(rnd() * SKINS.length) | 0], true));
        const [x, y] = spawnPos(W_.R, 0.7); e.x = x; e.y = y;
        e.m = 10 + rnd() * min(30, W_.t * 0.25); e.r = rad(e.m); e.inv = 1.2;
      }
      continue;
    }
    if (e.fall) {
      e.fall += dt / 0.55; e.vx *= 0.9; e.vy *= 0.9; e.x += e.vx * dt; e.y += e.vy * dt;
      if (e.fall >= 1) die(e);
      continue;
    }
    if (e.bot && (e.think -= dt) <= 0) { e.think = 0.12 + (1 - e.skill) * 0.2 + rnd() * 0.08; think(e); }
    e.dashCd = max(0, e.dashCd - dt); e.dashT = max(0, e.dashT - dt); e.stun = max(0, e.stun - dt); e.inv = max(0, e.inv - dt);
    const sp = 290 * (10 / e.m) ** 0.16;
    const l = hypot(e.ix, e.iy);
    let ux = 0, uy = 0;
    if (l > 0.01) { ux = e.ix / l; uy = e.iy / l; e.fx = ux; e.fy = uy; }
    const m = clamp(e.mag, 0, 1);
    const resp = e.dashT > 0 ? 0.6 : e.stun > 0 ? 1.2 : 7;
    const k = min(1, resp * dt);
    e.vx += (ux * sp * m - e.vx) * k; e.vy += (uy * sp * m - e.vy) * k;
    e.x += e.vx * dt; e.y += e.vy * dt;
    if (e.m > 40) { e.m -= (e.m - 40) * 0.025 * dt; e.r = rad(e.m); }
    if (e.dashT > 0 && rnd() < 0.5) W_.parts.push({ x: e.x - ux * e.r, y: e.y - uy * e.r, vx: -e.vx * 0.1, vy: -e.vy * 0.1, life: 0.6, col: "rgba(255,255,255,.55)", sz: e.r * 0.3 });
  }
  // столкновения
  const E = W_.ents;
  for (let i = 0; i < E.length; i++) {
    const a = E[i]; if (!a.alive || a.fall) continue;
    for (let j = i + 1; j < E.length; j++) {
      const b = E[j]; if (!b.alive || b.fall) continue;
      let dx = b.x - a.x, dy = b.y - a.y; const d = hypot(dx, dy), ov = a.r + b.r - d;
      if (ov <= 0) continue;
      const nx = d ? dx / d : 1, ny = d ? dy / d : 0, tm = a.m + b.m;
      a.x -= nx * ov * (b.m / tm); a.y -= ny * ov * (b.m / tm); b.x += nx * ov * (a.m / tm); b.y += ny * ov * (a.m / tm);
      const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      let hard = 0;
      if (rv < 0) {
        const jj = -(1.7) * rv / (1 / a.m + 1 / b.m);
        a.vx -= jj / a.m * nx; a.vy -= jj / a.m * ny; b.vx += jj / b.m * nx; b.vy += jj / b.m * ny;
        hard = min(1, -rv / 500);
        // кто толкнул: у кого скорость к другому больше
        const va = a.vx * nx + a.vy * ny, vb = -(b.vx * nx + b.vy * ny);
        if (-rv > 120) { if (va > vb) { b.lastBy = a; b.lastAt = W_.t; } else { a.lastBy = b; a.lastAt = W_.t; } }
      }
      for (const [p, q, s] of [[a, b, 1], [b, a, -1]]) {
        if (p.dashT > 0 && p.hits && !p.hits.has(q) && q.inv <= 0) {
          p.hits.add(q);
          const f = 620 * clamp(2 * p.m / (p.m + q.m), 0.45, 1.7);
          q.vx += nx * s * f; q.vy += ny * s * f; q.stun = 0.35; q.lastBy = p; q.lastAt = W_.t;
          p.vx *= 0.5; p.vy *= 0.5; hard = 1;
          burst((a.x + b.x) / 2 + nx * (a.r - b.r) / 2, (a.y + b.y) / 2 + ny * (a.r - b.r) / 2, "#fff", 10, 220, 5);
          W_.rings.push({ x: a.x + nx * a.r, y: a.y + ny * a.r, r: 10, life: 1 });
        }
      }
      if (hard > 0.15 && (a === me || b === me)) { sfx.hit(hard); vib(hard > 0.6 ? 25 : 10); shake = max(shake, hard * 8); }
    }
  }
  // ягоды, край острова
  for (const e of E) {
    if (!e.alive || e.fall) continue;
    for (let i = W_.orbs.length - 1; i >= 0; i--) {
      const o = W_.orbs[i];
      if (abs(o.x - e.x) > e.r + 12 || abs(o.y - e.y) > e.r + 12) continue;
      if (hypot(o.x - e.x, o.y - e.y) < e.r + o.r * 0.5) {
        e.m = min(MAXM, e.m + o.v); e.r = rad(e.m); e.peak = max(e.peak, e.m);
        W_.orbs.splice(i, 1);
        if (e === me) { o.gold ? sfx.gold() : sfx.eat(); mission("berries", 1); if (o.gold) mission("gold", 1); mission("size", round(me.m)); }
        if (o.gold) burst(o.x, o.y, "#ffd23f", 8, 120, 4);
      }
    }
    if (hypot(e.x, e.y) > W_.R + e.r * 0.15) {
      e.fall = 0.001; burst(e.x, e.y, "rgba(220,245,255,.9)", 16, 200, e.r * 0.18);
      W_.rings.push({ x: e.x, y: e.y, r: e.r, life: 1, water: true });
      const k = killFeed(e);
      if (e === me) { sfx.splash(); vib([40, 60, 40]); world.deathBy = k ? k.name : null; }
      else if (me && hypot(e.x - me.x, e.y - me.y) < 700) noise(0.3, 0.06, 1200, 0.6);
    }
  }
  // ягоды: убрать утонувшие, добавить новые
  const target = 30 + 100 * (W_.R / R0) ** 2;
  for (let i = W_.orbs.length - 1; i >= 0; i--) if (hypot(W_.orbs[i].x, W_.orbs[i].y) > W_.R - 6) W_.orbs.splice(i, 1);
  if (W_.orbs.length < target && rnd() < 0.5) addOrb();
  // частицы
  for (const p of W_.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92; p.life -= dt * 1.8; }
  W_.parts = W_.parts.filter(p => p.life > 0);
  for (const r of W_.rings) { r.r += (r.water ? 60 : 160) * dt; r.life -= dt * (r.water ? 1.2 : 3); }
  W_.rings = W_.rings.filter(r => r.life > 0);
  if (play && !W_.over && W_.t >= ROUND && me.alive && !me.fall) endRound(true);
}
function die(e) {
  e.alive = false; e.fall = 0;
  if (e.bot) { e.respawn = 2 + rnd() * 2; return; }
  world.deathMass = e.peak > 0 ? e.m : 10;
  onMeDead();
}

// ---------------------------------------------------------------- раунд
let playing = false, paused = false;
function syncPlaying() {
  const want = (ui === "hud") && !paused && !!world && world.mode === "play" && !world.over;
  if (want !== playing) { playing = want; msg(want ? "gameplay_started" : "gameplay_stopped"); }
}
function startRound(big) {
  audio();
  newWorld("play");
  if (big) { me.m = me.peak = 35; me.r = rad(me.m); me.inv = 1.5; }
  $("ctrlhint").classList.remove("gone");
  setTimeout(() => $("ctrlhint").classList.add("gone"), 4500);
  show("hud");
  updateHud(true);
}
function rankOf(score) { return 1 + world.ents.filter(o => o !== me && o.alive && !o.fall && o.m > score).length; }
function onMeDead() {
  if (world.over) return;
  const can = world.t < ROUND - 3 && !world.revived;
  const rb = $("bRevive");
  rb.hidden = !can || (BR && !canReward());
  rb.textContent = BR ? t("reviveAd") : t("revive");
  $("deadText").textContent = world.deathBy ? t("deadBy", world.deathBy) : t("deadSelf");
  if (rb.hidden) { endRound(false); return; }
  show("dead");
}
function revive() {
  world.revived = true;
  me.alive = true; me.fall = 0; me.m = max(10, world.deathMass * 0.7); me.r = rad(me.m);
  me.x = 0; me.y = 0; me.vx = me.vy = 0; me.inv = 2.5; me.lastBy = null;
  for (const o of world.ents) if (o !== me && o.alive && hypot(o.x, o.y) < o.r + me.r + 60) { const a = atan2(o.y, o.x) || rnd() * TAU; o.x = cos(a) * (me.r + o.r + 80); o.y = sin(a) * (me.r + o.r + 80); }
  show("hud");
}
let lastGain = 0;
function endRound(alive) {
  world.over = true;
  const score = round(alive ? me.m : world.deathMass);
  const place = alive ? rankOf(me.m) : rankOf(world.deathMass);
  const n = world.ents.length;
  const gain = round(score / 3) + me.kills * 6 + (place === 1 ? 40 : place <= 3 ? 20 : 5);
  lastGain = gain;
  save.coins += gain; save.rounds++; if (place === 1 && alive) save.wins++;
  mission("rounds", 1); if (place <= 3) mission("top3", 1); if (place === 1 && alive) mission("win", 1);
  $("rMission").hidden = !claimable(); $("rMission").textContent = t("mClaim");
  const newBest = score > save.best; save.best = max(save.best, score);
  store();
  $("rTitle").textContent = place === 1 && alive ? t("win") : place <= 3 ? t("top3") : t("over");
  $("rPlace").textContent = t("place", place, n);
  $("rSize").textContent = score; $("rKills").textContent = me.kills; $("rBest").textContent = save.best;
  $("rCoins").textContent = "+" + gain;
  const db = $("bDouble"); db.hidden = !canReward(); db.disabled = false; db.textContent = t("x2");
  if (place === 1 && alive) sfx.win(); else sfx.coin();
  if (newBest) burst(me.x, me.y, "#ffd23f", 30, 300, 6);
  show("result");
  interstitial();   // естественная пауза между раундами; частоту ограничивает playgama-bridge-config.json
}

// ---------------------------------------------------------------- реклама за награду
let rewardFor = null, rewardGot = false;
function rewarded(what) {
  if (rewardFor) return;
  if (!BR) { grant(what); return; }
  rewardFor = what; rewardGot = false;
  try { BR.advertisement.showRewarded(); } catch (e) { rewardFor = null; toast(t("adFail")); }
}
function onRewarded(st) {
  if (!rewardFor) return;
  if (st === "rewarded" && !rewardGot) { rewardGot = true; }
  if (st === "closed" || st === "failed") {
    const w = rewardFor; rewardFor = null;
    if (rewardGot) grant(w); else if (st === "failed") toast(t("adFail"));
  }
}
function grant(what) {
  if (what === "revive" && world && !world.over && !me.alive) revive();
  if (what === "big" && ui === "home") startRound(true);
  if (/^m\d$/.test(what) && ui === "tasks") claimMission(+what[1], 2);
  if (what === "double" && ui === "result") {
    save.coins += lastGain; store(); sfx.coin();
    $("rCoins").textContent = "+" + lastGain * 2; $("bDouble").disabled = true; $("bDouble").textContent = t("doubled");
  }
}

// ---------------------------------------------------------------- интерфейс во время игры
let hudT = 0;
function updateHud(force) {
  if (!world || world.mode !== "play") return;
  const now = performance.now(); if (!force && now - hudT < 200) return; hudT = now;
  const left = max(0, ROUND - world.t), s = Math.ceil(left);
  const tm = $("timer"); tm.textContent = `${(s / 60) | 0}:${String(s % 60).padStart(2, "0")}`; tm.classList.toggle("warn", left < 30);
  const live = world.ents.filter(o => o.alive && !o.fall).sort((a, b) => b.m - a.m);
  const top = live.slice(0, 5);
  let html = top.map((o, i) => `<div class="${o === me ? "meline" : ""}"><span>${i + 1}. ${esc(o.name)}</span><span>${round(o.m)}</span></div>`).join("");
  const mi = live.indexOf(me);
  if (mi >= 5) html += `<div class="meline"><span>${mi + 1}. ${esc(me.name)}</span><span>${round(me.m)}</span></div>`;
  $("board").innerHTML = html;
  $("dashRing").style.strokeDashoffset = String(314.16 * (me ? clamp(me.dashCd / 1.5, 0, 1) : 0));
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const vib = p => { if (navigator.vibrate) try { navigator.vibrate(p); } catch (e) { } };

// ---------------------------------------------------------------- управление
const keys = new Set();
let mouse = null, joy = null, dashPointer = null;
function setInput() {
  if (!me) return;
  if (!me.alive || ui !== "hud") { me.mag = 0; return; }
  let kx = 0, ky = 0;
  if (keys.has("ArrowLeft") || keys.has("KeyA")) kx--; if (keys.has("ArrowRight") || keys.has("KeyD")) kx++;
  if (keys.has("ArrowUp") || keys.has("KeyW")) ky--; if (keys.has("ArrowDown") || keys.has("KeyS")) ky++;
  if (kx || ky) { me.ix = kx; me.iy = ky; me.mag = 1; return; }
  if (joy) { const dx = joy.x - joy.bx, dy = joy.y - joy.by, l = hypot(dx, dy); me.ix = dx; me.iy = dy; me.mag = clamp(l / 55, 0, 1); if (l < 6) me.mag = 0; return; }
  if (mouse) {
    const sx = (me.x - cam.x) * cam.s + W / 2, sy = (me.y - cam.y) * cam.s + H / 2;
    const dx = mouse.x - sx, dy = mouse.y - sy, l = hypot(dx, dy);
    me.ix = dx; me.iy = dy; me.mag = clamp((l - me.r * cam.s * 0.5) / 110, 0, 1); return;
  }
  me.mag = 0;
}
cv.addEventListener("pointerdown", e => {
  if (ui !== "hud") return;
  audio();
  if (e.pointerType === "mouse") { mouse = { x: e.clientX, y: e.clientY }; if (e.button === 0) doDash(me); return; }
  if (!joy) { joy = { id: e.pointerId, bx: e.clientX, by: e.clientY, x: e.clientX, y: e.clientY }; }
  else doDash(me);                                    // второй палец — рывок
});
window.addEventListener("pointermove", e => {
  if (e.pointerType === "mouse") { mouse = { x: e.clientX, y: e.clientY }; return; }
  if (joy && e.pointerId === joy.id) {
    joy.x = e.clientX; joy.y = e.clientY;
    const dx = joy.x - joy.bx, dy = joy.y - joy.by, l = hypot(dx, dy);
    if (l > 70) { joy.bx = joy.x - dx / l * 70; joy.by = joy.y - dy / l * 70; }   // база едет за пальцем
  }
});
const endJoy = e => { if (joy && e.pointerId === joy.id) joy = null; };
window.addEventListener("pointerup", endJoy); window.addEventListener("pointercancel", endJoy);
$("bDash").addEventListener("pointerdown", e => { e.preventDefault(); e.stopPropagation(); audio(); doDash(me); $("bDash").classList.add("on"); });
$("bDash").addEventListener("pointerup", () => $("bDash").classList.remove("on"));
$("bDash").addEventListener("pointerleave", () => $("bDash").classList.remove("on"));
window.addEventListener("keydown", e => {
  if (e.code === "Space") { if (ui === "hud") { e.preventDefault(); doDash(me); } return; }
  if (/^(Arrow|Key[WASD])/.test(e.code)) { keys.add(e.code); if (ui === "hud") e.preventDefault(); }
  if (e.code === "Escape") appBack();
});
window.addEventListener("keyup", e => keys.delete(e.code));
window.addEventListener("blur", () => { keys.clear(); joy = null; });
document.addEventListener("contextmenu", e => e.preventDefault());

// ---------------------------------------------------------------- рисование
function resize() {
  dpr = min(2, window.devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  cv.width = round(W * dpr); cv.height = round(H * dpr);
}
window.addEventListener("resize", resize);
let shake = 0;

function drawBlob(c, x, y, r, sk, lx, ly, t0, alpha, opt) {
  opt = opt || {};
  c.save(); c.globalAlpha = alpha;
  const wob = opt.squash || 0;
  c.translate(x, y); c.scale(1 + wob, 1 - wob);
  // тень
  if (!opt.noShadow) { c.beginPath(); c.ellipse(0, r * 0.82, r * 0.9, r * 0.3, 0, 0, TAU); c.fillStyle = "rgba(0,0,0,.18)"; c.fill(); }
  // тело
  c.beginPath(); c.arc(0, 0, r, 0, TAU);
  const gr = c.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
  gr.addColorStop(0, shade(sk.c, 0.35)); gr.addColorStop(1, sk.c);
  c.fillStyle = gr; c.fill();
  c.save(); c.clip();
  c.fillStyle = shade(sk.c, -0.18);
  if (sk.p === 1) for (const [a, b, s] of [[-0.45, 0.35, 0.22], [0.42, 0.5, 0.16], [0.2, -0.62, 0.13], [-0.7, -0.15, 0.1]]) { c.beginPath(); c.arc(a * r, b * r, s * r, 0, TAU); c.fill(); }
  if (sk.p === 2) { c.lineWidth = r * 0.22; c.strokeStyle = shade(sk.c, -0.2); for (const k of [-0.7, 0, 0.7]) { c.beginPath(); c.moveTo(-r, (k - 0.5) * r); c.lineTo(r, (k + 0.5) * r); c.stroke(); } }
  if (sk.p === 3) { c.fillRect(-r, r * 0.25, r * 2, r); }
  c.restore();
  c.lineWidth = max(1.5, r * 0.08); c.strokeStyle = shade(sk.c, -0.42); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke();
  // глаза смотрят по ходу
  const ex = lx * r * 0.18, ey = ly * r * 0.18;
  for (const s of [-1, 1]) {
    const cx = s * r * 0.33 + ex, cy = -r * 0.12 + ey;
    c.beginPath(); c.ellipse(cx, cy, r * 0.2, r * 0.24, 0, 0, TAU); c.fillStyle = "#fff"; c.fill();
    c.beginPath(); c.arc(cx + lx * r * 0.07, cy + ly * r * 0.08, r * 0.11, 0, TAU); c.fillStyle = "#1f2d45"; c.fill();
    c.beginPath(); c.arc(cx + lx * r * 0.07 - r * 0.04, cy + ly * r * 0.08 - r * 0.04, r * 0.035, 0, TAU); c.fillStyle = "#fff"; c.fill();
  }
  // рот
  c.strokeStyle = shade(sk.c, -0.55); c.lineWidth = max(1.2, r * 0.07); c.lineCap = "round";
  c.beginPath();
  if (opt.dash) { c.ellipse(ex, r * 0.35 + ey, r * 0.12, r * 0.1, 0, 0, TAU); c.fillStyle = shade(sk.c, -0.55); c.fill(); }
  else { c.arc(ex, r * 0.18 + ey, r * 0.2, 0.2 * PI, 0.8 * PI); c.stroke(); }
  // аксессуар
  const a = sk.a;
  if (a === 1) { // кепка
    c.fillStyle = "#e63946"; c.beginPath(); c.arc(0, -r * 0.55, r * 0.62, PI, TAU); c.fill();
    c.beginPath(); c.ellipse(r * 0.45, -r * 0.55, r * 0.5, r * 0.12, 0, 0, TAU); c.fill();
    c.fillStyle = "#fff"; c.beginPath(); c.arc(0, -r * 1.15, r * 0.09, 0, TAU); c.fill();
  } else if (a === 2) { // рожки
    c.fillStyle = "#fff3d6"; c.strokeStyle = "#c9a96e"; c.lineWidth = max(1, r * 0.05);
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * r * 0.55, -r * 0.7); c.quadraticCurveTo(s * r * 0.95, -r * 1.15, s * r * 0.7, -r * 1.35); c.lineTo(s * r * 0.3, -r * 0.88); c.closePath(); c.fill(); c.stroke(); }
  } else if (a === 3) { // бант
    c.fillStyle = "#ff4d8d";
    c.beginPath(); c.moveTo(r * 0.45, -r * 0.8); c.lineTo(r * 0.05, -r * 1.12); c.lineTo(r * 0.05, -r * 0.5); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(r * 0.45, -r * 0.8); c.lineTo(r * 0.85, -r * 1.12); c.lineTo(r * 0.85, -r * 0.5); c.closePath(); c.fill();
    c.beginPath(); c.arc(r * 0.45, -r * 0.8, r * 0.12, 0, TAU); c.fillStyle = "#c2185b"; c.fill();
  } else if (a === 4) { // очки
    c.strokeStyle = "#1f2d45"; c.lineWidth = max(1.5, r * 0.07);
    for (const s of [-1, 1]) { c.beginPath(); c.arc(s * r * 0.33 + ex, -r * 0.12 + ey, r * 0.25, 0, TAU); c.stroke(); }
    c.beginPath(); c.moveTo(-r * 0.08 + ex, -r * 0.14 + ey); c.lineTo(r * 0.08 + ex, -r * 0.14 + ey); c.stroke();
  } else if (a === 5) { // нимб
    c.strokeStyle = "#ffe066"; c.lineWidth = max(2, r * 0.1); c.beginPath(); c.ellipse(0, -r * 1.2, r * 0.5, r * 0.15, 0, 0, TAU); c.stroke();
  } else if (a === 6) { // цветок
    c.fillStyle = "#fff";
    for (let k = 0; k < 5; k++) { const aa = k / 5 * TAU; c.beginPath(); c.arc(-r * 0.5 + cos(aa) * r * 0.16, -r * 0.78 + sin(aa) * r * 0.16, r * 0.13, 0, TAU); c.fill(); }
    c.beginPath(); c.arc(-r * 0.5, -r * 0.78, r * 0.1, 0, TAU); c.fillStyle = "#ffbe0b"; c.fill();
  }
  if (opt.crown) {
    c.fillStyle = "#ffd23f"; c.strokeStyle = "#c98a00"; c.lineWidth = max(1, r * 0.05);
    const y0 = -r * 1.02, w = r * 0.55;
    c.beginPath(); c.moveTo(-w, y0); c.lineTo(-w, y0 - r * 0.35); c.lineTo(-w * 0.5, y0 - r * 0.18); c.lineTo(0, y0 - r * 0.45); c.lineTo(w * 0.5, y0 - r * 0.18); c.lineTo(w, y0 - r * 0.35); c.lineTo(w, y0); c.closePath(); c.fill(); c.stroke();
  }
  c.restore();
}

function render(now) {
  const c = g, W_ = world;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  // камера
  let fx = 0, fy = 0, fr = 30;
  if (W_.mode === "play" && me && (me.alive || W_.over === false && ui === "hud")) { fx = me.x; fy = me.y; fr = me.r; }
  else { const big = W_.ents.filter(o => o.alive).sort((a, b) => b.m - a.m)[0]; if (big) { fx = big.x * 0.5; fy = big.y * 0.5; } fr = 70; }
  const ts = min(W, H) / (560 + fr * 5) * (W_.mode === "demo" ? 0.75 : 1) * (min(W, H) < 500 ? 1.25 : 1.1);
  cam.x += (fx - cam.x) * 0.12; cam.y += (fy - cam.y) * 0.12; cam.s += (ts - cam.s) * 0.05;
  const sh = shake > 0.3 ? shake : 0; shake *= 0.85;
  const ox = W / 2 - cam.x * cam.s + (rnd() - 0.5) * sh, oy = H / 2 - cam.y * cam.s + (rnd() - 0.5) * sh;
  // вода
  c.fillStyle = "#0f6f8c"; c.fillRect(0, 0, W, H);
  c.save(); c.translate(ox, oy); c.scale(cam.s, cam.s);
  const T = now / 1000;
  const x0 = cam.x - W / 2 / cam.s - 100, x1 = cam.x + W / 2 / cam.s + 100, y0 = cam.y - H / 2 / cam.s - 100, y1 = cam.y + H / 2 / cam.s + 100;
  c.strokeStyle = "rgba(255,255,255,.12)"; c.lineWidth = 3; c.lineCap = "round";
  const sp = 150;
  for (let gx = Math.floor(x0 / sp) * sp; gx < x1; gx += sp) for (let gy = Math.floor(y0 / sp) * sp; gy < y1; gy += sp) {
    const h = ((gx * 73856093) ^ (gy * 19349663)) >>> 0, px = gx + (h % 90), py = gy + ((h >> 8) % 90) + sin(T * 1.2 + h) * 8;
    c.beginPath(); c.arc(px, py, 18, 1.15 * PI, 1.85 * PI); c.stroke();
  }
  // остров
  const R = W_.R;
  c.beginPath(); c.arc(0, 0, R + 34 + sin(T * 2) * 3, 0, TAU); c.fillStyle = "rgba(255,255,255,.22)"; c.fill();
  c.beginPath(); c.arc(0, 0, R + 22, 0, TAU); c.fillStyle = "#f1d58f"; c.fill();
  c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fillStyle = "#62c370"; c.fill();
  c.save(); c.clip();
  c.fillStyle = "#6fcc7b";
  for (let k = -R - 400; k < R + 400; k += 120) { c.beginPath(); c.moveTo(k, -R - 10); c.lineTo(k + 60, -R - 10); c.lineTo(k + 60 + 2 * R, R + 10); c.lineTo(k + 2 * R, R + 10); c.closePath(); c.fill(); }
  // цветочки-декор по фиксированной сетке
  for (let gx = -R; gx < R; gx += 170) for (let gy = -R; gy < R; gy += 170) {
    const h = ((gx * 92837111) ^ (gy * 689287499)) >>> 0; if (h % 3) continue;
    const px = gx + (h % 120), py = gy + ((h >> 7) % 120);
    c.fillStyle = "rgba(255,255,255,.55)"; for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(px + cos(k * PI / 2) * 5, py + sin(k * PI / 2) * 5, 4, 0, TAU); c.fill(); }
  }
  // кромка: тёмная полоса у края
  c.lineWidth = 14; c.strokeStyle = "rgba(40,110,60,.35)"; c.beginPath(); c.arc(0, 0, R - 7, 0, TAU); c.stroke();
  c.restore();
  // ягоды
  for (const o of W_.orbs) {
    if (o.x < x0 || o.x > x1 || o.y < y0 || o.y > y1) continue;
    const b = sin(T * 3 + o.ph) * 2;
    if (o.gold) {
      c.save(); c.translate(o.x, o.y + b); c.rotate(T + o.ph);
      c.beginPath(); for (let k = 0; k < 10; k++) { const rr = k % 2 ? o.r * 0.45 : o.r; c.lineTo(cos(k * PI / 5) * rr, sin(k * PI / 5) * rr); } c.closePath();
      c.fillStyle = "#ffd23f"; c.fill(); c.strokeStyle = "#e09b00"; c.lineWidth = 2; c.stroke(); c.restore();
    } else {
      c.beginPath(); c.arc(o.x, o.y + b, o.r, 0, TAU); c.fillStyle = o.c; c.fill();
      c.beginPath(); c.arc(o.x - o.r * 0.35, o.y + b - o.r * 0.35, o.r * 0.3, 0, TAU); c.fillStyle = "rgba(255,255,255,.6)"; c.fill();
    }
  }
  // кольца
  for (const r of W_.rings) { c.beginPath(); c.arc(r.x, r.y, r.r, 0, TAU); c.strokeStyle = r.water ? `rgba(230,250,255,${r.life * 0.8})` : `rgba(255,255,255,${r.life})`; c.lineWidth = r.water ? 4 : 6; c.stroke(); }
  // шарики: сначала падающие, потом маленькие, потом большие
  const live = W_.ents.filter(o => o.alive).sort((a, b) => (b.fall ? 1 : 0) - (a.fall ? 1 : 0) || a.m - b.m);
  const leader = W_.ents.filter(o => o.alive && !o.fall).reduce((a, b) => (!a || b.m > a.m ? b : a), null);
  for (const e of live) {
    if (e.x + e.r < x0 || e.x - e.r > x1 || e.y + e.r < y0 || e.y - e.r > y1) continue;
    const sp2 = hypot(e.vx, e.vy), l = sp2 || 1;
    const sq = e.fall ? 0 : clamp(sp2 / 2500, 0, 0.12) * (e.dashT > 0 ? 1.6 : 1);
    const blink = e.inv > 0 && ((T * 10) | 0) % 2;
    const alpha = e.fall ? 1 - e.fall : blink ? 0.45 : 1;
    const rr = e.fall ? e.r * (1 - e.fall * 0.6) : e.r;
    drawBlob(c, e.x, e.y + (e.fall ? e.fall * 10 : 0), rr, e.skin, e.vx / l * min(1, sp2 / 60), e.vy / l * min(1, sp2 / 60), T, alpha,
      { squash: sq, dash: e.dashT > 0, crown: e === leader && W_.mode === "play", noShadow: !!e.fall });
  }
  for (const p of W_.parts) { c.globalAlpha = clamp(p.life, 0, 1); c.beginPath(); c.arc(p.x, p.y, p.sz, 0, TAU); c.fillStyle = p.col; c.fill(); }
  c.globalAlpha = 1;
  c.restore();
  // имена (в экранных координатах, чтобы не мельчили)
  c.font = `800 ${W < 500 ? 12 : 14}px Manrope, system-ui, sans-serif`; c.textAlign = "center"; c.lineJoin = "round";
  for (const e of live) {
    if (e.fall) continue;
    const sx = e.x * cam.s + ox, sy = (e.y - e.r) * cam.s + oy - 12 - (e === leader ? e.r * 0.45 * cam.s : 0);
    if (sx < -50 || sx > W + 50 || sy < -20 || sy > H + 40) continue;
    c.lineWidth = 4; c.strokeStyle = "rgba(20,40,60,.55)"; c.strokeText(e.name, sx, sy);
    c.fillStyle = e === me ? "#ffd166" : "#fff"; c.fillText(e.name, sx, sy);
  }
  // джойстик
  if (joy && ui === "hud") {
    c.beginPath(); c.arc(joy.bx, joy.by, 55, 0, TAU); c.fillStyle = "rgba(255,255,255,.15)"; c.fill(); c.strokeStyle = "rgba(255,255,255,.4)"; c.lineWidth = 3; c.stroke();
    const dx = joy.x - joy.bx, dy = joy.y - joy.by, l = hypot(dx, dy), k = l > 55 ? 55 / l : 1;
    c.beginPath(); c.arc(joy.bx + dx * k, joy.by + dy * k, 26, 0, TAU); c.fillStyle = "rgba(255,255,255,.7)"; c.fill();
  }
  // стрелка к центру, когда игрок у края
  if (me && me.alive && !me.fall && W_.mode === "play") {
    const d = hypot(me.x, me.y), edge = W_.R - d;
    if (edge < me.r + 90 && d > 1) {
      const sx = me.x * cam.s + ox, sy = me.y * cam.s + oy, a = atan2(-me.y, -me.x), rr = (me.r + 26) * cam.s;
      c.save(); c.translate(sx + cos(a) * rr, sy + sin(a) * rr); c.rotate(a);
      c.globalAlpha = 0.5 + 0.5 * sin(T * 12); c.fillStyle = "#ff3b3b";
      c.beginPath(); c.moveTo(12, 0); c.lineTo(-8, -10); c.lineTo(-8, 10); c.closePath(); c.fill(); c.restore();
    }
  }
}

// ---------------------------------------------------------------- цикл
let last = performance.now(), acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000; last = now;
  if (!world) return;
  if (dt > 0.1) dt = 0.1;
  const frozen = paused || document.hidden;
  if (!frozen) {
    setInput();
    acc += dt;
    while (acc >= 1 / 60) { step(1 / 60); acc -= 1 / 60; }
  }
  render(now);
  updateHud();
}

// ---------------------------------------------------------------- кнопки
$("bLang").onclick = () => {
  LANG = LANG === "ru" ? "en" : "ru"; save.lang = LANG; store(); sfx.click();
  applyLang(); newWorld("demo"); renderHome();
};
$("bSound").onclick = () => { save.sound = !save.sound; store(); renderHome(); if (save.sound) { setExtMute(extMute); sfx.click(); } else if (ac) ac.suspend(); };
$("bPlay").onclick = () => { sfx.click(); startRound(false); };
$("bShop").onclick = () => { sfx.click(); show("shop"); };
$("bBig").onclick = () => { sfx.click(); rewarded("big"); };
$("bTasks").onclick = () => { sfx.click(); show("tasks"); };
$("tBack").onclick = () => { sfx.click(); show("home"); };
$("sBack").innerHTML = ICON.back; $("tBack").innerHTML = ICON.back; $("bExit").innerHTML = ICON.exit;
$("sBack").onclick = () => { sfx.click(); show("home"); };
$("bExit").onclick = () => appBack();
$("bRevive").onclick = () => rewarded("revive");
$("bFinish").onclick = () => endRound(false);
$("bDouble").onclick = () => rewarded("double");
$("bAgain").onclick = () => { interstitial(); startRound(false); };
$("bHome").onclick = () => { interstitial(); newWorld("demo"); show("home"); };

function appBack() {
  if (ui === "shop" || ui === "tasks") { show("home"); return true; }
  if (ui === "hud" || ui === "dead") { newWorld("demo"); show("home"); return true; }
  if (ui === "result") { newWorld("demo"); show("home"); return true; }
  return false;
}
window.appBack = appBack;
window.__bump = { get world() { return world; }, get me() { return me; }, save, daily, grant: w => grant(w), drawBlob, SKINS, onRewarded, startRound, step: dt => step(dt), endRound };

// ---------------------------------------------------------------- запуск
async function boot() {
  resize();
  if (BR) {
    try { await BR.initialize(); } catch (e) { }
    try { if (!FORCED && !save.lang && !new URLSearchParams(location.search).get("lang")) LANG = pickLang(BR.platform.language); } catch (e) { }
    try {
      let v = await BR.storage.get(KEY);
      if (typeof v === "string") v = JSON.parse(v);
      if (v && typeof v === "object" && (v.rounds || 0) >= (save.rounds || 0)) Object.assign(save, v);
    } catch (e) { }
    try {
      const EV = BR.EVENT_NAME;
      BR.advertisement.on(EV.REWARDED_STATE_CHANGED, onRewarded);
      BR.platform.on(EV.AUDIO_STATE_CHANGED, on => { platAudio = !!on; setExtMute(!platAudio || document.hidden); });
      BR.platform.on(EV.PAUSE_STATE_CHANGED, p => { paused = !!p; syncPlaying(); });
      platAudio = BR.platform.isAudioEnabled !== false; setExtMute(!platAudio || document.hidden);
    } catch (e) { }
  }
  if (!save.owned.includes(save.skin)) save.skin = 0;
  if (!FORCED && (save.lang === "ru" || save.lang === "en")) LANG = save.lang;
  applyLang();
  newWorld("demo");
  show("home");
  requestAnimationFrame(t0 => { last = t0; requestAnimationFrame(frame); msg("game_ready"); });
}
boot();
})();
