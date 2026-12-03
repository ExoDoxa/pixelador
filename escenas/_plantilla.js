'use strict';
// @escena w=360 h=640 s=24 originY=60
// NOMBRE — proyecto nuevo creado desde el editor. Cambia lo que quieras: es una escena mínima que ya funciona.
// Piezas disponibles: sphere, capsule, box, figure (motor); tri, torno, tubo, cono, curva, lamina, caja, texto3d (malla.js);
// persona, multitud (gente.js); modelo('nombre', hacer) usa el .obj de Blender si existe.
const FPS_V = SCENE.fps || 30, DUR = SCENE.dur || 6, BPS = 2, EVENTOS = [];
let seed = 7;
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

// colores que el editor deja cambiar
const C = { suelo: [204, 198, 186], figura: [214, 64, 58], acento: [255, 214, 10] };
Object.assign(C, SCENE.paleta || {});

function groundColor(x, y, ix, iy) {
  const edge = Math.pow(Math.pow(Math.abs(x) / 5.5, 4) + Math.pow(Math.abs(y) / 5.5, 4), .25) + (noise(x * 1.3, y * 1.3) - .5) * .13;
  if (edge > 1.02) return 0;
  if (edge > .9 && hash(ix, iy) < (edge - .9) / .12) return 0;
  return rampOf(C.suelo)[clamp(Math.floor(2.6 + (noise(x * 1.6, y * 1.6) - .5) * .5 + (bayerAt(ix, iy) - .5) * .5), 2, 3)];
}
// una pieza de ejemplo: un cacho curvo que termina en punta, editable en Blender como "plantilla_cacho"
const CACHO = modelo('plantilla_cacho', () => tubo(curva([[0, 0, 0], [.3, 0, .9], [.9, 0, 1.4], [1.4, 0, 1.3]], 12), Array.from({ length: 13 }, (_, i) => .35 * (1 - i / 12)), 8, C.figura));
const GENTE = multitud(rnd, 5, (i, r) => ({ x: -2.5 + i * 1.2, y: 2 + r() * .4, yaw: -Math.PI / 2 }));

function bake() {
  zb.fill(-1e9); pix.fill(FONDO);
  for (let iy = 0; iy < H; iy++) for (let ix = 0; ix < W; ix++) {
    const g = unproject(ix + .5, iy + .5), i = iy * W + ix, c = groundColor(g.x, g.y, ix, iy);
    if (!c) continue;
    pix[i] = c; ground[i] = 1; zb[i] = profSuelo(g.x, g.y);
  }
  groundZ.set(zb);
  bakeOcclusion(); staticShadow.set(shadowMask); applyShadows(groundZ);
  bakedPix.set(pix); bakedZ.set(zb);
}
const S_ = { t: 0 };
function draw() {
  const t = S_.t;
  pix.set(bakedPix); zb.set(bakedZ);
  dibujarMalla(CACHO, colocar(CACHO, -.5, -.5, 0, t * .6, 1), { sombra: true });
  sphere(1.5, -1.5, .6 + Math.abs(Math.sin(t * 3)) * 1.2, .6, C.acento);
  for (const o of GENTE) persona(o, t);
  flushShadows(); applyShadows(bakedZ); shadeEdges();
  ctx.putImageData(image, 0, 0);
}
bake();
window.__escena = { step(dt) { S_.t += dt; draw(); }, ver(t) { S_.t = t; draw(); }, S: S_, EVENTOS, DUR, FPS_V, BPS, pix, W, H, paleta: C, mallas: { plantilla_cacho: CACHO } };
