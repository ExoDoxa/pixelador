'use strict';
// Página del juego: cambiar la vista (lado de la cámara) y la paleta sin salir del juego.
// Los valores van en la dirección (?giro=2&gama=noche), así un enlace puede abrir el juego ya en una vista.
// También sirven  ?espejo=1  ?elev=60  ?fondo=ff0066
// vistas con nombre: el botón "vista" pasa por estas, en orden. Todas se pueden jugar.
const PIXELADOR_VISTAS = [
  { nombre: 'clásica' },
  { nombre: 'detrás del tejero', yaw: -45, elev: 36 },
  { nombre: 'desde arriba', elev: 64 },
  { nombre: 'espejo', espejo: 1 },
  { nombre: '¿y atrás?', giro: 2 },
];
function pixeladorDesdeURL(scene) {
  const q = new URLSearchParams(location.search);
  const v = PIXELADOR_VISTAS[+q.get('vista')];
  if (v) { for (const k of ['giro', 'yaw', 'elev', 'espejo']) delete scene[k]; Object.assign(scene, v); delete scene.nombre; scene.vista = +q.get('vista'); }
  for (const k of ['giro', 'yaw', 'espejo', 'elev']) if (q.has(k) && !isNaN(+q.get(k))) scene[k] = +q.get(k);
  if (/^\w+$/.test(q.get('gama') || '')) scene.gama = q.get('gama');
  if (/^#?[\da-f]{6}$/i.test(q.get('fondo') || '')) scene.fondo = '#' + q.get('fondo').replace('#', '');
  return scene;
}
(() => {
  const ir = (k, v) => { const q = new URLSearchParams(location.search); q.set(k, v); location.search = q.toString(); };
  const sc = () => window.PP_SCENE || {};
  const vista = () => { const q = new URLSearchParams(location.search); ['giro', 'yaw', 'elev', 'espejo'].forEach(k => q.delete(k)); q.set('vista', ((+sc().vista || 0) + 1) % PIXELADOR_VISTAS.length); location.search = q.toString(); };
  // el botón dice en qué vista y en qué color está
  addEventListener('load', () => {
    const v = PIXELADOR_VISTAS[+sc().vista || 0], g = (window.PIXELADOR_GAMAS || {})[sc().gama || 'original'];
    if (b('vistaBtn')) b('vistaBtn').textContent = 'vista: ' + (v ? v.nombre : 'clásica');
    if (b('colorBtn')) b('colorBtn').textContent = 'color: ' + (g && g.nombre ? g.nombre.toLowerCase() : 'original');
  });
  const color = () => {
    const nombres = Object.keys(window.PIXELADOR_GAMAS || { original: 1 });
    ir('gama', nombres[(nombres.indexOf(sc().gama || 'original') + 1) % nombres.length]);
  };
  const b = id => document.getElementById(id);
  if (b('vistaBtn')) b('vistaBtn').addEventListener('click', e => { e.stopPropagation(); vista(); });
  if (b('colorBtn')) b('colorBtn').addEventListener('click', e => { e.stopPropagation(); color(); });
  addEventListener('keydown', e => { if (e.key === 'v' || e.key === 'V') vista(); if (e.key === 'c' || e.key === 'C') color(); });
})();
