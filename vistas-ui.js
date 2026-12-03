'use strict';
// Página del juego: cambiar la vista (lado de la cámara) y la paleta sin salir del juego.
// Los valores van en la dirección (?giro=2&gama=noche), así un enlace puede abrir el juego ya en una vista.
// También sirven  ?espejo=1  ?elev=60  ?fondo=ff0066
function pixeladorDesdeURL(scene) {
  const q = new URLSearchParams(location.search);
  for (const k of ['giro', 'espejo', 'elev']) if (q.has(k) && !isNaN(+q.get(k))) scene[k] = +q.get(k);
  if (/^\w+$/.test(q.get('gama') || '')) scene.gama = q.get('gama');
  if (/^#?[\da-f]{6}$/i.test(q.get('fondo') || '')) scene.fondo = '#' + q.get('fondo').replace('#', '');
  return scene;
}
(() => {
  const ir = (k, v) => { const q = new URLSearchParams(location.search); q.set(k, v); location.search = q.toString(); };
  const sc = () => window.PP_SCENE || {};
  const vista = () => ir('giro', ((+sc().giro || 0) + 1) % 4);
  const color = () => {
    const nombres = Object.keys(window.PIXELADOR_GAMAS || { original: 1 });
    ir('gama', nombres[(nombres.indexOf(sc().gama || 'original') + 1) % nombres.length]);
  };
  const b = id => document.getElementById(id);
  if (b('vistaBtn')) b('vistaBtn').addEventListener('click', e => { e.stopPropagation(); vista(); });
  if (b('colorBtn')) b('colorBtn').addEventListener('click', e => { e.stopPropagation(); color(); });
  addEventListener('keydown', e => { if (e.key === 'v' || e.key === 'V') vista(); if (e.key === 'c' || e.key === 'C') color(); });
})();
