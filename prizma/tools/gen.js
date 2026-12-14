// Генерация 100 уровней «Призмы»: node tools/gen.js > src/levels.json
const E = require("../src/engine.js");

const lerp = (a, b, t) => Math.round(a + (b - a) * t);
const CH = [
  { name: "Отражение", n: 20, p: (i, t, r) => ({
      w: i < 3 ? 5 : lerp(5, 7, t), h: i < 3 ? 5 : lerp(5, 7, t),
      colors: Array(i >= 12 ? 2 : 1).fill(r.pick([1, 2, 4, 3, 6])),
      mirrors: [1, 1, 2][i] ?? lerp(2, 4, t), splitters: 0,
      decoys: [0, 1, 1][i] ?? lerp(1, 5, t), walls: i < 3 ? 0 : lerp(1, 5, t), maxSol: i < 5 ? 2 : 1 }) },
  { name: "Разделение", n: 20, p: (i, t, r) => ({
      w: lerp(5, 7, t), h: lerp(6, 7, t), colors: Array(i >= 14 ? 2 : 1).fill(r.pick([1, 2, 4, 3, 5, 6])),
      mirrors: i < 2 ? 1 : lerp(1, 3, t), splitters: i < 8 ? 1 : 2,
      decoys: i < 2 ? 1 : lerp(2, 5, t), walls: lerp(1, 4, t), fixed: i >= 10 && i % 3 === 0 ? 1 : 0, maxSol: i < 3 ? 2 : 1 }) },
  { name: "Смешение", n: 20, p: (i, t, r) => ({
      w: lerp(6, 7, t), h: lerp(6, 7, t),
      colors: i >= 14 ? [1, 2, 4] : r.pick([[1, 4], [1, 2], [2, 4]]), mix: true,
      mirrors: i < 2 ? 1 : lerp(2, 4, t), splitters: i >= 8 ? 1 : 0,
      decoys: i < 2 ? 1 : lerp(2, 4, t), walls: lerp(1, 4, t), fixed: i >= 6 && i % 4 === 2 ? 1 : 0, maxSol: i < 3 ? 2 : 1 }) },
  { name: "Фильтры", n: 20, p: (i, t, r) => ({
      w: lerp(6, 7, t), h: 7, colors: i >= 12 ? [7, r.pick([1, 2, 4])] : [7], filters: i < 6 ? 1 : 2,
      mix: i >= 12, mirrors: lerp(1, 3, t), splitters: i >= 4 ? 1 : 0,
      decoys: lerp(2, 5, t), walls: lerp(1, 4, t), fixed: i % 5 === 3 ? 1 : 0, maxSol: i < 3 ? 2 : 1 }) },
  { name: "Тьма", n: 20, p: (i, t, r) => ({
      w: lerp(6, 8, t), h: lerp(7, 8, t), colors: i >= 10 ? r.pick([[1, 4], [2, 4], [7]]) : [r.pick([1, 2, 4, 3, 5, 6])],
      filters: i >= 10 && i % 2 ? 1 : 0, mix: i >= 14 && i % 2 === 0,
      darks: i < 4 ? 1 : lerp(1, 3, t), mirrors: lerp(2, 4, t), splitters: i >= 6 ? 1 : 0,
      decoys: lerp(2, 5, t), walls: lerp(2, 5, t), fixed: i % 4 === 1 ? 1 : 0, maxSol: 1 }) },
];

// «интересность»: длинный путь луча, много поворотов, кристаллы
function interest(lv) {
  const L = E.prepare(lv);
  const place = new Uint8Array(lv.w * lv.h);
  for (const [i, p] of lv.sol) place[i] = p;
  const tr = E.trace(L, place, { segs: true });
  let turns = 0;
  for (const [, p] of lv.sol) turns += p;
  const len = tr.segs.length;
  const sockets = L.sockets.length;
  return len + 3 * lv.sol.length + 2 * L.targets.length + 2 * L.darks.length + sockets * 0.5 + (turns ? 0 : 0);
}

const out = [];
let seed = 1000;
const t0 = Date.now();
CH.forEach((ch, ci) => {
  for (let i = 0; i < ch.n; i++) {
    const t = ch.n > 1 ? i / (ch.n - 1) : 0;
    let best = null, bestI = -1;
    const want = i < 3 ? 3 : 10;              // из скольких кандидатов выбирать
    for (let k = 0, got = 0; k < 60 && got < want; k++) {
      seed++;
      const r = E.rng(seed * 7919);
      const P = ch.p(i, t, r);
      const lv = E.make(P, seed, 250);
      if (!lv) continue;
      got++;
      // ранние уровни — попроще и покороче, поздние — самые интересные
      const sc = interest(lv);
      const val = i < 3 ? -sc : sc;
      if (val > bestI || !best) { best = lv; bestI = val; }
    }
    if (!best) throw new Error(`не вышло: глава ${ci + 1}, уровень ${i + 1}`);
    delete best.score; delete best.nsol;
    best.ch = ci;
    out.push(best);
    process.stderr.write(`${ci + 1}.${i + 1} ${best.w}x${best.h} inv=${best.inv} (${((Date.now() - t0) / 1000).toFixed(1)}s)\n`);
  }
});
process.stdout.write(JSON.stringify({ chapters: CH.map(c => c.name), levels: out }));
