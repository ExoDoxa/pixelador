---
name: pixelador
description: Úsalo para crear o editar escenas de dioramas pixel art en este repo, cambiar la cámara (giro, espejo, altura) o la paleta, renderizar un cuadro o un video, o exportar el juego jugable en un solo HTML.
---

# Trabajar con el Pixelador

Motor de dioramas pixel art hecho solo con código, basado en Pixel Plays (MIT, Amir Mushich). Todo lo que se ve sale de JavaScript: no se agregan imágenes dibujadas.

## Antes de tocar nada

1. Lee `README.md` (comandos, opciones de cámara y paleta, mapa de carpetas).
2. Para entender el motor: comentarios de cabecera de `engine.js`, `malla.js`, `gente.js`, `paletas.js`, y `docs/como-funciona.html`.
3. Para una escena: abre `escenas/<nombre>.js` y `ajustes/<nombre>.json` (los ajustes mandan sobre lo escrito en la escena).

## Contrato de una escena (`escenas/<nombre>.js`)

- Línea de configuración: `// @escena w=360 h=640 s=24 originY=60` (también `shadowX`, `shadowY`). La leen el editor, `render.mjs` y `exportar-juego.mjs`.
- La primera línea de comentario normal (`// ...`) es la descripción que muestra el editor.
- Fondo: `pix.fill(FONDO)`. No pongas un color de fondo fijo: la paleta y `fondo` no funcionarían.
- Suelo: guarda la profundidad con `zb[i] = profSuelo(x, y)`. No escribas la fórmula de proyección a mano: rompe `giro`, `espejo` y `elev`.
- Del píxel de pantalla al mundo (suelo, puntero del juego): `unproject(sx, sy)` → `{x, y}`.
- Colores: usa `rampOf(color)` y los colores de la escena en un objeto `C` que se mezcla con `SCENE.paleta`, para que el editor los pueda cambiar.
- Final del archivo: `window.__escena = { step(dt), ver(t), S, EVENTOS, DUR, FPS_V, BPS, pix, W, H, paleta, mallas, juego }`.
  - `ver(t)` dibuja el segundo `t` siempre igual (determinista). El render de video lo usa en varios hilos.
  - `juego` (opcional) = `{ titulo, ayuda, teclas, iniciar(), paso(dt), hud(), presionar/mover/soltar o clic, tecla(k) }`. Ver `juego-runtime.js` y `escenas/tejo.js`.
- No declares globales con nombres del motor (`ESPEJO`, `GIRO`, `ELEV`, `GAMA`, `FONDO`, `W`, `H`, `S`...): la escena y el motor comparten el mismo espacio de nombres.
- Escena nueva: copia `escenas/_plantilla.js` (o `POST /api/nuevo {nombre}` con el servidor andando). Los archivos que empiezan con `_` no salen en el editor.

## Comandos

```
node servidor.mjs                                       # editor en http://localhost:8769/editor.html
node render.mjs <escena> pruebas/x.png --en 3           # un cuadro en el segundo 3 (necesita ffmpeg)
PIXELADOR_AJUSTES='{"giro":1,"gama":"noche"}' node render.mjs <escena> pruebas/x.png --en 3   # probar sin guardar
node render.mjs <escena> salida/<escena>_mudo.mp4       # video sin sonido
python finalizar.py <escena>                            # sonido y rótulos → salida/<escena>.mp4
node exportar-juego.mjs <escena>                        # exportados/<escena>/index.html
```

En PowerShell la variable va así: `$env:PIXELADOR_AJUSTES='{"gama":"riso"}'; node render.mjs ...` (y luego `Remove-Item Env:PIXELADOR_AJUSTES`).

Opciones de cámara y paleta (en `ajustes/<escena>.json` o en `PIXELADOR_AJUSTES`): `giro` 0..3, `espejo` 0/1, `elev` 8..82 (30 por defecto), `gama` (nombre de `paletas.js`), `fondo` (hex). Paleta nueva: copia un bloque en `paletas.js`.

## Reglas

- Conserva los créditos: `LICENSE`, `LICENSE-pixel-plays.txt`, `CREDITOS.txt` y la línea de "Basado en Pixel Plays" en `engine.js`. No uses la música de Pixel Plays (Suno).
- Todo es código. No metas imágenes ajenas ni texturas sacadas de ilustraciones de otros.
- Después de cada cambio, renderiza un cuadro a `pruebas/` y míralo (léelo como imagen). Si cambiaste el motor, prueba al menos dos escenas y un `giro` distinto de 0.
- Si tocas `motor-rust/src/`, recompila según `motor-rust/COMPILAR.txt` y compara con `--sin-rust`: deben salir iguales.
- Salidas grandes (videos, cuadros) van a `salida/` o `pruebas/`, que no se versionan.
- Escribe comentarios y textos en español, cortos y directos.
