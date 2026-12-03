'use strict';
// @escena w=360 h=360 s=24
// Banco de pruebas de malla.js: cada pieza nueva junto a una figura del motor original, para comparar escala y estilo.
const FPS_V = SCENE.fps || 30, DUR = SCENE.dur || 4, EVENTOS = [];
function groundColor(x, y, ix, iy) {
  const edge = Math.pow(Math.pow(Math.abs(x) / 7.5, 4) + Math.pow(Math.abs(y) / 7.5, 4), .25) + (noise(x * 1.3, y * 1.3) - .5) * .13;
  if (edge > 1.02) return 0;
  if (edge > .9 && hash(ix, iy) < (edge - .9) / .12) return 0;
  return rampOf([204, 198, 186])[clamp(Math.floor(2.6 + (noise(x * 1.6, y * 1.6) - .5) * .5 + (bayerAt(ix, iy) - .5) * .5), 2, 3)];
}
const MAG = [214, 52, 128], ORO = [236, 176, 40], HUESO = [244, 236, 214], MORADO = [112, 52, 150], NARANJA = [240, 110, 30];
const piezas = [];
// cacho curvo que termina en punta
piezas.push({ m: tubo(curva([[0, 0, 0], [.2, 0, .5], [.6, 0, .8], [.9, 0, .7]], 10), [.22, .2, .17, .14, .11, .09, .07, .05, .03, .015, 0], 7, ORO), x: -3.5, y: -2.5, z: 0 });
// cono simple (colmillo)
piezas.push({ m: cono([0, 0, 1.2], [0, 0, 0], .28, 6, HUESO), x: -1.6, y: -2.8, z: 0 });
// sombrero de fieltro por torno: ala y copa
piezas.push({ m: torno([[0, .02], [.62, .0], [.62, .05], [.3, .08], [.27, .4], [.2, .46], [0, .46]], 12, [58, 48, 44]), x: 0, y: -2.4, z: .4 });
// garra: tres tubos que terminan en punta saliendo de una "mano" low-poly
const mano = unir(
  torno([[0, 0], [.4, .05], [.45, .3], [.35, .55], [0, .6]], 7, MORADO, { sx: 1.2 }),
  ...[-.25, 0, .25].map(b => tubo(curva([[.35, b, .3], [.7, b * 1.2, .35], [.95, b * 1.3, .15]], 6), [.12, .1, .08, .06, .04, .02, 0], 5, HUESO)),
);
piezas.push({ m: mano, x: 2.2, y: -2.2, z: 0 });
// "2026" en letras de bloque, de pie, mirando a la cámara
piezas.push({ m: texto3d('2026', .16, .12, [0, 0, 0], v3.norm([1, -1, 0]), [0, 0, 1], NARANJA), x: -2.8, y: 1.6, z: .05 });
// ala plana cóncava (lámina con grosor)
piezas.push({ m: lamina([[0, 0], [1.4, .3], [1.1, .7], [1.6, 1.1], [.9, 1.2], [1.1, 1.7], [.3, 1.1]], .06, [0, 0, .3], v3.norm([1, -1, 0]), [0, 0, 1], [60, 170, 200]), x: 1.4, y: 1.4, z: 0 });
// silla plástica tipo Rimax: asiento, espaldar y 4 patas, de cajas y láminas
const silla = unir(
  caja(-.35, -.35, .8, .35, .35, .88, [236, 236, 230]),
  lamina([[-.35, 0], [.35, 0], [.33, .8], [-.33, .8]], .06, [-.35, 0, .88], [0, 1, 0], [0, 0, 1], [236, 236, 230]),
  ...[[-.3, -.3], [.3, -.3], [.3, .3], [-.3, .3]].map(([a, b]) => tubo([[a, b, .8], [a * 1.15, b * 1.15, 0]], [.05, .05], 5, [236, 236, 230])),
);
piezas.push({ m: silla, x: 4.2, y: .2, z: 0, yaw: .4 });
const colocadas = piezas.map(p => ({ m: p.m, V: colocar(p.m, p.x, p.y, p.z, p.yaw || 0, p.k || 1) }));

function bake() {
  zb.fill(-1e9); pix.fill(FONDO);
  for (let iy = 0; iy < H; iy++) for (let ix = 0; ix < W; ix++) {
    const g = unproject(ix + .5, iy + .5), i = iy * W + ix, c = groundColor(g.x, g.y, ix, iy);
    if (!c) continue;
    pix[i] = c; ground[i] = 1; zb[i] = profSuelo(g.x, g.y);
  }
  groundZ.set(zb);
  for (const p of colocadas) dibujarMalla(p.m, p.V, { sombra: true });
  bakeOcclusion(); staticShadow.set(shadowMask); applyShadows(groundZ);
  bakedPix.set(pix); bakedZ.set(zb);
}
const S_ = { t: 0 };
function draw() {
  pix.set(bakedPix); zb.set(bakedZ);
  // persona del motor original para comparar escala
  figure(.4, .4, -Math.PI / 4, { stance: .1, armR: Math.sin(S_.t * 3) * .6 + .6 }, { shirt: [60, 60, 70], stripe: [196, 58, 52], legs: [52, 50, 62], hair: [30, 24, 22], skin: [204, 150, 112], hat: [58, 48, 44] }, dynamicAdd);
  flushShadows(); applyShadows(bakedZ); shadeEdges();
  ctx.putImageData(image, 0, 0);
}
bake();
window.__escena = { step(dt) { S_.t += dt; draw(); }, S: S_, EVENTOS, DUR, FPS_V, BPS: 2, pix, W, H };
