// Генератор 99 уровней: случайные поля + проверка решателем. node tools/gen.mjs → src/levels.js
import { parse, solve, slide } from "../src/sim.mjs";
import fs from "fs";
let seed = 20261216;
const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
// мир: [первый уровень, фишки]
const WORLDS = [
  { from: 1, feat: [] }, { from: 12, feat: ["H"] }, { from: 23, feat: ["W"] }, { from: 34, feat: ["A"] },
  { from: 45, feat: ["O"] }, { from: 56, feat: ["H", "W"] }, { from: 67, feat: ["A", "O", "H"] },
  { from: 78, feat: ["W", "A", "O"] }, { from: 89, feat: ["H", "W", "A", "O"] }];
function params(n) {
  const wi = WORLDS.findLastIndex(w => n >= w.from), w = WORLDS[wi], k = (n - w.from) / 10; // 0..1 внутри мира
  const g = (n - 1) / 98;                                       // 0..1 по всей игре
  const W = Math.min(9, 5 + Math.round(g * 4 + k)), H = Math.min(12, 6 + Math.round(g * 5 + k));
  const lo = Math.min(12, Math.round(2 + g * 8 + k * 2)), hi = lo + 2 + Math.round(g * 3);
  const fruits = Math.min(6, 1 + Math.round(g * 3 + k * 1.5) + (n > 3 ? 1 : 0));
  const target = n <= 3 ? n : Math.min(16, Math.round(3 + g * 10 + k * 3));
  return { target, wi, feat: w.feat, W, H, lo: n <= 2 ? 1 : lo, hi: n <= 2 ? 2 : hi, fruits: n === 1 ? 1 : fruits, rocks: 0.12 + g * 0.08, intro: n === w.from };
}
function make(p) {
  const g = Array.from({ length: p.H }, () => Array(p.W).fill("."));
  const free = () => { for (let t = 0; t < 200; t++) { const x = ri(0, p.W - 1), y = ri(0, p.H - 1); if (g[y][x] === ".") return [x, y]; } return null; };
  const put = c => { const f = free(); if (f) g[f[1]][f[0]] = c; return f; };
  const nR = Math.round(p.W * p.H * (p.rocks + rnd() * 0.05));
  for (let i = 0; i < nR; i++) put("#");
  const fe = p.feat, cnt = c => fe.includes(c) ? ri(c === "O" ? 2 : 1, c === "O" ? 2 : 3) + (p.intro ? 0 : 0) : 0;
  for (let i = 0; i < cnt("H"); i++) put("H");
  for (let i = 0; i < cnt("W"); i++) put("W");
  for (let i = 0; i < cnt("A"); i++) put("^>v<"[ri(0, 3)]);
  if (fe.includes("O")) { put("O"); put("O"); }
  put("S"); for (let i = 0; i < p.fruits; i++) put("F");
  return g.map(r => r.join(""));
}
const levels = [];
for (let n = 1; n <= 99; n++) {
  const p = params(n); let best = null, tries = 0, found = 0;
  while (tries < 60000) {
    tries++; if (tries % 6000 === 0 && p.lo > 3) p.lo--; const rows = make(p), L = parse(rows);
    if (L.fruits.length !== p.fruits) continue;
    const s = solve(L, L.start, 0, p.target + 2);
    if (!s || Math.abs(s.moves - p.target) > 2) continue;
    // каждая фишка мира должна реально попадаться на пути решения (кроме воды — её надо избегать)
    let pos = L.start, m = 0; const touched = new Set();
    for (const d of s.dirs) { const r = slide(L, pos, m, d); for (const i of r.path) if (i >= 0) touched.add(L.cells[i]); pos = r.pos; m = r.mask; }
    const has = c => c === "A" ? [..."^>v<"].some(a => touched.has(a)) : touched.has(c);
    const feats = p.feat.filter(c => c !== "W"), got = feats.filter(has).length;
    if (feats.length && got < Math.min(feats.length, tries > 20000 ? 1 : 2)) continue;
    const c = { rows, par: s.moves, sol: s.dirs.join(""), sc: Math.abs(s.moves - p.target) * 1e6 - s.states };
    if (!best || c.sc < best.sc) best = c;
    if (++found >= 150) break;
  }
  delete best?.sc;
  if (!best) throw new Error("level " + n + " failed " + JSON.stringify(p));
  levels.push(best); process.stdout.write(`${n}:${best.par}(${p.W}x${p.H},${p.fruits}) `);
}
fs.writeFileSync(new URL("../src/levels.js", import.meta.url), "// сгенерировано tools/gen.mjs — не править руками\nexport const LEVELS = " + JSON.stringify(levels) + ";\n");
console.log("\nok");
