// Sand & Steel: Arena Duels — 3D бои на мечах 1 на 1 (three.js, собирается esbuild в один файл)
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const $ = id => document.getElementById(id);
const { sin, cos, atan2, hypot, min, max, abs, PI, random: rnd, floor, round, sqrt, pow } = Math;
const TAU = PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const angDiff = (a, b) => { let d = b - a; while (d > PI) d -= TAU; while (d < -PI) d += TAU; return d; };
const pick = a => a[floor(rnd() * a.length)];
const COARSE = matchMedia("(pointer:coarse)").matches;
const ARENA = 12.4;                      // радиус, где можно ходить
const PARRY = 0.2;                       // окно парирования после начала блока, с

// ---------------------------------------------------------------- сохранение
const KEY = "sand-steel-v1";
let save = { gold: 0, level: 0, best: 0, sound: true, music: true, wins: 0, fights: 0, up: { sword: 0, shield: 0, armor: 0, stam: 0 } };
const persist = () => Kit.store(KEY, save);
const UPS = [
  { k: "sword", ico: "🗡️", name: "Sharper Blade", desc: "+12% damage" },
  { k: "armor", ico: "🪖", name: "Bronze Armor", desc: "+15 health" },
  { k: "shield", ico: "🛡️", name: "Iron Shield", desc: "Blocking costs 12% less stamina" },
  { k: "stam", ico: "💨", name: "Endurance", desc: "+12 stamina and faster recovery" },
];
const upCost = l => [80, 160, 280, 450, 700][l];

// ---------------------------------------------------------------- удары
// t: поза удара, wind/act/rec: замах/удар/отход (с), reach: дальность, arc: сектор, st: выносливость,
// lunge: шаг вперёд во время удара, red: нельзя заблокировать, poise: не сбивается, guard: урон по блоку
const MOVES = {
  l1: { t: "slashR", wind: .2, act: .13, rec: .26, dmg: 1, reach: 2.1, arc: 2, st: 16, lunge: 2.4 },
  l2: { t: "slashL", wind: .16, act: .13, rec: .26, dmg: 1, reach: 2.1, arc: 2, st: 16, lunge: 2.4 },
  l3: { t: "over", wind: .24, act: .13, rec: .42, dmg: 1.5, reach: 2.2, arc: 1.3, st: 20, lunge: 3.2 },
  hv: { t: "over", wind: .52, act: .15, rec: .46, dmg: 2.4, reach: 2.35, arc: 1.3, st: 30, lunge: 3.6, poise: 1, guard: 2.4 },
  // противники
  s1: { t: "slashR", wind: .42, act: .14, rec: .4, dmg: 1, reach: 2.15, arc: 2, st: 14, lunge: 2.4 },
  s2: { t: "slashL", wind: .3, act: .14, rec: .4, dmg: 1, reach: 2.15, arc: 2, st: 14, lunge: 2.4 },
  ov: { t: "over", wind: .7, act: .15, rec: .6, dmg: 1.9, reach: 2.3, arc: 1.3, st: 24, lunge: 3.2, poise: 1, guard: 2.2 },
  th: { t: "thrust", wind: .45, act: .14, rec: .45, dmg: 1.2, reach: 2.4, arc: .9, st: 16, lunge: 3.5 },
  ds1: { t: "slashR", wind: .3, act: .11, rec: .22, dmg: .8, reach: 2, arc: 2, st: 10, lunge: 2.8 },
  ds2: { t: "slashL", wind: .18, act: .11, rec: .22, dmg: .8, reach: 2, arc: 2, st: 10, lunge: 2.8 },
  spin: { t: "spin", wind: .6, act: .4, rec: .6, dmg: 1.4, reach: 2.4, arc: TAU, st: 26, lunge: 1.5, poise: 1, guard: 1.6 },
  bash: { t: "bash", wind: .45, act: .14, rec: .5, dmg: .6, reach: 1.8, arc: 1.4, st: 14, lunge: 4, guard: 3.5, stun: 1 },
  sp1: { t: "thrust", wind: .5, act: .15, rec: .45, dmg: 1.1, reach: 3.1, arc: .8, st: 14, lunge: 2.2 },
  sp2: { t: "thrust", wind: .28, act: .15, rec: .5, dmg: 1.1, reach: 3.1, arc: .8, st: 14, lunge: 2.2 },
  sweep: { t: "slashR", wind: .55, act: .2, rec: .55, dmg: 1.3, reach: 3, arc: 2.6, st: 20, lunge: 1.5 },
  chg: { t: "thrust", wind: .55, act: .5, rec: .7, dmg: 1.6, reach: 2.6, arc: .9, st: 22, lunge: 11, poise: 1 },
  ax1: { t: "slashR", wind: .6, act: .16, rec: .55, dmg: 1.5, reach: 2.3, arc: 2, st: 18, lunge: 2.6, guard: 1.8 },
  ax2: { t: "over", wind: .85, act: .16, rec: .7, dmg: 2.3, reach: 2.4, arc: 1.3, st: 26, lunge: 3, poise: 1, guard: 2.6 },
  hm1: { t: "slashR", wind: .7, act: .2, rec: .6, dmg: 1.6, reach: 2.6, arc: 2.2, st: 20, lunge: 2, poise: 1, guard: 2 },
  slam: { t: "slam", wind: 1.05, act: .16, rec: 1, dmg: 2.6, reach: 3.1, arc: TAU, st: 30, lunge: 1, poise: 1, red: 1 },
  rov: { t: "over", wind: .8, act: .15, rec: .55, dmg: 2.2, reach: 2.4, arc: 1.3, st: 24, lunge: 4, poise: 1, red: 1 },
};

// ---------------------------------------------------------------- чемпионы арены
const BOSSES = [
  { name: "Brutus", title: "The Recruit", quote: "\"First day? Mine too. Let's make it quick.\"", hp: 125, dmg: 9, spd: 2.6, weapon: "sword", shield: "round", helm: "galea",
    skin: 0xd9a37a, cloth: 0x8a6a3c, metal: 0x9a8a70, crest: 0x6a4a2a, shCol: 0x7a5a32,
    aggr: .3, block: .25, dodge: 0, parry: 0, windMul: 1.5, pats: [["s1"], ["s1"], ["s1", "s2"], ["ov"]] },
  { name: "Kael", title: "The Swift", quote: "\"You will not even see my blades.\"", hp: 120, dmg: 8, spd: 3.8, weapon: "dual", shield: "none", helm: "hood",
    skin: 0xc58a62, cloth: 0x2d3a4a, metal: 0xb8c0c8, crest: 0x1d2430,
    aggr: .65, block: 0, dodge: .45, parry: 0, windMul: 1.25, pats: [["ds1", "ds2"], ["ds1", "ds2", "ds1"], ["ds2", "ds1", "ds2", "spin"]] },
  { name: "Gorm", title: "The Wall", quote: "\"Hit my shield all day. I will wait.\"", hp: 170, dmg: 11, spd: 2.3, weapon: "sword", shield: "tower", helm: "great",
    skin: 0xe0b08a, cloth: 0x6b2a22, metal: 0x8f9298, crest: 0x444444, shCol: 0x6b2a22,
    aggr: .35, block: .75, dodge: 0, parry: .1, windMul: 1.3, guardUp: 1, pats: [["bash", "s1"], ["th"], ["s1", "s2"], ["bash", "ov"]] },
  { name: "Nyx", title: "The Trident", quote: "\"Stay out there. My reach is longer than your life.\"", hp: 150, dmg: 12, spd: 3.2, weapon: "spear", shield: "none", helm: "none",
    skin: 0xb9805a, cloth: 0x1f5a5a, metal: 0xc9d2d6, crest: 0x1f5a5a, hair: 0x1a120c,
    aggr: .5, block: 0, dodge: .35, parry: 0, windMul: 1.2, keep: 2.7, charge: .35, pats: [["sp1"], ["sp1", "sp2"], ["sweep"], ["sp2", "sp1", "sweep"]] },
  { name: "Ragnar", title: "The Axe", quote: "\"I came from the cold north to split shields.\"", hp: 210, dmg: 13, spd: 2.9, weapon: "axe", shield: "round", helm: "horn",
    skin: 0xe8c0a0, cloth: 0x3a4a2a, metal: 0x7a7a7a, crest: 0xeeeeee, shCol: 0x2a3a5a, beard: 0xa0522d,
    aggr: .55, block: .3, dodge: 0, parry: 0, windMul: 1.2, poise: 1, pats: [["ax1"], ["ax1", "ax2"], ["spin"], ["ax1", "spin"]] },
  { name: "Titus", title: "The Lion", quote: "\"I have read every move you will make.\"", hp: 200, dmg: 13, spd: 3.3, weapon: "sword", shield: "round", helm: "lion",
    skin: 0xd49a70, cloth: 0x7a1a1a, metal: 0xc8a050, crest: 0xb02a1a, shCol: 0x8a1a12,
    aggr: .55, block: .5, dodge: .2, parry: .4, windMul: 1.05, pats: [["s1", "s2"], ["th", "s1"], ["s2", "s1", "ov"], ["bash", "th"]] },
  { name: "Morg", title: "The Mountain", quote: "\"...\"", hp: 320, dmg: 15, spd: 2.2, weapon: "hammer", shield: "none", helm: "great", scale: 1.35,
    skin: 0xa8785a, cloth: 0x3a2a1a, metal: 0x5a5a60, crest: 0x222222,
    aggr: .45, block: 0, dodge: 0, parry: 0, windMul: 1.1, poise: 1, pats: [["hm1"], ["hm1", "slam"], ["slam"], ["hm1", "hm1"]] },
  { name: "Aurelius", title: "The Emperor's Champion", quote: "\"Kneel, and the crowd may spare you.\"", hp: 300, dmg: 15, spd: 3.5, weapon: "sword", shield: "round", helm: "crown",
    skin: 0xd8a47c, cloth: 0x4a1a6a, metal: 0xe0b84a, crest: 0x6a1aa0, shCol: 0x4a1a6a, gold: 1,
    aggr: .65, block: .45, dodge: .25, parry: .35, windMul: 1.0, phase2: 1, pats: [["s1", "s2", "ov"], ["th", "s2"], ["rov"], ["bash", "s1", "s2"], ["s2", "rov"]] },
];
const PLAYER = { name: "You", weapon: "sword", shield: "round", helm: "galea", skin: 0xd6a078, cloth: 0xa8241c, metal: 0xc9a24a, crest: 0xd9302a, shCol: 0xa8241c, player: 1 };
const bossFor = i => {
  const b = BOSSES[i % BOSSES.length], tier = floor(i / BOSSES.length);
  if (!tier) return Object.assign({}, b);
  return Object.assign({}, b, { name: b.name, title: "Veteran " + b.title.replace("The ", ""), hp: round(b.hp * (1 + .35 * tier)), dmg: b.dmg * (1 + .15 * tier),
    windMul: max(.9, b.windMul - .1 * tier), aggr: min(.85, b.aggr + .1 * tier), quote: "\"You again? This time the sand is mine.\"" });
};

// ---------------------------------------------------------------- рендер и сцена
const cv = $("cv");
const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: !COARSE || devicePixelRatio < 2, powerPreference: "high-performance" });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
{ const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .55; }
const camera = new THREE.PerspectiveCamera(55, 1, .1, 500);
const FOG = 0xe6c9a0;
scene.fog = new THREE.Fog(FOG, 70, 220);
let W = 1, H = 1;
function resize() {
  W = innerWidth; H = innerHeight;
  renderer.setPixelRatio(min(devicePixelRatio, COARSE ? 1.5 : 1.75));
  renderer.setSize(W, H, false);
  camera.aspect = W / H;
  camera.fov = W < H ? 68 : 52;
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);

// небо
const SUN = new THREE.Vector3(-0.55, 0.62, 0.55).normalize();
{
  const g = new THREE.SphereGeometry(300, 32, 16);
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { sun: { value: SUN } },
    vertexShader: "varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
    fragmentShader: `varying vec3 vP; uniform vec3 sun;
      void main(){ float h = clamp(vP.y, 0., 1.);
        vec3 c = mix(vec3(.96,.80,.6), vec3(.36,.58,.86), pow(h, .55));
        float s = max(dot(vP, sun), 0.);
        c += vec3(1.,.75,.4) * pow(s, 8.) * .45 + vec3(1.,.95,.8) * pow(s, 400.) * 2.;
        gl_FragColor = vec4(c, 1.); }`,
  });
  scene.add(new THREE.Mesh(g, m));
}
const hemi = new THREE.HemisphereLight(0xd9e6ff, 0x9a7650, 1.25);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe0b0, 2.6);
sun.position.copy(SUN).multiplyScalar(40);
sun.castShadow = true;
sun.shadow.mapSize.set(COARSE ? 1024 : 2048, COARSE ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 5, far: 90 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
scene.add(sun, sun.target);

// текстуры на канвасе
function canvasTex(w, h, draw, rep) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep[0], rep[1]); }
  return t;
}
const sandTex = canvasTex(1024, 1024, (x, w, h) => {
  x.fillStyle = "#d8b07a"; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 26000; i++) { const v = rnd(); x.fillStyle = v < .5 ? `rgba(120,80,40,${rnd() * .12})` : `rgba(255,240,210,${rnd() * .15})`; x.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3); }
  // круги от граблей
  x.strokeStyle = "rgba(140,95,50,.10)"; x.lineWidth = 3;
  for (let r = 40; r < 512; r += 18 + rnd() * 6) { x.beginPath(); x.arc(512, 512, r, 0, TAU); x.stroke(); }
  // большой круг в центре
  x.strokeStyle = "rgba(120,70,30,.22)"; x.lineWidth = 6; x.beginPath(); x.arc(512, 512, 230, 0, TAU); x.stroke();
  for (let i = 0; i < 70; i++) { const a = rnd() * TAU, r = rnd() * 480; x.fillStyle = `rgba(110,70,35,${.05 + rnd() * .08})`; x.beginPath(); x.ellipse(512 + cos(a) * r, 512 + sin(a) * r, 8 + rnd() * 26, 5 + rnd() * 14, rnd() * PI, 0, TAU); x.fill(); }
});
const stoneTex = (base, rep) => canvasTex(512, 512, (x, w, h) => {
  x.fillStyle = base; x.fillRect(0, 0, w, h);
  const bh = 64;
  for (let row = 0; row < h / bh; row++) {
    const off = row % 2 ? 64 : 0;
    for (let col = -1; col < w / 128 + 1; col++) {
      const l = 30 + rnd() * 30; x.fillStyle = `hsla(35,${20 + rnd() * 15}%,${l + 20}%,.35)`;
      x.fillRect(col * 128 + off + 3, row * bh + 3, 122, bh - 6);
    }
    x.fillStyle = "rgba(60,40,25,.45)"; x.fillRect(0, row * bh, w, 3);
    for (let col = -1; col < w / 128 + 1; col++) x.fillRect(col * 128 + off, row * bh, 3, bh);
  }
  for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${rnd() < .5 ? "60,40,20" : "255,245,225"},${rnd() * .12})`; x.fillRect(rnd() * w, rnd() * h, 2, 2); }
}, rep);
const bannerTex = canvasTex(128, 256, (x, w, h) => {
  x.fillStyle = "#9e1f17"; x.fillRect(0, 0, w, h);
  x.fillStyle = "#e7b640"; x.fillRect(0, 0, w, 10); x.fillRect(0, 0, 8, h); x.fillRect(w - 8, 0, 8, h);
  x.beginPath(); x.moveTo(0, h - 40); x.lineTo(w / 2, h); x.lineTo(w, h - 40); x.lineTo(w, h); x.lineTo(0, h); x.fill();
  // венок и мечи
  x.strokeStyle = "#e7b640"; x.lineWidth = 6; x.beginPath(); x.arc(64, 100, 38, PI * .65, PI * 2.35); x.stroke();
  for (let i = 0; i < 9; i++) { const a = PI * .7 + i * .2; x.fillStyle = "#e7b640"; x.beginPath(); x.ellipse(64 + cos(a) * 38, 100 + sin(a) * 38, 9, 4, a + 1, 0, TAU); x.fill(); x.beginPath(); x.ellipse(64 - cos(a) * 38, 100 + sin(a) * 38, 9, 4, -a - 1, 0, TAU); x.fill(); }
  x.lineWidth = 7; x.lineCap = "round"; x.beginPath(); x.moveTo(42, 78); x.lineTo(86, 124); x.moveTo(86, 78); x.lineTo(42, 124); x.stroke();
});

// пол арены
const M_SAND = new THREE.MeshStandardMaterial({ map: sandTex, roughness: 1, metalness: 0 });
{
  const floorM = new THREE.Mesh(new THREE.CircleGeometry(14.2, 64), M_SAND);
  floorM.rotation.x = -PI / 2; floorM.receiveShadow = true; scene.add(floorM);
  const out = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ color: 0xb89a6c, roughness: 1 }));
  out.rotation.x = -PI / 2; out.position.y = -0.05; scene.add(out);
}
// стена арены, трибуны, колонны
const M_STONE = new THREE.MeshStandardMaterial({ map: stoneTex("#c9b08a", [14, 1]), roughness: .95 });
const M_STAND = new THREE.MeshStandardMaterial({ map: stoneTex("#d8c4a0", [40, 6]), roughness: .95 });
const M_DARK = new THREE.MeshStandardMaterial({ color: 0x2a1c12, roughness: 1 });
const M_WOOD = new THREE.MeshStandardMaterial({ color: 0x6a4424, roughness: .85 });
const M_GOLD = new THREE.MeshStandardMaterial({ color: 0xe3b84a, roughness: .3, metalness: .85 });
const M_RED = new THREE.MeshStandardMaterial({ color: 0x9e1f17, roughness: .8 });
const M_PURP = new THREE.MeshStandardMaterial({ color: 0x5a1a7a, roughness: .7, side: THREE.DoubleSide });
const flags = [], braziers = []; let emperorBox = null;
const TIERS = 10, T0R = 16.4, TDR = 1.3, T0Y = 3.1, TDY = .9;
{
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(14.2, 14.2, 2.8, 96, 1, true), M_STONE);
  wall.material.side = THREE.DoubleSide; wall.position.y = 1.4; wall.receiveShadow = true; scene.add(wall);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(14.25, .14, 6, 96), M_STONE);
  trim.rotation.x = PI / 2; trim.position.y = 2.85; scene.add(trim);
  // ступени трибун (лате по профилю)
  const pts = [new THREE.Vector2(14.2, 2.8), new THREE.Vector2(T0R - .4, 2.8), new THREE.Vector2(T0R - .4, T0Y - .45)];
  for (let i = 0; i < TIERS; i++) { const r = T0R - .4 + i * TDR, y = T0Y - .45 + i * TDY; pts.push(new THREE.Vector2(r, y), new THREE.Vector2(r + TDR, y)); if (i < TIERS - 1) pts.push(new THREE.Vector2(r + TDR, y + TDY)); }
  const rEnd = T0R - .4 + TIERS * TDR, yEnd = T0Y - .45 + (TIERS - 1) * TDY;
  pts.push(new THREE.Vector2(rEnd, yEnd + 3.2), new THREE.Vector2(rEnd + 1.5, yEnd + 3.2), new THREE.Vector2(rEnd + 1.5, 0));
  const lathe = new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p.x, p.y)), 128), M_STAND);
  lathe.material.side = THREE.DoubleSide; lathe.receiveShadow = true; scene.add(lathe);
  // колоннада наверху
  const colG = new THREE.CylinderGeometry(.32, .38, 4.2, 10);
  const N = 64, cols = new THREE.InstancedMesh(colG, M_STONE, N);
  const mtx = new THREE.Matrix4();
  for (let i = 0; i < N; i++) { const a = i / N * TAU; mtx.makeTranslation(cos(a) * (rEnd - .2), yEnd + 2.1 + 3.2, sin(a) * (rEnd - .2)); cols.setMatrixAt(i, mtx); }
  scene.add(cols);
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(rEnd + 1.5, rEnd + 1.5, 1.1, 128, 1, true), M_STONE);
  ring.material.side = THREE.DoubleSide; ring.position.y = yEnd + 3.2 + 4.3; scene.add(ring);
  // флаги на шестах
  const poleG = new THREE.CylinderGeometry(.06, .06, 4, 6), flagG = new THREE.PlaneGeometry(1.6, .9);
  flagG.translate(.8, 1.4, 0);
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * TAU + .1, r = rEnd + .6;
    const pole = new THREE.Mesh(poleG, M_WOOD); pole.position.set(cos(a) * r, yEnd + 3.2 + 4.8 + 2, sin(a) * r); scene.add(pole);
    const f = new THREE.Mesh(flagG, new THREE.MeshStandardMaterial({ color: [0x9e1f17, 0xe3b84a, 0x5a1a7a, 0xf2ede0][i % 4], side: THREE.DoubleSide, roughness: .8 }));
    f.position.copy(pole.position); f.rotation.y = -a + PI / 2; f.userData.flag = i; scene.add(f); flags.push(f);
  }
  // знамёна на стене арены
  const bG = new THREE.PlaneGeometry(1.1, 2.2), bM = new THREE.MeshStandardMaterial({ map: bannerTex, roughness: .9 });
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * TAU + PI / 12; if (abs(angDiff(a, 0)) < .3 || abs(angDiff(a, PI)) < .3 || abs(angDiff(a, PI / 2)) < .35) continue;
    const b = new THREE.Mesh(bG, bM); b.position.set(cos(a) * 14.12, 1.55, sin(a) * 14.12); b.lookAt(0, 1.55, 0); scene.add(b);
  }
  // ворота
  for (const a of [0, PI]) {
    const g = new THREE.Group(); g.position.set(cos(a) * 14.05, 0, sin(a) * 14.05); g.lookAt(0, 0, 0); scene.add(g);
    const hole = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.6, .3), M_DARK); hole.position.y = 1.3; g.add(hole);
    const arch = new THREE.Mesh(new THREE.TorusGeometry(1.6, .22, 8, 20, PI), M_STONE); arch.position.y = 2.3; arch.position.z = .1; g.add(arch);
    for (let k = -3; k <= 3; k++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(.09, 2.5, .09), M_WOOD); bar.position.set(k * .45, 1.25, .18); bar.castShadow = true; g.add(bar); }
    for (let k = 0; k < 3; k++) { const bar = new THREE.Mesh(new THREE.BoxGeometry(3.1, .09, .09), M_WOOD); bar.position.set(0, .5 + k * .8, .2); g.add(bar); }
  }
  // ложа императора
  {
    const a = PI / 2, g = new THREE.Group(); g.position.set(cos(a) * (T0R + 1.2), T0Y + .3, sin(a) * (T0R + 1.2)); g.lookAt(0, T0Y, 0); scene.add(g);
    const base = new THREE.Mesh(new THREE.BoxGeometry(6, .5, 3.2), M_STONE); base.position.set(0, 0, 0); g.add(base);
    const front = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1, .25), M_PURP); front.position.set(0, .4, 1.5); g.add(front);
    for (const s of [-2.8, 2.8]) for (const z of [-1.3, 1.3]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.13, .13, 3.6, 10), M_GOLD); p.position.set(s, 2, z); g.add(p); }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(6.4, .25, 3.4), M_PURP); roof.position.y = 3.85; g.add(roof);
    const rim = new THREE.Mesh(new THREE.BoxGeometry(6.5, .2, 3.5), M_GOLD); rim.position.y = 3.7; g.add(rim);
    emperorBox = g;
  }
  // жаровни
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU + PI / 6, g = new THREE.Group(); g.position.set(cos(a) * 13.3, 0, sin(a) * 13.3); scene.add(g);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(.08, .18, 1.1, 8), M_DARK); leg.position.y = .55; g.add(leg);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(.5, .25, .35, 12), new THREE.MeshStandardMaterial({ color: 0x5a3a20, metalness: .6, roughness: .5 })); bowl.position.y = 1.2; bowl.castShadow = true; g.add(bowl);
    braziers.push(new THREE.Vector3(g.position.x, 1.45, g.position.z));
  }
}

// ---------------------------------------------------------------- зрители (инстансы + шейдер для прыжков)
const crowdU = { uT: { value: 0 }, uEx: { value: .2 } };
function crowdMat(color) {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
  m.onBeforeCompile = sh => {
    sh.uniforms.uT = crowdU.uT; sh.uniforms.uEx = crowdU.uEx;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float aPh; uniform float uT; uniform float uEx; varying float vArm;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        float sp = 5. + fract(aPh * 7.31) * 4.;
        float j = max(0., sin(uT * sp + aPh * 6.283));
        float fan = step(.82, fract(aPh * 13.7));
        float ex = clamp(uEx + fan * .25, 0., 1.);
        transformed.y += .03 * sin(uT * 1.3 + aPh * 20.) + j * j * .32 * ex;
        #ifdef IS_ARM
          float up = clamp(ex * 1.6 * (.4 + .6 * j) + fan * .5, 0., 1.);
          transformed.y = .62 + (transformed.y - .62) * up;
          transformed.x += sin(uT * 7. + aPh * 9.) * .05 * up * (transformed.y - .62);
        #endif`);
  };
  return m;
}
let crowdN = 0;
{
  const people = [];
  for (let t = 0; t < TIERS; t++) {
    const r = T0R + .25 + t * TDR, y = T0Y - .45 + t * TDY;
    const n = floor(TAU * r / .62);
    for (let k = 0; k < n; k++) {
      const a = (k + (t % 2) * .5) / n * TAU;
      if (abs(angDiff(a, PI / 2)) < .24 && t < 4) continue;              // ложа
      if ((abs(angDiff(a, 0)) < .1 || abs(angDiff(a, PI)) < .1)) continue; // проходы
      if (rnd() < .07) continue;
      people.push([cos(a) * r, y, sin(a) * r, a]);
    }
  }
  crowdN = people.length;
  const bodyG = new THREE.CylinderGeometry(.17, .23, .62, 7); bodyG.translate(0, .31, 0);
  const headG = new THREE.IcosahedronGeometry(.13, 1); headG.translate(0, .76, 0);
  const arm1 = new THREE.BoxGeometry(.07, .42, .07); arm1.translate(0, .21, 0); arm1.rotateZ(.35); arm1.translate(-.17, .62, 0);
  const arm2 = new THREE.BoxGeometry(.07, .42, .07); arm2.translate(0, .21, 0); arm2.rotateZ(-.35); arm2.translate(.17, .62, 0);
  const armG = mergeGeometries([arm1, arm2]);
  const ph = new Float32Array(crowdN); for (let i = 0; i < crowdN; i++) ph[i] = rnd();
  const SK = [0xe8c4a0, 0xd6a37c, 0xb98058, 0x8d5a3c, 0xf0d0b0, 0x6a4430];
  const CL = [0xf2ede0, 0xe8dcc0, 0xb3261e, 0x2f5a8a, 0xd9a440, 0x4a7a3a, 0x7a3a8a, 0xc96a2a, 0xffffff, 0x8a6a4a];
  const mk = (g, isArm) => {
    const m = crowdMat(); if (isArm) m.defines = { IS_ARM: 1 };
    const im = new THREE.InstancedMesh(g, m, crowdN); g.setAttribute("aPh", new THREE.InstancedBufferAttribute(ph, 1));
    im.frustumCulled = false; scene.add(im); return im;
  };
  const body = mk(bodyG), head = mk(headG), arms = mk(armG, 1);
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), c = new THREE.Color();
  people.forEach(([x, y, z, a], i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -a - PI / 2);
    const sc = .9 + rnd() * .2; s.set(sc, sc, sc);
    mtx.compose(new THREE.Vector3(x, y, z), q, s);
    body.setMatrixAt(i, mtx); head.setMatrixAt(i, mtx); arms.setMatrixAt(i, mtx);
    body.setColorAt(i, c.setHex(pick(CL))); const sk = pick(SK); head.setColorAt(i, c.setHex(sk)); arms.setColorAt(i, c.setHex(sk));
  });
}
// император
let emperor = null;

// ---------------------------------------------------------------- частицы
const dotTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, "#fff"); g.addColorStop(.4, "rgba(255,255,255,.8)"); g.addColorStop(1, "rgba(255,255,255,0)"); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
class Parts {
  constructor(n, additive) {
    this.n = n; this.i = 0;
    this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.c = new Float32Array(n * 3);
    this.life = new Float32Array(n); this.max = new Float32Array(n); this.size = new Float32Array(n); this.a = new Float32Array(n); this.g = new Float32Array(n); this.drag = new Float32Array(n);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(this.p, 3)); geo.setAttribute("color", new THREE.BufferAttribute(this.c, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(this.size, 1)); geo.setAttribute("aA", new THREE.BufferAttribute(this.a, 1));
    this.geo = geo;
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: dotTex }, uS: { value: 1 } }, transparent: true, depthWrite: false, vertexColors: true,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: "attribute float aSize; attribute float aA; varying vec3 vC; varying float vA; uniform float uS; void main(){ vC = color; vA = aA; vec4 mv = modelViewMatrix * vec4(position,1.); gl_PointSize = aSize * uS / -mv.z; gl_Position = projectionMatrix * mv; }",
      fragmentShader: "uniform sampler2D map; varying vec3 vC; varying float vA; void main(){ vec4 t = texture2D(map, gl_PointCoord); gl_FragColor = vec4(vC, t.a * vA); if (gl_FragColor.a < .01) discard; }",
    });
    this.mat = mat;
    this.obj = new THREE.Points(geo, mat); this.obj.frustumCulled = false; scene.add(this.obj);
  }
  emit(x, y, z, vx, vy, vz, life, size, col, grav, drag) {
    const i = this.i; this.i = (i + 1) % this.n;
    this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3);
    const c = col instanceof THREE.Color ? col : tmpC.setHex(col); this.c.set([c.r, c.g, c.b], i * 3);
    this.life[i] = this.max[i] = life; this.size[i] = size; this.g[i] = grav; this.drag[i] = drag || 0;
  }
  update(dt) {
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) { this.a[i] = 0; continue; }
      this.life[i] -= dt; const k = i * 3, d = 1 - this.drag[i] * dt;
      this.v[k + 1] -= this.g[i] * dt; this.v[k] *= d; this.v[k + 1] *= d; this.v[k + 2] *= d;
      this.p[k] += this.v[k] * dt; this.p[k + 1] += this.v[k + 1] * dt; this.p[k + 2] += this.v[k + 2] * dt;
      if (this.p[k + 1] < 0.02) { this.p[k + 1] = .02; this.v[k + 1] *= -.3; this.v[k] *= .6; this.v[k + 2] *= .6; }
      const t = this.life[i] / this.max[i]; this.a[i] = min(1, t * 2.2);
    }
    for (const n of ["position", "color", "aSize", "aA"]) this.geo.attributes[n].needsUpdate = true;
    this.mat.uniforms.uS.value = H * renderer.getPixelRatio() * .5;
  }
}
const tmpC = new THREE.Color();
const sparks = new Parts(260, true), dust = new Parts(220, false), petals = new Parts(400, false), fire = new Parts(160, true);
function sparkBurst(p, n, col, spd) {
  for (let i = 0; i < n; i++) { const a = rnd() * TAU, b = rnd() * PI - PI / 2, s = spd * (.4 + rnd() * .8); sparks.emit(p.x, p.y, p.z, cos(a) * cos(b) * s, sin(b) * s + 2, sin(a) * cos(b) * s, .25 + rnd() * .3, .06 + rnd() * .05, col, 9, 1.5); }
}
function dustPuff(x, z, n, s) { for (let i = 0; i < n; i++) { const a = rnd() * TAU, v = (.5 + rnd()) * s; dust.emit(x + cos(a) * .2, .1, z + sin(a) * .2, cos(a) * v, .3 + rnd() * .6, sin(a) * v, .6 + rnd() * .6, .5 + rnd() * .5, 0xc9a370, -.2, 2.5); } }

// ---------------------------------------------------------------- бойцы (модель из простых фигур)
const mat = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: .75 }, o || {}));
function grp(parent, x, y, z) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }
function mesh(parent, geo, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; }
function limbG(r, len) { const g = new THREE.CapsuleGeometry(r, len, 4, 10); g.translate(0, -(len / 2 + r * .5), 0); return g; }
function shieldTex(col, gold) {
  return canvasTex(256, 256, (x, w) => {
    const c = "#" + col.toString(16).padStart(6, "0");
    x.fillStyle = c; x.fillRect(0, 0, w, w);
    x.strokeStyle = gold ? "#f3d070" : "#e3b84a"; x.lineWidth = 10; x.beginPath(); x.arc(128, 128, 112, 0, TAU); x.stroke();
    x.lineWidth = 6; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; x.beginPath(); x.moveTo(128 + cos(a) * 40, 128 + sin(a) * 40); x.lineTo(128 + cos(a) * 100, 128 + sin(a) * 100); x.stroke(); }
    x.beginPath(); x.arc(128, 128, 70, 0, TAU); x.stroke();
    for (let i = 0; i < 2000; i++) { x.fillStyle = `rgba(0,0,0,${rnd() * .08})`; x.fillRect(rnd() * w, rnd() * w, 2, 2); }
  });
}
function makeWeapon(type, metal, glow) {
  const g = new THREE.Group(), steel = glow, grip = mat(0x4a2a14), wood = mat(0x7a5030);
  const cylZ = (r1, r2, len, m, z) => { const geo = new THREE.CylinderGeometry(r1, r2, len, 8); geo.rotateX(PI / 2); return mesh(g, geo, m, 0, 0, z); };
  if (type === "sword") {
    cylZ(.028, .028, .16, grip, 0); mesh(g, new THREE.SphereGeometry(.045, 8, 6), metal, 0, 0, -.1);
    mesh(g, new THREE.BoxGeometry(.2, .04, .05), metal, 0, 0, .09);
    mesh(g, new THREE.BoxGeometry(.075, .016, .6), steel, 0, 0, .42);
    const tip = new THREE.ConeGeometry(.038, .14, 4); tip.rotateX(PI / 2); tip.rotateZ(PI / 4); tip.scale(1, .22, 1); mesh(g, tip, steel, 0, 0, .79);
  } else if (type === "spear") {
    cylZ(.03, .03, 2.3, wood, .35);
    for (const x of [-.09, 0, .09]) { const c = new THREE.ConeGeometry(.025, .32, 6); c.rotateX(PI / 2); mesh(g, c, steel, x, 0, 1.62 + (x ? -.05 : 0)); }
    mesh(g, new THREE.BoxGeometry(.24, .03, .04), steel, 0, 0, 1.45);
  } else if (type === "axe") {
    cylZ(.032, .032, 1.05, wood, .3);
    const head = new THREE.CylinderGeometry(.28, .28, .04, 16, 1, false, -PI * .35, PI * .7); head.rotateZ(PI / 2);
    mesh(g, head, steel, 0, 0, .7).position.x = -.06;
    mesh(g, new THREE.BoxGeometry(.12, .07, .14), metal, 0, 0, .72);
  } else if (type === "hammer") {
    cylZ(.04, .04, 1.25, wood, .4);
    mesh(g, new THREE.BoxGeometry(.3, .3, .5), steel, 0, 0, 1.0).rotation.x = PI / 2;
    mesh(g, new THREE.BoxGeometry(.34, .06, .06), metal, 0, 0, .78);
  }
  return g;
}
function makeHelm(type, head, metal, crestM) {
  const hs = new THREE.SphereGeometry(.16, 16, 10, 0, TAU, 0, PI * .55);
  if (type === "galea" || type === "lion" || type === "crown") {
    mesh(head, hs, metal, 0, .02, 0);
    const brim = new THREE.CylinderGeometry(.2, .2, .025, 18); mesh(head, brim, metal, 0, -.02, -.02);
    const ch1 = new THREE.BoxGeometry(.04, .14, .1); mesh(head, ch1, metal, .13, -.07, .04); mesh(head, ch1, metal, -.13, -.07, .04);
    const crest = new THREE.TorusGeometry(.16, type === "lion" ? .055 : .04, 6, 16, PI); crest.rotateY(PI / 2);
    const cm = mesh(head, crest, crestM, 0, .06, 0); cm.scale.set(1, type === "crown" ? 1.35 : 1.15, 1.1);
    if (type === "lion") { const grill = new THREE.SphereGeometry(.15, 10, 8, -PI * .3, PI * .6, PI * .3, PI * .35); mesh(head, grill, mat(0x222222, { metalness: .8, roughness: .4, wireframe: true }), 0, 0, .01); }
  } else if (type === "great") {
    mesh(head, new THREE.CylinderGeometry(.16, .155, .3, 14), metal, 0, .02, 0);
    mesh(head, new THREE.SphereGeometry(.16, 14, 6, 0, TAU, 0, PI / 2), metal, 0, .17, 0);
    mesh(head, new THREE.BoxGeometry(.2, .025, .03), mat(0x111111), 0, .03, .15);
    mesh(head, new THREE.BoxGeometry(.025, .12, .03), mat(0x111111), 0, -.05, .155);
  } else if (type === "hood") {
    const h = mesh(head, new THREE.SphereGeometry(.165, 14, 10), crestM, 0, .02, -.02); h.scale.set(1, 1.08, 1.05);
    mesh(head, new THREE.BoxGeometry(.24, .08, .04), mat(0x111111), 0, -.05, .135);
  } else if (type === "horn") {
    mesh(head, hs, metal, 0, .02, 0);
    for (const s of [-1, 1]) { const c = new THREE.ConeGeometry(.05, .3, 8); c.translate(0, .15, 0); const m = mesh(head, c, crestM, s * .14, .08, 0); m.rotation.z = -s * 1.1; m.rotation.x = -.3; }
  }
}
function buildFighter(spec) {
  const S = spec.scale || 1;
  const skin = mat(spec.skin, { roughness: .6 }), cloth = mat(spec.cloth, { roughness: .9 });
  const metal = mat(spec.metal, { metalness: .8, roughness: .35 }), crestM = mat(spec.crest, { roughness: .9 });
  const blade = mat(spec.gold ? 0xf0e0b0 : 0xd8dde2, { metalness: .95, roughness: .22, emissive: 0x000000 });
  const leather = mat(0x5a3a20);
  const root = new THREE.Group(); root.scale.setScalar(S);
  const body = grp(root, 0, 0, 0), hips = grp(body, 0, .98, 0);
  // юбка-туника и пояс
  const skirt = new THREE.CylinderGeometry(.19, .27, .34, 12); mesh(hips, skirt, cloth, 0, -.1, 0);
  mesh(hips, new THREE.CylinderGeometry(.2, .2, .08, 12), leather, 0, .06, 0);
  const spine = grp(hips, 0, .08, 0);
  const torsoG = new THREE.CapsuleGeometry(.19, .26, 4, 12); torsoG.scale(1.3, 1, .8);
  const bare = !spec.player && (spec.weapon === "dual" || spec.weapon === "spear" || spec.weapon === "hammer");
  mesh(spine, torsoG, bare ? skin : metal, 0, .3, 0);
  if (!bare) { mesh(spine, new THREE.CylinderGeometry(.255, .25, .1, 14), metal, 0, .09, 0).scale.z = .82; }
  else { const strap = new THREE.BoxGeometry(.06, .6, .32); const st = mesh(spine, strap, leather, 0, .3, 0); st.rotation.z = .6; }
  const neck = grp(spine, 0, .6, 0);
  mesh(neck, new THREE.CylinderGeometry(.06, .07, .1, 8), skin, 0, .02, 0);
  const head = grp(neck, 0, .17, 0);
  mesh(head, new THREE.SphereGeometry(.13, 16, 12), skin);
  const eyeM = mat(0x1a120c, { roughness: .4 }), eyeG = new THREE.SphereGeometry(.019, 8, 6);
  for (const s of [-1, 1]) { mesh(head, eyeG, eyeM, s * .048, .015, .118); mesh(head, new THREE.BoxGeometry(.05, .012, .02), eyeM, s * .05, .05, .115).rotation.z = s * -.15; }
  mesh(head, new THREE.ConeGeometry(.02, .06, 6), skin, 0, -.015, .13).rotation.x = PI / 2;
  if (spec.hair) mesh(head, new THREE.SphereGeometry(.14, 12, 8, 0, TAU, 0, PI * .5), mat(spec.hair), 0, .015, -.01);
  if (spec.beard) mesh(head, new THREE.SphereGeometry(.085, 10, 8), mat(spec.beard), 0, -.1, .06).scale.set(1, 1.2, .55);
  makeHelm(spec.helm, head, metal, crestM);
  const arm = (side) => {
    const sh = grp(spine, side * .3, .5, 0);
    if (!bare || spec.player) mesh(sh, new THREE.SphereGeometry(.11, 10, 8, 0, TAU, 0, PI / 2), metal, 0, .02, 0).scale.set(1.1, .8, 1);
    mesh(sh, limbG(.065, .2), side < 0 && !bare ? metal : skin);
    const el = grp(sh, 0, -.31, 0);
    mesh(el, limbG(.056, .18), skin);
    mesh(el, new THREE.CylinderGeometry(.068, .062, .14, 8), leather, 0, -.15, 0);
    const hand = grp(el, 0, -.3, 0);
    mesh(hand, new THREE.SphereGeometry(.065, 8, 6), skin);
    return { sh, el, hand };
  };
  const R = arm(-1), L = arm(1);
  const weapon = makeWeapon(spec.weapon === "dual" ? "sword" : spec.weapon, metal, blade); R.hand.add(weapon);
  let weapon2 = null;
  if (spec.weapon === "dual") { weapon2 = makeWeapon("sword", metal, blade); L.hand.add(weapon2); }
  // щит висит на корпусе и сам ставится в позу
  let shield = null;
  if (spec.shield !== "none") {
    shield = grp(spine, .3, .3, .3);
    const face = mat(0xffffff, { map: shieldTex(spec.shCol || spec.cloth, spec.gold), roughness: .7 });
    if (spec.shield === "round") {
      const d = new THREE.CylinderGeometry(.44, .44, .05, 28); d.rotateX(PI / 2);
      const sm = new THREE.Mesh(d, [mat(0x5a3a20), face, mat(0x3a2410)]); sm.castShadow = true; shield.add(sm);
      const rim = new THREE.TorusGeometry(.44, .025, 6, 28); mesh(shield, rim, metal, 0, 0, 0);
      mesh(shield, new THREE.SphereGeometry(.09, 12, 8, 0, TAU, 0, PI / 2), metal, 0, 0, .025).rotation.x = PI / 2;
    } else {
      const geo = new THREE.BoxGeometry(.72, 1.2, .06);
      const sm = new THREE.Mesh(geo, [mat(0x5a3a20), mat(0x5a3a20), mat(0x5a3a20), mat(0x5a3a20), face, mat(0x3a2410)]); sm.castShadow = true; shield.add(sm);
      mesh(shield, new THREE.SphereGeometry(.1, 12, 8, 0, TAU, 0, PI / 2), metal, 0, 0, .03).rotation.x = PI / 2;
      for (const y of [-.58, .58]) mesh(shield, new THREE.BoxGeometry(.74, .04, .07), metal, 0, y, 0);
    }
  }
  const leg = (side) => {
    const hp = grp(hips, side * .11, -.06, 0);
    mesh(hp, limbG(.08, .3), skin);
    const kn = grp(hp, 0, -.45, 0);
    mesh(kn, limbG(.066, .28), skin);
    mesh(kn, new THREE.CylinderGeometry(.08, .07, .26, 8), metal, 0, -.18, .015);
    const ft = mesh(kn, new THREE.BoxGeometry(.11, .07, .24), leather, 0, -.43, .05);
    return { hp, kn };
  };
  const LL = leg(1), LR = leg(-1);
  return { root, body, hips, spine, head, neck, R, L, LL, LR, weapon, weapon2, shield, blade, metal };
}

// позы: углы суставов; поза собирается из базовой и подмешивается к текущей
const POSE_KEYS = ["sp", "sy", "sr", "rx", "ry", "rz", "re", "rw", "lx", "ly", "lz", "le", "lw", "shx", "shy", "shz", "shr", "shp", "hl", "hr", "kl", "kr", "by", "bp", "br", "hy", "rot"];
const P = (o) => Object.assign({ sp: .06, sy: -.2, sr: 0, rx: -.55, ry: 0, rz: -.2, re: -1.1, rw: .95, lx: -.5, ly: 0, lz: .25, le: -1.2, lw: 0,
  shx: .26, shy: .26, shz: .34, shr: -.35, shp: 0, hl: -.25, hr: .2, kl: .35, kr: .4, by: -.04, bp: 0, br: 0, hy: 0, rot: 0 }, o);
const POSES = {
  guard: P({}),
  guardS: P({ lx: -.6, le: -1.4 }), // без щита: вторая рука тоже вперёд
  block: P({ sp: .18, sy: -.05, rx: -.2, rz: -.35, re: -1.4, lx: -1.1, lz: -.1, le: -1.3, shx: .05, shy: .42, shz: .42, shr: -.05, shp: -.1, hl: -.35, hr: .3, kl: .55, kr: .55, by: -.1 }),
  blockN: P({ sp: .1, rx: -1.0, ry: .6, rz: -.6, re: -.9, rw: 1.2, lx: -1.0, ly: -.4, lz: .5, le: -.9, lw: 1.2, hl: -.35, hr: .3, kl: .5, kr: .5, by: -.08 }),
  slashR_w: P({ sp: .05, sy: -.9, rx: -.9, ry: -.6, rz: -1.35, re: -.5, rw: 1.15, hl: -.3, hr: .3, kl: .4, kr: .3 }),
  slashR_a: P({ sp: .12, sy: .75, rx: -.2, ry: 2.3, rz: -1.35, re: -.15, rw: 1.15, hl: -.5, hr: .4, kl: .3, kr: .5, by: -.1 }),
  slashL_w: P({ sp: .05, sy: .7, rx: -.3, ry: 2.2, rz: -1.3, re: -.6, rw: 1.4, hl: -.4, hr: .35, kl: .3, kr: .5 }),
  slashL_a: P({ sp: .12, sy: -.85, rx: -.6, ry: -.4, rz: -1.35, re: -.15, rw: 1.15, hl: -.3, hr: .45, kl: .45, kr: .35, by: -.1 }),
  over_w: P({ sp: -.25, sy: -.35, rx: -2.9, ry: 0, rz: -.25, re: -1.2, rw: .3, hl: -.1, hr: .35, kl: .2, kr: .5, by: .02 }),
  over_a: P({ sp: .45, sy: .1, rx: -1.25, ry: .1, rz: -.1, re: -.05, rw: .25, hl: -.75, hr: .55, kl: .7, kr: .6, by: -.22 }),
  thrust_w: P({ sp: -.05, sy: -.7, rx: -.4, rz: -.4, re: -1.9, rw: .8, hl: -.1, hr: .45, kl: .3, kr: .5 }),
  thrust_a: P({ sp: .25, sy: .35, rx: -1.5, rz: -.05, re: -.05, rw: 1.5, hl: -.8, hr: .6, kl: .6, kr: .2, by: -.15 }),
  spin_w: P({ sp: .1, sy: -1.1, rx: -.6, ry: -.8, rz: -1.4, re: -.3, rw: 1.2, hl: -.3, hr: .3, kl: .6, kr: .6, by: -.12 }),
  spin_a: P({ sp: .1, sy: 0, rx: -.2, ry: 1.0, rz: -1.45, re: -.05, rw: 1.2, hl: -.3, hr: .3, kl: .5, kr: .5, by: -.1 }),
  bash_w: P({ sp: -.05, sy: -.6, lx: -.5, lz: .1, le: -1.4, shx: .3, shy: .3, shz: .1, shr: -.9, hl: -.1, hr: .4, kl: .4, kr: .5 }),
  bash_a: P({ sp: .3, sy: .35, lx: -1.2, lz: -.1, le: -1.3, shx: .05, shy: .4, shz: .6, shr: 0, hl: -.8, hr: .5, kl: .6, kr: .2, by: -.12 }),
  slam_w: P({ sp: -.35, sy: 0, rx: -3.1, ry: 0, rz: -.1, re: -.6, rw: .2, lx: -3.0, lz: .1, le: -.6, hl: -.2, hr: .2, kl: .2, kr: .2, by: .05 }),
  slam_a: P({ sp: .7, sy: 0, rx: -1.0, rz: -.1, re: 0, rw: .2, lx: -1.0, lz: .1, le: 0, hl: -.9, hr: .7, kl: .9, kr: .9, by: -.35 }),
  hit: P({ sp: -.35, sy: .3, rx: -.2, rz: -.6, re: -.8, lx: -.2, lz: .7, le: -.6, hl: .1, hr: .3, kl: .4, kr: .3, by: -.05 }),
  stagger: P({ sp: -.45, sy: .5, sr: .15, rx: .1, rz: -.9, re: -.4, lx: .2, lz: 1.0, le: -.3, shx: .45, shy: .1, shz: .1, shr: -1.2, hl: .2, hr: -.4, kl: .5, kr: .2, by: -.12 }),
  dodge: P({ sp: .5, sy: 0, rx: -.4, rz: -.5, re: -1.3, lx: -.6, lz: .4, le: -1.4, hl: -1.1, hr: -.2, kl: 1.4, kr: 1.3, by: -.42 }),
  kneel: P({ sp: .55, sy: 0, sr: .05, rx: .15, ry: 0, rz: -.15, re: -.3, rw: 1.4, lx: .1, lz: .2, le: -.2, shx: .45, shy: -.3, shz: .2, shr: -.6, shp: .8, hl: -1.55, hr: .1, kl: 1.6, kr: 2.3, by: -.5, hy: .3 }),
  victory: P({ sp: -.15, sy: 0, rx: -3.05, ry: 0, rz: -.15, re: -.1, rw: 0, lx: -.3, lz: .9, le: -.6, hl: -.1, hr: .15, kl: .1, kr: .1, by: 0, hy: -.15 }),
  roar: P({ sp: -.3, sy: 0, rx: -.6, rz: -1.2, re: -.8, lx: -.6, lz: 1.2, le: -.8, shr: -1.2, shx: .5, hl: -.35, hr: .35, kl: .6, kr: .6, by: -.12, hy: -.35 }),
  sit: P({ sp: -.05, sy: 0, rx: -.3, rz: -.1, re: -1.4, lx: -.3, lz: .1, le: -1.4, hl: -1.5, hr: -1.5, kl: 1.5, kr: 1.5, by: -.48 }),
};
function applyPose(f, p) {
  const m = f.m;
  m.spine.rotation.set(p.sp, p.sy, p.sr);
  m.head.rotation.set(p.hy, -p.sy * .6, 0);
  m.R.sh.rotation.set(p.rx, p.ry, p.rz); m.R.el.rotation.x = p.re; m.R.hand.rotation.x = p.rw;
  m.L.sh.rotation.set(p.lx, p.ly, p.lz); m.L.el.rotation.x = p.le; m.L.hand.rotation.x = p.lw;
  if (m.shield) { m.shield.position.set(p.shx, p.shy, p.shz); m.shield.rotation.set(p.shp, p.shr, 0); }
  m.LL.hp.rotation.x = p.hl; m.LR.hp.rotation.x = p.hr; m.LL.kn.rotation.x = p.kl; m.LR.kn.rotation.x = p.kr;
  m.body.position.y = p.by; m.body.rotation.set(p.bp, p.rot, p.br);
}

// ---------------------------------------------------------------- боец
let fid = 0;
class Fighter {
  constructor(spec, isP) {
    this.spec = spec; this.isP = isP; this.id = ++fid;
    this.m = buildFighter(spec); scene.add(this.m.root);
    this.S = spec.scale || 1; this.radius = .45 * this.S;
    this.x = 0; this.z = 0; this.yaw = 0; this.vx = 0; this.vz = 0;
    this.pose = P({}); this.state = "idle"; this.t = 0; this.move = null; this.phase = ""; this.hitDone = false; this.combo = 0;
    this.blocking = false; this.blockT = 9; this.stDelay = 0; this.iframe = false; this.walk = 0; this.mvAmt = 0; this.atkN = 0;
    this.hasShield = spec.shield !== "none";
    this.reset();
  }
  reset() {
    const s = this.spec;
    if (this.isP) {
      this.maxHp = 100 + 15 * save.up.armor; this.maxSt = 100 + 12 * save.up.stam; this.regen = 34 + 4 * save.up.stam;
      this.dmg = 10 * (1 + .12 * save.up.sword); this.spd = 4.1; this.blockMul = 1 - .12 * save.up.shield;
    } else { this.maxHp = s.hp; this.maxSt = 100; this.regen = 30; this.dmg = s.dmg; this.spd = s.spd; this.blockMul = s.shield === "tower" ? .55 : .9; }
    this.hp = this.maxHp; this.st = this.maxSt; this.state = "idle"; this.move = null; this.blocking = false; this.riposte = 0; this.queue = []; this.phase2 = false;
    this.speedMul = 1;
  }
  get alive() { return this.state !== "down"; }
  dist(o) { return hypot(o.x - this.x, o.z - this.z); }
  angTo(o) { return atan2(o.x - this.x, o.z - this.z); }
  useSt(v) { this.st -= v; this.stDelay = .7; }
  canAct() { return this.state === "idle" || (this.state === "atk" && this.phase === "rec" && this.t > this.move.rec * .55); }
  attack(key) {
    const mv = MOVES[key]; if (!mv) return false;
    if (this.st <= 4) { if (this.isP) callout("Out of stamina", "", .7); return false; }
    this.move = mv; this.mkey = key; this.state = "atk"; this.phase = "wind"; this.t = 0; this.hitDone = false; this.blocking = false; this.atkN++;
    const wm = this.isP ? 1 : this.spec.windMul * (this.phase2 ? .82 : 1) * (1 + rnd() * .3);
    this.wind = mv.wind * wm;
    this.useSt(mv.st);
    if (mv.red) { glowWeapon(this, 0xff2200); sfx.warn(); }
    else if (!this.isP) glowWeapon(this, 0x664422);
    return true;
  }
  dodge(dx, dz) {
    if (this.st < 10) return false;
    const l = hypot(dx, dz) || 1; this.ddx = dx / l; this.ddz = dz / l;
    this.state = "dodge"; this.t = 0; this.blocking = false; this.useSt(20); sfx.whoosh(.6);
    dustPuff(this.x, this.z, 6, 1.2);
    return true;
  }
  stun(t, kind) { this.state = kind || "stagger"; this.t = 0; this.stunT = t; this.blocking = false; this.move = null; glowWeapon(this, 0); }
}
function glowWeapon(f, hex) {
  f.m.blade.emissive.setHex(hex || 0); f.m.blade.emissiveIntensity = hex ? 1.6 : 0;
}

// ---------------------------------------------------------------- звук
const sfx = {
  clang() { Kit.tone(1500 + rnd() * 300, .35, .09, "triangle"); Kit.tone(2900 + rnd() * 400, .22, .04, "square"); Kit.tone(820, .3, .06, "sine"); Kit.noise(.08, .25, 3800, 1.5); },
  parry() { Kit.tone(1900, .6, .12, "triangle"); Kit.tone(2850, .5, .07, "sine"); Kit.tone(3800, .4, .04, "square"); Kit.noise(.12, .3, 5000, 2); },
  hit() { Kit.noise(.14, .45, 380, .9); Kit.tone(140, .14, .25, "sine", 55); Kit.noise(.06, .2, 2200, 1); },
  whoosh(v) { Kit.noise(.2, .18 * (v || 1), 900, .6); Kit.noise(.15, .1 * (v || 1), 1800, .8, .04); },
  heavy() { Kit.noise(.32, .22, 500, .5); },
  warn() { Kit.tone(220, .4, .06, "sawtooth", 330); },
  slam() { Kit.tone(60, .6, .5, "sine", 30); Kit.noise(.5, .5, 200, .6); },
  horn() { Kit.tone(196, .9, .09, "sawtooth"); Kit.tone(294, .9, .07, "sawtooth", null, .02); Kit.tone(392, 1.2, .06, "sawtooth", null, .45); Kit.tone(294, 1.2, .07, "sawtooth", null, .45); },
  coin() { Kit.tone(988, .1, .12, "square"); Kit.tone(1319, .25, .1, "square", null, .08); },
  click() { Kit.tone(660, .06, .08, "triangle"); },
  roar(v) { Kit.noise(1.4, .14 * v, 600, .5); Kit.noise(1.1, .07 * v, 1100, .7, .1); },
  drum(v) { Kit.tone(75, .25, .3 * v, "sine", 42); Kit.noise(.08, .12 * v, 180, 1); },
  gasp() { Kit.noise(.9, .18, 900, .8); },
};
// гул толпы — непрерывный шум
let crowdAmb = null;
function crowdAudio() {
  const a = Kit.audio(); if (!a || crowdAmb) return;
  try {
    const len = a.sampleRate * 2, buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
    let b = 0; for (let i = 0; i < len; i++) { b = b * .97 + (rnd() * 2 - 1) * .1; d[i] = b * 2.5 + (rnd() * 2 - 1) * .1; }
    const s = a.createBufferSource(); s.buffer = buf; s.loop = true;
    const f = a.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 520; f.Q.value = .5;
    const g = a.createGain(); g.gain.value = 0;
    s.connect(f).connect(g).connect(a.destination); s.start();
    crowdAmb = { g, f, a };
  } catch (e) { }
}


// ---------------------------------------------------------------- музыка (синтез в реальном времени)
// ре минор: Dm – Bb – C – A. В меню арфа и струнные, в бою добавляются барабаны и труба с мелодией.
const mf = m => 440 * pow(2, (m - 69) / 12);
const CHORDS = [[50, 53, 57], [46, 50, 53], [48, 52, 55], [45, 49, 52]];       // Dm Bb C A (3-я октава)
const MEL = [[0, 74, 1.5], [1.5, 72, .5], [2, 70, 1], [3, 69, 1], [4, 70, 1.5], [5.5, 69, .5], [6, 67, 1], [7, 65, 1],
  [8, 67, 1], [9, 69, 1], [10, 72, 1], [11, 70, .5], [11.5, 69, .5], [12, 73, 2], [14, 69, 2],
  [16, 69, 1], [17, 74, 1], [18, 76, 1], [19, 77, 1], [20, 77, 1.5], [21.5, 76, .5], [22, 74, 2],
  [24, 72, 1], [25, 74, 1], [26, 76, 1], [27, 72, 1], [28, 73, 3], [31, 69, 1]];
const music = { on: false, beat: 0, next: 0, bpm: 96, fight: 0, fightT: 0, out: null, rev: null };
function musicInit() {
  const a = Kit.audio(); if (!a || music.out) return a;
  try {
    const out = a.createGain(); out.gain.value = .0001; out.connect(a.destination);
    // простой ревёрб из сгенерированного «зала»
    const len = a.sampleRate * 2.2, ir = a.createBuffer(2, len, a.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (rnd() * 2 - 1) * pow(1 - i / len, 3); }
    const rev = a.createConvolver(); rev.buffer = ir; const rg = a.createGain(); rg.gain.value = .35; rev.connect(rg).connect(out);
    music.out = out; music.rev = rev; music.next = a.currentTime + .1;
  } catch (e) { }
  return a;
}
function mNote(a, t, f, dur, vol, type, opts) {
  const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
  if (opts && opts.det) o.detune.value = opts.det;
  if (opts && opts.vib) { const l = a.createOscillator(), lg = a.createGain(); l.frequency.value = 5; lg.gain.value = f * .006; l.connect(lg).connect(o.frequency); l.start(t + .15); l.stop(t + dur + .3); }
  let node = o;
  if (opts && opts.lp) { const fl = a.createBiquadFilter(); fl.type = "lowpass"; fl.frequency.setValueAtTime(opts.lp, t); if (opts.lp2) fl.frequency.linearRampToValueAtTime(opts.lp2, t + min(dur, .25)); fl.Q.value = 1; o.connect(fl); node = fl; }
  const at = (opts && opts.at) || .01, rel = (opts && opts.rel) || .1;
  g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + at);
  if (opts && opts.pluck) g.gain.exponentialRampToValueAtTime(.0001, t + dur); else { g.gain.setValueAtTime(vol, t + max(at, dur - rel)); g.gain.linearRampToValueAtTime(.0001, t + dur + rel); }
  node.connect(g); g.connect(music.out); g.connect(music.rev);
  o.start(t); o.stop(t + dur + rel + .05);
}
function mDrum(a, t, f, vol, noiseVol) {
  const o = a.createOscillator(), g = a.createGain(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .45, t + .3);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + .45); o.connect(g).connect(music.out); o.start(t); o.stop(t + .5);
  if (noiseVol) Kit.noise(.12, noiseVol * (save.music ? 1 : 0), 250, .8, t - a.currentTime);
}
function musicTick() {
  if (!save.music || !save.sound) { if (music.out) music.out.gain.setTargetAtTime(.0001, music.out.context.currentTime, .3); return; }
  const a = musicInit(); if (!a || !music.out) return;
  const fightOn = mode === "fight" || mode === "pause";
  music.out.gain.setTargetAtTime(mode === "pause" ? .25 : .55, a.currentTime, .4);
  const spb = 60 / music.bpm;
  if (music.next < a.currentTime) music.next = a.currentTime + .05;
  while (music.next < a.currentTime + .25) {
    const t = music.next, b = music.beat, bar = floor(b / 4) % 8, bb = b % 4, ch = CHORDS[bar % 4];
    const intense = fightOn && fight && !fight.over;
    // струнные: аккорд на весь такт
    if (bb === 0) for (const m of ch) { mNote(a, t, mf(m + 12), spb * 4, .035, "sawtooth", { lp: 1100, at: .5, rel: .6, det: -6 }); mNote(a, t, mf(m + 12), spb * 4, .03, "sawtooth", { lp: 1100, at: .5, rel: .6, det: 7 }); }
    // бас
    if (bb === 0 || (intense && bb === 2)) mNote(a, t, mf(ch[0] - 12), spb * (intense ? 1.8 : 3.6), .16, "triangle", { at: .02, rel: .2 });
    // арфа: арпеджио восьмыми
    for (let h = 0; h < 2; h++) { const seq = [0, 1, 2, 1], m = ch[seq[(bb * 2 + h) % 4]] + 24; if (!intense || (bb * 2 + h) % 2 === 0) mNote(a, t + h * spb / 2, mf(m), spb * 1.2, intense ? .04 : .07, "triangle", { pluck: 1 }); }
    if (intense) {
      // боевые барабаны
      if (bb === 0) mDrum(a, t, 70, .5, .15);
      if (bb === 2) mDrum(a, t, 70, .35, .1);
      if (bb === 3) { mDrum(a, t, 110, .18); mDrum(a, t + spb / 2, 110, .22); }
      if (bb === 1) mDrum(a, t + spb / 2, 140, .12);
      // труба с мелодией
      const pos = (b % 32);
      for (const [s, m, l] of MEL) if (s >= pos && s < pos + 1) mNote(a, t + (s - pos) * spb, mf(m), l * spb * .95, .055, "sawtooth", { lp: 900, lp2: 2200, at: .04, rel: .12, vib: 1 });
    } else if (mode === "menu" || mode === "shop") {
      // в меню тихая флейта на второй половине
      const pos = b % 32;
      if (pos >= 16) for (const [s, m, l] of MEL) if (s >= pos && s < pos + 1) mNote(a, t + (s - pos) * spb, mf(m), l * spb, .04, "sine", { at: .08, rel: .2, vib: 1 });
    }
    music.beat++; music.next += spb;
  }
}
function fanfare(win) {
  if (!save.music || !save.sound) return;
  const a = musicInit(); if (!a || !music.out) return;
  const t = a.currentTime + .05;
  const seq = win ? [[0, 62, .3], [.3, 69, .3], [.6, 74, .3], [.9, 78, .9], [1.8, 81, 1.4]] : [[0, 69, .5], [.5, 68, .5], [1, 67, .5], [1.5, 62, 1.6]];
  for (const [s, m, l] of seq) { mNote(a, t + s, mf(m), l, .07, "sawtooth", { lp: 1200, lp2: 2600, at: .03, rel: .25, vib: 1 }); mNote(a, t + s, mf(m - 12), l, .05, "triangle", { at: .03, rel: .25 }); }
  if (win) for (const m of [62, 66, 69]) mNote(a, t + 1.8, mf(m), 1.6, .04, "sawtooth", { lp: 1400, at: .2, rel: .6 });
}
// ---------------------------------------------------------------- состояние игры
let mode = "boot", player = null, enemy = null, fight = null, lvl = 0;
const cam = { x: 0, y: 6, z: -12, tx: 0, ty: 1.2, tz: 0, shake: 0, fov: 0 };
let excite = .2, stopT = 0, slowT = 0, drumT = 0, drumN = 0;

function setFighters(i) {
  if (player) scene.remove(player.m.root);
  if (enemy) scene.remove(enemy.m.root);
  player = new Fighter(PLAYER, true);
  enemy = new Fighter(bossFor(i), false);
  placeStart();
}
function placeStart() {
  player.x = 0; player.z = -4.2; player.yaw = 0; enemy.x = 0; enemy.z = 4.2; enemy.yaw = PI;
  player.reset(); enemy.reset();
  for (const f of [player, enemy]) { f.pose = P({}); glowWeapon(f, 0); }
}
function newFight() {
  lvl = save.level;
  setFighters(lvl);
  fight = { t: 0, started: false, revived: false, hits: 0, parries: 0, taken: 0, over: false, endT: 0, introT: 0 };
}

// ---------------------------------------------------------------- ввод
const keys = new Set(), buf = { atk: -9, hv: -9, dg: -9 };
let blockKey = false, blockMouse = false, blockTouch = false, now = 0;
const joy = { on: false, id: null, ox: 0, oy: 0, x: 0, y: 0 };
let touchMode = false;
addEventListener("keydown", e => {
  if (e.repeat) { if (mode === "fight" && (e.code === "Space" || e.code.startsWith("Arrow"))) e.preventDefault(); return; }
  if (e.code === "Escape" || e.code === "KeyP") { if (mode === "fight") setMode("pause"); else if (mode === "pause") setMode("fight"); return; }
  if (mode === "intro" && (e.code === "Space" || e.code === "Enter" || e.code === "KeyJ")) { fight.introT = 99; return; }
  if (mode !== "fight") return;
  keys.add(e.code);
  if (e.code === "KeyJ") buf.atk = now;
  if (e.code === "KeyK" || e.code === "KeyE") buf.hv = now;
  if (e.code === "Space") { buf.dg = now; e.preventDefault(); }
  if (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "KeyL") blockKey = true;
  if (e.code.startsWith("Arrow")) e.preventDefault();
});
addEventListener("keyup", e => { keys.delete(e.code); if (e.code === "ShiftLeft" || e.code === "ShiftRight" || e.code === "KeyL") blockKey = false; });
addEventListener("blur", () => { keys.clear(); blockKey = blockMouse = blockTouch = false; if (mode === "fight") setMode("pause"); });
cv.addEventListener("pointerdown", e => {
  if (e.pointerType === "touch") { enterTouch(); if (mode === "fight" && !joy.on) { joy.on = true; joy.id = e.pointerId; joy.ox = joy.x = e.clientX; joy.oy = joy.y = e.clientY; showJoy(); } return; }
  if (mode === "intro") { fight.introT = 99; return; }
  if (mode !== "fight") return;
  if (e.button === 0) buf.atk = now;
  if (e.button === 2) blockMouse = true;
  if (e.button === 1) buf.hv = now;
});
addEventListener("pointermove", e => { if (joy.on && e.pointerId === joy.id) { joy.x = e.clientX; joy.y = e.clientY; showJoy(); } });
const endPtr = e => { if (e.button === 2 || e.pointerType === "mouse") blockMouse = blockMouse && e.button !== 2 && e.buttons & 2 ? true : false; if (joy.on && e.pointerId === joy.id) { joy.on = false; $("joy").hidden = true; } };
addEventListener("pointerup", endPtr); addEventListener("pointercancel", endPtr);
function enterTouch() { if (touchMode) return; touchMode = true; document.body.classList.add("touchmode"); $("touch").hidden = false; }
function showJoy() {
  const j = $("joy"); j.hidden = false; j.style.left = joy.ox + "px"; j.style.top = joy.oy + "px";
  let dx = joy.x - joy.ox, dy = joy.y - joy.oy; const l = hypot(dx, dy); if (l > 50) { dx *= 50 / l; dy *= 50 / l; }
  $("joyK").style.transform = `translate(${dx}px,${dy}px)`;
}
const tb = (id, down, up) => { const b = $(id); b.addEventListener("pointerdown", e => { e.preventDefault(); e.stopPropagation(); enterTouch(); b.classList.add("on"); b.setPointerCapture(e.pointerId); down(); }); const u = () => { b.classList.remove("on"); if (up) up(); }; b.addEventListener("pointerup", u); b.addEventListener("pointercancel", u); b.addEventListener("lostpointercapture", u); };
tb("tAtk", () => buf.atk = now); tb("tHeavy", () => buf.hv = now); tb("tDodge", () => buf.dg = now); tb("tBlock", () => blockTouch = true, () => blockTouch = false);
// на телефоне джойстик — левая половина, кнопки — справа
document.addEventListener("pointerdown", e => {
  if (e.pointerType !== "touch" || mode !== "fight" || joy.on) return;
  if (e.target.closest(".tb") || e.target.closest("button")) return;
  if (e.clientX > W * .55) return;
  joy.on = true; joy.id = e.pointerId; joy.ox = joy.x = e.clientX; joy.oy = joy.y = e.clientY; showJoy();
}, true);

function moveInput() {
  let ix = 0, iy = 0;
  if (keys.has("KeyW") || keys.has("ArrowUp")) iy += 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) iy -= 1;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) ix -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) ix += 1;
  if (joy.on) { const dx = joy.x - joy.ox, dy = joy.y - joy.oy, l = hypot(dx, dy); if (l > 8) { const k = min(1, l / 50); ix = dx / l * k; iy = -dy / l * k; } }
  // относительно камеры
  // «вперёд» — к противнику (камера всегда смотрит за спину игрока на него)
  const fx = enemy.x - player.x, fz = enemy.z - player.z, fl = hypot(fx, fz) || 1, ux = fx / fl, uz = fz / fl;
  // вправо от взгляда камеры = (-uz, ux) в нашей системе (x вправо при взгляде на +z — отрицательный)
  const rx = -uz, rz = ux;
  let mx = ux * iy + rx * ix, mz = uz * iy + rz * ix;
  const l = hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
  return [mx, mz];
}

// ---------------------------------------------------------------- логика боя
function step(dt) {
  now += dt;
  fight.t += dt;
  const p = player, e = enemy;
  if (fight.started && !fight.over) {
    playerControl(p, e, dt);
    if (e.alive) ai(e, p, dt);
  }
  for (const f of [p, e]) updFighter(f, f === p ? e : p, dt);
  // разводим бойцов
  const dx = e.x - p.x, dz = e.z - p.z, d = hypot(dx, dz), md = p.radius + e.radius + .15;
  if (d < md && d > 0.001) { const push = (md - d) / 2; p.x -= dx / d * push; p.z -= dz / d * push; e.x += dx / d * push; e.z += dz / d * push; }
  for (const f of [p, e]) { const r = hypot(f.x, f.z); if (r > ARENA) { f.x *= ARENA / r; f.z *= ARENA / r; } }
  // конец боя
  if (fight.over) {
    fight.endT += dt;
    if (fight.endT > 3.2 && !fight.shown) { fight.shown = true; fight.win ? showWin() : (fight.canRevive ? setMode("down") : showLose()); }
  }
  excite = max(.12, excite - dt * .09);
}
function playerControl(p, e, dt) {
  const [mx, mz] = moveInput();
  p.mvx = mx; p.mvz = mz;
  const want = blockKey || blockMouse || blockTouch;
  if (p.state === "idle") {
    if (want && !p.blocking && p.st > 0) { p.blocking = true; p.blockT = 0; }
    if (!want) p.blocking = false;
  }
  if (now - buf.dg < .25 && (p.state === "idle" || p.canAct()) ) {
    let dx = mx, dz = mz; if (hypot(dx, dz) < .2) { dx = -sin(p.yaw); dz = -cos(p.yaw); }
    if (p.dodge(dx, dz)) buf.dg = -9;
  }
  if (now - buf.hv < .3 && p.canAct()) { if (p.attack("hv")) { buf.hv = -9; p.combo = 0; } }
  if (now - buf.atk < .35 && p.canAct()) {
    const chain = p.state === "atk" && p.combo > 0 && p.combo < 3;
    const k = chain ? ["l1", "l2", "l3"][p.combo] : "l1";
    if (p.attack(k)) { p.combo = chain ? p.combo + 1 : 1; buf.atk = -9; sfx.whoosh(.5); }
  }
}
function updFighter(f, o, dt) {
  f.t += dt; f.blockT += dt;
  if (f.stDelay > 0) f.stDelay -= dt; else f.st = min(f.maxSt, f.st + f.regen * (f.blocking ? .35 : 1) * dt);
  f.iframe = false;
  let tx = 0, tz = 0, turn = 9, face = f.angTo(o), spd = f.spd * f.speedMul;
  if (f.state === "idle") {
    const mx = f.isP ? f.mvx || 0 : f.aix || 0, mz = f.isP ? f.mvz || 0 : f.aiz || 0;
    const s = spd * (f.blocking ? .45 : 1);
    tx = mx * s; tz = mz * s; turn = 10;
    if (!f.alive) turn = 0;
  } else if (f.state === "atk") {
    const mv = f.move;
    if (f.phase === "wind") {
      turn = f.isP ? 14 : 7;
      if (f.t >= f.wind) { f.phase = "act"; f.t = 0; mv.t === "slam" || mv.t === "over" ? sfx.heavy() : sfx.whoosh(.8); }
    } else if (f.phase === "act") {
      turn = mv.t === "spin" ? 0 : f.isP ? 3 : 1.4;
      const fw = mv.lunge * (1 - f.t / mv.act); tx = sin(f.yaw) * fw; tz = cos(f.yaw) * fw;
      if (mv.t === "chg") { }
      if (!f.hitDone && (mv.t === "slam" ? f.t >= mv.act * .7 : f.t >= mv.act * .35)) resolveHit(f, o);
      if (f.t >= mv.act) { f.phase = "rec"; f.t = 0; glowWeapon(f, 0); if (mv.t === "slam") slamFx(f); }
    } else {
      turn = 2;
      if (f.t >= mv.rec) {
        f.state = "idle"; f.move = null; f.combo = f.isP ? 0 : f.combo;
        if (!f.isP && f.queue.length && o.alive) { const k = f.queue.shift(); f.attack(k); }
      }
    }
  } else if (f.state === "dodge") {
    const dur = .42, k = f.t / dur;
    f.iframe = f.t > .03 && f.t < .3;
    const s = 9.5 * max(0, 1 - k) ** 1.4; tx = f.ddx * s; tz = f.ddz * s; turn = 8;
    if (f.t >= dur) f.state = "idle";
  } else if (f.state === "hit" || f.state === "stagger") {
    turn = 0; tx = f.kbx || 0; tz = f.kbz || 0; f.kbx = (f.kbx || 0) * (1 - 6 * dt); f.kbz = (f.kbz || 0) * (1 - 6 * dt);
    if (f.t >= f.stunT) f.state = "idle";
  } else if (f.state === "roar") {
    turn = 4; if (f.t > 1.6) f.state = "idle";
  } else { turn = 0; }
  if (!o.alive && f.alive && f.state === "idle") turn = 3;
  // плавное движение
  const a = 1 - Math.exp(-14 * dt);
  f.vx += (tx - f.vx) * a; f.vz += (tz - f.vz) * a;
  f.x += f.vx * dt; f.z += f.vz * dt;
  const dy = angDiff(f.yaw, face); f.yaw += clamp(dy, -turn * dt, turn * dt);
  // шаги
  const sp = hypot(f.vx, f.vz); f.mvAmt = lerp(f.mvAmt, min(1, sp / 3), 1 - Math.exp(-8 * dt)); f.walk += sp * dt * 2.4;
  if (f.state === "idle" && sp > 1.5 && floor(f.walk / PI) !== floor((f.walk - sp * dt * 2.4) / PI)) { if (rnd() < .5) dust.emit(f.x, .05, f.z, 0, .3, 0, .5, .35, 0xc9a370, -.2, 2); }
}
function resolveHit(att, tgt) {
  const mv = att.move, d = att.dist(tgt) - tgt.radius;
  const ang = abs(angDiff(att.yaw, att.angTo(tgt)));
  att.hitDone = true;
  if (!tgt.alive || fight.over) return;
  if (d > mv.reach * att.S - .2 || (mv.arc < TAU && ang > mv.arc / 2)) return;
  const hp = new THREE.Vector3((att.x + tgt.x) / 2, 1.25 * att.S, (att.z + tgt.z) / 2);
  if (tgt.iframe) { pop(tgt, "Dodged", "b"); excite += .06; return; }
  const facing = abs(angDiff(tgt.yaw, tgt.angTo(att))) < 1.3;
  let dmg = att.dmg * mv.dmg * (att.riposte > 0 ? 2 : 1);
  if (att.riposte > 0) att.riposte = 0;
  if (tgt.blocking && facing && !mv.red) {
    const parry = tgt.hasShield && (tgt.isP ? tgt.blockT < PARRY : tgt.parryReady);
    tgt.parryReady = false;
    if (parry && mv.t !== "spin") {
      sfx.parry(); sparkBurst(hp, 40, 0xffe08a, 6); excite = min(1, excite + .5); sfx.roar(.8);
      att.stun(1.25); att.kbx = -sin(att.yaw) * 2; att.kbz = -cos(att.yaw) * 2;
      tgt.riposte = 2.2; tgt.st = min(tgt.maxSt, tgt.st + 25);
      hitstop(.12); cam.shake = .25;
      if (tgt.isP) { fight.parries++; callout("PARRY!", "Strike back for double damage", 1); } else callout("PARRIED!", "", .8);
      return;
    }
    const sd = dmg * 1.4 * (mv.guard || 1) * tgt.blockMul;
    tgt.st -= sd; tgt.stDelay = .8;
    sfx.clang(); sparkBurst(hp, 16, 0xffd070, 4); hitstop(.05);
    tgt.kbx = sin(att.yaw) * 2.2; tgt.kbz = cos(att.yaw) * 2.2; tgt.vx += tgt.kbx; tgt.vz += tgt.kbz;
    if (mv.stun || tgt.st <= 0) {
      tgt.st = max(0, tgt.st); tgt.stun(mv.stun ? .8 : 1.3); callout(tgt.isP ? "Guard broken!" : "GUARD BREAK!", "", .8); excite += .25; sfx.roar(.5);
    } else { pop(tgt, "Blocked", "b"); if (!mv.poise && att.move === mv) { att.t = 0; att.phase = "rec"; att.recoil = 1; } }
    excite += .04;
    return;
  }
  // попадание
  if (mv.red && tgt.blocking) callout("Unblockable!", "Dodge the red attacks", 1.1);
  tgt.hp -= dmg; excite = min(1, excite + .18);
  sfx.hit(); sparkBurst(hp, 12, 0xff9a5a, 3.5); dustPuff(tgt.x, tgt.z, 5, .8);
  pop(tgt, round(dmg), tgt.isP ? "me" : att.riposte === 0 && dmg > att.dmg * 1.8 ? "p" : "");
  hitstop(mv.dmg > 1.5 ? .11 : .07); cam.shake = tgt.isP ? .35 : .2;
  if (tgt.isP) { fight.taken += dmg; flashHurt(); Kit.vib(40); } else fight.hits++;
  const poise = (tgt.move && tgt.move.poise && tgt.state === "atk") || (!tgt.isP && tgt.spec.poise && rnd() < .5 && tgt.state === "atk");
  if (tgt.hp <= 0) { tgt.hp = 0; knockOut(tgt, att); return; }
  if (!poise) { tgt.stun(mv.dmg > 1.5 ? .55 : .32, "hit"); tgt.kbx = sin(att.yaw) * 3; tgt.kbz = cos(att.yaw) * 3; tgt.queue = []; }
  // вторая фаза финального босса
  if (!tgt.isP && tgt.spec.phase2 && !tgt.phase2 && tgt.hp < tgt.maxHp * .5) {
    tgt.phase2 = true; tgt.speedMul = 1.2; tgt.state = "roar"; tgt.t = 0; tgt.move = null; tgt.queue = [];
    callout("He is furious!", "Second phase", 1.6); sfx.gasp(); glowWeapon(tgt, 0xff3300); excite = 1;
  }
}
function slamFx(f) {
  const x = f.x + sin(f.yaw) * 1.6 * f.S, z = f.z + cos(f.yaw) * 1.6 * f.S;
  dustPuff(x, z, 30, 4); cam.shake = .6; sfx.slam();
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; sparks.emit(x, .1, z, cos(a) * 6, 1.5, sin(a) * 6, .4, .12, 0xffaa55, 4, 3); }
}
function knockOut(t, att) {
  t.state = "down"; t.t = 0; t.blocking = false; t.move = null; glowWeapon(t, 0); glowWeapon(att, 0);
  fight.over = true; fight.win = !t.isP; fight.endT = 0; slowT = 1.3;
  fight.canRevive = t.isP && !fight.revived && Kit.canReward();
  excite = 1; sfx.roar(1.3);
  fanfare(fight.win);
  if (fight.win) { callout("VICTORY!", t.spec.name + " yields", 2.6); setTimeout(() => { if (fight && fight.win && !fight.shown) petalRain(); }, 600); }
  else callout("You fall…", "", 2.2);
  Kit.setPlaying(false);
}
function petalRain() {
  for (let i = 0; i < 260; i++) {
    const a = rnd() * TAU, r = 15 + rnd() * 6;
    const col = pick([0xd9302a, 0xff6f8a, 0xffd0d8, 0xf2c14e, 0xffffff]);
    petals.emit(cos(a) * r, 6 + rnd() * 6, sin(a) * r, -cos(a) * (2 + rnd() * 3), 1 + rnd() * 2, -sin(a) * (2 + rnd() * 3), 4 + rnd() * 2, .14 + rnd() * .08, col, 1.2, .8);
  }
}

// ---------------------------------------------------------------- ИИ
function ai(e, p, dt) {
  const B = e.spec, d = e.dist(p);
  e.thinkT = (e.thinkT || 0) - dt; e.atkCd = (e.atkCd || 1.2) - dt;
  e.aix = 0; e.aiz = 0;
  if (e.blockHold > 0) { e.blockHold -= dt; if (e.blockHold <= 0) e.blocking = false; }
  if (e.dodgeIn > 0) { e.dodgeIn -= dt; if (e.dodgeIn <= 0 && e.state === "idle") { const s = rnd() < .5 ? 1 : -1, a = e.angTo(p); e.dodge(-sin(a) * .5 + cos(a) * s, -cos(a) * .5 - sin(a) * s); } }
  if (e.state !== "idle" || !p.alive) return;
  // реакция на замах игрока
  if (p.state === "atk" && p.phase === "wind" && e.reactedTo !== p.atkN && d < p.move.reach + 1.2) {
    e.reactedTo = p.atkN;
    const r = rnd(), left = p.wind - p.t;
    if (e.hasShield && r < B.block && e.st > 15) { e.blocking = true; e.blockT = 0; e.blockHold = left + p.move.act + .25; e.parryReady = rnd() < B.parry && left > .08; }
    else if (r < B.block + B.dodge && e.st > 20) e.dodgeIn = max(.01, left - .1);
  }
  // стена щитов у Горма: держит блок, пока не атакует
  if (B.guardUp && d < 4 && !e.blocking && e.atkCd > .3 && e.st > 30) { e.blocking = true; e.blockT = 0; e.blockHold = .5; e.parryReady = false; }
  const reach = MOVES[B.pats[0][0]].reach * e.S;
  const keep = (B.keep || reach * .8);
  const a = e.angTo(p), fx = sin(a), fz = cos(a);
  if (e.thinkT <= 0) { e.thinkT = .8 + rnd() * 1.2; e.strafe = rnd() < .5 ? -1 : 1; if (rnd() < .25) e.strafe = 0; }
  let mv = 0;
  if (d > keep + .4) mv = 1; else if (d < keep - .6) mv = -.7;
  e.aix = fx * mv + cos(a) * e.strafe * .5 * (e.blocking ? .5 : 1);
  e.aiz = fz * mv - sin(a) * e.strafe * .5 * (e.blocking ? .5 : 1);
  // наказать игрока, если он открыт
  const open = p.state === "stagger" || (p.state === "atk" && p.phase === "rec") || p.st < 10;
  if (open && d < reach + .3 && rnd() < B.aggr * dt * 8 && e.st > 20) { e.blocking = false; startPattern(e); return; }
  if (B.charge && d > 5 && d < 9 && e.atkCd <= 0 && rnd() < B.charge * dt * 2) { e.blocking = false; e.attack("chg"); e.atkCd = 1.6; return; }
  if (e.atkCd <= 0 && d < reach + .5 && e.st > 25) { e.blocking = false; startPattern(e); }
}
function startPattern(e) {
  const B = e.spec, pat = pick(B.pats).slice();
  if (e.attack(pat.shift())) e.queue = pat;
  e.atkCd = lerp(1.8, .45, B.aggr) * (.7 + rnd() * .7) * (e.phase2 ? .7 : 1);
}

// ---------------------------------------------------------------- анимация
const tmpP = P({});
function animFighter(f, dt, tm) {
  const st = f.state, hasSh = !!f.m.shield, mv = f.move;
  let base = hasSh ? POSES.guard : POSES.guardS, k = 12;
  let pose = tmpP;
  if (st === "atk") {
    const t = mv.t === "chg" ? "thrust" : mv.t;
    if (f.phase === "wind") { base = POSES[t + "_w"]; k = 10 + 2 / max(.15, f.wind); }
    else if (f.phase === "act") { base = POSES[t + "_a"]; k = 30; }
    else { base = POSES[t + "_a"]; k = 6; if (f.t > mv.rec * .5) { base = hasSh ? POSES.guard : POSES.guardS; k = 8; } }
  } else if (f.blocking && st === "idle") { base = hasSh ? POSES.block : POSES.blockN; k = 22; }
  else if (st === "dodge") { base = POSES.dodge; k = 22; }
  else if (st === "hit") { base = POSES.hit; k = 25; }
  else if (st === "stagger") { base = POSES.stagger; k = 14; }
  else if (st === "down") { base = POSES.kneel; k = 4; }
  else if (st === "roar") { base = POSES.roar; k = 8; }
  else if (st === "victory") { base = POSES.victory; k = 5; }
  else if (st === "sit") { base = POSES.sit; k = 50; }
  for (const key of POSE_KEYS) pose[key] = base[key];
  // ходьба
  if ((st === "idle" || st === "atk") && f.mvAmt > .05) {
    const w = f.walk, a = f.mvAmt * (st === "atk" ? .4 : 1);
    pose.hl += sin(w) * .7 * a; pose.hr -= sin(w) * .7 * a; pose.kl += max(0, -sin(w)) * .8 * a; pose.kr += max(0, sin(w)) * .8 * a;
    pose.by += abs(cos(w)) * .05 * a - .02 * a;
  } else if (st === "idle") {
    pose.by += sin(tm * 2.2 + f.id) * .012; pose.sp += sin(tm * 2.2 + f.id) * .02;
  }
  if (st === "atk" && mv.t === "spin" && f.phase === "act") pose.rot = -(f.t / mv.act) * TAU;
  if (st === "dodge") pose.bp = .25;
  const a = 1 - Math.exp(-k * dt);
  for (const key of POSE_KEYS) f.pose[key] += (pose[key] - f.pose[key]) * a;
  if (st === "atk" && mv.t === "spin" && f.phase === "act") f.pose.rot = pose.rot; else if (abs(f.pose.rot) > 0 && st !== "atk") f.pose.rot = 0;
  applyPose(f, f.pose);
  f.m.root.position.set(f.x, f.y || 0, f.z); f.m.root.rotation.y = f.yaw;
}

// ---------------------------------------------------------------- камера
const v3 = new THREE.Vector3();
let camOverride = null;                                        // для обложек
function updCamera(dt, tm) {
  let px, py, pz, lx, ly, lz, k = 5;
  if (mode === "menu" || mode === "shop" || mode === "boot") {
    const a = tm * .07 + 2.2, r = W < H ? 12 : 10.5;
    px = sin(a) * r; pz = cos(a) * r; py = 3.4; lx = 0; ly = 1.4; lz = 0; k = 2;
    if (W >= H) { lx = -sin(a + PI / 2) * -2.4; lz = -cos(a + PI / 2) * -2.4; }
  } else if (mode === "intro") {
    const e = enemy, t = fight.introT, f = Math.min(1, t / 3);
    const a = e.yaw + .5 - f * .4, r = 3.2 - f * .6;
    px = e.x + sin(a) * r; pz = e.z + cos(a) * r; py = 1.7 * e.S + .1; lx = e.x; ly = 1.45 * e.S; lz = e.z; k = t < .1 ? 99 : 3;
  } else {
    const p = player, e = enemy;
    if (fight && fight.over && fight.endT > .9) {
      const w = fight.win ? p : e, r = W < H ? 6.5 : 5.2;
      if (fight.orbA0 === undefined) fight.orbA0 = atan2(cam.x - w.x, cam.z - w.z);
      const a = fight.orbA0 + (fight.endT - .9) * .22;
      px = w.x + sin(a) * r; pz = w.z + cos(a) * r; py = 2.4; lx = (w.x * 2 + (fight.win ? e : p).x) / 3; ly = 1.1; lz = (w.z * 2 + (fight.win ? e : p).z) / 3; k = 1.5;
    } else {
      const a = atan2(e.x - p.x, e.z - p.z), d = p.dist(e);
      const back = (W < H ? 5.4 : 4.6) + d * .25, side = W < H ? 1.25 : 1.5;
      px = p.x - sin(a) * back - cos(a) * side; pz = p.z - cos(a) * back + sin(a) * side; py = (W < H ? 3.1 : 2.8) + d * .08;
      const r = hypot(px, pz); if (r > 13.6) { px *= 13.6 / r; pz *= 13.6 / r; py += (r - 13.6) * .5; }
      lx = p.x * .4 + e.x * .6; ly = 1.1; lz = p.z * .4 + e.z * .6; k = 6;
    }
  }
  if (camOverride) { [px, py, pz, lx, ly, lz] = camOverride; k = 99; }
  const a = 1 - Math.exp(-k * dt);
  cam.x += (px - cam.x) * a; cam.y += (py - cam.y) * a; cam.z += (pz - cam.z) * a;
  cam.tx += (lx - cam.tx) * a; cam.ty += (ly - cam.ty) * a; cam.tz += (lz - cam.tz) * a;
  const s = cam.shake; cam.shake = max(0, cam.shake - dt * 1.6);
  camera.position.set(cam.x + (rnd() - .5) * s * .4, cam.y + (rnd() - .5) * s * .4, cam.z + (rnd() - .5) * s * .4);
  camera.lookAt(cam.tx, cam.ty, cam.tz);
}

// ---------------------------------------------------------------- интерфейс
const LAYERS = ["menu", "shop", "intro", "hud", "pause", "down", "win", "lose"];
function setMode(m) {
  const prev = mode; mode = m;
  for (const id of LAYERS) $(id).hidden = true;
  const show = { menu: "menu", shop: "shop", intro: "intro", fight: "hud", pause: "pause", down: "down", win: "win", lose: "lose" }[m];
  if (show) $(show).hidden = false;
  if (m === "pause" || m === "down") $("hud").hidden = false;
  if (m === "menu") renderMenu();
  if (m === "shop") renderShop();
  if (m === "pause") { $("pInfo").textContent = `Level ${lvl + 1}: ${enemy.spec.name}, ${enemy.spec.title}`; $("bPSound").textContent = "Sound: " + (save.sound ? "on" : "off"); $("bPMusic").textContent = "Music: " + (save.music ? "on" : "off"); }
  keys.clear(); blockKey = blockMouse = blockTouch = false; joy.on = false; $("joy").hidden = true;
  Kit.setPlaying(m === "fight" && fight && !fight.over);
}
function renderMenu() {
  $("goldM").textContent = save.gold;
  $("bSound").textContent = save.sound ? "🔊" : "🔇"; $("bMusic").style.opacity = save.music ? 1 : .45;
  const L = save.level;
  $("bFight").innerHTML = `Fight · Level ${L + 1}`;
  $("ladder").innerHTML = BOSSES.map((b, i) => `<i class="${i < L ? "done" : i === L % 8 && L < 8 ? "cur" : ""}" title="${b.name}">${i < L ? "✓" : i + 1}</i>`).join("") + (L >= 8 ? `<i class="cur">∞</i>` : "");
  if (player && enemy && !fight) { }
}
function renderShop() {
  $("goldS").textContent = save.gold;
  $("upList").innerHTML = UPS.map(u => {
    const l = save.up[u.k], c = l < 5 ? upCost(l) : 0;
    return `<div class="up"><div class="ico">${u.ico}</div><div class="tx"><b>${u.name}</b><small>${u.desc}</small><div class="pips">${[0, 1, 2, 3, 4].map(i => `<i class="${i < l ? "on" : ""}"></i>`).join("")}</div></div>` +
      (l < 5 ? `<button class="btn primary buy ${save.gold < c ? "poor" : ""}" data-k="${u.k}"><i class="coin"></i>${c}</button>` : `<span class="max">MAX</span>`) + `</div>`;
  }).join("");
}
$("upList").addEventListener("click", e => {
  const b = e.target.closest(".buy"); if (!b) return;
  const k = b.dataset.k, l = save.up[k], c = upCost(l);
  if (save.gold < c) { toast("Not enough gold — win more fights!"); return; }
  save.gold -= c; save.up[k] = l + 1; persist(); sfx.coin(); renderShop();
});
let toastT = 0;
function toast(s) { const t = $("toast"); t.textContent = s; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 2200); }
let callT = 0;
function callout(a, b, dur) { const el = $("call"); el.innerHTML = a + (b ? `<small>${b}</small>` : ""); el.classList.add("on"); clearTimeout(callT); callT = setTimeout(() => el.classList.remove("on"), (dur || 1) * 1000); }
function flashHurt() { const h = $("hitFx"); h.classList.add("on"); requestAnimationFrame(() => requestAnimationFrame(() => h.classList.remove("on"))); }
const pops = [];
function pop(f, txt, cls) {
  const el = document.createElement("div"); el.className = "pop " + (cls || ""); el.textContent = txt; $("pops").appendChild(el);
  pops.push({ el, x: f.x + (rnd() - .5) * .4, y: 2.1 * f.S, z: f.z, t: 0 });
}
function updPops(dt) {
  for (let i = pops.length - 1; i >= 0; i--) {
    const p = pops[i]; p.t += dt; p.y += dt * .8;
    if (p.t > .9) { p.el.remove(); pops.splice(i, 1); continue; }
    v3.set(p.x, p.y, p.z).project(camera);
    p.el.style.transform = `translate(${(v3.x * .5 + .5) * W}px,${(-v3.y * .5 + .5) * H}px) translate(-50%,-50%) scale(${1 + max(0, .2 - p.t) * 2})`;
    p.el.style.opacity = min(1, (0.9 - p.t) * 4);
  }
}
function hitstop(t) { stopT = max(stopT, t); }
let hudT = 0;
function updHud() {
  const p = player, e = enemy;
  $("pHp").style.width = (100 * p.hp / p.maxHp).toFixed(1) + "%";
  $("pSt").style.width = (100 * max(0, p.st) / p.maxSt).toFixed(1) + "%";
  $("pStB").classList.toggle("low", p.st < 20);
  $("bHp").style.width = (100 * e.hp / e.maxHp).toFixed(1) + "%";
}
const fmt = s => floor(s / 60) + ":" + String(floor(s % 60)).padStart(2, "0");

// поток: меню → представление → бой → итог
function toIntro() {
  newFight();
  const b = enemy.spec;
  $("iLv").textContent = "LEVEL " + (lvl + 1) + (lvl >= 8 ? " · ENDLESS" : lvl === 7 ? " · FINAL" : "");
  $("iName").textContent = b.name; $("iTitle").textContent = b.title; $("iQuote").textContent = b.quote;
  $("bName").textContent = b.name + ", " + b.title;
  fight.introT = 0; enemy.state = "roar"; enemy.t = 0;
  setMode("intro"); sfx.roar(.6); crowdAudio();
}
function startFight() {
  placeStart();
  setMode("fight"); fight.started = false; fight.t = 0;
  callout("FIGHT!", "", 1.1); sfx.horn(); excite = .6;
  setTimeout(() => { if (fight) fight.started = true; Kit.setPlaying(mode === "fight"); }, 700);
  const h = $("hint");
  if (save.fights < 2) {
    h.textContent = touchMode || COARSE ? "Left side: move · ATTACK, HEAVY, BLOCK, DODGE buttons. Block just before a hit to PARRY!" : "WASD move · Click attack · E heavy · Right click / Shift block · Space dodge. Block right before a hit to PARRY!";
    h.classList.remove("gone"); setTimeout(() => h.classList.add("gone"), 7000);
  } else h.classList.add("gone");
  if (COARSE) enterTouch();
}
function showWin() {
  const fl = fight.taken === 0;
  let g = round((50 + 22 * lvl) * (fl ? 1.5 : 1));
  fight.gain = g; save.gold += g; save.wins++; save.fights++; save.level = lvl + 1; save.best = max(save.best, lvl + 1); persist();
  $("wTitle").textContent = lvl === 7 ? "Champion of the Arena!" : fl ? "Flawless victory!" : "Victory!";
  $("wSub").textContent = lvl === 7 ? "The emperor rises from his seat. Endless fights await!" : fl ? "Not a scratch! +50% gold." : "The crowd chants your name.";
  $("wTime").textContent = fmt(fight.t); $("wHits").textContent = fight.hits; $("wPar").textContent = fight.parries;
  $("wGold").textContent = "+" + g;
  $("bDouble").hidden = !Kit.canReward(); $("bDouble").disabled = false; $("bDouble").textContent = "▶ ×2 gold";
  player.state = "victory";
  setMode("win"); sfx.coin(); Kit.interstitial();
}
const TIPS = [
  "Hold block just before the enemy's blade lands to PARRY. A parried enemy is stunned and your next hit does double damage.",
  "Watch the enemy's weapon: it glows while they wind up. Red glow means the attack cannot be blocked, so dodge it!",
  "Dodging makes you invulnerable for a moment. Dodge sideways through big swings.",
  "Don't swing non-stop: when your stamina runs out you can't attack or block.",
  "Heavy attacks break guards. Use them against shield users.",
  "Gold from every fight buys upgrades in the Armory.",
];
function showLose() {
  const dealt = 1 - enemy.hp / enemy.maxHp;
  const g = dealt > .3 ? round(12 + 6 * lvl + dealt * 20) : 6;
  fight.gain = g; save.gold += g; save.fights++; persist();
  $("lSub").textContent = `${enemy.spec.name} wins this time. You took ${round(dealt * 100)}% of his health.`;
  $("lTip").textContent = "Tip: " + pick(TIPS);
  $("lGold").textContent = "+" + g;
  enemy.state = "victory";
  setMode("lose"); Kit.interstitial();
}

$("bFight").onclick = () => { sfx.click(); Kit.audio(); toIntro(); };
$("bShop").onclick = () => { sfx.click(); setMode("shop"); };
$("sBack").onclick = () => { sfx.click(); setMode(fight && fight.over && !fight.win ? "lose" : "menu"); };
$("bSound").onclick = () => { save.sound = !save.sound; Kit.setSound(save.sound); persist(); renderMenu(); if (save.sound) { sfx.click(); crowdAudio(); } };
const toggleMusic = () => { save.music = !save.music; persist(); renderMenu(); $("bPMusic").textContent = "Music: " + (save.music ? "on" : "off"); if (save.music) musicInit(); };
$("bMusic").onclick = toggleMusic; $("bPMusic").onclick = toggleMusic;
$("bPause").onclick = () => { if (mode === "fight") setMode("pause"); };
$("bPause").style.pointerEvents = "auto";
$("bResume").onclick = () => setMode("fight");
$("bPSound").onclick = () => { save.sound = !save.sound; Kit.setSound(save.sound); persist(); $("bPSound").textContent = "Sound: " + (save.sound ? "on" : "off"); $("bPMusic").textContent = "Music: " + (save.music ? "on" : "off"); };
$("bQuit").onclick = () => { fight = null; setMenuScene(); setMode("menu"); };
$("bRevive").onclick = () => {
  $("bRevive").disabled = true;
  Kit.rewarded(ok => {
    $("bRevive").disabled = false;
    if (!ok) { toast("No ad right now — try again later"); return; }
    fight.revived = true; fight.over = false; fight.shown = false; fight.orbA0 = undefined;
    player.hp = player.maxHp * .6; player.st = player.maxSt; player.state = "idle";
    enemy.stun(1.2); enemy.queue = []; const a = player.angTo(enemy); enemy.kbx = sin(a) * 5; enemy.kbz = cos(a) * 5;
    callout("Second wind!", "", 1); excite = 1; sfx.roar(1);
    setMode("fight");
  });
};
$("bGiveUp").onclick = () => showLose();
$("bDouble").onclick = () => {
  $("bDouble").disabled = true;
  Kit.rewarded(ok => {
    if (!ok) { $("bDouble").disabled = false; toast("No ad right now — try again later"); return; }
    save.gold += fight.gain; persist(); sfx.coin();
    $("wGold").textContent = "+" + fight.gain * 2; $("bDouble").textContent = "Gold doubled!";
  });
};
$("bNext").onclick = () => { sfx.click(); Kit.interstitial(); toIntro(); };
$("bWMenu").onclick = () => { sfx.click(); Kit.interstitial(); fight = null; setMenuScene(); setMode("menu"); };
$("bRetry").onclick = () => { sfx.click(); Kit.interstitial(); toIntro(); };
$("bLShop").onclick = () => { sfx.click(); setMode("shop"); };
$("bLMenu").onclick = () => { sfx.click(); fight = null; setMenuScene(); setMode("menu"); };
Kit.onPause = p => { if (p && mode === "fight") setMode("pause"); };

function setMenuScene() {
  setFighters(min(save.level, 50));
  player.x = -1.5; player.z = -.6; enemy.x = 1.5; enemy.z = .6;
  player.yaw = player.angTo(enemy); enemy.yaw = enemy.angTo(player);
}

// император в ложе
function makeEmperor() {
  const spec = { weapon: "sword", shield: "none", helm: "none", skin: 0xe0b090, cloth: 0xeeeeee, metal: 0xe3b84a, crest: 0x5a1a7a, hair: 0x6a5a4a };
  const f = new Fighter(spec, false);
  f.m.weapon.visible = false; f.state = "sit";
  const p = emperorBox.position;
  f.x = p.x * .985; f.z = p.z * .985; f.yaw = atan2(-p.x, -p.z);
  f.y = p.y + .25; f.m.root.scale.setScalar(1.15);
  const chair = new THREE.Mesh(new THREE.BoxGeometry(.9, 1.6, .7), M_GOLD); chair.position.set(f.x - sin(f.yaw) * .45, f.y + .8, f.z - cos(f.yaw) * .45); chair.rotation.y = f.yaw; scene.add(chair);
  const laurel = new THREE.Mesh(new THREE.TorusGeometry(.14, .025, 6, 16), M_GOLD); laurel.rotation.x = PI / 2; laurel.position.y = .06; f.m.head.add(laurel);
  const toga = new THREE.Mesh(new THREE.CylinderGeometry(.3, .45, .9, 12), M_PURP); toga.position.y = .2; f.m.hips.add(toga);
  return f;
}

// ---------------------------------------------------------------- главный цикл
let last = 0, acc = 0, tm = 0, musT = 0;
function frame(t) {
  requestAnimationFrame(frame);
  let dt = (t - last) / 1000; last = t; if (dt > .1) dt = .1;
  tm += dt;
  let gdt = dt;
  if (slowT > 0) { slowT -= dt; gdt *= .3; }
  if (stopT > 0) { stopT -= dt; gdt = 0; }
  if (mode === "fight" && !Kit.paused && !document.hidden && fight) {
    acc += gdt;
    while (acc >= 1 / 120) { step(1 / 120); acc -= 1 / 120; }
    if ((hudT -= dt) <= 0) { hudT = .05; updHud(); }
    // барабаны боя
  } else if (mode === "intro") {
    fight.introT += dt; if (fight.introT > 3.4) startFight();
  } else if (fight && (mode === "win" || mode === "lose" || mode === "down")) {
    fight.endT += dt;
  }
  if (player) { animFighter(player, gdt || dt * .02, tm); animFighter(enemy, gdt || dt * .02, tm); }
  if (emperor) animFighter(emperor, dt, tm);
  for (const p of [sparks, dust, petals, fire]) p.update(dt);
  // огонь жаровен
  for (const b of braziers) if (rnd() < .7) fire.emit(b.x + (rnd() - .5) * .5, b.y, b.z + (rnd() - .5) * .5, (rnd() - .5) * .3, 1.2 + rnd(), (rnd() - .5) * .3, .5 + rnd() * .4, .35 + rnd() * .3, rnd() < .5 ? 0xff8a2a : 0xffc04a, -1, 1);
  for (const f of flags) f.rotation.z = sin(tm * 3 + f.userData.flag) * .08;
  crowdU.uT.value = tm; crowdU.uEx.value += ((mode === "menu" ? .25 : excite) - crowdU.uEx.value) * min(1, dt * 3);
  if (crowdAmb) { const g = save.sound ? .012 + crowdU.uEx.value * .05 : 0; crowdAmb.g.gain.setTargetAtTime(g, crowdAmb.a.currentTime, .3); crowdAmb.f.frequency.setTargetAtTime(380 + crowdU.uEx.value * 250, crowdAmb.a.currentTime, .3); }
  if ((musT -= dt) <= 0) { musT = .1; musicTick(); }
  updCamera(dt, tm);
  updPops(dt);
  renderer.render(scene, camera);
}

// ---------------------------------------------------------------- запуск
(async () => {
  resize();
  await Kit.init();
  save = await Kit.load(KEY, save);
  save.up = Object.assign({ sword: 0, shield: 0, armor: 0, stam: 0 }, save.up);
  Kit.setSound(save.sound);
  emperor = makeEmperor();
  setMenuScene();
  setMode("menu");
  addEventListener("pointerdown", () => { if (save.sound) crowdAudio(); }, { once: true });
  window.__ar = { get mode() { return mode; }, get player() { return player; }, get enemy() { return enemy; }, get fight() { return fight; }, save, step, setMode, toIntro, startFight, MOVES, BOSSES, POSES, applyPose, cam, renderer, scene, camera, setFighters, buf, get now() { return now; }, petalRain, ai, keys, setBlock(v) { blockKey = v; }, set excite(v) { excite = v; }, set camOverride(v) { camOverride = v; }, sparkBurst, V3: THREE.Vector3 };
  requestAnimationFrame(t => { last = t; requestAnimationFrame(frame); Kit.ready(); });
})();
