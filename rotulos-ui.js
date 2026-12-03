'use strict';
// Rótulos del video (gancho, dato, cierre y tarjeta final) en el Taller: panel de edición y vista previa sobre el lienzo.
// La disposición es la misma que usa finalizar.py para el video, para que lo que ves sea lo que sale.
// Se guardan en los ajustes del proyecto como cfg.rotulos.
const CIERRE_DEF = 'esto no está dibujado: es código';
function normalizarRotulos() {
  const r = cfg.rotulos && typeof cfg.rotulos === 'object' ? cfg.rotulos : {};
  cfg.rotulos = {
    plantilla: 'arriba', gancho: cfg.titulo || '', dato: cfg.subtitulo || '', cierre: CIERRE_DEF, color: 'oscuro', escala: 1,
    ...r, final: { texto: '', dur: 2.5, ...(r.final || {}) },
  };
}

/* ---------- disposición (gemela de rotulos() en finalizar.py) ---------- */
const medidor = document.createElement('canvas').getContext('2d');
const fuenteR = (tam, negrita) => `${negrita ? 'bold ' : ''}${tam}px Consolas, "Cascadia Mono", monospace`;
function medirR(texto, tam, negrita) { medidor.font = fuenteR(tam, negrita); return medidor.measureText(texto).width; }
function partirR(texto, tam, negrita, ancho) {
  const lineas = []; let act = '';
  for (const p of String(texto || '').split(/\s+/).filter(Boolean)) {
    const prueba = (act + ' ' + p).trim();
    if (act && medirR(prueba, tam, negrita) > ancho) { lineas.push(act); act = p; } else act = prueba;
  }
  return act ? [...lineas, act] : lineas;
}
// VW×VH = tamaño del video; devuelve los textos en píxeles del video
function disponerRotulos(r, VW, VH) {
  if (r.plantilla === 'ninguno') return { fijos: [], final: [] };
  const base = VW / 1080, K = base * (+r.escala || 1);
  const [tinta, gris] = r.color === 'claro' ? ['rgb(250,250,248)', 'rgb(205,203,197)'] : ['rgb(28,27,25)', 'rgb(139,135,127)'];
  const centrado = r.plantilla === 'centrado' || r.plantilla === 'titular', m = 64 * base, ancho = VW - 2 * m;
  const x = centrado ? VW / 2 : m, ancla = centrado ? 'centro' : 'izq';
  const tG = (r.plantilla === 'titular' ? 56 : 34) * K, tD = 30 * K, fijos = [];
  let y = VH * .135;
  for (const ln of partirR(r.gancho, tG, true, ancho)) { fijos.push({ texto: ln, x, y, tam: tG, negrita: true, color: tinta, ancla }); y += tG * 1.25; }
  y += tD * .3;
  for (const ln of partirR(r.dato, tD, false, ancho)) { fijos.push({ texto: ln, x, y, tam: tD, negrita: false, color: gris, ancla }); y += tD * 1.3; }
  const cierre = partirR(r.cierre, tD, false, ancho), yc = VH * .77 - (cierre.length - 1) * tD * 1.3;
  cierre.forEach((ln, i) => fijos.push({ texto: ln, x, y: yc + i * tD * 1.3, tam: tD, negrita: false, color: gris, ancla }));
  const final = []; let yf = VH * .66;
  for (const ln of partirR(r.final?.texto, tG, true, ancho)) { final.push({ texto: ln, x: VW / 2, y: yf, tam: tG, negrita: true, color: tinta, ancla: 'centro' }); yf += tG * 1.25; }
  return { fijos, final };
}

/* ---------- vista previa sobre la hoja principal ---------- */
const pintarHojaBase = pintarHoja;
pintarHoja = (arte, ox, nombre, dpr) => {
  pintarHojaBase(arte, ox, nombre, dpr);
  if (arte !== vw()?.document?.getElementById('c')) return; // solo sobre la hoja principal
  normalizarRotulos();
  const e = escala(), VW = arte.width * e, VH = arte.height * e;
  // dibujamos en píxeles del video: la hoja mide arte.width, así que todo se divide por la escala de salida
  g.setTransform(dpr * vista.z / e, 0, 0, dpr * vista.z / e, dpr * (vista.x + ox * vista.z), dpr * vista.y);
  g.shadowColor = 'transparent';
  if ($('zonasIG').checked && VH / VW > 1.5) { // franjas que tapan los botones de Instagram en un video vertical
    g.fillStyle = 'rgba(139,124,246,.10)'; g.fillRect(0, 0, VW, VH * .13); g.fillRect(0, VH * .79, VW, VH * .21);
    g.strokeStyle = 'rgba(139,124,246,.55)'; g.lineWidth = 2 * e / vista.z;
    g.beginPath(); g.moveTo(0, VH * .13); g.lineTo(VW, VH * .13); g.moveTo(0, VH * .79); g.lineTo(VW, VH * .79); g.stroke();
  }
  const { fijos, final } = disponerRotulos(cfg.rotulos, VW, VH);
  const mostrarFinal = final.length && t >= cfg.dur - (+cfg.rotulos.final.dur || 0);
  g.textBaseline = 'top';
  for (const it of [...fijos, ...(mostrarFinal ? final : [])]) {
    g.font = fuenteR(it.tam, it.negrita); g.fillStyle = it.color; g.textAlign = it.ancla === 'centro' ? 'center' : 'left';
    g.fillText(it.texto, it.x, it.y);
  }
  g.textAlign = 'left';
};

/* ---------- panel ---------- */
const CAMPOS_R = { rGancho: 'gancho', rDato: 'dato', rCierre: 'cierre' };
function pintarPanelRotulos() {
  normalizarRotulos();
  const r = cfg.rotulos;
  for (const [id, k] of Object.entries(CAMPOS_R)) if (document.activeElement !== $(id)) $(id).value = r[k] || '';
  if (document.activeElement !== $('rFinal')) $('rFinal').value = r.final.texto || '';
  $$('[data-plantilla]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.plantilla === r.plantilla)));
  $$('[data-rcolor]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.rcolor === r.color)));
}
const pintarTodoBase = pintarTodo;
pintarTodo = () => { normalizarRotulos(); pintarTodoBase(); pintarPanelRotulos(); };
for (const [id, k] of Object.entries(CAMPOS_R)) $(id).addEventListener('input', e => { normalizarRotulos(); cfg.rotulos[k] = e.target.value; pintarLienzo(); });
$('rFinal').addEventListener('input', e => { normalizarRotulos(); cfg.rotulos.final.texto = e.target.value; pintarLienzo(); });
$$('[data-plantilla]').forEach(b => b.addEventListener('click', () => { normalizarRotulos(); cfg.rotulos.plantilla = b.dataset.plantilla; pintarPanelRotulos(); pintarLienzo(); }));
$$('[data-rcolor]').forEach(b => b.addEventListener('click', () => { normalizarRotulos(); cfg.rotulos.color = b.dataset.rcolor; pintarPanelRotulos(); pintarLienzo(); }));
$('zonasIG').addEventListener('change', pintarLienzo);
// al escribir en los rótulos, que las teclas no muevan la línea de tiempo
for (const id of [...Object.keys(CAMPOS_R), 'rFinal']) $(id).addEventListener('keydown', e => e.stopPropagation());
