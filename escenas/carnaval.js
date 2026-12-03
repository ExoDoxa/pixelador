'use strict';
// Carnaval de Negros y Blancos, Pasto — v3, al estilo de Pixel Plays: un solo lugar pequeño flotando en blanco,
// pocas figuras nítidas y una sola acción que se lee: las carrozas pasan por la Senda.
// Detalles tomados de videos y fotos reales: vallas azules, adoquín claro, gente con ruana y sombrero,
// carroza del diablo azul con pelo de fuego, carroza de mujeres sonrientes con coronas de plumas,
// comparsa de cascos rojos con cuernos y alas.
const DUR = SCENE.dur || 30, FPS_V = SCENE.fps || 30, BPS = 2;
let seed = 77;
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

const ADOQUIN = [204, 198, 186], FRANJA = [168, 162, 152], ANDEN = [150, 146, 140], BORDILLO = [226, 222, 212];
const AZUL_VALLA = [40, 76, 160], TALCO = [248, 246, 240];
const PIEL = [[204, 150, 112], [176, 124, 92], [222, 172, 134], [150, 104, 78]];
const RUANAS = [[[118, 74, 48], [222, 206, 176]], [[60, 60, 70], [196, 58, 52]], [[132, 112, 84], [72, 52, 40]], [[44, 74, 128], [230, 226, 214]], [[150, 40, 44], [40, 36, 40]]];
const SOMBRERO = [[58, 48, 44], [196, 172, 120], [40, 38, 42]];

/* ---------- suelo ---------- */
const CALLE = 2.3, VALLA = 2.6;
function groundColor(x, y, ix, iy, i) {
  const edge = Math.pow(Math.pow(Math.abs(x) / 10.6, 4) + Math.pow(Math.abs(y + .4) / 5.6, 4), .25);
  const rough = edge + (noise(x * 1.2, y * 1.2) - .5) * .14;
  if (rough > 1.04) return 0;
  if (rough > .92 && hash(ix, iy) < (rough - .92) / .12) return 0;
  const fine = hash(ix, iy);
  if (Math.abs(y) < CALLE) {
    kinds[i] = 1;
    if (fine > .99) return rgb(...[[230, 60, 120], [250, 200, 50], [60, 160, 220]][(fine * 997 | 0) % 3]); // papelitos
    const diag = (((x + y * .6) / 1.8) % 1 + 1) % 1;
    const c = diag < .22 ? FRANJA : ADOQUIN;
    return rampOf(c)[clamp(Math.floor(2.6 + (noise(x * 1.6, y * 1.6) - .5) * .5 + (bayerAt(ix, iy) - .5) * .5), 2, 3)];
  }
  if (Math.abs(y) < CALLE + .12) { kinds[i] = 1; return rgb(...BORDILLO); }
  if (Math.abs(y) < 3.4) {
    kinds[i] = 2;
    const tile = (Math.floor(x / .55) + Math.floor(y / .55)) % 2 ? .3 : 0;
    return rampOf(ANDEN)[clamp(Math.floor(2.3 + tile + (fine - .5) * .4 + (bayerAt(ix, iy) - .5) * .5), 1, 3)];
  }
  kinds[i] = KIND_GRASS;
  const t = noise(x * .9, y * .9) * 1.15 + (fine - .5) * .55 - .08;
  return rgb(...GRASS[clamp(Math.floor(t * 4.2), 0, 3)]);
}

/* ---------- lo fijo ---------- */
function valla(y, x0, x1) {
  for (let x = x0; x < x1 - .1; x += 2) {
    const e = Math.min(x + 1.92, x1);
    box(x, y - .04, .7, e, y + .04, .78, AZUL_VALLA, 1);
    box(x, y - .04, .06, e, y + .04, .12, AZUL_VALLA, 2);
    for (let q = .1; q < e - x; q += .16) box(x + q, y - .02, .12, x + q + .035, y + .02, .7, AZUL_VALLA, 3);
    for (let q = .1; q < e - x; q += .3) castShadow(x + q, y, .5, .12);
  }
}
function farol(x, y) {
  const verde = [52, 92, 72];
  capsule([x, y, 0], [x, y, 3.4], .09, .07, () => verde, 'solid');
  sphere(x, y, 3.55, .22, [250, 240, 200], 'gloss');
  capsule([x, y, 3.75], [x, y, 3.85], .14, .05, () => verde, 'solid');
  for (let z = .5; z < 3.6; z += .4) castShadow(x, y, z, .1);
}
function bake() {
  zb.fill(-1e9);
  pix.fill(FONDO);
  for (let iy = 0; iy < H; iy++) for (let ix = 0; ix < W; ix++) {
    const g = unproject(ix + .5, iy + .5), i = iy * W + ix, c = groundColor(g.x, g.y, ix, iy, i);
    if (!c) continue;
    pix[i] = c; ground[i] = 1;
    zb[i] = profSuelo(g.x, g.y);
  }
  growGrass();
  groundZ.set(zb);
  valla(-VALLA, -8.6, 8.6);
  valla(VALLA, -8.6, -5.0);
  valla(VALLA, 5.2, 8.6);
  farol(1.2, -3.15);
  growTree(-4.6, -4.4, .8, 320, 5);
  bakeOcclusion();
  staticShadow.set(shadowMask);
  applyShadows(groundZ);
  bakedPix.set(pix);
  bakedZ.set(zb);
}

/* ---------- vecinos con ruana ---------- */
const vecinos = [];
for (const x of [-7.6, -6.1, -2.6, -.9, 2.5, 4.2, 5.8, 7.4]) vecinos.push({ x: x + (rnd() - .5) * .3, y: -3.0 - rnd() * .2, yaw: Math.PI / 2, ruana: RUANAS[vecinos.length % RUANAS.length], hat: SOMBRERO[vecinos.length % 3], skin: PIEL[vecinos.length % 4], ph: rnd() * 6, throwAt: -9 });
for (const x of [-6.9, 6.8]) vecinos.push({ x, y: 3.05, yaw: -Math.PI / 2, ruana: RUANAS[vecinos.length % RUANAS.length], hat: SOMBRERO[vecinos.length % 3], skin: PIEL[vecinos.length % 4], ph: rnd() * 6, throwAt: -9 });
function ruana(x, y, zTop, zBot, cols, k) {
  // ruana de lana: un cono ancho que tapa los hombros y los brazos, a rayas de unos 3 px
  const capas = Math.round((zTop - zBot) / .12);
  for (let c = 0; c <= capas; c++) {
    const t = c / capas, z = lerp(zTop, zBot, t), r = (c === 0 ? .3 : lerp(.44, .6, t)) * k;
    const col = cols[(c === capas - 1 || c === capas - 3) ? 1 : 0]; // dos rayas cerca del borde, como las ruanas de lana
    for (let a = 0; a < 6.283; a += .42) sphere(x + Math.cos(a) * r, y + Math.sin(a) * r * .8, z, .15 * k, col, 'solid');
  }
  for (let a = 0; a < 6.283; a += .5) castShadow(x + Math.cos(a) * .5, y + Math.sin(a) * .5, zBot + .3, .2, 1, 0);
}
function vecino(v, t) {
  const since = t - v.throwAt, lift = since < .9 ? Math.sin(clamp(since / .9, 0, 1) * Math.PI) : 0;
  const sway = Math.sin(t * 1.4 + v.ph) * .04;
  const pal = { shirt: v.ruana[0], stripe: v.ruana[0], legs: [52, 50, 62], hair: [30, 24, 22], skin: v.skin, hat: v.hat };
  figure(v.x, v.y, v.yaw, { stance: .08, lean: sway, armR: .1 + lift * 2.5, armL: .1 }, pal, dynamicAdd);
  ruana(v.x, v.y, 2.18, 1.42, v.ruana, 1);
}

/* ---------- carrozas ---------- */
const VEL = 1.15;
const carroza1X = t => 11.4 - VEL * t;
const carroza2X = t => 11.4 - VEL * (t - 11.5);
const desvanecer = x => clamp((Math.abs(x) - 5.6) / 3.4, 0, 1); // se disuelven al entrar y salir del borde
const D = [.62, .785, 0], L = [D[1], -D[0], 0];
const at = (fx, a, b, z) => [fx + D[0] * a + L[0] * b, D[1] * a + L[1] * b, z];

function base(fx, cols, t) {
  for (let k = 0; k < 6; k++) box(fx - 2.6 + k * .87, -1.45, .25, fx - 1.73 + k * .87, 1.45, 1.25, cols[k % cols.length], k);
  box(fx - 2.6, -1.45, 1.25, fx + 2.62, 1.45, 1.35, [240, 236, 226], 9);
  for (let k = 0; k < 4; k++) { // ruedas que giran
    const wx = fx - 1.9 + (k % 2) * 3.8, wy = k < 2 ? 1.47 : -1.47, a = -t * VEL / .32;
    sphere(wx, wy, .3, .3, [36, 34, 40], 'solid');
    sphere(wx + Math.cos(a) * .16, wy + (wy > 0 ? .05 : -.05), .3 + Math.sin(a) * .16, .07, [170, 170, 176], 'solid');
  }
  if (!fadeCut) for (let k = 0; k < 5; k++) castShadow(fx - 2.2 + k * 1.1, 0, 1.0, 1.4);
}
function jinete(x, y, t, k, cols) {
  figure(x, y, -Math.PI / 4, { z: 1.35, armR: 2.3 + Math.sin(t * 6 + k) * .5, armL: .25, stance: .06, scale: .8 },
    { shirt: cols[k % cols.length], stripe: [250, 240, 230], legs: [40, 40, 50], hair: [30, 24, 22], skin: PIEL[k % 4], hat: k % 2 ? [240, 200, 60] : null }, dynamicAdd);
}
function diablo(fx, t) {
  const cols = [[60, 120, 200], [230, 120, 50], [90, 180, 120], [200, 60, 120]];
  base(fx, cols, t);
  jinete(fx - 2.1, 1.05, t, 0, cols); jinete(fx + 2.0, -1.0, t, 1, cols); jinete(fx + 2.1, 1.0, t, 2, cols);
  capsule(at(fx, 0, 0, 1.35), at(fx, 0, 0, 3.9), 1.05, .92, z => Math.floor(z * 2.2) % 3 === 0 ? [220, 170, 60] : [150, 36, 40], 'solid');
  const subir = Math.sin(t * 1.1) * .4;
  for (const sd of [-1, 1]) {
    const hom = at(fx, 0, sd * .95, 3.8), codo = at(fx, .45, sd * 1.9, 4.1 + subir), mano = at(fx, .8, sd * 2.8, 4.7 + subir * 1.4);
    capsule(hom, codo, .38, .32, () => [50, 96, 196], 'solid');
    capsule(codo, mano, .32, .24, () => [50, 96, 196], 'solid');
    sphere(...mano, .33, [60, 110, 210], 'solid');
    for (let f = -2; f <= 2; f++) {
      const a = f * .4, tip = [mano[0] + (L[0] * sd * Math.cos(a) + D[0] * .3) * .7, mano[1] + (L[1] * sd * Math.cos(a) + D[1] * .3) * .7, mano[2] + Math.sin(a) * .7 + .2];
      capsule(mano, tip, .09, .045, () => [74, 62, 200], 'solid');
    }
    if (!fadeCut) { castShadow(...codo, .35); castShadow(...mano, .35); }
  }
  const C = at(fx, 0, 0, 5.0);
  for (let k = 0; k < 16; k++) {
    const a = k / 16 * Math.PI * 1.4 - Math.PI * .2, len = 1.5 + .45 * Math.sin(t * 3 + k * 1.7);
    const col = [[250, 110, 30], [250, 200, 50], [220, 40, 40], [60, 90, 220]][k % 4];
    capsule([C[0] - D[0] * .3, C[1] - D[1] * .3, C[2] + .3], [C[0] - D[0] * .8 + L[0] * Math.cos(a) * len, C[1] - D[1] * .8 + L[1] * Math.cos(a) * len, C[2] + .3 + Math.sin(a) * len], .28, .06, () => col, 'solid');
  }
  sphere(...C, 1.0, [46, 96, 190], 'gloss');
  sphere(...at(fx, .32, 0, 4.3), .72, [56, 120, 214], 'solid');
  for (const sd of [-1, 1]) {
    sphere(...at(fx, .7, sd * .56, 4.68), .34, [90, 160, 230], 'gloss');
    capsule(at(fx, -.1, sd * .55, 5.7), at(fx, -.4, sd * 1.15, 6.5), .18, .05, () => [70, 44, 40], 'solid');
    sphere(...at(fx, .84, sd * .37, 5.08), .31, [18, 16, 30], 'solid');
    sphere(...at(fx, 1.06, sd * .37, 5.06), .16, Math.floor(t * 4) % 7 ? [255, 110, 30] : [255, 230, 140], 'gloss');
    capsule(at(fx, .92, sd * .13, 5.46), at(fx, .82, sd * .64, 5.38), .07, .05, () => [18, 16, 30], 'solid');
  }
  sphere(...at(fx, 1.06, 0, 4.75), .12, [18, 16, 30], 'solid');
  const abre = .08 + .13 * Math.max(0, Math.sin(t * BPS * Math.PI));
  sphere(...at(fx, .82, 0, 4.25 - abre), .36 + abre * 1.1, [60, 14, 24], 'solid');
  for (let k = -4; k <= 4; k++) {
    capsule(at(fx, 1.02, k * .11, 4.5), at(fx, 1.02, k * .11, 4.34), .065, .055, () => [250, 244, 220], 'solid');
    capsule(at(fx, .97, k * .1, 4.08 - abre * 1.4), at(fx, .97, k * .1, 4.22 - abre * 1.4), .06, .05, () => [250, 244, 220], 'solid');
  }
}
function cara(fx, a, b, z, R, piel, t, k) {
  // mujer sonriente con corona de plumas (como en la carroza real)
  const C = at(fx, a, b, z);
  for (let f = 0; f < 11; f++) { // corona de plumas en abanico
    const ang = (f / 10 - .5) * 2.4, col = [[230, 50, 60], [250, 200, 40], [60, 170, 90], [50, 110, 220], [240, 120, 40]][(f + k) % 5];
    const tip = [C[0] - D[0] * .2 + L[0] * Math.sin(ang) * R * 1.5, C[1] - D[1] * .2 + L[1] * Math.sin(ang) * R * 1.5, z + R * .5 + Math.cos(ang) * R * 1.5 + Math.sin(t * 2 + f) * .05];
    capsule([C[0] - D[0] * .2, C[1] - D[1] * .2, z + R * .6], tip, .2 * R, .06 * R, () => col, 'solid');
  }
  sphere(C[0] - D[0] * .25, C[1] - D[1] * .25, z + .1, R * 1.02, [30, 24, 26], 'solid'); // pelo
  sphere(...C, R, piel, 'gloss');
  for (const sd of [-1, 1]) {
    sphere(...at(fx, a + R * .82, b + sd * R * .36, z + R * .2), R * .2, [250, 248, 240], 'solid');
    sphere(...at(fx, a + R * .95, b + sd * R * .36, z + R * .19), R * .11, [30, 24, 26], 'solid');
    capsule(at(fx, a + R * .86, b + sd * R * .2, z + R * .45), at(fx, a + R * .8, b + sd * R * .55, z + R * .42), R * .05, R * .04, () => [30, 24, 26], 'solid');
    sphere(...at(fx, a + R * .72, b + sd * R * .58, z - R * .2), R * .16, [230, 110, 120], 'solid'); // chapetas
  }
  const risa = .06 * Math.max(0, Math.sin(t * BPS * Math.PI + k));
  sphere(...at(fx, a + R * .8, b, z - R * .38 - risa), R * .3, [150, 30, 50], 'solid');
  for (let q = -3; q <= 3; q++) sphere(...at(fx, a + R * .93, b + q * R * .09, z - R * .3), R * .07, [250, 248, 240], 'solid');
  for (let q = 0; q < 9; q++) sphere(...at(fx, a + R * .45, b + (q - 4) * R * .2, z - R * 1.0 + Math.abs(q - 4) * R * .05), R * .1, [[250, 200, 40], [230, 50, 60]][q % 2], 'gloss'); // collar
}
function mujeres(fx, t) {
  const cols = [[90, 60, 160], [230, 60, 140], [250, 190, 40], [60, 160, 200]];
  base(fx, cols, t);
  cara(fx, -.2, 1.55, 2.6, .85, PIEL[1], t, 1);
  cara(fx, -.2, -1.6, 2.5, .8, PIEL[3], t, 3);
  cara(fx, .1, 0, 3.6, 1.15, PIEL[0], t, 0);
  jinete(fx + 2.2, -1.0, t, 3, cols); jinete(fx - 2.2, 1.0, t, 4, cols);
  box(fx - 2.4, -1.3, 1.35, fx - 1.4, -.5, 2.1, [80, 170, 90], 12); // casita de colores, como en la carroza
  box(fx - 2.45, -1.35, 2.1, fx - 1.35, -.45, 2.3, [200, 60, 50], 13);
}

/* ---------- comparsa ---------- */
const comparsa = [];
for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) comparsa.push({ dx: -c * 1.3 - r * .55, y: r ? .8 : -.8, ph: (r + c) * .3, falda: (r + c) % 2 ? [236, 70, 150] : [70, 190, 90], skin: PIEL[(r * 3 + c) % 4] });
function bailarin(c, t) {
  const x = carroza1X(t) - 4.4 + c.dx, beat = t * BPS + c.ph;
  fadeCut = desvanecer(x) * .95;
  if (fadeCut > .94) return;
  const hop = Math.abs(Math.sin(beat * Math.PI)) * .2, giro = Math.PI + Math.sin(beat * Math.PI * .5) * .9, up = Math.sin(beat * Math.PI * .5);
  figure(x, c.y, giro, { z: hop, armR: 1.2 + up * 1.1, armL: 1.2 - up * 1.1, stance: .16 }, { shirt: [34, 32, 38], stripe: [34, 32, 38], legs: c.falda, hair: [30, 24, 22], skin: c.skin }, dynamicAdd);
  const hz = 2.6 + hop, fx = Math.cos(giro), fy = Math.sin(giro);
  for (let a = 0; a < 6.28; a += .55) sphere(x + Math.cos(a) * .36, c.y + Math.sin(a) * .36, 1.2 + hop, .2, c.falda, 'solid');
  sphere(x, c.y, hz + .05, .3, [214, 40, 44], 'gloss');
  for (const sd of [-1, 1]) capsule([x - fy * sd * .22, c.y + fx * sd * .22, hz + .15], [x - fy * sd * .5, c.y + fx * sd * .5, hz + .55], .08, .04, () => [244, 200, 60], 'solid');
  const ab = .85 + hop * 1.6;
  for (let k = -3; k <= 3; k++) {
    const a = k * .32 * ab, col = [[240, 90, 40], [250, 200, 50], [230, 50, 60]][(k + 3) % 3], bx = x - fx * .35, by = c.y - fy * .35;
    capsule([bx, by, 1.9 + hop], [bx - fx * .25 - fy * Math.sin(a), by - fy * .25 + fx * Math.sin(a), 1.9 + hop + Math.cos(a)], .1, .05, () => col, 'solid');
  }
}

/* ---------- un poco de talco (poca carioca) ---------- */
const parts = [], EVENTOS = [];
const talcoMap = new Float32Array(W * H);
function soplar(x, y, z, hacia, n, tipo) {
  for (let k = 0; k < n; k++) parts.push({
    x, y, z, vx: (rnd() - .5) * 1.4, vy: hacia * (1 + rnd() * 1.8), vz: .8 + rnd() * 1.8,
    r: tipo === 'espuma' ? .045 : .05 + rnd() * .06, life: 0, max: tipo === 'espuma' ? .7 : 1.2 + rnd() * 1.2, tipo,
  });
}
const S_ = { t: 0 };
function update(dt) {
  S_.t += dt;
  const t = S_.t;
  for (const v of vecinos) {
    if (t - v.throwAt > 2.5 && rnd() < dt * .22) { v.throwAt = t; v.kind = rnd() < .12 ? 'espuma' : 'talco'; EVENTOS.push([t + .2, v.kind, v.x]); }
    const since = t - v.throwAt, hacia = -Math.sign(v.y);
    if (v.kind === 'talco' && since >= .2 && since - dt < .2) soplar(v.x, v.y + hacia * .3, 2.3, hacia, 12, 'talco');
    if (v.kind === 'espuma' && since > .2 && since < .5) soplar(v.x, v.y + hacia * .3, 2.2, hacia, 1, 'espuma');
  }
  for (const fx of [carroza1X(t), carroza2X(t)]) if (Math.abs(fx) < 6 && rnd() < dt * .5) {
    soplar(fx + (rnd() - .5) * 3, 0, 2.0, rnd() < .5 ? 1 : -1, 14, 'talco'); EVENTOS.push([t, 'talco', fx]);
  }
  for (const q of parts) {
    q.life += dt;
    if (q.tipo === 'espuma') q.vz -= 9 * dt; else { q.vz -= 1.6 * dt; q.vx *= .98; q.vy *= .96; q.r += dt * .1; }
    q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
    if (q.z <= 0) { deposit(q.x, q.y, .12); q.life = q.max; }
  }
  for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life >= parts[i].max) parts.splice(i, 1);
}
function deposit(x, y, cant) {
  const p = project(x, y, 0), cx = p.sx | 0, cy = p.sy | 0;
  for (let dy = -2; dy <= 2; dy++) for (let dx = -3; dx <= 3; dx++) {
    const ix = cx + dx, iy = cy + dy;
    if (ix < 0 || iy < 0 || ix >= W || iy >= H) continue;
    const f = 1 - Math.hypot(dx / 3, dy / 2);
    if (f > 0) talcoMap[iy * W + ix] = Math.min(.55, talcoMap[iy * W + ix] + f * cant);
  }
}

/* ---------- dibujo ---------- */
function draw() {
  const t = S_.t;
  pix.set(bakedPix);
  zb.set(bakedZ);
  for (let i = 0; i < pix.length; i++) {
    const a = talcoMap[i];
    if (!a || bakedZ[i] !== groundZ[i]) continue;
    if (a > bayerAt(i % W, i / W | 0) * .9 + .08) pix[i] = rgb(...TALCO);
  }
  pendingShadows.length = 0;
  for (const v of vecinos) vecino(v, t);
  for (const c of comparsa) bailarin(c, t);
  fadeCut = 0;
  for (const [fx, fn] of [[carroza1X(t), diablo], [carroza2X(t), mujeres]]) {
    const f = desvanecer(fx);
    if (f > .97 || fx > 14) continue;
    fadeCut = f * .96;
    fn(fx, t);
  }
  fadeCut = 0;
  for (const q of parts) {
    fadeCut = q.tipo === 'espuma' ? 0 : clamp(q.life / q.max, 0, 1) * .9;
    sphere(q.x, q.y, q.z, q.r, q.tipo === 'espuma' ? [250, 250, 246] : [244, 242, 236], q.tipo === 'espuma' ? 'gloss' : 'rough');
  }
  fadeCut = 0;
  const windT = Math.floor(t * WIND_FPS) / WIND_FPS;
  drawLeaves(windT);
  drawTufts(windT);
  flushShadows();
  applyShadows(bakedZ);
  shadeEdges();
  ctx.putImageData(image, 0, 0);
}

bake();
window.__carnaval = { step(dt) { update(dt); draw(); }, S: S_, EVENTOS, DUR, FPS_V, BPS, pix, W, H };
