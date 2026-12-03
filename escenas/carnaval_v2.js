'use strict';
// Senda del Carnaval, Pasto, 6 de enero (Desfile Magno / Día de Blancos).
// Basado en lo observado en videos y fotos reales: adoquín claro de la Senda, vallas azules, graderías
// llenas, carpas azules, pilares tallados; comparsa de cascos rojos con cuernos y alas de plumas;
// carroza con un diablo azul de calavera, pelo de fuego y brazos abiertos, con gente montada.
// Se carga después de engine.js. Línea de tiempo fija (cada cuadro sale igual siempre).
const DUR = 24, FPS_V = 30, BPS = 2;
let seed = 2026;
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

/* ---------- colores observados ---------- */
const ADOQUIN = [196, 190, 180], FRANJA = [150, 146, 140], AZUL_VALLA = [38, 72, 156];
const METAL = [128, 132, 140], CARPA = [46, 96, 190], MADERA = [104, 66, 40], MADERA_C = [150, 104, 64];
const EDIF = [[222, 206, 178], [176, 98, 72], [236, 232, 222], [200, 186, 160]];
const TALCO = [248, 246, 240];
const ROPA = [[196, 58, 52], [44, 74, 128], [60, 120, 80], [210, 170, 60], [120, 70, 130], [70, 70, 76], [200, 120, 60], [230, 230, 224], [38, 38, 44]];
const PIEL = [[204, 150, 112], [176, 124, 92], [222, 172, 134], [150, 104, 78]];

/* ---------- suelo ---------- */
const CALLE = 2.6, VALLA = 2.75;
function groundColor(x, y, ix, iy, i) {
  const edge = Math.pow(Math.pow(Math.abs(x) / 12.6, 4) + Math.pow(Math.abs(y + .9) / 6.8, 4), .25);
  const rough = edge + (noise(x * 1.1, y * 1.1) - .5) * .12;
  if (rough > 1.04) return 0;
  if (rough > .93 && hash(ix, iy) < (rough - .93) / .11) return 0;
  const fine = hash(ix, iy);
  if (Math.abs(y) < CALLE) {
    kinds[i] = 1;
    if (fine > .987) return rgb(...ROPA[(fine * 1000 | 0) % 5]); // papelitos
    const diag = ((x + y * .55) / 1.6) % 1, band = Math.abs(diag) < .16 || Math.abs(diag) > .84 + 0;
    const c = band ? FRANJA : ADOQUIN;
    const tile = (Math.floor(x / .35) + Math.floor(y / .7)) % 2 ? .25 : 0;
    return rampOf(c)[clamp(Math.floor(2.5 + tile + (noise(x * 2, y * 2) - .5) * .9 + (bayerAt(ix, iy) - .5) * .6), 1, 4)];
  }
  kinds[i] = 2; // andén y zona del público: asfalto gastado
  return rampOf([92, 92, 98])[clamp(Math.floor(2 + (noise(x * 3, y * 3) - .5) + (bayerAt(ix, iy) - .5) * .7), 1, 3)];
}
function paint(x, y, z, c, level) {
  const p = project(x, y, z), ix = p.sx | 0, iy = p.sy | 0;
  if (ix < 0 || iy < 0 || ix >= W || iy >= H) return;
  const i = iy * W + ix;
  if (p.d <= zb[i]) return;
  zb[i] = p.d;
  pix[i] = rampOf(c)[clamp(Math.floor(level + (bayerAt(ix, iy) - .5) * .6), 0, 4)];
}
const ST = .045;

/* ---------- lo fijo (se hornea una vez) ---------- */
function vallas() {
  for (const y of [-VALLA, VALLA]) for (let x = -11; x < 11; x += 2.2) {
    box(x, y - .04, .72, x + 2.12, y + .04, .8, AZUL_VALLA, 1);
    box(x, y - .04, .05, x + 2.12, y + .04, .12, AZUL_VALLA, 2);
    for (let q = 0; q <= 2.12; q += .14) box(x + q, y - .02, .12, x + q + .03, y + .02, .72, AZUL_VALLA, 3);
    box(x, y - .05, 0, x + .07, y + .05, .85, AZUL_VALLA, 4);
  }
}
function gente(x, y, z, yaw, pal, pose) {
  pendingShadows.length = 0;
  figure(x, y, yaw, Object.assign({ z, stance: .08 }, pose || {}), pal, dynamicAdd);
  flushShadows();
}
function palAzar() {
  return { shirt: ROPA[rnd() * ROPA.length | 0], stripe: ROPA[rnd() * ROPA.length | 0], legs: [40 + rnd() * 40, 44, 60], hair: [30, 24, 22], skin: PIEL[rnd() * PIEL.length | 0], hat: rnd() < .35 ? ROPA[rnd() * ROPA.length | 0] : null };
}
function graderias() {
  // tres gradas metálicas con gente sentada y de pie, del lado de atrás
  for (let k = 0; k < 3; k++) {
    const y1 = -3.5 - k * .6, y0 = y1 - .6, z = .45 * (k + 1);
    box(-10.4, y0, 0, 9.6, y1, z, METAL, k + 1);
    for (let x = -10.1; x < 9.4; x += .5 + rnd() * .15) gente(x, (y0 + y1) / 2, z, Math.PI / 2, palAzar(), { armR: rnd() < .15 ? 2.6 : .1, armL: .1 });
  }
  // carpas azules detrás
  for (let x = -9.8; x < 9; x += 3.4) {
    for (const [px, py] of [[0, 0], [3, 0], [0, -1.6], [3, -1.6]]) box(x + px, -5.4 + py, 0, x + px + .08, -5.32 + py, 3.0, [220, 220, 224], 5);
    box(x - .1, -7.1, 3.0, x + 3.2, -5.2, 3.12, CARPA, 6);
    box(x - .1, -5.3, 2.75, x + 3.2, -5.2, 3.0, [240, 240, 244], 7);
  }
}
function edificios() {
  // fondo de edificios de 3 a 5 pisos, con rejilla de ventanas
  const lotes = [[-11.4, -6.6, 6.2, 0], [-6.6, -2.8, 7.6, 1], [-2.8, 1.6, 5.6, 2], [1.6, 6.4, 8.2, 3], [6.4, 10.4, 6.6, 1]];
  for (const [x0, x1, h, c] of lotes) {
    const col = EDIF[c], yF = -7.4;
    for (let x = x0; x <= x1; x += ST) for (let z = 0; z <= h; z += ST) {
      const wx = ((x - x0) / .75) % 1, wz = (z / .95) % 1;
      const vent = wx > .22 && wx < .78 && wz > .3 && wz < .8;
      paint(x, yF, z, vent ? [70, 84, 104] : col, vent ? 2.4 + (wz > .7 ? 1 : 0) : 2.6 + noise(x, z) * .6);
    }
    for (let x = x0; x <= x1; x += ST) for (let y = yF - 1.2; y <= yF; y += ST) paint(x, y, h, col, 3.4);
    for (let y = yF - 1.2; y <= yF; y += ST) for (let z = 0; z <= h; z += ST) paint(x1, y, z, col, 1.4 + ((z / .95) % 1 > .3 && (z / .95) % 1 < .8 && ((y - yF) / .6) % 1 < -.4 ? -.8 : 0));
  }
}
function pilares() {
  // pilares tallados de la Senda (madera con bandas y discos de sol)
  for (const [x, y] of [[-10.2, -3.15], [-10.2, 3.15]]) {
    for (let z = 0; z < 6.4; z += .5) {
      const banda = Math.floor(z / .5) % 3 === 1;
      box(x - .35, y - .35, z, x + .35, y + .35, z + .5, banda ? MADERA_C : MADERA, z * 10 | 0);
    }
    for (let k = 0; k < 3; k++) sphere(x + .36, y, 1.6 + k * 1.6, .2, [220, 160, 60], 'gloss');
    box(x - .5, y - .5, 6.4, x + .5, y + .5, 6.6, MADERA_C, 9);
    for (let z = .5; z < 6.4; z += .5) castShadow(x, y, z, .4);
  }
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
  groundZ.set(zb);
  edificios();
  graderias();
  vallas();
  pilares();
  bakeOcclusion();
  staticShadow.set(shadowMask);
  applyShadows(groundZ);
  bakedPix.set(pix);
  bakedZ.set(zb);
}

/* ---------- gente que se mueve ---------- */
const publico = [];
function crearPublico() {
  // primera fila pegada a la valla de atrás, y unos pocos adelante en las puntas
  for (let x = -9.8; x <= 9.8; x += .62 + rnd() * .2) publico.push(espect(x, -3.05 - rnd() * .15, Math.PI / 2));
  for (let x = -9.8; x <= 9.8; x += .7 + rnd() * .3) if (Math.abs(x) > 6.8) publico.push(espect(x, 3.05 + rnd() * .2, -Math.PI / 2));
}
function espect(x, y, yaw) {
  return { x, y, yaw, ph: rnd() * 6.28, pal: palAzar(), sombrilla: rnd() < .1 ? [CARPA, [220, 60, 60], [240, 200, 50]][rnd() * 3 | 0] : null, throwAt: -9, kind: 'talco' };
}
// comparsa: cascos rojos con cuernos, alas de plumas, falda rosada y verde, camisa negra
const comparsa = [];
for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) comparsa.push({
  dx: -c * 1.25 - (r % 2) * .6, y: (r - 1) * 1.45, ph: (r + c) * .25,
  pal: { shirt: [34, 32, 38], stripe: [34, 32, 38], legs: (r + c) % 2 ? [230, 60, 140] : [60, 170, 80], hair: [30, 24, 22], skin: PIEL[(r * 4 + c) % 4] },
  falda: (r + c) % 2 ? [236, 70, 150] : [70, 190, 90],
});

/* ---------- talco y espuma ---------- */
const parts = [], EVENTOS = [];
const talcoMap = new Float32Array(W * H);
function soplar(x, y, z, hacia, fuerza, n, tipo) {
  for (let k = 0; k < n; k++) parts.push({
    x, y, z, vx: (rnd() - .5) * 1.8 * fuerza, vy: hacia * (1.2 + rnd() * 2.4) * fuerza, vz: 1 + rnd() * 2.4 * fuerza,
    r: tipo === 'espuma' ? .05 : .06 + rnd() * .08, life: 0, max: tipo === 'espuma' ? .9 : 1.6 + rnd() * 1.8, tipo,
  });
}
function depositar(x, y, cant) {
  const p = project(x, y, 0), cx = p.sx | 0, cy = p.sy | 0;
  for (let dy = -3; dy <= 3; dy++) for (let dx = -5; dx <= 5; dx++) {
    const ix = cx + dx, iy = cy + dy;
    if (ix < 0 || iy < 0 || ix >= W || iy >= H) continue;
    const f = 1 - Math.hypot(dx / 5, dy / 3);
    if (f > 0) talcoMap[iy * W + ix] += f * cant;
  }
}

/* ---------- tiempo ---------- */
const S_ = { t: 0 };
const carrozaX = t => 9.6 - t * .62;
const comparsaX = t => carrozaX(t) - 4.0;
const tormenta = t => clamp((t - 16) / 4, 0, 1);
const disolver = t => clamp((t - 20.2) / 2.3, 0, 1);

function update(dt) {
  S_.t += dt;
  const t = S_.t, rate = .3 + t * .08 + tormenta(t) * 3;
  for (const p of publico) {
    if (t - p.throwAt > 1.1 && rnd() < rate * dt / 5 && t < 21.5) {
      p.throwAt = t; p.kind = rnd() < .3 ? 'espuma' : 'talco';
      EVENTOS.push([t + .18, p.kind, p.x]);
    }
    const since = t - p.throwAt, hacia = -Math.sign(p.y);
    if (p.kind === 'talco' && since >= .18 && since - dt < .18) soplar(p.x, p.y + hacia * .3, 2.3, hacia, 1, 26, 'talco');
    if (p.kind === 'espuma' && since > .15 && since < .85) soplar(p.x, p.y + hacia * .3, 2.2, hacia, 1.6, 3, 'espuma');
  }
  // los de la carroza también tiran talco
  if (t > 3 && t < 21 && rnd() < dt * 1.2) {
    const x = carrozaX(t) + (rnd() - .5) * 3;
    soplar(x, 0, 2.2, rnd() < .5 ? 1 : -1, 1.2, 30, 'talco');
    EVENTOS.push([t, 'talco', x]);
  }
  if (tormenta(t) > 0) for (let k = 0; k < tormenta(t) * 6; k++) {
    parts.push({ x: (rnd() - .5) * 22, y: (rnd() - .5) * 6, z: rnd() * 3, vx: .4 + rnd(), vy: rnd() - .5, vz: .3 + rnd() * .6, r: .12 + rnd() * .2, life: 0, max: 2 + rnd() * 2, tipo: 'talco' });
  }
  for (const q of parts) {
    q.life += dt;
    if (q.tipo === 'espuma') q.vz -= 9 * dt; else { q.vz -= 1.8 * dt; q.vx *= .985; q.vy *= .97; q.r += dt * .12; }
    q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
    if (q.z <= 0) { depositar(q.x, q.y, q.tipo === 'espuma' ? .5 : .3); q.life = q.max; }
  }
  for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life >= parts[i].max) {
    if (parts[i].tipo === 'talco' && rnd() < .3) depositar(parts[i].x, parts[i].y, .08);
    parts.splice(i, 1);
  }
}

/* ---------- dibujo ---------- */
const blanqueo = (c, k) => [lerp(c[0], 246, k), lerp(c[1], 244, k), lerp(c[2], 238, k)];
const palCache = new Map();
function palBlanca(pal, k) {
  const q = Math.round(k * 10) / 10;
  let m = palCache.get(pal); if (!m) palCache.set(pal, m = {});
  if (!m[q]) { const o = {}; for (const f in pal) o[f] = pal[f] ? blanqueo(pal[f], q) : pal[f]; m[q] = o; }
  return m[q];
}
function sombrilla(x, y, z, c) {
  capsule([x, y, z - 1.1], [x, y, z], .03, .03, () => [60, 56, 54], 'solid');
  for (let r = 0; r <= .7; r += .14) for (let a = 0; a < 6.28; a += .5 / Math.max(r, .2)) {
    const seg = Math.floor(a / 6.28 * 8) % 2;
    sphere(x + Math.cos(a) * r, y + Math.sin(a) * r, z + .25 - r * r * .5, .12, seg ? c : [240, 236, 226], 'solid');
  }
  castShadow(x, y, z, .7, 1, .2);
}
function espectador(p, t) {
  const since = t - p.throwAt, lift = since < .9 ? Math.sin(clamp(since / .9, 0, 1) * Math.PI) : 0;
  const wh = clamp(t * .03, 0, .7);
  const hand = figure(p.x, p.y, p.yaw, { stance: .08, lean: Math.sin(t * 1.3 + p.ph) * .03, armR: .1 + lift * 2.6, armL: .1 + (p.sombrilla ? 1.4 : 0) }, palBlanca(p.pal, wh), dynamicAdd);
  if (p.sombrilla) sombrilla(p.x + .1, p.y, 3.15, p.sombrilla);
  if (lift > .2 && p.kind === 'espuma') capsule(hand, [hand[0], hand[1], hand[2] + .3], .08, .08, () => [60, 150, 220], 'gloss');
}
function bailarin(c, t) {
  const x = comparsaX(t) + c.dx, beat = t * BPS + c.ph;
  const hop = Math.abs(Math.sin(beat * Math.PI)) * .22, wh = Math.min(.5, t * .02);
  const giro = Math.PI + Math.sin(beat * Math.PI * .5) * .9, up = Math.sin(beat * Math.PI * .5);
  figure(x, c.y, giro, { z: hop, armR: 1.2 + up * 1.2, armL: 1.2 - up * 1.2, stance: .16 }, palBlanca(c.pal, wh), dynamicAdd);
  const hz = 2.6 + hop, fx = Math.cos(giro), fy = Math.sin(giro);
  // falda de vuelo
  for (let a = 0; a < 6.28; a += .55) sphere(x + Math.cos(a) * .36, c.y + Math.sin(a) * .36, 1.2 + hop, .2, blanqueo(c.falda, wh), 'solid');
  // casco rojo con cuernos amarillos
  sphere(x, c.y, hz + .05, .3, blanqueo([214, 40, 44], wh), 'gloss');
  for (const sd of [-1, 1]) capsule([x - fy * sd * .22, c.y + fx * sd * .22, hz + .15], [x - fy * sd * .5, c.y + fx * sd * .5, hz + .55], .08, .04, () => [244, 200, 60], 'solid');
  // alas de plumas detrás de la espalda, que se abren con el salto
  const ab = .85 + hop * 1.6;
  for (let k = -3; k <= 3; k++) {
    const a = k * .32 * ab, col = [[240, 90, 40], [250, 200, 50], [230, 50, 60]][(k + 3) % 3];
    const bx = x - fx * .35, by = c.y - fy * .35;
    capsule([bx, by, 1.9 + hop], [bx - fx * .25 - fy * Math.sin(a) * 1.0, by - fy * .25 + fx * Math.sin(a) * 1.0, 1.9 + hop + Math.cos(a) * 1.0], .1, .05, () => blanqueo(col, wh), 'solid');
  }
}
function carroza(t) {
  const fx = carrozaX(t), wh = Math.min(.45, t * .018);
  const K = c => blanqueo(c, wh);
  // base pintada con figuras de colores
  const pint = [[60, 120, 200], [230, 120, 50], [90, 180, 120], [200, 60, 120], [240, 200, 70]];
  for (let k = 0; k < 7; k++) box(fx - 3 + k * .86, -1.5, .1, fx - 2.14 + k * .86, 1.5, 1.3, K(pint[(k * 3) % 5]), k);
  for (let k = 0; k < 5; k++) castShadow(fx - 2.4 + k * 1.2, 0, 1.0, 1.4);
  // gente montada en la carroza, saludando
  for (let k = 0; k < 5; k++) {
    const y = k % 2 ? 1.1 : -1.1, x = fx - 2.6 + k * 1.3;
    figure(x, y, -Math.PI / 4, { z: 1.3, armR: 2.2 + Math.sin(t * 6 + k) * .5, armL: .2, stance: .06, scale: .85 }, palBlanca({ shirt: pint[k], stripe: [250, 240, 230], legs: [40, 40, 50], hair: [30, 24, 22], skin: PIEL[k % 4], hat: k % 2 ? [240, 200, 60] : null }, wh), dynamicAdd);
  }
  // el diablo azul: túnica roja, calavera, pelo de fuego, brazos abiertos
  const d = [.62, .785, 0], s = [d[1], -d[0], 0];
  const at = (a, b, z) => [fx + d[0] * a + s[0] * b, d[1] * a + s[1] * b, z];
  capsule(at(0, 0, 1.3), at(0, 0, 4.1), 1.15, 1.0, z => K(Math.floor(z * 2) % 3 === 0 ? [220, 170, 60] : [150, 36, 40]), 'solid');
  castShadow(fx, 0, 3, 1.2, 1, .2);
  const subir = Math.sin(t * .9) * .35; // los brazos suben y bajan despacio, como en la carroza real
  for (const sd of [-1, 1]) {
    const hom = at(0, sd * 1.0, 4.0), codo = at(.5, sd * 2.0, 4.3 + subir), mano = at(.9, sd * 3.0, 4.9 + subir * 1.5);
    capsule(hom, codo, .42, .34, () => K([50, 96, 196]), 'solid');
    capsule(codo, mano, .34, .26, () => K([50, 96, 196]), 'solid');
    sphere(...mano, .36, K([60, 110, 210]), 'solid');
    for (let f = -2; f <= 2; f++) {
      const ang = f * .38, tip = [mano[0] + (s[0] * sd * Math.cos(ang) + d[0] * .3) * .8, mano[1] + (s[1] * sd * Math.cos(ang) + d[1] * .3) * .8, mano[2] + Math.sin(ang) * .8 + .2];
      capsule(mano, tip, .1, .05, () => K([70, 60, 200]), 'solid');
    }
    castShadow(...codo, .4); castShadow(...mano, .4);
  }
  // cabeza de calavera azul
  const C = at(.0, 0, 5.3);
  for (let k = 0; k < 18; k++) { // pelo de fuego
    const a = k / 18 * Math.PI * 1.4 - Math.PI * .2, len = 1.7 + .5 * Math.sin(t * 3 + k * 1.7);
    const col = K([[250, 110, 30], [250, 200, 50], [220, 40, 40], [60, 90, 220]][k % 4]);
    capsule([C[0] - d[0] * .3, C[1] - d[1] * .3, C[2] + .3], [C[0] - d[0] * .9 + s[0] * Math.cos(a) * len, C[1] - d[1] * .9 + s[1] * Math.cos(a) * len, C[2] + .3 + Math.sin(a) * len], .3, .06, () => col, 'solid');
  }
  // cráneo azul con pómulos marcados y mandíbula ancha
  sphere(...C, 1.1, K([46, 96, 190]), 'gloss');
  sphere(...at(.35, 0, 4.55), .8, K([56, 120, 214]), 'solid');                       // mandíbula
  for (const sd of [-1, 1]) sphere(...at(.75, sd * .62, 4.95), .38, K([90, 160, 230]), 'gloss'); // pómulos
  for (const sd of [-1, 1]) {
    capsule(at(-.1, sd * .6, 6.05), at(-.45, sd * 1.25, 6.9), .2, .05, () => [70, 44, 40], 'solid'); // cuernos
    sphere(...at(.92, sd * .4, 5.38), .34, [18, 16, 30], 'solid');                   // cuenca honda
    const brillo = Math.floor(t * 4) % 7 ? [255, 110, 30] : [255, 230, 140];
    sphere(...at(1.16, sd * .4, 5.36), .17, brillo, 'gloss');                       // ojo encendido
    capsule(at(1.0, sd * .14, 5.78), at(.9, sd * .7, 5.68), .08, .06, () => [18, 16, 30], 'solid'); // ceño
  }
  sphere(...at(1.16, 0, 5.02), .13, [18, 16, 30], 'solid');                         // nariz de calavera
  const abre = .08 + .14 * Math.max(0, Math.sin(t * BPS * Math.PI));
  sphere(...at(.9, 0, 4.5 - abre), .4 + abre * 1.2, [60, 14, 24], 'solid');
  for (let k = -4; k <= 4; k++) {
    capsule(at(1.12, k * .12, 4.78), at(1.12, k * .12, 4.6), .07, .06, () => K([250, 244, 220]), 'solid');               // dientes de arriba
    capsule(at(1.06, k * .11, 4.32 - abre * 1.5), at(1.06, k * .11, 4.48 - abre * 1.5), .065, .055, () => K([250, 244, 220]), 'solid'); // de abajo
  }
}
function draw() {
  const t = S_.t;
  pix.set(bakedPix);
  zb.set(bakedZ);
  for (let i = 0; i < pix.length; i++) {
    const a = talcoMap[i];
    if (!a || !ground[i] || bakedZ[i] !== groundZ[i]) continue;
    const ix = i % W, iy = i / W | 0;
    if (Math.min(1, a) > bayerAt(ix, iy) * .9 + .05) pix[i] = hash(ix, iy) > .5 ? rgb(...TALCO) : rgb(232, 230, 226);
  }
  pendingShadows.length = 0;
  for (const p of publico) espectador(p, t);
  for (const c of comparsa) bailarin(c, t);
  carroza(t);
  for (const q of parts) {
    fadeCut = q.tipo === 'espuma' ? 0 : clamp(q.life / q.max, 0, 1) * .9;
    sphere(q.x, q.y, q.z, q.r, q.tipo === 'espuma' ? [250, 250, 246] : [244, 242, 236], q.tipo === 'espuma' ? 'gloss' : 'rough');
  }
  fadeCut = 0;
  flushShadows();
  applyShadows(bakedZ);
  shadeEdges();
  const h = tormenta(t) * .5, dv = disolver(t);
  if (h > 0 || dv > 0) for (let iy = 0; iy < H; iy++) for (let ix = 0; ix < W; ix++) {
    const i = iy * W + ix;
    if (dv < .02 && pix[i] === 0xffffffff) continue; // el blanco del fondo no se mancha hasta disolver
    const n = noise(ix * .045 + t * .5, iy * .06 - t * .15);
    if (n * h + dv * 1.15 > bayerAt(ix, iy) * .9 + .35 * (1 - dv)) pix[i] = dv > .5 && n * h + dv * 1.15 > 1 ? rgb(255, 255, 255) : rgb(...TALCO);
  }
  ctx.putImageData(image, 0, 0);
}

bake();
crearPublico();
window.__carnaval = { step(dt) { update(dt); draw(); }, S: S_, EVENTOS, DUR, FPS_V, BPS, pix, W, H };
