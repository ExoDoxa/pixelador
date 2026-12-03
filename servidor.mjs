// Servidor local del editor de Pixelador. Sin dependencias: solo Node.
// Uso: node servidor.mjs   →  http://localhost:8769/editor.html
// Sirve los archivos de esta carpeta y unas rutas para el editor:
//   GET  /api/escenas                 escenas que se pueden editar
//   GET  /api/modelos                 modelos .obj de modelos/ (los que vienen de Blender)
//   GET  /api/ajustes/<escena>        ajustes guardados   ·  POST: guardarlos
//   POST /api/exportar                {nombre, obj, mtl} → blender/<nombre>.obj para abrir en Blender
//   POST /api/blender                 {nombres:[...]} abre Blender con esos modelos y el botón "Enviar a píxeles"
//   POST /api/volver/<nombre>         deja de usar el modelo de Blender (lo mueve a modelos/_anteriores)
//   /api/canciones, /api/chip/<canción>.wav, /api/audio/<proyecto>   pestaña Sonido (sonido.mjs)
//   POST /api/render/<escena>         renderiza el video (render.mjs + finalizar.py)  ·  GET: estado
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { crearTablero } from './tablero.mjs';
import { exportarJuego } from './exportar-juego.mjs';
import { crearSonido } from './sonido.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const PUERTO = +(process.env.PUERTO || 8769);
// Blender es opcional: solo lo usa el modo de polígonos (abrir y editar mallas). Se busca en este orden:
// la variable PIXELADOR_BLENDER, una carpeta programas/ junto al proyecto, el PATH y las rutas de instalación de siempre.
function buscarBlender() {
  const exe = process.platform === 'win32' ? 'blender.exe' : 'blender';
  const candidatos = [process.env.PIXELADOR_BLENDER];
  for (const base of [path.resolve(DIR, '..', 'programas'), path.resolve(DIR, 'programas')]) {
    if (fs.existsSync(base)) for (const d of fs.readdirSync(base)) if (/^blender/i.test(d)) candidatos.push(path.join(base, d, exe));
  }
  for (const d of (process.env.PATH || '').split(path.delimiter)) if (d) candidatos.push(path.join(d, exe));
  if (process.platform === 'win32') {
    const pf = process.env.ProgramFiles || 'C:\Program Files', fd = path.join(pf, 'Blender Foundation');
    if (fs.existsSync(fd)) for (const d of fs.readdirSync(fd).sort().reverse()) candidatos.push(path.join(fd, d, exe));
  } else if (process.platform === 'darwin') candidatos.push('/Applications/Blender.app/Contents/MacOS/Blender');
  else candidatos.push('/usr/bin/blender', '/snap/bin/blender');
  return candidatos.find(f => f && fs.existsSync(f)) || null;
}
const BLENDER = buscarBlender();
console.log(BLENDER ? 'Blender: ' + BLENDER : 'Blender no está instalado: el modo de polígonos funciona, pero no se pueden abrir las mallas en Blender (define PIXELADOR_BLENDER si está en otra ruta).');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.mp4': 'video/mp4', '.css': 'text/css', '.obj': 'text/plain', '.mtl': 'text/plain', '.txt': 'text/plain; charset=utf-8', '.wasm': 'application/wasm', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.webm': 'video/webm', '.mov': 'video/quicktime', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.flac': 'audio/flac' };
for (const d of ['modelos', 'ajustes', 'blender', 'salida']) fs.mkdirSync(path.join(DIR, d), { recursive: true });

const nombreSeguro = s => /^[\w-]+$/.test(s || '') ? s : null;
const leerCuerpo = req => new Promise((ok, mal) => { let b = ''; req.on('data', c => { b += c; if (b.length > 200e6) mal(new Error('demasiado grande')); }); req.on('end', () => ok(b ? JSON.parse(b) : {})); });
const json = (res, x, cod = 200) => { res.writeHead(cod, { 'content-type': 'application/json' }); res.end(JSON.stringify(x)); };
const rutasTablero = crearTablero(DIR, { json, leerCuerpo });
const rutasSonido = crearSonido(DIR, { json, leerCuerpo });

let render = { estado: 'quieto', log: '', video: null };
function correr(cmd, args) {
  return new Promise(ok => {
    const p = spawn(cmd, args, { cwd: DIR });
    p.stdout.on('data', d => { render.log += d; });
    p.stderr.on('data', d => { render.log += d; });
    p.on('close', ok);
  });
}

http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x'), ruta = decodeURIComponent(url.pathname);
    if (await rutasTablero(req, res, ruta)) return;
    if (await rutasSonido(req, res, ruta, url)) return;
    if (ruta === '/api/blender' && req.method === 'GET') return json(res, { instalado: !!BLENDER, ruta: BLENDER });
    if (ruta === '/api/escenas') {
      // cada proyecto es un archivo en escenas/ (los que empiezan con _ son plantillas o pruebas)
      const escenas = fs.readdirSync(path.join(DIR, 'escenas')).filter(f => f.endsWith('.js') && !f.startsWith('_'))
        .map(f => ({ f, src: fs.readFileSync(path.join(DIR, 'escenas', f), 'utf8') })).filter(e => e.src.includes('window.__escena'))
        .map(e => ({ nombre: e.f.slice(0, -3), descripcion: (e.src.split(/\r?\n/).find(l => l.startsWith('// ') && !l.startsWith('// @')) || '').slice(3, 140), mtime: fs.statSync(path.join(DIR, 'escenas', e.f)).mtimeMs }))
        .sort((a, b) => b.mtime - a.mtime);
      return json(res, escenas);
    }
    if (ruta === '/api/nuevo' && req.method === 'POST') {
      const { nombre } = await leerCuerpo(req);
      if (!nombreSeguro(nombre)) return json(res, { error: 'Usa solo letras, números, - y _' }, 400);
      const f = path.join(DIR, 'escenas', nombre + '.js');
      if (fs.existsSync(f)) return json(res, { error: 'Ya existe un proyecto con ese nombre' }, 409);
      fs.writeFileSync(f, fs.readFileSync(path.join(DIR, 'escenas', '_plantilla.js'), 'utf8').replace('NOMBRE', nombre));
      return json(res, { ok: true, nombre });
    }
    if (ruta === '/api/modelos') {
      const out = {};
      for (const f of fs.readdirSync(path.join(DIR, 'modelos'))) if (f.endsWith('.obj')) {
        const b = f.slice(0, -4), mtl = path.join(DIR, 'modelos', b + '.mtl');
        out[b] = { obj: fs.readFileSync(path.join(DIR, 'modelos', f), 'utf8'), mtl: fs.existsSync(mtl) ? fs.readFileSync(mtl, 'utf8') : '', mtime: fs.statSync(path.join(DIR, 'modelos', f)).mtimeMs };
      }
      return json(res, out);
    }
    const aj = ruta.match(/^\/api\/ajustes\/([\w-]+)$/);
    if (aj) {
      const f = path.join(DIR, 'ajustes', aj[1] + '.json');
      if (req.method === 'POST') { fs.writeFileSync(f, JSON.stringify(await leerCuerpo(req), null, 2)); return json(res, { ok: true }); }
      return json(res, fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {});
    }
    if (ruta === '/api/exportar' && req.method === 'POST') {
      const { nombre, obj, mtl } = await leerCuerpo(req);
      if (!nombreSeguro(nombre)) return json(res, { error: 'nombre inválido' }, 400);
      fs.writeFileSync(path.join(DIR, 'blender', nombre + '.obj'), obj.replace(/^mtllib .*$/m, `mtllib ${nombre}.mtl`));
      fs.writeFileSync(path.join(DIR, 'blender', nombre + '.mtl'), mtl);
      return json(res, { ok: true });
    }
    if (ruta === '/api/blender' && req.method === 'POST') {
      const { nombres = [] } = await leerCuerpo(req);
      if (!BLENDER) return json(res, { error: 'No encontré Blender. Instálalo (blender.org) o define PIXELADOR_BLENDER con la ruta de blender.exe.' }, 404);
      // si ya hay una versión de Blender en modelos/, se abre esa; si no, la exportada desde el código
      const archivos = nombres.filter(nombreSeguro).map(n => fs.existsSync(path.join(DIR, 'modelos', n + '.obj')) ? path.join(DIR, 'modelos', n + '.obj') : path.join(DIR, 'blender', n + '.obj')).filter(f => fs.existsSync(f));
      spawn(BLENDER, ['--python', path.join(DIR, 'blender', 'abrir.py'), '--', path.join(DIR, 'modelos'), ...archivos], { cwd: DIR, detached: true, stdio: 'ignore' }).unref();
      return json(res, { ok: true, abiertos: archivos.length });
    }
    const vu = ruta.match(/^\/api\/volver\/([\w-]+)$/);
    if (vu && req.method === 'POST') {
      const ant = path.join(DIR, 'modelos', '_anteriores'); fs.mkdirSync(ant, { recursive: true });
      for (const ext of ['.obj', '.mtl']) { const f = path.join(DIR, 'modelos', vu[1] + ext); if (fs.existsSync(f)) fs.renameSync(f, path.join(ant, `${vu[1]}_${Date.now()}${ext}`)); }
      return json(res, { ok: true });
    }
    const ej = ruta.match(/^\/api\/exportar-juego\/([\w-]+)$/);
    if (ej && req.method === 'POST') {
      const b = await leerCuerpo(req);
      try { const r = exportarJuego(ej[1], b.version); return json(res, { ok: true, url: '/' + path.relative(DIR, r.archivo).split(path.sep).join('/'), carpeta: path.dirname(r.archivo), kb: Math.round(r.bytes / 1024) }); }
      catch (e) { return json(res, { error: String(e.message || e) }, 400); }
    }
    const rr = ruta.match(/^\/api\/render(?:\/([\w-]+))?$/);
    if (rr) {
      if (req.method !== 'POST') return json(res, render);
      if (render.estado === 'renderizando') return json(res, { error: 'ya hay un render en curso' }, 409);
      const esc = rr[1], body = await leerCuerpo(req);
      render = { estado: 'renderizando', log: '', video: null, inicio: Date.now() };
      json(res, { ok: true });
      // una versión del tablero se renderiza como salida/<proyecto>__<versión>.mp4
      const ver = /^v\d+$/.test(body.version || '') ? body.version : null, base = ver ? `${esc}__${ver}` : esc;
      const c1 = await correr('node', ['render.mjs', esc, `salida/${base}_mudo.mp4`, ...(ver ? ['--version', ver] : [])]);
      const c2 = c1 === 0 ? await correr('python', ['finalizar.py', base, String(body.rotuloY || 1760), body.rotulos === false ? 'sinrotulos' : 'rotulos']) : 1;
      render.estado = c1 === 0 && c2 === 0 ? 'listo' : 'falló';
      render.video = render.estado === 'listo' ? `/salida/${base}.mp4?v=${Date.now()}` : null;
      return;
    }
    // archivos
    const f = path.normalize(path.join(DIR, ruta === '/' ? 'editor.html' : ruta));
    if (!f.startsWith(DIR) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('no existe'); }
    res.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(f).pipe(res);
  } catch (e) { json(res, { error: String(e.message || e) }, 500); }
}).on('error', e => {
  if (e.code === 'EADDRINUSE') { console.log(`El editor ya estaba abierto: http://localhost:${PUERTO}/editor.html`); process.exit(0); }
  throw e;
}).listen(PUERTO, '127.0.0.1', () => console.log(`editor listo: http://localhost:${PUERTO}/editor.html`));
