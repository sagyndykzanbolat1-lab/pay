// Bunny Hop Rush — 3D-залипалка: зайчик бежит по летающим островам, прыжок точно при приземлении = распрыжка и скорость.
import * as THREE from "three";

const $ = id => document.getElementById(id);
const { sin, cos, min, max, abs, PI, random: rnd, floor, sqrt } = Math;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const YT = window.ytgame && window.ytgame.IN_PLAYABLES_ENV ? window.ytgame : null;
const COARSE = matchMedia("(pointer:coarse)").matches;

// ---------- физика ----------
const G = 32, JV = 11.5, VB = 9, VM = 30, PERFECT = 0.13, SIDE = 8;
const airTime = dy => (JV + sqrt(max(0, JV * JV - 2 * G * dy))) / G;

// ---------- сохранение ----------
const KEY = "bunny-hop-rush-v1";
const DEF = { best: 0, coins: 0, skin: 0, own: [0], music: true, sound: true, runs: 0, ver: 0 };
let save = JSON.parse(JSON.stringify(DEF));
async function loadSave() {
  if (YT) {
    try { const s = await YT.game.loadData(); if (s) Object.assign(save, JSON.parse(s)); } catch (e) { }
    try { const l = JSON.parse(localStorage.getItem(KEY)); if (l && (l.ver || 0) > (save.ver || 0)) Object.assign(save, l); } catch (e) { }
  } else save = await Kit.load(KEY, DEF);
  if (!Array.isArray(save.own)) save.own = [0];
}
let saveT = 0;
function store() {
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    if (YT) {
      save.ver = (save.ver || 0) + 1; const s = JSON.stringify(save);
      try { localStorage.setItem(KEY, s); } catch (e) { }
      try { YT.game.saveData(s).catch(() => { }); } catch (e) { }
    } else Kit.store(KEY, save);
  }, 200);
}

const SKINS = [
  { name: "Snowy", body: 0xffffff, ear: 0xffc2d8, cost: 0 }, { name: "Cocoa", body: 0xc98b5a, ear: 0xffd0b0, cost: 60 },
  { name: "Mint", body: 0x9ff0cf, ear: 0xffffff, cost: 150 }, { name: "Bubblegum", body: 0xff9cc8, ear: 0xffffff, cost: 260 },
  { name: "Sky", body: 0x8ccfff, ear: 0xffe27a, cost: 400 }, { name: "Lemon", body: 0xffe36b, ear: 0xff9f43, cost: 600 },
  { name: "Grape", body: 0xb48cff, ear: 0xffc2f0, cost: 850 }, { name: "Midnight", body: 0x3a3f6b, ear: 0x7ce7ff, cost: 1200 }];

// ---------- темы ----------
const THEMES = [
  { name: "Meadow", sky: ["#59b8ff", "#cdeeff"], fog: 0xbfe6ff, top: 0x6fdc6a, side: 0x9a6a43, rock: 0x7d5a3c },
  { name: "Candy", sky: ["#ff8cc6", "#ffe3f1"], fog: 0xffd6ea, top: 0xfff2f8, side: 0xff7eb6, rock: 0xd85a9a },
  { name: "Sunset", sky: ["#ff8a5c", "#ffe0a0"], fog: 0xffd2a0, top: 0xffcf4a, side: 0xc56b3a, rock: 0x9c4f2c },
  { name: "Snow", sky: ["#7fb8ff", "#eef6ff"], fog: 0xe2efff, top: 0xffffff, side: 0x8fb4d9, rock: 0x6f8fb3 },
  { name: "Night", sky: ["#1b2357", "#5a4aa8"], fog: 0x40407e, top: 0x8f7bff, side: 0x40357e, rock: 0x2c2560 }];
const THEME_LEN = 700;

// ---------- three.js ----------
const cv = $("cv");
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(min(2, devicePixelRatio || 1));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(68, 1, .1, 400);
scene.fog = new THREE.Fog(0xbfe6ff, 40, 150);
const hemi = new THREE.HemisphereLight(0xffffff, 0x88aacc, 1.6); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 18, bottom: -10, near: 1, far: 60 }); sun.shadow.bias = -.0005;
scene.add(sun, sun.target);

// небо — градиентная текстура
const skyCv = document.createElement("canvas"); skyCv.width = 2; skyCv.height = 256;
const skyTex = new THREE.CanvasTexture(skyCv); skyTex.colorSpace = THREE.SRGBColorSpace;
scene.background = skyTex;
let themeI = -1;
function setTheme(i) {
  if (i === themeI) return; themeI = i; const T = THEMES[i % THEMES.length];
  const c = skyCv.getContext("2d"), g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, T.sky[0]); g.addColorStop(1, T.sky[1]);
  c.fillStyle = g; c.fillRect(0, 0, 2, 256); skyTex.needsUpdate = true;
  scene.fog.color.setHex(T.fog);
  matTop.color.setHex(T.top); matSide.color.setHex(T.side); matRock.color.setHex(T.rock);
  stars.visible = T.name === "Night"; hemi.intensity = T.name === "Night" ? 1.1 : 1.6;
  document.querySelector('meta[name="theme-color"]').content = T.sky[0];
}

// материалы и общие геометрии
const matTop = new THREE.MeshStandardMaterial({ color: 0x6fdc6a, roughness: .85 });
const matSide = new THREE.MeshStandardMaterial({ color: 0x9a6a43, roughness: .9 });
const matRock = new THREE.MeshStandardMaterial({ color: 0x7d5a3c, roughness: 1, flatShading: true });
const matSpring = new THREE.MeshStandardMaterial({ color: 0xff5f9e, roughness: .5 });
const matCoin = new THREE.MeshStandardMaterial({ color: 0xffc93d, metalness: .6, roughness: .25, emissive: 0x664400, emissiveIntensity: .35 });
const matRing = new THREE.MeshStandardMaterial({ color: 0x5fe0ff, emissive: 0x2fa8ff, emissiveIntensity: .9, roughness: .3 });
const gTop = new THREE.BoxGeometry(1, .5, 1); gTop.translate(0, -.25, 0);
const gSide = new THREE.BoxGeometry(1, 1, 1); gSide.translate(0, -1, 0);
const gRock = new THREE.ConeGeometry(.62, 1, 7); gRock.rotateX(PI); gRock.translate(0, -.5, 0);
const gCoin = new THREE.CylinderGeometry(.42, .42, .12, 20); gCoin.rotateX(PI / 2);
const gRing = new THREE.TorusGeometry(1.5, .18, 10, 32);
const gMush = new THREE.SphereGeometry(1, 20, 12, 0, PI * 2, 0, PI / 2);

// звёзды для ночи
const stars = (() => { const n = 400, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = rnd() * PI * 2, e = rnd() * .9 + .05, r = 300; p.set([cos(a) * cos(e) * r, sin(e) * r, sin(a) * cos(e) * r], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3));
  const s = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false })); s.visible = false; scene.add(s); return s; })();

// облака
const clouds = [];
{ const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: .92 }), gs = new THREE.SphereGeometry(1, 12, 8);
  for (let i = 0; i < 26; i++) {
    const c = new THREE.Group(); const n = 3 + floor(rnd() * 3);
    for (let k = 0; k < n; k++) { const s = new THREE.Mesh(gs, m); s.position.set((k - n / 2) * 1.6, rnd() * .6, rnd() * .8); s.scale.setScalar(1.2 + rnd() * 1.1); c.add(s); }
    c.scale.setScalar(1.4 + rnd() * 2.2); clouds.push(c); scene.add(c);
  } }
function placeCloud(c, z) { const side = rnd() < .5 ? -1 : 1; c.position.set(side * (14 + rnd() * 40), -14 + rnd() * 30, z); }

// ---------- зайчик ----------
const bunny = new THREE.Group(); scene.add(bunny);
const bunMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .7 });
const earMat = new THREE.MeshStandardMaterial({ color: 0xffc2d8, roughness: .7 });
const dark = new THREE.MeshStandardMaterial({ color: 0x232842, roughness: .3 });
const blushM = new THREE.MeshStandardMaterial({ color: 0xff8fb7, roughness: .8, transparent: true, opacity: .8 });
const rig = new THREE.Group(); bunny.add(rig);
const body = new THREE.Mesh(new THREE.SphereGeometry(.55, 24, 18), bunMat); body.scale.set(1, .95, 1.05); body.position.y = .55; body.castShadow = true; rig.add(body);
const head = new THREE.Group(); head.position.set(0, 1.12, .12); rig.add(head);
const headM = new THREE.Mesh(new THREE.SphereGeometry(.45, 24, 18), bunMat); headM.castShadow = true; head.add(headM);
const ears = [-1, 1].map(s => { const e = new THREE.Group(); e.position.set(s * .2, .3, -.05); head.add(e);
  const o = new THREE.Mesh(new THREE.CapsuleGeometry(.12, .55, 6, 12), bunMat); o.position.y = .38; o.castShadow = true; e.add(o);
  const inn = new THREE.Mesh(new THREE.CapsuleGeometry(.06, .4, 4, 8), earMat); inn.position.set(0, .38, .08); e.add(inn); e.rotation.z = -s * .18; return e; });
for (const s of [-1, 1]) {
  const eye = new THREE.Mesh(new THREE.SphereGeometry(.075, 12, 10), dark); eye.position.set(s * .17, .05, .4); eye.scale.set(1, 1.25, .6); head.add(eye);
  const sh = new THREE.Mesh(new THREE.SphereGeometry(.025, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff })); sh.position.set(s * .17 - .025, .09, .445); head.add(sh);
  const bl = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 8), blushM); bl.position.set(s * .28, -.08, .35); bl.scale.set(1, .55, .4); head.add(bl);
}
const nose = new THREE.Mesh(new THREE.SphereGeometry(.045, 10, 8), earMat); nose.position.set(0, -.04, .45); head.add(nose);
const tail = new THREE.Mesh(new THREE.SphereGeometry(.2, 12, 10), bunMat); tail.position.set(0, .45, -.55); rig.add(tail);
const feet = [-1, 1].map(s => { const f = new THREE.Mesh(new THREE.SphereGeometry(.17, 12, 8), bunMat); f.scale.set(1, .6, 1.6); f.position.set(s * .25, .08, .15); f.castShadow = true; rig.add(f); return f; });
const shadowBlob = new THREE.Mesh(new THREE.CircleGeometry(.6, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .22, depthWrite: false }));
shadowBlob.rotation.x = -PI / 2; scene.add(shadowBlob);
function applySkin() { const s = SKINS[save.skin] || SKINS[0]; bunMat.color.setHex(s.body); earMat.color.setHex(s.ear); }

// ---------- трасса ----------
const pads = [], coins = [], rings = [];
const padPool = [], coinPool = [], ringPool = [];
function makePad() {
  const g = new THREE.Group(); const top = new THREE.Mesh(gTop, matTop), side = new THREE.Mesh(gSide, matSide), rock = new THREE.Mesh(gRock, matRock);
  top.receiveShadow = true; top.castShadow = true; side.receiveShadow = true; g.add(top, side, rock);
  const mush = new THREE.Mesh(gMush, matSpring); mush.scale.set(.9, .45, .9); g.add(mush);
  g.userData = { top, side, rock, mush }; scene.add(g); return g;
}
function addPad(x, y, z0, len, w, spring) {
  const m = padPool.pop() || makePad(); m.visible = true;
  const u = m.userData; m.position.set(x, y, z0 + len / 2);
  u.top.scale.set(w, 1, len); u.side.scale.set(w * .92, .9, len * .92); u.rock.scale.set(w * .9, 3 + len * .25 + rnd() * 2, len * .9); u.rock.position.y = -1.4;
  u.mush.visible = !!spring;
  pads.push({ x, y, z0, z1: z0 + len, w, spring: !!spring, m, bob: rnd() * 6 });
}
function addCoin(x, y, z) { const m = coinPool.pop() || (() => { const c = new THREE.Mesh(gCoin, matCoin); c.castShadow = true; scene.add(c); return c; })(); m.visible = true; m.position.set(x, y, z); coins.push({ m, x, y, z, got: false }); }
function addRing(x, y, z) { const m = ringPool.pop() || (() => { const r = new THREE.Mesh(gRing, matRing); scene.add(r); return r; })(); m.visible = true; m.position.set(x, y, z); m.scale.setScalar(1); rings.push({ m, x, y, z, got: false }); }

let genZ = 0, genX = 0, genY = 0;
function genReset() {
  for (const p of pads) { p.m.visible = false; padPool.push(p.m); } pads.length = 0;
  for (const c of coins) { c.m.visible = false; coinPool.push(c.m); } coins.length = 0;
  for (const r of rings) { r.m.visible = false; ringPool.push(r.m); } rings.length = 0;
  genZ = -6; genX = 0; genY = 0; addPad(0, 0, genZ, 26, 5); genZ += 26;
}
function genNext() {
  const d = clamp(9 + genZ / 110, 9, 25);         // скорость, которую «ожидает» трасса
  const dy = clamp((rnd() - .55) * 2.6, -1.6, 1.1);
  const spring = genZ > 300 && rnd() < .08;
  let gap;
  if (spring) gap = 2.2;
  else { const t = airTime(dy); gap = clamp(d * t * (.45 + rnd() * .4), 2, 19); }
  const x = clamp(genX + (rnd() - .5) * (3 + genZ / 300), -6, 6), y = genY + dy;
  const len = genZ < 120 ? 6 + rnd() * 4 : clamp(2.6 + rnd() * 4.5 - genZ / 2000, 2.4, 7);
  const w = clamp(4.2 - genZ / 1500 + rnd() * .8, 2.6, 5);
  const z0 = genZ + gap;
  // монетки дугой над пропастью
  if (gap > 4 && rnd() < .7) { const n = clamp(floor(gap / 2.2), 2, 6); for (let k = 1; k <= n; k++) { const f = k / (n + 1); addCoin(lerp(genX, x, f), genY + 1.2 + sin(f * PI) * 2.6, genZ + gap * f); } }
  else if (rnd() < .5) for (let k = 0; k < 3; k++) addCoin(x, y + .9, z0 + 1 + k * 1.2);
  // кольцо-ускоритель
  if (gap > 7 && rnd() < .22) addRing((genX + x) / 2, genY + 2.8, genZ + gap / 2);
  addPad(x, y, z0, len, w, spring);
  if (spring) { genZ = z0 + len; genX = x; genY = y; const big = 12 + rnd() * 6, x2 = clamp(x + (rnd() - .5) * 4, -6, 6), y2 = y + 2.5;
    for (let k = 1; k <= 6; k++) { const f = k / 7; addCoin(lerp(x, x2, f), y + 3 + sin(f * PI) * 5, genZ + big * f); }
    addPad(x2, y2, genZ + big, 8, 4.5); genZ += big + 8; genX = x2; genY = y2; return; }
  genZ = z0 + len; genX = x; genY = y;
}

// ---------- состояние ----------
let mode = "title", paused = false;
const P = { vz: VB, x: 0, y: 0, z: 0, vy: 0, v: VB, ground: null, steer: 0, combo: 0, landT: -9, jumpReq: -9, held: false, sq: 1, coins: 0, dist: 0, contUsed: false, lastPad: null };
let tPlay = 0, runTime = 0, tipStage = 0;

function resetRun() {
  genReset(); for (let i = 0; i < 30; i++) genNext();
  Object.assign(P, { vz: VB, x: 0, y: 0, z: 0, vy: 0, v: VB, ground: pads[0], steer: 0, combo: 0, landT: -9, jumpReq: -9, sq: 1, coins: 0, dist: 0, contUsed: false, lastPad: pads[0] });
  for (const c of clouds) placeCloud(c, rnd() * 150 - 20);
  runTime = 0; setTheme(0); camInit = true;
}

function jumpPress() { P.jumpReq = now(); P.held = true; Kit.audio(); if (mode === "play" && !paused && P.ground) doJump(); }
function jumpRelease() { P.held = false; }
function doJump(perfectHint) {
  const t = now(), sinceLand = (t - P.landT) / 1000;
  const perfect = perfectHint || sinceLand < PERFECT;
  const pad = P.ground; P.ground = null;
  if (pad && pad.spring) { P.vy = 19; S.spring(); burst(P.x, P.y, P.z, 0xff5f9e, 14); }
  else P.vy = JV;
  if (perfect && P.combo >= 0 && sinceLand < 2) {
    P.combo++; P.v = min(VM, P.v + 1.25 + min(P.combo, 10) * .06);
    S.perfect(P.combo); popCombo(P.combo > 1 ? "PERFECT x" + P.combo : "PERFECT!");
    if (tipStage === 1 && P.combo >= 2) setTip(2);
  } else { P.combo = 0; S.jump(); }
  aimHop(P.v); P.sq = 1.35; P.jumpReq = -9;
}
// прыжок подстраивается (от 0.5 до 1.4 длины), чтобы приземлиться на остров, а не в пропасть
function aimHop(v) {
  P.vz = v; let best = null;
  for (const p of pads) {
    if (p.z1 < P.z + 1 || p.z0 > P.z + v * 2.5) continue;
    const dy = p.y - P.y; if (P.vy * P.vy < 2 * G * dy) continue;
    const T = (P.vy + sqrt(P.vy * P.vy - 2 * G * dy)) / G, d = v * T;
    const lo = (p.z0 + .6 - P.z) / d, hi = (p.z1 - .4 - P.z) / d;
    const k = clamp(1, lo, hi); if (lo > hi || k < .5 || k > 1.4) continue;
    if (!best || abs(k - 1) < abs(best - 1)) best = k;
    if (k === 1) break;
  }
  if (best) P.vz = v * best;
}
function land(pad) {
  P.ground = pad; P.lastPad = pad; P.y = pad.y; P.vy = 0; P.landT = now(); P.sq = .62;
  dust(P.x, P.y, P.z);
  // нажал чуть раньше приземления — тоже «точно»
  if (now() - P.jumpReq < PERFECT * 1000) { doJump(true); return; }
  S.land();
  if (P.held) { P.combo = 0; setTimeout(() => { if (P.ground === pad && P.held && mode === "play") doJump(false); }, 140); }
}

function update(dt) {
  runTime += dt;
  // руление
  P.x += P.steer * SIDE * dt;
  if (!P.ground && abs(P.steer) > .3) P.v = min(VM, P.v + .5 * dt);     // «аир-стрейф»
  // скорость на земле падает — надо прыгать
  if (P.ground) {
    if ((now() - P.landT) / 1000 > PERFECT) { P.v = max(VB, P.v - 16 * dt); if (P.combo && (now() - P.landT) / 1000 > .3) P.combo = 0; }
  }
  P.z += (P.ground ? P.v : P.vz) * dt;
  if (P.ground) {
    const g = P.ground;
    if (P.z > g.z1 - .3 && abs(P.x - g.x) < g.w / 2) { doJump(false); }
    if (abs(P.x - g.x) > g.w / 2 + .25 || P.z > g.z1 + .25) P.ground = null;   // сошёл с края
    else P.y = g.y;
  }
  if (!P.ground) {
    const py = P.y; P.vy -= G * dt; P.y += P.vy * dt;
    for (const p of pads) {
      if (p.z0 > P.z + 2 || p.z1 < P.z - 2) continue;
      const inX = abs(P.x - p.x) < p.w / 2 + .3, inZ = P.z > p.z0 - .25 && P.z < p.z1 + .25;
      if (!inX || !inZ) continue;
      if (P.vy <= 0 && py >= p.y - .05 && P.y <= p.y) { land(p); break; }
      if (P.y < p.y - .45 && P.y > p.y - 3 && P.z - P.v * dt < p.z0 - .1) { P.z = p.z0 - .35; P.v = VB * .4; P.vz = 0; S.bonk(); P.combo = 0; }   // врезался в бок
    }
  }
  // монеты и кольца
  for (const c of coins) if (!c.got && abs(c.z - P.z) < .9 && abs(c.x - P.x) < .9 && abs(c.y - (P.y + .8)) < 1.1) { c.got = true; c.m.visible = false; P.coins++; S.coin(); }
  for (const r of rings) if (!r.got && abs(r.z - P.z) < .6 && abs(r.x - P.x) < 1.5 && abs(r.y - (P.y + .7)) < 1.5) { r.got = true; P.v = min(VM, P.v + 5); S.ring(); popCombo("BOOST!"); burst(r.x, r.y, r.z, 0x5fe0ff, 24); }
  // генерация впереди / уборка позади
  while (genZ < P.z + 170) genNext();
  while (pads.length && pads[0].z1 < P.z - 25) { const p = pads.shift(); p.m.visible = false; padPool.push(p.m); }
  while (coins.length && coins[0].z < P.z - 25) { const c = coins.shift(); c.m.visible = false; coinPool.push(c.m); }
  while (rings.length && rings[0].z < P.z - 25) { const r = rings.shift(); r.m.visible = false; ringPool.push(r.m); }
  P.dist = max(P.dist, floor(P.z));
  setTheme(floor(P.z / THEME_LEN));
  if (tipStage === 0 && P.z > 40) setTip(1);
  if (P.y < (P.lastPad ? P.lastPad.y : 0) - 14) gameOver();
}

// ---------- частицы ----------
const PN = 300, pPos = new Float32Array(PN * 3), pCol = new Float32Array(PN * 3), pv = [];
const pGeo = new THREE.BufferGeometry(); pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3)); pGeo.setAttribute("color", new THREE.BufferAttribute(pCol, 3));
const pts = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: .28, vertexColors: true, transparent: true, depthWrite: false })); pts.frustumCulled = false; scene.add(pts);
for (let i = 0; i < PN; i++) { pv.push({ life: 0, vx: 0, vy: 0, vz: 0 }); pPos[i * 3 + 1] = -999; }
let pI = 0; const tmpC = new THREE.Color();
function spawn(x, y, z, vx, vy, vz, col, life) { const i = pI++ % PN, q = pv[i]; Object.assign(q, { vx, vy, vz, life, g: 1 }); pPos.set([x, y, z], i * 3); tmpC.setHex(col); pCol.set([tmpC.r, tmpC.g, tmpC.b], i * 3); }
function burst(x, y, z, col, n) { for (let k = 0; k < n; k++) { const a = rnd() * PI * 2, s = 2 + rnd() * 5; spawn(x, y + .5, z, cos(a) * s, rnd() * 5, sin(a) * s + P.v * .6, col, .6 + rnd() * .4); } }
function dust(x, y, z) { for (let k = 0; k < 8; k++) { const a = rnd() * PI * 2; spawn(x + cos(a) * .4, y + .1, z + sin(a) * .4, cos(a) * 2, 1 + rnd(), sin(a) * 2 + P.v * .5, 0xffffff, .45); } }
function stepParts(dt) {
  for (let i = 0; i < PN; i++) { const q = pv[i]; if (q.life <= 0) continue; q.life -= dt; if (q.life <= 0) { pPos[i * 3 + 1] = -999; continue; } q.vy -= 12 * dt; pPos[i * 3] += q.vx * dt; pPos[i * 3 + 1] += q.vy * dt; pPos[i * 3 + 2] += q.vz * dt; }
  pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;
}
// линии скорости
const lines = []; { const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .55, fog: false }), g = new THREE.BoxGeometry(.03, .03, 3);
  for (let i = 0; i < 40; i++) { const l = new THREE.Mesh(g, m); l.visible = false; scene.add(l); lines.push(l); } }

// ---------- звук и музыка ----------
let ytAudio = true;
const applySound = () => Kit.setSound(ytAudio && (save.sound || save.music));
const sfx = (f, d, v, t, f2, w) => { if (save.sound) Kit.tone(f, d, v, t, f2, w); };
const S = {
  jump() { sfx(420, .14, .08, "sine", 700); },
  perfect(c) { const f = 523 * Math.pow(2, [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24][min(c - 1, 10)] / 12); sfx(f, .16, .12, "triangle", f * 1.5); sfx(f * 2, .1, .04, "sine", 0, .04); },
  land() { if (save.sound) Kit.noise(.08, .05, 500, 1); },
  coin() { sfx(1320, .08, .07, "square", 0); sfx(1760, .12, .06, "square", 0, .06); },
  ring() { sfx(500, .4, .1, "sawtooth", 1500); if (save.sound) Kit.noise(.4, .06, 3000, .7); },
  spring() { sfx(200, .35, .14, "sine", 900); },
  bonk() { sfx(160, .18, .15, "sine", 70); if (save.sound) Kit.noise(.12, .08, 400, 1); },
  fall() { sfx(700, .7, .1, "sine", 120); },
  tap() { sfx(700, .06, .07, "sine", 900); },
  best() { [0, 4, 7, 12].forEach((s, i) => sfx(523 * Math.pow(2, s / 12), .3, .1, "triangle", 0, i * .1)); }
};
const MUS = { next: 0, b: 0 };
const PROG = [[0, 4, 7], [9, 12, 16], [5, 9, 12], [7, 11, 14]];
const LEAD = [0, 4, 7, 4, 9, 7, 4, 2, 0, 4, 7, 12, 11, 7, 9, 7];
function musicTick() {
  const a = save.music && ytAudio && !paused && !document.hidden ? Kit.audio() : null;
  if (!a) { MUS.next = 0; return; }
  const spb = 60 / 128 / 2, hz = m => 440 * Math.pow(2, (m - 69) / 12), root = 57;
  if (MUS.next < a.currentTime) MUS.next = a.currentTime + .05;
  const on = mode === "play";
  while (MUS.next < a.currentTime + .25) {
    const b = MUS.b, t = MUS.next - a.currentTime, ch = PROG[(b >> 4) % 4];
    if (b % 16 === 0) ch.forEach(c => Kit.tone(hz(root + 12 + c), 1.9, .016, "triangle", 0, t));
    if (b % 4 === 0 || b % 8 === 3 || b % 8 === 6) Kit.tone(hz(root - 12 + ch[0] + (b % 8 === 6 ? 7 : 0)), .2, .07, "sine", 0, t);
    if (on) {
      if (b % 4 === 0) Kit.tone(120, .14, .12, "sine", 45, t);
      if (b % 4 === 2) Kit.noise(.08, .03, 2200, .9, t);
      if (b % 2 === 1) Kit.noise(.03, .012, 8000, 1, t);
      if (b % 2 === 0 && (b >> 1) % 8 !== 7) { const n = LEAD[(b >> 1) % 16]; Kit.tone(hz(root + 24 + n), .18, .035, "square", 0, t); }
    } else if (b % 4 === 0) Kit.tone(hz(root + 24 + LEAD[(b >> 2) % 16]), .4, .03, "sine", 0, t);
    MUS.b++; MUS.next += spb;
  }
}

// ---------- кадр ----------
let camInit = true, last = 0, shake = 0;
const now = () => performance.now();
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener("resize", resize);
function frame() {
  requestAnimationFrame(frame);
  const t = now(), dt = min(.04, (t - (last || t)) / 1000); last = t;
  musicTick();
  if (mode === "play" && !paused) update(dt);
  if (mode === "title") { P.z += 9 * dt; P.x = sin(t / 2000) * 1.5; P.y = abs(sin(t / 260)) * 1.2; while (genZ < P.z + 170) genNext(); while (pads.length && pads[0].z1 < P.z - 25) { const p = pads.shift(); p.m.visible = false; padPool.push(p.m); } const g = pads.find(p => P.z >= p.z0 && P.z <= p.z1); P.y += g ? g.y : (pads[0] ? pads[0].y : 0); }
  if (!paused) stepParts(dt);
  // зайчик
  const air = !P.ground && mode === "play";
  P.sq = lerp(P.sq, 1, min(1, dt * 9));
  bunny.position.set(P.x, P.y, P.z);
  rig.scale.set(1 / sqrt(P.sq), P.sq, 1 / sqrt(P.sq));
  rig.rotation.x = air ? clamp(-P.vy * .03, -.35, .35) : 0;
  rig.rotation.z = -P.steer * .25;
  const sp = (P.v - VB) / (VM - VB);
  ears.forEach((e, i) => { e.rotation.x = -.3 - sp * .9 + (air ? P.vy * .02 : 0); e.rotation.z = (i ? -1 : 1) * (.18 + sin(t / 120 + i) * .05); });
  feet.forEach((f, i) => { f.position.z = .15 + (air ? -.15 : sin(t / 60 + i * PI) * .1); });
  // тень под зайчиком на ближайшем острове
  const under = pads.find(p => abs(P.x - p.x) < p.w / 2 && P.z >= p.z0 && P.z <= p.z1);
  shadowBlob.visible = !!under; if (under) { shadowBlob.position.set(P.x, under.y + .02, P.z); const h = clamp(1 - (P.y - under.y) / 8, .3, 1); shadowBlob.scale.setScalar(h); shadowBlob.material.opacity = .25 * h; }
  // монеты крутятся, острова чуть покачиваются
  for (const c of coins) if (!c.got) c.m.rotation.y = t / 300 + c.z;
  for (const r of rings) { r.m.rotation.z = t / 600; if (r.got) r.m.scale.setScalar(r.m.scale.x + dt * 6); if (r.m.scale.x > 2.5) r.m.visible = false; }
  for (const p of pads) { if (p.spring) p.m.userData.mush.scale.y = .45 + sin(t / 150) * .05; p.m.visible = !(mode === "play" && p.z1 < P.z - 1.5 && p.y > P.y + .3); }   // не загораживать обзор
  for (const c of clouds) if (c.position.z < P.z - 30) placeCloud(c, P.z + 120 + rnd() * 60);
  // линии скорости
  lines.forEach((l, i) => {
    const on = sp > .45 && mode === "play";
    l.visible = on; if (!on) return;
    l.position.z -= (P.v * 2.2) * dt; if (l.position.z < P.z - 6 || abs(l.position.x - P.x) > 12) { const a = rnd() * PI * 2, r = 3 + rnd() * 6; l.position.set(P.x + cos(a) * r, P.y + 1.5 + sin(a) * r * .6, P.z + 10 + rnd() * 30); }
  });
  // камера
  const back = 6.5 + sp * 2.5, fov = 66 + sp * 26;
  const tgt = new THREE.Vector3(P.x * .7, P.y + 3.2 + sp * .6, P.z - back), look = new THREE.Vector3(P.x * .85, P.y + 1, P.z + 8);
  if (mode === "title") { tgt.set(P.x + 3.5, P.y + 2.2, P.z + 5.5); look.set(P.x, P.y + 1, P.z); }
  if (camInit) { camPos.copy(tgt); camLook.copy(look); camInit = false; }
  camPos.x = lerp(camPos.x, tgt.x, min(1, dt * 5)); camPos.y = lerp(camPos.y, tgt.y, min(1, dt * 4)); camPos.z = lerp(camPos.z, tgt.z, min(1, dt * 12));
  camLook.lerp(look, min(1, dt * 8));
  shake = max(0, shake - dt * 3);
  camera.position.copy(camPos).add(new THREE.Vector3((rnd() - .5) * shake, (rnd() - .5) * shake, 0)); camera.lookAt(camLook);
  if (abs(camera.fov - fov) > .1) { camera.fov = lerp(camera.fov, fov, min(1, dt * 4)); camera.updateProjectionMatrix(); }
  sun.position.set(P.x + 8, P.y + 20, P.z - 4); sun.target.position.set(P.x, P.y, P.z + 6);
  stars.position.set(P.x, 0, P.z);
  renderer.render(scene, camera);
  // HUD
  if (mode === "play") {
    $("hDist").textContent = P.dist + " m"; $("hCoins").textContent = P.coins;
    $("hSpd").style.width = (8 + sp * 92).toFixed(1) + "%";
  }
  if (!frame.first) { frame.first = 1; if (YT) try { YT.game.firstFrameReady(); } catch (e) { } }
}

// ---------- экраны ----------
const LAYERS = ["title", "hud", "pause", "over", "skins"];
const show = (...ids) => LAYERS.forEach(l => $(l).hidden = !ids.includes(l));
function toTitle() { mode = "title"; paused = false; show("title"); updTitle(); resetRun(); Kit.setPlaying(false); }
function updTitle() {
  $("tBest").textContent = save.best; $("tCoins").textContent = save.coins;
  for (const [a, b] of [["bMusic", "pMusic"], ["bSound", "pSound"]]) { const on = a === "bMusic" ? save.music : save.sound; $(a).classList.toggle("off", !on); $(b).classList.toggle("off", !on); }
}
function startRun() {
  resetRun(); mode = "play"; paused = false; show("hud"); Kit.setPlaying(true);
  tipStage = 0; setTip(save.runs < 3 ? 0 : 9);
}
function setTip(s) {
  tipStage = s; const el = $("tip");
  const txt = [COARSE ? "Tap to jump · Slide finger ◀ ▶" : "SPACE to jump · A / D to steer",
    "Jump right when you LAND = faster!", ""][s] || "";
  el.hidden = !txt; el.textContent = txt;
  if (s === 2) setTimeout(() => { if (tipStage === 2) el.hidden = true; }, 100);
  if (s === 1) setTimeout(() => { if (tipStage === 1) { $("tip").hidden = true; tipStage = 3; } }, 7000);
}
let comboT = 0;
function popCombo(s) { const el = $("combo"); el.textContent = s; el.classList.remove("go"); void el.offsetWidth; el.classList.add("go"); }
function gameOver() {
  if (mode !== "play") return;
  mode = "over"; S.fall(); Kit.setPlaying(false); shake = .6;
  save.coins += P.coins; save.runs++;
  const nb = P.dist > save.best; if (nb) { save.best = P.dist; setTimeout(() => S.best(), 300); }
  store();
  if (YT) try { YT.engagement.sendScore({ value: save.best }).catch(() => { }); } catch (e) { }
  setTimeout(() => {
    show("over", "hud"); $("hud").hidden = true;
    $("oTitle").textContent = nb ? "Amazing!" : ["Oops!", "Whoa!", "So close!"][save.runs % 3];
    $("oDist").textContent = P.dist + " m"; $("oSub").innerHTML = `Best: ${save.best} m · <i class="coin" style="vertical-align:-4px"></i> +${P.coins}`;
    $("oNew").hidden = !nb; $("oCont").hidden = P.contUsed || P.dist < 60;
    if (!YT && save.runs % 3 === 0 && P.contUsed) Kit.interstitial();
  }, 650);
}
function cont() {
  P.contUsed = true; save.coins -= P.coins; store();          // монеты добавятся в конце нового забега
  const p = pads.find(q => q.z0 > P.z - 2) || pads[pads.length - 1];
  Object.assign(P, { x: p.x, y: p.y, z: p.z0 + .5, vy: 0, v: VB + 4, ground: p, lastPad: p, combo: 0, landT: now() });
  mode = "play"; show("hud"); Kit.setPlaying(true); camInit = true;
}
function pause(on) { if (mode !== "play") return; paused = on; $("pause").hidden = !on; Kit.setPlaying(!on); if (on) updTitle(); }
function buildSkins() {
  const box = $("skList"); box.innerHTML = "";
  SKINS.forEach((s, i) => {
    const own = save.own.includes(i), b = document.createElement("button");
    b.className = i === save.skin ? "sel" : "";
    b.innerHTML = `<i class="sw" style="background:#${s.body.toString(16).padStart(6, "0")}"></i>` + (own ? s.name : `<span><i class="coin"></i>${s.cost}</span>`);
    b.onclick = () => {
      if (!own) { if (save.coins < s.cost) { toast("Need " + (s.cost - save.coins) + " more coins"); return; } save.coins -= s.cost; save.own.push(i); S.best(); }
      save.skin = i; applySkin(); store(); S.tap(); buildSkins(); updTitle();
    };
    box.appendChild(b);
  });
}
let toastT = 0;
function toast(s) { const el = $("toast"); el.textContent = s; el.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("show"), 1600); }

// ---------- ввод ----------
const on = (id, fn) => $(id).addEventListener("click", e => { e.stopPropagation(); Kit.audio(); fn(); });
on("bPlay", () => { S.tap(); startRun(); });
on("bSkins", () => { S.tap(); buildSkins(); $("skins").hidden = false; });
on("skBack", () => { S.tap(); $("skins").hidden = true; });
const togM = () => { save.music = !save.music; applySound(); store(); updTitle(); }, togS = () => { save.sound = !save.sound; applySound(); store(); updTitle(); S.tap(); };
on("bMusic", togM); on("pMusic", togM); on("bSound", togS); on("pSound", togS);
on("hPause", () => pause(true)); on("pResume", () => pause(false)); on("pMenu", toTitle);
on("oRetry", () => { S.tap(); startRun(); }); on("oMenu", () => { S.tap(); toTitle(); });
on("oCont", () => { if (YT || !Kit.BR) cont(); else Kit.rewarded(ok => ok ? cont() : toast("Ad not available")); });

// касания: тап = прыжок, ведёшь палец влево/вправо = руление
let touch = null;
cv.addEventListener("pointerdown", e => { if (mode !== "play") return; touch = { id: e.pointerId, x: e.clientX }; jumpPress(); });
addEventListener("pointermove", e => { if (touch && e.pointerId === touch.id) P.steer = clamp((e.clientX - touch.x) / 55, -1, 1); });
const endTouch = e => { if (touch && e.pointerId === touch.id) { touch = null; P.steer = keySteer(); jumpRelease(); } };
addEventListener("pointerup", endTouch); addEventListener("pointercancel", endTouch);
const keys = {};
const keySteer = () => (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0);
addEventListener("keydown", e => {
  if (e.repeat && (e.code === "Space" || e.code === "KeyW" || e.code === "ArrowUp")) { e.preventDefault(); return; }
  keys[e.code] = true; Kit.audio();
  if (e.code === "Space" || e.code === "KeyW" || e.code === "ArrowUp") { e.preventDefault(); if (mode === "play") jumpPress(); else if (mode === "title") startRun(); else if (mode === "over" && !$("over").hidden) startRun(); }
  if (e.code === "Escape" || e.code === "KeyP") pause(!paused);
  if (!touch) P.steer = keySteer();
});
addEventListener("keyup", e => { keys[e.code] = false; if (e.code === "Space" || e.code === "KeyW" || e.code === "ArrowUp") jumpRelease(); if (!touch) P.steer = keySteer(); });
addEventListener("blur", () => { for (const k in keys) keys[k] = false; P.steer = 0; P.held = false; });

// ---------- старт ----------
(async () => {
  await Kit.init();
  Kit.onPause = p => { if (p) pause(true); };
  if (YT) {
    try { ytAudio = YT.system.isAudioEnabled(); YT.system.onAudioEnabledChange(v => { ytAudio = v; applySound(); }); } catch (e) { }
    try { YT.system.onPause(() => { pause(true); Kit.setSound(false); }); YT.system.onResume(() => applySound()); } catch (e) { }
  }
  await loadSave(); applySkin(); applySound();
  resize(); toTitle();
  requestAnimationFrame(frame);
  requestAnimationFrame(() => requestAnimationFrame(() => { if (YT) try { YT.game.gameReady(); } catch (e) { } Kit.ready(); }));
})();

window.__hr = { P, get mode() { return mode; }, get pads() { return pads; }, startRun, jumpPress, jumpRelease, get save() { return save; }, renderer, scene, camera, cont, setTheme };
