{
const E = Engine, T = E.T;
const $ = id => document.getElementById(id);
const LV = DATA.levels, CHAPTERS = DATA.chapters, PER = 20;
const COL = { 1: "#ff4f45", 2: "#37e07a", 3: "#ffd640", 4: "#4c8dff", 5: "#ff5ad8", 6: "#3fe3ff", 7: "#ffffff" };
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const STEP = reduce ? 0 : 38;              // мс на клетку, пока луч бежит

// ---------------------------------------------------------------- платформа (Playgama Bridge есть только в веб-сборке)
const BR = window.bridge && typeof window.bridge.initialize === "function" ? window.bridge : null;

// ---------------------------------------------------------------- языки
const RU_LIKE = ["ru", "be", "kk", "uk", "uz", "ky", "tg", "hy", "az", "tk"];
const pickLang = c => RU_LIKE.includes(String(c || "").slice(0, 2).toLowerCase()) ? "ru" : "en";
let LANG = pickLang(new URLSearchParams(location.search).get("lang") || navigator.language);
const TAP = matchMedia("(pointer: fine)").matches ? "Click" : "Tap";
const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 10 || h >= 20) ? b : c; };
const STR = {
  ru: {
    title: "Призма", lead: "Поставь зеркала так, чтобы свет зажёг все кристаллы.",
    play: "Играть", daily: "Задача дня", levels: "Все уровни", levelsH: "Уровни",
    sound: "Звук", vib: "Вибрация", back: "Назад", hint: "Подсказка", undo: "Отменить ход", reset: "Начать заново",
    board: "Игровое поле: стрелки — выбрать кружок, пробел — поставить или повернуть деталь",
    again: "Ещё раз", next: "Дальше", done: "Готово!", brilliant: "Блестяще!",
    chapters: ["Отражение", "Разделение", "Смешение", "Фильтры", "Тьма"],
    months: ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"],
    allDone: "Все пройдены", dailySolved: n => `Решена · серия ${n}`, streakKeep: n => `Серия ${n} — не прерви`,
    dailyNew: "Новая каждый день", preparing: "Готовлю…", of: (a, b) => `${a} из ${b}`,
    opensAfter: c => `Откроется после главы ${c}`, levelN: n => `Уровень ${n}`,
    free: "Свободная игра", freeSolved: n => `решено ${n}`, freeLocked: "после главы 1", freeTitle: n => `Свободная игра · ${n}`,
    dailyTip: (d, m) => `${d} ${STR.ru.months[m]}: одна задача на сегодня для всех. Реши её, чтобы не прервать серию.`,
    mirror: "Зеркало", splitter: "Делитель", left: n => `осталось ${n}`,
    darkHit: "Тёмный кристалл освещён — уведи от него луч.",
    wrong: "Лишний цвет: кристалл горит, только если цвет совпал точно.",
    crystals: (a, n) => `Кристаллы: <b>${a} из ${n}</b>`,
    noPieces: "Детали закончились — убери лишнюю",
    noHints: "Подсказки закончились. Новая — за каждые 3 уровня и за задачу дня.",
    plusHint: "+1 подсказка. ", chapterOpen: s => `Открыта глава «${s}».`, toLevels: "К уровням", home: "На главную",
    streak: n => `+1 подсказка. Серия: ${n} ${plural(n, "день", "дня", "дней")}.`,
    noHintsWin: "Без подсказок!", oneHint: "С одной подсказкой.", gotIt: "Получилось!",
    adHint: "Посмотреть рекламу и получить подсказку", adGot: "+1 подсказка!", adFail: "Реклама сейчас недоступна — попробуй чуть позже.",
    tips: {
      0: "Направь луч в кристалл. <b>Нажми на кружок</b> — там появится зеркало.",
      1: "Нажми на зеркало ещё раз — оно <b>повернётся</b>. Третий раз — уберёшь его.",
      2: "Кружков больше, чем зеркал. Подумай, какие из них нужны.",
      20: "Новая деталь — <b>делитель</b>. Он и отражает луч, и пропускает его дальше. Выбери деталь внизу.",
      40: "Лучи смешиваются: <b>красный + синий = розовый</b>. Точки под кристаллом — цвета, которые ему нужны.",
      41: "Кристалл горит, только если цвет совпал <b>точно</b>: лишний цвет тоже мешает.",
      60: "Белый луч — это все цвета сразу. <b>Фильтр</b> пропускает только свой цвет.",
      80: "<b>Тёмный кристалл</b> нельзя освещать — он гасит всё поле.",
    },
  },
  en: {
    title: "Prizma", lead: "Place the mirrors so the light ignites every crystal.",
    play: "Play", daily: "Daily puzzle", levels: "All levels", levelsH: "Levels",
    sound: "Sound", vib: "Vibration", back: "Back", hint: "Hint", undo: "Undo", reset: "Restart",
    board: "Game board: arrow keys pick a circle, space places or rotates a piece",
    again: "Again", next: "Next", done: "Done!", brilliant: "Brilliant!",
    chapters: ["Reflection", "Splitting", "Mixing", "Filters", "Darkness"],
    months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    allDone: "All cleared", dailySolved: n => `Solved · streak ${n}`, streakKeep: n => `Streak ${n} — keep it up`,
    dailyNew: "New every day", preparing: "Preparing…", of: (a, b) => `${a} of ${b}`,
    opensAfter: c => `Unlocks after chapter ${c}`, levelN: n => `Level ${n}`,
    free: "Free play", freeSolved: n => `${n} solved`, freeLocked: "after chapter 1", freeTitle: n => `Free play · ${n}`,
    dailyTip: (d, m) => `${STR.en.months[m]} ${d}: one puzzle for everyone today. Solve it to keep your streak.`,
    mirror: "Mirror", splitter: "Splitter", left: n => `${n} left`,
    darkHit: "A dark crystal is lit — steer the beam away from it.",
    wrong: "Extra colour: a crystal glows only when the colour matches exactly.",
    crystals: (a, n) => `Crystals: <b>${a} of ${n}</b>`,
    noPieces: "Out of pieces — remove one first",
    noHints: "No hints left. You get one for every 3 levels and for the daily puzzle.",
    plusHint: "+1 hint. ", chapterOpen: s => `Chapter “${s}” unlocked.`, toLevels: "To levels", home: "Home",
    streak: n => `+1 hint. Streak: ${n} ${n === 1 ? "day" : "days"}.`,
    noHintsWin: "No hints used!", oneHint: "With one hint.", gotIt: "Solved!",
    adHint: "Watch an ad to get a hint", adGot: "+1 hint!", adFail: "No ad available right now — try again a bit later.",
    tips: {
      0: `Guide the beam into the crystal. <b>${TAP} a circle</b> — a mirror appears there.`,
      1: `${TAP} the mirror again to <b>rotate</b> it. A third ${TAP.toLowerCase()} removes it.`,
      2: "There are more circles than mirrors. Think about which ones you need.",
      20: "New piece — the <b>splitter</b>. It reflects the beam and lets it pass through. Pick a piece below.",
      40: "Beams mix: <b>red + blue = pink</b>. The dots under a crystal show the colours it needs.",
      41: "A crystal glows only on an <b>exact</b> colour match: an extra colour spoils it too.",
      60: "A white beam is every colour at once. A <b>filter</b> lets only its own colour through.",
      80: "A <b>dark crystal</b> must stay unlit — lighting it puts out the whole board.",
    },
  },
};
const t = (k, ...a) => { const v = STR[LANG][k] ?? STR.ru[k]; return typeof v === "function" ? v(...a) : v; };
const chap = i => t("chapters")[i] ?? CHAPTERS[i];
function applyLang() {
  document.documentElement.lang = LANG;
  document.title = t("title");
  document.querySelectorAll("[data-t]").forEach(el => { el.textContent = t(el.dataset.t); });
  document.querySelectorAll("[data-ta]").forEach(el => { el.setAttribute("aria-label", t(el.dataset.ta)); });
}

// ---------------------------------------------------------------- сохранение
const KEY = "prizma-v1";
const save = { done: {}, hints: 3, sound: true, vib: true, daily: {}, streak: { n: 0, last: "" }, free: 0, cleared: 0 };
try { Object.assign(save, JSON.parse(localStorage.getItem(KEY)) || {}); } catch (e) { }
const store = () => {
  const s = JSON.stringify(save);
  try { localStorage.setItem(KEY, s); } catch (e) { }
  if (BR) try { BR.storage.set(KEY, s).catch(() => { }); } catch (e) { }
};

// ---------------------------------------------------------------- иконки
const ic = (d, s = 24) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON = {
  back: ic('<path d="M15 5l-7 7 7 7"/>'),
  undo: ic('<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 010 12h-3"/>'),
  reset: ic('<path d="M3 12a9 9 0 109-9 9.7 9.7 0 00-6.7 2.8L3 8"/><path d="M3 3v5h5"/>'),
  bulb: ic('<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 00-3.5 10.9c.7.5 1 1.2 1 2.1h5c0-.9.3-1.6 1-2.1A6 6 0 0012 3z"/>', 22),
  sound: ic('<path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 010 7M18.5 5.5a9 9 0 010 13"/>'),
  mute: ic('<path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M22 9l-6 6M16 9l6 6"/>'),
  vib: ic('<rect x="8" y="3" width="8" height="18" rx="2"/><path d="M4 8v8M20 8v8"/>'),
  lock: ic('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/>', 18),
  play: '<svg width="12" height="12" viewBox="0 0 24 24"><path d="M6 3.5v17l15-8.5z" fill="currentColor"/></svg>',
};
const star = (on, s = 12) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z" fill="${on ? "#ffd36b" : "#2b5157"}"/></svg>`;

// ---------------------------------------------------------------- звук и вибрация
let ac = null, extMute = false;             // extMute: реклама, пауза платформы или вкладка скрыта
function audio() {
  if (!save.sound || extMute) return null;
  try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume(); } catch (e) { ac = null; }
  return ac;
}
function tone(f, dur, vol, type, when) {
  const a = audio(); if (!a) return;
  const t = a.currentTime + (when || 0);
  const o = a.createOscillator(), g = a.createGain();
  o.type = type || "sine"; o.frequency.setValueAtTime(f, t);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.05);
}
const bell = (f, when, vol = 0.12) => { tone(f, 0.9, vol, "sine", when); tone(f * 2.76, 0.4, vol * 0.25, "sine", when); tone(f * 5.4, 0.2, vol * 0.1, "sine", when); };
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.7, 1318.5];
const sfx = {
  put: () => { tone(1250, 0.07, 0.06, "triangle"); tone(2500, 0.05, 0.02) },
  rot: () => tone(940, 0.06, 0.05, "triangle"),
  off: () => tone(520, 0.08, 0.05, "triangle"),
  no: () => { tone(160, 0.16, 0.08, "square"); },
  lit: k => bell(SCALE[k % SCALE.length]),
  dark: () => { tone(220, 0.5, 0.08, "sawtooth"); tone(110, 0.6, 0.06, "sine", 0.05) },
  win: () => [0, 2, 4, 7].forEach((k, j) => bell(SCALE[k], j * 0.11, 0.1)),
};
function setExtMute(m) {
  extMute = m;
  if (ac) try { m || !save.sound ? ac.suspend() : ac.resume(); } catch (e) { }
}
let platAudio = true;                        // звук разрешён платформой (реклама, пауза)
document.addEventListener("visibilitychange", () => setExtMute(document.hidden || !platAudio));
// ---------------------------------------------------------------- реклама и сообщения платформе
const msg = (m, d) => { if (BR) try { BR.platform.sendMessage(m, d).catch(() => { }); } catch (e) { } };
const canReward = () => !!(BR && BR.advertisement.isRewardedSupported);
function interstitial() { if (BR && BR.advertisement.isInterstitialSupported) try { BR.advertisement.showInterstitial(); } catch (e) { } }
let rewardWait = false, rewardGot = false;
function rewardedHint() {
  if (rewardWait) return;
  rewardWait = true; rewardGot = false;
  try { BR.advertisement.showRewarded(); } catch (e) { rewardWait = false; toast(t("adFail")); }
}
function onRewarded(st) {
  if (!rewardWait) return;
  if (st === "rewarded" && !rewardGot) { rewardGot = true; save.hints++; store(); }
  if (st === "closed" || st === "failed") {
    rewardWait = false;
    if (rewardGot) { toast(t("adGot")); if (G && !G.solved && screen === "play") hint(); else if (G) renderTray(); }
    else if (st === "failed") toast(t("adFail"));
  }
}
// игровой процесс идёт: экран игры, уровень не решён, платформа не на паузе
let playing = false, paused = false;
function syncPlaying() {
  const want = screen === "play" && !!G && !G.solved && !paused;
  if (want !== playing) { playing = want; msg(want ? "gameplay_started" : "gameplay_stopped"); }
}
const vib = p => { if (save.vib && navigator.vibrate) try { navigator.vibrate(p) } catch (e) { } };

// ---------------------------------------------------------------- экраны
let screen = "home";
function show(id) {
  for (const s of ["home", "levels", "play"]) $(s).hidden = s !== id;
  screen = id;
  syncPlaying();
  if (id === "home") renderHome();
  if (id === "levels") renderLevels();
  if (id === "play") layout();
}
const toastEl = $("toast"); let toastT = 0;
function toast(t) { toastEl.textContent = t; toastEl.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove("on"), 2600); }

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const dayBefore = s => { const [y, m, d] = s.split("-").map(Number); const t = new Date(y, m - 1, d - 1); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`; };
const starsOf = i => save.done[i] || 0;
const totalStars = () => Object.values(save.done).reduce((a, b) => a + b, 0);
const unlocked = i => i === 0 || !!save.done[i - 1];
const nextLevel = () => { for (let i = 0; i < LV.length; i++) if (!save.done[i]) return i; return LV.length - 1; };
const freeOpen = () => !!save.done[PER - 1];

function renderHome() {
  const n = nextLevel();
  const all = Object.keys(save.done).length === LV.length;
  $("playSub").textContent = all ? t("allDone") : `${chap(Math.floor(n / PER))} · ${n % PER + 1}`;
  const td = today(), dd = save.daily[td];
  $("dailySub").textContent = dd ? t("dailySolved", save.streak.n) : (save.streak.n && save.streak.last === dayBefore(td) ? t("streakKeep", save.streak.n) : t("dailyNew"));
  $("levelsSub").textContent = t("of", Object.keys(save.done).length, LV.length);
  $("homeStars").innerHTML = `${star(true, 18)} ${t("of", totalStars(), LV.length * 3)}`;
  $("bSound").innerHTML = save.sound ? ICON.sound : ICON.mute; $("bSound").classList.toggle("off", !save.sound);
  $("bVib").innerHTML = ICON.vib; $("bVib").classList.toggle("off", !save.vib);
  drawHero();
}

function renderLevels() {
  $("starsTotal").innerHTML = `${star(true, 18)} ${totalStars()}`;
  const nx = nextLevel();
  $("chapters").innerHTML = CHAPTERS.map((name, c) => {
    const ids = Array.from({ length: PER }, (_, k) => c * PER + k);
    const st = ids.reduce((a, i) => a + starsOf(i), 0);
    const open = unlocked(c * PER);
    return `<div class="chap"><h3>${c + 1}. ${chap(c)}</h3><div class="meta"><span>${open ? t("of", ids.filter(i => save.done[i]).length, PER) : t("opensAfter", c)}</span><span>${star(true, 14).replace("<svg", '<svg style="display:inline;vertical-align:-2px"')} ${t("of", st, PER * 3)}</span></div>
      <div class="grid">${ids.map(i => {
        const s = starsOf(i), ok = unlocked(i);
        return `<button class="lv ${s ? "done" : ""} ${i === nx && ok && !s ? "next" : ""}" data-lv="${i}" ${ok ? "" : "disabled"} aria-label="${t("levelN", i + 1)}">${ok ? i % PER + 1 : ICON.lock}<span class="st">${s ? [1, 2, 3].map(k => star(k <= s, 11)).join("") : ""}</span></button>`;
      }).join("")}</div></div>`;
  }).join("") + `<button class="btn free" id="bFree" ${freeOpen() ? "" : "disabled"}><span>${t("free")}</span><small>${freeOpen() ? t("freeSolved", save.free) : t("freeLocked")}</small></button>`;
}

// ---------------------------------------------------------------- игра
let G = null;
const cv = $("board"), cx = cv.getContext("2d");
let stat = document.createElement("canvas"), sx = stat.getContext("2d");
let cs = 40, pad = 10, dpr = 1;

function openGame(kind, idx, lv) {
  const L = E.prepare(lv);
  G = { kind, idx, lv, L, place: new Uint8Array(lv.w * lv.h), hist: [], hintsUsed: 0, sel: lv.inv[0] > 0 ? 0 : 1, solved: false,
    cursor: L.sockets[0], segs: [], keys: new Set(), lit: new Set(), events: [], parts: [], flash: null, hintAt: null, kbd: false, winAt: 0 };
  $("win").hidden = true;
  $("pTitle").textContent = kind === "level" ? `${chap(lv.ch)} · ${idx % PER + 1}` : kind === "daily" ? t("daily") : t("freeTitle", idx + 1);
  G.tip = kind === "level" ? t("tips")[idx] || "" : kind === "daily" ? t("dailyTip", new Date().getDate(), new Date().getMonth()) : "";
  show("play");
  if (kind === "level") msg("level_started", { level: idx + 1 });
  update(true);
}

function remaining() {
  const r = G.lv.inv.slice();
  for (const i of G.L.sockets) { const p = G.place[i]; if (p) r[p <= 2 ? 0 : 1]--; }
  return r;
}

function renderTray() {
  const r = remaining(), inv = G.lv.inv;
  $("pieces").innerHTML = [0, 1].filter(k => inv[k] > 0).map(k =>
    `<button class="piece ${G.sel === k && inv[0] > 0 && inv[1] > 0 ? "sel" : ""} ${r[k] ? "" : "empty"}" data-k="${k}" aria-label="${t(k ? "splitter" : "mirror")}: ${t("left", r[k])}"><canvas width="88" height="88"></canvas><span>${r[k]}</span></button>`).join("");
  $("pieces").querySelectorAll(".piece canvas").forEach(c => {
    const k = +c.parentNode.dataset.k, g = c.getContext("2d");
    g.scale(2, 2); drawPiece(g, 22, 22, 50, k ? 3 : 1, false);
  });
  const ad = save.hints <= 0 && canReward();
  $("bHint").innerHTML = ad ? `${ICON.bulb}<b class="ad">${ICON.play}+1</b>` : `${ICON.bulb}<b>${save.hints}</b>`;
  $("bHint").setAttribute("aria-label", ad ? t("adHint") : `${t("hint")}: ${save.hints}`);
}

function setTip() {
  const tr = G.tr, n = G.L.targets.length;
  let tx = G.tip;
  if (!tx || G.hist.length > 2) {
    if (tr.darkHit) tx = t("darkHit");
    else if (tr.wrong) tx = t("wrong");
    else tx = t("crystals", tr.ok, n);
  }
  $("tip").innerHTML = `<span>${tx}</span>`;
}

function update(initial) {
  const tr = E.trace(G.L, G.place, { segs: true });
  const now = performance.now();
  const old = G.keys, keys = new Set();
  let minD = Infinity;
  for (const s of tr.segs) { s.k = s.slice(0, 5).join(","); keys.add(s.k); if (!old.has(s.k)) minD = Math.min(minD, s[5]); }
  let end = now;
  for (const s of tr.segs) {
    s.t0 = old.has(s.k) ? -1 : now + (s[5] - minD) * STEP;
    if (s.t0 > 0) end = Math.max(end, s.t0 + STEP * (s[6] - s[5]));
  }
  G.segs = tr.segs; G.keys = keys; G.tr = tr;
  // какие кристаллы загорелись
  const lit = new Set(G.L.targets.filter(i => tr.recv[i] === G.L.cells[i].c));
  const w = G.lv.w;
  let k = 0;
  for (const i of lit) {
    if (G.lit.has(i)) continue;
    const x = i % w, y = (i / w) | 0;
    let at = now;
    for (const s of tr.segs) if (s[2] === x && s[3] === y && s.t0 > 0) at = Math.max(at, s.t0 + STEP);
    const kk = k++;
    if (!initial) G.events.push({ at, fn: () => { sfx.lit(G.L.targets.indexOf(i) + kk); burst(i, COL[G.L.cells[i].c], 14); } });
  }
  G.lit = lit;
  if (tr.darkHit && !initial) G.events.push({ at: end, fn: () => { sfx.dark(); vib([30, 40, 30]); G.flash = performance.now(); } });
  if (tr.solved && !G.solved) {
    G.solved = true;
    G.events.push({ at: end + 250, fn: win });
  }
  renderTray(); setTip(); kick();
}

function act(i) {
  if (G.solved || !G.L.sockets.includes(i)) return;
  audio();
  const p = G.place[i];
  let np;
  if (!p) {
    const r = remaining();
    let k = r[G.sel] > 0 ? G.sel : r[1 - G.sel] > 0 ? 1 - G.sel : -1;
    if (k < 0 || !G.lv.inv[k]) { sfx.no(); vib(40); $("pieces").classList.remove("shake"); void $("pieces").offsetWidth; $("pieces").classList.add("shake"); toast(t("noPieces")); return; }
    np = k ? 3 : 1; sfx.put();
  } else if (p === 1 || p === 3) { np = p + 1; sfx.rot(); }
  else { np = 0; sfx.off(); }
  G.hist.push({ i, p }); G.place[i] = np; G.cursor = i; vib(8);
  update();
}

function undo() {
  if (G.solved || !G.hist.length) return;
  const h = G.hist.pop();
  if (h.all) G.place.set(h.all); else G.place[h.i] = h.p;
  sfx.off(); update();
}
function reset() {
  if (G.solved || !G.place.some(Boolean)) return;
  G.hist.push({ all: G.place.slice() }); G.place.fill(0); sfx.off(); update();
}

function hint() {
  if (G.solved) return;
  if (save.hints <= 0) { if (canReward()) rewardedHint(); else toast(t("noHints")); return; }
  const sol = new Map(G.lv.sol), typ = p => p ? (p <= 2 ? 0 : 1) : -1;
  let fix = null;
  for (const i of G.L.sockets) {
    const cur = G.place[i], want = sol.get(i) || 0;
    if (cur && cur !== want) { fix = [i, want && typ(want) === typ(cur) ? want : 0]; break; }
  }
  if (!fix) {
    const r = remaining();
    for (const [i, want] of sol) if (G.place[i] !== want && r[typ(want)] > 0) { fix = [i, want]; break; }
  }
  if (!fix) return;
  audio();
  G.hist.push({ i: fix[0], p: G.place[fix[0]] }); G.place[fix[0]] = fix[1];
  save.hints--; G.hintsUsed++; store();
  G.hintAt = { i: fix[0], t: performance.now() };
  sfx.put(); update();
}

function win() {
  const stars = G.hintsUsed === 0 ? 3 : G.hintsUsed === 1 ? 2 : 1;
  sfx.win(); vib([20, 60, 20]);
  for (const i of G.L.targets) burst(i, COL[G.L.cells[i].c], 26);
  let text = "", next = t("next");
  if (G.kind === "level") {
    const first = !save.done[G.idx];
    save.done[G.idx] = Math.max(save.done[G.idx] || 0, stars);
    if (first) { save.cleared++; if (save.cleared % 3 === 0) { save.hints++; text = t("plusHint"); } }
    if (G.idx === LV.length - 1) next = t("toLevels");
    else if ((G.idx + 1) % PER === 0) text += t("chapterOpen", chap((G.idx + 1) / PER));
    msg("level_completed", { level: G.idx + 1 });
  } else if (G.kind === "daily") {
    const td = today();
    if (!save.daily[td]) {
      save.streak.n = save.streak.last === dayBefore(td) ? save.streak.n + 1 : 1;
      save.streak.last = td; save.hints++;
      text = t("streak", save.streak.n);
    }
    save.daily[td] = Math.max(save.daily[td] || 0, stars);
    next = t("home");
  } else { save.free++; }
  store(); syncPlaying();
  if (!text) text = stars === 3 ? t("noHintsWin") : stars === 2 ? t("oneHint") : t("gotIt");
  setTimeout(() => {
    $("wStars").innerHTML = [1, 2, 3].map(k => star(k <= stars, 46)).join("");
    $("wTitle").textContent = stars === 3 ? t("brilliant") : t("done");
    $("wText").textContent = text;
    $("wNext").textContent = next;
    $("win").hidden = false;
    $("wNext").focus({ preventScroll: true });
  }, reduce ? 0 : 650);
  renderTray();
}
function goNext() {
  // межуровневая реклама: только между уровнями, не раньше 4-го; частоту ещё ограничивает сам Bridge
  if (G.solved && (G.kind !== "level" || G.idx >= 3)) interstitial();
  if (G.kind === "level") { if (G.idx < LV.length - 1) openGame("level", G.idx + 1, LV[G.idx + 1]); else show("levels"); }
  else if (G.kind === "daily") show("home");
  else startFree();
}

// ---------------------------------------------------------------- задача дня и свободная игра
function genParams(hard, r) {
  const mix = hard > 0.55 && r() < 0.6;
  return {
    w: hard > 0.6 ? 7 : 6, h: hard > 0.45 ? 7 : 6,
    colors: mix ? r.pick([[1, 4], [2, 4], [1, 2]]) : [r.pick([1, 2, 4, 3, 5, 6])], mix,
    mirrors: 2 + Math.round(hard * 2), splitters: hard > 0.35 ? 1 : 0,
    decoys: 2 + Math.round(hard * 3), walls: 2 + Math.round(hard * 2),
    darks: hard > 0.45 && !mix ? 1 : 0, fixed: hard > 0.7 ? 1 : 0, maxSol: 1,
  };
}
function makeLevel(seed, hard) {
  for (let k = 0; k < 20; k++) {
    const r = E.rng(seed * 31 + k);
    const lv = E.make(genParams(hard, r), seed * 131 + k, 200);
    if (lv) { lv.ch = -1; return lv; }
  }
  return LV[seed % LV.length];
}
function startDaily() {
  const d = new Date();
  const seed = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
  const hard = [0.75, 0.25, 0.35, 0.45, 0.55, 0.65, 0.85][d.getDay()];
  $("dailySub").textContent = t("preparing");
  setTimeout(() => openGame("daily", 0, makeLevel(seed, hard)), 30);
}
function startFree() {
  if (!freeOpen()) return;
  const n = save.free;
  openGame("free", n, makeLevel(700000 + n, Math.min(0.95, 0.3 + n * 0.03)));
}

// ---------------------------------------------------------------- рисование
function layout() {
  if (!G || screen !== "play") return;
  const st = $("stage"), W = st.clientWidth - 12, H = st.clientHeight - 12;
  const { w, h } = G.lv;
  cs = Math.max(24, Math.floor(Math.min(W / (w + 0.5), H / (h + 0.5), 92)));
  pad = Math.round(cs * 0.25);
  dpr = Math.min(3, window.devicePixelRatio || 1);
  const bw = cs * w + pad * 2, bh = cs * h + pad * 2;
  for (const c of [cv, stat]) { c.width = bw * dpr; c.height = bh * dpr; }
  cv.style.width = bw + "px"; cv.style.height = bh + "px";
  cx.setTransform(dpr, 0, 0, dpr, 0, 0); sx.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawStatic(); kick();
}

const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, r) : g.rect(x, y, w, h); };
const ctr = i => [pad + (i % G.lv.w + 0.5) * cs, pad + (((i / G.lv.w) | 0) + 0.5) * cs];

function drawStatic() {
  const g = sx, { w, h } = G.lv, cells = G.L.cells;
  const bw = cs * w + pad * 2, bh = cs * h + pad * 2;
  g.clearRect(0, 0, bw, bh);
  rr(g, 0, 0, bw, bh, pad * 1.4); g.fillStyle = "#081b1e"; g.fill();
  rr(g, 1.5, 1.5, bw - 3, bh - 3, pad * 1.3); g.strokeStyle = "#1d4248"; g.lineWidth = 1.5; g.stroke();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, o = cells[i], X = pad + x * cs, Y = pad + y * cs;
    rr(g, X + 1.5, Y + 1.5, cs - 3, cs - 3, cs * 0.16);
    g.fillStyle = (x + y) % 2 ? "#0f2c31" : "#112f35"; g.fill();
    const [cX, cY] = [X + cs / 2, Y + cs / 2];
    if (o.t === T.WALL) {
      rr(g, X + cs * 0.07, Y + cs * 0.1, cs * 0.86, cs * 0.86, cs * 0.14); g.fillStyle = "#06171a"; g.fill();
      rr(g, X + cs * 0.07, Y + cs * 0.05, cs * 0.86, cs * 0.84, cs * 0.14);
      const gr = g.createLinearGradient(0, Y, 0, Y + cs); gr.addColorStop(0, "#3d666c"); gr.addColorStop(1, "#24474d");
      g.fillStyle = gr; g.fill();
      g.strokeStyle = "rgba(255,255,255,.12)"; g.lineWidth = 1; g.beginPath(); g.moveTo(X + cs * 0.2, Y + cs * 0.12); g.lineTo(X + cs * 0.8, Y + cs * 0.12); g.stroke();
      g.strokeStyle = "rgba(0,0,0,.3)"; g.lineWidth = Math.max(1, cs * 0.025); g.beginPath();
      for (const yy of [0.33, 0.61]) { g.moveTo(X + cs * 0.07, Y + cs * yy); g.lineTo(X + cs * 0.93, Y + cs * yy); }
      for (const [xx, y0, y1] of [[0.5, 0.05, 0.33], [0.3, 0.33, 0.61], [0.72, 0.33, 0.61], [0.5, 0.61, 0.89]]) { g.moveTo(X + cs * xx, Y + cs * y0); g.lineTo(X + cs * xx, Y + cs * y1); }
      g.stroke();
    } else if (o.t === T.SOCKET) {
      g.beginPath(); g.arc(cX, cY, cs * 0.3, 0, 7); g.strokeStyle = "rgba(234,243,241,.3)"; g.lineWidth = Math.max(1.5, cs * 0.035); g.stroke();
      g.beginPath(); g.arc(cX, cY, cs * 0.045, 0, 7); g.fillStyle = "rgba(234,243,241,.3)"; g.fill();
    } else if (o.t === T.EMIT) drawEmitter(g, cX, cY, o);
    else if (o.t === T.FILTER) drawFilter(g, cX, cY, o.c);
    else if (o.t === T.MIRROR) drawPiece(g, cX, cY, cs, o.m, true);
    else if (o.t === T.SPLIT) drawPiece(g, cX, cY, cs, o.m + 2, true);
  }
}

function drawEmitter(g, x, y, o) {
  const dx = E.DX[o.d], dy = E.DY[o.d], col = COL[o.c];
  // корпус
  g.save(); g.translate(x, y); g.rotate(Math.atan2(dy, dx));
  rr(g, -cs * 0.36, -cs * 0.3, cs * 0.62, cs * 0.6, cs * 0.16);
  const gr = g.createLinearGradient(0, -cs * 0.3, 0, cs * 0.3); gr.addColorStop(0, "#4e7d83"); gr.addColorStop(1, "#1f3f44");
  g.fillStyle = gr; g.fill(); g.strokeStyle = "#0a1c1f"; g.lineWidth = 1.5; g.stroke();
  rr(g, cs * 0.18, -cs * 0.17, cs * 0.24, cs * 0.34, cs * 0.06); g.fillStyle = "#183439"; g.fill();
  // линза
  g.beginPath(); g.arc(cs * 0.3, 0, cs * 0.13, 0, 7); g.fillStyle = col; g.fill();
  g.beginPath(); g.arc(cs * 0.27, -cs * 0.04, cs * 0.045, 0, 7); g.fillStyle = "rgba(255,255,255,.75)"; g.fill();
  // заклёпки
  g.fillStyle = "#7fa9ae";
  for (const [a, b] of [[-0.25, -0.19], [-0.25, 0.19]]) { g.beginPath(); g.arc(cs * a, cs * b, cs * 0.035, 0, 7); g.fill(); }
  g.restore();
}

function drawFilter(g, x, y, c) {
  const s = cs * 0.62;
  rr(g, x - s / 2, y - s / 2, s, s, cs * 0.1);
  g.fillStyle = COL[c] + "44"; g.fill(); g.strokeStyle = COL[c]; g.lineWidth = Math.max(2, cs * 0.05); g.stroke();
  g.strokeStyle = "rgba(255,255,255,.45)"; g.lineWidth = Math.max(1.5, cs * 0.03);
  g.beginPath(); g.moveTo(x - s * 0.3, y + s * 0.05); g.lineTo(x - s * 0.05, y - s * 0.3); g.stroke();
}

// деталь: 1 "/", 2 "\", 3 делитель "/", 4 делитель "\"
function drawPiece(g, x, y, size, p, fixed) {
  const m = p > 2 ? p - 2 : p, r = size * 0.36;
  const [ax, ay, bx, by] = m === 1 ? [x - r, y + r, x + r, y - r] : [x - r, y - r, x + r, y + r];
  g.lineCap = "round";
  if (p <= 2) {
    g.strokeStyle = "rgba(0,0,0,.45)"; g.lineWidth = size * 0.17;
    g.beginPath(); g.moveTo(ax + 1.5, ay + 2.5); g.lineTo(bx + 1.5, by + 2.5); g.stroke();
    const gr = g.createLinearGradient(ax, ay, bx, by);
    if (fixed) { gr.addColorStop(0, "#8ea4a6"); gr.addColorStop(0.5, "#c7d6d6"); gr.addColorStop(1, "#7c9294"); }
    else { gr.addColorStop(0, "#d8e7e8"); gr.addColorStop(0.45, "#ffffff"); gr.addColorStop(1, "#a9c1c3"); }
    g.strokeStyle = gr; g.lineWidth = size * 0.12;
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
    g.strokeStyle = fixed ? "#4b6366" : "#6f8f92"; g.lineWidth = size * 0.03;
    const nx = (by - ay) / (2 * r * Math.SQRT2) * size * 0.05, ny = -(bx - ax) / (2 * r * Math.SQRT2) * size * 0.05;
    g.beginPath(); g.moveTo(ax + nx, ay + ny); g.lineTo(bx + nx, by + ny); g.stroke();
  } else {
    g.strokeStyle = fixed ? "rgba(120,170,185,.35)" : "rgba(160,230,255,.35)"; g.lineWidth = size * 0.13;
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
    g.strokeStyle = fixed ? "#9fc0c6" : "#dff7ff"; g.lineWidth = Math.max(1.2, size * 0.025);
    const o = size * 0.045;
    for (const s of [-1, 1]) { g.beginPath(); g.moveTo(ax + o * s, ay + o * s * (m === 1 ? 1 : -1)); g.lineTo(bx + o * s, by + o * s * (m === 1 ? 1 : -1)); g.stroke(); }
  }
  if (fixed) {
    g.fillStyle = "#29454a";
    for (const [px, py] of [[ax, ay], [bx, by]]) { g.beginPath(); g.arc(px, py, size * 0.06, 0, 7); g.fill(); g.strokeStyle = "#a9bfc1"; g.lineWidth = 1.2; g.stroke(); }
  }
}

function gemPath(g, x, y, r) {
  g.beginPath();
  g.moveTo(x - r * 0.55, y - r * 0.72); g.lineTo(x + r * 0.55, y - r * 0.72); g.lineTo(x + r * 0.9, y - r * 0.22);
  g.lineTo(x, y + r * 0.88); g.lineTo(x - r * 0.9, y - r * 0.22); g.closePath();
}
function drawGem(g, i, now) {
  const [x, y] = ctr(i), o = G.L.cells[i], r = cs * 0.34;
  const need = o.c, got = G.tr.recv[i], on = got === need;
  const col = COL[need];
  if (on) {
    const pulse = G.solved && !reduce ? 0.15 * Math.sin((now - G.winAt) / 160) : 0;
    const gl = g.createRadialGradient(x, y, 0, x, y, cs * (0.75 + pulse));
    gl.addColorStop(0, col + "aa"); gl.addColorStop(1, col + "00");
    g.globalCompositeOperation = "lighter"; g.fillStyle = gl; g.fillRect(x - cs, y - cs, cs * 2, cs * 2); g.globalCompositeOperation = "source-over";
  }
  gemPath(g, x, y, r); g.fillStyle = on ? col : "#0b2226"; g.fill();
  if (!on && got) { gemPath(g, x, y, r * 0.62); g.fillStyle = COL[got] + "99"; g.fill(); }
  // грани
  g.save(); gemPath(g, x, y, r); g.clip();
  g.fillStyle = on ? "rgba(255,255,255,.55)" : col + "30";
  g.beginPath(); g.moveTo(x - r * 0.55, y - r * 0.72); g.lineTo(x - r * 0.15, y - r * 0.72); g.lineTo(x - r * 0.35, y - r * 0.22); g.lineTo(x - r * 0.9, y - r * 0.22); g.fill();
  g.fillStyle = on ? "rgba(0,0,0,.18)" : col + "18";
  g.beginPath(); g.moveTo(x + r * 0.9, y - r * 0.22); g.lineTo(x, y + r * 0.88); g.lineTo(x + r * 0.35, y - r * 0.22); g.fill();
  g.restore();
  g.strokeStyle = on ? "#ffffff" : col; g.lineWidth = Math.max(1.5, cs * 0.04); g.lineJoin = "round";
  gemPath(g, x, y, r); g.stroke();
  g.strokeStyle = on ? "rgba(255,255,255,.7)" : col + "77"; g.lineWidth = 1;
  g.beginPath(); g.moveTo(x - r * 0.9, y - r * 0.22); g.lineTo(x + r * 0.9, y - r * 0.22); g.stroke();
  // точки: какие цвета нужны
  const comps = [1, 2, 4].filter(b => need & b);
  const s = cs * 0.13, py = y + cs * 0.4;
  comps.forEach((b, k) => {
    const px = x + (k - (comps.length - 1) / 2) * s;
    g.beginPath(); g.arc(px, py, cs * 0.042, 0, 7);
    g.fillStyle = (got & b) ? COL[b] : "#0b2226"; g.fill();
    g.strokeStyle = COL[b]; g.lineWidth = 1.3; g.stroke();
  });
}
function drawDark(g, i, now) {
  const [x, y] = ctr(i), r = cs * 0.34, hit = G.tr.recv[i];
  if (hit) {
    const k = G.flash ? Math.max(0, 1 - (now - G.flash) / 900) : 0;
    const gl = g.createRadialGradient(x, y, 0, x, y, cs * (0.7 + 0.4 * k));
    gl.addColorStop(0, "rgba(255,60,50,.75)"); gl.addColorStop(1, "rgba(255,60,50,0)");
    g.globalCompositeOperation = "lighter"; g.fillStyle = gl; g.fillRect(x - cs, y - cs, cs * 2, cs * 2); g.globalCompositeOperation = "source-over";
  }
  gemPath(g, x, y, r); g.fillStyle = "#02090a"; g.fill();
  g.strokeStyle = hit ? "#ff5a4a" : "#56707a"; g.lineWidth = Math.max(1.5, cs * 0.04); g.stroke();
  g.strokeStyle = hit ? "#ff8a7a" : "#2c3d44"; g.lineWidth = 1.2;
  g.beginPath(); g.moveTo(x - r * 0.3, y - r * 0.5); g.lineTo(x + r * 0.05, y - r * 0.05); g.lineTo(x - r * 0.15, y + r * 0.35);
  g.moveTo(x + r * 0.05, y - r * 0.05); g.lineTo(x + r * 0.4, y - r * 0.1); g.stroke();
}

function drawBeams(g, now) {
  let busy = false;
  g.globalCompositeOperation = "lighter"; g.lineCap = "round";
  // отрезки одного цвета — одним контуром, чтобы на стыках не было ярких точек
  const paths = {};
  for (const s of G.segs) {
    let f = 1;
    if (s.t0 > 0) { f = (now - s.t0) / (STEP * (s[6] - s[5]) || 1); if (f < 1) busy = true; if (f <= 0) continue; if (f > 1) f = 1; }
    let x1 = pad + (s[0] + 0.5) * cs, y1 = pad + (s[1] + 0.5) * cs;
    const x2 = pad + (s[2] + 0.5) * cs, y2 = pad + (s[3] + 0.5) * cs;
    if (s[5] === 0) { x1 += (x2 - x1) * 0.3; y1 += (y2 - y1) * 0.3; }      // луч выходит из линзы
    (paths[s[4]] ||= new Path2D());
    paths[s[4]].moveTo(x1, y1); paths[s[4]].lineTo(x1 + (x2 - x1) * f, y1 + (y2 - y1) * f);
  }
  for (const [wk, al] of [[0.36, 0.14], [0.15, 0.5], [0.055, 0.95]]) {
    g.globalAlpha = al; g.lineWidth = cs * wk;
    for (const c in paths) { g.strokeStyle = al > 0.9 ? mixWhite(COL[c]) : COL[c]; g.stroke(paths[c]); }
  }
  g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
  return busy;
}
const mixWhite = hex => { const n = parseInt(hex.slice(1), 16); const f = v => Math.round(v + (255 - v) * 0.55); return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`; };

function burst(i, col, n) {
  if (reduce) return;
  const [x, y] = ctr(i);
  for (let k = 0; k < n; k++) {
    const a = Math.random() * 6.283, v = (0.6 + Math.random()) * cs * 0.05;
    G.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, col });
  }
}

function draw(now) {
  const { w, h } = G.lv;
  const bw = cs * w + pad * 2, bh = cs * h + pad * 2;
  cx.clearRect(0, 0, bw, bh);
  cx.drawImage(stat, 0, 0, bw, bh);
  let busy = drawBeams(cx, now);
  for (const i of G.L.sockets) if (G.place[i]) { const [x, y] = ctr(i); drawPiece(cx, x, y, cs, G.place[i], false); }
  for (const i of G.L.targets) drawGem(cx, i, now);
  for (const i of G.L.darks) drawDark(cx, i, now);
  if (G.flash && now - G.flash < 900) busy = true;
  if (G.solved && now - G.winAt < 2500) busy = true;
  if (G.hintAt) {
    const k = (now - G.hintAt.t) / 1400;
    if (k < 1) {
      const [x, y] = ctr(G.hintAt.i);
      cx.beginPath(); cx.arc(x, y, cs * (0.42 + 0.25 * k), 0, 7); cx.strokeStyle = `rgba(255,211,107,${1 - k})`; cx.lineWidth = 3; cx.stroke(); busy = true;
    } else G.hintAt = null;
  }
  if (G.kbd && document.activeElement === cv && G.cursor != null) {
    const [x, y] = ctr(G.cursor);
    rr(cx, x - cs * 0.47, y - cs * 0.47, cs * 0.94, cs * 0.94, cs * 0.2); cx.strokeStyle = "#ffa184"; cx.lineWidth = 3; cx.stroke();
  }
  if (G.parts.length) {
    cx.globalCompositeOperation = "lighter";
    for (const p of G.parts) {
      p.x += p.vx; p.y += p.vy; p.vx *= 0.96; p.vy *= 0.96; p.life -= 0.022;
      cx.globalAlpha = Math.max(0, p.life); cx.strokeStyle = p.col; cx.lineWidth = Math.max(1.5, cs * 0.04);
      cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(p.x - p.vx * 3, p.y - p.vy * 3); cx.stroke();
    }
    cx.globalAlpha = 1; cx.globalCompositeOperation = "source-over";
    G.parts = G.parts.filter(p => p.life > 0);
    busy = true;
  }
  return busy;
}

let raf = 0;
function kick() { if (!raf) raf = requestAnimationFrame(frame); }
function frame(now) {
  raf = 0;
  if (!G || screen !== "play") return;
  G.events.sort((a, b) => a.at - b.at);
  while (G.events.length && G.events[0].at <= now) { const e = G.events.shift(); if (e.fn === win) G.winAt = now; e.fn(); }
  const busy = draw(now);
  if (busy || G.events.length) kick();
}

// ---------------------------------------------------------------- главный рисунок: призма
const hero = $("hero");
function drawHero() {
  const r = hero.getBoundingClientRect(); if (!r.width) return;
  const d = Math.min(3, window.devicePixelRatio || 1);
  hero.width = r.width * d; hero.height = r.height * d;
  const g = hero.getContext("2d"); g.setTransform(d, 0, 0, d, 0, 0);
  const W = r.width, H = r.height, s = Math.min(W, H * 1.3);
  const px = W * 0.47, py = H * 0.55, size = s * 0.3;
  // пол-сетка
  g.strokeStyle = "rgba(147,179,176,.08)"; g.lineWidth = 1;
  for (let k = 1; k < 9; k++) { const y = H * 0.12 * k; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  // белый луч
  const A = [px - size * 0.5, py + size * 0.36], B = [px + size * 0.5, py + size * 0.36], C = [px, py - size * 0.5];
  const inP = [px - size * 0.25, py - size * 0.07];
  g.globalCompositeOperation = "lighter"; g.lineCap = "round";
  const beam = (x1, y1, x2, y2, col) => { for (const [w, a] of [[size * 0.12, 0.12], [size * 0.05, 0.4], [size * 0.018, 0.95]]) { g.globalAlpha = a; g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); } };
  beam(-10, py + size * 0.35, inP[0], inP[1], "#ffffff");
  const outP = [px + size * 0.22, py - size * 0.02];
  [["#ff4f45", -0.16], ["#37e07a", 0.02], ["#4c8dff", 0.2]].forEach(([c, k]) => beam(outP[0], outP[1] + k * size * 0.15, W + 10, outP[1] + (k * 2.6 + 0.12) * s * 0.6, c));
  g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
  // призма
  g.beginPath(); g.moveTo(...A); g.lineTo(...B); g.lineTo(...C); g.closePath();
  const gr = g.createLinearGradient(A[0], C[1], B[0], A[1]); gr.addColorStop(0, "rgba(220,250,255,.38)"); gr.addColorStop(1, "rgba(120,200,215,.14)");
  g.fillStyle = gr; g.fill(); g.strokeStyle = "rgba(235,252,255,.9)"; g.lineWidth = 2.5; g.lineJoin = "round"; g.stroke();
  g.beginPath(); g.moveTo(C[0], C[1] + size * 0.12); g.lineTo(px - size * 0.32, py + size * 0.3); g.strokeStyle = "rgba(255,255,255,.35)"; g.lineWidth = 2; g.stroke();
  // тень
  g.beginPath(); g.ellipse(px, A[1] + size * 0.08, size * 0.55, size * 0.06, 0, 0, 7); g.fillStyle = "rgba(0,0,0,.28)"; g.fill();
}

// ---------------------------------------------------------------- ввод
cv.addEventListener("pointerdown", e => {
  if (!G) return;
  G.kbd = false;
  const rc = cv.getBoundingClientRect();
  const x = Math.floor((e.clientX - rc.left - pad) / cs), y = Math.floor((e.clientY - rc.top - pad) / cs);
  if (x < 0 || y < 0 || x >= G.lv.w || y >= G.lv.h) return;
  act(y * G.lv.w + x);
});
cv.addEventListener("keydown", e => {
  if (!G) return;
  const dirs = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  if (dirs[e.key]) {
    e.preventDefault(); G.kbd = true;
    const [dx, dy] = dirs[e.key], w = G.lv.w, cx0 = G.cursor % w, cy0 = (G.cursor / w) | 0;
    let best = null, bd = 1e9;
    for (const i of G.L.sockets) {
      const ddx = i % w - cx0, ddy = ((i / w) | 0) - cy0;
      const along = ddx * dx + ddy * dy; if (along <= 0) continue;
      const d = along + 2.5 * Math.abs(ddx * dy - ddy * dx);
      if (d < bd) { bd = d; best = i; }
    }
    if (best != null) G.cursor = best;
    kick();
  } else if (e.key === " " || e.key === "Enter") { e.preventDefault(); G.kbd = true; act(G.cursor); }
});
cv.addEventListener("focus", () => kick()); cv.addEventListener("blur", () => kick());
document.addEventListener("keydown", e => {
  if (screen !== "play" || !G || e.target.tagName === "BUTTON" && (e.key === " " || e.key === "Enter")) return;
  if (e.key === "z" || e.key === "я" || (e.ctrlKey && e.key === "z")) undo();
  if (e.key === "Escape") appBack();
});

$("pieces").addEventListener("click", e => {
  const b = e.target.closest(".piece"); if (!b) return;
  G.sel = +b.dataset.k; renderTray();
});
$("bUndo").innerHTML = ICON.undo; $("bReset").innerHTML = ICON.reset;
$("pBack").innerHTML = ICON.back; $("lBack").innerHTML = ICON.back;
$("bUndo").onclick = undo; $("bReset").onclick = reset; $("bHint").onclick = hint;
$("pBack").onclick = () => show(G && G.kind === "level" ? "levels" : "home");
$("lBack").onclick = () => show("home");
$("bPlay").onclick = () => { audio(); const n = nextLevel(); openGame("level", n, LV[n]); };
$("bLevels").onclick = () => show("levels");
$("bDaily").onclick = () => { audio(); startDaily(); };
$("bSound").onclick = () => { save.sound = !save.sound; store(); renderHome(); if (save.sound) sfx.put(); };
$("bVib").onclick = () => { save.vib = !save.vib; store(); renderHome(); vib(20); };
$("chapters").addEventListener("click", e => {
  const b = e.target.closest("[data-lv]");
  if (b && !b.disabled) { audio(); const i = +b.dataset.lv; openGame("level", i, LV[i]); }
  if (e.target.closest("#bFree")) { audio(); startFree(); }
});
$("wAgain").onclick = () => openGame(G.kind, G.idx, G.lv);
$("wNext").onclick = goNext;

// «Назад» на Android: true — обработали сами
function appBack() {
  if (screen === "play") { if (!$("win").hidden) { goNext(); return true; } show(G.kind === "level" ? "levels" : "home"); return true; }
  if (screen === "levels") { show("home"); return true; }
  return false;
}
window.appBack = appBack;

const ro = new ResizeObserver(() => { if (screen === "play") layout(); else if (screen === "home") drawHero(); });
ro.observe(document.body); ro.observe(hero);

// состояние для горячей перезагрузки страницы
window.claude?.hot?.snapshot?.(() => ({ screen, game: G && !G.solved ? { kind: G.kind, idx: G.idx, lv: G.lv, place: Array.from(G.place), hintsUsed: G.hintsUsed } : null }));
function start(data) {
  data = data || {};
  if (data.game) {
    openGame(data.game.kind, data.game.idx, data.game.lv);
    G.place.set(data.game.place); G.hintsUsed = data.game.hintsUsed || 0; G.keys = new Set(); update(true);
  } else show(data.screen === "levels" ? "levels" : "home");
}
document.addEventListener("contextmenu", e => e.preventDefault());

async function boot() {
  if (!BR) {
    applyLang();
    window.claude?.hot?.ready ? window.claude.hot.ready(start) : start(window.claude?.hot?.data ?? {});
    return;
  }
  try { await BR.initialize(); } catch (e) { }
  try { if (!new URLSearchParams(location.search).get("lang")) LANG = pickLang(BR.platform.language); } catch (e) { }
  try {
    let v = await BR.storage.get(KEY);
    if (typeof v === "string") v = JSON.parse(v);
    // облачное сохранение важнее, если в нём не меньше пройденных уровней
    if (v && typeof v === "object" && Object.keys(v.done || {}).length >= Object.keys(save.done).length) Object.assign(save, v);
  } catch (e) { }
  try {
    const EV = BR.EVENT_NAME;
    BR.advertisement.on(EV.REWARDED_STATE_CHANGED, onRewarded);
    BR.platform.on(EV.AUDIO_STATE_CHANGED, on => { platAudio = !!on; setExtMute(!platAudio || document.hidden); });
    BR.platform.on(EV.PAUSE_STATE_CHANGED, p => { paused = !!p; syncPlaying(); });
    platAudio = BR.platform.isAudioEnabled !== false; setExtMute(!platAudio || document.hidden);
  } catch (e) { }
  applyLang();
  start({});
  requestAnimationFrame(() => msg("game_ready"));
}
boot();
window.__prizma = { get G() { return G; }, save, openGame, LV, onRewarded, refresh: () => update(true), get state() { return { playing, paused, screen, platAudio, extMute }; } };
}
