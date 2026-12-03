// Sintetizador chip de Colombia en píxeles: música de 8 bits y coro "a capella" sintético, sin dependencias.
// Corre igual en Node (para el video) y en el navegador (para los juegos): solo devuelve muestras.
//
// Uso:  node musica/chip.mjs <cancion> [salida.wav] [--dur 7]
//   <cancion> = musica/canciones/<nombre>.json (partitura) o un .mid (por ejemplo exportado de BeepBox)
//
// Partitura (JSON): { "bpm": 120, "unidad": 16, "crush": 0.4, "voces": [ { "inst": "pulso", "vol": .5, "pan": -.2, "notas": "a4/2 c5 d5 e5/2 -/2" } ] }
//   cada nota: <nombre><octava>[/duración en unidades]  (unidad 16 = semicorchea); "-" = silencio; "a3+c4+e4/2" = acorde;
//   "x" = golpe (percusión); en el coro, "a4:la/2" canta la sílaba "la" (consonante + vocal: a e i o u; l n m d b t).
//   Una voz puede repetir: "repetir": true la vuelve a empezar hasta llenar la duración.
// Instrumentos: pulso (melodía, tipo quena), pulso8 (más nasal), triangulo (bajo NES), charango (rasgueo),
//   bombo, caja, maraca, palmas, coro (voz por formantes), campana.

export const SR = 48000;
const NOTAS = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
export function frecuencia(nombre) {
  const m = /^([a-g])([#b]?)(-?\d)$/i.exec(nombre);
  if (!m) throw new Error('nota inválida: ' + nombre);
  const semi = NOTAS[m[1].toLowerCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12;
  return 440 * 2 ** ((semi - 69) / 12);
}

/* ---------- partitura → eventos {t, dur, f[], silaba, vel} ---------- */
export function leerVoz(voz, bpm, unidad) {
  const seg = 60 / bpm * 4 / unidad, ev = [];
  let t = 0;
  for (const tok of String(voz.notas).trim().split(/\s+/)) {
    const [cabeza, d] = tok.split('/'), dur = (d ? +d : 1) * seg;
    if (cabeza !== '-') {
      const [notas, silaba] = cabeza.split(':');
      const vel = notas.endsWith('!') ? 1.25 : notas.endsWith('?') ? .6 : 1; // acento y nota suave
      const limpio = notas.replace(/[!?]$/, '');
      ev.push({ t, dur, f: limpio === 'x' ? [0] : limpio.split('+').map(frecuencia), silaba: silaba || voz.silaba || 'a', vel });
    }
    t += dur;
  }
  return { ev, largo: t };
}

/* ---------- osciladores y envolventes ---------- */
const env = (i, n, a, r, sostener = 1) => {
  const ta = i / SR, tr = (n - i) / SR;
  return Math.min(1, a ? ta / a : 1) * Math.min(1, r ? tr / r : 1) * sostener;
};
let lfsr = 1; // ruido como el del NES: registro de desplazamiento, no Math.random
const ruido = () => { const b = ((lfsr >> 0) ^ (lfsr >> 1)) & 1; lfsr = (lfsr >> 1) | (b << 14); return (lfsr & 1) * 2 - 1; };
// filtro pasabanda (biquad) para los formantes de la voz
function pasabanda(f, q) {
  const w = 2 * Math.PI * f / SR, al = Math.sin(w) / (2 * q), a0 = 1 + al;
  const b0 = al / a0, b2 = -al / a0, a1 = -2 * Math.cos(w) / a0, a2 = (1 - al) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return x => { const y = b0 * x + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
}
// formantes (F1, F2, F3 en Hz) de cada vocal, voz femenina/media
const VOCALES = { a: [800, 1200, 2800], e: [480, 1900, 2650], i: [310, 2300, 3000], o: [500, 850, 2700], u: [350, 700, 2500] };

const INST = {
  // melodía: onda de pulso al 25 %, con vibrato que entra despacio (como una quena)
  pulso(e, n, k, o) { const ph = fase(e, k, o, .006); return (frac(ph) < (o.duty || .25) ? 1 : -1) * env(k, n, .01, Math.min(.08, n / SR * .3)) * (1 - k / n * .25); },
  pulso8(e, n, k, o) { return INST.pulso(e, n, k, { ...o, duty: .125 }); },
  // bajo: triángulo en 16 escalones, igual que el chip del NES
  triangulo(e, n, k, o) { const p = frac(e.f[0] * k / SR); const tri = 1 - 4 * Math.abs(p - .5); return Math.round(tri * 7.5) / 7.5 * env(k, n, .004, .03); },
  // charango: acorde rasgueado (cada cuerda entra 12 ms después) que se apaga rápido
  charango(e, n, k, o) {
    let s = 0;
    e.f.forEach((f, j) => { const kk = k - j * SR * .012; if (kk > 0) s += (frac(f * kk / SR) < .125 ? 1 : -1) * Math.exp(-kk / SR * 7); });
    return s / Math.sqrt(e.f.length) * env(k, n, 0, .02);
  },
  bombo(e, n, k) { const tt = k / SR; return Math.sin(2 * Math.PI * (50 * tt + 90 / 30 * (1 - Math.exp(-tt * 30)))) * Math.exp(-tt * 8) * env(k, n, 0, .01); },
  caja(e, n, k) { const tt = k / SR; return (ruido() * .8 + Math.sin(2 * Math.PI * 190 * tt) * .4) * Math.exp(-tt * 18); },
  maraca(e, n, k) { const tt = k / SR; return ruido() * Math.exp(-tt * 45) * .6; },
  palmas(e, n, k) { const tt = k / SR; const golpe = [0, .009, .02].reduce((s, d) => s + (tt >= d ? Math.exp(-(tt - d) * 60) : 0), 0); return ruido() * golpe * .5; },
  campana(e, n, k) { const tt = k / SR; return [[1, 1], [2.76, .5], [5.4, .25]].reduce((s, [m, a]) => s + Math.sin(2 * Math.PI * e.f[0] * m * tt) * a, 0) * Math.exp(-tt * 3) * .5; },
};
const frac = x => x - Math.floor(x);
// fase con vibrato acumulada por nota (se guarda en el evento para que sea continua)
function fase(e, k, o, prof) {
  if (!e._ph || k === 0) e._ph = 0;
  const vib = 1 + prof * Math.sin(2 * Math.PI * 5.3 * k / SR) * Math.min(1, k / SR / .3);
  e._ph += e.f[0] * vib / SR;
  return e._ph;
}
// coro: una fuente glótica (diente de sierra suavizado) pasa por tres formantes; tres cantantes un poco desafinados entre sí
function cantar(e, n, o) {
  const out = new Float32Array(n), sil = e.silaba.toLowerCase();
  const vocal = [...sil].reverse().find(c => VOCALES[c]) || 'a', cons = sil[0] !== vocal ? sil[0] : '';
  const F = VOCALES[vocal], gen = o.grave ? .78 : 1;
  const cantores = o.cantores || 3;
  for (let c = 0; c < cantores; c++) {
    const des = 1 + (c - (cantores - 1) / 2) * .006, filtros = F.map((f, j) => pasabanda(f * gen * (1 + c * .01), [6, 9, 12][j]));
    const ganF = [1, .55, .3];
    let ph = 0;
    for (let k = 0; k < n; k++) {
      const tt = k / SR;
      const vib = 1 + .012 * Math.sin(2 * Math.PI * (5 + c * .3) * tt + c) * Math.min(1, tt / .35);
      // consonantes: l/n/m bajan los formantes al principio; d/t/b dan un golpecito de ruido
      const inicio = Math.min(1, tt / .06);
      ph += e.f[0] * des * vib / SR;
      let src = (frac(ph) * 2 - 1) * .6 + Math.sin(2 * Math.PI * ph) * .4;
      if ((cons === 'd' || cons === 't' || cons === 'b') && tt < .02) src += ruido() * (1 - tt / .02) * .8;
      let s = 0;
      for (let j = 0; j < 3; j++) s += filtros[j](src) * ganF[j];
      s = s * 2.2 + src * .08; // un poco de la fuente cruda: el zumbido de la garganta
      if (cons === 'm' || cons === 'n') s = s * inicio + src * (1 - inicio) * .15; // zumbido nasal antes de abrir la boca
      if (cons === 'l') s *= .4 + .6 * inicio;
      out[k] += s * env(k, n, .03, Math.min(.12, n / SR * .35)) / cantores;
    }
  }
  return out;
}

/* ---------- mezcla ---------- */
export function renderizar(cancion, { dur } = {}) {
  const bpm = cancion.bpm || 120, unidad = cancion.unidad || 16;
  const voces = (cancion.voces || []).map(v => ({ ...v, ...leerVoz(v, bpm, unidad) }));
  const largo = dur || Math.max(...voces.map(v => v.largo));
  const N = Math.ceil(largo * SR), L = new Float32Array(N), R = new Float32Array(N);
  for (const v of voces) {
    const vol = v.vol == null ? .5 : v.vol, pan = v.pan || 0, desde = v.desde || 0;
    const veces = v.repetir ? Math.ceil((largo - desde) / v.largo) : 1;
    for (let r = 0; r < veces; r++) for (const e0 of v.ev) {
      const e = { ...e0, t: e0.t + desde + r * v.largo };
      if (e.t >= largo) continue;
      const cola = v.inst === 'campana' ? 1.5 : v.inst === 'bombo' ? .4 : v.inst === 'caja' || v.inst === 'palmas' ? .25 : 0;
      const n = Math.floor((e.dur * (v.legato || .97) + cola) * SR), i0 = Math.floor(e.t * SR);
      const muestras = v.inst === 'coro' ? cantar(e, n, v) : Float32Array.from({ length: n }, (_, k) => INST[v.inst](e, n, k, v));
      for (let k = 0; k < n && i0 + k < N; k++) {
        const s = muestras[k] * vol * e.vel;
        L[i0 + k] += s * (1 - pan) * .7; R[i0 + k] += s * (1 + pan) * .7;
      }
    }
  }
  // eco corto de calle (dos rebotes) y "crush": baja la resolución para que suene a consola vieja, como se ven los píxeles
  for (const [d, g] of [[.11, .22], [.23, .12]]) { const o = Math.floor(d * SR); for (let i = N - 1; i >= o; i--) { L[i] += R[i - o] * g; R[i] += L[i - o] * g; } }
  const crush = cancion.crush || 0;
  if (crush) {
    const pasos = Math.round(2 ** (12 - crush * 8)), cada = 1 + Math.round(crush * 3);
    for (const C of [L, R]) for (let i = 0; i < N; i++) C[i] = i % cada ? C[i - 1] : Math.round(C[i] * pasos) / pasos;
  }
  let pico = 1e-9; for (let i = 0; i < N; i++) pico = Math.max(pico, Math.abs(L[i]), Math.abs(R[i]));
  for (let i = 0; i < N; i++) { L[i] *= .85 / pico; R[i] *= .85 / pico; }
  return [L, R];
}

/* ---------- MIDI → partitura (para melodías sacadas a oído en BeepBox, MuseScore, etc.) ---------- */
export function desdeMidi(buf, instrumentos = ['pulso', 'triangulo', 'charango', 'coro']) {
  const d = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let p = 14; const division = d.getUint16(12);
  let tempo = 500000; const pistas = [];
  const vlq = () => { let v = 0, b; do { b = d.getUint8(p++); v = (v << 7) | (b & 127); } while (b & 128); return v; };
  while (p < d.byteLength) {
    const tipo = String.fromCharCode(...buf.slice(p, p + 4)), lar = d.getUint32(p + 4); p += 8;
    if (tipo !== 'MTrk') { p += lar; continue; }
    const fin = p + lar, abiertas = {}, notas = []; let tick = 0, estado = 0;
    while (p < fin) {
      tick += vlq();
      let st = d.getUint8(p); if (st & 128) { estado = st; p++; } else st = estado;
      const cmd = st & 0xf0;
      if (st === 0xff) { const m = d.getUint8(p++), l = vlq(); if (m === 0x51) tempo = (d.getUint8(p) << 16) | (d.getUint8(p + 1) << 8) | d.getUint8(p + 2); p += l; }
      else if (st === 0xf0 || st === 0xf7) p += vlq();
      else if (cmd === 0x90 || cmd === 0x80) {
        const nota = d.getUint8(p++), vel = d.getUint8(p++);
        if (cmd === 0x90 && vel) abiertas[nota] = [tick, vel];
        else if (abiertas[nota]) { notas.push({ ini: abiertas[nota][0], fin: tick, nota, vel: abiertas[nota][1] }); delete abiertas[nota]; }
      } else p += cmd === 0xc0 || cmd === 0xd0 ? 1 : 2;
    }
    p = fin;
    if (notas.length) pistas.push(notas);
  }
  const seg = tempo / 1e6 / division; // segundos por tick (sin cambios de tempo a mitad)
  return pistas.map((notas, i) => ({ inst: instrumentos[i % instrumentos.length], ev: notas.map(n => ({ t: n.ini * seg, dur: (n.fin - n.ini) * seg, f: [440 * 2 ** ((n.nota - 69) / 12)], silaba: 'la', vel: n.vel / 100 })) }));
}

export function aWav([L, R]) {
  const n = L.length, b = new DataView(new ArrayBuffer(44 + n * 4));
  const s = (o, t) => [...t].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  s(0, 'RIFF'); b.setUint32(4, 36 + n * 4, true); s(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 2, true);
  b.setUint32(24, SR, true); b.setUint32(28, SR * 4, true); b.setUint16(32, 4, true); b.setUint16(34, 16, true); s(36, 'data'); b.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) { b.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true); b.setInt16(46 + i * 4, Math.max(-1, Math.min(1, R[i])) * 32767, true); }
  return new Uint8Array(b.buffer);
}

// línea de comandos (solo en Node)
if (typeof process !== 'undefined' && process.argv[1] && import.meta.url.endsWith(process.argv[1].split(/[\\/]/).pop())) {
  const fs = await import('node:fs'), path = await import('node:path'), { fileURLToPath } = await import('node:url');
  const [, , entrada, salida0] = process.argv, iDur = process.argv.indexOf('--dur');
  const dur = iDur > 0 ? +process.argv[iDur + 1] : undefined;
  const ruta = fs.existsSync(entrada) ? entrada : path.join(path.dirname(fileURLToPath(import.meta.url)), 'canciones', entrada + '.json');
  let cancion;
  if (ruta.endsWith('.mid')) { // el MIDI ya trae tiempos absolutos
    const voces = desdeMidi(fs.readFileSync(ruta));
    cancion = { crush: .3, _midi: voces, _largo: dur || Math.max(...voces.flatMap(v => v.ev.map(e => e.t + e.dur))) };
  } else cancion = JSON.parse(fs.readFileSync(ruta, 'utf8'));
  const audio = cancion._midi ? renderizarEventos(cancion._midi, cancion._largo, cancion.crush) : renderizar(cancion, { dur });
  const salida = salida0 && !salida0.startsWith('--') ? salida0 : ruta.replace(/\.(json|mid)$/, '.wav');
  fs.writeFileSync(salida, aWav(audio));
  console.log(`listo ${salida} · ${(audio[0].length / SR).toFixed(1)} s`);
}
// mezcla eventos ya en segundos (lo que sale del MIDI)
export function renderizarEventos(voces, largo, crush = .3) {
  const cancion = { bpm: 60, unidad: 4, crush, voces: [] };
  // se reutiliza renderizar() armando voces "en segundos": unidad 4 a 60 bpm = 1 s por unidad
  for (const v of voces) {
    let t = 0; const toks = [];
    for (const e of v.ev.sort((a, b) => a.t - b.t)) {
      if (e.t > t + 1e-4) toks.push(`-/${(e.t - t).toFixed(4)}`);
      const nombre = midiANombre(e.f[0]);
      toks.push(`${nombre}${v.inst === 'coro' ? ':la' : ''}/${e.dur.toFixed(4)}`); t = e.t + e.dur;
    }
    cancion.voces.push({ inst: v.inst, notas: toks.join(' ') || '-', vol: .5 });
  }
  return renderizar(cancion, { dur: largo });
}
function midiANombre(f) {
  const m = Math.round(69 + 12 * Math.log2(f / 440)), n = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'][m % 12];
  return n + (Math.floor(m / 12) - 1);
}
