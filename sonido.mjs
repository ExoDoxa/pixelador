// Rutas del servidor para la pestaña Sonido del Taller de píxeles.
//   GET  /api/canciones                  canciones del sintetizador chip (musica/canciones/*.json y *.mid)
//   GET  /api/chip/<canción>.wav?dur=7   renderiza la canción con musica/chip.mjs (queda en musica/cache/)
//   GET  /api/audio/<proyecto>           audios subidos para ese proyecto (audio/<proyecto>/)
//   POST /api/audio/<proyecto>           {nombre, datos: dataURL} guarda un audio (mp3, wav, ogg, m4a, flac, webm)
import fs from 'node:fs';
import path from 'node:path';
import { renderizar, renderizarEventos, desdeMidi, aWav } from './musica/chip.mjs';

const seguro = s => /^[\w-]+$/.test(s || '') ? s : null;
export const AUDIO = /\.(mp3|wav|ogg|m4a|flac|webm)$/i;

export function crearSonido(DIR, { json, leerCuerpo }) {
  const canciones = path.join(DIR, 'musica', 'canciones'), cache = path.join(DIR, 'musica', 'cache'), audios = path.join(DIR, 'audio');
  for (const d of [canciones, cache, audios]) fs.mkdirSync(d, { recursive: true });

  return async function rutas(req, res, ruta, url) {
    let m;
    if (ruta === '/api/canciones') {
      const lista = fs.readdirSync(canciones).filter(f => /\.(json|mid)$/.test(f)).map(f => ({ nombre: f.replace(/\.(json|mid)$/, ''), archivo: f, midi: f.endsWith('.mid') }));
      return json(res, lista), true;
    }
    if ((m = ruta.match(/^\/api\/chip\/([\w-]+)\.wav$/))) {
      const nombre = m[1], dur = Math.min(600, Math.max(1, +url.searchParams.get('dur') || 10));
      const fuente = ['.json', '.mid'].map(e => path.join(canciones, nombre + e)).find(f => fs.existsSync(f));
      if (!fuente) return json(res, { error: 'no existe esa canción' }, 404), true;
      // se vuelve a renderizar solo si la partitura cambió
      const sal = path.join(cache, `${nombre}_${dur}.wav`);
      if (!fs.existsSync(sal) || fs.statSync(sal).mtimeMs < fs.statSync(fuente).mtimeMs || fs.statSync(sal).mtimeMs < fs.statSync(path.join(DIR, 'musica', 'chip.mjs')).mtimeMs) {
        const audio = fuente.endsWith('.mid') ? renderizarEventos(desdeMidi(fs.readFileSync(fuente)), dur) : renderizar(JSON.parse(fs.readFileSync(fuente, 'utf8')), { dur });
        fs.writeFileSync(sal, aWav(audio));
      }
      res.writeHead(200, { 'content-type': 'audio/wav', 'cache-control': 'no-store' });
      fs.createReadStream(sal).pipe(res);
      return true;
    }
    if ((m = ruta.match(/^\/api\/audio\/([\w-]+)$/))) {
      const p = seguro(m[1]); if (!p) return json(res, { error: 'proyecto inválido' }, 400), true;
      const d = path.join(audios, p); fs.mkdirSync(d, { recursive: true });
      if (req.method === 'POST') {
        const b = await leerCuerpo(req), nombre = String(b.nombre || 'audio').replace(/[^\w.\-áéíóúñÁÉÍÓÚÑ ]/g, '_').slice(0, 80);
        if (!AUDIO.test(nombre)) return json(res, { error: 'Solo audio: mp3, wav, ogg, m4a, flac o webm' }, 400), true;
        const f = Date.now() + '_' + nombre;
        fs.writeFileSync(path.join(d, f), Buffer.from(String(b.datos).replace(/^data:[^,]*,/, ''), 'base64'));
        return json(res, { ok: true, fuente: `audio/${p}/${f}` }), true;
      }
      return json(res, fs.readdirSync(d).filter(f => AUDIO.test(f)).map(f => ({ nombre: f.replace(/^\d+_/, ''), fuente: `audio/${p}/${f}` }))), true;
    }
    return false;
  };
}
