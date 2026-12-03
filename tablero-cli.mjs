// Herramienta para resolver los pedidos del tablero desde la terminal (la usa Claude).
//   node tablero-cli.mjs pendientes
//   node tablero-cli.mjs nueva <proyecto> <padre> "<nota>"      → copia código y ajustes del padre en una versión nueva
//   node tablero-cli.mjs resolver <proyecto> <version> <indice> <hija1> [hija2…]
//   node tablero-cli.mjs quitar <proyecto> <version> <indice>   → borra un pedido (por ejemplo, uno de prueba)
// Después de "nueva", se edita tablero/<proyecto>/<id>/escena.js (y ajustes.json); el tablero genera la miniatura solo.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url)), RAIZ = path.join(DIR, 'tablero');
const leer = f => JSON.parse(fs.readFileSync(f, 'utf8')), escribir = (f, x) => fs.writeFileSync(f, JSON.stringify(x, null, 2));
const [cmd, p, v, ...resto] = process.argv.slice(2);
const versiones = pr => fs.readdirSync(path.join(RAIZ, pr)).filter(f => /^v\d+$/.test(f));
function regenerarPendientes() {
  const todos = [];
  for (const pr of fs.readdirSync(RAIZ).filter(f => fs.statSync(path.join(RAIZ, f)).isDirectory()))
    for (const id of versiones(pr)) {
      const m = leer(path.join(RAIZ, pr, id, 'meta.json'));
      (m.pedidos || []).forEach((q, i) => { if (q.estado === 'pendiente') todos.push({ proyecto: pr, version: id, indice: i, ...q }); });
    }
  escribir(path.join(RAIZ, 'pedidos.json'), { leeme: 'Pedidos de cambio escritos en el tablero del Taller. Cada uno se resuelve creando versiones hijas de la versión indicada.', pendientes: todos });
  return todos;
}
if (cmd === 'pendientes') console.log(JSON.stringify(regenerarPendientes(), null, 2));
else if (cmd === 'nueva') {
  const n = 'v' + (versiones(p).reduce((m, f) => Math.max(m, +f.slice(1)), 0) + 1), d = path.join(RAIZ, p, n), o = path.join(RAIZ, p, v);
  fs.mkdirSync(d, { recursive: true });
  for (const f of ['escena.js', 'ajustes.json']) fs.copyFileSync(path.join(o, f), path.join(d, f));
  escribir(path.join(d, 'meta.json'), { id: n, padre: v, nota: resto.join(' '), origen: 'pedido', fecha: new Date().toISOString(), pedidos: [] });
  console.log(n, path.join(d, 'escena.js'));
} else if (cmd === 'resolver' || cmd === 'quitar') {
  const f = path.join(RAIZ, p, v, 'meta.json'), m = leer(f), i = +resto[0];
  if (cmd === 'quitar') m.pedidos.splice(i, 1);
  else Object.assign(m.pedidos[i], { estado: 'hecho', hijas: resto.slice(1), resuelto: new Date().toISOString() });
  escribir(f, m); regenerarPendientes(); console.log('ok');
} else console.log('comandos: pendientes | nueva | resolver | quitar');
