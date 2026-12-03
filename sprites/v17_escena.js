'use strict';
// @escena w=360 h=280 s=10 originY=22 shadowX=0.8
// Contra viento y marea, v17: desde cero y solo con las piezas del motor original de Pixel Plays (sphere, capsule, box, plot, figure).
// No usa ninguna imagen. La carroza se modela como se arma una de verdad: bolas y rollos de papel maché sobre una base de madera.
// Es 3D real: la calavera gira el cuello, los brazos se doblan en hombro y codo, y todo proyecta sombra larga.
const FPS_V = SCENE.fps || 30, DUR = SCENE.dur || 8, BPS = 2, EVENTOS = [];
const C = {
  calle: [170, 162, 172], anden: [206, 200, 190], casa1: [232, 226, 210], casa2: [226, 184, 96], teja: [170, 78, 56], madera: [104, 68, 46], vidrio: [52, 62, 96],
  base: [44, 62, 168], greca: [240, 160, 48], ola: [60, 130, 214], ola2: [120, 190, 236], rueda: [40, 36, 52],
  tunica: [40, 92, 190], capa: [186, 42, 54], craneo: [104, 156, 228], cuenca: [36, 22, 60], ojo: [250, 120, 170], diente: [244, 236, 208],
  cacho: [170, 104, 48], cacho2: [120, 70, 36], mano: [136, 108, 206], una: [250, 176, 40],
  piel1: [186, 112, 70], piel2: [160, 96, 78], piel3: [204, 136, 92], pelo: [36, 28, 30], turbante: [50, 150, 190], pintura: [70, 170, 220], camisa: [40, 150, 140], cuello: [236, 232, 220],
  duende: [70, 130, 60], hueso: [222, 214, 180], casita: [204, 70, 150], casitaTecho: [40, 150, 150], culebra: [236, 150, 40],
  plumas: [[240, 130, 30], [226, 50, 120], [250, 200, 50], [60, 120, 220], [70, 170, 80], [214, 50, 50], [150, 70, 200]],
  espuma: [250, 250, 246], poste: [92, 84, 96],
};
Object.assign(C, SCENE.paleta || {});
const GENTE_PAL = [
  { shirt: [176, 60, 54], stripe: [232, 226, 210], legs: [60, 66, 100], hair: [36, 28, 30], skin: [204, 150, 112], hat: [58, 48, 44] },
  { shirt: [232, 226, 210], stripe: [120, 86, 58], legs: [70, 60, 58], hair: [36, 28, 30], skin: [176, 122, 90] },
  { shirt: [60, 110, 150], stripe: [60, 110, 150], legs: [50, 50, 62], hair: [60, 44, 36], skin: [204, 150, 112], hat: [226, 214, 186] },
  { shirt: [226, 170, 60], stripe: [150, 60, 50], legs: [62, 74, 104], hair: [36, 28, 30], skin: [150, 100, 72] },
  { shirt: [150, 70, 120], stripe: [232, 226, 210], legs: [50, 50, 62], hair: [36, 28, 30], skin: [190, 138, 102], hat: [58, 48, 44] },
  { shirt: [70, 130, 110], stripe: [226, 214, 186], legs: [84, 64, 52], hair: [50, 40, 36], skin: [204, 150, 112] },
];
const DANZA_PAL = [
  { shirt: [226, 50, 130], stripe: [250, 200, 50], legs: [40, 130, 90], hair: [36, 28, 30], skin: [176, 122, 90], hat: [40, 130, 90] },
  { shirt: [250, 200, 50], stripe: [226, 50, 130], legs: [150, 60, 170], hair: [36, 28, 30], skin: [204, 150, 112], hat: [226, 50, 130] },
  { shirt: [60, 160, 200], stripe: [240, 130, 30], legs: [226, 50, 130], hair: [36, 28, 30], skin: [150, 100, 72], hat: [250, 200, 50] },
];
const FRAILE = { shirt: [122, 82, 50], stripe: [122, 82, 50], legs: [122, 82, 50], hair: [60, 40, 30], skin: [214, 160, 120] };

/* ---------- el suelo: un trozo de calle empedrada con su andén ---------- */
function groundColor(x, y, ix, iy) {
  const e = Math.pow(Math.pow(Math.abs(x) / 12.6, 6) + Math.pow(Math.abs(y + .7) / 6.5, 6), 1 / 6) + (noise(x * 1.3, y * 1.3) - .5) * .1;
  if (e > 1.02) return 0;
  if (e > .9 && hash(ix, iy) < (e - .9) / .12) return 0;
  if (y < -4.75) return rampOf(C.anden)[clamp(Math.floor(2.9 + (noise(x * 2, y * 2) - .5) * .6 + (bayerAt(ix, iy) - .5) * .5), 2, 4)];
  if (y < -4.55) return rampOf(C.anden)[1];
  const f = Math.floor(y / .6), q = (x + (f & 1) * .5) / 1, c = Math.floor(q);
  const junta = (y / .6 - f) < .13 || (q - c) < .08;
  return rampOf(C.calle)[clamp(Math.floor((junta ? 1.7 : 2.45 + hash(f * 3, c) * .8) + (bayerAt(ix, iy) - .5) * .4), 1, 3)];
}
const sp = (p, r, c, m) => sphere(p[0], p[1], p[2], r, c, m);
// pinta un rectángulo sobre una cara que mira a +y (para ventanas, puertas, greca)
function caraY(x0, x1, z0, z1, y, col) { for (let x = x0; x <= x1; x += .05) for (let z = z0; z <= z1; z += .05) plot(x, y + .02, z, col); }
function casa(x0, x1, alto, muro, seed) {
  const y0 = -6.9, y1 = -5.1, oscuro = rampOf(C.madera)[1], vid = rampOf(C.vidrio)[2], luz = rampOf(C.vidrio)[4];
  box(x0, y0, 0, x1, y1, alto, muro, seed);
  box(x0 - .15, y0 - .1, alto, x1 + .15, y1 + .25, alto + .22, C.teja, seed + 3);
  box(x0 - .05, y0 + .2, alto + .22, x1 + .05, y1 - .1, alto + .5, C.teja, seed + 5);
  const n = Math.max(2, Math.round((x1 - x0) / 1.7));
  for (let k = 0; k < n; k++) {
    const cx = x0 + (k + .5) * (x1 - x0) / n;
    if ((k + seed) % 3 === 0) caraY(cx - .32, cx + .32, 0, 1.55, y1, oscuro);                     // puerta
    else { caraY(cx - .34, cx + .34, .75, 1.6, y1, oscuro); caraY(cx - .26, cx + .26, .83, 1.52, y1, vid); caraY(cx - .26, cx - .08, 1.2, 1.52, y1, luz); }
    if (alto > 3) {                                                                               // segundo piso con balcón
      caraY(cx - .34, cx + .34, 2.05, 3.05, y1, oscuro); caraY(cx - .26, cx + .26, 2.1, 2.98, y1, vid); caraY(cx - .26, cx - .08, 2.6, 2.98, y1, luz);
      box(cx - .5, y1, 1.92, cx + .5, y1 + .3, 2.02, C.madera, seed);
      for (let b = -4; b <= 4; b++) for (let z = 2.02; z < 2.42; z += .05) plot(cx + b * .12, y1 + .3, z, oscuro);
      for (let x = cx - .5; x <= cx + .5; x += .05) plot(x, y1 + .3, 2.44, oscuro);
    }
  }
  for (let x = x0; x <= x1 + .6; x += .7) for (let z = .5; z <= alto + .2; z += .9) castShadow(x, y1 - .6, z, .8);
}
function bake() {
  zb.fill(-1e9); pix.fill(rgb(255, 255, 255));
  for (let iy = 0; iy < H; iy++) for (let ix = 0; ix < W; ix++) {
    const g = unproject(ix + .5, iy + .5), i = iy * W + ix, c = groundColor(g.x, g.y, ix, iy);
    if (!c) continue;
    pix[i] = c; ground[i] = 1; zb[i] = (g.x + g.y) / R2 * COS;
  }
  groundZ.set(zb);
  casa(-10.6, -6.2, 3.3, C.casa1, 1); casa(-6.0, -1.2, 4.1, C.casa2, 2); casa(-1.0, 3.0, 3.3, C.casa1, 4);
  // dos postes y el cable con banderines que cruza la calle
  for (const y of [-4.4, 4.7]) { capsule([9.6, y, 0], [9.6, y, 6.3], .13, .1, () => C.poste, 'solid'); for (let z = 0; z < 6.3; z += .5) castShadow(9.6, y, z, .14); }
  for (let u = 0; u <= 1; u += .004) {
    const y = -4.4 + 9.1 * u, z = 6.3 - Math.sin(u * Math.PI) * .7; plot(9.6, y, z, rgb(60, 54, 70));
    const k = Math.floor(u * 22); if (u * 22 - k < .5) for (let d = 0; d < .32 * (1 - (u * 22 - k) * 2); d += .05) plot(9.6, y, z - d, rampOf(C.plumas[k % 7])[3]);
  }
  bakeOcclusion(); staticShadow.set(shadowMask); applyShadows(groundZ);
  bakedPix.set(pix); bakedZ.set(zb);
}

/* ---------- la carroza ---------- */
const GRECA = ['XXXXXXX', 'X.....X', 'X.XXX.X', 'X.X.X.X', 'X.X...X', 'X.XXXXX', 'X......'];
// la carroza se modela en sus propias medidas y se agranda entera con KS (así se le sube o baja el tamaño sin tocar nada más)
let KFX = 0; const KS = 1.3;
const tK = p => [KFX + (p[0] - KFX) * KS, p[1] * KS, p[2] * KS];
const spK = (p, r, c, m) => { const q = tK(p); sphere(q[0], q[1], q[2], r * KS, c, m); };
const capK = (a, b, r0, r1, f, m) => capsule(tK(a), tK(b), r0 * KS, r1 * KS, f, m);
const boxK = (x0, y0, z0, x1, y1, z1, c, sd) => box(KFX + (x0 - KFX) * KS, y0 * KS, z0 * KS, KFX + (x1 - KFX) * KS, y1 * KS, z1 * KS, c, sd);
const plotK = (x, y, z, c) => plot(KFX + (x - KFX) * KS, y * KS, z * KS, c);
const shK = (x, y, z, r) => castShadow(KFX + (x - KFX) * KS, y * KS, z * KS, r * KS);
const figK = (px, py, yaw, pose, pal, add) => figure(KFX + (px - KFX) * KS, py * KS, yaw, { ...pose, z: pose.z * KS, scale: pose.scale * KS }, pal, add);
function carroza(fx, t) {
  KFX = fx;
  const sn = (v, f = 0) => Math.sin(t * v + f), bote = sn(9) > .3 ? .04 : 0;
  const P = (x, y, z) => [x + fx, y, z + bote];
  const abre = Math.sin(t * Math.PI * BPS / 2) * .5 + .5;
  // base de madera pintada, ruedas, greca en el costado y el sol en la proa
  boxK(fx - 4.8, -1.8, .4, fx + 4.8, 1.8, 1.5 + bote, C.base, 3);
  for (let k = 0; k < 4; k++) spK([fx - 3.6 + k * 2.4, 1.6, .36], .36, C.rueda, 'solid');
  const gr = rampOf(C.greca)[3];
  for (let m = 0; m < 5; m++) GRECA.forEach((fila, j) => [...fila].forEach((ch, i) => { if (ch === 'X') for (let a = 0; a < .12; a += .05) for (let b = 0; b < .12; b += .05) plotK(fx - 4.3 + m * 1.72 + i * .12 + a, 1.82, 1.35 - j * .12 - b + bote, gr); }));
  for (let y = -1.7; y <= 1.7; y += .05) for (let z = .5; z <= 1.42; z += .05) {
    const d = Math.hypot(y, z - .5), a = Math.atan2(z - .5, y);
    plotK(fx + 4.82, y, z + bote, d < .42 ? rampOf(C.una)[4] : d < .95 && Math.floor(a * 7 / Math.PI) % 2 === 0 ? rampOf(C.greca)[3] : z < .62 ? rampOf(C.duende)[2] : rampOf(C.base)[2]);
  }
  // olas de papel sobre el borde
  for (let x = -4.5; x <= 4.5; x += .62) spK(P(x, 1.5, 1.55 + sn(3, x) * .07), .36, Math.round(x / .62) % 2 ? C.ola : C.ola2);
  for (let y = -1.2; y <= 1.3; y += .62) spK(P(4.5, y, 1.55 + sn(3, y + 2) * .07), .36, Math.round(y / .62) % 2 ? C.ola2 : C.ola);

  // atrás: la casita con su culebra
  boxK(fx - 4.5, -.7, 1.5, fx - 3.5, .5, 2.9 + bote, C.casita, 9);
  boxK(fx - 4.6, -.8, 2.9 + bote, fx - 3.4, .6, 3.15 + bote, C.casitaTecho, 2);
  boxK(fx - 4.35, -.5, 3.15 + bote, fx - 3.65, .3, 3.6 + bote, C.casita, 4);
  boxK(fx - 4.45, -.6, 3.6 + bote, fx - 3.55, .4, 3.8 + bote, C.casitaTecho, 6);
  for (const z of [1.9, 2.4]) for (const y of [-.4, .1]) for (let a = 0; a < .22; a += .05) for (let b = 0; b < .26; b += .05) plotK(fx - 3.48, y + a, z + b + bote, rampOf(C.una)[4]);
  for (let k = 0; k < 9; k++) { const a = k / 8 * Math.PI; spK(P(-3.9 + Math.cos(a) * 1.0, 1.0 - Math.sin(a) * .1, 1.75 + Math.sin(a) * .25), .33, k % 2 ? C.culebra : C.greca); }
  // hojas detrás de las caras
  for (let k = 0; k < 5; k++) capK(P(-2.9 + k * .1, -.9 + k * .2, 3.6), P(-3.5 + k * .35, -1.2 + k * .25, 5.0 + (k % 2) * .4 + sn(2, k) * .06), .3, .05, () => C.duende);

  // las cuatro caras: bolas grandes con rasgos pegados
  const cara = (c, r, piel, yaw, mece, opt = {}) => {
    const cc = [c[0] + fx, c[1], c[2] + bote + mece], ca = Math.cos(yaw), sa = Math.sin(yaw);
    const L = (a, b, z) => [cc[0] + a * ca - b * sa, cc[1] + a * sa + b * ca, cc[2] + z];
    spK(cc, r, piel);
    if (opt.pelo) spK(L(-r * .45, 0, r * .38), r * .82, C.pelo, 'rough');
    spK(L(r * .98, 0, -r * .05), r * .2, piel);                                            // nariz
    for (const s of [-1, 1]) {
      if (opt.duerme) capK(L(r * .86, s * r * .5, r * .2), L(r * .9, s * r * .22, r * .16), .06, .06, () => C.pelo, 'solid');
      else { spK(L(r * .84, s * r * .36, r * .24), r * .13, C.cuello, 'solid'); spK(L(r * .93, s * r * .36, r * .24), r * .07, C.pelo, 'solid'); }
    }
    if (opt.rie) for (let k = -2; k <= 2; k++) spK(L(r * .88 - Math.abs(k) * .03, k * r * .13, -r * .42 + Math.abs(k) * .04), r * .09, C.diente, 'solid');
    else capK(L(r * .9, -r * .2, -r * .45), L(r * .9, r * .2, -r * .45), .06, .06, () => C.capa, 'solid');
    for (const [a, b, z] of opt.pintas || []) spK(L(r * a, r * b, r * z), r * .2, C.pintura);
    return L;
  };
  const yawC = .5;   // las caras miran un poco hacia la cámara
  // el hombre que ríe, con cuello blanco y camisa
  spK(P(-2.5, .3, 2.1), 1.15, C.camisa); spK(P(-2.1, .6, 2.75), .5, C.cuello);
  cara([-2.5, .2, 3.75], 1.05, C.piel1, yawC + sn(1.7) * .12, Math.abs(sn(3.4)) * .08, { pelo: true, rie: true });
  // la mujer del turbante, con plumas detrás
  for (let k = 0; k < 7; k++) capK(P(-1.3, -.6, 4.6), P(-1.9 + k * .22, -1.5 + k * .28, 6.3 + Math.sin(k * 1.3) * .4 + sn(2.2, k) * .08), .4, .08, () => C.plumas[(k + 1) % 7]);
  const Lm = cara([-1.1, -.2, 3.9], 1.05, C.piel2, yawC + sn(1.5, 2) * .12, Math.abs(sn(3, 1)) * .08, { rie: true, pintas: [[.7, .6, -.1], [.6, -.6, .3], [.8, .1, .55]] });
  for (let k = -3; k <= 3; k++) spK(Lm(-.15 + Math.abs(k) * -.05, k * .3, .72 - Math.abs(k) * .06), .5, k % 2 ? C.turbante : C.ola);
  // la que llora, con la mano en la mejilla
  cara([.1, .7, 2.9], .92, C.piel3, yawC + .2 + sn(1.2, 4) * .1, sn(1.2, 2) * .05, { duerme: true, pintas: [[.5, .7, .2], [.75, -.5, -.3]] });
  capK(P(-.9, 1.5, 2.0), P(-.1, 1.55, 3.0), .28, .22, () => C.piel2); for (let k = 0; k < 4; k++) capK(P(-.1, 1.55, 3.0), P(.05 + k * .12, 1.45 - k * .05, 3.55), .09, .05, () => C.piel2);
  spK(P(.9, .95, 2.75), .08, C.ola2, 'solid'); spK(P(.92, .95, 2.5), .07, C.ola2, 'solid');
  // la máscara dormida, pintada de colores
  cara([.5, 1.25, 1.95], .78, C.piel3, yawC + .5, sn(1.4, 3) * .04, { duerme: true, pintas: [[.6, .5, .3], [.7, -.5, .1], [.3, .8, -.3]] });
  spK(P(.6, 1.6, 2.3), .2, C.plumas[1]); spK(P(.2, 1.75, 1.7), .2, C.plumas[2]);
  // los brazos de la mujer, apoyados sobre las olas
  capK(P(-2.9, 1.45, 1.9), P(-1.2, 1.7, 1.95), .3, .26, () => C.piel1); for (let k = 0; k < 4; k++) capK(P(-1.2, 1.7, 1.95), P(-.75, 1.6 + k * .1, 1.9 - k * .04), .09, .05, () => C.piel1);

  // la muerte: túnica azul, capa roja sobre los hombros
  capK(P(2.0, 0, 1.6), P(2.1, 0, 5.0), 1.55, 1.05, () => C.tunica);
  for (let k = 0; k < 7; k++) capK(P(3.1, -1.1 + k * .37, 1.6), P(2.75, -.8 + k * .27, 4.4), .2, .16, z => (k % 2 ? C.tunica : C.base));   // pliegues
  capK(P(1.8, -1.3, 5.0), P(1.8, 1.3, 5.0), .8, .8, () => C.capa);
  capK(P(1.5, 1.35, 4.9), P(1.1 + sn(2.4) * .08, 1.45, 1.9), .6, .68, () => C.capa); capK(P(1.2, -1.2, 4.9), P(.9, -1.5, 2.2), .7, .9, () => C.capa);
  for (let k = 0; k < 5; k++) spK(P(1.5 + k * .03, 1.6 + k * .1 + sn(2.4, k) * .05, 4.3 - k * .55), .17, C.una);                                   // ribete dorado
  // la cabeza: todo esto gira con el cuello
  const g = .45 + clamp(Math.sin(t * .85) * 1.7, -1, 1) * .6, cab = sn(1.7) * .08, cg = Math.cos(g), sg = Math.sin(g);
  const hp = (a, b, c) => [fx + 2.45 + a * cg - b * sg, a * sg + b * cg, 6.35 + c + bote + cab];
  capK(P(2.2, 0, 5.2), hp(0, 0, -.5), .5, .55, () => C.craneo);
  // plumas de la cresta, en abanico y con punta
  for (let k = 0; k < 9; k++) {
    const a = (k - 4) / 4, alto = 3.1 - Math.abs(a) * .9 + (k % 3) * .25, m = sn(2.2, k * .9) * .12;
    const pts = [hp(-.3, a * .55, .7), hp(-.75 + m, a * 1.25, .7 + alto * .5), hp(-.5 + m * 2 + Math.abs(a) * .2, a * 1.75 + a * m, .7 + alto)];
    capK(pts[0], pts[1], .5, .4, () => C.plumas[k % 7]); capK(pts[1], pts[2], .4, .08, () => C.plumas[k % 7]);
  }
  for (let k = 0; k < 6; k++) { const a = (k - 2.5) / 2.5; capK(hp(-.05, a * .5, .75), hp(.2 + sn(2.2, k) * .08, a * 1.2, 2.0 + (k % 2) * .5), .36, .07, () => C.plumas[(k + 3) % 7]); }
  spK(hp(0, 0, 0), 1.05, C.craneo);
  spK(hp(.3, 0, -.75 - abre * .16), .68, C.craneo);                                         // quijada
  for (const s of [-1, 1]) {
    spK(hp(.84, s * .44, .18), .34, C.cuenca, 'solid'); spK(hp(1.1, s * .44, .18), .13, C.ojo, 'solid');
    // cachos: rollos en bandas, curvados hacia arriba y terminados en punta
    const cur = [[-.1, s * .85, .55], [-.3, s * 1.6, .95], [-.35, s * 2.25, 1.7], [-.15, s * 2.3, 2.6], [.15, s * 1.85, 3.1]].map(q => hp(q[0], q[1], q[2]));
    const rad = [.46, .4, .32, .22, .06];
    for (let k = 0; k < 4; k++) capK(cur[k], cur[k + 1], rad[k], rad[k + 1], z => (Math.floor(z * 3.2) % 2 ? C.cacho : C.cacho2));
  }
  spK(hp(1.0, -.09, -.2), .11, C.cuenca, 'solid'); spK(hp(1.0, .09, -.2), .11, C.cuenca, 'solid'); spK(hp(.78, -.62, -.3), .3, C.craneo); spK(hp(.78, .62, -.3), .3, C.craneo);
  spK(hp(.78, 0, -.72 - abre * .08), .42, C.cuenca, 'solid');                               // la boca abierta
  for (let k = -3; k <= 3; k++) { spK(hp(1.0 - Math.abs(k) * .05, k * .16, -.5), .13, C.diente, 'solid'); spK(hp(.98 - Math.abs(k) * .05, k * .15, -1.0 - abre * .16), .12, C.diente, 'solid'); }
  // los duendes verdes, uno a cada lado
  for (const s of [-1, 1]) { const b = sn(2.6, s) * .1; spK(P(1.9, s * 1.55, 5.9 + b), .48, C.duende); spK(P(2.05, s * 1.6, 6.45 + b), .36, C.duende); spK(P(2.3, s * 1.62, 6.42 + b), .2, C.hueso, 'solid'); capK(P(2.1, s * 1.7, 5.9 + b), P(2.6, s * 1.9, 5.5 + b), .14, .1, () => C.duende); }
  // brazos: hombro, codo, muñeca; la mano abre los dedos
  const brazo = (s, fase, alza) => {
    const a = sn(1.25, fase) * .5, hom = P(2.3, s * 1.25, 4.85), codo = P(3.5, s * 1.9, 4.5 + alza * .2 + a * .4), mun = P(4.75, s * 2.3, 4.3 + alza + a * .9);
    capK(hom, codo, .6, .55, () => C.tunica); capK(codo, mun, .5, .7, () => C.tunica);
    const pal = [mun[0] + .45, mun[1] + s * .1, mun[2] + .05]; spK(pal, .46, C.mano);
    for (let k = 0; k < 5; k++) {
      const ab = (k - 2) * .34 + sn(2.5, k + fase) * .1, cierra = sn(2.1, fase) * .3;
      const p1 = [pal[0] + .55, pal[1] + s * .1 + Math.sin(ab) * .55, pal[2] + Math.cos(ab) * .5 * (k === 0 ? .2 : 1) - .1];
      const p2 = [p1[0] + .5 - cierra * .2, p1[1] + Math.sin(ab) * .4, p1[2] + Math.cos(ab) * .35 - cierra * .5];
      capK(pal, p1, .17, .13, () => C.mano); capK(p1, p2, .13, .07, () => C.mano); spK(p2, .1, C.una, 'solid');
    }
    for (let k = 0; k <= 5; k++) shK(lerp(hom[0], mun[0] + 1.2, k / 5), lerp(hom[1], mun[1], k / 5), lerp(hom[2], mun[2], k / 5), .6);
  };
  brazo(-1, 0, .5); brazo(1, 1.6, -.7);
  // en la proa van el fraile y dos niños, saludando
  figK(fx + 4.0, -.9, .3, { z: 1.5 + bote, scale: .5, armR: 2.6 + sn(6) * .3, armL: .2 }, FRAILE, dynamicAdd);
  figK(fx + 4.1, .2, .5, { z: 1.5 + bote + (sn(5) > .2 ? .1 : 0), scale: .42, armR: 2.7 + sn(7, 1) * .3, armL: 2.5 + sn(7, 2) * .3 }, GENTE_PAL[3], dynamicAdd);
  figK(fx + 3.6, .95, .6, { z: 1.5 + bote + (sn(5, 2) > .2 ? .1 : 0), scale: .42, armR: 2.6 + sn(8) * .3, armL: .3 }, GENTE_PAL[5], dynamicAdd);
  // sombras: la base y los volúmenes grandes
  for (let x = -4.4; x <= 4.4; x += .8) for (const y of [-1, 1]) shK(fx + x, y, 1.5, 1.15);
  for (const [x, y, z, r] of [[2, 0, 3, 1.5], [2.1, 0, 4.6, 1.3], [2.45, 0, 6.35, 1.2], [2.3, 0, 8, 1.6], [2.2, 0, 9.3, .9], [-2.5, .2, 3.6, 1.2], [-1.1, -.2, 4, 1.2], [-1.4, -1, 5.8, .8], [.1, .7, 2.9, .9], [-4, 0, 2.8, .8]]) shK(fx + x, y, z, r);
  for (const s of [-1, 1]) shK(fx + 2.3, s * 2.2, 8.4, .5);
}

/* ---------- el público y los danzantes ---------- */
const FILA = []; for (let k = 0; k < 11; k++) FILA.push({ x: -9.6 + k * 1.72 + hash(k, 2) * .4, y: 4.5 + hash(k, 3) * .5, k });
const LEJOS = [{ x: 4.6, y: -4.1, k: 20 }, { x: 5.9, y: -4.0, k: 21 }, { x: 7.1, y: -4.15, k: 22 }];
function gente(t, fx) {
  for (const o of [...LEJOS, ...FILA]) {
    const cerca = clamp(1 - Math.abs(o.x - fx - 1) / 7, 0, 1), animo = Math.sin(t * (1.3 + hash(o.k, 4)) + o.k * 2.1) * .5 + .5;
    const alza = animo < cerca * .75, tira = hash(o.k, 20 + Math.floor(t / 2.4 + hash(o.k, 7))) < .28 && ((t / 2.4 + hash(o.k, 7)) % 1) < .5;
    const yaw = o.y > 0 ? -Math.PI / 2 : Math.PI / 2, pal = GENTE_PAL[o.k % GENTE_PAL.length], brinca = alza && Math.sin(t * 8 + o.k) > 0 ? .08 : 0;
    const mano = figure(o.x, o.y, yaw, { z: brinca, scale: .8, armR: alza || tira ? 2.7 + Math.sin(t * 7 + o.k) * .3 : .1, armL: alza ? 2.6 + Math.cos(t * 7 + o.k) * .3 : .12 }, pal, dynamicAdd);
    if (pal.hat) { sphere(o.x, o.y, 2.2 + brinca, .2, pal.hat, 'solid'); capsule([o.x - .3, o.y, 2.1 + brinca], [o.x + .3, o.y, 2.1 + brinca], .1, .1, () => pal.hat, 'solid'); }
    if (tira) {   // carioca: el tarro en la mano y la espuma en arco hacia la carroza
      sphere(mano[0], mano[1], mano[2] + .15, .12, C.capa, 'solid');
      const dir = o.y > 0 ? -1 : 1;
      for (let n = 0; n < 16; n++) { const e = ((t * 1.6 + n / 16 + o.k * .37) % 1), q = hash(o.k * 7 + n, Math.floor(t * 1.6 + n / 16)) - .5;
        plot(mano[0] + q * .8 * e + (fx + 1 - o.x) * .12 * e, mano[1] + dir * 3.2 * e, mano[2] + .3 + 2.6 * e - 3.4 * e * e + q * .4 * e, rgb(...(n % 3 ? C.espuma : [232, 222, 196]))); }
    }
  }
  DANZA_PAL.forEach((pal, k) => {
    const x = fx + 7.6 + k * 1.2, y = [-1.3, .7, -.3][k], gol = Math.sin(t * Math.PI * BPS + k * 2);
    figure(x, y, .2 + gol * .5, { z: gol > .4 ? .12 : 0, scale: .85, lean: gol * .22, stance: .32, armR: 2.2 + gol * .7, armL: 1.2 - gol * .7 }, pal, dynamicAdd);
    sphere(x, y, 2.35, .22, pal.hat, 'solid');
  });
}

const S_ = { t: 0 };
function draw() {
  const t = S_.t, fx = -5.4 + t * .5;
  pix.set(bakedPix); zb.set(bakedZ);
  carroza(fx, t); gente(t, fx);
  flushShadows(); applyShadows(bakedZ); shadeEdges();
  ctx.putImageData(image, 0, 0);
}
bake(); draw();
window.__escena = { step(dt) { S_.t += dt; draw(); }, ver(t) { S_.t = t; draw(); }, S: S_, EVENTOS, DUR, FPS_V, BPS, pix, W, H, paleta: C, mallas: {} };
