'use strict';
// @escena w=360 h=640 s=28 originY=110 shadowX=.9
// Piloto: la carroza del jaguar (Carnaval de Negros y Blancos, Pasto, 2026) pasando por una calle de Pasto.
// Modelada en low-poly por código a partir de la foto de referencia del usuario:
// cabeza magenta con melena de llamas (rojo, naranja, amarillo, verde, morado, azul), ojos azules, cejas verdes,
// fauces abiertas con colmillos y una cara humana gritando adentro, manos moradas con garras blancas,
// pecho azul con tela amarilla, alas arcoíris, caballos cafés con jinete de sombrero, y "2026" en la base.
// Calle: casas blancas de dos pisos con balcón de madera, vallas metálicas, gente en sillas plásticas.
const FPS_V = SCENE.fps || 30, DUR = SCENE.dur || 6, BPS = 2, EVENTOS = [];
let seed = 2026;
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

const C = {
  mag: [224, 58, 138], magOsc: [168, 36, 104], rosa: [248, 126, 170], nariz: [44, 30, 64], ojo: [70, 150, 255], ceja: [150, 214, 60],
  hueso: [248, 242, 226], boca: [110, 18, 40], humano: [176, 112, 70], pecho: [64, 70, 186], tela: [244, 204, 56], brazo: [132, 52, 164],
  mano: [202, 72, 172], base: [64, 58, 48], hoja: [56, 112, 62], panel: [176, 156, 226], naranja: [250, 118, 30], cafe: [132, 76, 44],
  crin: [52, 32, 24], blanco: [238, 234, 224], vestido: [232, 104, 150],
};
Object.assign(C, SCENE.paleta || {}); // colores cambiados desde el editor
const MELENA = [[236, 40, 60], [250, 92, 40], [250, 150, 30], [250, 206, 48], [110, 196, 70], [60, 150, 90], [150, 60, 176], [70, 92, 206], [236, 40, 120]];

/* ---------- la carroza, en coordenadas propias: +x hacia adelante, z hacia arriba ---------- */
const H0 = [-.3, 0, 7.4]; // centro de la cabeza
const elipsoide = (r, h, col, n = 10, sx = 1, sy = 1, mode) => torno(
  [[0, -h], [r * .5, -h * .87], [r * .87, -h * .5], [r, 0], [r * .87, h * .5], [r * .5, h * .87], [0, h]], n, col, { sx, sy, mode });
const en = (m, d) => mover(m, p => [p[0] + d[0], p[1] + d[1], p[2] + d[2]]);
const rotZ = (m, a) => mover(m, p => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a), p[2]]);
const rotY = (m, a) => mover(m, p => [p[0] * Math.cos(a) + p[2] * Math.sin(a), p[1], -p[0] * Math.sin(a) + p[2] * Math.cos(a)]);

// cabeza: cráneo ancho, hocico, nariz oscura ancha, cejas verdes, colmillos, y la boca muy abierta con la cara humana
function hacerCabeza() {
  const p = [];
  p.push(en(elipsoide(1.75, 1.75, C.mag, 12, 1.0, 1.22), H0));
  p.push(en(elipsoide(1.0, .62, C.rosa, 10, .85, 1.25), v3.add(H0, [1.3, 0, .05])));
  // nariz: triángulo ancho y oscuro, como la de un felino
  p.push(lamina([[-.55, .12], [.55, .12], [.3, -.12], [0, -.42], [-.3, -.12]], .3, v3.add(H0, [2.08, 0, .42]), [0, -1, 0], v3.norm([.35, 0, 1]), C.nariz));
  p.push(lamina([[-.08, 0], [.08, 0], [.06, -.5], [-.06, -.5]], .1, v3.add(H0, [2.12, 0, .05]), [0, -1, 0], [0, 0, 1], C.magOsc)); // surco bajo la nariz
  for (const s of [-1, 1]) {
    // pliegues de la frente, hacia la nariz
    p.push(lamina([[0, 0], [.95, .22], [.9, .4], [0, .2]], .14, v3.add(H0, [1.15, s * .12, 1.05]), v3.norm([.45, s * .9, -.3]), [0, 0, 1], C.magOsc));
    // ceja verde gruesa, enojada: baja hacia el centro
    p.push(lamina([[0, 0], [1.05, -.36], [1.05, -.1], [0, .26]], .18, v3.add(H0, [1.5, s * .22, .86]), v3.norm([-.18, s, 0]), [0, 0, 1], C.ceja));
    p.push(en(elipsoide(.6, .5, C.mag, 8), v3.add(H0, [1.05, s * 1.0, -.4]))); // cachete
    // bigote: tres rayas rosadas finas a cada lado del hocico
    for (const k of [0, 1, 2]) p.push(tubo([v3.add(H0, [1.9, s * .7, -.05 - k * .14]), v3.add(H0, [1.7, s * 1.55, .1 - k * .3])], [.035, .01], 3, C.hueso));
  }
  // boca muy abierta: hueco oscuro grande y, adentro, la cara humana que grita
  const boca = v3.add(H0, [1.7, 0, -1.35]);
  p.push(lamina(Array.from({ length: 14 }, (_, k) => { const a = k / 14 * 6.283; return [Math.cos(a) * 1.05, Math.sin(a) * .8]; }), .1, boca, [0, -1, 0], [0, 0, 1], C.boca));
  p.push(en(elipsoide(.66, .72, C.humano, 10, .6, 1), v3.add(boca, [.05, 0, 0])));
  p.push(en(elipsoide(.3, .3, [40, 26, 22], 8, .6, 1.4), v3.add(boca, [-.05, 0, .55]))); // pelo
  p.push(lamina([[-.26, 0], [.26, 0], [.2, -.34], [0, -.4], [-.2, -.34]], .06, v3.add(boca, [.45, 0, -.08]), [0, -1, 0], [0, 0, 1], [64, 10, 22])); // boca que grita
  p.push(lamina([[-.22, 0], [.22, 0], [.22, -.07], [-.22, -.07]], .07, v3.add(boca, [.47, 0, -.08]), [0, -1, 0], [0, 0, 1], C.hueso)); // dientes
  for (const s of [-1, 1]) {
    p.push(lamina([[0, 0], [.26, .09], [.26, .14], [0, .06]], .06, v3.add(boca, [.42, s * .08, .3]), [0, -s, 0], [0, 0, 1], [34, 20, 18])); // cejas fruncidas
    p.push(en(elipsoide(.07, .05, [30, 20, 20], 6), v3.add(boca, [.42, s * .2, .16]))); // ojos apretados
  }
  // colmillos de arriba: cuatro grandes que cuelgan del labio
  for (const [y, l] of [[-.78, .95], [-.34, .55], [.34, .55], [.78, .95]]) p.push(cono(v3.add(H0, [1.95 - Math.abs(y) * .3, y, -.55]), v3.add(H0, [2.1 - Math.abs(y) * .3, y * 1.04, -.55 - l]), .17, 6, C.hueso));
  return unir(...p);
}
// mandíbula de abajo: labio rosado en U con dientitos; gira en la bisagra
const BISAGRA = v3.add(H0, [.5, 0, -1.0]);
function hacerMandibula() {
  const p = [];
  const u = curva([[1.0, -1.15, -2.0], [1.95, -.75, -2.25], [2.3, 0, -2.32], [1.95, .75, -2.25], [1.0, 1.15, -2.0]].map(q => v3.add(H0, q)), 18);
  p.push(tubo(u, u.map(() => .26), 7, C.rosa, { tapar: [true, true] }));
  p.push(en(elipsoide(.95, .42, C.mag, 10, 1, 1.25), v3.add(H0, [1.35, 0, -2.45])));
  for (let k = 2; k < u.length - 2; k += 2) p.push(cono(u[k], v3.add(u[k], [.05, 0, .42]), .1, 5, C.hueso));
  return unir(...p);
}
// melena de llamas: lenguas anchas y onduladas en tres capas, como un halo alrededor de la cara
function hacerMelena() {
  const p = [], ctr = v3.add(H0, [-.3, 0, .1]);
  const capa = (n, r0, largo, x0, gruesa, desde, hasta, col0) => {
    for (let k = 0; k < n; k++) {
      const a = desde + (hasta - desde) * k / (n - 1) + (hash(k, r0 * 7) - .5) * .1;
      const dir = [0, Math.cos(a), Math.sin(a)], lado = [0, -Math.sin(a), Math.cos(a)];
      const base = v3.add(ctr, [x0, dir[1] * r0 * 1.18, dir[2] * r0]);
      const L = largo * (.8 + hash(k, 3 + r0) * .4), ola = (hash(k, 9) < .5 ? -1 : 1) * .45;
      const camino = curva([base,
        v3.add(base, v3.add([-.25, 0, 0], v3.add(v3.mul(dir, L * .4), v3.mul(lado, ola * .5)))),
        v3.add(base, v3.add([-.45, 0, .1], v3.add(v3.mul(dir, L * .75), v3.mul(lado, -ola * .3)))),
        v3.add(base, v3.add([-.6, 0, .2], v3.add(v3.mul(dir, L), v3.mul(lado, ola))))], 9);
      const ci = (col0 + Math.floor((Math.PI + .7 - a) / (Math.PI + 1.4) * MELENA.length) + (k % 2) + MELENA.length * 2) % MELENA.length;
      const punta = MELENA[(ci + 1) % MELENA.length];
      p.push(tubo(camino, camino.map((_, i) => gruesa * Math.pow(1 - i / (camino.length - 1), .8)), 6, i => i >= 6 ? punta : MELENA[ci], { aplanar: .45 }));
    }
  };
  capa(19, 1.55, 2.0, -.55, .72, -.7, Math.PI + .7, 0);
  capa(15, 1.6, 1.55, -.2, .5, -.6, Math.PI + .6, 3);
  capa(13, 1.65, 1.05, .15, .38, -.45, Math.PI + .45, 6);
  return unir(...p);
}
// cuerpo: pecho azul con tela amarilla, brazos morados, manos con garras, alas arcoíris
function hacerCuerpo() {
  const p = [];
  p.push(en(elipsoide(1.55, 1.7, C.pecho, 12, .85, 1.25), [-.7, 0, 4.4]));
  p.push(lamina([[-.9, 0], [.9, 0], [.6, -.9], [0, -1.25], [-.6, -.9]], .1, [.75, 0, 4.1], [0, -1, 0], v3.norm([.3, 0, 1]), C.tela));
  for (const s of [-1, 1]) {
    const brazo = curva([[-.6, s * 1.7, 5.2], [.2, s * 2.25, 4.0], [1.5, s * 1.95, 2.9]], 8);
    p.push(tubo(brazo, brazo.map((_, i) => .55 - i * .025), 8, C.brazo));
    p.push(en(elipsoide(.62, .5, C.mano, 9, 1.3, 1.05), [1.95, s * 1.9, 2.75]));
    for (const d of [-.36, -.12, .12, .36]) {
      const dedo = curva([[2.4, s * 1.9 + d, 2.85], [2.95, s * 1.9 + d * 1.15, 2.8], [3.25, s * 1.9 + d * 1.25, 2.35]], 7);
      p.push(tubo(dedo, dedo.map((_, i) => .17 * (1 - i / 7)), 5, i => i >= 4 ? C.hueso : C.mano));
    }
    // ala: plumas largas en abanico, de rojo a azul
    const hombro = [-1.6, s * 1.8, 5.6];
    ['#e8303c', '#f6782a', '#f8cc30', '#70c446', '#3c9ad8', '#7a4ab8'].forEach((hex, k) => {
      const col = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
      const a = .35 + k * .2, dir = v3.norm([-Math.sin(a) * .5, s * Math.cos(a) * .55, Math.sin(a) + .4]);
      const lado = v3.norm(v3.cross(dir, [1, 0, 0]));
      p.push(lamina([[0, -.18], [3.2 - k * .2, -.25], [3.7 - k * .22, 0], [3.2 - k * .2, .25], [0, .18]], .08, hombro, dir, lado, col));
    });
  }
  return unir(...p);
}
// base: plataforma con follaje, panel lila al frente y "2026" en naranja
function hacerBase() {
  const p = [];
  p.push(caja(-3.6, -2.3, .3, 3.2, 2.3, 1.25, C.base));
  p.push(caja(3.2, -2.1, .35, 3.32, 2.1, 1.15, C.panel));
  p.push(texto3d('2026', .17, .12, [3.4, .95, .45], [0, -1, 0], [0, 0, 1], C.naranja));
  return unir(...p);
}
const FOLLAJE = Array.from({ length: 70 }, (_, k) => {
  const borde = hash(k, 1) < .5;
  const x = -3.4 + hash(k, 2) * 6.4, y = borde ? (hash(k, 3) < .5 ? -2.15 : 2.15) : (hash(k, 3) - .5) * 4.2;
  return [x, y, 1.25 + hash(k, 4) * .3, .2 + hash(k, 5) * .18, hash(k, 6) < .1 ? [240, 220, 80] : hash(k, 6) < .18 ? [236, 90, 120] : C.hoja];
});
// caballo de la carroza (escultura): cuerpo, cuello, cabeza, patas, crin y cola
function hacerCaballo(col, crin) {
  const p = [];
  const cuerpo = curva([[-.9, 0, 1.3], [0, 0, 1.38], [.75, 0, 1.55]], 6);
  p.push(tubo(cuerpo, [.38, .44, .46, .46, .44, .4, .36], 8, col, { tapar: [true, true] }));
  const cuello = curva([[.65, 0, 1.6], [1.0, 0, 2.15], [1.12, 0, 2.5]], 5);
  p.push(tubo(cuello, cuello.map((_, i) => .32 - i * .02), 7, col, { tapar: [false, true] }));
  const cara = curva([[1.08, 0, 2.6], [1.45, 0, 2.4], [1.72, 0, 2.05]], 5);
  p.push(tubo(cara, [.22, .21, .19, .16, .14, .12], 7, col, { tapar: [true, true] }));
  for (const s of [-1, 1]) p.push(cono([1.05, s * .1, 2.72], [1.0, s * .14, 3.0], .07, 4, col));
  p.push(tubo(curva([[.55, 0, 1.95], [.9, 0, 2.5], [1.08, 0, 2.85]], 6), [.12, .14, .14, .13, .1, .06, 0], 4, crin, { aplanar: .5 }));
  p.push(tubo(curva([[-.95, 0, 1.45], [-1.3, 0, 1.1], [-1.35, 0, .6]], 6), [.12, .14, .13, .11, .08, .05, 0], 5, crin));
  // de manos: las de adelante levantadas y dobladas, las de atrás firmes
  for (const s of [-1, 1]) {
    p.push(tubo([[-.7, s * .22, 1.2], [-.75, s * .22, .6], [-.7, s * .22, .05]], [.15, .11, .1], 5, col));
    p.push(tubo([[.6, s * .22, 1.3], [.95, s * .22, 1.1], [.85, s * .22, .7]], [.14, .11, .09], 5, col));
    p.push(caja(-.8, s * .22 - .08, 0, -.6, s * .22 + .08, .12, crin));
  }
  return unir(...p);
}

// cada parte se puede reemplazar por un .obj editado en Blender (carpeta modelos/, mismo nombre)
const CABEZA = modelo('jaguar_cabeza', hacerCabeza), MANDIBULA = modelo('jaguar_mandibula', hacerMandibula), MELENA_M = modelo('jaguar_melena', hacerMelena);
const CUERPO = modelo('jaguar_cuerpo', hacerCuerpo), BASE = modelo('jaguar_base', hacerBase);
const CABALLO = modelo('caballo_cafe', () => hacerCaballo(C.cafe, C.crin)), CABALLO_B = modelo('caballo_blanco', () => hacerCaballo(C.blanco, [200, 196, 190]));

/* ---------- la calle ---------- */
const CALLE = 3.0, ANDEN = 4.4, FACHADA = -5.4;
function groundColor(x, y, ix, iy, i) {
  const u = (x - y) / R2, v = (x + y) / R2;
  const edge = Math.max(Math.abs(u) / 6.4, Math.abs(v + .3) / 8.2) + (noise(x * 1.1, y * 1.1) - .5) * .1;
  if (edge > 1.02) return 0;
  if (edge > .92 && hash(ix, iy) < (edge - .92) / .1) return 0;
  const fine = hash(ix, iy);
  if (y > FACHADA && Math.abs(y) < CALLE) {
    kinds[i] = 1;
    // asfalto mojado con manchas de talco y espuma, y papelitos
    if (fine > .993) return rgb(...[[230, 60, 120], [250, 200, 50], [60, 160, 220], [250, 250, 250]][(fine * 997 | 0) % 4]);
    const talco = noise(x * .7 + 3, y * 1.3) + (noise(x * 3, y * 3) - .5) * .4;
    if (talco > .78) return rampOf([232, 230, 226])[clamp(Math.floor(2.8 + (bayerAt(ix, iy) - .5) * .9), 2, 4)];
    if (talco > .7 && bayerAt(ix, iy) < (talco - .7) / .08) return rampOf([222, 220, 216])[3];
    const charco = noise(x * .5 - 7, y * .9) > .7;
    return rampOf(charco ? [112, 116, 128] : [134, 132, 136])[clamp(Math.floor(2.4 + (noise(x * 2.2, y * 2.2) - .5) * .7 + (bayerAt(ix, iy) - .5) * .6), 1, 3)];
  }
  if (Math.abs(y) < CALLE + .14) { kinds[i] = 1; return rgb(214, 210, 200); }
  if (y > FACHADA - .6) { // andenes de cemento con baldosa
    kinds[i] = 2;
    const tile = (Math.floor(x / .7) + Math.floor(y / .7)) % 2 ? .3 : 0;
    return rampOf([176, 170, 160])[clamp(Math.floor(2.3 + tile + (fine - .5) * .4 + (bayerAt(ix, iy) - .5) * .5), 1, 3)];
  }
  return 0;
}
// fachada de casas de dos pisos: muro blanco, zócalo, puertas, ventanas, balcón de madera y alero de teja
const FACHADA_M = (() => {
  const p = [], y = FACHADA;
  const muros = [[236, 232, 222], [242, 236, 214], [226, 230, 232], [238, 226, 210]];
  for (let k = 0, x = -6.4; x < 3; k++, x += 4.6) {
    const x1 = x + 4.5, muro = muros[k % 4];
    p.push(caja(x, y - .5, 0, x1, y, 6.6, muro));
    p.push(caja(x, y, 0, x1, y + .05, .55, [150, 120, 96])); // zócalo
    p.push(caja(x + .5, y, .1, x + 1.7, y + .08, 2.6, [92, 56, 34])); // puerta
    p.push(caja(x + .6, y + .08, .2, x + 1.6, y + .1, 2.5, [118, 72, 42]));
    p.push(caja(x + 2.3, y, 1.1, x + 3.9, y + .08, 2.5, [70, 76, 90])); // vitrina
    p.push(caja(x + 2.2, y, 2.5, x + 4.0, y + .12, 2.75, [96, 60, 36]));
    // segundo piso: puerta-ventana de madera y balcón
    p.push(caja(x + 1.2, y, 3.8, x + 3.2, y + .08, 5.9, [104, 64, 38]));
    p.push(caja(x + 1.35, y + .08, 4.0, x + 3.05, y + .1, 5.7, [60, 46, 40]));
    p.push(caja(x + .8, y, 3.55, x + 3.6, y + 1.0, 3.72, [96, 60, 36])); // piso del balcón
    p.push(caja(x + .8, y + .92, 4.75, x + 3.6, y + 1.04, 4.86, [110, 70, 40])); // pasamanos
    for (let b = x + .9; b < x + 3.6; b += .26) p.push(caja(b, y + .94, 3.72, b + .07, y + 1.0, 4.75, [110, 70, 40]));
    p.push(caja(x - .05, y - .5, 6.6, x1 + .05, y + .9, 6.72, [120, 76, 48])); // alero
    p.push(lamina([[0, 0], [x1 - x + .1, 0], [x1 - x + .1, 1.9], [0, 1.9]], .1, [x - .05, y + 1.0, 6.75], [1, 0, 0], v3.norm([0, -1, .55]), [176, 82, 52])); // teja
    if (k % 2) { // letrero de tienda y farol colgado
      p.push(caja(x + 2.2, y, 2.95, x + 4.0, y + .1, 3.4, [40, 44, 56]));
      p.push(caja(x + 2.4, y + .1, 3.05, x + 3.8, y + .12, 3.3, [222, 220, 212]));
    }
    p.push(tubo([[x1 - .2, y, 5.2], [x1 - .2, y + .6, 5.2]], [.04, .04], 4, [30, 30, 34]));
    p.push(en(torno([[.0, -.3], [.18, -.2], [.2, .1], [.1, .25], [0, .28]], 6, [40, 40, 44]), [x1 - .2, y + .6, 4.75]));
  }
  return unir(...p);
})();
// vallas metálicas grises entre la calle y los andenes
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
const VALLAS = unir(valla(-CALLE - .3, -12, 12), valla(CALLE + .3, -12, 12));

// público: sentado en sillas plásticas del lado de acá (de espaldas), parado del lado de las casas, y en los balcones
seed = 11 + (SCENE.semilla || 0); // la semilla cambia quién está dónde y cómo va vestido
const SILLAS = [[236, 236, 230], [226, 70, 60], [60, 110, 190], [236, 236, 230], [240, 200, 60]];
const CERCA = multitud(rnd, 14, (i, r) => ({ x: -9 + i * 1.32 + (r() - .5) * .3, y: CALLE + .95 + r() * .25, yaw: -Math.PI / 2 + (r() - .5) * .5, sentado: r() < .75, silla: SILLAS[Math.floor(r() * 5)] }));
CERCA.forEach(o => { if (!o.sentado) { o.silla = null; o.y += .4; } });
const LEJOS = multitud(rnd, 13, (i, r) => ({ x: -9.5 + i * 1.5 + (r() - .5) * .5, y: -CALLE - .9 - r() * .5, yaw: Math.PI / 2 + (r() - .5) * .6 }));
const BALCON = multitud(rnd, 4, (i, r) => ({ x: -6.4 + Math.floor(i / 2) * 4.6 + 1.2 + (i % 2) * 1.3 + r() * .2, y: FACHADA + .55, yaw: Math.PI / 2, z: 3.72 })); // en los dos balcones
BALCON.forEach(o => { if (o.gesto === 'lanzar' || o.gesto === 'tomar') o.gesto = 'celular'; });
// nadie se para fuera de la isla: se queda solo quien tiene suelo debajo
const enIsla = o => Math.abs((o.x - o.y) / R2) < 6.0 && Math.abs((o.x + o.y) / R2 + .3) < 7.7;
for (const L of [CERCA, LEJOS]) for (let i = L.length - 1; i >= 0; i--) if (!enIsla(L[i])) L.splice(i, 1);
const LOGISTICA = [{ x: 6.2, y: CALLE - .35, yaw: Math.PI * .9, alto: 1, bulk: 1.1, ropa: { tipo: 'chaleco' }, cabeza: { tipo: 'gorra', c: [40, 40, 46] }, gesto: 'señalar', ph: 3, vel: .8, pantalon: [44, 52, 80] }];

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
const VEL = .75, X0 = -3.2;
function draw() {
  const t = S_.t;
  pix.set(bakedPix); zb.set(bakedZ);
  const X = X0 + VEL * t, bob = Math.sin(t * 2.4) * .03;
  const colocarFloat = (m, V) => (V || m.v).map(p => [p[0] + X, p[1], p[2] + bob]);
  // la cabeza gira un poco y la mandíbula abre y cierra al ritmo
  const giro = .5 + Math.sin(t * .9) * .12, abre = (Math.sin(t * Math.PI * BPS / 2) * .5 + .5) * .22;
  const cuello = [-.6, 0, 5.6];
  const girar = (m, extra) => colocarFloat(m, (extra ? extra(m.v) : m.v).map(p => {
    const q = v3.sub(p, cuello), c = Math.cos(giro), s = Math.sin(giro);
    return v3.add(cuello, [q[0] * c - q[1] * s, q[0] * s + q[1] * c, q[2]]);
  }));
  const bajarMandibula = V => V.map(p => { const q = v3.sub(p, BISAGRA), c = Math.cos(abre), s = Math.sin(abre); return v3.add(BISAGRA, [q[0] * c - q[2] * s, q[1], q[0] * s + q[2] * c]); });
  dibujarMalla(BASE, colocarFloat(BASE), { sombra: true });
  dibujarMalla(CUERPO, colocarFloat(CUERPO), { sombra: true });
  dibujarMalla(MELENA_M, girar(MELENA_M), { sombra: true });
  dibujarMalla(CABEZA, girar(CABEZA), { sombra: true });
  dibujarMalla(MANDIBULA, girar(MANDIBULA, bajarMandibula), { sombra: true });
  // ojos azules que brillan
  for (const s of [-1, 1]) {
    const [e] = girar({ v: [v3.add(H0, [1.62, s * .62, .5])] });
    sphere(e[0], e[1], e[2], .26, C.hueso, 'solid');
    sphere(e[0] + .08, e[1], e[2], .19, C.ojo, 'gloss');
    sphere(e[0] + .14, e[1], e[2] - .02, .07, [20, 20, 40], 'solid');
  }
  for (const [x, y, z, r, c] of FOLLAJE) sphere(x + X, y, z + bob, r, c, 'rough');
  // caballos y jinete al frente
  for (const s of [-1, 1]) { const V = colocar(CABALLO, 2.0 + X, s * 1.35, 1.25 + bob, s * .12, 1.05); dibujarMalla(CABALLO, V, { sombra: true }); }
  dibujarMalla(CABALLO_B, colocar(CABALLO_B, 1.6 + X, 0, 1.25 + bob, 0, .95), { sombra: true });
  persona({ x: 1.55 + X, y: 0, z: 2.35 + bob, yaw: 0, sentado: true, alto: .85, bulk: 1.1, piel: [196, 140, 100], pelo: [24, 20, 18], pantalon: [70, 170, 180], ropa: { tipo: 'chaqueta', c1: C.vestido }, cabeza: { tipo: 'sombrero', c: [210, 180, 120], ala: .55 }, gesto: 'saludar', ph: 1, vel: .8 }, t);
  for (const o of LEJOS) persona(o, t);
  for (const o of BALCON) persona(o, t);
  for (const o of CERCA) persona(o, t);
  for (const o of LOGISTICA) persona({ ...o, x: o.x + Math.sin(t * .5) * .2 }, t);
  flushShadows(); applyShadows(bakedZ); shadeEdges();
  ctx.putImageData(image, 0, 0);
}
bake();
window.__escena = { step(dt) { S_.t += dt; draw(); }, ver(t) { S_.t = t; draw(); }, S: S_, EVENTOS, DUR, FPS_V, BPS, pix, W, H, paleta: C,
  mallas: { jaguar_cabeza: CABEZA, jaguar_mandibula: MANDIBULA, jaguar_melena: MELENA_M, jaguar_cuerpo: CUERPO, jaguar_base: BASE, caballo_cafe: CABALLO, caballo_blanco: CABALLO_B } };
