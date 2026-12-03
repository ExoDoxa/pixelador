// Renderiza una escena cuadro a cuadro sin navegador y la pasa a ffmpeg.
// Uso: node render.mjs jaguar salida/jaguar_mudo.mp4 [segundos]   (la escena se busca en escenas/)
//      node render.mjs jaguar salida/cuadro.png --en 4.5            (un solo cuadro, en el segundo 4.5)
//      --motor original | nuestro     --hilos N (por defecto, todos los núcleos menos uno)
// Si la escena sabe dibujarse en cualquier segundo (__escena.ver), los cuadros se reparten entre varios
// hilos: cada hilo carga su propia copia de la escena y dibuja uno de cada N cuadros.
import fs from 'node:fs';
import os from 'node:os';
import vm from 'node:vm';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const DIR = path.dirname(fileURLToPath(import.meta.url));

// carga motor + escena en un contexto aislado y devuelve la escena lista para dibujar
function cargar(escena, motorArg, sinRust, version) {
  const SCENE = { w: 360, h: 640, s: 15, originY: 0, shadowX: 1.3, shadowY: -.12 };
  const canvas = {
    width: 0, height: 0, style: {},
    getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }),
    addEventListener() {},
  };
  const g = {
    window: {}, PP_SCENE: SCENE, console, Math, performance: { now: () => 0 },
    document: { getElementById: () => canvas, body: { classList: { add() {} } } },
    matchMedia: () => ({ matches: false }), innerWidth: 1080, innerHeight: 1920, devicePixelRatio: 1,
    addEventListener() {}, requestAnimationFrame() {}, location: { search: '?video' }, URLSearchParams,
  };
  g.window = g;
  vm.createContext(g);
  // la escena puede cambiar el tamaño del lienzo antes de cargar el motor: // @escena w=360 h=640 s=24
  const nombreBase = path.basename(escena).replace(/\.js$/, '');
  // una versión del tablero trae su propio código y sus propios ajustes
  const archivo = version ? path.join(DIR, 'tablero', nombreBase, version, 'escena.js')
    : [escena, 'escenas/' + escena, 'escenas/' + escena + '.js'].map(f => path.join(DIR, f)).find(f => fs.existsSync(f) && fs.statSync(f).isFile());
  if (version && !fs.existsSync(archivo)) { console.error('No existe la versión ' + version); process.exit(1); }
  if (!archivo) { console.error('No encontré la escena ' + escena); process.exit(1); }
  const fuente = fs.readFileSync(archivo, 'utf8');
  const conf = fuente.match(/\/\/ @escena (.*)/);
  if (conf) for (const [, k, v] of conf[1].matchAll(/(\w+)=([-\d.]+)/g)) SCENE[k] = +v;
  // lo que se guardó desde el editor manda sobre lo escrito en la escena
  const nombre = path.basename(escena).replace(/\.js$/, '');
  const ajustesF = version ? path.join(DIR, 'tablero', nombre, version, 'ajustes.json') : path.join(DIR, 'ajustes', nombre + '.json');
  if (fs.existsSync(ajustesF)) Object.assign(SCENE, JSON.parse(fs.readFileSync(ajustesF, 'utf8')));
  // para probar sin tocar los ajustes guardados:  PIXELADOR_AJUSTES='{"giro":1,"gama":"noche"}' node render.mjs ...
  if (process.env.PIXELADOR_AJUSTES) Object.assign(SCENE, JSON.parse(process.env.PIXELADOR_AJUSTES));
  // modelos editados en Blender: modelos/<nombre>.obj (+ .mtl)
  const MOD = {}, modDir = path.join(DIR, 'modelos');
  if (fs.existsSync(modDir)) for (const f of fs.readdirSync(modDir)) if (f.endsWith('.obj')) {
    const b = f.slice(0, -4), mtl = path.join(modDir, b + '.mtl');
    MOD[b] = { obj: fs.readFileSync(path.join(modDir, f), 'utf8'), mtl: fs.existsSync(mtl) ? fs.readFileSync(mtl, 'utf8') : '' };
  }
  g.PP_MODELOS = MOD;
  // motor: el nuestro (por defecto) o el original de Pixel Plays tal cual, con un puente mínimo
  if (motorArg) SCENE.motor = motorArg;
  if (SCENE.motor === 'original') Object.assign(SCENE, { w: 360, h: 280, s: 10 });
  const motor = SCENE.motor === 'original' ? ['motor-original/engine.js', 'motor-original/compat.js'] : ['paletas.js', 'engine.js'];
  // núcleo en Rust (WebAssembly) para nuestro motor, si está compilado y no se pidió --sin-rust
  const wasmF = path.join(DIR, 'motor-rust', 'nucleo.wasm');
  if (SCENE.motor !== 'original' && !sinRust && SCENE.rust !== false && fs.existsSync(wasmF)) g.PP_WASM = new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync(wasmF)), {}).exports;
  for (const f of [...motor, 'malla.js', 'gente.js', 'efectos.js']) vm.runInContext(fs.readFileSync(path.join(DIR, f), 'utf8'), g, { filename: f });
  vm.runInContext(fuente, g, { filename: escena });
  const sc = g.__escena || g.__carnaval;
  const post = () => g.postProceso(sc.S.t);
  return { sc, post, rust: !!g.PP_WASM, escalaSalida: SCENE.escalaSalida };
}

/* ---------- hilo ayudante: dibuja los cuadros k, k+N, k+2N... ---------- */
if (!isMainThread) {
  const { escena, motorArg, sinRust, version, k, N, n } = workerData;
  const { sc, post } = cargar(escena, motorArg, sinRust, version);
  const fps = sc.FPS_V;
  let sigue = null;
  parentPort.on('message', () => { const r = sigue; sigue = null; if (r) r(); });
  for (let f = k; f < n; f += N) {
    sc.ver((f + 1) / fps); post();
    const copia = new Uint8Array(sc.pix.buffer.slice(sc.pix.byteOffset, sc.pix.byteOffset + sc.pix.byteLength));
    const espera = new Promise(r => { sigue = r; });
    parentPort.postMessage({ f, buf: copia }, [copia.buffer]);
    await espera; // el hilo principal avisa cuando puede recibir más (así no se llena la memoria)
  }
  process.exit(0);
}

/* ---------- hilo principal ---------- */
const args = process.argv.slice(2);
const sacar = (flag) => { const i = args.indexOf(flag); return i >= 0 ? args.splice(i, 2)[1] : null; };
const enArg = sacar('--en'), motorArg = sacar('--motor'), hilosArg = sacar('--hilos'), version = sacar('--version');
const sinRust = args.includes('--sin-rust'); if (sinRust) args.splice(args.indexOf('--sin-rust'), 1);
const enSeg = enArg == null ? null : +enArg;
const [escena = 'jaguar', salida = 'salida/jaguar_mudo.mp4', segArg] = args;

const { sc, post, rust: usaRust, escalaSalida: ESCALA_SALIDA } = cargar(escena, motorArg, sinRust, version);
const fps = sc.FPS_V;
const unCuadro = enSeg != null || /\.png$/i.test(salida);
const n = unCuadro ? 1 : Math.round((segArg ? +segArg : sc.DUR) * fps);
fs.mkdirSync(path.dirname(path.join(DIR, salida)), { recursive: true });
// cada píxel del arte se vuelve ESC×ESC píxeles del video: por defecto ~1080 de ancho, o lo que diga 'escalaSalida' (×2…×12)
const ESC = Math.max(1, Math.round(sc.escalaSalida || ESCALA_SALIDA || Math.round(1080 / sc.W)));
const salidaArgs = unCuadro
  ? ['-vf', `scale=iw*${ESC}:ih*${ESC}:flags=neighbor`, '-frames:v', '1', path.join(DIR, salida)]
  : ['-vf', `scale=iw*${ESC}:ih*${ESC}:flags=neighbor`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', path.join(DIR, salida)];
const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${sc.W}x${sc.H}`, '-r', String(fps), '-i', '-', ...salidaArgs],
  { stdio: ['pipe', 'inherit', 'inherit'] });
const fin = new Promise(r => ff.on('close', r));
const escribir = async b => { if (!ff.stdin.write(b)) await new Promise(r => ff.stdin.once('drain', r)); };
const t0 = Date.now();
const N = Math.max(1, Math.min(n, hilosArg ? +hilosArg : Math.min(12, (os.availableParallelism?.() || os.cpus().length) - 1)));
let modo = 'un hilo';

if (unCuadro) {
  if (sc.ver) sc.ver(enSeg || 0); // la escena sabe dibujarse en cualquier segundo sin recorrer los anteriores
  else { const pasos = Math.round((enSeg || 0) * fps); for (let f = 0; f <= pasos; f++) sc.step(1 / fps); }
  post(); await escribir(Buffer.from(sc.pix.buffer, sc.pix.byteOffset, sc.pix.byteLength));
} else if (sc.ver && N > 1 && n > 8) {
  modo = `${N} hilos`;
  // cuadros que llegan desordenados se guardan hasta que les toca; cada hilo tiene a lo sumo uno en vuelo
  const listos = new Map(), hilos = [];
  let siguiente = 0, avisarListo;
  const todo = new Promise(r => { avisarListo = r; });
  for (let k = 0; k < N; k++) {
    const w = new Worker(fileURLToPath(import.meta.url), { workerData: { escena, motorArg, sinRust, version, k, N, n } });
    w.on('message', ({ f, buf }) => { listos.set(f, { buf, w }); vaciar(); });
    w.on('error', e => { console.error('un hilo falló:', e); process.exit(1); });
    hilos.push(w);
  }
  let escribiendo = false;
  async function vaciar() {
    if (escribiendo) return;
    escribiendo = true;
    while (listos.has(siguiente)) {
      const { buf, w } = listos.get(siguiente); listos.delete(siguiente);
      await escribir(Buffer.from(buf.buffer));
      w.postMessage('sigue');
      if (siguiente % 90 === 0) process.stdout.write(`cuadro ${siguiente}/${n} (${((Date.now() - t0) / 1000).toFixed(1)} s)\n`);
      siguiente++;
    }
    escribiendo = false;
    if (siguiente >= n) avisarListo();
  }
  await todo;
  for (const w of hilos) w.terminate();
} else {
  const buf = Buffer.from(sc.pix.buffer, sc.pix.byteOffset, sc.pix.byteLength);
  for (let f = 0; f < n; f++) {
    sc.step(1 / fps); post();
    await escribir(buf);
    if (f % 90 === 0) process.stdout.write(`cuadro ${f}/${n} (${((Date.now() - t0) / 1000).toFixed(1)} s)\n`);
  }
}
ff.stdin.end();
const codigo = await fin;
if (codigo !== 0) { console.error(`ffmpeg falló (código ${codigo}); no se escribió ${salida}`); process.exit(1); }
if (!unCuadro) fs.writeFileSync(path.join(DIR, salida.replace(/\.mp4$/, '_eventos.json')), JSON.stringify({ eventos: sc.EVENTOS, bps: sc.BPS, dur: n / fps }));
console.log('listo', salida, n, 'cuadros', ((Date.now() - t0) / 1000).toFixed(1), 's', '·', modo, '·', usaRust ? 'núcleo Rust' : 'núcleo JavaScript');
