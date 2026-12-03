// Tablero de versiones y referencias del Taller de píxeles (rutas del servidor).
//
// Cada proyecto guarda sus versiones en tablero/<proyecto>/<id>/:
//   escena.js     copia del código de la escena en ese momento
//   ajustes.json  los ajustes del editor (píxeles, colores, efectos…)
//   meta.json     { id, padre, nota, origen, fecha, pedidos: [{ texto, fecha, estado }] }
//   mini.png      miniatura
// Los pedidos de cambio ("ponle más gente") también se juntan en tablero/pedidos.json,
// que es lo que Claude lee cuando le dices "revisa el tablero".
//
// Las referencias visuales de cada proyecto van a referencias/<proyecto>/.
import fs from 'node:fs';
import path from 'node:path';

const seguro = s => /^[\w-]+$/.test(s || '') ? s : null;
const leerJSON = (f, def) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return def; } };
const escribirJSON = (f, x) => fs.writeFileSync(f, JSON.stringify(x, null, 2));

export function crearTablero(DIR, { json, leerCuerpo }) {
  const raiz = path.join(DIR, 'tablero'), refs = path.join(DIR, 'referencias');
  fs.mkdirSync(raiz, { recursive: true }); fs.mkdirSync(refs, { recursive: true });
  const carpeta = (p, id) => path.join(raiz, p, ...(id ? [id] : []));
  const lista = p => {
    const d = carpeta(p);
    if (!fs.existsSync(d)) return [];
    return fs.readdirSync(d).filter(f => /^v\d+$/.test(f)).map(id => {
      const m = leerJSON(path.join(d, id, 'meta.json'), { id });
      m.mini = fs.existsSync(path.join(d, id, 'mini.png')) ? `/tablero/${p}/${id}/mini.png?v=${fs.statSync(path.join(d, id, 'mini.png')).mtimeMs}` : null;
      m.video = fs.existsSync(path.join(DIR, 'salida', `${p}__${id}.mp4`)) ? `/salida/${p}__${id}.mp4` : null;
      m.ajustes = leerJSON(path.join(d, id, 'ajustes.json'), {});
      return m;
    }).sort((a, b) => +a.id.slice(1) - +b.id.slice(1));
  };
  const siguienteId = p => 'v' + (lista(p).reduce((m, v) => Math.max(m, +v.id.slice(1)), 0) + 1);
  // copia de pedidos para Claude: todos los pendientes de todos los proyectos, en un solo archivo
  const actualizarPedidos = () => {
    const todos = [];
    for (const p of fs.readdirSync(raiz).filter(f => fs.statSync(path.join(raiz, f)).isDirectory()))
      for (const v of lista(p)) for (const [i, q] of (v.pedidos || []).entries()) if (q.estado === 'pendiente') todos.push({ proyecto: p, version: v.id, indice: i, ...q });
    escribirJSON(path.join(raiz, 'pedidos.json'), { leeme: 'Pedidos de cambio escritos en el tablero del Taller. Cada uno se resuelve creando versiones hijas de la versión indicada.', pendientes: todos });
  };

  function nueva(p, { padre = null, nota = '', origen = 'manual', ajustes = {}, codigoDe = null }) {
    const id = siguienteId(p), d = carpeta(p, id);
    fs.mkdirSync(d, { recursive: true });
    const fuente = codigoDe ? path.join(carpeta(p, codigoDe), 'escena.js') : path.join(DIR, 'escenas', p + '.js');
    fs.copyFileSync(fuente, path.join(d, 'escena.js'));
    escribirJSON(path.join(d, 'ajustes.json'), ajustes);
    escribirJSON(path.join(d, 'meta.json'), { id, padre, nota, origen, fecha: new Date().toISOString(), pedidos: [] });
    return id;
  }

  return async function rutas(req, res, ruta) {
    let m;
    // ---- tablero
    if ((m = ruta.match(/^\/api\/tablero\/([\w-]+)$/)) && req.method === 'GET') {
      const p = seguro(m[1]); if (!p) return json(res, { error: 'proyecto inválido' }, 400), true;
      return json(res, lista(p)), true;
    }
    if ((m = ruta.match(/^\/api\/tablero\/([\w-]+)\/nueva$/)) && req.method === 'POST') {
      const p = seguro(m[1]), b = await leerCuerpo(req);
      if (!p || !fs.existsSync(path.join(DIR, 'escenas', p + '.js'))) return json(res, { error: 'proyecto inválido' }, 400), true;
      if (b.codigoDe && !seguro(b.codigoDe)) return json(res, { error: 'versión inválida' }, 400), true;
      return json(res, { ok: true, id: nueva(p, b) }), true;
    }
    if ((m = ruta.match(/^\/api\/tablero\/([\w-]+)\/(v\d+)\/(miniatura|pedido|nota|usar|borrar)$/)) && req.method === 'POST') {
      const [, p, id, accion] = m, d = carpeta(p, id);
      if (!seguro(p) || !fs.existsSync(d)) return json(res, { error: 'no existe esa versión' }, 404), true;
      const b = await leerCuerpo(req), metaF = path.join(d, 'meta.json'), meta = leerJSON(metaF, { id });
      if (accion === 'miniatura') fs.writeFileSync(path.join(d, 'mini.png'), Buffer.from(String(b.png).replace(/^data:image\/png;base64,/, ''), 'base64'));
      if (accion === 'pedido') { (meta.pedidos ||= []).push({ texto: String(b.texto || '').slice(0, 2000), variantes: Math.min(4, Math.max(1, +b.variantes || 2)), fecha: new Date().toISOString(), estado: 'pendiente' }); escribirJSON(metaF, meta); actualizarPedidos(); }
      if (accion === 'nota') { meta.nota = String(b.nota || '').slice(0, 300); escribirJSON(metaF, meta); }
      if (accion === 'usar') {
        // antes de reemplazar el proyecto actual, se guarda como versión para que nada se pierda
        const respaldo = nueva(p, { nota: 'respaldo antes de usar ' + id, origen: 'respaldo', ajustes: leerJSON(path.join(DIR, 'ajustes', p + '.json'), {}) });
        fs.copyFileSync(path.join(d, 'escena.js'), path.join(DIR, 'escenas', p + '.js'));
        escribirJSON(path.join(DIR, 'ajustes', p + '.json'), leerJSON(path.join(d, 'ajustes.json'), {}));
        return json(res, { ok: true, respaldo }), true;
      }
      if (accion === 'borrar') { // no se borra: se archiva
        const arch = path.join(raiz, p, '_archivadas'); fs.mkdirSync(arch, { recursive: true });
        fs.renameSync(d, path.join(arch, id + '_' + Date.now()));
        actualizarPedidos();
      }
      return json(res, { ok: true }), true;
    }
    // ---- referencias
    if ((m = ruta.match(/^\/api\/referencias\/([\w-]+)$/))) {
      const p = seguro(m[1]); if (!p) return json(res, { error: 'proyecto inválido' }, 400), true;
      const d = path.join(refs, p); fs.mkdirSync(d, { recursive: true });
      if (req.method === 'POST') {
        const b = await leerCuerpo(req), nombre = String(b.nombre || 'ref').replace(/[^\w.\-áéíóúñÁÉÍÓÚÑ ]/g, '_').slice(0, 80);
        if (!/\.(png|jpe?g|webp|gif|mp4|webm|mov)$/i.test(nombre)) return json(res, { error: 'Solo imágenes o videos' }, 400), true;
        const f = path.join(d, Date.now() + '_' + nombre);
        fs.writeFileSync(f, Buffer.from(String(b.datos).replace(/^data:[^,]*,/, ''), 'base64'));
        if (b.nota) fs.writeFileSync(f + '.txt', String(b.nota).slice(0, 1000));
        return json(res, { ok: true }), true;
      }
      const archivos = fs.readdirSync(d).filter(f => !f.endsWith('.txt')).map(f => ({ nombre: f, url: `/referencias/${p}/${encodeURIComponent(f)}`, video: /\.(mp4|webm|mov)$/i.test(f),
        nota: fs.existsSync(path.join(d, f + '.txt')) ? fs.readFileSync(path.join(d, f + '.txt'), 'utf8') : '' }));
      return json(res, archivos), true;
    }
    return false;
  };
}
