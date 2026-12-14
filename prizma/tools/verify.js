const E = require("../src/engine.js");
const { levels, chapters } = require("../src/levels.json");
let bad = 0; const stats = {};
const show = (lv) => { for (let y=0;y<lv.h;y++) console.log("   " + lv.c.slice(y*lv.w,(y+1)*lv.w).map(s=>s.padEnd(3)).join("")); };
levels.forEach((lv, k) => {
  const L = E.prepare(lv);
  const place = new Uint8Array(lv.w*lv.h); for (const [i,p] of lv.sol) place[i]=p;
  const tr = E.trace(L, place); const res = E.solve(L, 5);
  const empty = E.trace(L, new Uint8Array(lv.w*lv.h)).solved;
  if (!tr.solved || res.count < 1 || empty) { bad++; console.log("BAD", k+1, tr.solved, res.count, empty); }
  const s = stats[lv.ch] ||= { n:0, sol1:0, socks:0, targets:0, darks:0, leaves:0 };
  s.n++; s.sol1 += res.count===1; s.socks += L.sockets.length; s.targets += L.targets.length; s.darks += L.darks.length; s.leaves += res.leaves;
  if ([0,1,2,10,25,45,65,90,99].includes(k)) { console.log(`\n#${k+1} (${chapters[lv.ch]}) inv=${lv.inv} sol=${JSON.stringify(lv.sol)} решений=${res.count}`); show(lv); }
});
console.log("\nbad:", bad);
for (const [c,s] of Object.entries(stats)) console.log(chapters[c], `однозначных ${s.sol1}/${s.n}, гнёзд ~${(s.socks/s.n).toFixed(1)}, кристаллов ~${(s.targets/s.n).toFixed(1)}, тёмных ~${(s.darks/s.n).toFixed(1)}, вариантов ~${Math.round(s.leaves/s.n)}`);
