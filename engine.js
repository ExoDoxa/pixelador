'use strict';
// Pixelador: motor de dioramas en píxeles. Cámara ortográfica, búfer de profundidad, rampas, sombras, bordes y viento.
// Una escena pone window.PP_SCENE antes de cargar este archivo y dibuja con estas funciones globales.
// Basado en Pixel Plays de Amir Mushich (MIT, ver LICENSE-pixel-plays.txt).
// Cambios propios: lienzo configurable (vertical), figuras con volumen (ruana), sombrero, desvanecido tramado (fadeCut),
// núcleo en Rust, mallas, y la cámara y el color abiertos:
//   giro: 0..3   cuartos de vuelta alrededor del diorama (verlo desde cada esquina)
//   yaw: -45     grados extra de giro, libres (con -45 la cancha del tejo queda de frente)
//   espejo: 1    cambia de mano la vista (el lado izquierdo pasa a la derecha)
//   elev: 30     altura de la cámara en grados (10 = a ras del piso, 30 = la de siempre, 75 = casi desde arriba)
//   gama: 'noche'  paleta de paletas.js     fondo: '#101010'  cualquier color de fondo
const SCENE = window.PP_SCENE || {};
const W = SCENE.w || 360, H = SCENE.h || 280, S = SCENE.s || 10;
let fadeCut = 0; // 0..1: fracción de píxeles que una esfera deja sin dibujar (humo que se va)
const ELEV = Math.max(8, Math.min(82, SCENE.elev == null ? 30 : +SCENE.elev)) * Math.PI / 180;
const SIN = Math.sin(ELEV), COS = Math.cos(ELEV), R2 = Math.SQRT2;
// giro: cuartos de vuelta (0..3); yaw: grados extra, libres (-45 = la cancha de frente, detrás de quien lanza)
const ANG = ((+SCENE.giro || 0) * 90 + (+SCENE.yaw || 0)) * Math.PI / 180, GC = Math.cos(ANG), GS = Math.sin(ANG);
const VISTA_ESPEJO = !!+SCENE.espejo;
// de coordenadas del mundo a coordenadas de la cámara (y de vuelta)
function girar(x, y) {
  const a = x * GC + y * GS, b = -x * GS + y * GC;
  return VISTA_ESPEJO ? [b, a] : [a, b];
}
function desgirar(a, b) {
  if (VISTA_ESPEJO) { const t = a; a = b; b = t; }
  return [a * GC - b * GS, a * GS + b * GC];
}
// hacia dónde queda la cámara, sobre el piso del mundo (sirve para saber qué caras se ven)
const HACIA_CAM = desgirar(1, 1);
// paleta: paletas.js (si no se cargó, la original)
const GAMAS = window.PIXELADOR_GAMAS || {};
const GAMA = Object.assign({
  fondo: [255, 255, 255], tinta: [28, 27, 25], gris: [139, 135, 127], senal: [255, 214, 10], papel: [255, 255, 255],
  frio: [46, 38, 84], calido: [255, 232, 180], sombra: [.54, .52, .72], sombra2: [.36, .34, .56], borde: [.68, .66, .76],
}, GAMAS.original || {}, GAMAS[SCENE.gama] || {});
const deHex = h => { const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(String(h || '')); return m ? [1, 2, 3].map(k => parseInt(m[k], 16)) : null; };
const FONDO_C = deHex(SCENE.fondo) || GAMA.fondo;
// la página que muestra el juego toma los mismos colores
if (typeof document !== 'undefined' && document.documentElement && document.documentElement.style) {
  const css = c => `rgb(${c[0]}, ${c[1]}, ${c[2]})`, st = document.documentElement.style;
  st.setProperty('--fondo', css(FONDO_C)); st.setProperty('--tinta', css(GAMA.tinta)); st.setProperty('--gris', css(GAMA.gris));
}
const OX = W / 2, OY = H / 2 + (SCENE.originY || 0);
const DITHER = SCENE.dither == null ? .7 : SCENE.dither; // fuerza del tramado Bayer (0 = bandas limpias)
const SHADOW_X = SCENE.shadowX == null ? 1.3 : SCENE.shadowX, SHADOW_Y = SCENE.shadowY == null ? -.12 : SCENE.shadowY;
const canvas = document.getElementById('c');
canvas.width = W; canvas.height = H;
const ctx = canvas.getContext('2d');
const image = ctx.createImageData(W, H);
// núcleo en Rust (motor-rust/, compilado a WebAssembly): si el anfitrión lo cargó en PP_WASM, los búferes de color,
// profundidad y sombra viven en su memoria y los bucles por píxel corren allá. Si no, todo sigue en JavaScript.
const WASM = window.PP_WASM || null;
if (WASM) WASM.iniciar(W, H);
const pix = WASM ? new Uint32Array(WASM.memory.buffer, WASM.ptr_pix(), W * H) : new Uint32Array(image.data.buffer);
const zb = WASM ? new Float32Array(WASM.memory.buffer, WASM.ptr_zb(), W * H) : new Float32Array(W * H);
const RAMPA_W = WASM ? new Uint32Array(WASM.memory.buffer, WASM.ptr_rampa(), 5) : null;
{ // antes de mostrar: impresión a pocas tintas (si la paleta la pide) y, con Rust, copiar el cuadro al lienzo
  const poner = ctx.putImageData.bind(ctx), bytes = WASM ? new Uint8Array(pix.buffer, pix.byteOffset, pix.byteLength) : null;
  ctx.putImageData = (img, x, y) => {
    if (img === image) { if (TINTAS) imprimirTintas(); if (bytes) image.data.set(bytes); }
    poner(img, x, y);
  };
}
const bakedPix = new Uint32Array(W * H);
const bakedZ = new Float32Array(W * H);
const ground = new Uint8Array(W * H);
const shadowMask = WASM ? new Uint8Array(WASM.memory.buffer, WASM.ptr_sombra(), W * H) : new Uint8Array(W * H);
const groundZ = new Float32Array(W * H);
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
const COOL = GAMA.frio, WARM = GAMA.calido;
const SHOE = [226, 222, 212], BARK = [92, 74, 60];
const GRASS = [[34, 62, 50], [52, 88, 52], [82, 118, 54], [124, 146, 62], [168, 172, 76]];
const GRADIENT_Y = COS / (S * SIN), EDGE = .28;

const rgb = (r, g, b) => (255 << 24 | Math.min(255, b | 0) << 16 | Math.min(255, g | 0) << 8 | Math.min(255, r | 0)) >>> 0;
const FONDO = rgb(...FONDO_C); // las escenas llenan el lienzo con este color: pix.fill(FONDO)
const [SOM_R, SOM_G, SOM_B] = GAMA.sombra, [SOM2_R, SOM2_G, SOM2_B] = GAMA.sombra2, [BOR_R, BOR_G, BOR_B] = GAMA.borde;
// impresión a pocas tintas: cada píxel del diorama va a la tinta de su brillo, con tramado. El fondo queda igual.
const TINTAS = Array.isArray(GAMA.tintas) && GAMA.tintas.length > 1 ? GAMA.tintas.map(c => rgb(...c)) : null;
const ES_TINTA = TINTAS ? new Set(TINTAS) : null;
function imprimirTintas() {
  if (!TINTAS) return;
  const n = TINTAS.length - 1;
  for (let iy = 0, i = 0; iy < H; iy++) for (let ix = 0; ix < W; ix++, i++) {
    if (pix[i] === FONDO || ES_TINTA.has(pix[i])) continue;   // ya pasó por la paleta (se puede llamar dos veces)
    const c = pix[i], l = ((c & 255) * .3 + (c >> 8 & 255) * .59 + (c >> 16 & 255) * .11) / 255;
    pix[i] = TINTAS[Math.max(0, Math.min(n, Math.floor(l * n + BAYER[(iy & 3) * 4 + (ix & 3)])))];
  }
}
// hue-shifted ramp: shadows drift to violet, lights drift to warm yellow
// caché por valor (no por arreglo): una escena puede escribir [r, g, b] nuevo en cada cuadro sin recalcular
const ramps = new Map();
function rampOf(c) {
  const key = (c[0] | 0) << 16 | (c[1] | 0) << 8 | (c[2] | 0);
  let ramp = ramps.get(key);
  if (ramp) return ramp;
  const mix = (m, tint, k) => rgb(lerp(c[0] * m, tint[0], k), lerp(c[1] * m, tint[1], k), lerp(c[2] * m, tint[2], k));
  ramp = [mix(.4, COOL, .34), mix(.62, COOL, .18), mix(.84, COOL, .05), mix(1, WARM, 0), mix(1.1, WARM, .22)];
  ramps.set(key, ramp);
  return ramp;
}
const bayerAt = (ix, iy) => BAYER[(iy & 3) * 4 + (ix & 3)];
function tint(i, r, g, b) {
  const c = pix[i];
  pix[i] = rgb((c & 255) * r, (c >> 8 & 255) * g, (c >> 16 & 255) * b);
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * (3 - 2 * t);
function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = ease(x - ix), fy = ease(y - iy);
  return lerp(lerp(hash(ix, iy), hash(ix + 1, iy), fx), lerp(hash(ix, iy + 1), hash(ix + 1, iy + 1), fx), fy);
}
// a, b: coordenadas ya giradas (las de la cámara)
function proyectarCam(a, b, z) {
  const u = (a - b) / R2, v = (a + b) / R2;
  return { sx: OX + u * S, sy: OY + (v * SIN - z * COS) * S, d: v * COS + z * SIN };
}
function project(x, y, z) {
  const [a, b] = girar(x, y);
  return proyectarCam(a, b, z);
}
function unproject(sx, sy) {
  const u = (sx - OX) / S, v = (sy - OY) / (S * SIN);
  const [x, y] = desgirar((u + v) / R2, (v - u) / R2);
  return { x, y };
}
// profundidad del suelo (z = 0) en un punto del mundo: la usan las escenas al hornear el piso
const profSuelo = (x, y) => project(x, y, 0).d;
// dónde cae en el suelo la sombra de un punto: la luz sigue viniendo del mismo lado de la pantalla en cualquier giro
function proyectarSombra(x, y, z) {
  const [a, b] = girar(x, y);
  return proyectarCam(a + SHADOW_X * z, b + SHADOW_Y * z, 0);
}

let capture = null; // when set, sphere() records pixels instead of drawing them
function sphere(x, y, z, r, c, mode) {
  const ramp = rampOf(c);
  const p = project(x, y, z), rp = Math.max(r * S, .75);
  if (WASM && !capture) { // el mismo cálculo, en el núcleo de Rust
    RAMPA_W.set(ramp);
    WASM.esfera(p.sx, p.sy, p.d, rp, r, mode === 'solid' ? 1 : mode === 'rough' ? 3 : mode === 'gloss' ? 4 : 0, fadeCut, DITHER);
    return;
  }
  const y0 = Math.max(0, Math.floor(p.sy - rp)), y1 = Math.min(H - 1, Math.ceil(p.sy + rp));
  const x0 = Math.max(0, Math.floor(p.sx - rp)), x1 = Math.min(W - 1, Math.ceil(p.sx + rp));
  for (let iy = y0; iy <= y1; iy++) for (let ix = x0; ix <= x1; ix++) {
    const dx = (ix + .5 - p.sx) / rp, dy = (iy + .5 - p.sy) / rp, nn = dx * dx + dy * dy;
    if (nn > 1) continue;
    if (fadeCut && bayerAt(ix, iy) < fadeCut) continue;
    const nz = Math.sqrt(1 - nn), d = p.d + r * nz, i = iy * W + ix;
    if (d <= zb[i]) continue;
    let l = clamp(-.55 * dx - .6 * dy + .58 * nz, 0, 1);
    if (mode === 'rough') l += (hash(ix, iy) - .5) * .55;
    if (dy > .35) l = Math.max(l, .12 + dy * .24); // warm light bouncing off the ground
    if (capture) {
      capture.push(ix, iy, d, ramp[clamp(Math.floor(l * 4.4 + .2 + (bayerAt(ix, iy) - .5) * DITHER), 0, 4)]);
      continue;
    }
    zb[i] = d;
    if (mode === 'gloss' && l > .9) { pix[i] = rgb(255, 250, 232); continue; }
    // figures get flat bands with no dither, so they read as sharp shapes against the textured ground
    if (mode === 'solid') { pix[i] = ramp[clamp(Math.floor(l * 4.4 + .2), 1, 4)]; continue; }
    pix[i] = ramp[clamp(Math.floor(l * 4.4 + .2 + (bayerAt(ix, iy) - .5) * DITHER), 0, 4)];
  }
}
function capsule(a, b, r0, r1, colorOf, mode) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const n = Math.max(1, Math.ceil(len / (Math.min(r0, r1) * .45)));
  for (let k = 0; k <= n; k++) {
    const t = k / n, z = lerp(a[2], b[2], t);
    sphere(lerp(a[0], b[0], t), lerp(a[1], b[1], t), z, lerp(r0, r1, t), colorOf(z), mode);
  }
}
function box(x0, y0, z0, x1, y1, z1, c, seed = 0) {
  const ramp = rampOf(c);
  const paint = (x, y, z, base, grain) => {
    const p = project(x, y, z), ix = p.sx | 0, iy = p.sy | 0;
    if (ix < 0 || iy < 0 || ix >= W || iy >= H) return;
    if (fadeCut && bayerAt(ix, iy) < fadeCut) return;
    const i = iy * W + ix;
    if (p.d <= zb[i]) return;
    zb[i] = p.d;
    pix[i] = ramp[clamp(Math.floor(base + (grain - .5) * 1.3 + (bayerAt(ix, iy) - .5) * DITHER * .71), 0, 4)];
  };
  const step = .045, longX = x1 - x0 >= y1 - y0;
  for (let a = x0; a <= x1; a += step) for (let b = y0; b <= y1; b += step) {
    paint(a, b, z1, 3.4, longX ? noise(a * .8 + seed, b * 9) : noise(a * 9, b * .8 + seed));
  }
  // caras de los lados: solo las que miran a la cámara. La que queda a la izquierda de la pantalla recibe más luz.
  const luzCara = (nx, ny) => { const [a, b] = girar(nx, ny); return 1.75 - .55 * (a - b); };
  const [cx, cy] = HACIA_CAM, yc = cy > 1e-6 ? y1 : cy < -1e-6 ? y0 : null, xc = cx > 1e-6 ? x1 : cx < -1e-6 ? x0 : null;
  if (yc !== null) { const l = luzCara(0, Math.sign(cy)); for (let a = x0; a <= x1; a += step) for (let b = z0; b <= z1; b += step) paint(a, yc, b, l, noise(a * .8 + seed, b * 9)); }
  if (xc !== null) { const l = luzCara(Math.sign(cx), 0); for (let a = y0; a <= y1; a += step) for (let b = z0; b <= z1; b += step) paint(xc, a, b, l, noise(a * .8 + seed, b * 9)); }
}
function castShadow(x, y, z, r, strength = 1, dither = .4) {
  const p = proyectarSombra(x, y, z);
  const rx = r * S * 1.05, ry = rx * SIN + 1;
  const y0 = Math.max(0, Math.floor(p.sy - ry)), y1 = Math.min(H - 1, Math.ceil(p.sy + ry));
  const x0 = Math.max(0, Math.floor(p.sx - rx)), x1 = Math.min(W - 1, Math.ceil(p.sx + rx));
  for (let iy = y0; iy <= y1; iy++) for (let ix = x0; ix <= x1; ix++) {
    const dx = (ix + .5 - p.sx) / rx, dy = (iy + .5 - p.sy) / ry;
    if (dx * dx + dy * dy + (bayerAt(ix, iy) - .5) * dither > 1) continue;
    const i = iy * W + ix;
    if (shadowMask[i] < strength) shadowMask[i] = strength;
  }
}
function applyShadows(refZ) {
  for (let i = 0; i < pix.length; i++) {
    const s = shadowMask[i];
    if (!s) continue;
    shadowMask[i] = 0;
    if (!ground[i] || zb[i] !== refZ[i]) continue;
    if (s === 1) tint(i, SOM_R, SOM_G, SOM_B);
    else tint(i, SOM2_R, SOM2_G, SOM2_B);
  }
}
// pixel-art edges from the depth buffer. The ground is never touched, so nothing halos around a figure:
// an object darkens its own silhouette against the ground, and gets a warm rim only over another object
function shadeEdges() {
  for (let iy = 1; iy < H - 1; iy++) for (let ix = 1; ix < W - 1; ix++) {
    const i = iy * W + ix, d = zb[i];
    if (d < -1e8 || d === groundZ[i]) continue;
    const a = i - W, b = i + W, c = i - 1, e = i + 1;
    if (zb[a] === groundZ[a] || zb[b] === groundZ[b] || zb[c] === groundZ[c] || zb[e] === groundZ[e]) {
      tint(i, BOR_R, BOR_G, BOR_B);
    } else if (d - zb[a] - GRADIENT_Y > EDGE || d - zb[c] > EDGE) {
      const p = pix[i];
      pix[i] = rgb(lerp(p & 255, WARM[0], .3), lerp(p >> 8 & 255, WARM[1], .3), lerp(p >> 16 & 255, WARM[2], .22));
    } else if (zb[e] - d > EDGE || zb[b] - GRADIENT_Y - d > EDGE) {
      tint(i, .74, .72, .82);
    }
  }
}

const KIND_NONE = 0, KIND_GRASS = 3;
const kinds = new Uint8Array(W * H);
/* ---------- wind ---------- */
const WIND_FPS = 8; // stepped on purpose: the sway should feel hand-animated, not simulated
const STILL = matchMedia('(prefers-reduced-motion: reduce)').matches;
const tufts = [], leaves = [];
const staticShadow = new Uint8Array(W * H);
const tuftLit = GRASS.map(c => rgb(...c)), tuftDark = GRASS.map(c => rgb(c[0] * .54, c[1] * .52, c[2] * .72));
function growGrass() {
  for (let iy = 3; iy < H; iy++) for (let ix = 0; ix < W; ix++) {
    const i = iy * W + ix;
    if (kinds[i] !== KIND_GRASS || hash(ix * 3, iy * 5) > .17) continue;
    const height = 1 + (hash(ix, iy * 2) * 3 | 0);
    tufts.push({
      ix, iy, i, height, base: Math.round(noise(ix * .09, iy * .18) * 2.2),
      phase: ix * .11 + iy * .19 + hash(ix, iy) * .9,
      bloom: hash(ix * 7, iy) < .022 ? rgb(...(hash(ix, iy) > .5 ? [250, 246, 226] : [240, 200, 84])) : 0,
    });
  }
}
function drawTufts(t) {
  for (const tuft of tufts) {
    const gust = Math.sin(t * .8 + tuft.phase) + .5 * Math.sin(t * 2.1 + tuft.phase * 2.3);
    const colors = staticShadow[tuft.i] ? tuftDark : tuftLit;
    for (let k = 1; k <= tuft.height; k++) {
      const jx = tuft.ix + Math.round(gust * .95 * k / 3), jy = tuft.iy - k;
      if (jx < 0 || jx >= W) continue;
      const j = jy * W + jx;
      if ((kinds[j] !== KIND_GRASS && kinds[j] !== KIND_NONE) || zb[j] !== groundZ[j]) continue;
      pix[j] = tuft.bloom && k === tuft.height ? tuft.bloom : colors[clamp(tuft.base + k + (gust > 1 ? 1 : 0), 1, 4)];
    }
  }
}
function drawLeaves(t) {
  for (const leaf of leaves) {
    const reach = clamp((leaf.z - 2.5) / 3, .3, 1);
    const swayX = (Math.sin(t * .9 + leaf.x * .5 + leaf.z * .7) + .55 * Math.sin(t * 2.3 + leaf.k * 1.7)) * reach;
    const dx = Math.round(swayX * .9), dy = Math.round(Math.sin(t * 1.3 + leaf.y + leaf.k) * reach * .45);
    const px = leaf.pixels;
    for (let n = 0; n < px.length; n += 4) {
      const ix = px[n] + dx, iy = px[n + 1] + dy;
      if (ix < 0 || iy < 0 || ix >= W || iy >= H) continue;
      const i = iy * W + ix;
      if (px[n + 2] <= zb[i]) continue;
      zb[i] = px[n + 2];
      pix[i] = px[n + 3];
    }
    if (leaf.k % 2 === 0) castShadow(leaf.x + swayX * .12, leaf.y, leaf.z, leaf.r);
  }
}
function bakeOcclusion() {
  const offsets = [];
  for (const r of [2, 4]) for (let k = 0; k < 8; k++) {
    offsets.push([Math.round(Math.cos(k * Math.PI / 4) * r), Math.round(Math.sin(k * Math.PI / 4) * r * .7)]);
  }
  for (let iy = 4; iy < H - 4; iy++) for (let ix = 4; ix < W - 4; ix++) {
    const i = iy * W + ix;
    if (!ground[i] || zb[i] !== groundZ[i]) continue;
    let hits = 0;
    for (const [ox, oy] of offsets) {
      const j = (iy + oy) * W + ix + ox;
      if (zb[j] !== groundZ[j]) hits++;
    }
    if (!hits) continue;
    if (hits >= 8) tint(i, .56, .54, .72);
    else if (hits / 8 > bayerAt(ix, iy)) tint(i, .74, .72, .84);
  }
}
function plot(x, y, z, color) {
  const p = project(x, y, z), ix = p.sx | 0, iy = p.sy | 0;
  if (ix < 0 || iy < 0 || ix >= W || iy >= H) return;
  const i = iy * W + ix;
  if (p.d <= zb[i]) return;
  zb[i] = p.d;
  pix[i] = color;
}
// a gnarled trunk, then a dark core under silver-green leaf clusters that sway in drawLeaves
const CROWN = [[.1, 0, 3.7, 1.6], [-1.4, -.7, 3.3, 1.2], [1.6, .7, 3.4, 1.25], [-.6, 1.1, 3.9, 1.1], [.9, -1.1, 4, 1.1], [.2, .1, 4.9, 1.05]];
const LEAF_DEEP = [58, 84, 62], LEAF_MID = [100, 126, 78], LEAF_SILVER = [146, 162, 112];
function growTree(x, y, scale = 1, count = 420, seed = 0) {
  const bark = () => BARK;
  capsule([x, y, 0], [x + .3 * scale, y + .1 * scale, 2.2 * scale], .36 * scale, .22 * scale, bark, 'rough');
  capsule([x + .3 * scale, y + .1 * scale, 2.2 * scale], [x - .8 * scale, y - .4 * scale, 3.3 * scale], .2 * scale, .13 * scale, bark, 'rough');
  capsule([x + .3 * scale, y + .1 * scale, 2.2 * scale], [x + 1.2 * scale, y + .4 * scale, 3.4 * scale], .2 * scale, .13 * scale, bark, 'rough');
  for (let n = 0; n < count; n++) {
    const k = n + seed, [cx, cy, cz, spread] = CROWN[n % CROWN.length];
    const a = hash(k, 7) * 6.283, tilt = hash(k, 8) * 2 - 1, d = Math.cbrt(hash(k, 9)) * spread, flat = Math.sqrt(1 - tilt * tilt);
    const rx = cx + Math.cos(a) * flat * d, ry = cy + Math.sin(a) * flat * d, rz = cz + tilt * d * .8;
    const tone = hash(k, 10) + (rz - 4.2) * .22 + (d / spread - .5) * .3;
    const leaf = tone > .72 ? LEAF_SILVER : tone > .3 ? LEAF_MID : LEAF_DEEP;
    capture = [];
    sphere(x + rx * scale, y + ry * scale, rz * scale, (.2 + hash(k, 11) * .22) * scale, leaf, 'rough');
    leaves.push({ x: x + rx * scale, y: y + ry * scale, z: rz * scale, k, r: .42 * scale, pixels: capture });
    capture = null;
  }
}
function figure(px, py, yaw, pose, palette, addBone) {
  const fx = Math.cos(yaw), fy = Math.sin(yaw), sx = -fy, sy = fx, base = pose.z || 0, k = pose.scale || 1;
  const P = (a, b, c) => [px + (fx * a + sx * b) * k, py + (fy * a + sy * b) * k, c * k + base];
  const add = (a, b, r0, r1, f) => addBone(a, b, r0 * k, r1 * k, f);
  const t = palette;
  const shirt = z => (Math.floor(z * 3.2) % 2 ? t.shirt : t.stripe); // about 3px bands: thinner ones read as noise
  const legs = () => t.legs, skin = () => t.skin;
  const crouch = pose.crouch || 0, lean = pose.lean || 0;
  const hipZ = 1.28 - crouch * .4;
  const hipA = -crouch * .15;
  const shA = hipA + Math.sin(lean) * .95, shZ = hipZ + Math.cos(lean) * .95;
  const neck = P(shA, 0, shZ + .08), head = P(shA + Math.sin(lean) * .32, 0, shZ + .36);
  const stance = pose.stance == null ? .2 : pose.stance;
  const footB = P(-stance * 1.2, .2, .12), footF = P(stance * 2, -.2, .12);
  const kneeB = P(-stance * .4 + crouch * .12, .22, .68 - crouch * .1);
  const kneeF = P(stance * 1.2 + crouch * .34, -.22, .72 - crouch * .08);
  const hipB = P(hipA, .15, hipZ), hipF = P(hipA, -.15, hipZ);
  add(hipB, kneeB, .17, .13, legs); add(kneeB, footB, .13, .1, legs);
  add(hipF, kneeF, .17, .13, legs); add(kneeF, footF, .13, .1, legs);
  add(footB, P(-stance * 1.2 + .16, .2, .08), .1, .09, () => SHOE);
  add(footF, P(stance * 2 + .16, -.2, .08), .1, .09, () => SHOE);
  const bulk = pose.bulk || 1;
  add(P(hipA, 0, hipZ), neck, .3 * bulk, .32 * bulk, shirt);
  add(neck, head, .11, .12, skin);
  sphere2(add, head, .24, t.skin);
  sphere2(add, [head[0] - fx * .06, head[1] - fy * .06, head[2] + .08], .205, t.hair);
  if (t.hat) { // sombrero de fieltro: copa y ala
    const top = [head[0], head[1], head[2] + .2];
    for (let k = 0; k < 14; k++) {
      const a = k / 14 * Math.PI * 2;
      const q = [top[0] + Math.cos(a) * .3, top[1] + Math.sin(a) * .3, top[2] - .02];
      add(q, q, .09, .09, () => t.hat);
    }
    add([top[0], top[1], top[2]], [top[0], top[1], top[2] + .16], .19, .16, () => t.hat);
  }
  const shR = P(shA, .36, shZ - .03), shL = P(shA, -.36, shZ - .03);
  const armR = pose.armR == null ? 0 : pose.armR, armL = pose.armL == null ? .08 : pose.armL;
  const elbowR = P(shA + Math.sin(armR) * .46, .4, shZ - .03 - Math.cos(armR) * .46);
  const handR = P(shA + Math.sin(armR + .18) * .95, .42, shZ - .03 - Math.cos(armR + .18) * .95);
  const elbowL = P(shA + Math.sin(armL) * .46, -.42, shZ - .03 - Math.cos(armL) * .46);
  const handL = P(shA + Math.sin(armL + .2) * .9, -.43, shZ - .03 - Math.cos(armL + .2) * .9);
  add(shR, elbowR, .12, .1, shirt); add(elbowR, handR, .09, .08, skin);
  add(shL, elbowL, .12, .1, shirt); add(elbowL, handL, .09, .08, skin);
  return handR;
}
function sphere2(add, c, r, color) { add(c, c, r, r, () => color); }
const dynamicAdd = (a, b, r0, r1, f) => { capsule(a, b, r0, r1, f, 'solid'); pendingShadows.push(a, r0, b, r1); };
const pendingShadows = [];
function flushShadows() {
  for (let i = 0; i < pendingShadows.length; i += 4) {
    const a = pendingShadows[i], ra = pendingShadows[i + 1], c = pendingShadows[i + 2];
    const n = Math.max(1, Math.ceil(Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]) / .25));
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      castShadow(lerp(a[0], c[0], t), lerp(a[1], c[1], t), lerp(a[2], c[2], t), ra * .9, 1, 0);
    }
    if (a[2] < .25) castShadow(a[0], a[1], 0, .2, 2, 0); // contact under the feet
  }
}
function drawDots(points, color) {
  for (const [sx, sy] of points) {
    const ix = sx | 0, iy = sy | 0;
    if (ix >= 0 && iy >= 0 && ix < W && iy < H) pix[iy * W + ix] = color;
  }
}
const ARROW = [
  '....ooooo....',
  '....oXXXo....',
  '....oXXXo....',
  '....oXXXo....',
  'oooooXXXooooo',
  'oXXXXXXXXXXXo',
  '.oXXXXXXXXXo.',
  '..oXXXXXXXo..',
  '...oXXXXXo...',
  '....oXXXo....',
  '.....oXo.....',
  '......o......',
];
const INK = rgb(...GAMA.tinta), SIGNAL = rgb(...GAMA.senal), PAPER = rgb(...GAMA.papel);
// signals get a white halo, so they separate from whatever busy detail sits behind them
function haloDots(points) {
  const halo = [];
  for (const [x, y] of points) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) halo.push([x + dx, y + dy]);
  drawDots(halo, PAPER);
}
// a bobbing arrow whose tip points at (sx, sy)
function drawArrow(sx, sy, time) {
  const bob = STILL ? 0 : Math.floor(time * 3) % 2 * 2;
  const left = Math.round(sx) - 6, top = Math.round(sy) - ARROW.length - bob;
  const ink = [], fill = [];
  ARROW.forEach((row, y) => [...row].forEach((cell, x) => {
    if (cell === 'o') ink.push([left + x, top + y]);
    if (cell === 'X') fill.push([left + x, top + y]);
  }));
  haloDots(ink);
  drawDots(ink, INK);
  drawDots(fill, SIGNAL);
}
function fit() {
  const dpr = window.devicePixelRatio || 1;
  const fitScale = Math.min(innerWidth / W, (innerHeight - 40) / H);
  const scale = Math.max(1, Math.floor(fitScale * dpr)) / dpr;
  canvas.style.width = W * scale + 'px';
  canvas.style.height = H * scale + 'px';
}
