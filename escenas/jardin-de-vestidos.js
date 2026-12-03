'use strict';
// @escena w=360 h=640 s=34 originY=30 shadowX=.8 shadowY=-.1
// Jardín de vestidos: fantasía pastel de moda, inspirada en el género de Infinity Nikki (sin personajes ni arte del juego).
// Dirección de arte: pradera menta flotando en blanco, flores gigantes, casita de cuento con techo cónico lila,
// espejo dorado de vestidor, estanque con nenúfares, mariposas, pétalos y semillas que brillan.
// La acción que se lee: una estilista gira y cambia de vestido entre destellos cada pocos segundos.
const FPS_V = SCENE.fps || 30, DUR = SCENE.dur || 9, BPS = 2, EVENTOS = [];

const C = {
  pasto: [158, 212, 170], pastoOsc: [118, 182, 142], piedra: [246, 236, 216], agua: [150, 204, 238], nenufar: [112, 186, 120],
  muro: [255, 252, 244], techo: [190, 160, 232], madera: [168, 116, 92], oro: [240, 200, 96], espejo: [214, 236, 250],
  tallo: [104, 170, 112], petalo1: [250, 170, 200], petalo2: [252, 206, 150], petalo3: [200, 178, 246], centro: [255, 226, 120],
  piel: [250, 214, 190], pelo: [120, 84, 92], flor: [255, 190, 214],
};
Object.assign(C, SCENE.paleta || {});
// los tres vestidos: falda (dos tonos y encaje), corpiño, moño
const VESTIDOS = [
  { nombre: 'Pétalo', a: [250, 168, 196], b: [255, 214, 226], encaje: [255, 250, 246], corpino: [255, 236, 240], mono: [236, 110, 150] },
  { nombre: 'Rocío', a: [150, 206, 228], b: [206, 238, 236], encaje: [250, 254, 252], corpino: [236, 248, 250], mono: [92, 150, 210] },
  { nombre: 'Ocaso', a: [196, 170, 240], b: [254, 206, 170], encaje: [255, 246, 226], corpino: [252, 236, 220], mono: [160, 110, 220] },
];
const CICLO = 3; // cada 3 s: 2,2 s de pose y 0,8 s de giro con cambio de vestido

/* ---------- suelo ---------- */
const ESTANQUE = [2.3, -1.4];
function groundColor(x, y, ix, iy, i) {
  const r = Math.hypot(x, y) / 5.3 + (noise(x * 1.1, y * 1.1) - .5) * .12;
  if (r > 1.02) return 0;
  if (r > .9 && hash(ix, iy) < (r - .9) / .12) return 0;
  const fine = hash(ix, iy);
  // estanque
  const e = Math.hypot((x - ESTANQUE[0]) / 1.35, (y - ESTANQUE[1]) / 1.0);
  if (e < 1) { kinds[i] = 1; const brillo = noise(x * 2 + 4, y * 4) > .72 && bayerAt(ix, iy) < .5; return rampOf(C.agua)[brillo ? 4 : e > .85 ? 2 : 3]; }
  if (e < 1.1) { kinds[i] = 1; return rampOf(C.piedra)[2]; }
  // camino de piedras planas hacia el espejo
  for (let k = 0; k < 6; k++) {
    const px = 3.4 - k * .85, py = 3.0 - k * .72 + Math.sin(k * 1.7) * .25;
    if (Math.hypot((x - px) / .42, (y - py) / .32) < 1) { kinds[i] = 1; return rampOf(C.piedra)[clamp(Math.floor(2.8 + (fine - .5) * .6), 2, 3)]; }
  }
  kinds[i] = 2;
  // florecitas sueltas en la pradera
  if (fine > .985) return rgb(...[[255, 250, 250], [250, 170, 200], [200, 178, 246], [255, 226, 120]][(fine * 977 | 0) % 4]);
  const t = noise(x * .8, y * .8) + (fine - .5) * .3;
  return rampOf(t > .62 ? C.pastoOsc : C.pasto)[clamp(Math.floor(2.7 + (noise(x * 2, y * 2) - .5) * .6 + (bayerAt(ix, iy) - .5) * .5), 2, 3)];
}

/* ---------- lo fijo ---------- */
const FRENTE = v3.norm([1, 1, 0]), DERECHA = v3.norm([1, -1, 0]); // hacia la cámara y hacia la derecha de la pantalla
function hacerCasita() {
  const p = [];
  p.push(torno([[.9, 0], [.92, .2], [.9, 1.9], [.95, 1.95]], 12, C.muro));
  p.push(torno([[1.2, 1.9], [1.15, 2.0], [.75, 2.6], [.3, 3.2], [.05, 3.55], [0, 3.6]], 12, (i) => i % 2 ? C.techo : [C.techo[0] - 20, C.techo[1] - 20, C.techo[2] - 10]));
  p.push(caja(.3, -.5, 2.7, .55, -.25, 3.3, [176, 120, 100]));
  // puerta redonda y ventana, mirando a la cámara
  const fr = v3.mul(FRENTE, .9);
  p.push(lamina([[-.32, 0], [.32, 0], [.32, .8], [.22, 1.02], [0, 1.1], [-.22, 1.02], [-.32, .8]], .06, v3.add(fr, [0, 0, .02]), DERECHA, [0, 0, 1], C.madera));
  p.push(lamina(Array.from({ length: 10 }, (_, k) => [Math.cos(k / 10 * 6.283) * .24, Math.sin(k / 10 * 6.283) * .24]), .06, v3.add(v3.mul(FRENTE, .89), v3.mul(DERECHA, .55)).map((v, i) => i === 2 ? 1.45 : v), DERECHA, [0, 0, 1], [160, 200, 236]));
  // jardinera con flores bajo la ventana
  const jard = v3.add(v3.mul(FRENTE, 1.0), v3.mul(DERECHA, .55));
  p.push(mover(caja(-.28, -.08, 1.05, .28, .08, 1.18, C.madera), q => v3.add(jard, [q[0] * DERECHA[0] + q[1] * FRENTE[0], q[0] * DERECHA[1] + q[1] * FRENTE[1], q[2]])));
  return unir(...p);
}
function hacerEspejo() {
  const p = [];
  const ovalo = Array.from({ length: 20 }, (_, k) => { const a = k / 20 * 6.283; return [Math.cos(a) * .62, 1.55 + Math.sin(a) * .9]; });
  p.push(lamina(ovalo, .06, [0, 0, 0], DERECHA, [0, 0, 1], C.espejo, 'flat'));
  const marco = ovalo.map(([u, v]) => v3.add(v3.mul(DERECHA, u * 1.08), [0, 0, 1.55 + (v - 1.55) * 1.06]));
  p.push(tubo([...marco, marco[0]], marco.concat([marco[0]]).map(() => .07), 5, C.oro, { tapar: [false, false] }));
  p.push(cono(v3.add([0, 0, 2.55], [0, 0, 0]), [0, 0, 2.85], .12, 6, C.oro)); // remate
  for (const s of [-1, 1]) p.push(tubo([v3.mul(DERECHA, s * .45), v3.add(v3.mul(DERECHA, s * .55), v3.mul(FRENTE, -.25))].map((q, i) => [q[0], q[1], i ? 0 : .7]), [.05, .05], 5, C.oro));
  return unir(...p);
}
function hacerNenufares() {
  const p = [];
  for (const [dx, dy, r] of [[-.5, .2, .32], [.4, -.3, .26], [.1, .45, .22], [.7, .35, .18]]) {
    const pts = Array.from({ length: 11 }, (_, k) => { const a = .5 + k / 10 * 5.6; return [Math.cos(a) * r, Math.sin(a) * r]; });
    pts.push([0, 0]);
    p.push(lamina(pts, .02, [ESTANQUE[0] + dx, ESTANQUE[1] + dy, .03], [1, 0, 0], [0, 1, 0], C.nenufar));
  }
  return unir(...p);
}
// flor gigante: tallo curvo, hojas y una corola de pétalos alrededor de un centro
function hacerFlor(alto, petalo, n = 8) {
  const p = [];
  const tallo = curva([[0, 0, 0], [.15, .05, alto * .45], [-.05, .1, alto * .8], [.1, 0, alto]], 10);
  p.push(tubo(tallo, tallo.map((_, i) => .09 - i * .004), 6, C.tallo));
  for (const s of [-1, 1]) p.push(lamina([[0, 0], [.35, .12], [.7, 0], [.35, -.1]], .03, [0, 0, alto * .3 + s * .1], v3.norm([s, .3, .35]), v3.norm([0, 1, -.2]), C.tallo));
  const cima = tallo[tallo.length - 1];
  for (let k = 0; k < n; k++) {
    const a = k / n * 6.283, dir = [Math.cos(a), Math.sin(a), .55], lado = [-Math.sin(a), Math.cos(a), 0];
    p.push(lamina([[0, -.1], [.45, -.26], [.72, -.12], [.75, .12], [.45, .26], [0, .1]], .03, v3.add(cima, [0, 0, .02]), v3.norm(dir), lado, k % 2 ? petalo : petalo.map(v => Math.min(255, v + 14))));
  }
  p.push(en3(torno([[0, -.1], [.2, -.08], [.24, 0], [.18, .08], [0, .1]], 8, C.centro), cima));
  return unir(...p);
}
const en3 = (m, d) => mover(m, q => [q[0] + d[0], q[1] + d[1], q[2] + d[2]]);
const CASITA = modelo('casita', hacerCasita), ESPEJO = modelo('espejo', hacerEspejo), NENUFARES = hacerNenufares();
const FLORES = [
  { m: modelo('flor_rosa', () => hacerFlor(2.6, C.petalo1)), x: -3.4, y: 1.0, ph: 0 },
  { m: modelo('flor_durazno', () => hacerFlor(2.0, C.petalo2, 7)), x: 3.5, y: 1.6, ph: 1.7 },
  { m: modelo('flor_lila', () => hacerFlor(3.0, C.petalo3, 9)), x: -.9, y: -3.9, ph: 3.1 },
  { m: hacerFlor(1.5, C.petalo1, 6), x: 1.2, y: 3.4, ph: 4.2 },
  { m: hacerFlor(1.3, C.petalo3, 6), x: -2.2, y: 2.9, ph: 5.0 },
];

/* ---------- la estilista ---------- */
const FALDAS = VESTIDOS.map(v => torno([[.2, 1.34], [.3, 1.24], [.5, 1.02], [.64, .78], [.75, .52], [.82, .3], [.86, .16], [.84, .12]], 14,
  i => i === 6 ? v.encaje : i % 2 ? v.a : v.b, { mode: 'solid', tapar: [true, false] }));
const MONOS = VESTIDOS.map(v => unir(
  lamina([[0, 0], [.32, .18], [.36, -.06], [.3, -.22]], .05, [0, 0, 0], [0, 1, 0], [0, 0, 1], v.mono, 'solid'),
  lamina([[0, 0], [-.32, .18], [-.36, -.06], [-.3, -.22]], .05, [0, 0, 0], [0, 1, 0], [0, 0, 1], v.mono, 'solid'),
  tubo([[0, 0, 0], [0, .12, -.55]], [.06, .02], 4, v.mono, { mode: 'solid' }),
));
const ESTILISTA = { x: .9, y: .7 };
function estilista(t) {
  const fase = t % CICLO, girando = fase > CICLO - .8, gp = girando ? (fase - (CICLO - .8)) / .8 : 0;
  const vestido = (Math.floor(t / CICLO) + (gp > .5 ? 1 : 0)) % VESTIDOS.length, v = VESTIDOS[vestido];
  const yawBase = Math.PI / 4 + Math.sin(t * .7) * .15; // mira a la cámara y balancea apenas
  const yaw = yawBase + ease(gp) * Math.PI * 2;
  const salto = girando ? Math.sin(gp * Math.PI) * .35 : 0;
  const pose = { scale: 1.05, bulk: .72, stance: .04, z: salto, lean: Math.sin(t * 1.6) * .03,
    armR: girando ? 1.5 : .35 + Math.sin(t * 2.2) * .12, armL: girando ? 1.5 : 2.4 + Math.sin(t * 3) * .2 };
  const pal = { shirt: v.corpino, stripe: v.corpino, legs: C.piel, hair: C.pelo, skin: C.piel };
  figure(ESTILISTA.x, ESTILISTA.y, yaw, pose, pal, dynamicAdd);
  const c = cuerpoDe(ESTILISTA.x, ESTILISTA.y, yaw, pose);
  // falda: el borde ondula y se abre al girar
  const abre = 1 + (girando ? Math.sin(gp * Math.PI) * .25 : 0), F = FALDAS[vestido];
  const V = F.v.map(q => {
    const bajo = clamp((1.2 - q[2]) / 1.1, 0, 1), a = Math.atan2(q[1], q[0]);
    const onda = 1 + Math.sin(a * 5 + t * 4) * .04 * bajo;
    return [q[0] * (1 + (abre - 1) * bajo) * onda, q[1] * (1 + (abre - 1) * bajo) * onda, q[2] - (abre - 1) * bajo * .35];
  });
  dibujarMalla(F, colocar({ v: V }, ESTILISTA.x, ESTILISTA.y, salto, yaw, 1.05), { sombra: true, mode: 'solid' });
  // mangas abullonadas
  for (const s of [-1, 1]) { const h = c.P(c.shA, s * .36, c.shZ - .02); sphere(h[0], h[1], h[2], .15, v.b, 'solid'); }
  // pelo largo por la espalda, con un moño grande
  const nuca = c.P(c.shA - .2, 0, c.shZ + .3), puntas = c.P(c.shA - .4 - Math.sin(t * 2) * .05, Math.sin(t * 1.3) * .08, c.shZ - .75);
  dibujarMalla(tubo(curva([nuca, c.P(c.shA - .34, 0, c.shZ), puntas], 6), [.2, .21, .2, .18, .15, .11, .06], 6, C.pelo, { mode: 'solid' }), null, { sombra: true });
  const moño = c.P(c.shA - .28, 0, c.shZ + .45);
  dibujarMalla(MONOS[vestido], colocar(MONOS[vestido], moño[0], moño[1], moño[2], yaw, 1), { mode: 'solid' });
  // corona de florecitas
  for (let k = 0; k < 5; k++) { const a = yaw + (k - 2) * .45; sphere(c.head[0] + Math.cos(a) * .2, c.head[1] + Math.sin(a) * .2, c.head[2] + .2, .06, k % 2 ? C.flor : [255, 250, 240], 'solid'); }
  // destellos del cambio de vestido: una espiral que sube y un anillo de luz en el suelo
  if (girando) {
    for (let k = 0; k < 26; k++) {
      const q = (k / 26 + gp) % 1, a = k * 2.4 + gp * 9, r = .95 - q * .35;
      const col = [[255, 255, 255], v.a, [255, 236, 150], v.mono][k % 4];
      plot(ESTILISTA.x + Math.cos(a) * r, ESTILISTA.y + Math.sin(a) * r, q * 2.8 + salto, rgb(...col));
      if (k % 3 === 0) sphere(ESTILISTA.x + Math.cos(a) * r, ESTILISTA.y + Math.sin(a) * r, q * 2.8 + salto, .06, col, 'gloss');
    }
    const rr = .4 + gp * .9;
    for (let k = 0; k < 40; k++) { const a = k / 40 * 6.283; plot(ESTILISTA.x + Math.cos(a) * rr, ESTILISTA.y + Math.sin(a) * rr, .02, rgb(255, 250, 220)); }
  }
}

/* ---------- vida del jardín ---------- */
function mariposa(t, k) {
  const ph = k * 2.1, cx = Math.sin(t * .5 + ph) * 2.6, cy = Math.sin(t * .9 + ph * 1.3) * 1.8 - .4, z = 1.6 + Math.sin(t * 1.7 + ph) * .5 + k * .3;
  const dir = Math.atan2(Math.cos(t * .9 + ph * 1.3) * .9 * 1.8, Math.cos(t * .5 + ph) * .5 * 2.6), aleteo = Math.sin(t * 18 + k) * .9;
  const col = [[200, 178, 246], [252, 196, 150], [150, 206, 228]][k % 3];
  for (const s of [-1, 1]) {
    const ala = lamina([[0, 0], [.1, .22], [.26, .18], [.2, 0], [.24, -.16], [.08, -.14]], .02, [0, 0, 0], [1, 0, 0], [0, s * Math.cos(aleteo), Math.abs(Math.sin(aleteo))], col, 'solid');
    dibujarMalla(ala, colocar(ala, cx, cy, z, dir, 1), { sombra: true });
  }
  sphere(cx, cy, z, .04, [80, 60, 70], 'solid');
}
function petalos(t) {
  for (let k = 0; k < 38; k++) {
    const h = hash(k, 3), vel = .25 + h * .3, q = ((t * vel + hash(k, 5)) % 1);
    const x = -4 + hash(k, 1) * 8 + Math.sin(t * 1.3 + k) * .3 + q * 1.2, y = -4 + hash(k, 2) * 8 - q * .6, z = 4.2 - q * 4.2;
    if (Math.hypot(x, y) > 5.4) continue;
    plot(x, y, z, rgb(...[[250, 170, 200], [255, 220, 232], [200, 178, 246]][k % 3]));
    if (k % 4 === 0) plot(x + .03, y, z, rgb(255, 240, 244));
  }
  for (let k = 0; k < 14; k++) { // semillas de diente de león que flotan y brillan
    const x = -3.5 + hash(k, 8) * 7, y = -3.5 + hash(k, 9) * 7, z = 1.2 + Math.sin(t * .8 + k) * .4 + hash(k, 7) * 1.5;
    if (Math.hypot(x, y) > 5) continue;
    if ((t * 2 + k) % 2 < 1.4) sphere(x, y, z, .05, [255, 250, 220], 'gloss');
  }
}

function bake() {
  zb.fill(-1e9); pix.fill(FONDO);
  for (let iy = 0; iy < H; iy++) for (let ix = 0; ix < W; ix++) {
    const g = unproject(ix + .5, iy + .5), i = iy * W + ix, c = groundColor(g.x, g.y, ix, iy, i);
    if (!c) continue;
    pix[i] = c; ground[i] = 1; zb[i] = profSuelo(g.x, g.y);
  }
  groundZ.set(zb);
  dibujarMalla(CASITA, colocar(CASITA, -2.6, -2.2, 0), { sombra: true });
  dibujarMalla(ESPEJO, colocar(ESPEJO, -.4, -.7, 0), { sombra: true });
  dibujarMalla(NENUFARES, null, {});
  for (const [x, y] of [[2.0, -1.1], [2.8, -1.7]]) sphere(x, y, .12, .1, C.flor, 'solid'); // lotos
  // árbol en flor: tronco y nubes de flores rosadas que se mecen con el viento
  capsule([3.0, -3.2, 0], [3.1, -3.1, 2.2], .2, .13, () => [176, 130, 120], 'rough');
  for (let n = 0; n < 220; n++) {
    const a = hash(n, 7) * 6.283, d = Math.cbrt(hash(n, 9)) * 1.25, tz = (hash(n, 8) - .5) * 1.4;
    const x = 3.1 + Math.cos(a) * d, y = -3.1 + Math.sin(a) * d * .9, z = 2.9 + tz * .7;
    const col = hash(n, 10) > .7 ? [255, 236, 242] : hash(n, 10) > .3 ? [250, 190, 214] : [236, 150, 186];
    capture = [];
    sphere(x, y, z, .17 + hash(n, 11) * .12, col, 'rough');
    leaves.push({ x, y, z, k: n, r: .3, pixels: capture });
    capture = null;
  }
  bakeOcclusion(); staticShadow.set(shadowMask); applyShadows(groundZ);
  bakedPix.set(pix); bakedZ.set(zb);
}

const S_ = { t: 0 };
function draw() {
  const t = S_.t;
  pix.set(bakedPix); zb.set(bakedZ);
  drawLeaves(Math.floor(t * WIND_FPS) / WIND_FPS);
  for (const f of FLORES) {
    const s = Math.sin(t * .9 + f.ph) * .05; // las flores se mecen desde la base
    const V = f.m.v.map(q => [q[0] + q[2] * s, q[1] + q[2] * s * .5, q[2]]);
    dibujarMalla(f.m, colocar({ v: V }, f.x, f.y, 0), { sombra: true });
  }
  estilista(t);
  for (let k = 0; k < 3; k++) mariposa(t, k);
  petalos(t);
  flushShadows(); applyShadows(bakedZ); shadeEdges();
  ctx.putImageData(image, 0, 0);
}
bake();
window.__escena = { step(dt) { S_.t += dt; draw(); }, ver(t) { S_.t = t; draw(); }, S: S_, EVENTOS, DUR, FPS_V, BPS, pix, W, H, paleta: C,
  mallas: { casita: CASITA, espejo: ESPEJO, flor_rosa: FLORES[0].m, flor_durazno: FLORES[1].m, flor_lila: FLORES[2].m } };
