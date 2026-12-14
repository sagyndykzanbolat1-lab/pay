// Призма — движок: лучи, решатель, генератор уровней. Работает и в браузере, и в Node.
// Клетки уровня (массив строк):
//   "."  пусто            "#"  стена           "o"  гнездо (сюда игрок ставит детали)
//   "E" + цвет + направление  — лампа, напр. "E12" (цвет 1, вниз)
//   "T" + цвет  — кристалл, который надо осветить ровно этим цветом
//   "X"  тёмный кристалл: его нельзя освещать
//   "/" "\" — закреплённое зеркало,  "S/" "S\" — закреплённый делитель
//   "F" + цвет  — цветной фильтр: пропускает только эти цвета
// Цвет — маска: 1 красный, 2 зелёный, 4 синий (3 жёлтый, 5 розовый, 6 голубой, 7 белый).
// Направление: 0 вверх, 1 вправо, 2 вниз, 3 влево.
// Детали игрока: 1 "/", 2 "\", 3 делитель "/", 4 делитель "\".
(function (root) {
  const DX = [0, 1, 0, -1], DY = [-1, 0, 1, 0];
  const REFL = [null, [1, 0, 3, 2], [3, 2, 1, 0]];   // REFL[ориентация][направление]
  const EMPTY = 0, WALL = 1, EMIT = 2, TARGET = 3, DARK = 4, MIRROR = 5, SPLIT = 6, FILTER = 7, SOCKET = 8;

  function parseCell(s) {
    if (s === "." ) return { t: EMPTY };
    if (s === "#") return { t: WALL };
    if (s === "o") return { t: SOCKET };
    if (s === "X") return { t: DARK };
    if (s === "/") return { t: MIRROR, m: 1 };
    if (s === "\\") return { t: MIRROR, m: 2 };
    if (s === "S/") return { t: SPLIT, m: 1 };
    if (s === "S\\") return { t: SPLIT, m: 2 };
    if (s[0] === "E") return { t: EMIT, c: +s[1], d: +s[2] };
    if (s[0] === "T") return { t: TARGET, c: +s[1] };
    if (s[0] === "F") return { t: FILTER, c: +s[1] };
    throw new Error("bad cell " + s);
  }
  function cellStr(o) {
    switch (o.t) {
      case EMPTY: return "."; case WALL: return "#"; case SOCKET: return "o"; case DARK: return "X";
      case MIRROR: return o.m === 1 ? "/" : "\\"; case SPLIT: return o.m === 1 ? "S/" : "S\\";
      case EMIT: return "E" + o.c + o.d; case TARGET: return "T" + o.c; case FILTER: return "F" + o.c;
    }
  }

  // Подготовить уровень: { w, h, cells: [{t,..}], sockets: [индексы], targets, darks, inv: [зеркал, делителей] }
  function prepare(level) {
    const cells = level.c.map(parseCell);
    const L = { w: level.w, h: level.h, cells, inv: level.inv.slice(), sol: level.sol || [], sockets: [], targets: [], darks: [], emitters: [] };
    cells.forEach((o, i) => {
      if (o.t === SOCKET) L.sockets.push(i);
      else if (o.t === TARGET) L.targets.push(i);
      else if (o.t === DARK) L.darks.push(i);
      else if (o.t === EMIT) L.emitters.push(i);
    });
    return L;
  }

  // Пустить лучи. place: массив длины w*h с деталями игрока (0 — нет).
  // opts.segs — собрать отрезки для рисования; opts.info — данные для генератора.
  function trace(L, place, opts) {
    opts = opts || {};
    const { w, h, cells } = L, n = w * h;
    const recv = new Uint8Array(n);          // какие цвета пришли в кристалл
    const seen = new Uint8Array(n * 4);      // битовая маска цветов, уже прошедших клетку в этом направлении
    const segs = opts.segs ? [] : null;
    const info = opts.info ? { pass: new Uint8Array(n), beams: new Uint8Array(n), terms: [], entries: [] } : null;
    let darkHit = 0, loops = 0;
    const stack = [];
    for (const i of L.emitters) {
      const e = cells[i];
      stack.push([i % w, (i / w) | 0, e.d, e.c, 0]);
    }
    let guard = 0;
    while (stack.length) {
      let [x, y, d, c, dist] = stack.pop();
      for (;;) {
        if (++guard > 20000) { loops++; break; }
        const nx = x + DX[d], ny = y + DY[d];
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) {
          if (segs) segs.push([x, y, x + DX[d] * 0.5, y + DY[d] * 0.5, c, dist, dist + 0.5]);
          if (info) info.terms.push({ last: y * w + x, why: "edge", c });
          break;
        }
        const j = ny * w + nx, o = cells[j];
        const k = j * 4 + d;
        const nc = c & ~seen[k];                 // этот цвет уже шёл здесь в ту же сторону — дальше то же самое
        if (!nc) { loops++; break; }
        seen[k] |= nc; c = nc;
        if (info) info.entries.push([j, d, c]);
        if (o.t === WALL || o.t === EMIT) {
          if (segs) segs.push([x, y, x + DX[d] * 0.5, y + DY[d] * 0.5, c, dist, dist + 0.5]);
          if (info) info.terms.push({ last: y * w + x, why: o.t === WALL ? "wall" : "emit", c });
          break;
        }
        if (segs) segs.push([x, y, nx, ny, c, dist, dist + 1]);
        dist += 1;
        x = nx; y = ny;
        if (info) { info.pass[j] |= c; info.beams[j]++; }
        if (o.t === TARGET) { recv[j] |= c; if (info) info.terms.push({ last: j, why: "target", c }); break; }
        if (o.t === DARK) { darkHit++; recv[j] |= c; if (info) info.terms.push({ last: j, why: "dark", c }); break; }
        if (o.t === FILTER) { c &= o.c; if (!c) break; continue; }
        let p = 0;
        if (o.t === MIRROR) p = o.m;
        else if (o.t === SPLIT) p = o.m + 2;
        else if (o.t === SOCKET) p = place[j] || 0;
        if (p === 1 || p === 2) { d = REFL[p][d]; continue; }
        if (p === 3 || p === 4) { stack.push([x, y, REFL[p - 2][d], c, dist]); continue; }
      }
    }
    let ok = 0, wrong = 0;
    for (const i of L.targets) {
      if (recv[i] === cells[i].c) ok++;
      else if (recv[i]) wrong++;
    }
    const solved = ok === L.targets.length && darkHit === 0;
    return { recv, darkHit, ok, wrong, solved, segs, info, loops };
  }

  // Перебор расстановок. Возвращает число решений (не больше cap), первое решение и сколько вариантов проверено.
  function solve(L, cap) {
    cap = cap || 50;
    const S = L.sockets, place = new Uint8Array(L.w * L.h);
    let count = 0, leaves = 0, first = null;
    const inv = L.inv.slice();
    (function rec(k) {
      if (count >= cap) return;
      if (k === S.length) {
        leaves++;
        if (trace(L, place).solved) {
          count++;
          if (!first) first = S.map(i => [i, place[i]]).filter(p => p[1]);
        }
        return;
      }
      const i = S[k];
      place[i] = 0; rec(k + 1);
      if (inv[0] > 0) { inv[0]--; for (const p of [1, 2]) { place[i] = p; rec(k + 1); } inv[0]++; }
      if (inv[1] > 0) { inv[1]--; for (const p of [3, 4]) { place[i] = p; rec(k + 1); } inv[1]++; }
      place[i] = 0;
    })(0);
    return { count, first, leaves };
  }

  // Детерминированный генератор случайных чисел: один и тот же seed — один и тот же уровень.
  function rng(seed) {
    let a = seed >>> 0;
    const r = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    r.int = n => Math.floor(r() * n);
    r.pick = arr => arr[Math.floor(r() * arr.length)];
    r.shuffle = arr => { for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; } return arr; };
    return r;
  }
  const bits = c => (c & 1) + ((c >> 1) & 1) + ((c >> 2) & 1);

  // Сгенерировать уровень. P: { w, h, colors: [маски ламп], mirrors, splitters, walls, decoys,
  //   fixed (сколько деталей решения закрепить), filters, darks, mix (хотим смешанный кристалл), maxSol }
  function generate(P, r) {
    const { w, h } = P, n = w * h;
    const cells = Array.from({ length: n }, () => ({ t: EMPTY }));
    const xy = i => [i % w, (i / w) | 0];
    const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? null : y * w + x;
    const free = i => cells[i].t === EMPTY;
    // стены
    for (let k = 0; k < (P.walls || 0); k++) {
      const i = r.int(n);
      if (free(i)) cells[i] = { t: WALL };
    }
    // лампы
    for (const col of P.colors) {
      let placed = false;
      for (let tries = 0; tries < 60 && !placed; tries++) {
        const i = r.int(n); if (!free(i)) continue;
        const [x, y] = xy(i);
        // лампы не ставим вплотную друг к другу
        if ([0, 1, 2, 3].some(dd => { const j = at(x + DX[dd], y + DY[dd]); return j !== null && cells[j].t === EMIT; })) continue;
        const dirs = r.shuffle([0, 1, 2, 3]).filter(dd => {
          let run = 0, cx = x, cy = y;
          for (;;) { cx += DX[dd]; cy += DY[dd]; const j = at(cx, cy); if (j === null || !free(j)) break; run++; }
          return run >= 2;
        });
        if (!dirs.length) continue;
        cells[i] = { t: EMIT, c: col, d: dirs[0] }; placed = true;
      }
      if (!placed) return null;
    }
    const L = { w, h, cells, inv: [0, 0], sockets: [], targets: [], darks: [], emitters: [] };
    const reindex = () => {
      L.sockets = []; L.targets = []; L.darks = []; L.emitters = [];
      cells.forEach((o, i) => { if (o.t === SOCKET) L.sockets.push(i); else if (o.t === TARGET) L.targets.push(i); else if (o.t === DARK) L.darks.push(i); else if (o.t === EMIT) L.emitters.push(i); });
    };
    reindex();
    // детали решения: ставим их прямо на путь луча, чтобы каждая что-то меняла
    const solPieces = [];            // [индекс, деталь, направление входа]
    const kinds = r.shuffle([...Array(P.mirrors).fill("M"), ...Array(P.splitters || 0).fill("S")]);
    for (const kind of kinds) {
      const tr = trace(L, new Uint8Array(n), { info: true });
      // кандидаты: пустые клетки на пути луча, не у самой лампы
      const cand = [];
      for (const [j, d] of tr.info.entries) {
        if (!free(j) || solPieces.some(p => p[0] === j)) continue;
        const [x, y] = xy(j);
        for (const m of r.shuffle([1, 2])) {
          const nd = REFL[m][d];
          const nj = at(x + DX[nd], y + DY[nd]);
          if (nj === null || !free(nj)) continue;
          // после поворота должно быть место хотя бы на 2 клетки
          const nj2 = at(x + 2 * DX[nd], y + 2 * DY[nd]);
          if (nj2 === null || !free(nj2)) continue;
          cand.push([j, kind === "M" ? m : m + 2, d]);
          break;
        }
      }
      if (!cand.length) return null;
      const [j, p, d] = r.pick(cand);
      cells[j] = p <= 2 ? { t: MIRROR, m: p } : { t: SPLIT, m: p - 2 };
      solPieces.push([j, p, d]);
    }
    // фильтры: на путь белого или смешанного луча
    for (let k = 0; k < (P.filters || 0); k++) {
      const tr = trace(L, new Uint8Array(n), { info: true });
      const cand = tr.info.entries.filter(([j, d, c]) => free(j) && bits(c) >= 2);
      if (!cand.length) return null;
      const [j, , c] = r.pick(cand);
      const subs = [1, 2, 4, 3, 5, 6].filter(s => (s & c) === s && s !== c);
      cells[j] = { t: FILTER, c: r.pick(subs) };
    }
    // кристаллы
    let mixed = 0;
    for (let round = 0; round < 12; round++) {
      reindex();
      const tr = trace(L, new Uint8Array(n), { info: true });
      if (P.mix && !mixed) {
        const cross = [];
        for (let j = 0; j < n; j++) if (free(j) && tr.info.beams[j] >= 2 && bits(tr.info.pass[j]) >= 2) cross.push(j);
        if (cross.length) { cells[r.pick(cross)] = { t: TARGET, c: 0 }; mixed++; continue; }
      }
      const open = tr.info.terms.filter(t => t.why === "edge" || t.why === "wall" || t.why === "emit");
      if (!open.length) break;
      for (const t of open) {
        if (!free(t.last)) return null;                 // луч упирается сразу в деталь или фильтр
        cells[t.last] = { t: TARGET, c: 0 };
      }
    }
    reindex();
    {
      const tr = trace(L, new Uint8Array(n), { info: true });
      if (tr.info.terms.some(t => t.why === "edge" || t.why === "wall" || t.why === "emit")) return null;
      for (const i of L.targets) {
        if (!tr.recv[i]) cells[i] = { t: EMPTY };
        else cells[i].c = tr.recv[i];
      }
      reindex();
      if (L.targets.length < 1) return null;
      if (P.mix && !L.targets.some(i => bits(cells[i].c) >= 2)) return null;
    }
    // тёмные кристаллы — там, куда луч ушёл бы без детали
    const lit = trace(L, new Uint8Array(n), { info: true }).info.pass;
    let darks = 0;
    for (const [j, , d] of r.shuffle(solPieces.slice())) {
      if (darks >= (P.darks || 0)) break;
      const [x, y] = xy(j);
      const q = at(x + DX[d], y + DY[d]);
      if (q !== null && free(q) && !lit[q]) { cells[q] = { t: DARK }; darks++; }
    }
    if (darks < (P.darks || 0)) return null;
    // часть деталей закрепляем, остальные убираем в инвентарь, клетки становятся гнёздами
    const fixed = new Set(r.shuffle(solPieces.slice()).slice(0, Math.min(P.fixed || 0, solPieces.length - 1)).map(p => p[0]));
    const sol = [];
    const inv = [0, 0];
    for (const [j, p] of solPieces) {
      if (fixed.has(j)) continue;
      cells[j] = { t: SOCKET };
      sol.push([j, p]);
      inv[p <= 2 ? 0 : 1]++;
    }
    if (!sol.length) return null;
    // ложные гнёзда — рядом с путём луча, чтобы было над чем подумать
    const near = [];
    for (let j = 0; j < n; j++) {
      if (!free(j)) continue;
      const [x, y] = xy(j);
      const adj = lit[j] || [0, 1, 2, 3].some(dd => { const q = at(x + DX[dd], y + DY[dd]); return q !== null && lit[q]; });
      if (adj) near.push(j);
    }
    for (const j of r.shuffle(near).slice(0, P.decoys || 0)) cells[j] = { t: SOCKET };
    reindex();
    L.inv = inv;
    // проверка: без деталей не решено, решений немного
    if (trace(L, new Uint8Array(n)).solved) return null;
    const res = solve(L, (P.maxSol || 2) + 1);
    if (res.count < 1 || res.count > (P.maxSol || 2)) return null;
    const level = { w, h, c: cells.map(cellStr), inv, sol: res.count === 1 ? res.first : sol };
    level.score = +(Math.log2(Math.max(1, res.leaves) / res.count) + 0.8 * L.targets.length + 0.7 * darks
      + 0.6 * L.targets.filter(i => bits(cells[i].c) >= 2).length + 0.3 * (inv[0] + inv[1])).toFixed(2);
    level.nsol = res.count;
    return level;
  }

  // Найти уровень по параметрам: несколько попыток, берём подходящий по сложности.
  function make(P, seed, tries) {
    const r = rng(seed);
    for (let k = 0; k < (tries || 400); k++) {
      const lv = generate(P, r);
      if (lv) return lv;
    }
    return null;
  }

  const api = { prepare, trace, solve, generate, make, rng, bits, DX, DY, REFL, T: { EMPTY, WALL, EMIT, TARGET, DARK, MIRROR, SPLIT, FILTER, SOCKET } };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Engine = api;
})(this);
