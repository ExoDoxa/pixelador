'use strict';
// @escena w=360 h=640 s=21 originY=130 shadowX=.9
// "Contra viento y marea": carroza del maestro Edwin Fernando Ramos (2.º puesto, Carnaval de Negros y Blancos, Pasto, 2024).
// Modelada en low-poly por código a partir de las fotos del usuario y de la maqueta escaneada (Sketchfab, Harold Tovar),
// sin usar esa malla: solo como referencia.
// Adelante: la muerte con capucha. Calavera azul turquesa agrietada, llamas de colores en la cabeza, cachos,
// orejas en punta, ojos morados, dientes amarillos y la boca abierta; túnica azul, capa vinotinto,
// manos moradas con garras naranja. A sus pies, un fraile que alza la hostia y niños con los brazos arriba.
// Atrás: las caras grandes de las mujeres del Pacífico (una con turbante y plumas, una que se ríe, una dormida)
// y las casitas de colores de Tumaco. Faldón azul con volantes.
const FPS_V = SCENE.fps || 30, DUR = SCENE.dur || 6, BPS = 2, EVENTOS = [];
let seed = 2024;
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

const C = {
  hueso: [70, 160, 196], huesoOsc: [34, 74, 140], grieta: [24, 40, 96], vena: [244, 128, 46], cuenca: [96, 44, 120], ojo: [214, 120, 230],
  diente: [244, 214, 128], boca: [30, 18, 40], cacho: [156, 96, 62], cachoOsc: [104, 60, 40], oreja: [64, 144, 176],
  tunica: [40, 112, 150], tunicaOsc: [28, 72, 112], capa: [150, 40, 62], capaOsc: [104, 26, 50], mano: [104, 92, 206], garra: [250, 136, 40],
  fraile: [150, 84, 52], piel: [214, 160, 120], ninos: [196, 96, 64], goblin: [84, 150, 84],
  falda: [44, 76, 206], falda2: [30, 52, 160], base: [36, 44, 70],
  negra: [112, 64, 42], negra2: [140, 84, 56], labio: [92, 34, 70], pelo: [26, 24, 30], turbante: [40, 90, 190], turbante2: [60, 170, 190],
};
Object.assign(C, SCENE.paleta || {}); // colores cambiados desde el editor
const LLAMAS = [[236, 40, 60], [250, 92, 40], [250, 160, 30], [250, 214, 56], [236, 50, 150], [150, 60, 190], [70, 100, 220], [80, 190, 90]];
const PINTURA = [[60, 140, 230], [236, 90, 170], [250, 210, 70], [90, 200, 200], [240, 120, 60], [140, 220, 110]];

/* ---------- ayudas ---------- */
const elipsoide = (r, h, col, n = 10, sx = 1, sy = 1, mode) => torno(
  [[0, -h], [r * .5, -h * .87], [r * .87, -h * .5], [r, 0], [r * .87, h * .5], [r * .5, h * .87], [0, h]], n, col, { sx, sy, mode });
const en = (m, d) => mover(m, p => [p[0] + d[0], p[1] + d[1], p[2] + d[2]]);
const rotZ = (m, a) => mover(m, p => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a), p[2]]);
const rotY = (m, a) => mover(m, p => [p[0] * Math.cos(a) + p[2] * Math.sin(a), p[1], -p[0] * Math.sin(a) + p[2] * Math.cos(a)]);
const rotX = (m, a) => mover(m, p => [p[0], p[1] * Math.cos(a) - p[2] * Math.sin(a), p[1] * Math.sin(a) + p[2] * Math.cos(a)]);
const esc = (m, k) => mover(m, p => [p[0] * k, p[1] * k, p[2] * k]);
const osc = (c, f) => [c[0] * f, c[1] * f, c[2] * f];
// "textura" por cara: cada franja del torno escoge su color con una semilla, así la pieza parece pintada a mano
const pintado = (base, manchas, prob, sem) => (i, k) => {
  const h = hash(i * 3 + sem, k * 7 + sem * 2);
  if (h < prob) return manchas[Math.floor(hash(k, i + sem) * manchas.length)];
  return h < .5 ? base : osc(base, .9 + hash(i, k) * .16);
};

/* ---------- la muerte (adelante): +x es el frente de la carroza ---------- */
const H0 = [1.0, 0, 8.7]; // centro de la calavera
function hacerCalavera() {
  const p = [];
  // cráneo agrietado: casi todo turquesa, con grietas azul oscuro y algunas venas naranja (como la maqueta)
  const craneo = (i, k) => { const h = hash(i * 5 + 1, k * 3 + 2); return h < .1 ? C.grieta : h < .14 ? C.vena : h < .4 ? C.huesoOsc.map((v, j) => (v + C.hueso[j]) / 2) : C.hueso; };
  p.push(en(elipsoide(1.7, 1.7, craneo, 14, 1.0, .98), v3.add(H0, [0, 0, .25])));
  // cara: la frente baja hacia los pómulos y la quijada se angosta
  p.push(en(elipsoide(.95, 1.05, craneo, 12, .95, .88), v3.add(H0, [.95, 0, -.85])));
  for (const s of [-1, 1]) {
    p.push(en(elipsoide(.32, .3, craneo, 8, 1, 1), v3.add(H0, [1.45, s * .85, -.5]))); // pómulo
    // cuenca morada y ojo
    // ceño: lámina que cae sobre el ojo, enojado
    p.push(lamina([[0, 0], [.75, -.28], [.75, -.05], [0, .18]], .2, v3.add(H0, [1.55, s * .15, .72]), v3.norm([0, -s, 0]), [0, 0, 1], C.huesoOsc));
    // oreja en punta hacia atrás y afuera
    p.push(lamina([[0, -.28], [0, .28], [-1.0, .2]], .1, v3.add(H0, [.0, s * 1.6, -.2]), [1, 0, 0], v3.norm([0, s * .15, 1]), C.oreja));
    // cacho: sale de la sien, se curva hacia atrás y arriba; anillado en dos cafés
    const cacho = curva([[.1, s * 1.05, 1.2], [-.3, s * 1.9, 2.1], [-1.3, s * 2.5, 2.4], [-2.1, s * 2.6, 1.6], [-1.9, s * 2.4, .6], [-1.2, s * 2.3, .4]].map(q => v3.add(H0, q)), 20);
    p.push(tubo(cacho, cacho.map((_, i) => .62 * (1 - i / 21) + .05), 8, i => i % 2 ? C.cacho : C.cachoOsc));
  }
  // nariz: hueco en triángulo
  p.push(lamina([[-.3, .05], [.3, .05], [.08, -.5], [-.08, -.5]], .16, v3.add(H0, [1.9, 0, -.2]), [0, -1, 0], v3.norm([.3, 0, 1]), C.boca));
  // boca abierta: hueco oscuro y fila de dientes amarillos arriba
  p.push(lamina(Array.from({ length: 12 }, (_, k) => { const a = k / 12 * 6.283; return [Math.cos(a) * .7, Math.sin(a) * .42]; }), .1, v3.add(H0, [1.8, 0, -1.25]), [0, -1, 0], v3.norm([.15, 0, 1]), C.boca));
  for (let k = -3; k <= 3; k++) {
    const y = k * .2, x = 1.9 - Math.abs(k) * .07;
    p.push(en(caja(-.12, -.09, -.5, .1, .09, 0, k % 2 ? C.diente : osc(C.diente, .9)), v3.add(H0, [x, y, -.78])));
  }
  return unir(...p);
}
// quijada de abajo, con dientes; abre en una bisagra
const BISAGRA = v3.add(H0, [.4, 0, -1.2]);
function hacerQuijada() {
  const p = [];
  const u = curva([[.6, -.8, -1.75], [1.45, -.6, -1.95], [1.8, 0, -2.0], [1.45, .6, -1.95], [.6, .8, -1.75]].map(q => v3.add(H0, q)), 16);
  p.push(tubo(u, u.map(() => .24), 7, C.hueso, { tapar: [true, true] }));
  p.push(en(elipsoide(.7, .3, C.hueso, 10, 1, 1.0), v3.add(H0, [1.1, 0, -2.15])));
  for (let k = 4; k < u.length - 4; k++) p.push(en(caja(-.09, -.09, 0, .09, .09, .4, k % 2 ? C.diente : osc(C.diente, .88)), u[k]));
  return unir(...p);
}
// llamas: lenguas anchas que salen de la coronilla, hacia arriba y atrás, en los colores de la foto
function hacerLlamas() {
  const p = [], ctr = v3.add(H0, [-.4, 0, .6]);
  const capa = (n, r0, largo, gruesa, desde, hasta, col0, x0) => {
    for (let k = 0; k < n; k++) {
      const a = desde + (hasta - desde) * k / (n - 1) + (hash(k, r0 * 7) - .5) * .12;
      const dir = [-.55, Math.cos(a), Math.sin(a) + .35], lado = [0, -Math.sin(a), Math.cos(a)];
      const base = v3.add(ctr, [x0, Math.cos(a) * r0, Math.sin(a) * r0 * .9]);
      const L = largo * (.75 + hash(k, 3 + r0) * .5), ola = (hash(k, 9) < .5 ? -1 : 1) * .5;
      const camino = curva([base,
        v3.add(base, v3.add(v3.mul(dir, L * .35), v3.mul(lado, ola * .4))),
        v3.add(base, v3.add(v3.mul(dir, L * .7), v3.mul(lado, -ola * .4))),
        v3.add(base, v3.add(v3.mul(dir, L), v3.add(v3.mul(lado, ola * .6), [-.4, 0, .3])))], 10);
      const ci = (col0 + k) % LLAMAS.length;
      p.push(tubo(camino, camino.map((_, i) => gruesa * Math.pow(1 - i / (camino.length - 1), .75)), 6,
        i => i >= 7 ? LLAMAS[(ci + 3) % LLAMAS.length] : i >= 4 ? LLAMAS[(ci + 1) % LLAMAS.length] : LLAMAS[ci], { aplanar: .3 }));
    }
  };
  capa(13, 1.35, 2.2, .8, .35, Math.PI - .35, 0, -.2);
  capa(10, 1.2, 1.6, .65, .5, Math.PI - .5, 4, .3);
  capa(7, 1.0, 1.2, .4, .7, Math.PI - .7, 2, .75);
  return unir(...p);
}
// túnica azul con pliegues, capa vinotinto con capucha detrás de la cabeza
function hacerCuerpo() {
  const p = [];
  const pliegues = (i, k) => k % 3 === 0 ? C.tunicaOsc : hash(i, k) < .15 ? osc(C.tunica, 1.15) : C.tunica;
  p.push(en(torno([[2.3, 0], [2.25, .5], [2.0, 1.6], [1.75, 3.0], [1.6, 4.4], [1.65, 5.6], [1.2, 6.8], [.5, 7.2]], 16, pliegues, { sx: .9, sy: 1.1 }), [.4, 0, 1.2]));
  // capa: cae de los hombros por detrás, más ancha abajo; capucha que enmarca la cabeza
  const capa = (i, k) => k % 4 === 1 ? C.capaOsc : C.capa;
  p.push(en(torno([[1.7, 0], [1.9, 1.6], [1.85, 3.4], [1.8, 4.8], [1.75, 6.0], [1.2, 7.3]], 14, capa, { sx: .55, sy: 1.08, tapar: [false, true] }), [-.9, 0, 1.4]));
  p.push(en(elipsoide(1.85, 2.05, capa, 14, .8, 1.08), v3.add(H0, [-.85, 0, -.1])));
  // cuello de la capa: rollo vinotinto sobre los hombros
  const cuello = Array.from({ length: 15 }, (_, k) => { const a = -Math.PI * .85 + k / 14 * Math.PI * 1.7; return [.4 + Math.cos(a) * 1.3, Math.sin(a) * 1.85, 7.4 - Math.cos(a) * .2]; });
  p.push(tubo(cuello, cuello.map(() => .45), 7, C.capa, { tapar: [true, true] }));
  return unir(...p);
}
// mano huesuda: palma, cinco dedos largos con nudillos, garras naranja. Local: la mano apunta a +x
function hacerMano(abrir = 1) {
  const p = [];
  p.push(elipsoide(.55, .2, C.mano, 9, 1.2, 1));
  const dedos = [[-.42, 1.5, -.4], [-.15, 1.8, -.14], [.12, 1.85, .12], [.38, 1.5, .38]];
  for (const [y, L, ab] of dedos) {
    const a = ab * abrir;
    const d = curva([[.5, y, 0], [.5 + L * .45 * Math.cos(a), y + L * .45 * Math.sin(a), .18], [.5 + L * .85 * Math.cos(a), y * 1.1 + L * .85 * Math.sin(a), .05], [.5 + L * Math.cos(a), y * 1.15 + L * Math.sin(a), -.1]], 9);
    p.push(tubo(d, d.map((_, i) => i === 3 || i === 6 ? .12 : .09 - i * .003), 5, C.mano, { tapar: [true, true] }));
    p.push(cono(d[d.length - 1], v3.add(d[d.length - 1], [.32, 0, -.12]), .09, 5, C.garra));
  }
  const pulgar = curva([[.1, -.5, 0], [.4, -.95, .1], [.75, -1.15, -.05]], 6);
  p.push(tubo(pulgar, pulgar.map(() => .15), 5, C.mano, { tapar: [true, true] }));
  p.push(cono(pulgar[pulgar.length - 1], v3.add(pulgar[pulgar.length - 1], [.25, -.1, -.15]), .1, 5, C.garra));
  return unir(...p);
}
// brazos: mangas anchas con puño acampanado
function hacerBrazos() {
  const p = [];
  const manga = (camino, r0, r1) => p.push(tubo(camino, camino.map((_, i) => r0 + (r1 - r0) * i / (camino.length - 1)), 10, (i, k) => k % 3 === 0 ? C.tunicaOsc : C.tunica, { tapar: [true, false] }));
  // derecho (+y, hacia la cámara): se estira hacia adelante y afuera, como agarrando al público
  manga(curva([[.4, 1.6, 6.2], [1.4, 2.6, 5.6], [2.6, 3.3, 5.0]], 8), .65, .95);
  // izquierdo: se levanta cerca de la cara
  manga(curva([[.4, -1.6, 6.2], [1.6, -2.3, 5.3], [2.5, -1.9, 5.9]], 8), .62, .9);
  return unir(...p);
}
const MANO_D = { pos: [3.15, 3.65, 4.8], yaw: .55, cab: -.25 }, MANO_I = { pos: [2.9, -1.8, 6.3], yaw: .2, cab: -1.0 };

/* ---------- figuras pequeñas al frente ---------- */
// fraile franciscano: hábito café con capucha, tonsura, alza la hostia blanca
function hacerFraile() {
  const p = [];
  p.push(torno([[.55, 0], [.5, .4], [.4, 1.2], [.34, 1.7], [.2, 1.85], [0, 1.9]], 10, (i, k) => k % 3 ? C.fraile : osc(C.fraile, .8)));
  p.push(en(elipsoide(.25, .18, osc(C.fraile, .85), 8), [-.12, 0, 1.85])); // capucha caída
  p.push(en(elipsoide(.22, .26, C.piel, 9), [.04, 0, 2.1]));
  p.push(en(torno([[.2, 0], [.23, .05], [.2, .1]], 9, [70, 44, 30], { tapar: [false, false] }), [.04, 0, 2.14])); // corona de pelo
  p.push(tubo([[.6, 0, 1.0], [.55, 0, 0.6]], [.06, .06], 5, [230, 224, 200])); // cordón
  const brazo = curva([[0, .3, 1.6], [.2, .45, 2.1], [.25, .45, 2.65]], 5);
  p.push(tubo(brazo, brazo.map(() => .13), 6, C.fraile));
  p.push(en(elipsoide(.08, .08, C.piel, 6), [.25, .45, 2.75]));
  p.push(lamina(Array.from({ length: 12 }, (_, k) => { const a = k / 12 * 6.283; return [Math.cos(a) * .22, Math.sin(a) * .22]; }), .05, [.27, .45, 3.0], [0, 1, 0], [0, 0, 1], [248, 248, 244]));
  return unir(...p);
}
// duende verde con cara de calavera, trepado en la cabeza y los cachos
function hacerDuende() {
  const p = [];
  p.push(elipsoide(.3, .4, C.goblin, 8));
  p.push(en(elipsoide(.24, .26, [230, 226, 200], 8), [.1, 0, .5]));
  for (const s of [-1, 1]) {
    p.push(en(elipsoide(.06, .07, [30, 30, 30], 5), [.3, s * .09, .54]));
    p.push(tubo([[0, s * .25, .2], [.25, s * .45, .45], [.35, s * .4, .7]], [.08, .07, .06], 5, C.goblin));
    p.push(tubo([[0, s * .15, -.3], [.2, s * .25, -.55]], [.09, .07], 5, C.goblin));
  }
  return unir(...p);
}

/* ---------- las caras de atrás (miran a la cámara, +y) ---------- */
// cara en local mirando a +x. tipo: 'dormida' | 'risa' | 'turbante' | 'sonrisa'
function hacerCara(tipo, r = 1.15) {
  const p = [], piel = tipo === 'risa' ? C.negra2 : C.negra;
  const tez = pintado(piel, PINTURA, .05, tipo.length);
  p.push(elipsoide(r * .82, r * 1.08, tez, 14, 1, .9));
  // cuello y hombros con la misma pintura
  p.push(en(torno([[r * .42, 0], [r * .45, r * .5], [r * 1.0, r * .75], [r * 1.05, r * 1.1], [r * .9, r * 1.4]], 12, (i, k) => i >= 2 ? (tipo === 'risa' ? [70, 170, 190] : tipo === 'turbante' ? [240, 200, 60] : tipo === 'sonrisa' ? [240, 240, 230] : [220, 70, 140]) : tez(i, k), { sy: 1.25 }), [0, 0, -r * 2.3]));
  const f = r * .8; // frente de la cara
  p.push(cono([f * .95, 0, r * .05], [f * 1.22, 0, -r * .2], r * .2, 6, osc(piel, .95))); // nariz
  p.push(en(elipsoide(r * .12, r * .08, osc(piel, .9), 6), [f * 1.05, 0, -r * .26]));
  for (const s of [-1, 1]) {
    p.push(en(elipsoide(r * .22, r * .2, osc(piel, 1.08), 8), [f * .82, s * r * .42, -r * .2])); // cachete
    p.push(tubo(curva([[f * .97, s * r * .16, r * .36], [f * .99, s * r * .3, r * .42], [f * .92, s * r * .46, r * .36]], 4), Array(5).fill(r * .035), 4, [36, 22, 20])); // ceja
    if (tipo === 'dormida' || tipo === 'risa') {
      p.push(tubo(curva([[f * .98, s * r * .18, r * .18], [f * 1.0, s * r * .3, r * .14], [f * .95, s * r * .42, r * .18]], 4), Array(5).fill(r * .03), 4, [40, 24, 22]));
    } else {
      p.push(en(elipsoide(r * .1, r * .06, [236, 228, 214], 7, .5, 1), [f * .97, s * r * .3, r * .18]));
      p.push(en(elipsoide(r * .045, r * .045, [30, 20, 18], 6), [f * 1.02, s * r * .3, r * .18]));
    }
  }
  // boca
  if (tipo === 'risa') {
    p.push(lamina(Array.from({ length: 12 }, (_, k) => { const a = k / 12 * 6.283; return [Math.cos(a) * r * .32, Math.sin(a) * r * .2 - (Math.sin(a) < 0 ? r * .08 : 0)]; }), .06, [f * 1.02, 0, -r * .58], [0, 1, 0], [0, 0, 1], [50, 14, 24]));
    p.push(lamina([[-r * .28, 0], [r * .28, 0], [r * .24, -r * .09], [-r * .24, -r * .09]], .07, [f * 1.04, 0, -r * .44], [0, 1, 0], [0, 0, 1], [246, 244, 236]));
    p.push(tubo(curva([[f * .98, -r * .34, -r * .46], [f * 1.05, 0, -r * .36], [f * .98, r * .34, -r * .46]], 6), Array(7).fill(r * .06), 5, C.labio));
  } else {
    const ancho = tipo === 'sonrisa' ? .3 : .2;
    p.push(tubo(curva([[f * .95, -r * ancho, -r * .5], [f * 1.03, 0, -r * .6], [f * .95, r * ancho, -r * .5]], 6), Array(7).fill(r * .07), 5, C.labio));
    if (tipo === 'sonrisa') p.push(lamina([[-r * .22, 0], [r * .22, 0], [r * .18, -r * .06], [-r * .18, -r * .06]], .06, [f * 1.03, 0, -r * .5], [0, 1, 0], [0, 0, 1], [246, 244, 236]));
  }
  // pelo: rizos negros con brillitos (la foto tiene escarcha), o turbante con plumas
  if (tipo === 'turbante') {
    for (let k = 0; k < 4; k++) {
      const z = r * (.55 + k * .22), rr = r * (.92 - k * .1);
      const aro = Array.from({ length: 13 }, (_, j) => { const a = j / 12 * 6.283; return [Math.cos(a) * rr - r * .1, Math.sin(a) * rr * .95, z + Math.cos(a + k) * r * .08]; });
      p.push(tubo(aro, aro.map(() => r * .18), 6, k % 2 ? C.turbante : C.turbante2, { tapar: [true, true] }));
    }
    for (let k = 0; k < 9; k++) {
      const a = -1.1 + k * .275, dir = v3.norm([-.3, Math.sin(a), Math.cos(a) + .4]);
      p.push(lamina([[0, -.12], [r * 1.4, -.16], [r * 1.7, 0], [r * 1.4, .16], [0, .12]], .06, [-r * .2, 0, r * 1.25], dir, [1, 0, 0], LLAMAS[k % LLAMAS.length]));
    }
  } else {
    for (let k = 0; k < 46; k++) {
      const a = hash(k, 1) * 6.283, b = .25 + hash(k, 2) * 1.2;
      if (Math.cos(a) > .55 && b > .9) continue; // la frente queda libre
      const q = [Math.cos(a) * Math.sin(b) * r * .9 - r * .1, Math.sin(a) * Math.sin(b) * r * .85, Math.cos(b) * r * 1.02 + r * .15];
      p.push(en(elipsoide(r * .2, r * .18, (i, j) => osc(C.pelo, .85 + hash(k + i, j) * .5), 6), q));
    }
  }
  return unir(...p);
}
const CARAS = [
  { tipo: 'dormida', x: -2.0, y: 1.25, z: 4.9, yaw: Math.PI / 2 - .35, cab: .35, r: 1.5 },
  { tipo: 'risa', x: -3.9, y: 1.3, z: 4.6, yaw: Math.PI / 2 - .2, cab: -.3, r: 1.45 },
  { tipo: 'turbante', x: -5.7, y: 1.2, z: 4.7, yaw: Math.PI / 2 - .1, cab: 0, r: 1.4 },
  { tipo: 'sonrisa', x: -7.3, y: 1.1, z: 4.3, yaw: Math.PI / 2, cab: .08, r: 1.3 },
];
// casitas palafíticas de Tumaco al final de la carroza
function hacerCasitas() {
  const p = [], cols = [[150, 70, 190], [90, 200, 90], [240, 120, 50], [60, 150, 230]];
  [[-8.0, -1.2, 3.2], [-6.6, -1.4, 5.6], [-7.6, -.2, 6.4], [-4.8, -1.5, 6.2]].forEach(([x, y, z], k) => {
    const c = cols[k];
    for (const dx of [-.4, .4]) for (const dy of [-.35, .35]) p.push(caja(x + dx - .05, y + dy - .05, z - 1.0, x + dx + .05, y + dy + .05, z, [96, 70, 48]));
    p.push(caja(x - .55, y - .45, z, x + .55, y + .45, z + .9, c));
    p.push(caja(x + .55, y - .15, z + .1, x + .57, y + .15, z + .6, [60, 40, 30]));
    p.push(caja(x - .2, y + .45, z + .35, x + .2, y + .47, z + .65, [250, 230, 120]));
    p.push(lamina([[-.7, 0], [.7, 0], [0, .6]], .9 + .2, [x, y, z + .9], [1, 0, 0], [0, 0, 1], k % 2 ? [220, 60, 60] : [250, 200, 60]));
  });
  return unir(...p);
}
// plataforma con faldón azul de volantes
function hacerBase() {
  const p = [];
  p.push(caja(-8.6, -2.4, .3, 4.6, 2.4, 1.2, C.base));
  // volantes: lenguas de tela que cuelgan alrededor, en dos azules
  const borde = [];
  for (let x = -8.6; x <= 4.6; x += .55) borde.push([x, 2.45], [x, -2.45]);
  for (let y = -2.4; y <= 2.4; y += .55) borde.push([4.65, y], [-8.65, y]);
  borde.forEach(([x, y], k) => {
    const lado = Math.abs(y) > 2.42 ? [1, 0, 0] : [0, 1, 0];
    p.push(lamina([[-.32, 0], [.32, 0], [.26, -.75], [0, -.9], [-.26, -.75]], .08, [x, y, 1.25], lado, [0, 0, 1], k % 2 ? C.falda : C.falda2));
  });
  // borde de "olas" encima, como la tela arrugada del frente
  for (let k = 0; k < 18; k++) p.push(en(elipsoide(.55, .3, k % 2 ? C.falda : [70, 110, 230], 8, 1.3, 1), [4.1 - hash(k, 1) * 3.5, (hash(k, 2) - .5) * 4.2, 1.3]));
  for (let k = 0; k < 7; k++) p.push(en(elipsoide(.22, .2, [236, 232, 214], 7), [2.6 + hash(k, 5) * 1.6, -1.8 + hash(k, 6) * 1.4, 1.45])); // calaveritas
  return unir(...p);
}

const CALAVERA = modelo('cvm_calavera', hacerCalavera), QUIJADA = modelo('cvm_quijada', hacerQuijada), LLAMAS_M = modelo('cvm_llamas', hacerLlamas);
const CUERPO = modelo('cvm_cuerpo', hacerCuerpo), BRAZOS = modelo('cvm_brazos', hacerBrazos), MANO_A = modelo('cvm_mano_abierta', () => hacerMano(1.2)), MANO_B = modelo('cvm_mano_garra', () => hacerMano(.6));
const FRAILE = modelo('cvm_fraile', hacerFraile), DUENDE = modelo('cvm_duende', hacerDuende), CASITAS = modelo('cvm_casitas', hacerCasitas), BASE = modelo('cvm_base', hacerBase);
const CARA_M = Object.fromEntries(['dormida', 'risa', 'turbante', 'sonrisa'].map(t => [t, modelo('cvm_cara_' + t, () => hacerCara(t))]));
const DUENDES = [[-.9, 1.9, 9.8, .6], [-1.6, -1.9, 10.1, -.4], [-.2, 2.3, 7.4, 1.2], [-1.7, 1.6, 8.8, .9]];
const NINOS = [[3.3, .2, 0], [3.9, -.9, 1], [2.7, 1.5, 2], [3.6, 1.25, 3], [2.3, -.6, 4]].map(([x, y, k]) => ({ x, y, z: 1.2, yaw: .3 + k * .7, alto: .55, bulk: .9, piel: C.ninos, pelo: [40, 24, 20], pantalon: [[90, 200, 60], [220, 60, 60], [250, 220, 80]][k % 3], ropa: { tipo: 'chaqueta', c1: [[220, 220, 60], [60, 160, 90], [200, 80, 60], [240, 240, 230]][k % 4] }, gesto: k % 2 ? 'saludar' : 'bailar', ph: k * 3, vel: 0 }));

/* ---------- la calle: adoquín rosado, edificios de tres pisos, vallas ---------- */
const CALLE = 3.3, FACHADA = -5.8;
function groundColor(x, y, ix, iy, i) {
  const u = (x - y) / R2, v = (x + y) / R2;
  const edge = Math.max(Math.abs(u) / 6.6, Math.abs(v + .3) / 9.4) + (noise(x * 1.1, y * 1.1) - .5) * .1;
  if (edge > 1.02) return 0;
  if (edge > .92 && hash(ix, iy) < (edge - .92) / .1) return 0;
  const fine = hash(ix, iy);
  if (y > FACHADA && Math.abs(y) < CALLE) {
    kinds[i] = 1;
    if (fine > .992) return rgb(...[[230, 60, 120], [250, 200, 50], [60, 160, 220], [250, 250, 250]][(fine * 997 | 0) % 4]); // papelitos
    const talco = noise(x * .6 + 3, y * 1.2) + (noise(x * 3, y * 3) - .5) * .4;
    if (talco > .74) return rampOf([236, 234, 230])[clamp(Math.floor(2.8 + (bayerAt(ix, iy) - .5) * .9), 2, 4)];
    if (talco > .66 && bayerAt(ix, iy) < (talco - .66) / .08) return rampOf([226, 222, 218])[3];
    // adoquín en espina de pescado, rosado y gris como la calle de la foto
    const bx = Math.floor(x / .42 + (Math.floor(y / .22) % 2) * .5), by = Math.floor(y / .22);
    const junta = (x / .42 + (by % 2) * .5) % 1 < .12 || (y / .22) % 1 < .14;
    const tono = hash(bx, by) < .35 ? [176, 150, 146] : hash(bx, by) < .6 ? [160, 148, 150] : [190, 164, 156];
    return rampOf(tono)[clamp(Math.floor(2.5 - (junta ? .9 : 0) + (bayerAt(ix, iy) - .5) * .5), 1, 3)];
  }
  if (Math.abs(y) < CALLE + .14) { kinds[i] = 1; return rgb(214, 210, 200); }
  if (y > FACHADA - .6) {
    kinds[i] = 2;
    const tile = (Math.floor(x / .7) + Math.floor(y / .7)) % 2 ? .3 : 0;
    return rampOf([176, 170, 160])[clamp(Math.floor(2.3 + tile + (fine - .5) * .4 + (bayerAt(ix, iy) - .5) * .5), 1, 3)];
  }
  return 0;
}
// edificios de tres pisos: primer piso con tienda y letrero, arriba ventanales y balcón con baranda
const FACHADA_M = (() => {
  const p = [], y = FACHADA;
  const muros = [[232, 228, 220], [214, 210, 204], [236, 230, 214], [200, 206, 210]];
  for (let k = 0, x = -7; x < 4; k++, x += 4.4) {
    const x1 = x + 4.3, muro = muros[k % 4], alto = 8.4 + (k % 2) * 1.2;
    p.push(caja(x, y - .5, 0, x1, y, alto, muro));
    p.push(caja(x + .3, y, .1, x1 - .3, y + .08, 2.4, [70, 76, 90])); // vitrina
    p.push(caja(x + .2, y, 2.4, x1 - .2, y + .25, 2.9, k % 2 ? [190, 40, 40] : [40, 70, 140])); // letrero
    p.push(caja(x + .6, y + .25, 2.5, x1 - .6, y + .27, 2.8, [246, 244, 236]));
    for (const z0 of [3.4, 6.0]) {
      p.push(caja(x + .4, y, z0, x1 - .4, y + .06, z0 + 1.8, [110, 140, 150])); // ventanal
      for (let b = x + .4; b < x1 - .3; b += 1.15) p.push(caja(b, y + .06, z0, b + .08, y + .1, z0 + 1.8, [80, 84, 90]));
      p.push(caja(x + .2, y, z0 - .2, x1 - .2, y + .7, z0, [180, 176, 170])); // losa del balcón
      p.push(caja(x + .2, y + .64, z0 + .9, x1 - .2, y + .7, z0 + 1.0, [60, 60, 66])); // baranda
      for (let b = x + .3; b < x1 - .2; b += .3) p.push(caja(b, y + .65, z0, b + .04, y + .69, z0 + .9, [60, 60, 66]));
    }
    p.push(caja(x - .05, y - .5, alto, x1 + .05, y + .2, alto + .2, osc(muro, .8)));
  }
  return unir(...p);
})();
// cables de la luz cruzando arriba (los que no dejaban pasar la cabeza en Barranquilla)
const CABLES = unir(...[-10, 6.5].map(x => tubo(curva([[x, FACHADA, 9.5], [x + .3, 0, 8.6], [x + .6, CALLE + 3, 9.2]], 10), Array(11).fill(.03), 3, [30, 30, 34])));
function valla(y, x0, x1) {
  const p = [];
  for (let x = x0; x < x1; x += 2.05) {
    const e = Math.min(x + 2, x1), g = [168, 172, 178];
    p.push(caja(x, y - .03, 1.05, e, y + .03, 1.12, g), caja(x, y - .03, .12, e, y + .03, .18, g));
    for (let q = x + .1; q < e; q += .2) p.push(tubo([[q, y, .18], [q, y, 1.05]], [.018, .018], 4, g));
    for (const q of [x + .1, e - .1]) p.push(caja(q - .05, y - .25, 0, q + .05, y + .25, .05, [120, 124, 130]));
  }
  return unir(...p);
}
const VALLAS = unir(valla(-CALLE - .3, -14, 14), valla(CALLE + .3, -14, 14));

// público detrás de las vallas y danzantes de chaleco fucsia y pantalón verde delante de la carroza
seed = 7 + (SCENE.semilla || 0);
const CERCA = multitud(rnd, 16, (i, r) => ({ x: -11 + i * 1.3 + (r() - .5) * .3, y: CALLE + .9 + r() * .35, yaw: -Math.PI / 2 + (r() - .5) * .6 }));
const LEJOS = multitud(rnd, 15, (i, r) => ({ x: -11 + i * 1.45 + (r() - .5) * .5, y: -CALLE - .9 - r() * .5, yaw: Math.PI / 2 + (r() - .5) * .6 }));
CERCA.forEach((o, i) => { if (i % 3 === 0) o.gesto = 'celular'; });
const enIsla = o => Math.abs((o.x - o.y) / R2) < 6.2 && Math.abs((o.x + o.y) / R2 + .3) < 9.0;
for (const L of [CERCA, LEJOS]) for (let i = L.length - 1; i >= 0; i--) if (!enIsla(L[i])) L.splice(i, 1);
const DANZANTES = [[7.2, 1.6], [8.4, -.6], [6.4, -1.9]].map(([x, y], k) => ({ x, y, yaw: (k - 1) * .6, alto: 1, bulk: 1, piel: PIELES[k + 1], pelo: [30, 24, 22], pantalon: [60, 160, 70], ropa: { tipo: 'chaqueta', c1: [226, 60, 170] }, cabeza: { tipo: 'gorra', c: [60, 160, 170] }, gesto: 'bailar', ph: k * 2.1, vel: 1.1 }));

function bake() {
  zb.fill(-1e9); pix.fill(FONDO);
  for (let iy = 0; iy < H; iy++) for (let ix = 0; ix < W; ix++) {
    const g = unproject(ix + .5, iy + .5), i = iy * W + ix, c = groundColor(g.x, g.y, ix, iy, i);
    if (!c) continue;
    pix[i] = c; ground[i] = 1; zb[i] = profSuelo(g.x, g.y);
  }
  groundZ.set(zb);
  dibujarMalla(FACHADA_M, null, { sombra: true });
  dibujarMalla(VALLAS, null, { sombra: true });
  bakeOcclusion(); staticShadow.set(shadowMask); applyShadows(groundZ);
  bakedPix.set(pix); bakedZ.set(zb);
}

/* ---------- animación ---------- */
const S_ = { t: 0 };
const VEL = .32, X0 = -1.2;
function draw() {
  const t = S_.t;
  pix.set(bakedPix); zb.set(bakedZ);
  const X = X0 + VEL * t, bob = Math.sin(t * 2.4) * .03;
  const lugar = V => V.map(p => [p[0] + X, p[1], p[2] + bob]);
  // la calavera se mece y mira hacia el público; la quijada abre al ritmo
  const giro = .5 + Math.sin(t * .8) * .1, abre = (Math.sin(t * Math.PI * BPS / 2) * .5 + .5) * .3;
  const cuello = [.4, 0, 7.6];
  const girar = V => V.map(p => { const q = v3.sub(p, cuello), c = Math.cos(giro), s = Math.sin(giro); return v3.add(cuello, [q[0] * c - q[1] * s, q[0] * s + q[1] * c, q[2]]); });
  const bajar = V => V.map(p => { const q = v3.sub(p, BISAGRA), c = Math.cos(abre), s = Math.sin(abre); return v3.add(BISAGRA, [q[0] * c - q[2] * s, q[1], q[0] * s + q[2] * c]); });
  // las llamas ondean: más arriba, más se mueven
  const ondear = V => V.map(p => { const h = Math.max(0, p[2] - H0[2] - .5); return [p[0] - h * h * .02 * (1 + Math.sin(t * 3 + p[1])), p[1] + Math.sin(t * 2.6 + p[2] * 1.3) * h * .06, p[2]]; });
  dibujarMalla(BASE, lugar(BASE.v), { sombra: true });
  dibujarMalla(CASITAS, lugar(CASITAS.v), { sombra: true });
  for (const c of CARAS) {
    const m = CARA_M[c.tipo], V = rotZ(rotX({ v: m.v, f: [] }, c.cab), c.yaw).v.map(p => [p[0] * c.r / 1.15 + c.x, p[1] * c.r / 1.15 + c.y, p[2] * c.r / 1.15 + c.z]);
    dibujarMalla(m, lugar(V), { sombra: true });
  }
  dibujarMalla(CUERPO, lugar(CUERPO.v), { sombra: true });
  dibujarMalla(BRAZOS, lugar(BRAZOS.v), { sombra: true });
  // manos: la derecha abre y cierra los dedos despacio
  for (const [M, h, k] of [[MANO_A, MANO_D, 1], [MANO_B, MANO_I, -1]]) {
    const vai = Math.sin(t * 1.3 + k) * .08;
    const V = rotZ(rotY({ v: M.v, f: [] }, h.cab + vai), h.yaw + vai).v.map(p => v3.add(p, h.pos));
    dibujarMalla(M, lugar(V), { sombra: true });
  }
  dibujarMalla(LLAMAS_M, lugar(girar(ondear(LLAMAS_M.v))), { sombra: true });
  dibujarMalla(CALAVERA, lugar(girar(CALAVERA.v)), { sombra: true });
  dibujarMalla(QUIJADA, lugar(girar(bajar(QUIJADA.v))), { sombra: true });
  // ojos morados que brillan
  for (const s of [-1, 1]) {
    const [e] = lugar(girar([v3.add(H0, [1.45, s * .6, .2])]));
    sphere(e[0] - .12, e[1], e[2], .5, [36, 18, 54], 'solid');
    sphere(e[0] + .08, e[1], e[2], .22, C.ojo, 'gloss');
    sphere(e[0] + .2, e[1], e[2] + .02, .11, [250, 220, 255], 'solid');
    sphere(e[0] + .26, e[1], e[2] + .02, .06, [40, 10, 50], 'solid');
  }
  for (const [x, y, z, yaw] of DUENDES) { const V = lugar(girar(colocar(DUENDE, x, y, z, yaw, 1))); dibujarMalla(DUENDE, V, { sombra: true }); }
  dibujarMalla(FRAILE, lugar(colocar(FRAILE, 3.0, .5, 1.2, .5, 1.25)), { sombra: true });
  for (const o of NINOS) persona({ ...o, x: o.x + X, z: o.z + bob }, 0);
  for (const o of LEJOS) persona(o, t);
  for (const o of DANZANTES) persona({ ...o, x: o.x + Math.sin(t * .9 + o.ph) * .3 }, t);
  for (const o of CERCA) persona(o, t);
  dibujarMalla(CABLES, null, { sombra: false });
  flushShadows(); applyShadows(bakedZ); shadeEdges();
  ctx.putImageData(image, 0, 0);
}
bake();
window.__escena = { step(dt) { S_.t += dt; draw(); }, ver(t) { S_.t = t; draw(); }, S: S_, EVENTOS, DUR, FPS_V, BPS, pix, W, H, paleta: C,
  mallas: { cvm_calavera: CALAVERA, cvm_quijada: QUIJADA, cvm_llamas: LLAMAS_M, cvm_cuerpo: CUERPO, cvm_brazos: BRAZOS, cvm_mano_abierta: MANO_A, cvm_mano_garra: MANO_B,
    cvm_fraile: FRAILE, cvm_duende: DUENDE, cvm_casitas: CASITAS, cvm_base: BASE, ...Object.fromEntries(Object.entries(CARA_M).map(([k, m]) => ['cvm_cara_' + k, m])) } };
