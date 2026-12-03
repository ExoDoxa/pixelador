'use strict';
// @escena w=360 h=280 s=10 originY=10 shadowX=.6 shadowY=-.1
// Stream Fighters 5: JH de la Cruz vs La Piquiña, round 1. A la misma escala que el motor original (360×280, 10 px/unidad).
// Tomado de los clips reales de la pelea: arena oscura, lona gris oscuro con la W blanca, esquineros azules,
// cuerda de arriba blanca y las de abajo azul marino, postes plateados, réferi de camisa azul y pantalón negro.
// Un boxeador: esqueleto plateado con alas, pantaloneta plateada, guantes rojos, cabezal negro.
// El otro: sin camisa, pantaloneta camuflada, guantes dorados, cabezal negro. Al 1:45 del round 1 cae de espaldas.
const FPS_V = SCENE.fps || 30, DUR = SCENE.dur || 9, BPS = 2, EVENTOS = [];

const C = {
  piso: [26, 28, 40], lona: [62, 64, 72], logo: [238, 238, 240], esquinero: [44, 92, 196], cuerdaAlta: [236, 236, 240], cuerda: [36, 50, 130],
  poste: [196, 200, 210], delantal: [20, 22, 30], plata: [214, 218, 226], rojo: [220, 40, 44], dorado: [222, 176, 70],
  camuflado: [96, 98, 96], cabezal: [26, 26, 30], piel: [110, 70, 50], arbitro: [40, 150, 220], silla: [40, 42, 52],
};
Object.assign(C, SCENE.paleta || {});
const RING = 3.4, ALTO = .9; // medio lado del ring y altura de la tarima

/* ---------- suelo: arena oscura flotando en blanco ---------- */
function groundColor(x, y, ix, iy) {
  const edge = Math.max(Math.abs(x), Math.abs(y)) / 6.6 + (noise(x * 1.2, y * 1.2) - .5) * .08;
  if (edge > 1.02) return 0;
  if (edge > .92 && hash(ix, iy) < (edge - .92) / .1) return 0;
  return rampOf(C.piso)[clamp(Math.floor(2.4 + (noise(x * 1.5, y * 1.5) - .5) * .5 + (bayerAt(ix, iy) - .5) * .5), 1, 3)];
}

/* ---------- el ring ---------- */
function hacerRing() {
  const p = [];
  p.push(caja(-RING - .3, -RING - .3, 0, RING + .3, RING + .3, ALTO, C.delantal));
  // lona: la W blanca grande en el centro, como en la pelea
  p.push(caja(-RING - .3, -RING - .3, ALTO, RING + .3, RING + .3, ALTO + .02, C.lona));
  const W_ = [[-1.1, .7], [-.75, .7], [-.45, -.15], [-.15, .55], [.15, .55], [.45, -.15], [.75, .7], [1.1, .7], [.6, -.7], [.3, -.7], [0, .05], [-.3, -.7], [-.6, -.7]];
  p.push(lamina(W_, .01, [0, 0, ALTO + .03], v3.norm([1, -1, 0]), v3.norm([1, 1, 0]), C.logo));
  // letreros blancos en el delantal (genéricos: bloques de texto sin marcas)
  for (const [a, b] of [[-2.4, -.6], [.6, 2.4]]) p.push(caja(a, RING + .3, .3, b, RING + .32, .55, [210, 212, 220]), caja(RING + .3, a, .3, RING + .32, b, .55, [210, 212, 220]));
  const esquinas = [[-RING, -RING], [RING, -RING], [RING, RING], [-RING, RING]];
  for (const [x, y] of esquinas) {
    p.push(tubo([[x, y, ALTO], [x, y, ALTO + 2.0]], [.09, .09], 6, C.poste));
    p.push(mover(caja(-.16, -.16, ALTO + .6, .16, .16, ALTO + 1.9, C.esquinero), q => [q[0] + x * .98, q[1] + y * .98, q[2]]));
  }
  // cuatro cuerdas: la de arriba blanca, las otras azul marino, con amarres blancos
  for (const [k, z] of [ALTO + .55, ALTO + .95, ALTO + 1.35, ALTO + 1.75].entries()) {
    const col = k === 3 ? C.cuerdaAlta : C.cuerda;
    for (let e = 0; e < 4; e++) {
      const [x0, y0] = esquinas[e], [x1, y1] = esquinas[(e + 1) % 4];
      p.push(tubo([[x0, y0, z], [x1, y1, z]], [.045, .045], 4, col));
      if (k === 0) for (const f of [.33, .66]) { const x = lerp(x0, x1, f), y = lerp(y0, y1, f); p.push(caja(x - .03, y - .03, ALTO + .55, x + .03, y + .03, ALTO + 1.75, [230, 230, 234])); }
    }
  }
  // escalera a una esquina
  for (let k = 0; k < 3; k++) p.push(caja(RING + .35 + k * .25, RING - .8, 0, RING + .6 + k * .25, RING - .2, ALTO - k * .3, [70, 72, 84]));
  return unir(...p);
}
const RING_M = modelo('ring', hacerRing);

// mesa de jueces y sillas de primera fila
function hacerMesa() {
  return unir(caja(-1.6, -.4, 0, 1.6, .4, .75, [30, 32, 44]), caja(-1.6, -.42, .3, 1.6, -.4, .7, [200, 202, 210]));
}
const MESA = hacerMesa();
let seed = 5 + (SCENE.semilla || 0);
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
const PUBLICO = [];
for (let k = 0; k < 16; k++) { // gente de primera fila alrededor, en la penumbra
  const lado = k % 4, f = -4.6 + (k >> 2) * 3.0 + rnd() * .6;
  const pos = [[f, -5.2], [5.2, f], [f, 5.4], [-5.2, f]][lado];
  if (lado === 2 && Math.abs(pos[0]) < 2) continue; // ahí va la mesa
  PUBLICO.push({ x: pos[0], y: pos[1], yaw: Math.atan2(-pos[1], -pos[0]), sentado: true, silla: C.silla, alto: .9 + rnd() * .15, bulk: 1 + rnd() * .2,
    piel: PIELES[k % 5], ropa: { tipo: 'chaqueta', c1: [[30, 30, 36], [60, 60, 70], [200, 200, 200], [40, 60, 110]][k % 4] },
    cabeza: k % 3 === 0 ? { tipo: 'gorra', c: [30, 30, 34] } : {}, gesto: ['celular', 'quieto', 'aplaudir', 'celular'][k % 4], ph: rnd() * 9, vel: .8 + rnd() * .5 });
}
const JUECES = [-1, 0, 1].map(i => ({ x: i * 1.0, y: 6.0, yaw: -Math.PI / 2, sentado: true, silla: C.silla, ropa: { tipo: 'chaqueta', c1: [26, 26, 30] }, piel: PIELES[i + 2], gesto: 'quieto', ph: i * 3 }));

/* ---------- los boxeadores ---------- */
// guardia: manos arriba; golpe: un brazo se estira; el tiempo de cada golpe sale del guion de abajo
function guantes(o, pose, colGuante) {
  const c = cuerpoDe(o.x, o.y, o.yaw, pose);
  const P = c.P, shA = c.shA, shZ = c.shZ;
  const manoR = P(shA + Math.sin(pose.armR + .18) * .95, .42, shZ - .03 - Math.cos(pose.armR + .18) * .95);
  const manoL = P(shA + Math.sin(pose.armL + .2) * .9, -.43, shZ - .03 - Math.cos(pose.armL + .2) * .9);
  for (const m of [manoR, manoL]) sphere(m[0], m[1], m[2], .17 * (pose.scale || 1), colGuante, 'solid');
  // cabezal negro con la cara al frente
  sphere(c.head[0] - c.fx * .03, c.head[1] - c.fy * .03, c.head[2] + .03, .27 * (pose.scale || 1), C.cabezal, 'solid');
  return { manoR, manoL, c };
}
function boxeador(o, t, golpe, colGuante, pal) {
  const g = golpe(t);
  const pose = { scale: 1.02, bulk: o.bulk, stance: .32, z: ALTO, lean: .12 + g.lean, crouch: .15,
    armR: g.r != null ? g.r : 2.2 + Math.sin(t * 6 + o.ph) * .08, armL: g.l != null ? g.l : 2.35 + Math.sin(t * 5 + o.ph) * .08 };
  figure(o.x, o.y, o.yaw, pose, pal, dynamicAdd);
  return guantes(o, pose, colGuante);
}
// el que cae: queda bocarriba con los brazos abiertos, como en la toma de arriba
function acostado(x, y, yaw, pal, colGuante, k) {
  const fx = Math.cos(yaw), fy = Math.sin(yaw), sx = -fy, sy = fx, z = ALTO + .2;
  const P = (a, b, h = 0) => [x + fx * a + sx * b, y + fy * a + sy * b, z + h];
  const bone = (a, b, r0, r1, col) => dynamicAdd(a, b, r0, r1, () => col);
  bone(P(0, 0), P(-.95 * k, 0), .32, .3, pal.shirt);
  for (const s of [-1, 1]) {
    bone(P(0, s * .15), P(.55, s * .3), .17, .13, pal.legs); bone(P(.55, s * .3), P(1.05, s * .42), .13, .1, pal.legs);
    bone(P(-.85 * k, s * .3), P(-.6 * k, s * 1.05 * k), .11, .09, pal.skin);
    sphere(...P(-.55 * k, s * 1.2 * k, .05), .17, colGuante, 'solid');
  }
  sphere(...P(-1.25 * k, 0, .05), .27, C.cabezal, 'solid');
}

// guion de 9 s: se estudian (jabs), se amarran, el de guantes rojos conecta una derecha y el de dorados cae
const T_GOLPE = 5.2, T_CAE = 5.6;
const ROJO = { x: -1.2, y: -.4, ph: 0, bulk: 1.05 }, DORADO = { x: 1.2, y: .4, ph: 2, bulk: 1.15 };
function posiciones(t) {
  // giran despacio el uno alrededor del otro hasta el golpe
  const a = Math.min(t, T_GOLPE) * .35 - .3, d = 1.25 - (t > 3 && t < 3.8 ? .55 * Math.sin((t - 3) / .8 * Math.PI) : 0);
  const cx = Math.sin(t * .4) * .3, cy = Math.cos(t * .5) * .25;
  const r = { x: cx - Math.cos(a) * d, y: cy - Math.sin(a) * d }, o = { x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d };
  return { r, o, yawR: Math.atan2(o.y - r.y, o.x - r.x), yawO: Math.atan2(r.y - o.y, r.x - o.x) };
}
const jab = (t, t0, dur = .25) => t > t0 && t < t0 + dur ? Math.sin((t - t0) / dur * Math.PI) : 0;
function golpesRojo(t) {
  const j = jab(t, 1.1) + jab(t, 2.4) + jab(t, 4.1, .2), dere = jab(t, T_GOLPE - .15, .4);
  if (t > T_CAE + .6) return { r: 2.9, l: 2.9, lean: -.08 }; // celebra con los guantes arriba
  return { l: j ? 2.35 - j * .85 : null, r: dere ? 2.2 - dere * .7 : null, lean: dere * .18 };
}
function golpesDorado(t) {
  const j = jab(t, 1.6) + jab(t, 3.4, .3) + jab(t, 4.6);
  const recibe = t > T_GOLPE && t < T_CAE ? (t - T_GOLPE) / (T_CAE - T_GOLPE) : 0;
  return { l: j ? 2.35 - j * .85 : null, r: recibe ? 2.2 + recibe * .6 : null, lean: -recibe * .9 };
}
function arbitro(t, ps) {
  const cae = t > T_CAE;
  const x = cae ? ps.o.x + .8 : (ps.r.x + ps.o.x) / 2 + Math.sin(t * .7) * .4 + 1.3, y = cae ? ps.o.y + 1.1 : (ps.r.y + ps.o.y) / 2 + 1.6;
  const cuenta = cae ? Math.floor((t - T_CAE - .3) / .7) : -1, brazo = cae ? (cuenta % 2 ? 2.8 : 1.4) : .3;
  persona({ x, y, yaw: Math.atan2(ps.o.y - y, ps.o.x - x), z: ALTO, sentado: false, alto: 1.02, bulk: 1.05, piel: [214, 170, 140], pelo: [40, 32, 30],
    pantalon: [24, 24, 28], ropa: { tipo: 'chaqueta', c1: C.arbitro }, gesto: cae ? 'señalar' : 'quieto', ph: 4, vel: 1,
    inclinar: cae ? .35 : 0 }, t);
  if (cae && brazo > 2) { const p = [x, y, ALTO + 2.6]; sphere(p[0], p[1], p[2], .08, [214, 170, 140], 'solid'); }
}
// flashes de celulares y cámaras en la penumbra
function flashes(t) {
  for (let k = 0; k < 10; k++) {
    if (hash(Math.floor(t * 6), k) > .22) continue;
    const a = hash(k, 2) * 6.283, r = 5.4 + hash(k, 3) * .8;
    plot(Math.cos(a) * r, Math.sin(a) * r, 1.2 + hash(k, 4) * .5, rgb(255, 255, 250));
  }
}

function bake() {
  zb.fill(-1e9); pix.fill(FONDO);
  for (let iy = 0; iy < H; iy++) for (let ix = 0; ix < W; ix++) {
    const g = unproject(ix + .5, iy + .5), i = iy * W + ix, c = groundColor(g.x, g.y, ix, iy);
    if (!c) continue;
    pix[i] = c; ground[i] = 1; zb[i] = profSuelo(g.x, g.y);
  }
  groundZ.set(zb);
  dibujarMalla(RING_M, null, { sombra: true });
  dibujarMalla(MESA, colocar(MESA, 0, 5.4, 0), { sombra: true });
  bakeOcclusion(); staticShadow.set(shadowMask); applyShadows(groundZ);
  bakedPix.set(pix); bakedZ.set(zb);
}
const S_ = { t: 0 };
const PAL_ROJO = { shirt: C.plata, stripe: [176, 182, 196], legs: C.plata, hair: C.cabezal, skin: C.piel };
const PAL_DORADO = { shirt: C.piel, stripe: C.piel, legs: C.camuflado, hair: C.cabezal, skin: C.piel };
function draw() {
  const t = S_.t;
  pix.set(bakedPix); zb.set(bakedZ);
  const ps = posiciones(t);
  boxeador({ ...ROJO, ...ps.r, yaw: ps.yawR }, t, golpesRojo, C.rojo, PAL_ROJO);
  if (t < T_CAE) boxeador({ ...DORADO, ...ps.o, yaw: ps.yawO }, t, golpesDorado, C.dorado, PAL_DORADO);
  else acostado(ps.o.x + Math.cos(ps.yawO) * -.3, ps.o.y + Math.sin(ps.yawO) * -.3, ps.yawO + Math.PI, PAL_DORADO, C.dorado, Math.min(1, (t - T_CAE) / .25));
  // el impacto: un destello blanco de 3 cuadros
  if (t > T_GOLPE && t < T_GOLPE + .1) for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; plot(ps.o.x + Math.cos(a) * .35, ps.o.y + Math.sin(a) * .35, ALTO + 2.0 + Math.sin(a) * .3, rgb(255, 250, 220)); }
  arbitro(t, ps);
  for (const o of PUBLICO) persona(o, t);
  for (const o of JUECES) persona(o, t);
  flashes(t);
  flushShadows(); applyShadows(bakedZ); shadeEdges();
  ctx.putImageData(image, 0, 0);
}
/* ---------- versión jugable ----------
   Tú eres el de guantes rojos. Clic a la izquierda o a la derecha del rival (o ← →) para tirar el golpe a ese lado.
   El rival sube la guardia de un lado: si le pegas ahí, lo bloquea y te contragolpea. Pégale donde tiene el guante abajo.
   Cada tanto él amaga (echa el brazo atrás): ese es el momento, tiene la guardia abierta; si no le pegas a tiempo, te pega él.
   Gana el primero que conecte 4. */
const RIVAL_X = 1.0, RIVAL_Y = .25, YO_X = -1.0, YO_Y = -.25;
const J = {};
function reiniciarJuego() {
  Object.assign(J, { t: 0, tuyos: 0, suyos: 0, guardia: 'izq', proxGuardia: 1.2, ataque: null, proxAtaque: 2.4, golpe: null, golpeRival: null,
    flashT: -9, flashEn: null, fin: null, tFin: 0, mensaje: 'Pégale donde NO tiene el guante arriba', tMsj: 0 });
}
reiniciarJuego();
// qué brazo de cada boxeador queda a la izquierda de la pantalla (depende de hacia dónde mira)
function ladoEnPantalla(x, y, yaw) {
  const sx = -Math.sin(yaw), sy = Math.cos(yaw), r = project(x + sx * .42, y + sy * .42, 0).sx, l = project(x - sx * .42, y - sy * .42, 0).sx;
  return r < l ? { izq: 'r', der: 'l' } : { izq: 'l', der: 'r' };
}
const yawYo = Math.atan2(RIVAL_Y - YO_Y, RIVAL_X - YO_X), yawRival = yawYo + Math.PI;
const LADO_YO = ladoEnPantalla(YO_X, YO_Y, yawYo), LADO_RIVAL = ladoEnPantalla(RIVAL_X, RIVAL_Y, yawRival);
const mensaje = (m) => { J.mensaje = m; J.tMsj = J.t; };
function tirarGolpe(lado) {
  if (J.fin || (J.golpe && J.t - J.golpe.t0 < .38)) return;
  J.golpe = { lado, t0: J.t, resuelto: false };
}
function pasoJuego(dt) {
  J.t += dt;
  const t = J.t;
  if (J.fin) return;
  // el rival cambia la guardia de lado cada tanto
  if (!J.ataque && t > J.proxGuardia) { J.guardia = Math.random() < .5 ? 'izq' : 'der'; J.proxGuardia = t + .9 + Math.random() * 1.3; }
  // amago y golpe del rival
  if (!J.ataque && t > J.proxAtaque) J.ataque = { lado: Math.random() < .5 ? 'izq' : 'der', t0: t };
  if (J.ataque && t - J.ataque.t0 > .65) {
    J.suyos++; J.golpeRival = { t0: t, lado: J.ataque.lado }; J.flashT = t; J.flashEn = 'yo';
    mensaje('¡Te conectó! Cuando amague, pégale rápido'); J.ataque = null; J.proxAtaque = t + 1.4 + Math.random() * 1.4;
  }
  // tu golpe se resuelve a la mitad del recorrido
  if (J.golpe && !J.golpe.resuelto && t - J.golpe.t0 > .12) {
    J.golpe.resuelto = true;
    const abierto = J.ataque || J.golpe.lado !== J.guardia;
    if (abierto) {
      J.tuyos++; J.flashT = t; J.flashEn = 'rival';
      mensaje(J.ataque ? '¡Contragolpe en el amago!' : '¡Conectaste!');
      J.ataque = null; J.proxAtaque = Math.max(J.proxAtaque, t + 1.1);
    } else {
      J.suyos++; J.golpeRival = { t0: t, lado: J.golpe.lado === 'izq' ? 'der' : 'izq' }; J.flashT = t; J.flashEn = 'yo';
      mensaje('Bloqueado… y te devolvió el golpe');
    }
  }
  if (J.tuyos >= 4) { J.fin = 'gana'; J.tFin = t; mensaje('¡GANASTE! · clic o R para la revancha'); }
  else if (J.suyos >= 4) { J.fin = 'pierde'; J.tFin = t; mensaje('Perdiste · clic o R para la revancha'); }
}
function poseJuego(quien) {
  const t = J.t, lados = quien === 'yo' ? LADO_YO : LADO_RIVAL, pose = { lean: 0 };
  const guardiaAlta = 2.65, guardiaBaja = 1.75, estirado = 1.5;
  if (quien === 'rival') {
    // guante arriba del lado que cubre; el otro abajo (ese es el lado abierto)
    pose[lados[J.guardia]] = guardiaAlta; pose[lados[J.guardia === 'izq' ? 'der' : 'izq']] = guardiaBaja;
    if (J.ataque) { const q = (t - J.ataque.t0) / .65; pose[lados[J.ataque.lado]] = 2.2 + q * .9; pose.lean = -q * .15; } // amago: echa el brazo atrás
    if (J.golpeRival && t - J.golpeRival.t0 < .22) pose[lados[J.golpeRival.lado]] = estirado, pose.lean = .2;
    if (J.flashEn === 'rival' && t - J.flashT < .3) pose.lean = -.35;
  } else {
    pose.r = 2.25; pose.l = 2.25;
    if (J.golpe && t - J.golpe.t0 < .3) { const q = Math.sin(Math.min(1, (t - J.golpe.t0) / .3) * Math.PI); pose[lados[J.golpe.lado]] = 2.25 - q * .75; pose.lean = q * .18; }
    if (J.flashEn === 'yo' && t - J.flashT < .3) pose.lean = -.35;
  }
  return () => ({ r: pose.r, l: pose.l, lean: pose.lean });
}
function dibujarJuego() {
  const t = J.t;
  pix.set(bakedPix); zb.set(bakedZ);
  const yo = { ...ROJO, x: YO_X + Math.sin(t * 1.3) * .08, y: YO_Y, yaw: yawYo }, rival = { ...DORADO, x: RIVAL_X + Math.sin(t * 1.1 + 1) * .08, y: RIVAL_Y, yaw: yawRival };
  const caido = J.fin && t - J.tFin > .25;
  if (caido && J.fin === 'pierde') acostado(yo.x - .3, yo.y, yawYo + Math.PI, PAL_ROJO, C.rojo, Math.min(1, (t - J.tFin - .25) / .25));
  else boxeador(yo, t, poseJuego('yo'), C.rojo, PAL_ROJO);
  if (caido && J.fin === 'gana') acostado(rival.x + .3, rival.y, yawRival + Math.PI, PAL_DORADO, C.dorado, Math.min(1, (t - J.tFin - .25) / .25));
  else boxeador(rival, t, poseJuego('rival'), C.dorado, PAL_DORADO);
  // destello donde entró el golpe, y una flecha sobre el rival cuando amaga
  if (t - J.flashT < .1) { const o = J.flashEn === 'rival' ? rival : yo; for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; plot(o.x + Math.cos(a) * .35, o.y + Math.sin(a) * .35, ALTO + 2.0 + Math.sin(a) * .3, rgb(255, 250, 220)); } }
  const ref = { x: .3, y: 1.8, yaw: -Math.PI / 2, z: ALTO, alto: 1.02, bulk: 1.05, piel: [214, 170, 140], pelo: [40, 32, 30], pantalon: [24, 24, 28], ropa: { tipo: 'chaqueta', c1: C.arbitro }, gesto: J.fin ? 'señalar' : 'quieto', ph: 4 };
  persona(ref, t);
  for (const o of PUBLICO) persona({ ...o, gesto: J.fin ? 'aplaudir' : o.gesto }, t);
  for (const o of JUECES) persona(o, t);
  flashes(t);
  flushShadows(); applyShadows(bakedZ); shadeEdges();
  if (J.ataque) { const p = project(rival.x, rival.y, ALTO + 2.9); drawArrow(p.sx, p.sy, t); }
  ctx.putImageData(image, 0, 0);
}
const juego = {
  titulo: 'Stream Fighters: round 1',
  ayuda: 'Clic a la izquierda o a la derecha del rival (o ← →). Pégale donde tiene el guante abajo. Cuando amague (flecha), pégale ya.',
  iniciar() { reiniciarJuego(); dibujarJuego(); },
  paso(dt) { pasoJuego(dt); dibujarJuego(); },
  // x, y en píxeles del lienzo
  clic(x) {
    if (J.fin) { if (J.t - J.tFin > .8) reiniciarJuego(); return; }
    tirarGolpe(x < project(RIVAL_X, RIVAL_Y, ALTO + 1.6).sx ? 'izq' : 'der');
  },
  tecla(k) { if (k === 'ArrowLeft' || k === 'a') tirarGolpe('izq'); if (k === 'ArrowRight' || k === 'd') tirarGolpe('der'); if (k === 'r' || k === 'R') reiniciarJuego(); },
  hud() { return { izquierda: `TÚ  ${'●'.repeat(J.tuyos)}${'○'.repeat(Math.max(0, 4 - J.tuyos))}`, derecha: `${'●'.repeat(J.suyos)}${'○'.repeat(Math.max(0, 4 - J.suyos))}  RIVAL`, mensaje: J.mensaje, fin: J.fin }; },
};

bake();
window.__escena = { step(dt) { S_.t += dt; draw(); }, ver(t) { S_.t = t; draw(); }, S: S_, EVENTOS, DUR, FPS_V, BPS, pix, W, H, paleta: C, mallas: { ring: RING_M }, juego };
