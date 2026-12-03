'use strict';
// Tablero de versiones y referencias del Taller de píxeles. Se carga después del script principal de editor.html
// y usa sus funciones (api, aviso, cfg, proyecto, recargar, vw, sc, $…).
//
// Una versión = el código de la escena + los ajustes en ese momento. Se puede:
//   abrir (se ve en el lienzo y se edita), variar (4 hijas automáticas: color, escala, cámara, tramado, semilla…),
//   pedirle un cambio a Claude (queda pendiente en tablero/pedidos.json), usarla como proyecto actual, renderizarla.
let versionAbierta = null, versiones = [], vistaActiva = 'lienzo';

/* ---------- pestañas Lienzo / Tablero ---------- */
for (const b of $$('[data-vista]')) b.addEventListener('click', () => mostrarVista(b.dataset.vista));
function mostrarVista(v) {
  vistaActiva = v;
  $$('[data-vista]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.vista === v)));
  $('tablero').hidden = v !== 'tablero';
  $('mesa').style.visibility = v === 'tablero' ? 'hidden' : '';
  document.querySelector('.tiempo').style.visibility = v === 'tablero' ? 'hidden' : '';
  if (v === 'tablero') cargarTablero();
  else { tamLienzo(); pintarPista(); }
}

/* ---------- abrir proyecto / versión ---------- */
const abrirProyectoBase = abrirProyecto;
abrirProyecto = async nombre => {
  versionAbierta = null; pintarVersionActual();
  await abrirProyectoBase(nombre);
  $('tabProyecto').textContent = nombre;
  cargarReferencias(); cargarTablero(true);
};
async function abrirVersion(v) {
  versionAbierta = v.id;
  // ajustes de la versión sobre los valores por defecto de la escena
  const base = structuredClone(BASE);
  const fuente = await fetch(`tablero/${proyecto}/${v.id}/escena.js`, { cache: 'no-store' }).then(r => r.text());
  const m = fuente.match(/\/\/ @escena (.*)/);
  if (m) for (const [, k, val] of m[1].matchAll(/(\w+)=([-\d.]+)/g)) base[k] = +val;
  const d = fuente.match(/DUR = SCENE\.dur \|\| ([\d.]+)/); if (d) base.dur = +d[1];
  const a = v.ajustes || {};
  cfg = { ...base, ...a, entrada: { ...base.entrada, ...a.entrada }, salida: { ...base.salida, ...a.salida }, paleta: { ...(a.paleta || {}) } };
  pintarVersionActual(); pintarTodo(); ajustarAlCargar = true; recargar(true);
  mostrarVista('lienzo');
  aviso(`Abierta ${v.id.toUpperCase()}: lo que cambies se guarda como una versión nueva con "+ Versión"`);
}
function pintarVersionActual() {
  $('versionActual').textContent = versionAbierta ? `viendo ${versionAbierta.toUpperCase()}` : '';
  $('guardar').title = versionAbierta ? 'Estás viendo una versión: "Guardar" guarda en el proyecto actual. Usa "+ Versión" para guardarla en el tablero.' : 'Ctrl+S';
}

/* ---------- crear versiones ---------- */
async function crearVersion({ padre = versionAbierta, nota = '', origen = 'manual', ajustes = cfg, codigoDe = versionAbierta } = {}) {
  const r = await api(`/api/tablero/${proyecto}/nueva`, { padre, nota, origen, ajustes: structuredClone(ajustes), codigoDe });
  if (r.error) { aviso(r.error); return null; }
  return r.id;
}
$('guardarVersion').onclick = async () => {
  const id = await crearVersion({ nota: versionAbierta ? `ajustes sobre ${versionAbierta.toUpperCase()}` : 'guardada desde el lienzo' });
  if (!id) return;
  await miniaturaDesdeVista(id, vw());
  aviso(`Guardada como ${id.toUpperCase()}`);
  if (vistaActiva === 'tablero') cargarTablero();
  else contarVersiones();
};

// 4 variaciones automáticas: cada una cambia 2 o 3 cosas al azar y lo deja escrito en su nota
const r01 = Math.random;
function rotarTono([r, g, b], grados) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let h = 0, s = 0;
  if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; }
  h = (h + grados + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2;
  const [a, bb, cc] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [a, bb, cc].map(v => Math.round((v + m) * 255));
}
function mutar(base, paletaVista) {
  const c = structuredClone(base), cambios = [];
  const opciones = [
    () => { const g = Math.round((r01() < .5 ? -1 : 1) * (25 + r01() * 50)); c.paleta = {}; for (const [k, v] of Object.entries(paletaVista || {})) c.paleta[k] = rotarTono(base.paleta?.[k] || v, g); cambios.push(`tono ${g > 0 ? '+' : ''}${g}°`); },
    () => { if (cfg.motor === 'original') return; const s0 = base.s, s1 = Math.round(s0 * (.78 + r01() * .44)); if (s1 === s0) return; c.s = s1; cambios.push(`escala ${s0}→${s1}`); },
    () => { const o = Math.round(base.originY + (r01() - .5) * 120); c.originY = o; cambios.push(`cámara ${o}`); },
    () => { const d = +(r01() * 1.3).toFixed(2); c.dither = d; cambios.push(`tramado ${d}`); },
    () => { const x = +(.4 + r01() * 1.6).toFixed(2); c.shadowX = x; cambios.push(`sombra ${x}`); },
    () => { if (r01() < .35) { c.suave = base.suave ? 0 : 1; cambios.push(c.suave ? 'sombreado suave' : 'facetas'); } },
    () => { c.semilla = Math.floor(r01() * 999) + 1; cambios.push(`gente ${c.semilla}`); },
    () => { const tipos = Object.keys(FX_TIPOS).filter(t => t !== 'ninguno'); c.entrada = { tipo: tipos[Math.floor(r01() * tipos.length)], dur: 1 }; cambios.push('entra con ' + FX_TIPOS[c.entrada.tipo].toLowerCase()); },
    () => { if (r01() < .5) { c.modoColor = base.modoColor === 'color' ? 'gris' : 'color'; cambios.push(c.modoColor === 'gris' ? 'en grises' : 'a color'); } },
  ];
  const n = 2 + Math.floor(r01() * 2), usadas = new Set();
  while (cambios.length < n && usadas.size < opciones.length) { const i = Math.floor(r01() * opciones.length); if (usadas.has(i)) continue; usadas.add(i); opciones[i](); }
  return { ajustes: c, nota: cambios.join(' · ') };
}
async function variar(v) {
  aviso(`Haciendo 4 variaciones de ${v.id.toUpperCase()}…`);
  // la paleta real de la escena (con lo que la versión ya cambió) sale de una vista de esa versión
  const w = await cargarMini(v.id, v.ajustes);
  const pal = w.__escena?.paleta;
  const base = { ...structuredClone(BASE), ...cfgDeFuente(w), ...(v.ajustes || {}) };
  const ids = [];
  for (let k = 0; k < 4; k++) {
    const { ajustes, nota } = mutar(base, pal);
    const id = await crearVersion({ padre: v.id, nota, origen: 'variacion', ajustes, codigoDe: v.id });
    if (!id) continue;
    ids.push(id);
    await miniaturaDesdeVista(id, await cargarMini(id, ajustes));
    cargarTablero();
  }
  aviso(`Listas: ${ids.map(i => i.toUpperCase()).join(', ')}`);
}
// los valores que trae la escena en su línea "// @escena" (los lee la vista al cargar)
function cfgDeFuente(w) { const s = w.PP_SCENE || {}; return { w: s.w, h: s.h, s: s.s, originY: s.originY, shadowX: s.shadowX, shadowY: s.shadowY }; }

/* ---------- miniaturas ---------- */
function cargarMini(id, ajustes) {
  return new Promise(ok => {
    const f = $('vistaMini');
    const fin = e => { if (e.source !== f.contentWindow || e.data?.tipo !== 'vista-lista') return; removeEventListener('message', fin); ok(f.contentWindow); };
    addEventListener('message', fin);
    f.src = `vista.html?escena=${proyecto}&version=${id}&v=${Date.now()}#` + encodeURIComponent(JSON.stringify(ajustes || {}));
  });
}
async function miniaturaDesdeVista(id, w) {
  const s = w.__escena; if (!s?.ver) return;
  // un momento del medio del video, sin los efectos de entrada/salida
  const pp = w.PP_SCENE, e = pp.entrada, sa = pp.salida; pp.entrada = pp.salida = null;
  s.ver(Math.min(s.DUR * .45, 4)); pp.entrada = e; pp.salida = sa;
  // se recorta al dibujo (sin el blanco de alrededor) y se agranda ×2 sin suavizar, para que se lea en la tarjeta
  const c = w.document.getElementById('c'), g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) {
    const i = (y * c.width + x) * 4;
    if (d[i] < 250 || d[i + 1] < 250 || d[i + 2] < 250) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < x0) { x0 = 0; y0 = 0; x1 = c.width - 1; y1 = c.height - 1; }
  const m = 6; x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(c.width - 1, x1 + m); y1 = Math.min(c.height - 1, y1 + m);
  const out = document.createElement('canvas'); out.width = (x1 - x0 + 1) * 2; out.height = (y1 - y0 + 1) * 2;
  const o = out.getContext('2d'); o.imageSmoothingEnabled = false; o.fillStyle = '#fff'; o.fillRect(0, 0, out.width, out.height);
  o.drawImage(c, x0, y0, x1 - x0 + 1, y1 - y0 + 1, 0, 0, out.width, out.height);
  await api(`/api/tablero/${proyecto}/${id}/miniatura`, { png: out.toDataURL('image/png') });
}

/* ---------- el tablero ---------- */
async function contarVersiones() { versiones = await api(`/api/tablero/${proyecto}`); $('cuentaVersiones').textContent = versiones.length ? `· ${versiones.length}` : ''; }
async function cargarTablero(silencioso) {
  await contarVersiones();
  // la primera vez, el proyecto como está queda como V1
  if (!versiones.length && fetchEscenaExiste()) {
    const id = await crearVersion({ padre: null, nota: 'como estaba el proyecto', origen: 'inicial', ajustes: cfg, codigoDe: null });
    if (id) { await miniaturaDesdeVista(id, await cargarMini(id, cfg)); await contarVersiones(); }
  }
  if (silencioso && vistaActiva !== 'tablero') return;
  pintarTarjetas();
  // las que no tienen miniatura la reciben de a una
  for (const v of versiones.filter(v => !v.mini)) { await miniaturaDesdeVista(v.id, await cargarMini(v.id, v.ajustes)); }
  if (versiones.some(v => !v.mini)) { await contarVersiones(); pintarTarjetas(); }
}
const fetchEscenaExiste = () => !!proyecto;
const ORIGEN = { inicial: 'inicial', manual: 'guardada', variacion: 'variación', pedido: 'pedido a Claude', respaldo: 'respaldo' };
function pintarTarjetas() {
  const box = $('tarjetas'); box.innerHTML = '';
  for (const v of [...versiones].reverse()) {
    const t = document.createElement('article');
    t.className = 'tarjeta' + (v.id === versionAbierta ? ' activa' : '') + (versionAbierta && v.padre === versionAbierta ? ' hija' : '');
    t.innerHTML = `
      <div class="img" title="Abrir en el lienzo">${v.mini ? `<img alt="Miniatura de ${v.id}" src="${v.mini}">` : '<span>generando…</span>'}</div>
      <div class="cuerpo">
        <div class="fila1"><b>${v.id.toUpperCase()}${v.padre ? ` <span style="color:var(--apagado)">← ${v.padre.toUpperCase()}</span>` : ''}</b><span class="chip ${v.origen}">${ORIGEN[v.origen] || v.origen}</span></div>
        <div class="nota-v" title="Clic para editar la nota"></div>
        ${(v.pedidos || []).map(q => `<div class="ped ${q.estado === 'pendiente' ? '' : 'hecho'}">${q.estado === 'pendiente' ? '⏳' : '✓'} ${escapar(q.texto)}${q.estado === 'pendiente' ? ' <span style="color:var(--apagado)">· dile a Claude "revisa el tablero"</span>' : ''}</div>`).join('')}
        <div class="botones">
          <button class="boton" data-a="abrir">Abrir</button>
          <button class="boton" data-a="variar" title="4 versiones hijas automáticas">Variar ×4</button>
          <button class="boton" data-a="pedir">Pedir cambio</button>
          <button class="boton" data-a="usar" title="Esta versión pasa a ser el proyecto actual (lo de antes queda como respaldo)">Usar</button>
          ${v.video ? `<a class="boton" href="${v.video}" target="_blank">▶ Video</a>` : `<button class="boton" data-a="video">Video</button>`}
          <button class="boton" data-a="archivar" title="Sacar del tablero (no se borra)">Archivar</button>
        </div>
        <div class="pedir" hidden>
          <textarea placeholder="Qué cambiar. Ej.: más gente en los balcones, la carroza más grande, que llueva talco"></textarea>
          <div class="fila" style="margin:0"><span class="etq">Versiones a sacar</span><select><option>1</option><option selected>2</option><option>3</option><option>4</option></select><button class="boton prim" data-a="enviar">Enviar</button></div>
        </div>
      </div>`;
    const nota = t.querySelector('.nota-v'); nota.textContent = v.nota || '';
    nota.onclick = () => { nota.contentEditable = 'true'; nota.focus(); };
    nota.onblur = async () => { nota.contentEditable = 'false'; await api(`/api/tablero/${proyecto}/${v.id}/nota`, { nota: nota.textContent }); };
    nota.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); nota.blur(); } };
    t.querySelector('.img').onclick = () => abrirVersion(v);
    t.querySelector('[data-a=abrir]').onclick = () => abrirVersion(v);
    t.querySelector('[data-a=variar]').onclick = e => { e.target.disabled = true; variar(v).finally(() => { e.target.disabled = false; }); };
    t.querySelector('[data-a=pedir]').onclick = () => { const p = t.querySelector('.pedir'); p.hidden = !p.hidden; if (!p.hidden) p.querySelector('textarea').focus(); };
    t.querySelector('[data-a=enviar]').onclick = async () => {
      const texto = t.querySelector('textarea').value.trim(); if (!texto) return aviso('Escribe qué quieres cambiar');
      await api(`/api/tablero/${proyecto}/${v.id}/pedido`, { texto, variantes: +t.querySelector('select').value });
      aviso('Pedido guardado. Dile a Claude en el chat: "revisa el tablero"'); cargarTablero();
    };
    t.querySelector('[data-a=usar]').onclick = async () => {
      const r = await api(`/api/tablero/${proyecto}/${v.id}/usar`, {});
      aviso(`${v.id.toUpperCase()} es ahora el proyecto actual (lo anterior quedó como ${r.respaldo?.toUpperCase()})`);
      versionAbierta = null; await abrirProyectoBase(proyecto); pintarVersionActual(); cargarTablero();
    };
    const bv = t.querySelector('[data-a=video]'); if (bv) bv.onclick = () => exportarVideo(v.id);
    t.querySelector('[data-a=archivar]').onclick = async () => { await api(`/api/tablero/${proyecto}/${v.id}/borrar`, {}); if (versionAbierta === v.id) versionAbierta = null; cargarTablero(); };
    box.appendChild(t);
  }
}
const escapar = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
$('tabRecargar').onclick = () => cargarTablero();

/* ---------- exportar (del proyecto o de una versión) ---------- */
async function exportarVideo(version) {
  if (!version) await api('/api/ajustes/' + proyecto, cfg);
  const oh = tam().h * escala();
  const r = await api('/api/render/' + proyecto, { rotulos: true, version });
  if (r.error) return aviso(r.error);
  $('exportar').disabled = true; const t0 = Date.now();
  const mirar = setInterval(async () => {
    const e = await api('/api/render');
    const ult = (e.log.match(/cuadro (\d+)\/(\d+)/g) || []).pop();
    $('estadoRender').innerHTML = e.estado === 'renderizando' ? `renderizando ${version ? version.toUpperCase() + ' ' : ''}${ult ? ult.replace('cuadro ', '') : ''} · ${Math.round((Date.now() - t0) / 1000)} s`
      : e.estado === 'listo' ? `listo · <a href="${e.video}" target="_blank">abrir video</a>` : 'falló: ' + e.log.trim().split('\n').pop();
    if (e.estado !== 'renderizando') { clearInterval(mirar); $('exportar').disabled = false; aviso(e.estado === 'listo' ? 'Video listo' : 'El render falló'); if (vistaActiva === 'tablero') cargarTablero(); }
  }, 1200);
}
$('exportar').onclick = () => exportarVideo(versionAbierta);

/* ---------- referencias ---------- */
async function cargarReferencias() {
  const lista = await api('/api/referencias/' + proyecto), box = $('refs'); box.innerHTML = '';
  if (!lista.length) { box.innerHTML = '<p class="nota" style="grid-column:1/-1;margin:0">Aún no hay referencias para este proyecto.</p>'; return; }
  for (const r of lista) {
    const a = document.createElement('a'); a.href = r.url; a.target = '_blank'; a.title = r.nombre.replace(/^\d+_/, '');
    if (r.nota) a.dataset.nota = r.nota;
    a.innerHTML = r.video ? `<video src="${r.url}" muted preload="metadata"></video>` : `<img alt="" src="${r.url}">`;
    box.appendChild(a);
  }
}
async function subirReferencias(archivos) {
  for (const f of archivos) {
    if (!/^(image|video)\//.test(f.type)) { aviso(f.name + ': solo imágenes o videos'); continue; }
    if (f.size > 140e6) { aviso(f.name + ': muy pesado (máx. 140 MB)'); continue; }
    const datos = await new Promise(ok => { const rd = new FileReader(); rd.onload = () => ok(rd.result); rd.readAsDataURL(f); });
    const r = await api('/api/referencias/' + proyecto, { nombre: f.name, datos, nota: $('refNota').value.trim() });
    if (r.error) aviso(r.error);
  }
  $('refNota').value = ''; aviso('Referencias guardadas en referencias/' + proyecto); cargarReferencias();
}
const zona = $('soltar');
zona.addEventListener('dragover', e => { e.preventDefault(); zona.classList.add('encima'); });
zona.addEventListener('dragleave', () => zona.classList.remove('encima'));
zona.addEventListener('drop', e => { e.preventDefault(); zona.classList.remove('encima'); subirReferencias([...e.dataTransfer.files]); });
$('refArchivo').addEventListener('change', e => subirReferencias([...e.target.files]));

/* ---------- versión jugable ---------- */
// si la escena trae "juego", aparece el botón ▶ Jugar (abre jugar.html con la versión que se está viendo)
addEventListener('message', e => {
  if (e.data?.tipo !== 'vista-lista' || e.source !== $('vista').contentWindow) return;
  const hay = !!sc()?.juego, b = $('jugar');
  b.hidden = !hay; $('exportarJuego').hidden = !hay;
  if (hay) b.href = `jugar.html?escena=${proyecto}${versionAbierta ? '&version=' + versionAbierta : ''}`;
});
$('exportarJuego').onclick = async () => {
  const r = await api('/api/exportar-juego/' + proyecto, { version: versionAbierta });
  if (r.error) return aviso(r.error);
  $('estadoRender').innerHTML = `juego exportado (${r.kb} KB) · <a href="${r.url}" target="_blank">abrir</a>`;
  aviso('Juego exportado en ' + r.carpeta);
};
