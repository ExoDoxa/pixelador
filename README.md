# Pixelador

![Diorama del tejo dibujado por el motor](docs/capturas/tejo.png)

Motor y editor para hacer dioramas en pixel art solo con código: no hay imágenes dibujadas a mano, cada escena es un archivo JavaScript que pone esferas, cajas, mallas low-poly y personas en un mundo 3D sencillo, y el motor lo pinta en un lienzo pequeño con sombras largas, rampas de color, bordes y tramado. De la misma escena salen un video vertical para redes y un juego que cabe en un solo archivo HTML. Es una evolución de [Pixel Plays](https://github.com/amirmushichge/pixel-plays) de Amir Mushich (MIT); ver [Créditos y licencia](#créditos-y-licencia).

Hecho por EXODOXA (Lisandro Velásquez Sarasty) · [exodoxa.xyz](https://exodoxa.xyz) · [github.com/ExoDoxa](https://github.com/ExoDoxa)

| | |
|---|---|
| ![Jaguar](docs/capturas/jaguar.png) | ![Contra viento, paleta noche, lado 2](docs/capturas/contra-viento-noche.png) |

## Qué agrega a Pixel Plays

- Lienzo configurable (vertical 360×640 por defecto en las escenas nuevas).
- Núcleo en Rust compilado a WebAssembly (`motor-rust/`); si no está, el motor usa JavaScript y la imagen sale igual.
- Mallas low-poly (`malla.js`) que se pueden abrir y editar en Blender y volver al motor.
- Gente con cuerpo, ropa y gesto distintos (`gente.js`), efectos de entrada y salida (`efectos.js`).
- Editor web con tablero de versiones, pestaña de sonido, render de video y exportación del juego.
- Cámara y paleta abiertas: girar el diorama, verlo en espejo, subir o bajar la cámara, cambiar de paleta.

## Inicio rápido

Requisitos:

- **Node 18 o más nuevo.** Es lo único obligatorio.
- **ffmpeg en el PATH**: para exportar video y para sacar un cuadro PNG desde la terminal (`render.mjs` le pasa los cuadros a ffmpeg).
- **Python 3 con numpy y Pillow**: solo para el paso final del video (sonido y rótulos, `finalizar.py`).
- **Blender** (opcional): solo para editar las mallas en Blender. El servidor lo busca solo al arrancar (variable `PIXELADOR_BLENDER`, carpeta `programas/` junto al proyecto, el PATH y las rutas de instalación de siempre). Si no lo encuentra, el modo de polígonos sigue funcionando pero el botón **Blender** no abre nada. Si está en otra ruta: `set PIXELADOR_BLENDER=D:\ruta\blender.exe` antes de arrancar.

```
node servidor.mjs
```

Abre <http://localhost:8769/editor.html>. El puerto se cambia con la variable `PUERTO`.

## Escena nueva

En el editor, **+ Nuevo** pide un nombre y crea `escenas/<nombre>.js` a partir de `escenas/_plantilla.js` (lo hace `POST /api/nuevo`). También se puede copiar la plantilla a mano. La plantilla es una escena mínima que ya funciona: un suelo, un cacho hecho con malla, una esfera que rebota y cinco personas.

Lo que una escena tiene que cumplir:

- Primera línea de configuración: `// @escena w=360 h=640 s=24 originY=60` (tamaño del lienzo, píxeles por unidad, altura del origen).
- Pintar el fondo con `pix.fill(FONDO)` y la profundidad del suelo con `profSuelo(x, y)`, para que el giro y la paleta funcionen.
- Para pasar de un píxel de la pantalla al suelo del mundo: `unproject(sx, sy)`.
- Terminar con `window.__escena = { step(dt), ver(t), ... }`. `ver(t)` dibuja cualquier segundo y es lo que usa el render de video. Si además trae `juego`, la escena se puede jugar y exportar.

Los ajustes que se guardan desde el editor quedan en `ajustes/<escena>.json` y mandan sobre lo escrito en la escena.

## Cámara y paleta

![Vistas: giro, espejo y altura](docs/capturas/vistas.png)

Se cambian en el editor o en `ajustes/<escena>.json`:

| Opción | Valores | Qué hace |
|---|---|---|
| `giro` | `0` a `3` | Cuartos de vuelta alrededor del diorama: verlo desde cada esquina. |
| `yaw` | grados, p. ej. `-45` | Giro libre. Con `-45` la cancha del tejo queda de frente, detrás de quien lanza. |
| `espejo` | `0` o `1` | Cambia de mano la vista. El texto pintado en el mundo también sale al revés. |
| `elev` | `8` a `82` (por defecto `30`) | Altura de la cámara en grados. `14` es casi a ras del piso, `60` es desde arriba. |
| `gama` | `original`, `noche`, `panela`, `riso`, `terminal` | Paleta de `paletas.js`. Las tres últimas reducen el diorama a pocas tintas con tramado Bayer. |
| `fondo` | cualquier color hex, p. ej. `"#101010"` | Color detrás del diorama, encima del de la paleta. |

![Paletas](docs/capturas/paletas.png)

Para probar una combinación sin tocar los ajustes guardados:

```
PIXELADOR_AJUSTES='{"giro":1,"gama":"noche"}' node render.mjs tejo pruebas/x.png --en 3
```

(En PowerShell: `$env:PIXELADOR_AJUSTES='{"giro":1,"gama":"noche"}'; node render.mjs tejo pruebas/x.png --en 3`.)

### Agregar una paleta

En `paletas.js`, copia un bloque de `window.PIXELADOR_GAMAS`, cámbiale el nombre y los números. Lo que no definas se toma de `original`. Si le pones `tintas` (lista de colores de la más oscura a la más clara), el diorama se imprime solo con esas tintas. El editor la muestra sin más cambios.

## Video

Desde el editor: **Exportar video**. Desde la terminal:

```
node render.mjs tejo salida/tejo_mudo.mp4      # cuadros → ffmpeg (video sin sonido)
python finalizar.py tejo                       # sonido sintetizado y rótulos → salida/tejo.mp4
node render.mjs tejo salida/cuadro.png --en 4.5   # un solo cuadro, para revisar
```

Opciones de `render.mjs`: `--motor original|nuestro`, `--hilos N`, `--sin-rust`, `--version vN` (una versión del tablero).

## Juego en un solo archivo

Desde el editor: **Exportar juego**. Desde la terminal:

```
node exportar-juego.mjs tejo
```

Escribe `exportados/tejo/index.html`: se abre con doble clic, sin servidor ni internet. Solo funciona con escenas que traen `juego` en `window.__escena` (hoy: `tejo`, `stream-fighters`, `jardin-de-vestidos`).

## Mapa de carpetas

| Ruta | Qué hay |
|---|---|
| `engine.js`, `paletas.js` | Motor (cámara, profundidad, rampas, sombras, bordes) y paletas. |
| `malla.js`, `gente.js`, `efectos.js` | Mallas low-poly, personas, efectos de entrada/salida y modo de color. |
| `editor.html`, `*-ui.js` | Editor web, tablero de versiones, sonido, rótulos. |
| `servidor.mjs`, `tablero.mjs`, `sonido.mjs` | Servidor local y sus rutas `/api/...`. |
| `render.mjs`, `finalizar.py` | Render de video sin navegador y mezcla final con sonido y rótulos. |
| `exportar-juego.mjs`, `jugar.html`, `juego-runtime.js` | Versión jugable y exportación a un solo HTML. |
| `escenas/` | Una escena por archivo. `_plantilla.js` es la base de las nuevas. |
| `ajustes/` | Ajustes guardados desde el editor, uno por escena. |
| `modelos/`, `blender/` | Mallas que vuelven de Blender (`.obj`) y el puente con Blender (`abrir.py`). |
| `motor-rust/` | Núcleo en Rust y `nucleo.wasm` compilado (ver `COMPILAR.txt`). |
| `motor-original/` | Pixel Plays tal cual, para comparar. |
| `musica/` | Sintetizador chip (`chip.mjs`) y ZzFX/ZzFXM con sus licencias. |
| `docs/` | Notas de diseño, hoja de ruta y capturas. |
| `salida/`, `pruebas/`, `exportados/` | Videos, cuadros de prueba y juegos exportados. |

## Créditos y licencia

- Motor basado en **Pixel Plays** de **Amir Mushich**, licencia MIT (`LICENSE-pixel-plays.txt`). Concepto original de Pixel Plays: abhi. Ver `CREDITOS.txt`.
- ZzFX (Frank Force) y ZzFXM (Keith Clark), MIT, en `musica/vendor/` con sus licencias.
- La música de Pixel Plays, generada con Suno, **no** está incluida ni se usa.
- Código propio: MIT, © 2026 EXODOXA (Lisandro Velásquez Sarasty). Ver `LICENSE`, que también conserva el aviso de Pixel Plays.

## Vistas del juego exportado

El botón **vista** (tecla V) del juego pasa por cinco vistas, todas jugables: clásica, detrás del tejero, desde arriba, espejo y «¿y atrás?» (hay alguien escondido detrás del muro). El botón **color** (tecla C) cambia la paleta. Un enlace puede abrir el juego ya en una: `index.html?vista=1&gama=noche`.
