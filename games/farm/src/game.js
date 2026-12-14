(() => {
"use strict";
const $ = id => document.getElementById(id);
const { hypot, min, max, random: rnd, sin, cos, atan2, PI, abs, round, floor, ceil } = Math;
const TAU = PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const dist = (a, b, x, y) => hypot(a - x, b - y);

// ---------------------------------------------------------------- товары: ферма (p*) и полка (s*)
const PRODUCTS = [
  { id: "apple", name: "Apples", price: 3, regrow: 2.4, cost: 0, px: 230, py: 330, sx: 260, sy: 640, hand: 150 },
  { id: "corn", name: "Corn", price: 5, regrow: 3, cost: 30, px: 500, py: 330, sx: 740, sy: 640, hand: 350 },
  { id: "egg", name: "Eggs", price: 8, regrow: 3.4, cost: 220, px: 770, py: 330, sx: 260, sy: 840, hand: 800 },
  { id: "milk", name: "Milk", price: 12, regrow: 4.2, cost: 700, px: 300, py: 40, sx: 740, sy: 840, hand: 1800 },
  { id: "pumpkin", name: "Pumpkins", price: 18, regrow: 5, cost: 1800, px: 700, py: 40, sx: 500, sy: 840, hand: 4000 },
];
const CAP = [4, 6, 8, 11, 15, 20], CAP_COST = [25, 110, 320, 750, 1700];
const SPD = [165, 185, 205, 228, 252], SPD_COST = [45, 180, 520, 1300];
const SHELF_CAP = 8, CASHIER_COST = 90;
const REG = { x: 260, y: 1030 }, PILE = { x: 380, y: 1030 }, DOOR = { x: 500, y: 1165 };
const PAD = 40, AISLE = 740;

// ---------------------------------------------------------------- сохранение
const KEY = "harvest-shop-v1";
let save = { money: 0, prod: [true, false, false, false, false], hands: [false, false, false, false, false], cashier: false, cap: 0, spd: 0, paid: {}, shelf: [0, 0, 0, 0, 0], pile: 0, sold: 0, earned: 0, bought: 0, tut: 0, lastT: 0, sound: true };

// ---------------------------------------------------------------- звук
const sfx = {
  pick: () => Kit.tone(700 + rnd() * 120, 0.06, 0.04, "triangle", 1000),
  drop: () => Kit.tone(380 + rnd() * 60, 0.06, 0.04, "triangle", 260),
  cash: () => { Kit.tone(1320, 0.07, 0.05, "square"); Kit.tone(1980, 0.16, 0.04, "square", 0, 0.06); },
  coin: () => Kit.tone(1500 + rnd() * 300, 0.05, 0.025, "square"),
  buy: () => [0, 4, 7, 12, 16].forEach((s, i) => Kit.tone(523 * 2 ** (s / 12), 0.14, 0.06, "triangle", 0, i * 0.07)),
  pay: () => Kit.tone(900 + rnd() * 200, 0.03, 0.02, "square"),
  click: () => Kit.tone(600, 0.05, 0.04, "triangle"),
};

// ---------------------------------------------------------------- мир
let W = 0, H = 0, dpr = 1;
const cv = $("cv"), g = cv.getContext("2d");
const WORLD = { x0: 90, x1: 910, y0: -300, y1: 1192 };
const P = { x: 500, y: 1080, stack: [], face: 1, walk: 0, moving: false, spd: SPD[0] };
let producers = [], shelves = [], customers = [], hands = [], cashier = null, queue = [], flyers = [], fx = [], floats = [];
let pads = [];
let spawnT = 2, harvestT = 0, dropT = 0, serveT = 0, padHold = 0, padOn = null, saveT = 0, boostT = 0, boostCd = 0, time = 0;
let started = false, popOpen = false, prewarm = false;
const cam = { x: 500, y: 900 };

function spotsFor(i) {
  const p = PRODUCTS[i], o = [];
  const add = (dx, dy, extra) => o.push(Object.assign({ x: p.px + dx, y: p.py + dy, ready: true, t: 0 }, extra || {}));
  if (i === 0) for (const [tx, ty] of [[-75, -20], [75, -20], [0, 45]]) { add(tx - 16, ty, { tree: [p.px + tx, p.py + ty] }); add(tx + 16, ty, {}); }
  else if (i === 1) for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) add((c - 1) * 62, (r - 0.5) * 70);
  else if (i === 2) for (let k = 0; k < 5; k++) add((k - 2) * 44, 40 + (k % 2) * 18);
  else if (i === 3) for (let k = 0; k < 3; k++) add((k - 1) * 80, (k % 2) * 30, { cow: true });
  else for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) add((c - 1) * 62, (r - 0.5) * 70);
  return o;
}
function buildWorld() {
  producers = PRODUCTS.map((p, i) => ({ i, spots: spotsFor(i) }));
  shelves = PRODUCTS.map((p, i) => ({ i, x: p.sx, y: p.sy, n: save.shelf[i] || 0, pop: 0 }));
  hands = []; PRODUCTS.forEach((p, i) => { if (save.hands[i]) addHand(i); });
  cashier = save.cashier ? { x: REG.x, y: REG.y, walk: 0, face: 1 } : null;
  P.spd = SPD[save.spd];
  buildPads();
}

// ---------------------------------------------------------------- площадки покупки
function buildPads() {
  pads = [];
  PRODUCTS.forEach((p, i) => {
    if (i > 0) pads.push({ id: "prod" + i, x: p.px, y: p.py, w: 2.2, cost: p.cost, label: "Unlock " + p.name, icon: p.id, vis: () => save.prod[i - 1] && !save.prod[i], buy: () => { save.prod[i] = true; shelves[i].pop = 1; toast(p.name + " unlocked!"); } });
    pads.push({ id: "hand" + i, x: p.px, y: p.py + (i === 3 || i === 4 ? 120 : 112), cost: p.hand, label: "Hire farmer", icon: "hand", sub: p.id, vis: () => save.prod[i] && !save.hands[i] && (i === 0 ? save.prod[1] : save.hands[i - 1]), buy: () => { save.hands[i] = true; addHand(i); toast("A farmer will bring " + p.name.toLowerCase() + "!"); } });
  });
  pads.push({ id: "cashier", x: 140, y: 1040, cost: CASHIER_COST, label: "Hire cashier", icon: "cashier", vis: () => !save.cashier && save.sold >= 3, buy: () => { save.cashier = true; cashier = { x: 140, y: 1040, walk: 0, face: 1 }; toast("The cashier will serve customers!"); } });
  pads.push({ id: "cap", x: 840, y: 960, cost: () => CAP_COST[save.cap], label: "Bigger basket", icon: "cap", vis: () => save.cap < CAP_COST.length && save.sold >= 1, buy: () => { save.cap++; toast("Carry up to " + CAP[save.cap] + " items!"); } });
  pads.push({ id: "spd", x: 720, y: 960, cost: () => SPD_COST[save.spd], label: "Faster shoes", icon: "spd", vis: () => save.spd < SPD_COST.length && save.prod[1], buy: () => { save.spd++; P.spd = SPD[save.spd]; toast("You walk faster!"); } });
}
const padCost = p => typeof p.cost === "function" ? p.cost() : p.cost;
const TOTAL_PADS = PRODUCTS.length - 1 + PRODUCTS.length + 1 + CAP_COST.length + SPD_COST.length;

// ---------------------------------------------------------------- помощники
function addHand(i) {
  const p = PRODUCTS[i];
  hands.push({ i, x: p.px, y: p.py + 60, stack: [], path: [], st: "harvest", walk: 0, face: 1, t: 0, idle: 0 });
}
const standOf = sh => ({ x: sh.x, y: sh.y < 700 ? sh.y + 45 : sh.y - 45 });

// ---------------------------------------------------------------- покупатели
const SHIRTS = ["#ef476f", "#118ab2", "#ffd166", "#8338ec", "#ff8fab", "#06d6a0", "#fb8500", "#3a86ff", "#e63946"];
const SKINS = ["#f6d3b3", "#e8b48a", "#c68b59", "#8d5524", "#f1c27d"];
const HAIRS = ["#2b2118", "#6b3e26", "#d9a441", "#1d1d1d", "#a0522d", "#ececec"];
function unlockedList() { const o = []; save.prod.forEach((u, i) => u && o.push(i)); return o; }
function spawnCustomer() {
  const un = unlockedList(), wants = [];
  const k = un.length > 1 && rnd() < 0.4 ? 2 : 1;
  const pool = un.slice();
  for (let j = 0; j < k; j++) { const i = pool.splice(floor(rnd() * pool.length), 1)[0]; wants.push({ i, n: 1 + floor(rnd() * (k > 1 ? 2 : 3)) }); }
  const side = rnd() < 0.5 ? -40 : 1040;
  const c = { x: side, y: 1300, path: [{ x: 500, y: 1300 }, { x: DOOR.x, y: DOOR.y }], st: "enter", wants, wi: 0, stack: [], wait: 0, t: 0, walk: 0, face: 1, spd: 95 + rnd() * 25,
    shirt: SHIRTS[floor(rnd() * SHIRTS.length)], skin: SKINS[floor(rnd() * SKINS.length)], hair: HAIRS[floor(rnd() * HAIRS.length)], side, ox: (rnd() - 0.5) * 50, mood: 0 };
  customers.push(c);
}
function nextWant(c) {
  if (c.wi >= c.wants.length) { joinQueue(c); return; }
  const sh = shelves[c.wants[c.wi].i], s = standOf(sh);
  c.st = "toShelf"; c.wait = 0;
  // от двери — по правому проходу x=600 в центральный ряд, дальше вдоль ряда к полке
  const pre = c.y > 950 ? [{ x: 600, y: 1000 }, { x: 600, y: AISLE }] : [{ x: c.x, y: AISLE }];
  c.path = pre.concat([{ x: s.x + c.ox, y: AISLE }, { x: s.x + c.ox, y: s.y }]);
}
function joinQueue(c) {
  if (!c.stack.length) { leave(c, true); return; }
  c.st = "queue"; queue.push(c); const q = qPos(queue.length - 1);
  c.path = [{ x: c.x, y: AISLE }, { x: 400, y: AISLE }, { x: 400, y: 1000 }, { x: q.x, y: q.y }];
}
const qPos = k => ({ x: 270 + min(k, 9) * 60, y: 1130 + (k > 9 ? 8 : 0) });
function leave(c, angry) {
  c.st = "leave"; c.mood = angry ? -1 : 1; c.t = 0;
  const pre = c.y < 950 ? [{ x: c.x, y: AISLE }, { x: 600, y: AISLE }, { x: 600, y: 1000 }] : [{ x: c.x, y: 1155 }];
  c.path = pre.concat([{ x: DOOR.x, y: 1155 }, { x: DOOR.x, y: 1300 }, { x: c.side, y: 1300 }]);
}
function moveAlong(e, sp, dt) {
  if (!e.path.length) { e.walk = 0; return true; }
  const t = e.path[0], dx = t.x - e.x, dy = t.y - e.y, d = hypot(dx, dy), st = sp * dt;
  if (abs(dx) > 1) e.face = dx > 0 ? 1 : -1;
  if (d <= st) { e.x = t.x; e.y = t.y; e.path.shift(); } else { e.x += dx / d * st; e.y += dy / d * st; }
  e.walk += dt * 10;
  return !e.path.length;
}

// ---------------------------------------------------------------- шаг
let inp = { x: 0, y: 0 }, keys = {};
function step(dt) {
  time += dt;
  // игрок
  let ix = inp.x, iy = inp.y;
  const kx = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0), ky = (keys.ArrowDown || keys.KeyS ? 1 : 0) - (keys.ArrowUp || keys.KeyW ? 1 : 0);
  if (kx || ky) { const l = hypot(kx, ky); ix = kx / l; iy = ky / l; }
  const m = hypot(ix, iy);
  P.moving = m > 0.1 && started && !popOpen;
  if (P.moving) {
    const sp = P.spd * min(1, m);
    P.x += ix / max(1, m) * sp * dt; P.y += iy / max(1, m) * sp * dt; P.walk += dt * 11;
    if (abs(ix) > 0.15) P.face = ix > 0 ? 1 : -1;
    collide(P, 15);
  } else P.walk = 0;

  harvestT -= dt; dropT -= dt;
  const cap = CAP[save.cap];
  // сбор урожая
  producers.forEach((pr, i) => {
    if (!save.prod[i]) return;
    for (const s of pr.spots) {
      if (!s.ready) { s.t -= dt; if (s.t <= 0) s.ready = true; continue; }
      if (harvestT <= 0 && P.stack.length < cap && dist(P.x, P.y, s.x, s.y) < 48) {
        s.ready = false; s.t = PRODUCTS[i].regrow; harvestT = 0.09;
        P.stack.push(i); fly(i, s.x, s.y - 20, P, P.stack.length - 1); sfx.pick();
      }
    }
  });
  if (P.stack.length >= cap && time % 1 < dt) floatText(P.x, P.y - 70, "MAX", "#fff");
  // выкладка на полки
  shelves.forEach((sh, i) => {
    if (!save.prod[i]) return;
    if (sh.pop > 0) sh.pop = max(0, sh.pop - dt * 2);
    if (dropT <= 0 && sh.n < SHELF_CAP && abs(P.x - sh.x) < 78 && abs(P.y - sh.y) < 62) {
      const k = P.stack.lastIndexOf(i);
      if (k >= 0) { P.stack.splice(k, 1); sh.n++; dropT = 0.08; flyTo(i, P.x, P.y - 40 - k * 9, sh.x + ((sh.n - 1) % 4 - 1.5) * 22, sh.y - 14 - floor((sh.n - 1) / 4) * 10); sfx.drop(); }
    }
  });
  // деньги со стойки
  if (save.pile > 0 && dist(P.x, P.y, PILE.x, PILE.y) < 58) {
    const amt = save.pile; save.pile = 0; addMoney(amt);
    const n = min(10, ceil(amt / 6));
    for (let k = 0; k < n; k++) flyers.push({ type: "bill", x: PILE.x, y: PILE.y - 10 - k * 3, tx: P, t: -k * 0.04, d: 0.35 });
    sfx.cash();
  }
  // площадки покупки
  const on = pads.find(p => p.vis() && abs(P.x - p.x) < PAD * (p.w || 1) && abs(P.y - p.y) < PAD * (p.w || 1));
  if (on !== padOn) { padOn = on; padHold = 0; }
  if (on && save.money > 0 && !popOpen) {
    padHold += dt;
    if (padHold > 0.35) {
      const cost = padCost(on), paid = save.paid[on.id] || 0;
      const pay = min(save.money, max(cost * 0.9, 25) * dt, cost - paid);
      save.money -= pay; save.paid[on.id] = paid + pay; updMoney();
      if (time % 0.08 < dt) { sfx.pay(); flyers.push({ type: "bill", x: P.x, y: P.y - 30, tx: { x: on.x, y: on.y }, t: 0, d: 0.25 }); }
      if (save.paid[on.id] >= cost - 1e-6) {
        delete save.paid[on.id]; on.buy(); save.bought++; padOn = null; sfx.buy(); Kit.vib(30);
        burst(on.x, on.y, 26); persist(); updLevel(true);
      }
    }
  }
  // касса
  const atReg = dist(P.x, P.y, REG.x, REG.y) < 44;
  const front = queue[0];
  if (front && front.st === "pay" && (atReg || cashier)) {
    serveT += dt;
    if (serveT >= (atReg ? 0.4 : 0.75)) { serveT = 0; serve(front); }
  } else serveT = 0;
  // покупатели
  spawnT -= dt;
  const nu = unlockedList().length, maxC = min(11, 3 + nu * 2);
  if (spawnT <= 0 && started) { spawnT = max(2, 5.2 - nu * 0.6) * (0.7 + rnd() * 0.6); if (customers.length < maxC) spawnCustomer(); }
  for (const c of customers) stepCustomer(c, dt);
  customers = customers.filter(c => !c.gone);
  // помощники
  for (const h of hands) stepHand(h, dt);
  if (cashier) { cashier.walk = 0; const d = dist(cashier.x, cashier.y, REG.x, REG.y); if (d > 2) { cashier.x += (REG.x - cashier.x) * min(1, dt * 3); cashier.y += (REG.y - cashier.y) * min(1, dt * 3); cashier.walk += dt * 10; } }
  // эффекты
  for (const f of flyers) f.t += dt;
  flyers = flyers.filter(f => f.t < f.d);
  for (const p of fx) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 300 * dt; p.life -= dt * 1.4; }
  fx = fx.filter(p => p.life > 0);
  for (const f of floats) { f.y -= dt * 40; f.life -= dt; }
  floats = floats.filter(f => f.life > 0);
  if (boostT > 0) { boostT -= dt; if (boostT <= 0) boostCd = 90; }
  if (boostCd > 0) boostCd -= dt;
  tutorial();
  saveT += dt; if (saveT > 5 && started && !prewarm) { saveT = 0; persist(); }
}
function stepCustomer(c, dt) {
  c.t += dt;
  const arrived = moveAlong(c, c.spd, dt);
  if (c.st === "enter" && arrived) nextWant(c);
  else if (c.st === "toShelf" && arrived) { c.st = "take"; c.wait = 0; c.tt = 0; }
  else if (c.st === "take") {
    const w = c.wants[c.wi], sh = shelves[w.i];
    c.wait += dt; c.tt -= dt;
    if (sh.n > 0 && c.tt <= 0) { sh.n--; w.n--; c.stack.push(w.i); c.tt = 0.35; flyTo(w.i, sh.x + c.ox * 0.3, sh.y - 14, c.x, c.y - 44); c.wait = 0; }
    if (w.n <= 0) { c.wi++; nextWant(c); }
    else if (c.wait > 28) { c.wi = c.wants.length; floatText(c.x, c.y - 70, "Too slow!", "#ff5a5a"); joinQueue(c); }
  } else if (c.st === "queue") {
    const k = queue.indexOf(c), q = qPos(k);
    const last = c.path[c.path.length - 1];
    if (last) { last.x = q.x; last.y = q.y; } else if (abs(c.x - q.x) > 1) c.path = [{ x: q.x, y: q.y }];
    if (arrived && k === 0 && abs(c.x - q.x) < 2) c.st = "pay";
  } else if (c.st === "leave" && arrived) c.gone = true;
}
function serve(c) {
  queue.shift();
  let sum = 0; for (const i of c.stack) sum += PRODUCTS[i].price;
  if (boostT > 0) sum *= 2;
  save.pile += sum; save.sold++; c.stack = [];
  floatText(c.x, c.y - 70, "+$" + sum, "#2fa84f"); sfx.cash(); leave(c, false);
  for (let k = 0; k < 4; k++) flyers.push({ type: "bill", x: c.x, y: c.y - 30, tx: { x: PILE.x, y: PILE.y }, t: -k * 0.05, d: 0.3 });
}
function stepHand(h, dt) {
  const p = PRODUCTS[h.i], pr = producers[h.i], sh = shelves[h.i], cap = 4;
  const arrived = moveAlong(h, 125, dt);
  if (!arrived) return;
  h.t -= dt;
  if (h.st === "harvest") {
    // идём к ближайшему созревшему
    const ready = pr.spots.filter(s => s.ready);
    if (h.stack.length >= cap || (h.stack.length && !ready.length)) { goShelf(h); return; }
    const near = ready.find(s => dist(h.x, h.y, s.x, s.y) < 30);
    if (near && h.t <= 0) { near.ready = false; near.t = p.regrow; h.stack.push(h.i); h.t = 0.25; return; }
    if (!near && ready.length) { const s = ready.reduce((a, b) => dist(h.x, h.y, a.x, a.y) < dist(h.x, h.y, b.x, b.y) ? a : b); h.path = [{ x: s.x, y: s.y + 14 }]; }
  } else if (h.st === "deliver") {
    if (h.stack.length && sh.n < SHELF_CAP) { if (h.t <= 0) { h.stack.pop(); sh.n++; h.t = 0.18; } }
    else if (!h.stack.length) goFarm(h);
  }
}
function goShelf(h) {
  const sh = shelves[h.i], s = standOf(sh);
  h.st = "deliver";
  h.path = [{ x: 500, y: 470 }, { x: 500, y: 560 }, { x: 500, y: AISLE }, { x: s.x + 22, y: AISLE }, { x: s.x + 22, y: s.y }];
}
function goFarm(h) {
  const p = PRODUCTS[h.i];
  h.st = "harvest";
  h.path = [{ x: h.x, y: AISLE }, { x: 500, y: AISLE }, { x: 500, y: 560 }, { x: 500, y: 470 }, { x: p.px, y: p.py + 60 }];
}
function collide(e, r) {
  e.x = clamp(e.x, WORLD.x0, WORLD.x1); e.y = clamp(e.y, WORLD.y0, WORLD.y1);
  const rects = [[80, 492, 400, 508], [600, 492, 920, 508], [180, 1062, 340, 1098]];
  shelves.forEach((s, i) => save.prod[i] && rects.push([s.x - 62, s.y - 20, s.x + 62, s.y + 14]));
  for (const [x0, y0, x1, y1] of rects) {
    const cx = clamp(e.x, x0, x1), cy = clamp(e.y, y0, y1), dx = e.x - cx, dy = e.y - cy, d = hypot(dx, dy);
    if (d < r) {
      if (d > 0.001) { e.x = cx + dx / d * r; e.y = cy + dy / d * r; }
      else { const opts = [[e.x - x0 + r, -1, 0], [x1 - e.x + r, 1, 0], [e.y - y0 + r, 0, -1], [y1 - e.y + r, 0, 1]].sort((a, b) => a[0] - b[0])[0]; e.x += opts[1] * opts[0]; e.y += opts[2] * opts[0]; }
    }
  }
}

// ---------------------------------------------------------------- деньги и уровни
let shown = 0;
function addMoney(v) { save.money += v; save.earned += v; updMoney(true); }
function updMoney(b) {
  const v = floor(save.money);
  if (v !== shown) { shown = v; $("money").textContent = v >= 10000 ? (v / 1000).toFixed(1) + "k" : v; if (b) { const e = $("cash"); e.classList.remove("bump"); void e.offsetWidth; e.classList.add("bump"); } }
}
const PER_LVL = 3;
function updLevel(up) {
  const lv = floor(save.bought / PER_LVL) + 1, fr = (save.bought % PER_LVL) / PER_LVL;
  $("lvlT").textContent = save.bought >= TOTAL_PADS ? "Shop complete!" : "Shop level " + lv;
  $("lvlB").style.width = (save.bought >= TOTAL_PADS ? 100 : fr * 100) + "%";
  if (up && save.bought % PER_LVL === 0) {
    const bonus = 25 * lv * lv;
    popup("Shop level " + lv + "!", "Your farm shop is growing. Here is a bonus!", bonus, v => addMoney(v), true);
  }
}
function persist() { save.shelf = shelves.map(s => s.n); save.lastT = Date.now(); Kit.store(KEY, save); }

// ---------------------------------------------------------------- окно с наградой
let popCb = null, popAmt = 0;
function popup(title, text, amt, cb, inter) {
  popOpen = true; popCb = cb; popAmt = amt; popInter = !!inter;
  $("pTitle").textContent = title; $("pText").textContent = text; $("pPrize").textContent = "$" + amt;
  $("pAd").hidden = !Kit.canReward(); $("pAd").textContent = "▶ Collect $" + amt * 3; $("pOk").textContent = "Collect $" + amt;
  $("pop").hidden = false; Kit.setPlaying(false); inp.x = inp.y = 0; joy.on = false;
}
let popInter = false;
function closePop(mult) {
  $("pop").hidden = true; popOpen = false;
  if (popCb) popCb(popAmt * mult); popCb = null; sfx.cash();
  Kit.store(KEY, save); if (started) Kit.setPlaying(true);
}
$("pOk").onclick = () => { const it = popInter; closePop(1); if (it) Kit.interstitial(); };
$("pAd").onclick = () => Kit.rewarded(ok => { if (ok && popOpen) closePop(3); });

// ---------------------------------------------------------------- обучение
const TUT = [
  { t: "Pick apples from the trees", at: () => ({ x: PRODUCTS[0].px, y: PRODUCTS[0].py }), done: () => P.stack.includes(0) || shelves[0].n > 0 },
  { t: "Put apples on the shelf", at: () => shelves[0], done: () => shelves[0].n > 0 },
  { t: "Stand at the register to serve", at: () => REG, done: () => save.sold > 0 },
  { t: "Collect your cash", at: () => PILE, done: () => save.pile === 0 && save.sold > 0 },
  { t: "Unlock Corn: stand on the green square", at: () => ({ x: PRODUCTS[1].px, y: PRODUCTS[1].py }), done: () => save.prod[1] },
];
function tutorial() {
  while (save.tut < TUT.length && TUT[save.tut].done()) save.tut++;
  const el = $("goal");
  if (save.tut < TUT.length && started) { if (el.textContent !== TUT[save.tut].t) el.textContent = TUT[save.tut].t; el.hidden = false; }
  else el.hidden = true;
}

// ---------------------------------------------------------------- эффекты
function fly(i, x, y, target, k) { flyers.push({ type: "item", i, x, y, tx: target, k, t: 0, d: 0.22 }); }
function flyTo(i, x, y, tx, ty) { flyers.push({ type: "item", i, x, y, tx: { x: tx, y: ty, abs: true }, t: 0, d: 0.2 }); }
function burst(x, y, n) { const cols = ["#ffd166", "#06d6a0", "#ef476f", "#118ab2", "#fff"]; for (let k = 0; k < n; k++) { const a = rnd() * TAU, v = 120 + rnd() * 220; fx.push({ x, y, vx: cos(a) * v, vy: sin(a) * v - 200, life: 1, col: cols[k % 5], r: 4 + rnd() * 4 }); } }
function floatText(x, y, s, col) { floats.push({ x, y, s, col, life: 1.1 }); }
const toastEl = $("toast"); let toastT = 0;
function toast(s) { toastEl.textContent = s; toastEl.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove("on"), 2400); }

// ---------------------------------------------------------------- рисование
function resize() { dpr = min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = round(W * dpr); cv.height = round(H * dpr); }
window.addEventListener("resize", resize);
function rr(c, x, y, w, h, r) { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); }
function ell(c, x, y, rx, ry, col) { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, TAU); c.fill(); }

function drawItem(c, i, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s);
  if (i === 0) { ell(c, 0, 0, 9, 8.5, "#e63946"); ell(c, -3, -3, 3, 2.4, "rgba(255,255,255,.45)"); c.fillStyle = "#6b3e26"; c.fillRect(-1, -12, 2, 5); ell(c, 4, -10, 4, 2, "#43a047"); }
  else if (i === 1) { ell(c, 0, 0, 6, 11, "#ffd23f"); c.fillStyle = "rgba(200,140,0,.35)"; for (let k = -2; k <= 2; k++) c.fillRect(-5, k * 4 - 1, 10, 1.2); c.fillStyle = "#5cb85c"; c.beginPath(); c.moveTo(-7, 2); c.quadraticCurveTo(-8, 12, 0, 13); c.quadraticCurveTo(-3, 6, -7, 2); c.fill(); c.beginPath(); c.moveTo(7, 2); c.quadraticCurveTo(8, 12, 0, 13); c.quadraticCurveTo(3, 6, 7, 2); c.fill(); }
  else if (i === 2) { ell(c, 0, 0, 7.5, 9.5, "#fff8ec"); c.strokeStyle = "#e7d8bf"; c.lineWidth = 1.2; c.stroke(); ell(c, -2.5, -3, 2.2, 3, "rgba(255,255,255,.9)"); }
  else if (i === 3) { rr(c, -6.5, -6, 13, 17, 3); c.fillStyle = "#fff"; c.fill(); c.strokeStyle = "#cfd8e3"; c.lineWidth = 1.2; c.stroke(); c.fillStyle = "#4aa3ff"; c.fillRect(-6.5, 1, 13, 5); rr(c, -3.5, -12, 7, 7, 1.5); c.fillStyle = "#fff"; c.fill(); c.stroke(); c.fillStyle = "#2f80ff"; c.fillRect(-4, -14, 8, 3); }
  else { ell(c, 0, 1, 11, 9, "#fb8500"); c.strokeStyle = "rgba(160,70,0,.45)"; c.lineWidth = 1.5; for (const k of [-5, 0, 5]) { c.beginPath(); c.ellipse(k, 1, 3.2, 8.5, 0, 0, TAU); c.stroke(); } c.fillStyle = "#5d8a2e"; c.fillRect(-1.5, -11, 3, 5); }
  c.restore();
}
function drawPerson(c, x, y, o) {
  const b = o.walk ? abs(sin(o.walk)) * 3 : 0, sw = o.walk ? sin(o.walk) * 4 : 0;
  ell(c, x, y + 2, 15, 6, "rgba(0,0,0,.2)");
  // ноги
  c.fillStyle = "#3b3f4a"; rr(c, x - 8, y - 12 + (sw > 0 ? -2 : 0), 6, 12, 3); c.fill(); rr(c, x + 2, y - 12 + (sw < 0 ? -2 : 0), 6, 12, 3); c.fill();
  // тело
  rr(c, x - 12, y - 34 - b, 24, 26, 10); c.fillStyle = o.shirt; c.fill();
  if (o.apron) { rr(c, x - 8, y - 28 - b, 16, 20, 5); c.fillStyle = o.apron; c.fill(); }
  // руки
  const hold = o.stack && o.stack.length;
  c.fillStyle = o.skin;
  if (hold) { ell(c, x - 12, y - 30 - b, 4, 4, o.skin); ell(c, x + 12, y - 30 - b, 4, 4, o.skin); }
  else { ell(c, x - 13, y - 20 - b + sw * 0.5, 4, 4.5, o.skin); ell(c, x + 13, y - 20 - b - sw * 0.5, 4, 4.5, o.skin); }
  // голова
  const hy = y - 46 - b;
  ell(c, x, hy, 12, 12, o.skin);
  c.fillStyle = o.hair; c.beginPath(); c.arc(x, hy - 2, 12.5, PI * 1.05, PI * 1.95); c.fill();
  if (o.hat === "straw") { ell(c, x, hy - 9, 19, 5, "#e9c46a"); ell(c, x, hy - 12, 10, 6, "#f4d58d"); c.fillStyle = "#c0392b"; c.fillRect(x - 10, hy - 11, 20, 2.5); }
  else if (o.hat === "cap") { ell(c, x, hy - 9, 12, 6, o.capCol); ell(c, x + o.face * 10, hy - 7, 8, 3, o.capCol); }
  c.fillStyle = "#1d2433"; ell(c, x + o.face * 4 - 3, hy + 1, 1.8, 2.2, "#1d2433"); ell(c, x + o.face * 4 + 3, hy + 1, 1.8, 2.2, "#1d2433");
  if (o.mood > 0) { c.strokeStyle = "#1d2433"; c.lineWidth = 1.5; c.beginPath(); c.arc(x + o.face * 4, hy + 5, 3, 0.2, PI - 0.2); c.stroke(); }
  if (o.mood < 0) { c.strokeStyle = "#1d2433"; c.lineWidth = 1.5; c.beginPath(); c.arc(x + o.face * 4, hy + 9, 3, PI + 0.3, TAU - 0.3); c.stroke(); }
  // стопка в руках
  if (hold) for (let k = 0; k < o.stack.length; k++) drawItem(c, o.stack[k], x, y - 40 - b - k * 9 - 8, 0.95);
}
function drawShelf(c, s, i) {
  const k = s.pop > 0 ? 1 + sin(s.pop * PI) * 0.15 : 1;
  c.save(); c.translate(s.x, s.y); c.scale(k, k);
  ell(c, 0, 16, 66, 10, "rgba(0,0,0,.15)");
  rr(c, -62, -22, 124, 36, 8); c.fillStyle = "#b07a4a"; c.fill();
  rr(c, -62, -22, 124, 10, 6); c.fillStyle = "#c99263"; c.fill();
  c.fillStyle = "#8a5a33"; c.fillRect(-62, 6, 124, 4);
  // ценник
  rr(c, -22, 4, 44, 14, 4); c.fillStyle = "#fff"; c.fill();
  c.fillStyle = "#2fa84f"; c.font = "800 11px Manrope, system-ui"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("$" + PRODUCTS[i].price, 0, 11.5);
  for (let n = 0; n < s.n; n++) drawItem(c, i, ((n % 4) - 1.5) * 24, -14 - floor(n / 4) * 10, 1);
  if (!s.n) { c.globalAlpha = 0.35; drawItem(c, i, 0, -14, 1); c.globalAlpha = 1; }
  c.restore();
}
function drawProducer(c, i, list) {
  const p = PRODUCTS[i], pr = producers[i];
  if (i === 0) {
    // три дерева: ствол и крона
    for (let t = 0; t < 3; t++) {
      const [tx, ty] = pr.spots[t * 2].tree;
      list.push({ y: ty, f: () => {
        ell(c, tx, ty + 4, 40, 12, "rgba(0,0,0,.18)");
        c.fillStyle = "#7a4b2a"; rr(c, tx - 6, ty - 30, 12, 34, 4); c.fill();
        ell(c, tx, ty - 50, 42, 36, "#3f9b3a"); ell(c, tx - 14, ty - 60, 22, 18, "#52b148"); ell(c, tx + 16, ty - 44, 18, 15, "#4aa841");
        for (const s of [pr.spots[t * 2], pr.spots[t * 2 + 1]]) if (s.ready) drawItem(c, 0, s.x, ty - 44 + (s.x < tx ? -8 : 6), 1.05);
      } });
    }
  } else if (i === 1 || i === 4) {
    for (const s of pr.spots) list.push({ y: s.y, f: () => {
      ell(c, s.x, s.y + 2, 24, 10, "#8d6239");
      if (i === 1) {
        c.strokeStyle = "#5cb85c"; c.lineWidth = 4; c.lineCap = "round";
        const h = s.ready ? 46 : 46 * (1 - s.t / p.regrow) * 0.8 + 8;
        c.beginPath(); c.moveTo(s.x, s.y); c.lineTo(s.x, s.y - h); c.stroke();
        c.beginPath(); c.moveTo(s.x, s.y - h * 0.4); c.quadraticCurveTo(s.x - 14, s.y - h * 0.6, s.x - 18, s.y - h * 0.3); c.stroke();
        c.beginPath(); c.moveTo(s.x, s.y - h * 0.6); c.quadraticCurveTo(s.x + 14, s.y - h * 0.8, s.x + 18, s.y - h * 0.5); c.stroke();
        if (s.ready) drawItem(c, 1, s.x + 5, s.y - h * 0.7, 1);
      } else {
        c.strokeStyle = "#5d8a2e"; c.lineWidth = 3; c.beginPath(); c.moveTo(s.x - 18, s.y - 2); c.quadraticCurveTo(s.x, s.y - 14, s.x + 18, s.y - 2); c.stroke();
        ell(c, s.x - 14, s.y - 8, 8, 5, "#6ab04c");
        const k = s.ready ? 1.35 : 0.4 + 0.9 * (1 - s.t / p.regrow);
        drawItem(c, 4, s.x, s.y - 8, k);
      }
    } });
  } else if (i === 2) {
    list.push({ y: p.py - 20, f: () => {
      const x = p.px, y = p.py - 30;
      ell(c, x, y + 12, 70, 12, "rgba(0,0,0,.15)");
      c.fillStyle = "#c0392b"; rr(c, x - 55, y - 40, 110, 50, 6); c.fill();
      c.fillStyle = "#8e2a20"; c.beginPath(); c.moveTo(x - 64, y - 38); c.lineTo(x, y - 72); c.lineTo(x + 64, y - 38); c.closePath(); c.fill();
      c.fillStyle = "#4a2a1a"; rr(c, x - 12, y - 18, 24, 28, 10); c.fill();
      c.fillStyle = "#fff"; c.fillRect(x - 55, y - 40, 110, 4);
    } });
    for (const s of pr.spots) list.push({ y: s.y, f: () => {
      ell(c, s.x, s.y, 17, 9, "#d9a75f"); ell(c, s.x, s.y - 1, 11, 5, "#a9773a");
      if (s.ready) drawItem(c, 2, s.x, s.y - 6, 0.95);
    } });
    // курицы
    for (let k = 0; k < 3; k++) { const a = time * 0.7 + k * 2.1, x = p.px + cos(a) * 70, y = p.py + 10 + sin(a * 1.3) * 22; list.push({ y, f: () => drawHen(c, x, y, cos(a) > 0 ? -1 : 1) }); }
  } else if (i === 3) {
    for (const s of pr.spots) list.push({ y: s.y, f: () => {
      const x = s.x, y = s.y - 6, bob = sin(time * 2 + x) * 1.5;
      ell(c, x, y + 8, 34, 9, "rgba(0,0,0,.18)");
      rr(c, x - 30, y - 30, 60, 32, 14); c.fillStyle = "#fff"; c.fill();
      ell(c, x - 10, y - 20, 9, 7, "#2b2b2b"); ell(c, x + 14, y - 10, 7, 6, "#2b2b2b");
      c.fillStyle = "#e8e8e8"; c.fillRect(x - 24, y, 6, 10); c.fillRect(x + 18, y, 6, 10);
      ell(c, x + 34, y - 26 + bob, 13, 12, "#fff"); ell(c, x + 40, y - 21 + bob, 7, 5, "#f4b6c2");
      ell(c, x + 30, y - 36 + bob, 4, 3, "#2b2b2b");
      if (s.ready) drawItem(c, 3, x - 40, y - 2, 1.05);
    } });
  }
}
function drawHen(c, x, y, f) {
  ell(c, x, y + 2, 9, 3, "rgba(0,0,0,.15)"); ell(c, x, y - 7, 9, 7.5, "#fff"); ell(c, x + f * 7, y - 14, 5, 5, "#fff");
  c.fillStyle = "#e63946"; c.fillRect(x + f * 6 - 1.5, y - 21, 3, 4); c.fillStyle = "#ffb703"; c.beginPath(); c.moveTo(x + f * 11, y - 15); c.lineTo(x + f * 15, y - 13); c.lineTo(x + f * 11, y - 12); c.fill();
}
function drawPad(c, p) {
  const cost = padCost(p), paid = p.id in save.paid ? save.paid[p.id] : 0, fr = clamp(paid / cost, 0, 1);
  const s = PAD * (p.w || 1) * 0.92, on = padOn === p;
  c.save(); c.translate(p.x, p.y);
  if (on) c.scale(1.05, 1.05);
  rr(c, -s, -s, s * 2, s * 2, 12); c.fillStyle = "rgba(34,165,91,.28)"; c.fill();
  if (fr > 0) { c.save(); rr(c, -s, -s, s * 2, s * 2, 12); c.clip(); c.fillStyle = "rgba(34,165,91,.75)"; c.fillRect(-s, s - fr * s * 2, s * 2, fr * s * 2); c.restore(); }
  c.setLineDash([10, 7]); c.lineDashOffset = -time * 20; c.strokeStyle = "#fff"; c.lineWidth = 3; rr(c, -s, -s, s * 2, s * 2, 12); c.stroke(); c.setLineDash([]);
  // значок
  const ic = p.icon;
  if (PRODUCTS.some(q => q.id === ic)) drawItem(c, PRODUCTS.findIndex(q => q.id === ic), 0, -6, 1.7);
  else if (ic === "hand") { drawPerson(c, -6, 14, { shirt: "#3a86ff", skin: "#f1c27d", hair: "#6b3e26", hat: "straw", face: 1 }); drawItem(c, PRODUCTS.findIndex(q => q.id === p.sub), 14, -10, 0.9); }
  else if (ic === "cashier") drawPerson(c, 0, 14, { shirt: "#22a55b", apron: "#fff", skin: "#e8b48a", hair: "#2b2118", face: 1 });
  else if (ic === "cap") { c.fillStyle = "#b07a4a"; rr(c, -16, -12, 32, 20, 6); c.fill(); c.strokeStyle = "#8a5a33"; c.lineWidth = 3; c.beginPath(); c.arc(0, -12, 13, PI, TAU); c.stroke(); drawItem(c, 0, -7, -14, 0.8); drawItem(c, 1, 6, -14, 0.8); }
  else if (ic === "spd") { c.fillStyle = "#ef476f"; rr(c, -16, -10, 30, 14, 7); c.fill(); c.fillStyle = "#fff"; c.fillRect(-16, 2, 32, 4); c.strokeStyle = "#fff"; c.lineWidth = 2.5; for (const k of [0, 6, 12]) { c.beginPath(); c.moveTo(-28 + k * 0, -8 + k); c.lineTo(-20, -8 + k); c.stroke(); } }
  c.restore();
  // подписи
  c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round";
  c.font = "700 15px Unbounded, system-ui"; c.lineWidth = 5; c.strokeStyle = "rgba(20,40,20,.55)";
  const left = "$" + fmt(ceil(cost - paid));
  c.strokeText(left, p.x, p.y + s + 14); c.fillStyle = save.money >= cost - paid ? "#fff" : "#ffd6d6"; c.fillText(left, p.x, p.y + s + 14);
  c.font = "800 13px Manrope, system-ui"; c.strokeText(p.label, p.x, p.y - s - 12); c.fillStyle = "#fff"; c.fillText(p.label, p.x, p.y - s - 12);
}
const fmt = v => v >= 10000 ? (v / 1000).toFixed(1) + "k" : String(v);

function render() {
  const c = g;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const s = W < H ? min(W / 520, H / 820) * 1.02 : min(H / 700, W / 1000) * 1.05;
  const tx = started ? clamp(P.x, -100, 1100) : 500, ty = started ? P.y - 20 : 860;
  cam.x += (tx - cam.x) * 0.12; cam.y += (ty - cam.y) * 0.12;
  const ox = W / 2 - cam.x * s, oy = H / 2 - cam.y * s;
  c.fillStyle = "#6fb84f"; c.fillRect(0, 0, W, H);
  c.save(); c.translate(ox, oy); c.scale(s, s);
  const x0 = -ox / s - 40, x1 = (W - ox) / s + 40, y0 = -oy / s - 40, y1 = (H - oy) / s + 40;
  // трава в клетку
  c.fillStyle = "#67b048"; const T = 100;
  for (let gx = floor(x0 / T) * T; gx < x1; gx += T) for (let gy = floor(y0 / T) * T; gy < y1; gy += T) if (((gx + gy) / T & 1) === 0) c.fillRect(gx, gy, T, T);
  // дорога и тротуар
  c.fillStyle = "#d9d4c7"; c.fillRect(x0, 1240, x1 - x0, 46); c.fillStyle = "#5b6170"; c.fillRect(x0, 1286, x1 - x0, 120);
  c.strokeStyle = "#f2f2f2"; c.lineWidth = 4; c.setLineDash([30, 26]); c.beginPath(); c.moveTo(x0, 1346); c.lineTo(x1, 1346); c.stroke(); c.setLineDash([]);
  // грядки фермы (земля под участками)
  PRODUCTS.forEach((p, i) => {
    c.globalAlpha = save.prod[i] ? 1 : 0.35;
    rr(c, p.px - 120, p.py - 80, 240, 165, 26); c.fillStyle = i === 2 ? "#c9b27a" : i === 3 ? "#7fc25e" : "#a97b4f"; c.fill();
    if (i === 3) { c.strokeStyle = "#8a5a33"; c.lineWidth = 5; c.stroke(); }
    c.globalAlpha = 1;
  });
  // забор вокруг фермы
  c.strokeStyle = "#a0703f"; c.lineWidth = 6;
  c.strokeRect(70, -340, 860, 840);
  c.fillStyle = "#8a5a33"; for (let x = 70; x <= 930; x += 43) { c.fillRect(x - 4, -350, 8, 20); c.fillRect(x - 4, 490, 8, 20); }
  // пол магазина
  c.fillStyle = "#f3e9d7"; c.fillRect(80, 500, 840, 712);
  c.fillStyle = "#ebdfc8"; for (let gx = 80; gx < 920; gx += 60) for (let gy = 500; gy < 1212; gy += 60) if (((gx - 80) / 60 + (gy - 500) / 60) % 2 === 0) c.fillRect(gx, gy, 60, 60);
  // стены
  c.fillStyle = "#c46a3a";
  c.fillRect(64, 484, 336, 24); c.fillRect(600, 484, 336, 24); c.fillRect(64, 484, 16, 744); c.fillRect(920, 484, 16, 744);
  c.fillRect(64, 1212, 356, 16); c.fillRect(580, 1212, 356, 16);
  c.fillStyle = "#e07b45"; c.fillRect(64, 484, 336, 8); c.fillRect(600, 484, 336, 8);
  // вывеска
  rr(c, 380, 1222, 240, 34, 10); c.fillStyle = "#22a55b"; c.fill();
  c.fillStyle = "#fff"; c.font = "700 16px Unbounded, system-ui"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("FARM SHOP", 500, 1240);
  // коврик у кассы
  ell(c, REG.x, REG.y, 34, 22, "rgba(34,165,91,.25)");
  // площадки
  for (const p of pads) if (p.vis()) drawPad(c, p);
  // куча денег
  // сортируемые объекты
  const list = [];
  PRODUCTS.forEach((p, i) => { if (save.prod[i]) drawProducer(c, i, list); });
  shelves.forEach((sh, i) => { if (save.prod[i]) list.push({ y: sh.y, f: () => drawShelf(c, sh, i) }); });
  list.push({ y: 1080, f: () => drawCounter(c) });
  list.push({ y: PILE.y + 8, f: () => drawPile(c) });
  for (const cu of customers) list.push({ y: cu.y, f: () => drawCustomer(c, cu) });
  for (const h of hands) list.push({ y: h.y, f: () => drawPerson(c, h.x, h.y, { shirt: "#3a86ff", skin: "#f1c27d", hair: "#6b3e26", hat: "straw", face: h.face, walk: h.path.length ? h.walk : 0, stack: h.stack }) });
  if (cashier) list.push({ y: cashier.y, f: () => drawPerson(c, cashier.x, cashier.y, { shirt: "#22a55b", apron: "#fff", skin: "#e8b48a", hair: "#2b2118", face: 1, walk: cashier.walk }) });
  list.push({ y: P.y, f: () => drawPerson(c, P.x, P.y, { shirt: "#ef476f", skin: "#f6d3b3", hair: "#6b3e26", hat: "cap", capCol: "#1d2433", face: P.face, walk: P.moving ? P.walk : 0, stack: P.stack }) });
  list.sort((a, b) => a.y - b.y);
  for (const o of list) o.f();
  // летящие предметы и купюры
  for (const f of flyers) {
    if (f.t < 0) continue;
    const k = clamp(f.t / f.d, 0, 1), e = k * (2 - k);
    let tx2, ty2;
    if (f.tx === P) { tx2 = P.x; ty2 = P.y - 48 - (f.k || 0) * 9 - 8; } else { tx2 = f.tx.x; ty2 = f.tx.y; }
    const x = f.x + (tx2 - f.x) * e, y = f.y + (ty2 - f.y) * e - sin(k * PI) * 40;
    if (f.type === "item") drawItem(c, f.i, x, y, 1); else drawBill(c, x, y);
  }
  for (const p of fx) { c.globalAlpha = clamp(p.life, 0, 1); c.fillStyle = p.col; c.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r); }
  c.globalAlpha = 1;
  // стрелка-подсказка
  if (started && save.tut < TUT.length) drawArrow(c, TUT[save.tut].at());
  // всплывающие надписи
  c.font = "700 16px Unbounded, system-ui"; c.textAlign = "center"; c.lineJoin = "round";
  for (const f of floats) { c.globalAlpha = clamp(f.life * 2, 0, 1); c.lineWidth = 5; c.strokeStyle = "rgba(0,0,0,.35)"; c.strokeText(f.s, f.x, f.y); c.fillStyle = f.col; c.fillText(f.s, f.x, f.y); }
  c.globalAlpha = 1;
  c.restore();
  // джойстик
  if (joy.on) {
    c.globalAlpha = 0.5; ell(c, joy.x, joy.y, 52, 52, "rgba(255,255,255,.35)"); c.strokeStyle = "#fff"; c.lineWidth = 3; c.beginPath(); c.arc(joy.x, joy.y, 52, 0, TAU); c.stroke();
    ell(c, joy.x + inp.x * 40, joy.y + inp.y * 40, 24, 24, "#fff"); c.globalAlpha = 1;
  }
}
function drawCounter(c) {
  ell(c, 260, 1100, 90, 12, "rgba(0,0,0,.15)");
  rr(c, 180, 1060, 160, 40, 8); c.fillStyle = "#8a5a33"; c.fill();
  rr(c, 176, 1054, 168, 14, 6); c.fillStyle = "#c99263"; c.fill();
  // кассовый аппарат
  rr(c, 232, 1032, 40, 26, 5); c.fillStyle = "#3b3f4a"; c.fill();
  rr(c, 238, 1036, 28, 9, 2); c.fillStyle = "#8fe3a8"; c.fill();
}
function drawPile(c) {
  const n = min(30, ceil(save.pile / 5));
  for (let k = 0; k < n; k++) drawBill(c, PILE.x + ((k % 3) - 1) * 16, PILE.y - floor(k / 3) * 4);
  if (save.pile > 0) { c.font = "800 13px Manrope, system-ui"; c.textAlign = "center"; c.fillStyle = "#1d5e33"; c.fillText("$" + fmt(ceil(save.pile)), PILE.x, PILE.y + 22); }
}
function drawBill(c, x, y) { c.fillStyle = "#2fa84f"; c.fillRect(x - 11, y - 6, 22, 12); c.strokeStyle = "#1f7a37"; c.lineWidth = 1.2; c.strokeRect(x - 11, y - 6, 22, 12); ell(c, x, y, 3.5, 3.5, "#bdeccb"); }
function drawCustomer(c, cu) {
  drawPerson(c, cu.x, cu.y, { shirt: cu.shirt, skin: cu.skin, hair: cu.hair, face: cu.face, walk: cu.path.length ? cu.walk : 0, stack: cu.stack, mood: cu.mood });
  // пузырь с желанием
  if (cu.st === "toShelf" || cu.st === "take" || cu.st === "enter" || ((cu.st === "queue" || cu.st === "pay") && cu.stack.length)) {
    const bx = cu.x + 18, by = cu.y - 92 - cu.stack.length * 9;
    rr(c, bx - 20, by - 16, 46, 30, 12); c.fillStyle = "#fff"; c.fill();
    c.beginPath(); c.moveTo(bx - 8, by + 12); c.lineTo(bx - 14, by + 22); c.lineTo(bx, by + 13); c.fill();
    if (cu.st === "queue" || cu.st === "pay") { c.fillStyle = "#2fa84f"; c.font = "800 18px Manrope, system-ui"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("$", bx + 3, by); }
    else { const w = cu.wants[min(cu.wi, cu.wants.length - 1)]; drawItem(c, w.i, bx - 6, by, 0.9); c.fillStyle = "#1d2433"; c.font = "800 13px Manrope, system-ui"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("×" + w.n, bx + 13, by + 1); }
    if (cu.st === "take" && cu.wait > 10) { c.fillStyle = "#ff5a5a"; c.fillRect(bx - 18, by + 16, 42 * (1 - (cu.wait - 10) / 18), 3); }
  }
}
function drawArrow(c, t) {
  if (!t) return;
  const bob = sin(time * 6) * 6, x = t.x, y = t.y - 70 + bob;
  c.fillStyle = "#ffd23f"; c.strokeStyle = "#1d2433"; c.lineWidth = 3;
  c.beginPath(); c.moveTo(x - 14, y - 20); c.lineTo(x + 14, y - 20); c.lineTo(x + 14, y); c.lineTo(x + 24, y); c.lineTo(x, y + 24); c.lineTo(x - 24, y); c.lineTo(x - 14, y); c.closePath(); c.fill(); c.stroke();
  // указатель у игрока
  const dx = t.x - P.x, dy = t.y - P.y, d = hypot(dx, dy);
  if (d > 140) {
    const a = atan2(dy, dx), px = P.x + cos(a) * 46, py = P.y - 10 + sin(a) * 30;
    c.save(); c.translate(px, py); c.rotate(a); c.globalAlpha = 0.9;
    c.beginPath(); c.moveTo(14, 0); c.lineTo(-8, -10); c.lineTo(-3, 0); c.lineTo(-8, 10); c.closePath(); c.fillStyle = "#ffd23f"; c.fill(); c.stroke();
    c.restore();
  }
}

// ---------------------------------------------------------------- ввод: джойстик в любом месте экрана
const joy = { on: false, x: 0, y: 0, id: null };
cv.addEventListener("pointerdown", e => { if (popOpen) return; Kit.audio(); joy.on = true; joy.id = e.pointerId; joy.x = e.clientX; joy.y = e.clientY; inp.x = inp.y = 0; try { cv.setPointerCapture(e.pointerId); } catch (er) { } });
cv.addEventListener("pointermove", e => {
  if (!joy.on || e.pointerId !== joy.id) return;
  let dx = e.clientX - joy.x, dy = e.clientY - joy.y; const d = hypot(dx, dy), R = 52;
  if (d > R) { joy.x += dx / d * (d - R); joy.y += dy / d * (d - R); dx = e.clientX - joy.x; dy = e.clientY - joy.y; }
  inp.x = dx / R; inp.y = dy / R; if (hypot(inp.x, inp.y) < 0.15) inp.x = inp.y = 0;
});
const endJoy = e => { if (e.pointerId === joy.id) { joy.on = false; inp.x = inp.y = 0; } };
cv.addEventListener("pointerup", endJoy); cv.addEventListener("pointercancel", endJoy);
window.addEventListener("keydown", e => { if (e.code.startsWith("Arrow") || "KeyW KeyA KeyS KeyD".includes(e.code)) { keys[e.code] = true; e.preventDefault(); Kit.audio(); } });
window.addEventListener("keyup", e => { keys[e.code] = false; });
window.addEventListener("blur", () => { keys = {}; joy.on = false; inp.x = inp.y = 0; });

// ---------------------------------------------------------------- кнопки
const ic = d => `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const SND = ic('<path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M15.5 8.5a5 5 0 010 7M18.5 5.5a9 9 0 010 13"/>'), MUTE = ic('<path d="M11 5L6 9H3v6h3l5 4V5z"/><path d="M22 9l-6 6M16 9l6 6"/>');
function updSound() { $("bSound").innerHTML = save.sound ? SND : MUTE; $("bSound").classList.toggle("off", !save.sound); }
$("bSound").onclick = () => { save.sound = !save.sound; Kit.setSound(save.sound); updSound(); Kit.store(KEY, save); sfx.click(); };
$("bStart").onclick = () => {
  Kit.audio(); sfx.click(); started = true; $("start").hidden = true; $("hud").hidden = false; Kit.setPlaying(true);
  welcomeBack();
};
$("bBoost").onclick = () => Kit.rewarded(ok => { if (ok) { boostT = 60; toast("2× cash for 60 seconds!"); sfx.buy(); } });
function hudTick() {
  const canB = Kit.canReward() && boostT <= 0 && boostCd <= 0 && save.sold >= 5 && started;
  $("bBoost").hidden = !canB;
  $("boostOn").hidden = !(boostT > 0); if (boostT > 0) $("boostOn").textContent = "2× cash " + ceil(boostT) + "s";
}
function welcomeBack() {
  if (!save.lastT || !save.cashier) return;
  const helpers = save.hands.reduce((a, h, i) => a + (h ? PRODUCTS[i].price : 0), 0);
  if (!helpers) return;
  const sec = min(3600, (Date.now() - save.lastT) / 1000);
  const amt = floor(sec * helpers * 0.02);
  if (sec < 60 || amt < 10) return;
  popup("Welcome back!", "Your helpers kept the shop running while you were away.", amt, v => addMoney(v), false);
}

// ---------------------------------------------------------------- цикл
let last = 0, acc = 0, hudAcc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000; last = now; if (dt > 0.1) dt = 0.1;
  if (!Kit.paused && !document.hidden) { acc += dt; while (acc >= 1 / 60) { step(1 / 60); acc -= 1 / 60; } }
  hudAcc += dt; if (hudAcc > 0.25) { hudAcc = 0; hudTick(); }
  render();
}
Kit.onPause = p => { if (started && !popOpen) Kit.setPlaying(!p); if (p) { keys = {}; joy.on = false; inp.x = inp.y = 0; } };
document.addEventListener("visibilitychange", () => { if (document.hidden && started) persist(); });
window.addEventListener("pagehide", () => { if (started) persist(); });
window.__shop = { get P() { return P; }, get save() { return save; }, get customers() { return customers; }, get queue() { return queue; }, get pads() { return pads; }, get shelves() { return shelves; }, get hands() { return hands; }, producers: () => producers, step, inp, PRODUCTS, drawItem, drawPerson, setStarted: v => { started = v; } };

(async () => {
  resize();
  await Kit.init();
  save = await Kit.load(KEY, save);
  Kit.setSound(save.sound); updSound();
  buildWorld(); updMoney(); updLevel(false);
  // покупатели уже в магазине для живого фона
  prewarm = true; for (let k = 0; k < 600; k++) { started = true; step(1 / 60); } prewarm = false;
  started = false; P.x = 500; P.y = 1080; P.stack = []; $("goal").hidden = true;
  requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); Kit.ready(); });
})();
})();
