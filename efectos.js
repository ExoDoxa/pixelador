'use strict';
// Efectos de entrada y salida, y modo de color. Se aplican sobre el cuadro ya dibujado (pix),
// así que sirven para cualquier escena y para los dos motores. Todo en píxeles enteros, sin suavizado.
//
// Ajustes (en PP_SCENE, los pone el editor):
//   entrada: { tipo, dur }   salida: { tipo, dur }   fondoEfecto: 'blanco' | 'negro'
//   modoColor: 'color' | 'gris' | 'bn'   (bn = blanco y negro de 1 bit con tramado)
// Tipos: ninguno, tramado, circulo, circulo-tramado, diamante, pixelado, barrido, persiana
const FX_TIPOS = {
  ninguno: 'Ninguno', tramado: 'Tramado (Bayer)', circulo: 'Círculo', 'circulo-tramado': 'Círculo tramado',
  diamante: 'Diamante isométrico', pixelado: 'Pixelado', barrido: 'Barrido diagonal', persiana: 'Persiana',
};
const FX_B8 = (() => { // matriz Bayer 8×8: 64 niveles, transiciones más finas que la 4×4 del motor
  const m = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22,
    3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
  return m.map(v => (v + .5) / 64);
})();
const fxBayer = (x, y) => FX_B8[(y & 7) * 8 + (x & 7)];
const fxCopia = { buf: null };

// ¿este píxel queda tapado? (función pura: el editor la usa también para sus miniaturas)
function fxTapa(tipo, x, y, w, h, k, entra) {
  const by = fxBayer(x, y), cx = w / 2, cy = h / 2, rmax = Math.hypot(cx, cy);
  switch (tipo) {
    case 'tramado': return by < k;
    case 'circulo': return Math.hypot(x + .5 - cx, y + .5 - cy) > (1 - k) * rmax;
    case 'circulo-tramado': return Math.hypot(x + .5 - cx, y + .5 - cy) / rmax + (by - .5) * .18 > (1 - k) * 1.09;
    case 'diamante': return (Math.abs(x + .5 - cx) / 2 + Math.abs(y + .5 - cy)) / (cx / 2 + cy) + (by - .5) * .08 > (1 - k) * 1.04;
    case 'barrido': { const p = entra ? 1 - ((x / w) * .5 + (y / h) * .5) : (x / w) * .5 + (y / h) * .5; return p + (by - .5) * .12 < k * 1.12 - .06; }
    case 'persiana': return ((y % 12) / 12) < k;
    case 'pixelado': return k > .75 && by < (k - .75) / .25;
  }
  return false;
}
// cuánto del cuadro está tapado (0 = nada, 1 = todo) en el segundo t
function fxAvance(t, dur, cfg) {
  const e = cfg.entrada, s = cfg.salida;
  if (e && e.tipo && e.tipo !== 'ninguno' && e.dur > 0 && t < e.dur) return { k: 1 - t / e.dur, tipo: e.tipo, entra: true };
  if (s && s.tipo && s.tipo !== 'ninguno' && s.dur > 0 && t > dur - s.dur) return { k: Math.min(1, (t - (dur - s.dur)) / s.dur), tipo: s.tipo, entra: false };
  return null;
}

function postProceso(t) {
  if (typeof imprimirTintas === 'function') imprimirTintas(); // lo último que se dibujó (pasto, chispas) también pasa por la paleta
  const cfg = SCENE, dur = cfg.dur || (window.__escena && window.__escena.DUR) || 6;
  const fondo = cfg.fondoEfecto === 'negro' ? 0xff191b1c : 0xffffffff;
  const av = fxAvance(t, dur, cfg);
  if (av) {
    const k = av.k;
    if (av.tipo === 'pixelado') {
      // los píxeles se agrandan en bloques y al final se disuelven
      const b = 1 + Math.round(k * k * 22);
      if (!fxCopia.buf || fxCopia.buf.length !== pix.length) fxCopia.buf = new Uint32Array(pix.length);
      fxCopia.buf.set(pix);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const sx = Math.min(W - 1, Math.floor(x / b) * b + (b >> 1)), sy = Math.min(H - 1, Math.floor(y / b) * b + (b >> 1));
        pix[y * W + x] = k > .75 && fxBayer(x, y) < (k - .75) / .25 ? fondo : fxCopia.buf[sy * W + sx];
      }
    } else {
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (fxTapa(av.tipo, x, y, W, H, k, av.entra)) pix[y * W + x] = fondo;
    }
  }
  const modo = cfg.modoColor;
  if (modo === 'gris' || modo === 'bn') {
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, c = pix[i];
      const l = (.3 * (c & 255) + .59 * (c >> 8 & 255) + .11 * (c >> 16 & 255)) / 255;
      if (modo === 'gris') { const g = Math.round(l * 255); pix[i] = (255 << 24 | g << 16 | g << 8 | g) >>> 0; }
      else pix[i] = l + (fxBayer(x, y) - .5) * .55 > .42 ? 0xffffffff : 0xff191b1c;
    }
  }
}
