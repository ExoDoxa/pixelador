'use strict';
// Gente del carnaval: cada persona es distinta en cuerpo, ropa, cabeza, gesto y ritmo.
// Se carga después de engine.js y malla.js. Usa figure() del motor para el esqueleto
// y mallas low-poly para la ruana, el sombrero, la gorra, el morral y lo que tengan en la mano.

// la misma geometría que figure(): dónde quedan la cabeza y los hombros para una pose dada
function cuerpoDe(px, py, yaw, pose) {
  const fx = Math.cos(yaw), fy = Math.sin(yaw), sx = -fy, sy = fx, base = pose.z || 0, k = pose.scale || 1;
  const P = (a, b, c) => [px + (fx * a + sx * b) * k, py + (fy * a + sy * b) * k, c * k + base];
  const crouch = pose.crouch || 0, lean = pose.lean || 0, hipZ = 1.28 - crouch * .4, hipA = -crouch * .15;
  const shA = hipA + Math.sin(lean) * .95, shZ = hipZ + Math.cos(lean) * .95;
  return { P, k, fx, fy, shA, shZ, hipA, hipZ, lean, head: P(shA + Math.sin(lean) * .32, 0, shZ + .36) };
}

// mallas de prendas, hechas una sola vez y luego colocadas en cada cuadro
const PRENDA = {};
function prenda(clave, hacer) { return PRENDA[clave] || (PRENDA[clave] = hacer()); }

// ruana de lana: cae de los hombros como un poncho, más ancha a los lados que adelante.
// patron: 'rayas' (finas), 'bandas' (dos franjas en el borde), 'guarda' (borde en zigzag), 'liso'
function mallaRuana(c1, c2, patron, largo) {
  const perfil = [[.17, .1], [.42, .0], [.55, -.14], [.59, -.34], [.6, -.56 * largo], [.6, -.72 * largo], [.61, -.84 * largo]];
  const colorDe = (i, k) => {
    if (patron === 'rayas') return i % 2 ? c2 : c1;
    if (patron === 'bandas') return i === 3 || i === 5 ? c2 : c1;
    if (patron === 'guarda') return i >= 4 && (k + i) % 2 ? c2 : c1;
    return c1;
  };
  const m = torno(perfil, 12, colorDe, { sx: .78, sy: 1.18, mode: 'solid', tapar: [true, false] });
  // una ruana es un cuadrado de lana con un hueco para la cabeza: cae más larga adelante y atrás que sobre los brazos
  const V = m.v.map(p => {
    if (p[2] > -.3) return p;
    const caida = Math.abs(Math.cos(Math.atan2(p[1] / 1.18, p[0] / .78)));
    return [p[0], p[1] * (1 - caida * .08), p[2] - caida * .26 * clamp((-p[2] - .3) / .5, 0, 1)];
  });
  // flecos: hilitos cortos del color de la franja en todo el borde
  const borde = V.slice(-12), flecos = [];
  for (let k = 0; k < 12; k++) for (const f of [0, .5]) {
    const a = borde[k], b = borde[(k + 1) % 12], q = v3.lerp(a, b, f);
    flecos.push(tubo([q, [q[0] * 1.02, q[1] * 1.02, q[2] - .1]], [.025, .01], 3, c2, { mode: 'solid' }));
  }
  return unir({ v: V, f: m.f }, ...flecos);
}
const mallaSombrero = (c, ala = .5) => torno([[0, 0], [ala, -.02], [ala, .03], [.22, .06], [.2, .3], [.13, .34], [0, .34]], 10, (i) => i === 3 ? [c[0] * .55, c[1] * .55, c[2] * .55] : c, { mode: 'solid' });
const mallaGorra = c => unir(
  torno([[.2, 0], [.21, .08], [.16, .17], [0, .2]], 8, c, { mode: 'solid', tapar: [false, true] }),
  lamina([[0, -.17], [.32, -.12], [.32, .12], [0, .17]], .03, [.12, 0, .02], [1, 0, 0], [0, 1, 0], c, 'solid'),
);
const mallaGorro = (c, c2) => unir(
  torno([[.21, -.02], [.22, .1], [.17, .22], [.06, .28], [0, .29]], 8, (i) => i === 0 ? c2 : c, { mode: 'solid' }),
);
const mallaMorral = c => caja(-.16, -.24, -.3, .16, .24, .3, c, 'solid');
const mallaBotella = () => torno([[.05, 0], [.06, .2], [.03, .28], [.025, .34]], 6, [60, 120, 70], { mode: 'solid' });
const mallaCelular = () => caja(-.015, -.06, -.1, .015, .06, .1, [30, 30, 36], 'solid');
const mallaSilla = c => unir(
  caja(-.27, -.27, .58, .27, .27, .64, c, 'solid'),
  lamina([[-.27, 0], [.27, 0], [.25, .58], [-.25, .58]], .05, [-.27, 0, .64], [0, 1, 0], [0, 0, 1], c, 'solid'),
  ...[[-.23, -.23], [.23, -.23], [.23, .23], [-.23, .23]].map(([a, b]) => tubo([[a, b, .58], [a * 1.15, b * 1.15, 0]], [.035, .035], 5, c, { mode: 'solid' })),
);

function ponerMalla(m, pos, yaw, k = 1, extra = {}) {
  dibujarMalla(m, colocar(m, pos[0], pos[1], pos[2], yaw, k), { sombra: extra.sombra !== false, mode: 'solid' });
}

// una persona. o: { x, y, yaw, alto, bulk, piel, pelo, ropa: {tipo, c1, c2, patron, largo}, cabeza: {tipo, c}, morral, gesto, ph, vel, sentado, talco, silla }
function persona(o, t) {
  const fase = t * (o.vel || 1) + (o.ph || 0);
  const pose = { scale: o.alto || 1, bulk: o.bulk || 1, stance: o.sentado ? .32 : .08 + (o.abierto || 0), lean: Math.sin(fase * 1.3) * .035 + (o.inclinar || 0) };
  if (o.sentado) { pose.crouch = 1; pose.z = (o.z || 0) - .24; } else pose.z = o.z || 0;
  // gestos: cada uno con su ritmo, nunca dos personas iguales
  let armR = .1 + Math.sin(fase * .9) * .05, armL = .08 + Math.sin(fase * .7 + 1) * .05, enMano = null;
  switch (o.gesto) {
    case 'celular': armR = 2.35 + Math.sin(fase * .6) * .08; enMano = 'celular'; break;
    case 'aplaudir': { const a = Math.abs(Math.sin(fase * 4)); armR = 1.15 + a * .25; armL = 1.15 + a * .25; break; }
    case 'saludar': armR = 2.7 + Math.sin(fase * 5) * .25; break;
    case 'tomar': armR = Math.sin(fase * .5) > .3 ? 2.4 : .9; enMano = 'botella'; break;
    case 'señalar': armR = 1.6; armL = .2; break;
    case 'brazos': armR = armL = .35; pose.lean += .05; break;
    case 'bailar': armR = 1.4 + Math.sin(fase * 4) * .7; armL = 1.4 - Math.sin(fase * 4) * .7; pose.lean += Math.sin(fase * 2) * .1; break;
    case 'lanzar': { const s = (fase % 3.2) / 3.2; armR = s < .25 ? 2.8 * Math.sin(s / .25 * Math.PI) : .2; break; }
  }
  pose.armR = armR; pose.armL = armL;
  const r = o.ropa || {}, piel = o.piel || [204, 150, 112];
  const pal = {
    shirt: r.tipo === 'chaleco' ? [244, 112, 28] : (r.c1 || [60, 60, 70]),
    stripe: r.tipo === 'chaleco' ? [214, 220, 226] : (r.tipo === 'chaqueta' ? r.c1 : (r.c2 || r.c1 || [60, 60, 70])),
    legs: o.pantalon || [52, 50, 62], hair: o.talco > .6 ? [236, 234, 228] : (o.pelo || [30, 24, 22]), skin: piel,
  };
  if (o.silla) ponerMalla(prenda('silla' + o.silla, () => mallaSilla(o.silla)), [o.x, o.y, 0], o.yaw, .95);
  const mano = figure(o.x, o.y, o.yaw, pose, pal, dynamicAdd);
  const c = cuerpoDe(o.x, o.y, o.yaw, pose);
  if (r.tipo === 'ruana') {
    const m = prenda(`ruana${r.c1}${r.c2}${r.patron}${r.largo}`, () => mallaRuana(r.c1, r.c2 || r.c1, r.patron, r.largo || 1));
    ponerMalla(m, c.P(c.shA, 0, c.shZ + .02), o.yaw, c.k * (o.bulk || 1) ** .5);
  }
  if (o.morral) ponerMalla(prenda('morral' + o.morral, () => mallaMorral(o.morral)), c.P(c.shA - .36, 0, c.shZ - .38), o.yaw, c.k);
  const cab = o.cabeza || {}, top = [c.head[0], c.head[1], c.head[2] + .2 * c.k];
  if (cab.tipo === 'sombrero') ponerMalla(prenda('som' + cab.c + cab.ala, () => mallaSombrero(cab.c, cab.ala || .5)), top, o.yaw, c.k);
  if (cab.tipo === 'gorra') ponerMalla(prenda('gor' + cab.c, () => mallaGorra(cab.c)), [top[0], top[1], top[2] - .1 * c.k], o.yaw + (cab.atras ? Math.PI : 0), c.k);
  if (cab.tipo === 'gorro') ponerMalla(prenda('gro' + cab.c, () => mallaGorro(cab.c, cab.c2 || cab.c)), [top[0], top[1], top[2] - .12 * c.k], o.yaw, c.k);
  if (enMano === 'celular') ponerMalla(prenda('cel', mallaCelular), mano, o.yaw, c.k, { sombra: false });
  if (enMano === 'botella') ponerMalla(prenda('bot', mallaBotella), [mano[0], mano[1], mano[2] - .1], o.yaw, c.k, { sombra: false });
  // talco pegado en pelo y hombros: puntitos blancos fijos para cada persona
  if (o.talco) for (let n = 0; n < 6 * o.talco; n++) {
    const a = hash(n, o.ph * 9) * 6.283, h = hash(o.ph * 7, n);
    sphere(c.head[0] + Math.cos(a) * .2 * c.k, c.head[1] + Math.sin(a) * .2 * c.k, c.head[2] + (.05 + h * .2) * c.k, .05, [248, 247, 242], 'solid');
  }
  return mano;
}

// arma una multitud variada con una semilla: nadie se repite
const PIELES = [[204, 150, 112], [176, 124, 92], [222, 172, 134], [150, 104, 78], [192, 136, 100]];
const LANAS = [[120, 78, 50], [70, 68, 74], [140, 120, 92], [44, 70, 120], [150, 44, 46], [96, 100, 88], [184, 172, 150], [82, 56, 44]];
const CLAROS = [[226, 212, 184], [196, 58, 52], [236, 230, 216], [72, 52, 40], [214, 170, 60], [40, 38, 44]];
const CHAQUETAS = [[40, 44, 60], [120, 30, 40], [30, 80, 70], [90, 90, 96], [200, 200, 196], [50, 90, 160]];
const GESTOS = ['quieto', 'quieto', 'celular', 'aplaudir', 'saludar', 'tomar', 'señalar', 'brazos', 'lanzar', 'celular'];
function multitud(rnd, n, lugar) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const pick = a => a[Math.floor(rnd() * a.length)];
    const tipo = rnd() < .58 ? 'ruana' : 'chaqueta'; // los chalecos naranja son de logística: se ponen a mano, pocos
    const cab = rnd();
    out.push({
      ...lugar(i, rnd),
      alto: .88 + rnd() * .2, bulk: .95 + rnd() * .25, abierto: rnd() * .1,
      piel: pick(PIELES), pelo: rnd() < .15 ? [90, 86, 80] : [26 + rnd() * 20, 22, 20],
      pantalon: rnd() < .5 ? [44, 52, 80] : pick([[52, 50, 62], [70, 60, 50], [30, 30, 34]]),
      ropa: tipo === 'ruana' ? { tipo, c1: pick(LANAS), c2: pick(CLAROS), patron: pick(['rayas', 'bandas', 'guarda', 'liso', 'bandas']), largo: .85 + rnd() * .3 }
        : { tipo, c1: pick(CHAQUETAS) },
      cabeza: cab < .35 ? { tipo: 'sombrero', c: pick([[58, 48, 44], [196, 172, 120], [40, 38, 42], [120, 96, 70]]), ala: .42 + rnd() * .16 }
        : cab < .6 ? { tipo: 'gorra', c: pick([[230, 230, 226], [40, 40, 46], [190, 40, 40], [40, 80, 150]]), atras: rnd() < .2 }
        : cab < .72 ? { tipo: 'gorro', c: pick([[150, 40, 50], [60, 90, 70], [200, 190, 170]]), c2: pick(CLAROS) } : {},
      morral: rnd() < .3 ? pick([[40, 40, 48], [70, 90, 60], [120, 40, 40]]) : null,
      gesto: pick(GESTOS), ph: rnd() * 20, vel: .7 + rnd() * .7, talco: rnd() < .4 ? .3 + rnd() * .7 : 0,
    });
  }
  return out;
}
