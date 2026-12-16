// Правила скольжения: общий код для игры и генератора уровней.
// Клетки: '.' лёд, '#' камень, 'F' вкусняшка, 'W' вода, 'H' мёд (останавливает), '^>v<' стрелки, 'O' портал (пара)
export const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];          // вверх, вправо, вниз, влево
const ARROW = { "^": 0, ">": 1, "v": 2, "<": 3 };
export function parse(rows) {
  const h = rows.length, w = rows[0].length, cells = [], fruits = [], portals = [];
  let start = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let c = rows[y][x]; const i = y * w + x;
    if (c === "S") { start = i; c = "."; }
    if (c === "F") { fruits.push(i); c = "."; }
    if (c === "O") portals.push(i);
    cells.push(c);
  }
  const pair = {}; if (portals.length === 2) { pair[portals[0]] = portals[1]; pair[portals[1]] = portals[0]; }
  return { w, h, cells, fruits, start, pair };
}
// один ход: возвращает {pos, mask, path:[клетки], dead, fruitsHit:[индексы]} или null, если ход ничего не меняет
export function slide(L, pos, mask, d) {
  const { w, h, cells, fruits, pair } = L;
  let x = pos % w, y = (pos / w) | 0, dir = d, steps = 0, m = mask;
  const path = [pos], hit = [];
  const fIdx = i => fruits.indexOf(i);
  while (steps++ < 300) {
    const nx = x + DIRS[dir][0], ny = y + DIRS[dir][1];
    if (nx < 0 || ny < 0 || nx >= w || ny >= h || cells[ny * w + nx] === "#") break;
    x = nx; y = ny; let i = y * w + x; path.push(i);
    const f = fIdx(i); if (f >= 0 && !(m >> f & 1)) { m |= 1 << f; hit.push(f); }
    const c = cells[i];
    if (c === "W") return { pos: i, mask: m, path, dead: true, hit };
    if (c === "H") break;
    if (c in ARROW) dir = ARROW[c];
    if (c === "O" && pair[i] !== undefined) {
      const j = pair[i], jx = j % w, jy = (j / w) | 0, bx = jx + DIRS[dir][0], by = jy + DIRS[dir][1];
      x = jx; y = jy; path.push(-1, j);                       // -1: телепорт
      if (bx < 0 || by < 0 || bx >= w || by >= h || cells[by * w + bx] === "#") break;
    }
  }
  if (steps >= 300) return null;
  const end = y * w + x;
  if (end === pos && m === mask) return null;
  return { pos: end, mask: m, path, dead: false, hit };
}
// поиск в ширину: минимум ходов до сбора всех вкусняшек; возвращает {moves, dirs} или null
export function solve(L, pos = L.start, mask = 0, limit = 60) {
  const full = (1 << L.fruits.length) - 1;
  if (mask === full) return { moves: 0, dirs: [] };
  const key = (p, m) => p * 64 + m, prev = new Map([[key(pos, mask), null]]);
  let q = [[pos, mask]], depth = 0;
  while (q.length && depth < limit) {
    depth++; const nq = [];
    for (const [p, m] of q) for (let d = 0; d < 4; d++) {
      const r = slide(L, p, m, d); if (!r || r.dead) continue;
      const k = key(r.pos, r.mask); if (prev.has(k)) continue;
      prev.set(k, [key(p, m), d]);
      if (r.mask === full) {
        const dirs = []; let c = k; while (prev.get(c)) { const [pk, dd] = prev.get(c); dirs.unshift(dd); c = pk; }
        return { moves: depth, dirs, states: prev.size };
      }
      nq.push([r.pos, r.mask]);
    }
    q = nq;
  }
  return null;
}
