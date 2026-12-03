'use strict';
// Corre la versión jugable de una escena (__escena.juego): tamaño en pantalla, clics, arrastres, teclas y el bucle a 30 cuadros/s.
// Lo usan jugar.html (desde el Taller) y los juegos exportados (un solo archivo, sin servidor).
//
// La escena puede ofrecer: iniciar(), paso(dt), hud() → {izquierda, derecha, mensaje, fin},
//   y para la entrada: clic(x, y)  o  presionar(x, y) / mover(x, y) / soltar()  (en píxeles del lienzo),  tecla(k).
function arrancarJuego() {
  const juego = window.__escena && window.__escena.juego, $ = id => document.getElementById(id);
  if (!juego) { $('titulo').innerHTML = '<b>Esta escena todavía no tiene versión jugable</b>'; return; }
  // el título puede traer un subtítulo después de " · ": el nombre va en negro y lo demás en gris
  const [nombre, ...resto] = juego.titulo.split(' · ');
  $('titulo').innerHTML = `<b>${nombre}</b>` + (resto.length ? ' · ' + resto.join(' · ') : '');
  // ayuda: una frase y, si el juego declara teclas, cada una como un botón con forma de tecla (también sirve con el dedo)
  $('ayuda').textContent = juego.ayuda || '';
  for (const [k, que] of juego.teclas || []) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'tecla';
    const pinta = () => { b.innerHTML = `<kbd>${k}</kbd>` + (typeof que === 'function' ? que() : que); };
    b.addEventListener('click', e => { e.stopPropagation(); if (juego.tecla) juego.tecla(k.toLowerCase()); pinta(); b.blur(); });
    addEventListener('keydown', () => setTimeout(pinta, 0)); pinta(); $('ayuda').append(b);
  }
  const lienzo = $('c');

  // tamaño: "pantalla" llena todo lo que se pueda (puede quedar con píxeles de tamaño desigual),
  // "nítido" usa solo múltiplos enteros (todos los píxeles iguales, pero puede quedar más chico)
  const TAMANOS = ['pantalla', 'nítido'];
  let tamano = 'pantalla';
  try { tamano = localStorage.getItem('pixeles-tamano') || 'pantalla'; } catch {}
  // encuadre: si el juego lo pide, la pantalla se acerca a la parte del lienzo donde está el diorama (sin cambiar los píxeles)
  let enc = null;
  function medirEncuadre() {
    if (!juego.encuadre) return null;
    if (juego.encuadre !== 'auto') return juego.encuadre;
    const p = window.__escena.pix, blanco = p[0]; let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (p[y * W + x] !== blanco) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 <= x0) return null;
    const arriba = Math.round((y1 - y0) * .34), lado = 10;     // aire arriba para el vuelo y los globos
    x0 = Math.max(0, x0 - lado); x1 = Math.min(W, x1 + lado); y0 = Math.max(0, y0 - arriba); y1 = Math.min(H, y1 + 12);
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  function ajustar() {
    const R = enc || { x: 0, y: 0, w: W, h: H };
    const margen = enc ? 150 : 84, k = Math.min((innerWidth - (enc ? 24 : 0)) / R.w, (innerHeight - margen) / R.h);
    const dpr = devicePixelRatio || 1, esc = tamano === 'nítido' ? Math.max(1, Math.floor(k * dpr)) / dpr : k;
    lienzo.style.width = Math.round(W * esc) + 'px'; lienzo.style.height = Math.round(H * esc) + 'px';
    const dy = enc ? -8 : 0;
    if (enc) Object.assign(lienzo.style, { position: 'absolute', left: '50%', top: '50%', transform: `translate(calc(-50% + ${Math.round((W / 2 - R.x - R.w / 2) * esc)}px), calc(-50% + ${Math.round((H / 2 - R.y - R.h / 2) * esc) + dy}px))` });
    if (enc) { const m = $('mensaje'); m.classList.add('pista'); m.style.bottom = 'auto'; m.style.top = Math.round(innerHeight / 2 + R.h * esc / 2 + dy + 6) + 'px'; }
    $('tamano').textContent = 'tamaño: ' + tamano;
  }
  $('tamano').addEventListener('click', e => {
    e.stopPropagation();
    tamano = TAMANOS[(TAMANOS.indexOf(tamano) + 1) % TAMANOS.length];
    try { localStorage.setItem('pixeles-tamano', tamano); } catch {}
    ajustar();
  });
  addEventListener('resize', ajustar); ajustar();

  juego.iniciar();
  enc = medirEncuadre(); ajustar();
  const enLienzo = e => { const r = lienzo.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
  let apretado = false;
  $('stage').addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    apretado = true; $('stage').setPointerCapture(e.pointerId);
    const [x, y] = enLienzo(e);
    if (juego.presionar) juego.presionar(x, y); else if (juego.clic) juego.clic(x, y, e.button);
  });
  $('stage').addEventListener('pointermove', e => { if (apretado && juego.mover) juego.mover(...enLienzo(e)); });
  const fin = () => { if (!apretado) return; apretado = false; if (juego.soltar) juego.soltar(); };
  $('stage').addEventListener('pointerup', fin); $('stage').addEventListener('pointercancel', fin);
  addEventListener('keydown', e => { if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) e.preventDefault(); if (juego.tecla) juego.tecla(e.key); });

  let ultimo = performance.now(), acc = 0;
  function bucle(now) {
    acc += Math.min(.1, (now - ultimo) / 1000); ultimo = now;
    while (acc >= 1 / 30) { juego.paso(1 / 30); acc -= 1 / 30; }
    const h = juego.hud();
    $('marcador').innerHTML = [h.izquierda, h.derecha].filter(Boolean).map(s => `<b>${s}</b>`).join(' &nbsp;·&nbsp; ');
    const msj = $('mensaje'), txt = h.mensaje || '';
    if (msj.dataset.txt !== txt) { msj.dataset.txt = txt; msj.textContent = ''; if (txt) { const sp = document.createElement('span'); sp.textContent = txt; msj.append(sp); } }
    msj.className = (h.fin ? 'fin ' + h.fin : '') + (enc && !h.fin ? ' pista' : '');
    if (enc) msj.style.top = h.fin ? '' : msj.style.top, msj.style.bottom = h.fin ? '' : 'auto';
    requestAnimationFrame(bucle);
  }
  requestAnimationFrame(bucle);
}
