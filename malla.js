'use strict';
// Mallas low-poly para el motor Pixel Plays: triángulos en el mismo búfer de profundidad,
// con las mismas rampas de 5 tonos, tramado Bayer, sombras largas y bordes.
// Se carga después de engine.js. Todo sigue siendo código: no hay imágenes ni modelos externos.

// ejes de la cámara en el mundo: derecha en pantalla, abajo en pantalla, hacia la cámara
const CAM_R = [1 / R2, -1 / R2, 0], CAM_D = [SIN / R2, SIN / R2, -COS], CAM_F = [COS / R2, COS / R2, SIN];
const v3 = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  lerp: (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)],
};

// la misma luz que sphere(): arriba a la izquierda, con rebote cálido desde el suelo
function luzDe(n) {
  { const [na, nb] = girar(n[0], n[1]); n = [na, nb, n[2]]; } // la normal, en coordenadas de la cámara
  let dx = v3.dot(n, CAM_R), dy = v3.dot(n, CAM_D), nz = v3.dot(n, CAM_F);
  if (nz < 0) { dx = -dx; dy = -dy; nz = -nz; } // dos caras: una malla hecha a mano no necesita orden perfecto
  let l = clamp(-.55 * dx - .6 * dy + .58 * nz, 0, 1);
  if (dy > .35) l = Math.max(l, .12 + dy * .24);
  return l;
}

// sombreado: 1 = suave (la luz cambia píxel a píxel, como en las esferas del motor); 0 = facetas low-poly
const SUAVE = SCENE.suave == null ? 1 : SCENE.suave;
// núcleo en Rust: solo con nuestro motor (el original no lo conoce y queda tal cual)
const NUCLEO = typeof WASM !== 'undefined' && WASM ? WASM : null;
const MODO_TONO = { solid: 1, flat: 2 }; // 0 = con tramado

// dibuja un triángulo ya proyectado. La luz llega calculada en cada vértice (l0, l1, l2) y se interpola;
// el recorrido avanza las coordenadas baricéntricas sumando, sin crear objetos por píxel.
function rasterTri(p0, p1, p2, ramp, modo, l0, l1, l2, bias = 0) {
  const area = (p1.sx - p0.sx) * (p2.sy - p0.sy) - (p1.sy - p0.sy) * (p2.sx - p0.sx);
  if (area > -1e-6 && area < 1e-6) return;
  const inv = 1 / area;
  const x0 = Math.max(0, Math.floor(Math.min(p0.sx, p1.sx, p2.sx))), x1 = Math.min(W - 1, Math.ceil(Math.max(p0.sx, p1.sx, p2.sx)));
  const y0 = Math.max(0, Math.floor(Math.min(p0.sy, p1.sy, p2.sy))), y1 = Math.min(H - 1, Math.ceil(Math.max(p0.sy, p1.sy, p2.sy)));
  // w0 y w1 son lineales en x e y: se calculan en la esquina y se avanza sumando
  const a0 = -(p2.sy - p1.sy) * inv, b0 = (p2.sx - p1.sx) * inv, a1 = -(p0.sy - p2.sy) * inv, b1 = (p0.sx - p2.sx) * inv;
  const px0 = x0 + .5, py0 = y0 + .5;
  let f0 = ((p1.sx - px0) * (p2.sy - py0) - (p1.sy - py0) * (p2.sx - px0)) * inv;
  let f1 = ((p2.sx - px0) * (p0.sy - py0) - (p2.sy - py0) * (p0.sx - px0)) * inv;
  const d0 = p0.d, d1 = p1.d, d2 = p2.d, plano = l0 === l1 && l1 === l2;
  let pinto = false;
  for (let iy = y0; iy <= y1; iy++, f0 += b0, f1 += b1) {
    let w0 = f0, w1 = f1, i = iy * W + x0;
    for (let ix = x0; ix <= x1; ix++, w0 += a0, w1 += a1, i++) {
      const w2 = 1 - w0 - w1;
      if (w0 < -1e-4 || w1 < -1e-4 || w2 < -1e-4) continue;
      pinto = true;
      const by = BAYER[(iy & 3) * 4 + (ix & 3)];
      if (fadeCut && by < fadeCut) continue;
      const d = w0 * d0 + w1 * d1 + w2 * d2 + bias;
      if (d <= zb[i]) continue;
      zb[i] = d;
      const l = plano ? l0 : w0 * l0 + w1 * l1 + w2 * l2;
      let k = l * 4.4 + .2;
      if (modo === 0) k += (by - .5) * DITHER;
      k = Math.floor(k);
      pix[i] = ramp[k < (modo === 1 ? 1 : 0) ? (modo === 1 ? 1 : 0) : k > 4 ? 4 : k];
    }
  }
  // un triángulo más chico que un píxel (la punta de un colmillo) igual deja su píxel
  if (!pinto) {
    const ix = ((p0.sx + p1.sx + p2.sx) / 3) | 0, iy = ((p0.sy + p1.sy + p2.sy) / 3) | 0;
    if (ix < 0 || iy < 0 || ix >= W || iy >= H) return;
    if (fadeCut && bayerAt(ix, iy) < fadeCut) return;
    const d = (d0 + d1 + d2) / 3 + bias, i = iy * W + ix;
    if (d > zb[i]) { zb[i] = d; const k = Math.floor((l0 + l1 + l2) / 3 * 4.4 + .2); pix[i] = ramp[clamp(k, modo === 1 ? 1 : 0, 4)]; }
  }
}
// na, nb, nc: normales de cada vértice (si vienen, la luz se interpola dentro del triángulo)
function tri(a, b, c, color, mode, bias, na, nb, nc) {
  const ramp = rampOf(color), modo = MODO_TONO[mode] || 0;
  let l0, l1, l2;
  if (na) { l0 = luzDe(na); l1 = luzDe(nb); l2 = luzDe(nc); }
  else l0 = l1 = l2 = luzDe(v3.norm(v3.cross(v3.sub(b, a), v3.sub(c, a))));
  const p0 = project(a[0], a[1], a[2]), p1 = project(b[0], b[1], b[2]), p2 = project(c[0], c[1], c[2]);
  if (NUCLEO) { RAMPA_W.set(ramp); NUCLEO.triangulo(p0.sx, p0.sy, p0.d, p1.sx, p1.sy, p1.d, p2.sx, p2.sy, p2.d, l0, l1, l2, modo, bias || 0, fadeCut, DITHER); return; }
  rasterTri(p0, p1, p2, ramp, modo, l0, l1, l2, bias);
}

// sombra de un triángulo: se aplasta contra el suelo, corrido a la derecha según su altura
function triSombra(a, b, c, fuerza = 1) {
  const q = p => proyectarSombra(p[0], p[1], p[2]);
  const p0 = q(a), p1 = q(b), p2 = q(c);
  if (NUCLEO) { NUCLEO.sombra_triangulo(p0.sx, p0.sy, p1.sx, p1.sy, p2.sx, p2.sy, fuerza); return; }
  const area = (p1.sx - p0.sx) * (p2.sy - p0.sy) - (p1.sy - p0.sy) * (p2.sx - p0.sx);
  if (Math.abs(area) < 1e-6) return;
  const x0 = Math.max(0, Math.floor(Math.min(p0.sx, p1.sx, p2.sx))), x1 = Math.min(W - 1, Math.ceil(Math.max(p0.sx, p1.sx, p2.sx)));
  const y0 = Math.max(0, Math.floor(Math.min(p0.sy, p1.sy, p2.sy))), y1 = Math.min(H - 1, Math.ceil(Math.max(p0.sy, p1.sy, p2.sy)));
  // igual que rasterTri: coordenadas baricéntricas que se avanzan sumando
  const inv = 1 / area, a0 = -(p2.sy - p1.sy) * inv, b0 = (p2.sx - p1.sx) * inv, a1 = -(p0.sy - p2.sy) * inv, b1 = (p0.sx - p2.sx) * inv;
  const px0 = x0 + .5, py0 = y0 + .5;
  let f0 = ((p1.sx - px0) * (p2.sy - py0) - (p1.sy - py0) * (p2.sx - px0)) * inv;
  let f1 = ((p2.sx - px0) * (p0.sy - py0) - (p2.sy - py0) * (p0.sx - px0)) * inv;
  for (let iy = y0; iy <= y1; iy++, f0 += b0, f1 += b1) {
    let w0 = f0, w1 = f1, i = iy * W + x0;
    for (let ix = x0; ix <= x1; ix++, w0 += a0, w1 += a1, i++) {
      if (w0 < 0 || w1 < 0 || 1 - w0 - w1 < 0) continue;
      if (shadowMask[i] < fuerza) shadowMask[i] = fuerza;
    }
  }
}

/* ---------- una malla: vértices y caras con color ---------- */
// m = { v: [[x,y,z]...], f: [[i, j, k, color, mode]...] }
const nuevaMalla = () => ({ v: [], f: [] });
function unir(...ms) {
  const out = nuevaMalla();
  for (const m of ms) {
    const o = out.v.length;
    out.v.push(...m.v);
    for (const f of m.f) out.f.push([f[0] + o, f[1] + o, f[2] + o, f[3], f[4], f[5]]);
  }
  return out;
}
function mover(m, fn) { return { v: m.v.map(fn), f: m.f }; }
// coloca una malla en el mundo: escala, giro sobre z y posición
function colocar(m, x, y, z, yaw = 0, k = 1) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return m.v.map(p => [x + (p[0] * c - p[1] * s) * k, y + (p[0] * s + p[1] * c) * k, z + p[2] * k]);
}
// dibuja una malla con vértices ya colocados. opts.sombra: también proyecta su sombra
// normales por vértice, promediando las caras que lo tocan (las caras 'plano' no se suavizan)
function normalesDe(m, V) {
  const N = V.map(() => [0, 0, 0]);
  for (const f of m.f) {
    if (f[5]) continue;
    const n = v3.cross(v3.sub(V[f[1]], V[f[0]]), v3.sub(V[f[2]], V[f[0]]));
    for (let k = 0; k < 3; k++) {
      const acc = N[f[k]], s = v3.dot(acc, n) < 0 ? -1 : 1; // caras con orden distinto no se anulan
      acc[0] += n[0] * s; acc[1] += n[1] * s; acc[2] += n[2] * s;
    }
  }
  return N.map(v3.norm);
}
function dibujarMalla(m, verts, opts = {}) {
  const V = verts || m.v;
  const suave = (opts.suave == null ? SUAVE : opts.suave) && !m.plano;
  const N = suave ? normalesDe(m, V) : null;
  for (const f of m.f) {
    const a = V[f[0]], b = V[f[1]], c = V[f[2]];
    if (N && !f[5]) {
      // la normal de cada vértice se orienta igual que la de la cara, para que la luz no se invierta
      const fn = v3.cross(v3.sub(b, a), v3.sub(c, a)), o = n => v3.dot(n, fn) < 0 ? v3.mul(n, -1) : n;
      tri(a, b, c, f[3], f[4] || opts.mode, opts.bias, o(N[f[0]]), o(N[f[1]]), o(N[f[2]]));
    } else tri(a, b, c, f[3], f[4] || opts.mode, opts.bias);
    if (opts.sombra) triSombra(a, b, c);
  }
}

/* ---------- constructores ---------- */
// caja hecha de triángulos (no deja huecos a ninguna escala)
function caja(x0, y0, z0, x1, y1, z1, col, mode) {
  const m = nuevaMalla();
  m.v = [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]];
  for (const [a, b, c, d] of [[4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [0, 3, 2, 1]]) {
    m.f.push([a, b, c, col, mode, 1], [a, c, d, col, mode, 1]);
  }
  return m;
}
// anillo de n puntos alrededor de un centro, en el plano formado por u y w
const anillo = (c, u, w, rx, ry, n, giro = 0) => Array.from({ length: n }, (_, k) => {
  const a = giro + k / n * Math.PI * 2;
  return v3.add(c, v3.add(v3.mul(u, Math.cos(a) * rx), v3.mul(w, Math.sin(a) * ry)));
});
// une anillos consecutivos con caras. colorDe(i) da el color de la franja i
function coserAnillos(m, anillos, colorDe, mode, tapar = [true, true]) {
  const n = anillos[0].length, o = m.v.length;
  anillos.forEach(r => m.v.push(...r));
  for (let i = 0; i < anillos.length - 1; i++) for (let k = 0; k < n; k++) {
    const a = o + i * n + k, b = o + i * n + (k + 1) % n, c = o + (i + 1) * n + (k + 1) % n, d = o + (i + 1) * n + k;
    const col = colorDe(i, k);
    m.f.push([a, b, c, col, mode], [a, c, d, col, mode]);
  }
  const tapa = (ring, col) => {
    const ctr = m.v.length; m.v.push(v3.mul(ring.reduce((s, p) => v3.add(s, p), [0, 0, 0]), 1 / n));
    const base = o + anillos.indexOf(ring) * n;
    for (let k = 0; k < n; k++) m.f.push([ctr, base + k, base + (k + 1) % n, col, mode]);
  };
  if (tapar[0]) tapa(anillos[0], colorDe(0, 0));
  if (tapar[1]) tapa(anillos[anillos.length - 1], colorDe(anillos.length - 2, 0));
  return m;
}
// torno: gira un perfil [[radio, altura], ...] alrededor del eje z. sx/sy aplastan (óvalos)
function torno(perfil, n, colorDe, opts = {}) {
  const sx = opts.sx || 1, sy = opts.sy || 1, giro = opts.giro || 0;
  const col = typeof colorDe === 'function' ? colorDe : () => colorDe;
  const anillos = perfil.map(([r, z]) => anillo([0, 0, z], [1, 0, 0], [0, 1, 0], r * sx, r * sy, n, giro));
  return coserAnillos(nuevaMalla(), anillos, col, opts.mode, opts.tapar || [true, true]);
}
// tubo que sigue un camino de puntos con radios; radio 0 al final = punta (cacho, garra, colmillo)
function tubo(camino, radios, n, colorDe, opts = {}) {
  const col = typeof colorDe === 'function' ? colorDe : () => colorDe;
  let prevN = null;
  const anillos = camino.map((p, i) => {
    const t = v3.norm(v3.sub(camino[Math.min(i + 1, camino.length - 1)], camino[Math.max(i - 1, 0)]));
    let nrm = prevN ? v3.sub(prevN, v3.mul(t, v3.dot(prevN, t))) : v3.cross(t, Math.abs(t[2]) < .9 ? [0, 0, 1] : [1, 0, 0]);
    nrm = v3.norm(nrm); prevN = nrm;
    const bi = v3.cross(t, nrm), r = radios[i];
    return anillo(p, nrm, bi, r * (opts.aplanar || 1), r, n);
  });
  return coserAnillos(nuevaMalla(), anillos, col, opts.mode, opts.tapar || [true, false]);
}
// cono de la base a la punta
const cono = (base, punta, r, n, col, mode) => tubo([base, punta], [r, 0], n, col, { mode, tapar: [true, false] });
// curva suave por puntos de control (para cachos curvos, colas, llamas)
function curva(ctrl, pasos) {
  const out = [];
  for (let s = 0; s <= pasos; s++) {
    const t = s / pasos * (ctrl.length - 1), i = Math.min(Math.floor(t), ctrl.length - 2), f = t - i;
    const p0 = ctrl[Math.max(i - 1, 0)], p1 = ctrl[i], p2 = ctrl[i + 1], p3 = ctrl[Math.min(i + 2, ctrl.length - 1)];
    out.push([0, 1, 2].map(k => .5 * (2 * p1[k] + (-p0[k] + p2[k]) * f + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * f * f + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * f * f * f)));
  }
  return out;
}
// lámina plana con grosor: un polígono [[u,v]...] en el plano (origen, ejeU, ejeV), extruido a lo largo de su normal
function lamina(poly, grosor, origen, U, Vv, col, mode) {
  const m = nuevaMalla(), N = v3.mul(v3.norm(v3.cross(U, Vv)), grosor / 2), n = poly.length;
  const P = ([u, v], s) => v3.add(v3.add(origen, v3.add(v3.mul(U, u), v3.mul(Vv, v))), v3.mul(N, s));
  poly.forEach(q => m.v.push(P(q, 1)));
  poly.forEach(q => m.v.push(P(q, -1)));
  for (const [a, b, c] of orejas(poly)) m.f.push([a, b, c, col, mode, 1], [a + n, c + n, b + n, col, mode, 1]);
  for (let k = 0; k < n; k++) { const j = (k + 1) % n; m.f.push([k, j, j + n, col, mode, 1], [k, j + n, k + n, col, mode, 1]); }
  return m;
}
// triangula un polígono simple (también cóncavo) cortando "orejas"
function orejas(poly) {
  const idx = poly.map((_, i) => i), out = [];
  const area = poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
  const sg = area > 0 ? 1 : -1;
  const cruz = (a, b, c) => ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) * sg;
  let guard = 0;
  while (idx.length > 3 && guard++ < 5000) {
    let corte = false;
    for (let k = 0; k < idx.length; k++) {
      const ia = idx[(k + idx.length - 1) % idx.length], ib = idx[k], ic = idx[(k + 1) % idx.length];
      const a = poly[ia], b = poly[ib], c = poly[ic];
      if (cruz(a, b, c) <= 0) continue;
      const dentro = idx.some(j => j !== ia && j !== ib && j !== ic && cruz(a, b, poly[j]) > 0 && cruz(b, c, poly[j]) > 0 && cruz(c, a, poly[j]) > 0);
      if (dentro) continue;
      out.push([ia, ib, ic]); idx.splice(k, 1); corte = true; break;
    }
    if (!corte) break;
  }
  if (idx.length === 3) out.push([idx[0], idx[1], idx[2]]);
  return out;
}
// letras de bloque (3×5) extruidas, para números y letreros como "2026"
const LETRAS = {
  '0': ['###', '#.#', '#.#', '#.#', '###'], '1': ['.#.', '##.', '.#.', '.#.', '###'], '2': ['###', '..#', '###', '#..', '###'],
  '3': ['###', '..#', '.##', '..#', '###'], '4': ['#.#', '#.#', '###', '..#', '..#'], '5': ['###', '#..', '###', '..#', '###'],
  '6': ['###', '#..', '###', '#.#', '###'], '7': ['###', '..#', '.#.', '.#.', '.#.'], '8': ['###', '#.#', '###', '#.#', '###'],
  '9': ['###', '#.#', '###', '..#', '###'],
};
function texto3d(str, celda, grosor, origen, U, Vv, col, mode) {
  const partes = [];
  // cada tramo seguido de una fila es una sola pieza, para que no se vean costuras entre celdas
  [...str].forEach((ch, n) => (LETRAS[ch] || []).forEach((fila, r) => {
    for (const m of fila.matchAll(/#+/g)) {
      const u0 = (n * 4 + m.index) * celda, u1 = u0 + m[0].length * celda, v = (4 - r) * celda;
      partes.push(lamina([[u0, v], [u1, v], [u1, v + celda], [u0, v + celda]], grosor, origen, U, Vv, col, mode));
    }
  }));
  return unir(...partes);
}

/* ---------- puente con Blender: archivos .obj ---------- */
// lee un .obj (y su .mtl) exportado desde Blender. "s 0" = caras planas, "s 1" = suaves.
// Los colores salen del color difuso (Kd) de cada material. Ejes: los mismos de Blender (Z arriba, X adelante).
function cargarOBJ(obj, mtl = '') {
  const colores = {};
  let cur = null;
  for (const linea of mtl.split(/\r?\n/)) {
    const t = linea.trim().split(/\s+/);
    if (t[0] === 'newmtl') cur = t.slice(1).join(' ');
    else if (t[0] === 'Kd' && cur) colores[cur] = t.slice(1, 4).map(v => Math.round(Math.pow(+v, 1 / 2.2) * 255)); // Blender guarda color lineal
  }
  const m = nuevaMalla();
  let col = [200, 200, 200], plano = 0;
  for (const linea of obj.split(/\r?\n/)) {
    const t = linea.trim().split(/\s+/);
    if (t[0] === 'v') m.v.push([+t[1], +t[2], +t[3]]);
    else if (t[0] === 'usemtl') { const nm = t.slice(1).join(' '); col = colores[nm] || (nm.match(/^c_(\d+)_(\d+)_(\d+)/) || []).slice(1, 4).map(Number); if (!col.length) col = [200, 200, 200]; }
    else if (t[0] === 's') plano = t[1] === '0' || t[1] === 'off' ? 1 : 0;
    else if (t[0] === 'f') {
      const idx = t.slice(1).map(q => { const i = parseInt(q, 10); return i < 0 ? m.v.length + i : i - 1; });
      for (let k = 1; k < idx.length - 1; k++) m.f.push([idx[0], idx[k], idx[k + 1], col, undefined, plano]);
    }
  }
  return m;
}
// escribe una malla como .obj + .mtl para abrirla y editarla en Blender
function aOBJ(m, nombre) {
  const mats = new Map(), lineas = [`# ${nombre}: exportado desde Bogotá en píxeles`, `mtllib ${nombre}.mtl`, `o ${nombre}`];
  for (const p of m.v) lineas.push(`v ${p[0].toFixed(4)} ${p[1].toFixed(4)} ${p[2].toFixed(4)}`);
  let matAct = null, sAct = null;
  for (const f of m.f) {
    const c = f[3].map(v => Math.round(v)), nm = `c_${c[0]}_${c[1]}_${c[2]}`;
    mats.set(nm, c);
    if (nm !== matAct) { lineas.push(`usemtl ${nm}`); matAct = nm; }
    const s = f[5] ? '0' : '1';
    if (s !== sAct) { lineas.push(`s ${s}`); sAct = s; }
    lineas.push(`f ${f[0] + 1} ${f[1] + 1} ${f[2] + 1}`);
  }
  const mtl = [...mats].map(([nm, c]) => `newmtl ${nm}\nKd ${c.map(v => Math.pow(v / 255, 2.2).toFixed(4)).join(' ')}\n`).join('\n');
  return { obj: lineas.join('\n') + '\n', mtl };
}
// los modelos que el anfitrión (render.mjs o el editor) cargó desde la carpeta modelos/
const MODELOS = window.PP_MODELOS || {};
// usa el modelo de Blender si existe; si no, el que está hecho en código
function modelo(nombre, hacer) {
  const md = MODELOS[nombre];
  if (md) return cargarOBJ(md.obj, md.mtl || '');
  return hacer();
}
