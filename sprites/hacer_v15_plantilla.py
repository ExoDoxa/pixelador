"""Saca sprites/v15_plantilla.js a partir de v14_plantilla.js: carroza sola como sprite, fondo hecho por código
(calle empedrada, andén y casas), fraile y niños por código sobre la carroza, danzantes aparte, y la carroza pasa completa."""
L = open('sprites/v14_plantilla.js', encoding='utf8').read().split('\n')


def idx(pref, start=0):
    for i in range(start, len(L)):
        if L[i].lstrip().startswith(pref): return i
    raise SystemExit('no: ' + pref)


i = idx('// Contra viento y marea, v14'); L[i] = '// Contra viento y marea, v15: la carroza sola como sprite (referencias/contra-viento/carroza-sola.webp) sobre un fondo hecho por código.'
i = idx('const FONDO = capa('); L[i] = "const CARROZA = capa('__CARROZA__'), FRENTE = capa('__FRENTE__'), DER = capa('__DERECHA__'), DANZA = capa('__DANZA__');"
i = idx('const BAILAN ='); L[i] = "const BAILAN = [[345, 306, 13, 28], [372, 272, 12, 27], [391, 296, 12, 28]];"

# ---------- fondo por código ----------
i = idx('/* ---------- el juego ---------- */')
L.insert(i, r'''/* ---------- el fondo, por código: calle empedrada, andén y una fila de casas ---------- */
const lejos = x => 232 + (x - 305) * .41, cercaL = x => 203 + (x - 85) * .41;
const FP = new Uint32Array(N); // 0 = nada (queda el blanco del papel)
const CASAS = [
  { x0: 22, x1: 104, h: 70, muro: [238, 232, 216], techo: [176, 78, 54], madera: [112, 70, 44], pisos: 2 },
  { x0: 104, x1: 186, h: 92, muro: [236, 190, 84], techo: [150, 66, 50], madera: [70, 96, 70], pisos: 2 },
  { x0: 186, x1: 262, h: 76, muro: [226, 232, 236], techo: [176, 78, 54], madera: [50, 90, 140], pisos: 2 },
  { x0: 262, x1: 326, h: 104, muro: [224, 150, 130], techo: [140, 62, 48], madera: [96, 60, 40], pisos: 3 },
  { x0: 326, x1: 470, h: 172, muro: [214, 208, 198], techo: [96, 92, 104], madera: [70, 66, 80], pisos: 4, moderna: true },
];
function hornear() {
  const pon = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < IW && y < IH) FP[y * IW + x] = c; };
  const tono = (c, k) => rgb(clamp(c[0] * k, 0, 255), clamp(c[1] * k, 0, 255), clamp(c[2] * k, 0, 255));
  // casas, de izquierda a derecha: costado, fachada y techo de teja
  for (const [n, c] of CASAS.entries()) {
    const an = c.x1 - c.x0, alto = c.h / c.pisos, base = x => lejos(x) - 10;
    for (let k = 0; k < 26; k++) for (let v = 0; v < c.h; v++) pon(c.x1 + k, base(c.x1) - k * .45 - v, tono(c.muro, .62 - (hash(k, v) < .25 ? .05 : 0)));   // costado en sombra
    for (let x = c.x0; x < c.x1; x++) for (let v = 0; v <= c.h; v++) {
      const u = x - c.x0, y = base(x) - v, piso = Math.floor(v / alto), vv = v - piso * alto, col = Math.floor(u / 20), uu = u - col * 20, impar = (col + n) % 2;
      let k = 1 - (hash(x * 3 + n, v) < .18 ? .04 : 0) - (v < 5 ? .2 : 0) + (u < 2 ? .06 : 0) - (u > an - 3 ? .12 : 0), q = c.muro;
      if (u === 0 || u === an - 1 || v === c.h) { q = c.muro; k = .5; }
      else if (v < 5) { q = [150, 144, 150]; k = 1 - (hash(x, 7) < .3 ? .08 : 0); }                         // zócalo de piedra
      else if (uu >= 5 && uu < 16 && u < an - 4) {
        const puerta = piso === 0 && impar, y0 = puerta ? 0 : alto * .28, y1 = alto * (puerta ? .8 : .82);
        if (vv >= y0 && vv < y1) {
          if (uu === 5 || uu === 15 || vv >= y1 - 1 || (!puerta && vv < y0 + 1)) { q = c.madera; k = .8; }
          else if (puerta) { q = c.madera; k = uu === 10 ? .7 : 1 + (vv % 6 < 1 ? -.15 : 0); }
          else if (uu === 10 || Math.abs(vv - (y0 + y1) / 2) < .6) { q = c.madera; k = 1.1; }                 // cruz de la ventana
          else { q = c.moderna ? [70, 96, 140] : [44, 52, 86]; k = ((uu + vv * .9 + col * 5) % 13 < 3 ? 1.5 : 1) * (hash(col + n * 9, piso) < .3 ? 1.9 : 1); } // vidrio, algunas con luz
        } else if (!puerta && piso > 0 && vv >= alto * .16 && vv < y0) { q = c.madera; k = vv < alto * .2 || uu % 2 ? 1 : .6; }   // balconcito
      }
      else if (piso > 0 && vv < 1.2) { q = c.muro; k = .78; }                                               // cornisa entre pisos
      pon(x, y, tono(q, k));
    }
    for (let x = c.x0 - 2; x < c.x1 + 2; x++) for (let k = 0; k < (c.moderna ? 6 : 15); k++) {                 // techo
      const y = base(x) - c.h - 1 - k * .5, xx = x + k * 1.05;
      pon(xx, y, tono(c.techo, k === 0 ? .62 : (Math.round(xx - k * .1) % 4 === 0 ? .78 : 1) + (hash(x, k) < .2 ? .12 : 0)));
    }
    if (c.moderna) for (const u of [18, 58, 100]) for (let v = 30; v < 82; v++) for (let w = 0; w < 9; w++)   // pendones del carnaval
      pon(c.x0 + u + w, base(c.x0 + u + w) - c.h + 100 - (82 - v) + 30, tono([[214, 60, 70], [240, 196, 60], [60, 150, 170]][(u >> 3) % 3], v > 76 && (w < 2 || w > 6) ? 0 : ((v + w) % 7 < 2 ? 1.25 : 1)));
  }
  for (let x = 0; x < IW; x++) {
    const yL = lejos(x), yC = x <= 348 ? cercaL(x) + 24 : Math.min(cercaL(x) + 78, 380 - (x - 372) * .5);
    const izq = -40 - x * .47, der = 372 - (x - 380) * .47;   // los dos extremos de la calle, cortados en diagonal
    for (let y = Math.floor(yL - 10); y <= yC; y++) {
      const borde = Math.min(y - izq, der - y);
      if (borde < 0 || (borde < 6 && hash(x, y) > borde / 6)) continue;
      if (y < yL - 1) { const w = y + .41 * x; pon(x, y, tono([208, 202, 196], (Math.floor(w) % 16 === 0 ? .8 : 1) - (hash(x, y) < .2 ? .05 : 0))); continue; }   // andén
      if (y < yL + 2) { pon(x, y, rgb(118, 110, 130)); continue; }                                              // sardinel
      const v = y - .41 * x, w = y + .41 * x, fila = Math.floor(v / 5), wo = w + (fila % 2) * 7, cl = Math.floor(wo / 14);
      const junta = v - fila * 5 < 1 || wo - cl * 14 < 1, h = hash(fila * 7 + 3, cl);
      let c = junta ? rgb(108, 100, 124) : tono([[170, 162, 180], [152, 144, 166], [140, 132, 154], [182, 174, 190]][Math.floor(h * 4)], 1 - (hash(x, y) < .15 ? .07 : 0));
      if (y > yC - 5 && hash(x, y + 9) > (yC - y) / 5) continue;
      if (hash(x * 5, y * 3) < .012) c = CONFETI[Math.floor(hash(x, y * 7) * CONFETI.length)];
      pon(x, y, c);
    }
  }
}
// en el suelo, debajo de la carroza: hasta dónde llega cada columna del sprite (para la sombra)
const PISO_C = new Int16Array(IW).fill(-1);
''')
i = idx('const CONFETI ='); conf = L.pop(i); j = idx('/* ---------- el fondo, por código'); L.insert(j, conf)

# ---------- recorrido ----------
i = idx('function paso(t) {'); j = idx('function draw() {', i)
L[i:j] = '''function paso(t) {
  // llega rodando desde la izquierda, pasa despacio frente al balcón y sigue su camino hasta salir por la derecha
  const u = t % CICLO, e = x => x * x * (3 - 2 * x);
  if (u < 3.4) return -440 * (1 - e(u / 3.4));
  if (u < 10.6) return (u - 3.4) * 2.2;
  return 16 + 460 * ((u - 10.6) / 3.4) ** 1.7;
}'''.split('\n')

# ---------- dibujo ----------
i = idx('const blanco = PAL[FONDO.base[0]];'); L[i] = '''  const blanco = rgb(254, 254, 254);
  const pt = (x, y, c) => { const xx = Math.round(x) + X0, yy = Math.round(y) + Y0; if (xx >= 0 && yy >= 0 && xx < W && yy < H) pix[yy * W + xx] = c; };
  const bq = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) pt(x + i, y + j, c); };'''
i = idx('// fondo: la tarima y el público de la derecha'); j = idx('pix.fill(blanco);', i)
L[i:j] = ['  // fondo por código (horneado una vez) y, encima, el público de la derecha']
i = idx('pegar(FONDO, 0, 0, 0);')
L[i] = '''  for (let y = 0; y < IH; y++) { const yy = y + Y0; if (yy < 0 || yy >= H) continue; for (let x = 0; x < IW; x++) { const v = FP[y * IW + x]; if (v) pix[yy * W + x + X0] = v; } }
  DER.A.set(DER.base);
  for (const q of DERECHA) bulto(DER, q[0], q[1], 6.5, 11, 0, cabecea(q, tirando.has(q)) * (tirando.has(q) ? 2 : 1));
  pegar(DER, 0, 0, 0);'''
i = idx('// carroza: se anima por dentro'); j = idx('// frente: el público de adelante', i)
L[i:j] = r'''  // carroza: un títere. Se anima por dentro y rueda por la calle
  const p = paso(t), dx = Math.round(p), dy = Math.round(p * .43) + (Math.sin(t * 9) > .3 ? 1 : 0);
  {
    const sn = (v, f = 0) => Math.sin(t * v + f), C_ = CARROZA;
    C_.A.set(C_.base);
    mecer(C_, 158, 322, 96, 0, 4.5, t, 0); mecer(C_, 118, 182, 100, 46, 2.6, t, 2);
    // la muerte gira la cabeza: mira a un lado, cruza y mira al otro. El cráneo se corre un poco y la cara más; todo se ladea en el cuello
    const g = clamp(Math.sin(t * .85) * 1.7, -1, 1), cab = sn(1.7) * 1.5;
    girar(C_, 268, 100, 68, 74, g * .1, 266, 158);
    bulto(C_, 266, 118, 46, 48, g * 4, cab);
    bulto(C_, 268 + g * 4, 124, 27, 27, g * 4, 0);
    bulto(C_, 268 + g * 8, 148 + cab, 22, 11, 0, abre * 4.2);
    // los duendes se asoman
    bulto(C_, 193, 112, 14, 18, sn(2.1) * 1.5, sn(2.6) * 2.5); bulto(C_, 308, 112, 13, 18, sn(2.1, 2) * 1.5, sn(2.6, 2) * 2.5);
    // brazo de atrás: sube y baja desde el hombro, y la mano se abanica en la muñeca
    const a1 = sn(1.25) * .2, [w1x, w1y] = rota(334, 167, 302, 158, a1), [h1x, h1y] = rota(360, 167, 302, 158, a1);
    girar(C_, 346, 166, 56, 36, a1, 302, 158);
    girar(C_, h1x, h1y, 32, 28, sn(2.5, 1) * .32, w1x, w1y);
    // brazo de adelante: baja a agarrar y vuelve; los dedos se cierran
    const a2 = sn(1.05, 1) * .17, [w2x, w2y] = rota(250, 198, 226, 180, a2), [h2x, h2y] = rota(268, 207, 226, 180, a2);
    girar(C_, 258, 202, 40, 36, a2, 226, 180);
    girar(C_, h2x, h2y, 27, 25, sn(2.1) * .28, w2x, w2y);
    // la capa ondea
    bulto(C_, 208, 176, 20, 40, sn(2.4) * 1.8, 0); bulto(C_, 196, 216, 22, 26, sn(2.4, 1) * 1.8, 0);
    // las caras: se ladean, se ríen, la dormida respira; la casita se bambolea
    girar(C_, 97, 127, 27, 31, sn(1.7) * .1, 100, 152); bulto(C_, 97, 129, 22, 24, 0, Math.abs(sn(3.4)) * -2);
    girar(C_, 133, 120, 27, 31, sn(1.5, 2) * .1, 136, 146); bulto(C_, 135, 122, 22, 24, 0, Math.abs(sn(3, 1)) * -2);
    girar(C_, 167, 160, 26, 24, sn(1.2, 4) * .12, 170, 178);
    bulto(C_, 163, 203, 27, 19, 0, sn(1.4, 3) * 1.5);
    girar(C_, 60, 138, 24, 36, sn(2) * .09, 62, 168);
    // olas de la base
    for (let k = 0; k < 4; k++) bulto(C_, 80 + k * 18, 192 + k * 8, 13, 9, sn(2.6, k * 1.1) * 2, 0);
    for (let k = 0; k < 6; k++) bulto(C_, 240 + k * 22, 256 - k * 5, 14, 8, sn(2.6, k * 1.3 + 2) * 2, 0);
    // sombra en el suelo, bajo la base
    for (let x = 0; x < IW; x++) { const yb = PISO_C[x]; if (yb < 0) continue; for (let k = 1; k <= 7; k++) { const xx = x + dx + X0, yy = yb + k + dy + Y0; if (xx >= 0 && xx < W && yy >= 0 && yy < H && bayerAt(xx, yy) > 4 + k) pix[yy * W + xx] = rgb(84, 76, 104); } }
    pegar(C_, dx, dy, 0);
    // los de abajo, por código: el fraile y los niños van parados en la proa, entre las olas, y saludan
    const muneco = (x, y, o, k) => {
      const salta = sn(4 + k * .4, k * 2) > .2 ? 2 : 0, a = o.chico ? 0 : 2; x += dx; y += dy - salta;
      bq(x - 4, y - 16 - a * 2, 9, 17 + a * 2, BORDE);
      if (o.habito) bq(x - 3, y - 10 - a, 7, 10 + a, o.ropa); else { bq(x - 3, y - 5, 3, 5, o.pant); bq(x + 1, y - 5, 3, 5, o.pant); bq(x - 3, y - 10 - a, 7, 5 + a, o.ropa); }
      bq(x - 3, y - 10 - a, 1, 5 + a, BORDE); if (o.habito) bq(x - 3, y - 6, 7, 1, rgb(232, 224, 200));
      bq(x - 2, y - 15 - a * 2, 5, 5 + a, o.piel); bq(x - 2, y - 15 - a * 2, 5, 2, o.pelo); if (o.habito) bq(x - 1, y - 16 - a * 2, 3, 1, o.piel);
      pt(x - 1, y - 12 - a * 2 + 1, BORDE); pt(x + 1, y - 12 - a * 2 + 1, BORDE);
      for (const lado of [-1, 1]) { const hx = x + lado * (5 + Math.round(sn(6 + k, k + lado) * 1.5)), hy = y - 17 - a * 2 + Math.round(sn(5, k * 2 + lado) * 1.5);
        for (let n = 0; n <= 8; n++) { const u = n / 8; bq(Math.round(x + lado * 3 + (hx - x - lado * 3) * u), Math.round(y - 9 - a + (hy - y + 9 + a) * u), 2, 1, o.ropa); }
        bq(hx - 1, hy - 3, 4, 4, BORDE); bq(hx, hy - 2, 2, 2, o.piel); }
    };
    ABAJO.forEach((o, k) => muneco(o.x, o.y, o, k));
    // los danzantes van adelante de la carroza, por la calle
    DANZA.A.set(DANZA.base);
    BAILAN.forEach(([x, y, rx, ry], k) => { girar(DANZA, x, y, rx + 3, ry + 3, (k % 2 ? 1 : -1) * sn(Math.PI * BPS, k) * .22, x, y + ry); bulto(DANZA, x, y, rx + 2, ry + 2, 0, golpe * (k % 2 ? 1 : -1) > .3 ? -3 : 0); });
    pegar(DANZA, dx, dy, 0);
  }'''.split('\n')
i = idx('const euforia ='); L[i] = "  const euforia = clamp(1 - Math.abs(p) / 300, .12, 1);   // con la carroza al frente, todos alzan los brazos"
i = idx('const [x, y, k] = q, capaQ = k >= 40 ? FONDO : FRENTE'); L[i] = L[i].replace('k >= 40 ? FONDO : FRENTE', 'k >= 40 ? DER : FRENTE')
for n in range(len(L)):
    if 'BALCON.y + Math.round(i * .5)' in L[n]: L[n] = L[n].replace('Math.round(i * .5)', 'Math.round(i * .41)')
i = idx('const BALCON ='); L[i] = L[i].replace('{ x: 389, y: 155 }', '{ x: 386, y: 153 }')
L.insert(i + 1, '''const ABAJO = [
  { x: 300, y: 247, habito: true, ropa: rgb(122, 82, 50), piel: rgb(214, 160, 120), pelo: rgb(60, 40, 30) },
  { x: 316, y: 240, chico: true, ropa: rgb(236, 196, 60), pant: rgb(50, 70, 130), piel: rgb(190, 130, 96), pelo: rgb(30, 24, 22) },
  { x: 330, y: 236, chico: true, ropa: rgb(226, 80, 120), pant: rgb(60, 60, 80), piel: rgb(214, 160, 120), pelo: rgb(30, 24, 22) },
  { x: 345, y: 229, chico: true, ropa: rgb(70, 170, 150), pant: rgb(90, 60, 50), piel: rgb(160, 106, 78), pelo: rgb(30, 24, 22) },
  { x: 284, y: 252, chico: true, ropa: rgb(240, 240, 232), pant: rgb(40, 50, 90), piel: rgb(190, 130, 96), pelo: rgb(30, 24, 22) },
];''')
i = idx('reiniciar();', idx('const juego = {')); L.insert(i, "hornear();\nfor (let x = 0; x < IW; x++) for (let y = IH - 1; y >= 0; y--) if (CARROZA.base[y * IW + x] !== 255) { PISO_C[x] = y; break; }")
open('sprites/v15_plantilla.js', 'w', encoding='utf8').write('\n'.join(L))
print('plantilla v15 lista')
