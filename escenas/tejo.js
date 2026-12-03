'use strict';
// @escena w=360 h=640 s=15 originY=0 shadowX=1.3 shadowY=-.12
// Tejo: cancha de tejo con muro de ladrillo "TEJO", bocín y mechas que revientan, y un vecino que celebra.
// Video: un bot lanza solo. Juego (jugar.html): arrastra hacia atrás y suelta para lanzar.
const FPS_V = SCENE.fps || 30, DUR = SCENE.dur || 12, BPS = 2, EVENTOS = [];
const AUTO = !window.__jugando; // en el video lanza el bot; jugando, lanzas tú
// azar con semilla: el video sale igual cada vez (y se puede ver en cualquier segundo)
let semilla = 1 + (SCENE.semilla || 0);
const rnd = () => (semilla = (semilla * 1664525 + 1013904223) >>> 0) / 4294967296;
/* ---------- cancha ---------- */
const XF = -5.2, XB = -7.8, HALF = 1.5, K = .7;      // cara de greda inclinada: z = K * (XF - x)
const faceZ = x => K * (XF - x);
const RING = { x: -6.5, y: 0, r: .58 };
const WALL = { x0: -9.5, x1: -9.05, y0: -3.8, y1: 3.8, z1: 3.0 };
const THROW = { x: 6.6, y: 0 };
const GRAVITY = 13;

const GRASS_K = 3, KIND_LANE = 1, KIND_PAD = 2;
const DIRT = [138, 104, 76], GREDA = [108, 114, 118], PAD = [168, 164, 156];
const STEEL = [118, 124, 136], PAPER_C = [244, 240, 228];
const BRICK = [[168, 76, 52], [154, 68, 48], [178, 90, 60], [146, 72, 56]], MORTAR = [200, 190, 172];
const PLAYER = { shirt: [122, 86, 58], stripe: [222, 206, 176], legs: [52, 50, 62], hair: [30, 24, 22], skin: [204, 150, 112], hat: [58, 48, 44] };
const VECINO = { shirt: [196, 58, 52], stripe: [196, 58, 52], legs: [62, 74, 104], hair: [44, 34, 30], skin: [190, 138, 102] };

function groundColor(x, y, ix, iy, i) {
  const edge = Math.pow(Math.pow(Math.abs(x + .7) / 10.7, 4) + Math.pow(Math.abs(y) / 5.4, 4), .25);
  const rough = edge + (noise(x * 1.2, y * 1.2) - .5) * .14;
  if (rough > 1.04) return 0;
  if (rough > .92 && hash(ix, iy) < (rough - .92) / .12) return 0;
  const fine = hash(ix, iy);
  if (x > 5.2 && x < 8.2 && Math.abs(y) < 1.5) {            // lanzadero de cemento
    kinds[i] = KIND_PAD;
    if (Math.abs(x - 5.2) < .08) return rgb(236, 232, 222);  // la raya
    const crack = Math.abs(noise(x * 1.4, y * 6) - .5) < .02;
    return rampOf(PAD)[crack ? 1 : clamp(Math.floor(2.6 + (noise(x, y) - .5) * 1.2 + (bayerAt(ix, iy) - .5) * .6), 2, 3)];
  }
  const lane = Math.abs(y) < 2.1 + noise(x * .7, 3) * .5 && x > -9.2 && x < 8.6;
  if (lane || (x < -8.2 && Math.abs(y) < 4.4)) {
    kinds[i] = KIND_LANE;
    const ramp = rampOf(DIRT);
    if (fine > .975) return ramp[4];
    if (hash(ix - 1, iy - 1) > .975) return ramp[0];
    const worn = Math.max(0, 1 - Math.abs(y) / 1.2) * .2;
    return ramp[clamp(Math.floor(1.5 + (noise(x * 2.5, y * 2.5) * .6 + .2 + worn) * 2.4 + (bayerAt(ix, iy) - .5) * .9), 1, 4)];
  }
  kinds[i] = KIND_GRASS;
  const t = noise(x * .9, y * .9) * 1.15 + (fine - .5) * .55 - .08;
  return rgb(...GRASS[clamp(Math.floor(t * 4.2), 0, 3)]);
}

// pinta un punto con su rampa y tramado (para superficies que box() no sabe hacer)
function paint(x, y, z, c, level) {
  const p = project(x, y, z), ix = p.sx | 0, iy = p.sy | 0;
  if (ix < 0 || iy < 0 || ix >= W || iy >= H) return;
  const i = iy * W + ix;
  if (p.d <= zb[i]) return;
  zb[i] = p.d;
  pix[i] = rampOf(c)[clamp(Math.floor(level + (bayerAt(ix, iy) - .5) * .6), 0, 4)];
}
const ST = .04;

// letras de 5x7 para el letrero pintado a mano
const FONT = {
  T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
  E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
  J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
  O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
};
function letrero(y, z) { // coordenadas sobre la cara del muro; devuelve true si hay pintura
  const word = 'TEJO', cell = .17, wLetter = 6 * cell, total = word.length * wLetter - cell;
  const u = (total / 2 - y), v = (2.8 - z);
  if (u < 0 || v < 0 || u >= total || v >= 7 * cell) return false;
  const li = Math.floor(u / wLetter), cx = Math.floor((u - li * wLetter) / cell), cy = Math.floor(v / cell);
  if (cx > 4) return false;
  const g = FONT[word[li]];
  return g[cy][cx] === '#' && hash(Math.floor(u * 40), Math.floor(v * 40)) > .08; // pintura algo gastada
}
function brickAt(y, z, seed) {
  const row = Math.floor(z / .24), off = row % 2 ? .26 : 0, col = Math.floor((y + off + seed) / .52);
  const fz = z / .24 - row, fy = (y + off + seed) / .52 - col;
  if (fz < .17 || fy < .07) return [MORTAR, 3];
  const h = hash(row, col + seed * 7);
  return [BRICK[Math.floor(h * BRICK.length)], 1.7 + h * .9];
}

function bakeWall() {
  const w = WALL;
  for (let y = w.y0; y <= w.y1; y += ST) for (let z = 0; z <= w.z1; z += ST) {   // cara de frente
    if (letrero(y, z)) { paint(w.x1, y, z, [240, 236, 222], 2.6); continue; }
    const [col, lv] = brickAt(y, z, 0);
    paint(w.x1, y, z, col, lv);
  }
  for (let x = w.x0; x <= w.x1; x += ST) for (let y = w.y0; y <= w.y1; y += ST) paint(x, y, w.z1, brickAt(y, x * 2, 3)[0], 3.3); // corona
  for (let x = w.x0; x <= w.x1; x += ST) for (let z = 0; z <= w.z1; z += ST) { const [c2, l2] = brickAt(x * 3, z, 5); paint(x, w.y1, z, c2, l2 + .8); } // canto
  // la espalda del muro y el otro canto: solo se ven si la cámara da la vuelta
  for (let y = w.y0; y <= w.y1; y += ST) for (let z = 0; z <= w.z1; z += ST) { const [col, lv] = brickAt(y + 7, z, 2); paint(w.x0, y, z, col, lv - .3); }
  for (let x = w.x0; x <= w.x1; x += ST) for (let z = 0; z <= w.z1; z += ST) { const [c2, l2] = brickAt(x * 3, z, 6); paint(x, w.y0, z, c2, l2 + .2); }
  castShadow(GATO.x, GATO.y, .3, .42);   // la sombra del gato queda horneada; el gato se dibuja en cada cuadro
}
// easter egg: detrás del muro vive un gato. Solo se ve si se gira la cámara, pero se oye desde cualquier vista.
const GATO = { x: WALL.x0 - .75, y: 1.3 };
function asustarGato() { if (G.gato > .3) return; G.gato = 2.6; if (HACIA_CAM[0] < 0) globo('¡FFFSS!', GATO.x, GATO.y, 1.9, 1.6); } // el globo solo sale si el gato está a la vista: el secreto se descubre girando
// susto: 0 = tranquilo, 1.6 = acaba de oír el totazo (salta, se eriza, cola de cepillo)
function gatico(susto = 0) {
  const k = clamp(susto / 1.6, 0, 1), e = 2.6 - susto, salto = susto > 0 && e < .45 ? Math.sin(e / .45 * Math.PI) * .5 : 0; // salta apenas oye el golpe
  const tiembla = k > 0 ? Math.sin(G.time * 70) * .025 * k : 0, erizo = 1 + k * .3;
  const x = GATO.x + tiembla, y = GATO.y, z = salto, pel = [214, 138, 58], pecho = [244, 226, 196];
  const modo = k > .05 ? 'rough' : 'solid';                                           // erizado: el pelo se vuelve áspero
  const bola = (dx, dy, dz, r, c, m = 'solid') => sphere(x + dx, y + dy, z + dz, r, c, m);
  bola(0, 0, .3 + k * .12, .34 * erizo, pel, modo); bola(.08, 0, .52 + k * .14, .27 * erizo, pel, modo); // lomo arqueado
  bola(-.12, 0, .48, .17, pecho);
  bola(-.08, 0, .86 - k * .1, .22, pel);                                              // cabeza (se encoge del susto)
  for (const s2 of [-1, 1]) { bola(-.02 + k * .06, s2 * (.13 + k * .05), 1.06 - k * .14, .07, pel); bola(-.02 + k * .08, s2 * (.14 + k * .07), 1.11 - k * .17, .045, pel); } // orejas, hacia atrás si se asusta
  for (const s2 of [-1, 1]) bola(-.27, s2 * .08, .9 - k * .1, .035 + k * .02, k > .05 ? [250, 248, 236] : [30, 30, 34]); // ojos (bien abiertos)
  bola(-.29, 0, .82 - k * .1, .03, [230, 120, 130]);
  if (k > .05) { // cola de cepillo, para arriba
    capsule([x + .3, y, z + .4], [x + .36, y, z + 1.25], .1 * erizo, .08 * erizo, () => pel, 'rough');
    for (let n = 0; n < 7; n++) bola(.1 + n * .04, (n % 2 ? .08 : -.08), .78 + n * .03, .05, pel, 'rough');   // pelos parados del lomo
  } else {
    capsule([x + .3, y + .1, .12], [x + .55, y + .35, .5], .07, .05, () => pel, 'solid');
    capsule([x + .55, y + .35, .5], [x + .5, y + .45, .78], .05, .04, () => pel, 'solid');
  }
}

function bakeBox() {
  // greda húmeda en la cara inclinada, con el bocín de acero en el centro
  for (let x = XB; x <= XF; x += ST * .7) for (let y = -HALF; y <= HALF; y += ST) {
    const z = faceZ(x), dr = Math.hypot(x - RING.x, y - RING.y);
    if (Math.abs(dr - RING.r) < .055) { paint(x, y, z + .03, STEEL, 3.2 - (y + x * .3) * .4); continue; }
    const wet = noise(x * 4, y * 4), dent = noise(x * 9 + 4, y * 9) > .78 ? -.7 : 0;
    paint(x, y, z, GREDA, 2.4 + wet * 1.1 + dent);
  }
  const wood = [118, 82, 52];
  // costados triangulares
  for (const y of [-HALF - .12, HALF]) for (let x = XB - .1; x <= XF + .05; x += ST) for (let z = 0; z <= faceZ(Math.min(x, XF)) + .08; z += ST) {
    paint(x, y + (y > 0 ? .12 : 0), z, wood, y > 0 ? 2.2 : 1.6 + noise(x * 5, z * 9) * .5);
    paint(x, y, z, wood, 2.0);
  }
  box(XF, -HALF - .12, 0, XF + .14, HALF + .12, .16, wood, 2);                       // labio
  box(XB - .16, -HALF - .12, 0, XB, HALF + .12, faceZ(XB) + .1, [104, 72, 46], 4);    // respaldo
}

function bakeProps() {
  // canasta de cerveza con botellas ámbar (sin marca)
  box(-3.4, -3.9, 0, -2.5, -3.2, .5, [196, 168, 46], 6);
  castShadow(-2.95, -3.55, .3, .5);
  // silla plástica blanca
  const blanco = [236, 234, 228];
  box(-1.7, -3.85, .5, -1.05, -3.2, .58, blanco, 8);
  box(-1.7, -3.9, .58, -1.05, -3.82, 1.2, blanco, 9);
  for (const [x, y] of [[-1.68, -3.85], [-1.12, -3.85], [-1.68, -3.27], [-1.12, -3.27]]) box(x, y, 0, x + .06, y + .06, .5, blanco, 10);
  for (let t = -1.6; t <= -1.1; t += .15) castShadow(t, -3.5, .55, .32);
  // un árbol de barrio
  plantarArbol();
}

/* ---------- cosas a las que se les puede pegar: el árbol, las botellas y el vecino ---------- */
const ARBOL = { x: 2.6, y: -4.3, tronco: [], hojas: [] }, VEC = { x: -4.3, y: -3.0 }, AMBAR = [132, 76, 28], PELAJE = [150, 96, 50], ESPECTRO = [240, 242, 250], NEGRO = [30, 26, 34];
const BOT = []; for (let a = 0; a < 3; a++) for (let b = 0; b < 2; b++) BOT.push([-3.25 + a * .3, -3.75 + b * .33]);
// el árbol se guarda como píxeles sueltos (tronco y cada racimo de hojas) para poder sacudirlo y tumbarlo
function plantarArbol() {
  const { x, y } = ARBOL, scale = .85, bark = () => BARK;
  capture = [];
  capsule([x, y, 0], [x + .3 * scale, y + .1 * scale, 2.2 * scale], .36 * scale, .22 * scale, bark, 'rough');
  capsule([x + .3 * scale, y + .1 * scale, 2.2 * scale], [x - .8 * scale, y - .4 * scale, 3.3 * scale], .2 * scale, .13 * scale, bark, 'rough');
  capsule([x + .3 * scale, y + .1 * scale, 2.2 * scale], [x + 1.2 * scale, y + .4 * scale, 3.4 * scale], .2 * scale, .13 * scale, bark, 'rough');
  ARBOL.tronco = capture; capture = null;
  for (let n = 0; n < 360; n++) {
    const k = n + 11, [cx, cy, cz, spread] = CROWN[n % CROWN.length];
    const a = hash(k, 7) * 6.283, tilt = hash(k, 8) * 2 - 1, d = Math.cbrt(hash(k, 9)) * spread, flat = Math.sqrt(1 - tilt * tilt);
    const rx = cx + Math.cos(a) * flat * d, ry = cy + Math.sin(a) * flat * d, rz = cz + tilt * d * .8;
    const tone = hash(k, 10) + (rz - 4.2) * .22 + (d / spread - .5) * .3;
    capture = [];
    sphere(x + rx * scale, y + ry * scale, rz * scale, (.2 + hash(k, 11) * .22) * scale, tone > .72 ? LEAF_SILVER : tone > .3 ? LEAF_MID : LEAF_DEEP, 'rough');
    ARBOL.hojas.push({ x: x + rx * scale, y: y + ry * scale, z: rz * scale, k, r: .42 * scale, pixels: capture, caida: false });
    capture = null;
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
  bakeWall();
  bakeBox();
  bakeProps();
  // sombras largas del muro y de la caja
  for (let y = WALL.y0; y <= WALL.y1; y += .3) for (let z = .3; z <= WALL.z1; z += .4) castShadow(WALL.x1, y, z, .3);
  for (let y = -HALF; y <= HALF; y += .3) for (let x = XB; x <= XF; x += .4) castShadow(x, y, faceZ(x) * .8, .3);
  pendingShadows.length = 0;
  flushShadows();
  bakeOcclusion();
  staticShadow.set(shadowMask);
  applyShadows(groundZ);
  bakedPix.set(pix);
  bakedZ.set(zb);
}

/* ---------- estado ---------- */
const MECHA_POS = [[RING.x + RING.r, 0], [RING.x - RING.r, 0], [RING.x, RING.r], [RING.x, -RING.r]];
const G = {
  phase: 'aim', time: 0, timer: 0, power: 0, yaw: Math.PI, swing: 0, released: false,
  tejo: null, stuck: [], mechas: [], smoke: [], sparks: [], scorch: [], flash: null,
  totazos: 0, throws: 0, cheer: 0, pointer: null, status: '',
  globos: [], botellas: BOT.map(() => true), vidrios: [], hojitas: [], auch: 0, arbol: { golpes: 0, tiembla: 0, cae: 0 }, ardilla: null, fantasma: null, fin: null,
};
function newMechas() {
  G.mechas = MECHA_POS.map(([x, y], k) => ({ x, y, alive: true, k }));
  G.stuck = []; G.scorch = []; G.throws = 0;
}
function setStatus(t) { if (t && t !== G.status) EVENTOS.push({ t: G.time, tipo: 'estado', texto: t }); G.status = t; }

/* ---------- lanzamiento ---------- */
// La mira se piensa en pantalla: lo que el jugador ve bajo la marca es a lo que le tira.
// Un punto del piso y otro a altura z caen en el mismo píxel si el de arriba está VISTA·z más adelante en x e y.
// (con la cámara de siempre VISTA = 1.2247 en x y en y; con otra altura o giro, el vector cambia)
const VISTA = COS / (SIN * R2), [VX, VY] = desgirar(VISTA, VISTA), V2 = VX * VX + VY * VY;
const OBJETIVOS = [
  { x: -4.3, y: -3.0, z0: 0, alto: 2.4, radio: .6 },                                   // el vecino, de pies a cabeza
  { x: -2.95, y: -3.55, z0: 0, alto: .95, radio: .6 },                                  // la canasta de botellas
  { x: 2.6, y: -4.3, z0: 0, alto: 2.2, radio: .5, arbol: true },                        // el tronco
  { x: 2.6, y: -4.3, z0: 2.2, alto: 4.2, radio: 1.35, arbol: true },                    // la copa
];
function targetFromAim() {
  const d = 5 + G.power * 12, gx = THROW.x + Math.cos(G.yaw) * d, gy = THROW.y + Math.sin(G.yaw) * d;
  // la cara inclinada de greda: el punto de la cara que se ve en ese mismo píxel
  const fx = (gx + VX * K * XF) / (1 + VX * K), fz = faceZ(fx), fy = gy + VY * fz;
  if (fx <= XF && fx >= XB && Math.abs(fy) <= HALF) return { x: fx, y: fy, z: fz };
  for (const o of OBJETIVOS) {
    if (o.arbol && G.arbol.golpes >= 6) continue;
    const z = clamp(((o.x - gx) * VX + (o.y - gy) * VY) / V2, o.z0, o.alto);       // la altura del objeto que queda bajo la marca
    if (Math.hypot(gx + VX * z - o.x, gy + VY * z - o.y) < o.radio) return { x: o.x, y: o.y, z: Math.max(.35, z), cosa: true, o };
  }
  return { x: gx, y: gy, z: 0 };
}
function launch(target) {
  const p0 = { x: THROW.x - .6, y: THROW.y + .45, z: 1.05 };
  const T = 1.05;
  const t = {
    x: p0.x, y: p0.y, z: p0.z, spin: 0,
    vx: (target.x - p0.x) / T, vy: (target.y - p0.y) / T,
    vz: (target.z - p0.z + .5 * GRAVITY * T * T) / T,
  };
  G.tejo = t; G.throws++; G.tiros = (G.tiros || 0) + 1;
  sound('whoosh');
}
// video: una partida guionada que muestra todo lo que pasa en el juego (mecha, botellas, vecino y el árbol hasta que cae)
const GUION = [['mecha', 1.5, 1.3], ['botellas', 1.0, 1.1], ['vecino', 1.0, 1.2], ['copa', .7, .4], ['tronco', .6, .35], ['copa', .6, .35], ['copa', .6, 1.1], ['tronco', .6, .35], ['copa', .7, .35]];
function botGuion() {
  const paso = GUION[G.tiros]; if (!paso) return null;
  const [q, apunta, descansa] = paso; let tg;
  if (q === 'mecha') { const m = G.mechas.filter(m => m.alive).sort((a, b) => a.y - b.y)[0]; tg = { x: m.x, y: m.y, z: faceZ(m.x) }; }
  else if (q === 'botellas') tg = { x: -2.95, y: -3.55, z: .6, cosa: true };
  else if (q === 'vecino') tg = { x: VEC.x, y: VEC.y, z: 1.4, cosa: true };
  else if (q === 'copa') tg = { x: ARBOL.x, y: ARBOL.y, z: 3.3, cosa: true };
  else tg = { x: ARBOL.x, y: ARBOL.y, z: 1.1, cosa: true };
  return Object.assign(tg, { apunta, descansa });
}
function botTarget() {
  const g = botGuion(); if (g) return g;
  const alive = G.mechas.filter(m => m.alive);
  const aim = alive.length && rnd() < .8 ? alive[Math.floor(rnd() * alive.length)] : RING;
  const x = aim.x + (rnd() - .5) * .9, y = aim.y + (rnd() - .5) * .9;
  return { x, y, z: x <= XF && x >= XB ? faceZ(x) : 0 };
}

function impact(t, onFace) {
  G.tejo = null;
  if (!onFace) { G.stuck.push({ x: t.x, y: t.y, z: .04, flat: true }); sound('thud', .5); return settle(); }
  G.stuck.push({ x: t.x, y: t.y, z: faceZ(t.x) + .03 });
  let boom = null;
  for (const m of G.mechas) if (m.alive && Math.hypot(m.x - t.x, m.y - t.y) < .34) { m.alive = false; boom = m; }
  const dr = Math.hypot(t.x - RING.x, t.y - RING.y);
  if (boom) explode(boom);
  else if (Math.abs(dr - RING.r) < .12) sound('clang');
  else sound('thud', 1);
  setStatus(boom ? '¡totazo!' : dr < RING.r ? 'embocinada' : '');
  if (boom || dr < RING.r) { globo(boom ? 'MECHAAA!' : 'BOCIN!', VEC.x, VEC.y, 3.0, 1.9); if (!boom) G.cheer = 1.1; }
  settle();
}
function settle() { if (G.phase !== 'susto' && G.phase !== 'fin') { G.phase = 'rest'; G.timer = 0; } }
// un cuadrito de texto que sale encima de alguien
function globo(texto, x, y, z, vida = 1.5) { G.globos = G.globos.filter(g => g.x !== x); G.globos.push({ texto, x, y, z, t: 0, vida }); }
function golpeVecino() { G.auch = 1.3; G.cheer = 0; globo('AUCH :C', VEC.x, VEC.y, 3.0, 1.7); setStatus('¡al vecino no!'); sound('auch'); }
function golpeBotellas(t) {
  const vivas = G.botellas.map((v, k) => v ? k : -1).filter(k => k >= 0).sort((a, b) => Math.hypot(BOT[a][0] - t.x, BOT[a][1] - t.y) - Math.hypot(BOT[b][0] - t.x, BOT[b][1] - t.y));
  if (!vivas.length) { sound('board'); return; }
  for (const k of vivas.slice(0, 2)) {
    G.botellas[k] = false;
    for (let n = 0; n < 12; n++) { const a = rnd() * 6.283; G.vidrios.push({ x: BOT[k][0], y: BOT[k][1], z: .75, vx: Math.cos(a) * (1 + rnd() * 2), vy: Math.sin(a) * (1 + rnd() * 2), vz: 2 + rnd() * 3, life: 0, c: n % 3 }); }
  }
  globo(G.botellas.some(v => v) ? 'NOO!' : 'MIS POLAS!', VEC.x, VEC.y, 3.0, 1.6); G.auch = .8;
  setStatus(G.botellas.some(v => v) ? 'se rompieron dos' : 'no quedó ni una'); sound('vidrio'); asustarGato();
}
function golpeArbol(t) {
  const A = G.arbol; A.golpes++; A.tiembla = 1;
  const vivas = ARBOL.hojas.filter(h => !h.caida);
  for (let n = 0; n < 26 && vivas.length; n++) {       // el árbol va quedando pelado
    const h = vivas.splice(Math.floor(rnd() * vivas.length), 1)[0]; h.caida = true;
    if (n < 16) G.hojitas.push({ x: h.x, y: h.y, z: h.z, vx: (rnd() - .5) * 1.4, vy: (rnd() - .5) * 1.4, vz: -.3 - rnd() * .6, life: 0, f: rnd() * 6, c: n % 3 });
  }
  sound('hojas');
  if (A.golpes === 1) {   // al primer golpe sale volando la bandada que dormía en el árbol
    for (let n = 0; n < 7; n++) G.pajaros.push({ x: ARBOL.x + (rnd() - .5) * 1.6, y: ARBOL.y + (rnd() - .5) * 1.6, z: 3 + rnd() * 1.2, vx: (rnd() - .35) * 2.4, vy: -1.2 - rnd() * 2.2, vz: 2.2 + rnd() * 1.6, t: -n * .07, f: rnd() * 6 });
    sound('pajaros');
  }
  if (A.golpes === 4) { G.ardilla = { t: 0 }; setStatus('salió una ardilla'); sound('ardilla'); }
  else if (A.golpes >= 6) { G.phase = 'susto'; setStatus(''); sound('cruje'); }
  else setStatus(['', 'espantaste a los pájaros', 'el árbol no tiene la culpa', 'ya, déjalo', '', 'una más y se cae'][A.golpes] || '');
}

function explode(m) {
  asustarGato();
  const z = faceZ(m.x) + .1;
  G.totazos++;
  G.flash = { x: m.x, y: m.y, z, t: 0 };
  for (let k = 0; k < 26; k++) {
    const a = rnd() * 6.283, sp = rnd();
    G.smoke.push({ x: m.x + .2, y: m.y, z, vx: Math.cos(a) * sp * 1.2 + .6, vy: Math.sin(a) * sp * 1.2, vz: 1.4 + rnd() * 2, r: .07 + rnd() * .09, life: 0, max: 1.2 + rnd() * 1.4 });
  }
  for (let k = 0; k < 26; k++) {
    const a = rnd() * 6.283;
    G.sparks.push({ x: m.x, y: m.y, z, vx: Math.cos(a) * 3 + 2, vy: Math.sin(a) * 3, vz: 2 + rnd() * 4, life: 0 });
  }
  for (let k = 0; k < 40; k++) G.scorch.push([m.x + (rnd() - .5) * .7, m.y + (rnd() - .5) * .7]);
  G.cheer = 1.6;
  sound('boom');
}

/* ---------- física ---------- */
function update(dt) {
  if (G.gato) G.gato = Math.max(0, G.gato - dt);
  G.time += dt;
  G.cheer = Math.max(0, G.cheer - dt);
  const t = G.tejo;
  if (t) for (let k = 0; k < 6; k++) {
    const h = dt / 6;
    t.vz -= GRAVITY * h;
    t.x += t.vx * h; t.y += t.vy * h; t.z += t.vz * h; t.spin += h * 14;
    if (!t.dio) {
      const da = Math.hypot(t.x - ARBOL.x, t.y - ARBOL.y);
      if (Math.hypot(t.x - VEC.x, t.y - VEC.y) < .55 && t.z < 2.5) { t.dio = 1; golpeVecino(t); }
      else if (t.x > -3.55 && t.x < -2.35 && t.y > -4.05 && t.y < -3.05 && t.z < 1.0) { t.dio = 1; golpeBotellas(t); }
      else if (G.arbol.golpes < 6 && ((da < .65 && t.z < 2.4) || (da < 1.4 && t.z > 1.6 && t.z < 4.4))) { t.dio = 1; golpeArbol(t); }
      if (t.dio) { t.vx *= -.15; t.vy *= -.15; t.vz = Math.min(t.vz, 0); }
    }
    if (t.x <= XF && t.x >= XB && Math.abs(t.y) <= HALF && t.z <= faceZ(t.x)) { impact(t, true); break; }
    if (t.x < WALL.x1 && t.z < WALL.z1) { t.x = WALL.x1; t.vx = 1; t.vz = Math.min(t.vz, 0); sound('board'); }
    if (t.z <= .04) { impact(t, false); break; }
  }
  for (const s of G.smoke) { s.life += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; s.vz *= .97; s.vx *= .98; s.r += dt * .17; }
  G.smoke = G.smoke.filter(s => s.life < s.max);
  for (const s of G.sparks) { s.life += dt; s.vz -= GRAVITY * .6 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; }
  G.sparks = G.sparks.filter(s => s.life < .5 && s.z > 0);
  if (G.flash) { G.flash.t += dt; if (G.flash.t > .14) G.flash = null; }
  G.auch = Math.max(0, G.auch - dt);
  for (const g of G.globos) g.t += dt; G.globos = G.globos.filter(g => g.t < g.vida);
  for (const v of G.vidrios) { v.life += dt; v.vz -= GRAVITY * dt; v.x += v.vx * dt; v.y += v.vy * dt; v.z = Math.max(.03, v.z + v.vz * dt); if (v.z <= .03) { v.vx *= .6; v.vy *= .6; } }
  G.vidrios = G.vidrios.filter(v => v.life < 2.2);
  for (const h of G.hojitas) { h.life += dt; h.x += (h.vx + Math.sin(h.life * 5 + h.f) * .8) * dt; h.y += h.vy * dt; h.z = Math.max(.03, h.z + h.vz * dt); }
  G.hojitas = G.hojitas.filter(h => h.life < 5);
  for (const b of G.pajaros || []) { b.t += dt; if (b.t > 0) { b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.vx += Math.sin(b.t * 3 + b.f) * dt * 1.5; } }
  G.pajaros = (G.pajaros || []).filter(b => b.t < 5);
  const A = G.arbol; A.tiembla = Math.max(0, A.tiembla - dt * 1.4);
  if (G.ardilla) { G.ardilla.t += dt; if (G.ardilla.t > 6) G.ardilla = null; }
  if (A.golpes >= 6 && A.cae < 1) { A.cae = Math.min(1, A.cae + dt / 1.3); if (A.cae >= 1) { sound('boom'); G.fantasma = { t: 0 }; } }
  if (G.fantasma && !G.fin) { G.fantasma.t += dt; if (G.fantasma.t > .9 && G.fantasma.t - dt <= .9) sound('susto'); if (G.fantasma.t > 3.6) { G.fin = { t: 0 }; G.phase = 'fin'; sound('fin'); } }
  if (G.fin) G.fin.t += dt;

  if (G.phase === 'swing') {
    G.swing = Math.min(1, G.swing + dt / .3);
    if (!G.released && G.swing > .6) { G.released = true; launch(G.botAim || targetFromAim()); }
    if (G.swing >= 1) G.phase = 'fly';
  } else if (G.phase === 'rest') {
    G.timer += dt;
    if (G.timer > (AUTO ? G.descansa || 1.5 : .7)) {
      if (!(AUTO && GUION[G.tiros]) && G.throws >= 6 || !G.mechas.some(m => m.alive)) newMechas();
      G.phase = 'aim'; G.timer = 0; G.power = 0; G.botAim = null;
      setStatus(AUTO || G.tiros >= 2 ? '' : 'arrastra hacia atrás y suelta');
    }
  } else if (G.phase === 'aim' && AUTO) {
    G.timer += dt;
    if (!G.botAim) G.botAim = botTarget();
    G.yaw = Math.atan2(G.botAim.y - THROW.y, G.botAim.x - THROW.x);
    const ap = G.botAim.apunta || 1.1;
    G.descansa = G.botAim.descansa || 1.5;
    G.power = ease(clamp((G.timer - ap * .3) / (ap * .5), 0, 1)) * (G.botAim.apunta ? clamp((Math.hypot(G.botAim.x - THROW.x, G.botAim.y - THROW.y) - 5) / 12, .1, 1) : .8);
    if (G.timer > ap) { G.phase = 'swing'; G.swing = 0; G.released = false; }
  }
}

/* ---------- dibujo ---------- */
function steelDisc(c, nrm, r) {
  // disco de acero de radio r con normal nrm, centrado en c
  let u = [-nrm[1], nrm[0], 0];
  if (Math.hypot(...u) < .1) u = [1, 0, 0];
  const lu = Math.hypot(...u); u = u.map(v => v / lu);
  const v = [nrm[1] * u[2] - nrm[2] * u[1], nrm[2] * u[0] - nrm[0] * u[2], nrm[0] * u[1] - nrm[1] * u[0]];
  const light = clamp(.5 - .5 * nrm[0] - .4 * nrm[1] + .6 * nrm[2], 0, 1);
  for (let rr = 0; rr <= r; rr += .035) for (let a = 0; a < 6.283; a += .045 / Math.max(rr, .05)) {
    const cs = Math.cos(a), sn = Math.sin(a);
    const x = c[0] + (u[0] * cs + v[0] * sn) * rr, y = c[1] + (u[1] * cs + v[1] * sn) * rr, z = c[2] + (u[2] * cs + v[2] * sn) * rr;
    const rim = rr > r - .05 ? -.8 : 0, shine = (cs * .6 - sn * .5) * .7;
    paint(x, y, z, STEEL, 1.4 + light * 2.2 + rim + shine);
  }
}
function mechaDraw(m) {
  // triángulo de papel con pólvora, apuntando al centro del bocín
  const dx = RING.x - m.x, dy = RING.y - m.y, l = Math.hypot(dx, dy) || 1, ax = dx / l, ay = dy / l;
  for (let a = -.1; a <= .16; a += .018) for (let b = -.13; b <= .13; b += .018) {
    const w = .13 * (.16 - a) / .26;
    if (Math.abs(b) > w) continue;
    const x = m.x + ax * a - ay * b, y = m.y + ay * a + ax * b;
    paint(x, y, faceZ(x) + .05, PAPER_C, 3.1 - a * 2);
  }
}
function dibujarArbol(windT) {
  const A = G.arbol, B = project(ARBOL.x, ARBOL.y, 0), k = clamp(A.cae, 0, 1), ang = k * k * 1.42, ca = Math.cos(ang), sa = Math.sin(ang);
  const tiem = A.tiembla > 0 ? Math.round(Math.sin(G.time * 46) * 2.4 * A.tiembla) : 0;
  const pon = (px, dx, dy) => {
    for (let n = 0; n < px.length; n += 4) {
      let ix = px[n] + dx, iy = px[n + 1] + dy;
      if (ang) { const rx = ix - B.sx, ry = iy - B.sy; ix = Math.round(B.sx + rx * ca - ry * sa); iy = Math.round(B.sy + rx * sa + ry * ca); }
      if (ix < 0 || iy < 0 || ix >= W - 1 || iy >= H) continue;
      const i = iy * W + ix, d = px[n + 2] + (ang ? 3 : 0);
      if (d > zb[i]) { zb[i] = d; pix[i] = px[n + 3]; }
      if (ang && d > zb[i + 1]) { zb[i + 1] = d; pix[i + 1] = px[n + 3]; }
    }
  };
  pon(ARBOL.tronco, Math.round(tiem * .3), 0);
  for (const leaf of ARBOL.hojas) {
    if (leaf.caida) continue;
    const reach = clamp((leaf.z - 2.5) / 3, .3, 1);
    const swayX = (Math.sin(windT * .9 + leaf.x * .5 + leaf.z * .7) + .55 * Math.sin(windT * 2.3 + leaf.k * 1.7)) * reach;
    pon(leaf.pixels, Math.round(swayX * .9) + tiem, Math.round(Math.sin(windT * 1.3 + leaf.y + leaf.k) * reach * .45));
    if (!ang && leaf.k % 2 === 0) castShadow(leaf.x + swayX * .12, leaf.y, leaf.z, leaf.r);
  }
  if (!ang) for (let z = .3; z < 2; z += .4) castShadow(ARBOL.x, ARBOL.y, z, .28);
  if (k >= 1) capsule([ARBOL.x, ARBOL.y, 0], [ARBOL.x, ARBOL.y, .32], .3, .28, () => BARK, 'rough');   // el tocón
}
function dibujarArdilla() {
  const t = G.ardilla.t, baja = clamp(t / .7, 0, 1), corre = clamp((t - .7) / 3.4, 0, 1);
  const x = ARBOL.x + .35 - corre * 5.2, y = ARBOL.y + .5 + Math.sin(corre * 9) * .3, salto = corre > 0 && corre < 1 ? Math.abs(Math.sin(t * 14)) * .22 : 0, z = (1 - baja) * 1.9 + .16 + salto;
  if (t > 5.2 && Math.floor(t * 12) % 2) return;                       // se va parpadeando
  sphere(x, y, z, .17, PELAJE, 'solid'); sphere(x - .2, y, z + .1, .12, PELAJE, 'solid');
  capsule([x + .16, y, z], [x + .34, y, z + .34 + Math.sin(t * 10) * .05], .09, .14, () => PELAJE, 'solid');
  castShadow(x, y, z, .2, 1, 0);
}
const NINO = { shirt: [214, 218, 228], stripe: [214, 218, 228], legs: [196, 200, 212], hair: [18, 16, 22], skin: [226, 228, 236] }, PELO = [18, 16, 22], OJERA = [70, 60, 92];
function dibujarFantasma() {
  // no flota: aparece de pie junto al tocón, y se acerca a saltos, como si faltaran cuadros
  const t = G.fantasma.t, sale = clamp(t / .7, 0, 1), paso = Math.floor(clamp((t - .9) / 2.6, 0, 1) * 7) / 7, K2 = .95 + paso * .55;
  if (t < .7 && Math.floor(t * 16) % 2) return;                                                        // parpadea al aparecer
  const x = lerp(ARBOL.x + .2, THROW.x - .9, paso), y = lerp(ARBOL.y + .5, THROW.y, paso), yaw = Math.atan2(THROW.y - y, THROW.x - x);
  const ax = Math.cos(yaw), ay = Math.sin(yaw), tiembla = Math.sin(t * 40) * .015;
  // cuerpo tieso, brazos caídos; cuando ya está cerca, levanta uno hacia ti
  figure(x + tiembla, y, yaw, { scale: K2 * .8, stance: .05, lean: .12, armR: paso > .7 ? 1.5 : .05, armL: .05, z: (1 - sale) * -.6 }, NINO, dynamicAdd);
  const hz = 2.55 * K2 * .8 + (1 - sale) * -.6, r0 = .34 * K2;
  sphere(x + ax * .1 * K2, y + ay * .1 * K2, hz, r0, NINO.skin, 'solid');                               // cabeza grande y pálida
  sphere(x - ax * .06 * K2, y - ay * .06 * K2, hz + r0 * .32, r0 * 1.02, PELO, 'solid');                 // pelo negro en casco
  for (let k = -3; k <= 3; k++) sphere(x + (ax * .3 - ay * k * .07) * K2, y + (ay * .3 + ax * k * .07) * K2, hz + r0 * .5, r0 * .28, PELO, 'solid');   // el capul
  for (const s2 of [-1, 1]) capsule([x - ay * s2 * r0 * .8, y + ax * s2 * r0 * .8, hz + .1], [x - ay * s2 * r0 * .9, y + ax * s2 * r0 * .9, hz - r0 * .9], r0 * .3, r0 * .2, () => PELO, 'solid');   // mechones a los lados
  for (const s2 of [-1, 1]) { sphere(x + (ax * .36 - ay * s2 * .13) * K2, y + (ay * .36 + ax * s2 * .13) * K2, hz + .02, r0 * .3, OJERA, 'solid'); sphere(x + (ax * .4 - ay * s2 * .13) * K2, y + (ay * .4 + ax * s2 * .13) * K2, hz + .02, r0 * .2, NEGRO, 'solid'); }
  sphere(x + ax * .4 * K2, y + ay * .4 * K2, hz - r0 * .5, r0 * (.12 + paso * .22), NEGRO, 'solid');   // la boca se va abriendo
}
// letras de 5 de alto para los globos
const GLIFOS = { E: ['###', '#..', '##.', '#..', '###'], B: ['##.', '#.#', '##.', '#.#', '##.'], W: ['#...#', '#...#', '#.#.#', '##.##', '#...#'], O: ['###', '#.#', '#.#', '#.#', '###'], '!': ['#', '#', '#', '.', '#'], A: ['###', '#.#', '###', '#.#', '#.#'], U: ['#.#', '#.#', '#.#', '#.#', '###'],
  C: ['###', '#..', '#..', '#..', '###'], H: ['#.#', '#.#', '###', '#.#', '#.#'], ':': ['.', '#', '.', '#', '.'], ' ': ['..', '..', '..', '..', '..'], N: ['#..#', '##.#', '#.##', '#..#', '#..#'],
  M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'], I: ['#', '#', '#', '#', '#'], S: ['###', '#..', '###', '..#', '###'], P: ['###', '#.#', '###', '#..', '#..'], L: ['#..', '#..', '#..', '#..', '###'] };
function dibujarGlobo(g) {
  const Z = 2;   // cada punto de letra ocupa 2×2 píxeles: se lee desde lejos
  const p = project(g.x, g.y, g.z), filas = [...g.texto].map(ch => GLIFOS[ch] || GLIFOS[' ']), ancho = (filas.reduce((a, f) => a + f[0].length + 1, 0) + 5) * Z, alto = 11 * Z;
  const entra = clamp(g.t / .12, 0, 1), x0 = clamp(Math.round(p.sx - ancho / 2), 2, W - ancho - 2), y0 = Math.max(2, Math.round(p.sy - alto - 6 - entra * 4 - (g.t < .3 ? Math.sin(g.t * 20) * 2 : 0)));
  if (g.vida - g.t < .25 && Math.floor(g.t * 20) % 2) return;
  const px = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H) pix[y * W + x] = c; };
  for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) {
    const bx = x < 2 ? x : x >= ancho - 2 ? ancho - 1 - x : 2, by = y < 2 ? y : y >= alto - 2 ? alto - 1 - y : 2;
    if (bx + by < 1) continue;                                                     // esquinas redondeadas
    px(x0 + x, y0 + y, x < 2 || y < 2 || x >= ancho - 2 || y >= alto - 2 || bx + by < 2 ? INK : PAPER);
  }
  const tx = clamp(Math.round(p.sx) - x0 - 4, 6, ancho - 14);
  for (let k = 0; k < 7; k++) for (let x = 0; x <= 7 - k; x++) px(x0 + tx + x, y0 + alto - 2 + k, x < 2 || x > 5 - k ? INK : PAPER);   // el piquito
  let cx = x0 + 3 * Z;
  for (const f of filas) { f.forEach((fila, j) => [...fila].forEach((c, i) => { if (c === '#') for (let q = 0; q < Z * Z; q++) px(cx + i * Z + q % Z, y0 + 3 * Z + j * Z + (q / Z | 0), INK); })); cx += (f[0].length + 1) * Z; }
}
function poseThrower() {
  if (G.phase === 'susto' || G.phase === 'fin') return { bulk: 1.3, crouch: .25, lean: -.3, stance: .3, armR: 2.2, armL: 2.2 };
  if (G.phase === 'aim') { const p = G.power; return { bulk: 1.3, crouch: .2 + p * .4, lean: .15 + p * .3, stance: .22, armR: -.2 - p * 1.1, armL: .3 }; }
  if (G.phase === 'swing') { const t = ease(G.swing); return { bulk: 1.3, crouch: lerp(.6, .3, t), lean: lerp(.45, .5, t), stance: .3, armR: lerp(-1.3, 1.9, t), armL: lerp(.3, -.2, t) }; }
  return { bulk: 1.3, crouch: .1, lean: .1, stance: .14, armR: 1.2 - Math.min(1, G.timer) * 1.1, armL: .1 };
}
function draw() {
  pix.set(bakedPix);
  zb.set(bakedZ);
  pendingShadows.length = 0;
  // jugador con ruana y sombrero, y el vecino que mira (levanta los brazos con cada totazo)
  const hand = figure(THROW.x, THROW.y + .1, G.yaw, poseThrower(), PLAYER, dynamicAdd);
  const jump = G.cheer > 0 ? Math.abs(Math.sin(G.cheer * 9)) * .25 : 0;
  const up = G.cheer > 0 ? 2.7 : G.auch > 0 ? 1.5 : .1;
  const vh = figure(-4.3 - (G.auch > 0 ? Math.sin(G.auch * 30) * .04 : 0), -3.0, 1.1, { z: jump, armR: up, armL: up, stance: .08, lean: G.auch > 0 ? -.3 : 0, crouch: G.auch > 0 ? .3 : 0 }, VECINO, dynamicAdd);
  if (!G.cheer && !G.auch) capsule([vh[0], vh[1], vh[2]], [vh[0], vh[1], vh[2] + .32], .07, .05, () => AMBAR, 'gloss');
  gatico(G.gato || 0);
  BOT.forEach(([bx, by], k) => { if (G.botellas[k]) capsule([bx, by, .5], [bx, by, .82], .1, .06, () => AMBAR, 'gloss'); });
  for (const v of G.vidrios) { const p = project(v.x, v.y, v.z), ix = p.sx | 0, iy = p.sy | 0; if (ix >= 0 && iy >= 0 && ix < W && iy < H) pix[iy * W + ix] = [rgb(172, 104, 40), rgb(236, 190, 110), rgb(96, 54, 22)][v.c]; }
  if (G.ardilla) dibujarArdilla();
  if (G.fantasma) dibujarFantasma();
  if (G.phase === 'aim' || (G.phase === 'swing' && !G.released)) steelDisc([hand[0], hand[1], hand[2]], [0, 0, 1], .2);
  // greda quemada donde reventó una mecha
  for (const [x, y] of G.scorch) {
    const p = project(x, y, faceZ(x)), i = (p.sy | 0) * W + (p.sx | 0);
    if (i >= 0 && i < pix.length) tint(i, .6, .58, .66);
  }
  for (const m of G.mechas) if (m.alive) mechaDraw(m);
  for (const s of G.stuck) steelDisc([s.x, s.y, s.z], s.flat ? [0, 0, 1] : [.62, 0, .78], .24);
  if (G.tejo) {
    const t = G.tejo;
    steelDisc([t.x, t.y, t.z], [Math.sin(t.spin) * .7, .3, Math.cos(t.spin)], .24);
    castShadow(t.x, t.y, t.z, .22, 1, 0);
  }
  if (G.flash) {
    const f = G.flash, k = ease(clamp(f.t / .14, 0, 1));
    sphere(f.x + .1, f.y, f.z, .25 + k * .9, [255, 236, 160], 'gloss');
  }
  for (const s of G.smoke) {
    fadeCut = clamp(s.life / s.max, 0, 1) * .95;
    sphere(s.x, s.y, s.z, s.r, s.life < .15 ? [92, 88, 84] : [196, 192, 186], 'rough');
  }
  fadeCut = 0;
  for (const s of G.sparks) {
    const p = project(s.x, s.y, s.z), ix = p.sx | 0, iy = p.sy | 0;
    if (ix >= 0 && iy >= 0 && ix < W && iy < H) pix[iy * W + ix] = s.life < .2 ? rgb(255, 250, 220) : rgb(250, 190, 70);
  }
  const windT = STILL ? 0 : Math.floor(G.time * WIND_FPS) / WIND_FPS;
  drawLeaves(windT);
  dibujarArbol(windT);
  for (const h of G.hojitas) { const p = project(h.x, h.y, h.z), ix = p.sx | 0, iy = p.sy | 0; if (ix >= 0 && iy >= 0 && ix < W - 1 && iy < H && !(h.life > 4 && Math.floor(h.life * 10) % 2)) { const c = rampOf([LEAF_DEEP, LEAF_MID, LEAF_SILVER][h.c])[3]; pix[iy * W + ix] = c; if (Math.sin(h.life * 5 + h.f) > 0) pix[iy * W + ix + 1] = c; } }
  drawTufts(windT);
  flushShadows();
  applyShadows(bakedZ);
  shadeEdges();
  if (G.phase === 'aim' && (!AUTO || (G.botAim && G.botAim.apunta)) && G.power > .05) drawAimDots();
  for (const b of G.pajaros || []) {   // pajaritos: una "v" oscura que aletea
    if (b.t < 0) continue;
    const p = project(b.x, b.y, b.z), x = p.sx | 0, y = p.sy | 0, ala = Math.sin(b.t * 22 + b.f) > 0 ? -1 : 1, c = rgb(44, 40, 52);
    for (const [i, j] of [[0, 0], [-1, ala], [1, ala], [-2, ala * 2], [2, ala * 2], [-3, ala * 2], [3, ala * 2]]) { const xx = x + i, yy = y + j; if (xx >= 0 && yy >= 0 && xx < W && yy < H) pix[yy * W + xx] = c; }
  }
  for (const g of G.globos) dibujarGlobo(g);
  if (G.fin) {   // todo se va a blanco, de adentro hacia afuera
    const k = clamp(G.fin.t / .9, 0, 1);
    for (let iy = 0; iy < H; iy++) for (let ix = 0; ix < W; ix++) if (k >= 1 || bayerAt(ix, iy) < k * 1.1) pix[iy * W + ix] = PAPER;
  }
  ctx.putImageData(image, 0, 0);
}
function drawAimDots() {
  // se simula el mismo tiro que va a salir, con la misma física, y se marca dónde pega de verdad
  const tg = (AUTO && G.botAim) || targetFromAim(), p0 = { x: THROW.x - .6, y: THROW.y + .45, z: 1.05 }, T = 1.05;
  const vx = (tg.x - p0.x) / T, vy = (tg.y - p0.y) / T, vz0 = (tg.z - p0.z + .5 * GRAVITY * T * T) / T;
  const px = (x, y, c) => { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < W && y < H) pix[y * W + x] = c; };
  const punto = (sx, sy, r) => { for (let j = -r - 1; j <= r + 1; j++) for (let i = -r - 1; i <= r + 1; i++) { const d = Math.hypot(i, j); if (d <= r + 1.2) px(sx + i, sy + j, d <= r + .3 ? PAPER : INK); } };
  let x = p0.x, y = p0.y, z = p0.z, vz = vz0, enCara = false, n = 0; const h = 1 / 180, corre = Math.floor(G.time * 10) % 8;
  for (; n < 400; n++) {
    vz -= GRAVITY * h; x += vx * h; y += vy * h; z += vz * h;
    if (x <= XF && x >= XB && Math.abs(y) <= HALF && z <= faceZ(x)) { enCara = true; z = faceZ(x); break; }
    if (x < WALL.x1 && z < WALL.z1) { x = WALL.x1; break; }
    if (z <= .04) { z = .04; break; }
    if (tg.cosa && Math.hypot(x - tg.x, y - tg.y, z - tg.z) < .3) break;      // le va a pegar a algo antes de tocar el piso
    if ((n + corre) % 8 === 0) { const p = project(x, y, z); punto(p.sx, p.sy, n > 110 ? 1 : .5); }
  }
  // la marca: una cruz y un anillo blancos, acostados sobre la greda si cae en la caja
  const zEn = (ax, ay) => enCara ? faceZ(clamp(ax, XB, XF)) + .06 : z + .02;
  const marca = (c, dx, dy) => {
    for (let a2 = 0; a2 < 6.283; a2 += .1) { const ax = x + Math.cos(a2) * .36, ay = y + Math.sin(a2) * .36, p = project(ax, ay, zEn(ax, ay)); px(p.sx + dx, p.sy + dy, c); }
    for (let d = -.2; d <= .2; d += .04) { let p = project(x + d, y, zEn(x + d, y)); px(p.sx + dx, p.sy + dy, c); p = project(x, y + d, zEn(x, y + d)); px(p.sx + dx, p.sy + dy, c); }
  };
  if (tg.cosa) { // contra una cosa (el árbol, el vecino, las botellas): una mira de pie, a la altura donde va a pegar
    const p = project(tg.x, tg.y, tg.z), cx = Math.round(p.sx), cy = Math.round(p.sy), late = Math.floor(G.time * 4) % 2;
    const r = 5 + late;
    for (let a2 = 0; a2 < 6.283; a2 += .05) { const qx = cx + Math.cos(a2) * r, qy = cy + Math.sin(a2) * r; px(qx + 1, qy + 1, INK); px(qx, qy, PAPER); }
    for (let d = 2; d <= r + 3; d++) for (const [ux, uy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { px(cx + ux * d + 1, cy + uy * d + 1, INK); px(cx + ux * d, cy + uy * d, PAPER); }
    px(cx, cy, SIGNAL);
    return;
  }
  marca(INK, 1, 1); marca(INK, 0, 1); marca(INK, 1, 0); marca(PAPER, 0, 0);
}

/* ---------- sonido (sintetizado) ---------- */
let audio = null, muted = false;
function ensureAudio() {
  if (audio) { if (audio.state === 'suspended') audio.resume(); return; }
  const AC = typeof window.AudioContext !== 'undefined' ? window.AudioContext : window.webkitAudioContext;
  if (AC) audio = new AC();
}
function noiseBurst(dur, freq, gainV) {
  const n = Math.floor(audio.sampleRate * dur), buf = audio.createBuffer(1, n, audio.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3);
  const src = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
  src.buffer = buf; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = gainV;
  src.connect(f).connect(g).connect(audio.destination); src.start();
}
function tone(f0, f1, dur, gainV, type) {
  const now = audio.currentTime, o = audio.createOscillator(), g = audio.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, now); o.frequency.exponentialRampToValueAtTime(f1, now + dur);
  g.gain.setValueAtTime(gainV, now); g.gain.exponentialRampToValueAtTime(.0005, now + dur);
  o.connect(g).connect(audio.destination); o.start(now); o.stop(now + dur + .02);
}
function sound(kind, amount = .6) {
  EVENTOS.push({ t: G.time, tipo: 'sonido', kind, amount });
  if (!audio || muted) return;
  if (kind === 'boom') { noiseBurst(1.2, 900, .9); tone(90, 34, .7, .7, 'sine'); }
  else if (kind === 'thud') { tone(120, 50, .12, .4 * amount + .1, 'sine'); noiseBurst(.08, 600, .25 * amount); }
  else if (kind === 'clang') { tone(1180, 1100, .5, .12, 'triangle'); tone(1760, 1700, .35, .06, 'sine'); tone(120, 50, .1, .3, 'sine'); }
  else if (kind === 'board') tone(240, 120, .06, .2, 'triangle');
  else if (kind === 'whoosh') noiseBurst(.25, 1400, .12);
  else if (kind === 'vidrio') { noiseBurst(.35, 7000, .35); tone(2600, 1800, .18, .12, 'triangle'); tone(3400, 2400, .25, .08, 'sine'); }
  else if (kind === 'auch') tone(520, 240, .28, .25, 'square');
  else if (kind === 'hojas') noiseBurst(.5, 3200, .18);
  else if (kind === 'pajaros') { for (let n = 0; n < 6; n++) setTimeout(() => audio && !muted && tone(2600 + Math.random() * 1400, 3400 + Math.random() * 900, .06, .07, 'sine'), n * 90 + Math.random() * 60); noiseBurst(.35, 2400, .1); }
  else if (kind === 'ardilla') { tone(1800, 2400, .07, .12, 'square'); setTimeout(() => audio && tone(2000, 2600, .07, .12, 'square'), 110); }
  else if (kind === 'cruje') { noiseBurst(1.1, 500, .5); tone(160, 60, 1.1, .3, 'sawtooth'); }
  else if (kind === 'susto') tone(300, 620, 1.6, .16, 'sine');
  else if (kind === 'fin') tone(220, 55, 1.4, .3, 'triangle');
}

/* ---------- juego: arrastrar hacia atrás y soltar ---------- */
let puntero = null;
function presionar(x, y) {
  ensureAudio();
  if (G.fin && G.fin.t > 2.5) { reiniciar(); return; }
  if (AUTO || G.phase !== 'aim') return;
  puntero = { x, y };
}
function moverPuntero(x, y) {
  if (!puntero) return;
  const pa = unproject(x, y), pb = unproject(puntero.x, puntero.y);   // el arrastre, en el mundo (sirve con cualquier giro)
  const wx = pa.x - pb.x, wy = pa.y - pb.y, len = Math.hypot(wx, wy);
  G.power = clamp(len / 9, 0, 1);   // con un arrastre corto ya se llega al fondo de la cancha
  if (len > .4 && wx > 0) G.yaw = Math.atan2(-wy * .5, -wx);   // hacia los lados se mueve la mitad: así se puede afinar entre una mecha y otra
}
function soltar() {
  if (!puntero) return;
  puntero = null;
  if (G.power > .05) { G.phase = 'swing'; G.swing = 0; G.released = false; setStatus(''); }
}
function reiniciar() {
  semilla = 1 + (SCENE.semilla || 0); EVENTOS.length = 0;
  Object.assign(G, { phase: 'aim', time: 0, timer: 0, power: 0, yaw: Math.PI, swing: 0, released: false, tejo: null, smoke: [], sparks: [], flash: null, totazos: 0, cheer: 0, botAim: null, gato: 0,
    globos: [], botellas: BOT.map(() => true), vidrios: [], hojitas: [], pajaros: [], tiros: 0, auch: 0, arbol: { golpes: 0, tiembla: 0, cae: 0 }, ardilla: null, fantasma: null, fin: null });
  for (const h of ARBOL.hojas) h.caida = false;
  newMechas();
  setStatus(AUTO ? '' : 'arrastra hacia atrás y suelta');
}
const juego = {
  titulo: 'Tejo · hecho con la calma de quien procrastina',
  encuadre: 'auto',
  teclas: [['R', 'reiniciar'], ['M', () => (muted ? 'activar sonido' : 'silenciar')]],
  ayuda: 'Revienta las mechas del bocín.',
  iniciar() { reiniciar(); draw(); },
  paso(dt) { update(dt); draw(); },
  presionar, mover: moverPuntero, soltar,
  tecla(k) { if (k === 'm' || k === 'M') muted = !muted; if (k === 'r' || k === 'R') reiniciar(); },
  hud() { return G.fin && G.fin.t > .9
      ? { izquierda: '', derecha: '', mensaje: 'Quien tumba el árbol despierta al niño.\nY el niño nunca trae lluvia.' + (G.fin.t > 2.5 ? '\n\ntoca para volver a empezar' : ''), fin: 'perdio' }
      : { izquierda: '', derecha: 'totazos ' + G.totazos, mensaje: G.status, fin: null }; },
};

bake();
reiniciar();
// video: se simula desde el segundo 0 con pasos fijos, así cualquier segundo sale siempre igual
const PASO = 1 / 30;
function ver(t) {
  if (t < G.time - 1e-9) reiniciar();
  while (G.time + PASO <= t + 1e-9) update(PASO);
  draw();
}
window.__escena = { step(dt) { update(dt); draw(); }, ver, S: { get t() { return G.time; } }, EVENTOS, DUR, FPS_V, BPS, pix, W, H, juego,
  paleta: { tierra: DIRT, greda: GREDA, ladrillo: BRICK[0], acero: STEEL, mecha: PAPER_C } };
