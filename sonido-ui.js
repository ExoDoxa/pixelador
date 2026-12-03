'use strict';
// Pestaña Sonido del Taller de píxeles: pistas de audio sobre la misma línea de tiempo del video.
// Se carga después de editor.html, tablero-ui.js y rotulos-ui.js, y usa sus funciones (cfg, t, play, api, aviso, $, …).
//
// Cada pista se guarda en los ajustes del proyecto como cfg.pistas[]:
//   { id, tipo: 'chip' | 'archivo' | 'ambiente', fuente, nombre, vol, desde, recorte, largo, entra, sale, muda }
//   chip     = una canción de musica/canciones/ hecha con el sintetizador (se renderiza al largo del video)
//   archivo  = un audio subido (audio/<proyecto>/…)
//   ambiente = el público, el talco y los gritos que genera finalizar.py
// desde = en qué segundo del video empieza · recorte = desde qué segundo del audio · largo = cuánto suena (null: hasta el final)
// entra / sale = fundidos en segundos. finalizar.py mezcla exactamente esto al exportar el video.

const COL_TIPO = { chip: '#ffd60a', archivo: '#63d297', ambiente: '#8b7cf6' };
let ac = null; const buffers = new Map(), picos = new Map();
const sonando = [];

/* ---------- datos ---------- */
const pistas = () => (cfg.pistas ||= []);
const nuevaId = () => 'p' + Math.random().toString(36).slice(2, 8);
function urlDe(p) {
  if (p.tipo === 'chip') return `/api/chip/${p.fuente}.wav?dur=${Math.ceil(cfg.dur)}`;
  if (p.tipo === 'archivo') return '/' + p.fuente.split('/').map(encodeURIComponent).join('/');
  return null;
}
function audio() { return ac ||= new AudioContext(); }
// el ambiente se escucha aquí como un murmullo de ruido filtrado (el de verdad lo hace finalizar.py)
function bufferAmbiente(dur) {
  const sr = 48000, n = Math.ceil(dur * sr), b = audio().createBuffer(1, n, sr), d = b.getChannelData(0);
  let y = 0; for (let i = 0; i < n; i++) { y += (Math.random() * 2 - 1 - y) * .02; d[i] = y * 3 * (.6 + .4 * Math.sin(i / sr * 1.9) ** 2); }
  return b;
}
async function cargarBuffer(p) {
  const clave = p.tipo === 'ambiente' ? 'ambiente' + cfg.dur : urlDe(p);
  if (buffers.has(clave)) return buffers.get(clave);
  const prom = (async () => {
    if (p.tipo === 'ambiente') return bufferAmbiente(cfg.dur);
    const datos = await fetch(clave).then(r => { if (!r.ok) throw new Error('no cargó ' + p.nombre); return r.arrayBuffer(); });
    return audio().decodeAudioData(datos);
  })();
  buffers.set(clave, prom);
  const b = await prom;
  // picos para dibujar la onda: 2000 columnas
  const ch = b.getChannelData(0), cols = 2000, por = Math.max(1, Math.floor(ch.length / cols)), pk = new Float32Array(cols);
  for (let c = 0; c < cols; c++) { let m = 0; for (let i = c * por, e = Math.min(ch.length, i + por); i < e; i += 4) m = Math.max(m, Math.abs(ch[i])); pk[c] = m; }
  picos.set(clave, { pk, dur: b.duration });
  return b;
}
const claveDe = p => p.tipo === 'ambiente' ? 'ambiente' + cfg.dur : urlDe(p);
const largoDe = (p, b) => p.largo ?? Math.max(.05, (b?.duration ?? picos.get(claveDe(p))?.dur ?? cfg.dur) - (p.recorte || 0));

/* ---------- reproducir con el video ---------- */
function callar() { while (sonando.length) { try { sonando.pop().stop(); } catch { } } }
async function sonar() {
  callar();
  const ctx = audio(); if (ctx.state === 'suspended') await ctx.resume();
  const hay = pistas().some(p => p.solo);
  for (const p of pistas()) {
    if (p.muda || (hay && !p.solo)) continue;
    const b = await cargarBuffer(p).catch(e => { aviso(String(e.message || e)); return null; });
    if (!b || !play) continue;
    const L = largoDe(p, b), fin = p.desde + L;
    if (t >= fin) continue;
    const ahora = ctx.currentTime, retraso = Math.max(0, p.desde - t), dentro = Math.max(0, t - p.desde);
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = b; src.connect(g).connect(ctx.destination);
    // volumen con fundidos de entrada y salida, a partir de donde está el cabezal
    const v = p.vol ?? 1, e = p.entra || 0, s = p.sale || 0;
    const nivel = x => v * Math.min(1, e ? x / e : 1, s ? (L - x) / s : 1);
    g.gain.setValueAtTime(nivel(dentro), ahora + retraso);
    if (e && dentro < e) g.gain.linearRampToValueAtTime(v * Math.min(1, s ? (L - e) / s : 1), ahora + retraso + (e - dentro));
    if (s) { const xs = Math.max(dentro, L - s); g.gain.setValueAtTime(nivel(xs), ahora + retraso + (xs - dentro)); g.gain.linearRampToValueAtTime(0, ahora + retraso + (L - dentro)); }
    src.start(ahora + retraso, (p.recorte || 0) + dentro, L - dentro);
    sonando.push(src);
  }
}
const pararBase = parar, alternarBase = alternar;
parar = () => { pararBase(); callar(); };
alternar = () => { alternarBase(); if (play) sonar(); else callar(); };
$('play').onclick = alternar;
// si el video vuelve al principio (bucle) o alguien mueve el cabezal mientras suena, el audio se reacomoda
let tAntes = 0;
(function vigilar() {
  if (play && (t < tAntes - .05 || t > tAntes + .5)) sonar();
  tAntes = t; requestAnimationFrame(vigilar);
})();

/* ---------- vista ---------- */
const mostrarVistaBase = mostrarVista;
mostrarVista = v => {
  const son = v === 'sonido';
  mostrarVistaBase(son ? 'lienzo' : v);
  vistaActiva = v;
  $$('[data-vista]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.vista === v)));
  document.querySelector('.app').classList.toggle('con-sonido', son);
  $('capas').hidden = !son;
  if (son) { pintarPistas(); cargarMenu(); }
  requestAnimationFrame(() => { tamLienzo(); pintarPista(); dibujarCarriles(); });
};

function pintarPistas() {
  const filas = $('filas'); filas.innerHTML = '';
  $('cuentaPistas').textContent = pistas().length ? `· ${pistas().length}` : '';
  if (!pistas().length) { filas.innerHTML = '<div class="sin-pistas">Sin pistas todavía. Con <b>+ Pista</b> agregas una canción del sintetizador, un audio tuyo o el ambiente de la calle.</div>'; return; }
  for (const p of pistas()) {
    const f = document.createElement('div');
    f.className = 'fila-pista' + (p.muda ? ' muda' : ''); f.dataset.id = p.id;
    f.innerHTML = `<div class="cab">
        <div class="nom"><i class="tipo" style="background:${COL_TIPO[p.tipo]}"></i><b title="${p.nombre}">${p.nombre}</b>
          <span class="mini"><button data-a="muda" aria-pressed="${!!p.muda}" title="Silenciar">M</button><button data-a="solo" aria-pressed="${!!p.solo}" title="Solo esta">S</button><button data-a="quitar" title="Quitar pista">×</button></span></div>
        <div class="mini">vol <span class="arrastre" data-k="vol" data-paso=".01" data-min="0" data-max="2"></span>
          ↗<span class="arrastre" data-k="entra" data-paso=".02" data-min="0" data-max="20"></span>
          ↘<span class="arrastre" data-k="sale" data-paso=".02" data-min="0" data-max="20"></span></div>
      </div><canvas></canvas>`;
    filas.append(f);
    f.querySelector('[data-a=muda]').onclick = () => { p.muda = !p.muda; pintarPistas(); reiniciarSonido(); };
    f.querySelector('[data-a=solo]').onclick = () => { p.solo = !p.solo; pintarPistas(); reiniciarSonido(); };
    f.querySelector('[data-a=quitar]').onclick = () => { cfg.pistas = pistas().filter(q => q !== p); pintarPistas(); reiniciarSonido(); aviso('Pista quitada (Guardar para que quede así)'); };
    // números que se arrastran: hacia la derecha sube, doble clic para escribir
    for (const el of f.querySelectorAll('.arrastre')) {
      const k = el.dataset.k, paso = +el.dataset.paso, min = +el.dataset.min, max = +el.dataset.max;
      const pintar = () => { el.textContent = k === 'vol' ? Math.round((p[k] ?? 1) * 100) + '%' : (p[k] || 0).toFixed(1) + 's'; };
      pintar();
      el.onpointerdown = e => {
        el.setPointerCapture(e.pointerId); const x0 = e.clientX, v0 = p[k] ?? (k === 'vol' ? 1 : 0);
        el.onpointermove = ev => { p[k] = Math.min(max, Math.max(min, Math.round((v0 + (ev.clientX - x0) * paso) / paso) * paso)); pintar(); dibujarCarriles(); };
        el.onpointerup = () => { el.onpointermove = null; reiniciarSonido(); };
      };
      el.ondblclick = () => { const r = prompt(k === 'vol' ? 'Volumen (%)' : 'Segundos', k === 'vol' ? Math.round((p[k] ?? 1) * 100) : p[k] || 0); if (r == null || isNaN(+r)) return; p[k] = Math.min(max, Math.max(min, k === 'vol' ? +r / 100 : +r)); pintar(); dibujarCarriles(); reiniciarSonido(); };
    }
    tirarBloque(f.querySelector('canvas'), p);
    cargarBuffer(p).then(dibujarCarriles).catch(() => { });
  }
  dibujarCarriles();
}
const reiniciarSonido = () => { if (play) sonar(); };

// mismo mapeo de tiempo que la línea de tiempo de arriba (márgenes de 14 px), para que todo quede alineado
function geoCarril(cv) { const r = cv.getBoundingClientRect(); return { w: r.width, h: r.height, x0: 14, x1: r.width - 14 }; }
const sAX = (s, G) => G.x0 + s / cfg.dur * (G.x1 - G.x0), xAS = (x, G) => (x - G.x0) / (G.x1 - G.x0) * cfg.dur;
function dibujarCarriles() {
  if ($('capas').hidden) return;
  const css = getComputedStyle(document.documentElement), col = n => css.getPropertyValue(n).trim();
  for (const f of $$('.fila-pista')) {
    const p = pistas().find(q => q.id === f.dataset.id), cv = f.querySelector('canvas'); if (!p) continue;
    const dpr = devicePixelRatio || 1, G = geoCarril(cv);
    if (cv.width !== Math.round(G.w * dpr) || cv.height !== Math.round(G.h * dpr)) { cv.width = G.w * dpr; cv.height = G.h * dpr; }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, G.w, G.h);
    for (let s = 0; s <= cfg.dur; s += cfg.dur > 40 ? 5 : cfg.dur > 12 ? 2 : 1) { g.fillStyle = col('--linea'); g.fillRect(Math.round(sAX(s, G)), 0, 1, G.h); }
    const info = picos.get(claveDe(p)), L = largoDe(p), xa = sAX(p.desde, G), xb = sAX(p.desde + L, G), c = COL_TIPO[p.tipo];
    g.fillStyle = c + '22'; g.fillRect(xa, 6, xb - xa, G.h - 12);
    g.fillStyle = c; g.fillRect(xa, 6, 2, G.h - 12); g.fillRect(xb - 2, 6, 2, G.h - 12);
    // la onda, con los fundidos aplicados
    if (info) {
      const mid = G.h / 2, alto = (G.h - 16) / 2, v = Math.min(1.4, p.vol ?? 1);
      g.save(); g.beginPath(); g.rect(xa, 6, xb - xa, G.h - 12); g.clip(); g.fillStyle = c + 'bb';
      for (let x = Math.max(0, Math.floor(xa)); x < Math.min(G.w, xb); x++) {
        const tt = xAS(x, G) - p.desde, fuente = (p.recorte || 0) + tt;
        const i = Math.floor(fuente / info.dur * info.pk.length); if (i < 0 || i >= info.pk.length) continue;
        const fade = Math.min(1, p.entra ? tt / p.entra : 1, p.sale ? (L - tt) / p.sale : 1);
        const a = info.pk[i] * alto * v * Math.max(0, fade); g.fillRect(x, mid - a, 1, a * 2 || 1);
      }
      g.restore();
    } else { g.fillStyle = col('--tenue'); g.font = '10px JetBrains Mono, monospace'; g.fillText('cargando…', xa + 6, G.h / 2 + 3); }
    g.fillStyle = col('--texto'); g.font = '10px JetBrains Mono, monospace'; g.fillText(`${p.desde.toFixed(2)}s`, xa + 6, 16);
    const xh = sAX(t, G); g.fillStyle = col('--senal'); g.fillRect(Math.round(xh) - 1, 0, 2, G.h);
  }
}
// arrastrar el bloque: el centro lo mueve, el borde izquierdo recorta el inicio, el derecho el final
function tirarBloque(cv, p) {
  let modo = null, x0 = 0, ini = null;
  const zona = x => { const G = geoCarril(cv), xa = sAX(p.desde, G), xb = sAX(p.desde + largoDe(p), G); return Math.abs(x - xa) < 7 ? 'izq' : Math.abs(x - xb) < 7 ? 'der' : x > xa && x < xb ? 'mover' : null; };
  cv.onpointerdown = e => {
    const x = e.offsetX; modo = zona(x);
    if (!modo) { parar(); t = Math.min(cfg.dur, Math.max(0, xAS(x, geoCarril(cv)))); dibujarCuadro(); modo = 'tiempo'; }
    cv.setPointerCapture(e.pointerId); x0 = x; ini = { desde: p.desde, recorte: p.recorte || 0, largo: largoDe(p) };
  };
  cv.onpointermove = e => {
    const x = e.offsetX;
    if (!modo) { const z = zona(x); cv.style.cursor = z === 'mover' ? 'grab' : z ? 'ew-resize' : 'col-resize'; return; }
    const G = geoCarril(cv), ds = (x - x0) / (G.x1 - G.x0) * cfg.dur, r = v => Math.round(v * 100) / 100;
    const total = picos.get(claveDe(p))?.dur ?? Infinity;
    if (modo === 'tiempo') { t = Math.min(cfg.dur, Math.max(0, xAS(x, G))); dibujarCuadro(); return; }
    if (modo === 'mover') p.desde = r(Math.max(-ini.largo + .1, Math.min(cfg.dur - .1, ini.desde + ds)));
    if (modo === 'izq') { const d = Math.max(-ini.recorte, Math.min(ini.largo - .1, ds)); p.desde = r(ini.desde + d); p.recorte = r(ini.recorte + d); p.largo = r(ini.largo - d); }
    if (modo === 'der') p.largo = r(Math.max(.1, Math.min(total - ini.recorte, ini.largo + ds)));
    dibujarCarriles();
  };
  cv.onpointerup = () => { if (modo && modo !== 'tiempo') reiniciarSonido(); modo = null; };
}
// la línea de tiempo y el cabezal se redibujan juntos
const pintarPistaBase = pintarPista;
pintarPista = () => { pintarPistaBase(); dibujarCarriles(); };
new ResizeObserver(() => dibujarCarriles()).observe($('filas'));

/* ---------- agregar pistas ---------- */
$('pistaMas').onclick = e => { e.stopPropagation(); const m = $('pistaMenu'); m.hidden = !m.hidden; $('pistaMas').setAttribute('aria-expanded', String(!m.hidden)); if (!m.hidden) cargarMenu(); };
addEventListener('click', e => { if (!e.target.closest('.agregar')) { $('pistaMenu').hidden = true; $('pistaMas').setAttribute('aria-expanded', 'false'); } });
function agregar(p) {
  pistas().push({ id: nuevaId(), vol: 1, desde: 0, recorte: 0, largo: null, entra: 0, sale: p.tipo === 'ambiente' ? 0 : 1, muda: false, ...p });
  $('pistaMenu').hidden = true; pintarPistas(); reiniciarSonido(); aviso(`Pista agregada: ${p.nombre}. Guardar para que quede.`);
}
async function cargarMenu() {
  const canciones = await api('/api/canciones').catch(() => []);
  $('listaCanciones').innerHTML = '';
  for (const c of canciones) {
    const b = document.createElement('button'); b.className = 'item';
    b.innerHTML = `<b>${c.nombre}</b><span>${c.midi ? 'MIDI → chip' : 'partitura'} · musica/canciones/${c.archivo}</span>`;
    b.onclick = () => agregar({ tipo: 'chip', fuente: c.nombre, nombre: c.nombre });
    $('listaCanciones').append(b);
  }
  const audios = await api('/api/audio/' + proyecto).catch(() => []);
  $('listaAudios').innerHTML = '';
  for (const a of audios) {
    const b = document.createElement('button'); b.className = 'item';
    b.innerHTML = `<b>${a.nombre}</b><span>${a.fuente}</span>`;
    b.onclick = () => agregar({ tipo: 'archivo', fuente: a.fuente, nombre: a.nombre.replace(/\.\w+$/, '') });
    $('listaAudios').append(b);
  }
}
$('pistaAmbiente').onclick = () => agregar({ tipo: 'ambiente', fuente: 'ambiente', nombre: 'Público y efectos' });
$('audioArchivo').onchange = async e => {
  for (const archivo of e.target.files) {
    aviso('Subiendo ' + archivo.name + '…');
    const datos = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(archivo); });
    const r = await api('/api/audio/' + proyecto, { nombre: archivo.name, datos });
    if (r.error) { aviso(r.error); continue; }
    agregar({ tipo: 'archivo', fuente: r.fuente, nombre: archivo.name.replace(/\.\w+$/, '') });
  }
  e.target.value = '';
};

// al cambiar de proyecto o versión, las pistas son las de sus ajustes
const pintarTodoSon = pintarTodo;
pintarTodo = () => { pintarTodoSon(); callar(); if (!$('capas').hidden) pintarPistas(); else $('cuentaPistas').textContent = cfg.pistas?.length ? `· ${cfg.pistas.length}` : ''; };
