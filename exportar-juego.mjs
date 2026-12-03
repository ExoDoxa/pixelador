// Exporta la versión jugable de una escena como UN solo archivo HTML: se abre con doble clic, sin servidor ni internet.
// Uso: node exportar-juego.mjs <proyecto> [versión]      → exportados/<proyecto>[__vN]/index.html
// También lo usa el servidor (botón "Exportar juego" del Taller).
// Va con el núcleo en JavaScript (dibuja exactamente igual que el de Rust) para que funcione en cualquier navegador.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const leer = f => fs.readFileSync(path.join(DIR, f), 'utf8');
const seguroEnScript = s => s.replace(/<\/script/gi, '<\\/script'); // que el código no cierre la etiqueta antes de tiempo

export function exportarJuego(proyecto, version) {
  if (!/^[\w-]+$/.test(proyecto) || (version && !/^v\d+$/.test(version))) throw new Error('nombre inválido');
  const src = version ? `tablero/${proyecto}/${version}/escena.js` : `escenas/${proyecto}.js`;
  const fuente = leer(src);
  if (!fuente.includes('juego')) throw new Error('Esta escena no tiene versión jugable');
  const base = { w: 360, h: 640, s: 15, originY: 0, shadowX: 1.3, shadowY: -.12 };
  const m = fuente.match(/\/\/ @escena (.*)/); if (m) for (const [, k, v] of m[1].matchAll(/(\w+)=([-\d.]+)/g)) base[k] = +v;
  const ajF = path.join(DIR, version ? `tablero/${proyecto}/${version}/ajustes.json` : `ajustes/${proyecto}.json`);
  const cfg = fs.existsSync(ajF) ? JSON.parse(fs.readFileSync(ajF, 'utf8')) : {};
  const escena = { ...base, ...cfg, entrada: null, salida: null };
  const modelos = {};
  for (const f of fs.existsSync(path.join(DIR, 'modelos')) ? fs.readdirSync(path.join(DIR, 'modelos')) : [])
    if (f.endsWith('.obj') && fuente.includes(`'${f.slice(0, -4)}'`)) { const b = f.slice(0, -4); modelos[b] = { obj: leer('modelos/' + f), mtl: fs.existsSync(path.join(DIR, 'modelos', b + '.mtl')) ? leer('modelos/' + b + '.mtl') : '' }; }
  const motor = cfg.motor === 'original' ? ['motor-original/engine.js', 'motor-original/compat.js'] : ['paletas.js', 'engine.js'];
  // la página es jugar.html con todo metido adentro en lugar de cargarlo del servidor
  const pagina = leer('jugar.html');
  const estilo = pagina.match(/<style>[\s\S]*?<\/style>/)[0], cuerpo = pagina.match(/<body>([\s\S]*?)<script>window.__jugando/)[1];
  const scripts = [...motor, 'malla.js', 'gente.js', 'efectos.js', 'juego-runtime.js'].map(f => `<script>\n${seguroEnScript(leer(f))}\n</script>`).join('\n');
  const titulo = (fuente.match(/titulo: '([^']+)'/) || [, proyecto])[1];
  const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${titulo}</title>
<!-- Hecho con Pixelador (EXODOXA). Motor basado en Pixel Plays de Amir Mushich (MIT), modificado. Todo es código: no hay imágenes. -->
${estilo}
</head>
<body>
${cuerpo}<script>
${seguroEnScript(leer('vistas-ui.js'))}
</script>
<script>window.__jugando = true; window.PP_SCENE = ${JSON.stringify(escena)}; window.PP_MODELOS = ${seguroEnScript(JSON.stringify(modelos))}; pixeladorDesdeURL(window.PP_SCENE);</script>
${scripts}
<script>
${seguroEnScript(fuente)}
</script>
<script>arrancarJuego();</script>
</body>
</html>
`;
  const carpeta = path.join(DIR, 'exportados', version ? `${proyecto}__${version}` : proyecto);
  fs.mkdirSync(carpeta, { recursive: true });
  fs.writeFileSync(path.join(carpeta, 'index.html'), html);
  const lic = path.join(DIR, 'LICENSE-pixel-plays.txt');
  if (fs.existsSync(lic)) fs.copyFileSync(lic, path.join(carpeta, 'LICENSE-pixel-plays.txt'));
  return { archivo: path.join(carpeta, 'index.html'), bytes: Buffer.byteLength(html) };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [p, v] = process.argv.slice(2);
  const r = exportarJuego(p || 'tejo', v);
  console.log('listo', r.archivo, Math.round(r.bytes / 1024), 'KB');
}
