'use strict';
// @escena w=540 h=675 s=10 originY=0
// Contra viento y marea, v14: el juego del bebé de la carioca, ahora con la carroza como títere.
// La ilustración de referencia (pixel art generado con IA) va en tres capas sacadas con sprites/separar_contra_viento.py:
// fondo (calle y edificio), carroza (con los danzantes) y frente (público y valla de adelante). El código las anima:
// la carroza entra por la calle, se queda un rato, se va y vuelve a pasar. En el balcón, por código, un bebé cargado tiene una carioca.
// Juego: mantén presionado para tirar carioca. Un chorrito y alguien del público te responde; si insistes, se arma la guerra,
// todos te tiran y tu carioca se va acabando. En el video juega solo, con un guion.
const FPS_V = SCENE.fps || 30, DUR = SCENE.dur || 14, BPS = 2, EVENTOS = [];
const AUTO = !window.__jugando;
const IW = __W__, IH = __H__, N = IW * IH;
const PALC = __PAL__;
const PAL = __PAL__.map(c => rgb(c[0], c[1], c[2]));
const C = {};
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function deB64(s) {
  const t = new Uint8Array(128); for (let i = 0; i < 64; i++) t[B64.charCodeAt(i)] = i;
  const out = new Uint8Array(Math.floor(s.length * 3 / 4)); let o = 0;
  for (let i = 0; i < s.length; i += 4) {
    const n = t[s.charCodeAt(i)] << 18 | t[s.charCodeAt(i + 1)] << 12 | t[s.charCodeAt(i + 2)] << 6 | t[s.charCodeAt(i + 3)];
    out[o++] = n >> 16; out[o++] = n >> 8 & 255; out[o++] = n & 255;
  }
  return out.subarray(0, N);
}
// cada capa: la imagen original y dos copias de trabajo. 255 = transparente
const capa = b64 => ({ base: deB64(b64), A: new Uint8Array(N), T: new Uint8Array(N) });
const FONDO = capa('__FONDO__'), CARROZA = capa('__CARROZA__'), FRENTE = capa('__FRENTE__');
// corre una zona ovalada de una capa (Dx, Dy píxeles); hacia el borde el corrimiento baja a cero
function bulto(L, cx, cy, rx, ry, Dx, Dy) {
  Dx = Math.round(Dx * 2) / 2; Dy = Math.round(Dy * 2) / 2;
  if (!Dx && !Dy) return;
  L.T.set(L.A);
  for (let y = Math.max(0, Math.floor(cy - ry)); y <= Math.min(IH - 1, Math.ceil(cy + ry)); y++) for (let x = Math.max(0, Math.floor(cx - rx)); x <= Math.min(IW - 1, Math.ceil(cx + rx)); x++) {
    let w = 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2; if (w <= 0) continue;
    w = Math.min(1, w * 3);
    L.T[y * IW + x] = L.A[clamp(y - Math.round(Dy * w), 0, IH - 1) * IW + clamp(x - Math.round(Dx * w), 0, IW - 1)];
  }
  const tmp = L.A; L.A = L.T; L.T = tmp;
}
// gira una zona ovalada alrededor de un eje (px, py), como una pieza de títere: en el centro gira "ang" radianes y hacia el borde, nada.
// Así la mano rota en la muñeca y el brazo en el hombro sin que la imagen se rompa
function girar(L, cx, cy, rx, ry, ang, px, py) {
  if (Math.abs(ang) < .004) return;
  L.T.set(L.A);
  for (let y = Math.max(0, Math.floor(cy - ry)); y <= Math.min(IH - 1, Math.ceil(cy + ry)); y++) for (let x = Math.max(0, Math.floor(cx - rx)); x <= Math.min(IW - 1, Math.ceil(cx + rx)); x++) {
    let w = 1 - ((x - cx) / rx) ** 2 - ((y - cy) / ry) ** 2; if (w <= 0) continue;
    const a = -ang * Math.min(1, w * 2.5), c = Math.cos(a), s = Math.sin(a), dx = x - px, dy = y - py;
    L.T[y * IW + x] = L.A[clamp(Math.round(py + dx * s + dy * c), 0, IH - 1) * IW + clamp(Math.round(px + dx * c - dy * s), 0, IW - 1)];
  }
  const tmp = L.A; L.A = L.T; L.T = tmp;
}
const rota = (x, y, px, py, a) => [px + (x - px) * Math.cos(a) - (y - py) * Math.sin(a), py + (x - px) * Math.sin(a) + (y - py) * Math.cos(a)];
function mecer(L, x0, x1, yPie, yTope, fuerza, t, fase) {
  L.T.set(L.A);
  for (let y = yTope; y < yPie; y++) {
    const alto = (yPie - y) / (yPie - yTope);
    for (let x = x0; x < x1; x++) {
      const orilla = clamp(Math.min(x - x0, x1 - x) / 14, 0, 1);
      L.T[y * IW + x] = L.A[y * IW + clamp(x - Math.round(Math.sin(t * 2.2 + y * .07 + fase) * fuerza * alto * orilla), x0, x1 - 1)];
    }
  }
  const tmp = L.A; L.A = L.T; L.T = tmp;
}
// público: [x, y de la cabeza, semilla]. Los de adelante están en la capa del frente; los de la derecha, en el fondo
const ADELANTE = [], DERECHA = [];
for (let k = 0; k < 25; k++) { const x = 88 + k * 10.6; ADELANTE.push([x, 212 + (x - 80) * .52, k]); }
for (let k = 0; k < 7; k++) DERECHA.push([446 + k * 9.6, 283 + k * 6.6, k + 40]);
const TIRADORES = [...ADELANTE.filter((_, k) => k % 2 === 0), ...DERECHA.filter((_, k) => k % 2 === 0)];
const BAILAN = [[345, 300, 13, 24], [372, 268, 12, 22], [391, 297, 12, 24]];
const CONFETI = [[236, 60, 120], [250, 200, 50], [60, 160, 230], [130, 210, 90], [200, 90, 220], [250, 130, 50]].map(c => rgb(c[0], c[1], c[2]));
const ESPUMA = [[252, 252, 248], [240, 232, 210], [226, 214, 186], [255, 255, 255]].map(c => rgb(c[0], c[1], c[2]));
const BALCON = { x: 389, y: 155 }, BOQUILLA = [407, 134], BEBE = [420, 135];
const PIEL = [[204, 150, 112], [222, 172, 134], [150, 100, 72]].map(c => rgb(c[0], c[1], c[2])), TARRO = rgb(226, 50, 60), TAPA = rgb(250, 250, 250);
// el carnaval por su cuenta: de vez en cuando alguien del público saca la carioca y tira al aire o a la carroza
const BORDE = rgb(34, 26, 40), MANGAS = [[236, 232, 220], [214, 60, 70], [240, 196, 60], [60, 150, 170], [226, 110, 160], [236, 130, 50], [120, 90, 170]].map(c => rgb(c[0], c[1], c[2]));
const festeja = (i, t) => { const w = t / 2.6 + hash(i, 7); return hash(i, 20 + Math.floor(w)) < .3 && (w % 1) < .45; };

/* ---------- el juego ---------- */
const PASO = 1 / 30, GRAV = 80;
let semilla = 1;
const azar = () => (semilla = (semilla * 1664525 + 1013904223) >>> 0) / 4294967296;
const G = {};
function reiniciar() {
  semilla = 7 + (SCENE.semilla || 0);
  Object.assign(G, { t: 0, apretado: false, gasto: 0, rafaga: 0, tiros: [], parts: [], pegotes: [], espuma: 0, guerra: false, primero: false, mensaje: AUTO ? '' : 'mantén presionado para tirar carioca' });
}
// el guion del video: un chorrito, una ráfaga larga y después no suelta
const guion = t => (t > .8 && t < 1.2) || (t > 2.2 && t < 5.4) || (t > 6.6 && t < 13.2);
// n personas del público van a responder: cada una espera un rato distinto y tira durante "dura" segundos
function agendar(n, esperaMax, dura) {
  const libres = TIRADORES.map((_, i) => i).filter(i => !G.tiros.some(q => q.i === i && q.fin > G.t));
  for (let k = 0; k < n && libres.length; k++) {
    const i = libres.splice(Math.floor(azar() * libres.length), 1)[0], ini = G.t + .25 + azar() * esperaMax;
    G.tiros.push({ i, ini, fin: ini + dura * (.7 + azar() * .6) });
  }
}
function chorro(x, y, vx, vy, deBebe) {
  if (G.parts.length > 900) return;
  G.parts.push({ x, y, vx: vx + (azar() - .5) * 26, vy: vy + (azar() - .5) * 26, vida: 1.1 + azar() * .9, c: Math.floor(azar() * 4), deBebe });
}
function update(dt) {
  G.t += dt;
  const tira = AUTO ? guion(G.t % CICLO) : G.apretado;
  const presion = G.gasto < 9 ? 1 : Math.max(.1, 1 - (G.gasto - 9) / 4);
  G.presion = presion; G.tira = tira;
  if (tira) {
    G.gasto += dt; G.rafaga += dt;
    for (let k = 0; k < 5; k++) if (azar() < presion) chorro(BOQUILLA[0], BOQUILLA[1], -95 * (.45 + presion * .55), -30 * presion, true);
    if (!G.primero && G.gasto >= 6.5) { G.primero = true; agendar(1, .1, 2.4); G.mensaje = '¡te vieron!'; }   // uno te tira aunque sigas
    if (!G.guerra && G.gasto >= 8.5) { G.guerra = true; agendar(TIRADORES.length, .7, 4.5); G.mensaje = '¡guerra de carioca!'; } // todos
    if (presion < .3) G.mensaje = 'se acabó la carioca…';
  } else if (G.rafaga > 0) { // acaba de soltar: el público responde según cuánto lleva tirando
    if (presion > .3) {
      if (G.gasto < 3) agendar(1, 1.2, .9);
      else if (G.gasto < 6.5) agendar(2 + Math.floor(azar() * 2), 2.6, 1.3);
      else if (!G.guerra) agendar(5, 1, 2.6);
      if (!AUTO && !G.guerra) G.mensaje = G.gasto < 3 ? 'alguien te respondió' : 'ya son varios…';
    }
    G.rafaga = 0;
  }
  for (const q of G.tiros) if (G.t >= q.ini && G.t < q.fin) {
    const [x, y0] = TIRADORES[q.i], y = y0 - 6, T = .85, bx = BEBE[0] + (azar() - .5) * 16, by = BEBE[1] + (azar() - .5) * 20;
    if (azar() < .8) chorro(x, y - 9, (bx - x) / T, (by - (y - 9)) / T - GRAV * T / 2, false);
  }
  TIRADORES.forEach(([x, y], i) => { if (festeja(i, G.t)) for (let n = 0; n < 2; n++) if (azar() < .6) chorro(x - 6, y - 22, (hash(i, 9) - .6) * 70, -70 - hash(i, 8) * 30, false); });
  G.tiros = G.tiros.filter(q => q.fin > G.t);
  for (const p of G.parts) {
    p.vy += GRAV * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vida -= dt;
    if (!p.deBebe && Math.abs(p.x - BEBE[0]) < 9 && Math.abs(p.y - BEBE[1]) < 13) { // le dieron al bebé: la espuma se queda pegada un rato
      p.vida = 0; G.espuma++;
      if (G.pegotes.length < 90) G.pegotes.push({ x: BEBE[0] - 16 + azar() * 26, y: BEBE[1] - 14 + azar() * 38, vida: 2.5 + azar() * 2, c: Math.floor(azar() * 4) });
    }
  }
  G.parts = G.parts.filter(p => p.vida > 0 && p.y < IH + 20);
  for (const g of G.pegotes) g.vida -= dt;
  G.pegotes = G.pegotes.filter(g => g.vida > 0);
}

/* ---------- dibujo ---------- */
const CICLO = 14; // cada cuánto vuelve a pasar la carroza
// posición de la carroza sobre la calle (0 = donde está en la ilustración): entra, se queda, se va
function paso(t) {
  // entra rodando un tramo corto, se queda en su sitio (ahí calza exacto con el público) y al final sigue su camino
  const u = t % CICLO, e = x => x * x * (3 - 2 * x);
  if (u < 1.8) return -150 * (1 - e(u / 1.8));
  if (u < 12.2) return 0;
  return 150 * e((u - 12.2) / 1.8);
}
function draw() {
  const t = G.t, golpe = Math.sin(t * Math.PI * BPS), abre = Math.sin(t * Math.PI * BPS / 2) * .5 + .5;
  const X0 = Math.round((W - IW) / 2), Y0 = Math.round((H - IH) / 2) + 14;
  const blanco = PAL[FONDO.base[0]];
  const cabecea = ([x, y, k], sube) => Math.sin(t * (2.4 + hash(k, 1) * 2.2) + hash(k, 2) * 6.283) > .35 || sube ? -1 : 0;
  const tirando = new Set(G.tiros.filter(q => t >= q.ini).map(q => TIRADORES[q.i]));
  // fondo: la tarima y el público de la derecha
  FONDO.A.set(FONDO.base);
  bulto(FONDO, 385, 231, 24, 15, 0, golpe > .3 ? -1 : 0);
  for (const p of DERECHA) bulto(FONDO, p[0], p[1], 6.5, 11, 0, cabecea(p, tirando.has(p)) * (tirando.has(p) ? 2 : 1));
  pix.fill(blanco);
  const pegar = (L, dx, dy, corte) => {
    for (let y = 0; y < IH; y++) { const yy = y + Y0 + dy; if (yy < 0 || yy >= H) continue; for (let x = 0; x < IW; x++) { const v = L.A[y * IW + x]; if (v === 255) continue; const xx = x + X0 + dx; if (xx < 0 || xx >= W) continue; if (corte && bayerAt(xx, yy) < corte) continue; pix[yy * W + xx] = PAL[v]; } }
  };
  pegar(FONDO, 0, 0, 0);
  // carroza: se anima por dentro y se corre por la calle; lejos del centro se deshace en tramado
  const p = paso(t);
  if (p < 900) {
    CARROZA.A.set(CARROZA.base);
    const sn = (v, f = 0) => Math.sin(t * v + f), C_ = CARROZA;
    // toda la carroza se balancea sobre sus ruedas
    girar(C_, 215, 170, 230, 190, sn(1.7) * .012, 215, 270);
    mecer(C_, 164, 306, 98, 4, 4.5, t, 0); mecer(C_, 128, 190, 100, 58, 2.6, t, 2);
    // la muerte gira la cabeza: se queda mirando a un lado, cruza y mira al otro. El cráneo se corre un poco, la cara más
    // (así parece que voltea) y todo se ladea en el cuello. La quijada muerde al ritmo
    const g = clamp(Math.sin(t * .85) * 1.7, -1, 1), cab = sn(1.7) * 1.5;
    girar(C_, 270, 104, 66, 72, g * .1, 268, 162);
    bulto(C_, 268, 122, 46, 48, g * 4, cab);
    bulto(C_, 270 + g * 4, 128, 27, 27, g * 4, 0);
    bulto(C_, 272 + g * 8, 156 + cab, 21, 10, 0, abre * 4.2);
    // los duendes se asoman
    bulto(C_, 218, 122, 13, 17, sn(2.1) * 1.5, sn(2.6) * 2.5); bulto(C_, 311, 118, 12, 17, sn(2.1, 2) * 1.5, sn(2.6, 2) * 2.5);
    // brazo de atrás: sube y baja desde el hombro, y la mano se abanica en la muñeca
    const a1 = sn(1.25) * .2, [w1x, w1y] = rota(340, 164, 312, 150, a1), [h1x, h1y] = rota(364, 165, 312, 150, a1);
    girar(C_, 350, 162, 54, 36, a1, 312, 150);
    girar(C_, h1x, h1y, 30, 26, sn(2.5, 1) * .32, w1x, w1y);
    // brazo de adelante: baja a agarrar y vuelve; los dedos se cierran
    const a2 = sn(1.05, 1) * .17, [w2x, w2y] = rota(262, 204, 246, 184, a2), [h2x, h2y] = rota(275, 222, 246, 184, a2);
    girar(C_, 266, 208, 38, 38, a2, 246, 184);
    girar(C_, h2x, h2y, 25, 25, sn(2.1) * .28, w2x, w2y);
    // la capa ondea
    bulto(C_, 222, 205, 20, 44, sn(2.4) * 1.8, 0); bulto(C_, 205, 240, 22, 26, sn(2.4, 1) * 1.8, 0);
    // las caras: se ladean, se ríen, la dormida respira; la casita se bambolea
    girar(C_, 112, 128, 26, 30, sn(1.7) * .1, 114, 152); bulto(C_, 112, 130, 22, 24, 0, Math.abs(sn(3.4)) * -2);
    girar(C_, 148, 118, 26, 30, sn(1.5, 2) * .1, 150, 142); bulto(C_, 150, 120, 22, 24, 0, Math.abs(sn(3, 1)) * -2);
    girar(C_, 170, 163, 25, 23, sn(1.2, 4) * .12, 172, 180);
    bulto(C_, 172, 205, 26, 18, 0, sn(1.4, 3) * 1.5);
    girar(C_, 76, 132, 22, 34, sn(2) * .09, 78, 160);
    for (let k = 0; k < 6; k++) bulto(C_, 70 + k * 22, 190 + k * 9, 14, 9, sn(2.6, k * 1.1) * 2, 0);
    for (let k = 0; k < 4; k++) bulto(C_, 255 + k * 26, 250 - k * 3, 15, 8, sn(2.6, k * 1.3 + 2) * 2, 0);
    // el fraile y los niños saltan; los danzantes se mecen desde los pies y brincan
    [[292, 215], [306, 208], [320, 222], [334, 212], [300, 235], [328, 238]].forEach(([x, y], k) => bulto(C_, x, y, 8, 13, 0, sn(4 + k * .4, k * 2) > .2 ? -2 : 0));
    BAILAN.forEach(([x, y, rx, ry], k) => { girar(C_, x, y, rx + 3, ry + 3, (k % 2 ? 1 : -1) * sn(Math.PI * BPS, k) * .22, x, y + ry); bulto(C_, x, y, rx + 2, ry + 2, 0, golpe * (k % 2 ? 1 : -1) > .3 ? -3 : 0); });
    const bamboleo = Math.abs(p) > 20 ? Math.round(Math.sin(t * 9) * .8) : 0; // cuando rueda, tiembla
    pegar(CARROZA, Math.round(p), Math.round(p * .41) + bamboleo, clamp((Math.abs(p) - 15) / 135, 0, 1));
  }
  // frente: el público de adelante
  FRENTE.A.set(FRENTE.base);
  const festejan = new Set(TIRADORES.filter((_, i) => festeja(i, t)));
  const euforia = p < 900 ? clamp(1 - Math.abs(p) / 260, .12, 1) : .12;   // con la carroza al frente, todos alzan los brazos
  const alza = q => { const f = Math.sin(t * (1.1 + hash(q[2], 4) * .9) + hash(q[2], 5) * 6.283) * .5 + .5; return tirando.has(q) || festejan.has(q) || f < euforia * .62; };
  for (const q of ADELANTE) bulto(FRENTE, q[0], q[1], 7, 12, 0, (cabecea(q, 0) || (alza(q) && Math.sin(t * 8 + q[2]) > 0 ? -1 : 0)) * 2);
  pegar(FRENTE, 0, 0, 0);
  // los brazos del público, por código: suben, se agitan, y el que tira lleva el tarro de carioca en la mano
  const punto = (x, y, c) => { const xx = Math.round(x) + X0, yy = Math.round(y) + Y0; if (xx >= 0 && yy >= 0 && xx < W && yy < H) pix[yy * W + xx] = c; };
  const bloque = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) punto(x + i, y + j, c); };
  for (const q of [...DERECHA, ...ADELANTE]) {
    if (!alza(q)) continue;
    const [x, y, k] = q, capaQ = k >= 40 ? FONDO : FRENTE, tiene = tirando.has(q) || festejan.has(q), piel = PIEL[k % 3];
    // la manga sale del color de la ropa de esa persona, un poco aclarado para que se lea
    const m = capaQ.base[clamp(Math.round(y + 13), 0, IH - 1) * IW + Math.round(x)], cm = m === 255 ? [120, 90, 130] : PALC[m];
    const manga = rgb(Math.min(255, cm[0] * 1.1 + 30), Math.min(255, cm[1] * 1.1 + 30), Math.min(255, cm[2] * 1.1 + 30));
    for (const lado of [-1, 1]) {
      const agita = Math.sin(t * (5 + hash(k, 6) * 3) + k + lado), sube = tiene && lado < 0 ? 3 : 0;
      const hx = Math.round(x + lado * (4.5 + agita * 2.5)), hy = Math.round(y - 9 - sube + Math.cos(t * 6 + k * 2 + lado) * 2), ox = x + lado * 3, oy = y + 6;
      for (let n = 0; n <= 16; n++) { const u = n / 16, bx = Math.round(ox + (hx - ox) * u), by = Math.round(oy + (hy - oy) * u); punto(bx + (lado > 0 ? 2 : -1), by, BORDE); bloque(bx, by, 2, 1, manga); }
      bloque(hx - 1, hy - 4, 4, 4, BORDE); bloque(hx, hy - 3, 2, 3, piel);
      if (tiene && lado < 0) { bloque(hx - 1, hy - 10, 4, 7, BORDE); bloque(hx, hy - 9, 2, 6, TARRO); bloque(hx, hy - 9, 2, 1, TAPA); }
    }
  }
  // el balcón, quien carga al bebé y el bebé con su carioca: todo por código
  const cuad = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const xx = x + i + X0, yy = y + j + Y0; if (xx >= 0 && yy >= 0 && xx < W && yy < H) pix[yy * W + xx] = c; } };
  const cu = (x, y, w, h, c) => cuad(403 + (x - 403) * 2, 161 + (y - 161) * 2, w * 2, h * 2, c);   // el grupo del balcón va al doble
  const col = (r, g, b) => rgb(r, g, b), sube = G.tira ? -1 : 0, mece = Math.round(Math.sin(t * 3) * .5);
  for (let i = 0; i < 56; i++) { const x = BALCON.x + i, y = BALCON.y + Math.round(i * .5); cuad(x, y, 1, 3, col(206, 202, 194)); cuad(x, y + 3, 1, 4, col(96, 92, 100)); }
  cu(403, 146, 8, 15, col(150, 44, 46)); cu(403, 151, 8, 2, col(226, 212, 184)); cu(403, 156, 8, 1, col(226, 212, 184)); // ruana con franjas
  cu(404, 140, 6, 6, col(204, 150, 112)); cu(404, 139, 6, 2, col(30, 24, 22)); cu(403, 138, 8, 1, col(58, 48, 44)); cu(405, 136, 4, 2, col(58, 48, 44)); // cabeza y sombrero
  cuad(405, 121, 2, 2, col(40, 30, 30)); cuad(411, 121, 2, 2, col(40, 30, 30)); cuad(407, 127, 4, 1, col(120, 60, 50));
  cu(409, 148 + sube, 5, 6, col(250, 214, 70)); cu(409, 143 + sube, 5, 5, col(222, 172, 134)); cu(409, 142 + sube, 5, 2, col(240, 240, 236)); // el bebé, con gorrito
  cuad(415, 131 + sube * 2 + mece, 2, 2, col(40, 30, 30)); cuad(421, 131 + sube * 2 + mece, 2, 2, col(40, 30, 30)); cuad(417, 135 + sube * 2, 4, G.tira ? 2 : 1, col(170, 70, 70));
  cu(407, 149 + sube, 2, 1, col(222, 172, 134)); cu(405, 148 + sube, 2, 4, col(226, 50, 60)); cu(405, 147 + sube, 2, 1, col(250, 250, 250)); // bracito y tarro de carioca
  for (let i = 0; i < 56; i++) { const x = BALCON.x + i, y = BALCON.y + Math.round(i * .5); cuad(x, y - 12, 1, 2, col(40, 40, 50)); if (i % 7 === 0) cuad(x, y - 10, 2, 10, col(60, 60, 72)); }
  for (const g of G.pegotes) cuad(Math.round(g.x), Math.round(g.y), g.vida > 1 ? 3 : 2, g.vida > 1 ? 2 : 1, ESPUMA[g.c]);
  // la carioca en el aire
  for (const q of G.parts) { const x = Math.round(q.x) + X0, y = Math.round(q.y) + Y0; if (x < 0 || y < 0 || x >= W - 1 || y >= H - 1) continue; pix[y * W + x] = ESPUMA[q.c]; pix[y * W + x + 1] = ESPUMA[q.c]; if (q.vida > .9) { pix[(y + 1) * W + x] = ESPUMA[q.c]; pix[(y + 1) * W + x + 1] = ESPUMA[q.c]; } }
  // confeti
  for (let k = 0; k < 110; k++) {
    const vel = .16 + hash(k, 3) * .16, f = (t * vel + hash(k, 1)) % 1;
    const x = Math.round(X0 + 20 + hash(k, 2) * (IW - 40) + Math.sin(t * 2 + k) * 4), y = Math.round(Y0 - 10 + f * (IH + 10));
    if (x < 0 || y < 0 || x >= W - 1 || y >= H) continue;
    pix[y * W + x] = CONFETI[k % CONFETI.length]; if (k % 3 === 0) pix[y * W + x + 1] = CONFETI[k % CONFETI.length];
  }
  ctx.putImageData(image, 0, 0);
}
const juego = {
  titulo: 'La guerra de carioca · Pasto',
  ayuda: 'Mantén presionado (o toca) para que el bebé tire carioca. R: empezar de nuevo',
  iniciar() { reiniciar(); draw(); },
  paso(dt) { update(dt); draw(); },
  presionar() { G.apretado = true; }, soltar() { G.apretado = false; },
  tecla(k) { if (k === 'r' || k === 'R') reiniciar(); if (k === ' ') G.apretado = !G.apretado; },
  hud() { return { izquierda: 'carioca ' + Math.round((G.gasto < 9 ? 1 - G.gasto / 9 * .45 : Math.max(.03, .55 * (1 - (G.gasto - 9) / 4))) * 100) + ' %', derecha: 'espuma encima ' + G.espuma, mensaje: G.mensaje, fin: null }; },
};
reiniciar();
// video: se simula desde el segundo 0 con pasos fijos, así cualquier segundo sale siempre igual
function ver(t) {
  if (t < G.t - 1e-9) reiniciar();
  while (G.t + PASO <= t + 1e-9) update(PASO);
  draw();
}
draw();
window.__escena = { step(dt) { update(dt); draw(); }, ver, S: { get t() { return G.t; } }, EVENTOS, DUR, FPS_V, BPS, pix, W, H, paleta: C, mallas: {}, juego };
