'use strict';
// Desfile Magno, Carnaval de Negros y Blancos, Pasto (6 de enero).
// Se carga después de engine.js. Línea de tiempo fija: el mismo cuadro sale igual siempre (para el video).
const DUR = 24, FPS_V = 30, BPS = 2; // sanjuanito a 120 negras por minuto
let seed = 12345;
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

/* ---------- colores ---------- */
const ASFALTO = [96, 96, 104], ANDEN = [178, 170, 158], BORDILLO = [214, 208, 196];
const TEJA = [176, 82, 58], BLANCO_CAL = [236, 230, 214], BALCON = [240, 238, 230], MADERA = [96, 62, 40];
const FACHADAS = [[226, 186, 98], [232, 226, 210], [214, 150, 126], [140, 176, 186]];
const TALCO = [248, 246, 240];
const ROPA = [[196, 58, 52], [44, 74, 128], [60, 120, 80], [210, 170, 60], [120, 70, 130], [70, 70, 76], [200, 120, 60]];
const PIEL = [[204, 150, 112], [176, 124, 92], [222, 172, 134], [150, 104, 78]];

/* ---------- suelo ---------- */
const KIND_STREET = 1, KIND_WALK = 2;
function groundColor(x, y, ix, iy, i) {
  const edge = Math.pow(Math.pow(Math.abs(x) / 12.6, 4) + Math.pow(Math.abs(y + .6) / 6.4, 4), .25);
  const rough = edge + (noise(x * 1.1, y * 1.1) - .5) * .13;
  if (rough > 1.04) return 0;
  if (rough > .92 && hash(ix, iy) < (rough - .92) / .12) return 0;
  const fine = hash(ix, iy);
  if (Math.abs(y) < 1.8) {
    kinds[i] = KIND_STREET;
    if (fine > .985) return rgb(...ROPA[(fine * 1000 | 0) % ROPA.length]); // confeti
    if (Math.abs(y) < .06 && (Math.floor(x / .9) % 2 === 0)) return rgb(226, 196, 80);
    const r = rampOf(ASFALTO);
    return r[clamp(Math.floor(2.2 + (noise(x * 2, y * 2) - .5) * 1.2 + (bayerAt(ix, iy) - .5) * .7), 1, 3)];
  }
  if (Math.abs(y) < 3.3) {
    kinds[i] = KIND_WALK;
    if (Math.abs(Math.abs(y) - 1.86) < .07) return rgb(...BORDILLO);
    const tile = (Math.floor(x / .6) + Math.floor(y / .6)) % 2;
    return rampOf(ANDEN)[clamp(Math.floor(2.4 + tile * .5 + (fine - .5) * .5 + (bayerAt(ix, iy) - .5) * .5), 1, 4)];
  }
  kinds[i] = KIND_GRASS;
  const t = noise(x * .9, y * .9) * 1.15 + (fine - .5) * .55 - .08;
  return rgb(...GRASS[clamp(Math.floor(t * 4.2), 0, 3)]);
}
function paint(x, y, z, c, level) {
  const p = project(x, y, z), ix = p.sx | 0, iy = p.sy | 0;
  if (ix < 0 || iy < 0 || ix >= W || iy >= H) return;
  const i = iy * W + ix;
  if (p.d <= zb[i]) return;
  zb[i] = p.d;
  pix[i] = rampOf(c)[clamp(Math.floor(level + (bayerAt(ix, iy) - .5) * .6), 0, 4)];
}
const ST = .04;

/* ---------- casas coloniales ---------- */
const CASAS = [
  { x0: -10.6, x1: -5.2, h: 3.5, c: 0 },
  { x0: -5.2, x1: .6, h: 4.1, c: 1 },
  { x0: .6, x1: 5.6, h: 3.6, c: 2 },
  { x0: 5.6, x1: 10.4, h: 3.3, c: 3 },
];
const YF = -3.3, YB = -5.0; // fachada y fondo
function ventana(x, z, casa) {
  // devuelve null (muro), 'vano' (oscuro) o 'marco' (blanco)
  const w = 1.2, cx = Math.floor((x - casa.x0) / w), lx = (x - casa.x0) - cx * w - w / 2;
  const piso = z < 1.7 ? 0 : 1, zc = piso ? 2.6 : 1.0;
  if (cx < 0 || casa.x0 + (cx + 1) * w > casa.x1 + .01) return null;
  const hw = piso ? .32 : .36, hh = piso ? .5 : .62, lz = z - zc;
  if (Math.abs(lx) < hw && Math.abs(lz) < hh) return 'vano';
  if (Math.abs(lx) < hw + .08 && Math.abs(lz) < hh + .08) return 'marco';
  return null;
}
function bakeCasa(c) {
  const col = FACHADAS[c.c];
  for (let x = c.x0; x <= c.x1; x += ST) for (let z = 0; z <= c.h; z += ST) {
    if (z < .5) { paint(x, YF, z, col, 1.4); continue; }            // zócalo
    const v = ventana(x, z, c);
    if (v === 'vano') paint(x, YF, z, [40, 36, 44], 1.6 + (z % .3 < .03 ? 1 : 0));
    else if (v === 'marco') paint(x, YF, z, BLANCO_CAL, 3);
    else paint(x, YF, z, col, 2.5 + noise(x * 2, z * 2) * .7);
  }
  // tejado de barro: baja desde la cumbrera hacia la calle
  for (let x = c.x0 - .1; x <= c.x1 + .1; x += ST) for (let y = YB; y <= YF + .45; y += ST) {
    const t = (y - YB) / (YF + .45 - YB), z = c.h + .9 - t * .9;
    const row = Math.floor(y / .22), stripe = ((x + row * .11) / .22) % 1 < .25;
    paint(x, y, z, TEJA, 3 + (stripe ? -1 : 0) + (noise(x * 3, y * 3) - .5) * .6);
  }
  // balcones blancos del segundo piso
  const w = 1.2;
  for (let k = 0; c.x0 + (k + 1) * w <= c.x1 + .01; k++) {
    if (k % 2 && c.c !== 1) continue;
    const bx = c.x0 + k * w + w / 2;
    box(bx - .5, YF, 1.95, bx + .5, YF + .5, 2.03, BALCON, k);
    for (let q = -.45; q <= .46; q += .15) box(bx + q, YF + .44, 2.03, bx + q + .05, YF + .5, 2.5, BALCON, k + 9);
    box(bx - .5, YF + .42, 2.5, bx + .5, YF + .52, 2.56, BALCON, k + 3);
    for (let q = -.4; q <= .4; q += .3) castShadow(bx + q, YF + .3, 2.0, .3);
  }
  for (let x = c.x0; x <= c.x1; x += .4) castShadow(x, YF + .2, c.h + .4, .4);
}
function bakeVallas() {
  const metal = [150, 156, 166];
  for (const y of [-2.0, 2.0]) for (let x = -10.2; x < 10.2; x += 2.1) {
    for (let q = 0; q <= 1.9; q += .19) box(x + q, y - .03, 0, x + q + .04, y + .03, .78, metal, 1);
    box(x, y - .04, .72, x + 1.94, y + .04, .8, metal, 2);
    box(x, y - .04, .1, x + 1.94, y + .04, .16, metal, 3);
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
  growGrass();
  groundZ.set(zb);
  for (const c of CASAS) {
    bakeCasa(c);
    box(c.x0, YB, 0, c.x1, YF, .02, FACHADAS[c.c], 1); // tapa (no se ve, da profundidad)
  }
  bakeVallas();
  pendingShadows.length = 0;
  bakeOcclusion();
  staticShadow.set(shadowMask);
  applyShadows(groundZ);
  bakedPix.set(pix);
  bakedZ.set(zb);
}

/* ---------- gente ---------- */
const publico = [];
function crearPublico() {
  for (const lado of [-1, 1]) for (let x = -9.6; x <= 9.6; x += (lado > 0 ? 1.5 : 1.05) + rnd() * .5) {
    if (lado > 0 && Math.abs(x) < 6.2) continue; // adelante solo en las puntas: la calle queda a la vista
    const y = lado * (2.55 + rnd() * .5);
    publico.push({
      x, y, yaw: lado < 0 ? Math.PI / 2 : -Math.PI / 2, ph: rnd() * 6.28,
      pal: { shirt: ROPA[rnd() * ROPA.length | 0], stripe: ROPA[rnd() * ROPA.length | 0], legs: [52 + rnd() * 30, 50, 66], hair: [30, 24, 22], skin: PIEL[rnd() * PIEL.length | 0], hat: rnd() < .4 ? [60 + rnd() * 140, 50 + rnd() * 60, 44] : null },
      sombrilla: rnd() < .14 ? ROPA[rnd() * ROPA.length | 0] : null,
      throwAt: -9, kind: 'talco',
    });
  }
}
const comparsa = [];
for (let k = 0; k < 6; k++) comparsa.push({
  dx: -3.4 - (k % 3) * 1.15, y: k < 3 ? -.75 : .75, ph: k * .7,
  pal: { shirt: [[230, 60, 140], [40, 170, 210], [250, 200, 40]][k % 3], stripe: [250, 246, 236], legs: [240, 236, 228], hair: [30, 24, 22], skin: PIEL[k % 4] },
  plumas: [[240, 80, 60], [250, 210, 50], [60, 180, 220]],
});

/* ---------- partículas de talco y espuma ---------- */
const parts = [];
const EVENTOS = []; // para el sonido
const talcoMap = new Float32Array(W * H);
function soplar(x, y, z, hacia, fuerza, n, tipo) {
  for (let k = 0; k < n; k++) {
    const a = (rnd() - .5) * 1.4;
    parts.push({
      x, y, z, vx: (rnd() - .5) * 1.6 * fuerza, vy: hacia * (1.2 + rnd() * 2.2) * fuerza + Math.sin(a), vz: 1 + rnd() * 2.4 * fuerza,
      r: tipo === 'espuma' ? .05 : .06 + rnd() * .08, life: 0, max: tipo === 'espuma' ? .9 : 1.6 + rnd() * 1.8, tipo,
    });
  }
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

/* ---------- estado y línea de tiempo ---------- */
const S_ = { t: 0, frame: 0 };
const floatX = t => 10.5 - t * .95;
function tormenta(t) { return clamp((t - 15.5) / 4, 0, 1); }        // el talco se vuelve nube
function disolver(t) { return clamp((t - 19.8) / 2.4, 0, 1); }      // todo se va al blanco

function update(dt) {
  S_.t += dt; S_.frame++;
  const t = S_.t;
  // lanzamientos del público: cada vez más seguido
  const rate = .35 + t * .09 + tormenta(t) * 3;
  for (const p of publico) {
    if (t - p.throwAt > 1.1 && rnd() < rate * dt / 6 && t < 21) {
      p.throwAt = t; p.kind = rnd() < .25 ? 'espuma' : 'talco';
      EVENTOS.push([t + .18, p.kind, p.x]);
    }
    const since = t - p.throwAt;
    if (p.kind === 'talco' && since >= .18 && since - dt < .18) soplar(p.x, p.y - Math.sign(p.y) * .3, 2.3, -Math.sign(p.y), 1, 26, 'talco');
    if (p.kind === 'espuma' && since > .15 && since < .85) soplar(p.x, p.y - Math.sign(p.y) * .3, 2.2, -Math.sign(p.y), 1.6, 3, 'espuma');
  }
  if (tormenta(t) > 0) for (let k = 0; k < tormenta(t) * 6; k++) {
    parts.push({ x: (rnd() - .5) * 22, y: (rnd() - .5) * 5, z: rnd() * 3, vx: .4 + rnd(), vy: (rnd() - .5), vz: .3 + rnd() * .6, r: .12 + rnd() * .2, life: 0, max: 2 + rnd() * 2, tipo: 'talco' });
  }
  for (const q of parts) {
    q.life += dt;
    if (q.tipo === 'espuma') q.vz -= 9 * dt; else { q.vz -= 1.8 * dt; q.vx *= .985; q.vy *= .97; q.r += dt * .12; }
    q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt;
    if (q.z <= 0) { depositar(q.x, q.y, q.tipo === 'espuma' ? .5 : .3); q.life = q.max; }
  }
  for (let i = parts.length - 1; i >= 0; i--) if (parts[i].life >= parts[i].max) {
    const q = parts[i];
    if (q.tipo === 'talco' && rnd() < .3) depositar(q.x, q.y, .08);
    parts.splice(i, 1);
  }
}

/* ---------- dibujo ---------- */
const blanqueo = (c, k) => [lerp(c[0], 246, k), lerp(c[1], 244, k), lerp(c[2], 238, k)];
const palCache = new Map();
function palBlanca(pal, k) {
  const q = Math.round(k * 10) / 10, key = pal;
  let m = palCache.get(key); if (!m) palCache.set(key, m = {});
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
function carroza(t) {
  const fx = floatX(t), fy = 0, beat = t * BPS;
  const wh = Math.min(.5, S_.t * .02);
  // plataforma con faldón de franjas
  const franjas = [[230, 60, 140], [250, 200, 40], [40, 170, 210], [90, 190, 90]];
  for (let k = 0; k < 6; k++) box(fx - 2.4 + k * .8, fy - 1.25, .15, fx - 1.6 + k * .8, fy + 1.25, 1.0, blanqueo(franjas[k % 4], wh * .6), k);
  for (let k = 0; k < 4; k++) castShadow(fx - 1.8 + k * 1.2, fy, .8, 1.1);
  // cabeza gigante
  const R = 1.8, C = [fx, fy, 1.05 + R];
  const d = [.62, .785, 0], u = [0, 0, 1], s = [d[1], -d[0], 0]; // frente, arriba, lado
  const at = (a, b, c2) => [C[0] + d[0] * a + s[0] * b, C[1] + d[1] * a + s[1] * b, C[2] + c2];
  const K = k => blanqueo(k, wh * .5);
  // corona de rayos que gira detrás
  for (let k = 0; k < 16; k++) {
    const a = k / 16 * 6.283 + t * .35, cs = Math.cos(a), sn = Math.sin(a), col = K(k % 2 ? [250, 200, 40] : [245, 110, 40]);
    const p0 = at(-.5, cs * R * .9, sn * R * .9), p1 = at(-.7, cs * (R + 1.25), sn * (R + 1.25));
    capsule(p0, p1, .2, .07, () => col, 'solid');
    sphere(...p1, .14, K([140, 60, 200]), 'gloss');
  }
  sphere(...C, R, K([70, 186, 96]), 'gloss');
  castShadow(C[0], C[1], C[2], R * 1.2, 1, .3);
  // ojos que miran a un lado y al otro
  const mira = Math.sin(t * .9) * .12, parp = (t % 3.7) < .12;
  for (const sd of [-1, 1]) {
    const e = at(R * .8, sd * .62, .42);
    sphere(...e, .6, K([60, 100, 230]), 'gloss');
    if (!parp) {
      sphere(...at(R * .8 + .36, sd * .62, .45), .44, [248, 246, 240], 'gloss');
      sphere(...at(R * .8 + .62, sd * .62 + mira, .45), .22, [24, 22, 30], 'solid');
    } else capsule(at(R * .8 + .4, sd * .62 - .4, .45), at(R * .8 + .4, sd * .62 + .4, .45), .09, .09, () => [24, 22, 30], 'solid');
    capsule(at(R * .8 + .2, sd * .2, .95), at(R * .7 + .1, sd * .85, 1.05), .1, .08, () => [36, 40, 60], 'solid'); // ceja
  }
  sphere(...at(R * .98, 0, -.1), .38, K([240, 120, 60]), 'gloss'); // nariz
  // boca que se abre al ritmo, con dientes
  const open = .12 + .22 * Math.max(0, Math.sin(beat * Math.PI));
  sphere(...at(R * .74, 0, -.8 - open * .5), .5 + open * .45, [90, 20, 40], 'solid');
  for (let k = -3; k <= 3; k++) {
    sphere(...at(R * .86 + .12, k * .2, -.6), .13, [250, 248, 240], 'solid');
    sphere(...at(R * .82 + .12, k * .19, -.95 - open * 1.2), .12, [250, 248, 240], 'solid');
  }
  capsule(at(R * .88 + .18, -.78, -.55), at(R * .88 + .18, .78, -.55), .13, .13, () => K([240, 70, 150]), 'solid');
  // bolitas de colores en las mejillas
  for (let k = 0; k < 10; k++) {
    const a = k / 10 * 6.283;
    sphere(...at(R * .62, (k % 2 ? 1 : -1) * (1.0 + Math.cos(a) * .18), -.1 + Math.sin(a) * .18), .08, [[250, 210, 50], [230, 60, 140]][k % 2], 'solid');
  }
}
function bailarin(c, t) {
  const fx = floatX(t) + c.dx, beat = t * BPS + c.ph;
  const bob = Math.abs(Math.sin(beat * Math.PI)) * .16, wh = Math.min(.55, t * .022);
  const up = Math.sin(beat * Math.PI * .5) > 0;
  const pal = palBlanca(c.pal, wh);
  figure(fx, c.y, Math.PI + Math.sin(beat * Math.PI * .5) * .6, { z: bob, armR: up ? 2.7 : .4, armL: up ? .4 : 2.7, stance: .14, lean: Math.sin(beat * Math.PI) * .06 }, pal, dynamicAdd);
  for (let k = 0; k < 5; k++) {
    const a = (k - 2) * .32;
    capsule([fx, c.y, 2.75 + bob], [fx + Math.sin(a) * .5, c.y + Math.sin(a) * .2, 3.45 + bob - Math.abs(a) * .3], .07, .05, () => c.plumas[k % 3], 'solid');
  }
}
function espectador(p, t) {
  const since = t - p.throwAt, lift = since < .9 ? Math.sin(clamp(since / .9, 0, 1) * Math.PI) : 0;
  const wh = clamp(t * .03 + (p.y > 0 ? .05 : 0), 0, .7);
  const pose = { stance: .08, lean: Math.sin(t * 1.3 + p.ph) * .03, armR: .1 + lift * 2.6, armL: .1 + (p.sombrilla ? 1.4 : 0) };
  const hand = figure(p.x, p.y, p.yaw, pose, palBlanca(p.pal, wh), dynamicAdd);
  if (p.sombrilla) sombrilla(p.x + .1, p.y, 3.15, p.sombrilla);
  if (lift > .2 && p.kind === 'espuma') capsule(hand, [hand[0], hand[1], hand[2] + .3], .08, .08, () => [60, 150, 220], 'gloss');
}
function draw() {
  const t = S_.t;
  pix.set(bakedPix);
  zb.set(bakedZ);
  // talco acumulado en el piso
  for (let i = 0; i < pix.length; i++) {
    const a = talcoMap[i];
    if (!a || !ground[i]) continue;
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
  const windT = Math.floor(t * WIND_FPS) / WIND_FPS;
  drawTufts(windT);
  flushShadows();
  applyShadows(bakedZ);
  shadeEdges();
  // nube de talco y disolución al blanco
  const h = tormenta(t) * .55, dv = disolver(t);
  if (h > 0 || dv > 0) for (let iy = 0; iy < H; iy++) for (let ix = 0; ix < W; ix++) {
    const n = noise(ix * .045 + t * .5, iy * .06 - t * .15), i = iy * W + ix;
    if (n * h + dv * 1.15 > bayerAt(ix, iy) * .9 + .35 * (1 - dv)) pix[i] = dv > .5 && n * h + dv * 1.15 > 1 ? rgb(255, 255, 255) : rgb(...TALCO);
  }
  ctx.putImageData(image, 0, 0);
}

bake();
crearPublico();
window.__carnaval = { step(dt) { update(dt); draw(); }, S: S_, EVENTOS, DUR, FPS_V, BPS, pix, W, H };
