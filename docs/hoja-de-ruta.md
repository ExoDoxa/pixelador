# Hoja de ruta: Colombia en píxeles

Serie de dioramas pixel art hechos solo con código, sobre escenas de Colombia. Cada pieza sale en tres formatos:
1. **Reel / TikTok** vertical (15–30 s) con texto arriba.
2. **Versión jugable** pequeña en la web: una sola interacción, abierta desde el enlace de la bio.
3. **Proceso** para el portafolio: tablero de versiones, motor original vs. nuestro, Blender, código.

## Pilares

| Pilar | Tono | Piezas |
|---|---|---|
| **Memoria** | sobrio, triste, sin espectáculo; partes pixeladas a propósito, como censura | Palacio de Justicia (el hombre de las palomas), Bogotazo 1948… |
| **Costumbre** | cálido, fiesta, orgullo | Tejo, Carnaval de Negros y Blancos, ciclovía, tinto en la esquina, aguacero en el paradero |
| **Internet** | rápido, de tendencia | Stream Fighters (box), otros momentos virales |
| **Detrás del código** | educativo, de portafolio | cómo se hace una pieza, versiones, comparaciones |

Proporción: por cada pieza principal, un post de proceso. Memoria y Costumbre se alternan para que el feed no sea todo duelo ni todo fiesta.

## Cómo se ve un post

- **Arriba (texto):** un gancho de una línea y debajo el dato: lugar · fecha. Tipografía monoespaciada, gris y negro sobre blanco, como en Pixel Plays.
- **Centro:** el diorama. Una sola acción que se lee en 2 segundos.
- **Final:** "esto no está dibujado: es código" y "juega en el enlace de la bio".
- **Zonas seguras de Instagram:** no poner texto en los ~250 px de arriba ni en los ~400 px de abajo de un 1080×1920, porque los tapan los botones.
- **Sin texto, solo blanco:** funciona para el portafolio. Para redes el texto ayuda: dice qué es antes de que la gente pase de largo.

## Formato carrusel: piezas periodísticas sin voz (idea del 2026-11-19)

Cada momento de la historia de Colombia sale también como **carrusel de Instagram**, sin voz en off:
1. **Lámina 1:** el diorama en movimiento (video corto) con el gancho en tipografía brutalista: grande, negra, apretada, sin adornos.
2. **Láminas 2–4:** tres parrafitos, máximo 3: un dato curioso gracioso pero útil, el contexto en dos líneas, y un párrafo filosófico corto.
3. **Última lámina:** "juégalo gratis" con el enlace a su página web, donde vive la versión jugable.
4. **Descripción:** la historia completa contada en orden, con las fuentes al final.

Ejemplo, Contra viento y marea: *"La muerte que no cupo bajo los cables"*. Dato: medía 8 m y en el Carnaval de Barranquilla tuvo que desfilar sin cabeza por los semáforos y los cables. Filosófico: algo sobre lo que una ciudad deja pasar y lo que no.

## Música: cada escena con su sonido

- **Motor:** `musica/chip.mjs`, un sintetizador propio sin dependencias, que corre en Node (video) y en el navegador (juegos). Tiene pulso tipo quena, triángulo de NES para el bajo, charango rasgueado, bombo, maraca, palmas, campana, y un **coro "a capella" por formantes** que canta sílabas (la, na, dom). Lee partituras en JSON (`musica/canciones/`) o archivos **.mid**.
- **Componer a oído:** [BeepBox](https://www.beepbox.co) (MIT, en el navegador, sin instalar nada). Se saca la melodía de oído, se exporta en .mid y `node musica/chip.mjs cancion.mid` la vuelve 8 bits o coro.
- **Efectos de los juegos:** ZzFX (MIT, Frank Force), guardado en `musica/vendor/`.
- **En el video:** `"musica": "chip:<canción>"` en `ajustes/<pieza>.json`, o `python finalizar.py <pieza> 1760 rotulos chip:<canción>`.
- **Derechos:** las canciones tradicionales viejas (sanjuanitos de dominio público, "La Guaneña") se pueden usar libres. Una canción viral reciente tiene autor: un cover 8 bits sigue siendo una obra derivada. Para el portafolio el riesgo es bajo, pero al publicar en Instagram o TikTok conviene usar el audio oficial de la biblioteca de la red, o pedir permiso. En la web propia y en los juegos van solo melodías propias o de dominio público.

## Primera tanda (8 publicaciones, 4 semanas, 2 por semana)

| # | Pilar | Pieza | Estado | Juego |
|---|---|---|---|---|
| 1 | Costumbre | **Tejo**: "el deporte nacional se juega con pólvora" | video ×4 y juego listos | arrastrar y soltar el tejo, reventar mechas |
| 2 | Detrás del código | Cómo se hizo el tejo: motor original vs. nuestro, tablero | material listo | — |
| 3 | Internet | **Stream Fighters 5**: JH de la Cruz vs La Piquiña | video y juego listos (falta subirle dificultad) | izquierda/derecha y la guardia |
| 4 | Detrás del código | De video real a diorama: los clips de la pelea al lado del pixel art | material listo | — |
| 5 | Costumbre | **Carnaval de Negros y Blancos**: la carroza del jaguar 2026 | piloto hecho, faltan pulido y texto | clic: la gente tira carioca, la espuma se queda y se deshace |
| 6 | Detrás del código | Del "muy IA" al low-poly: las versiones rechazadas y por qué | material listo | — |
| 7 | Memoria | **Palacio de Justicia, 6 nov 1985**: el hombre de las palomas | por hacer: referencias reales primero | contemplativo: tirar maíz y que lleguen las palomas; el edificio que arde, pixelado |
| 8 | Detrás del código | Por qué pixelar la memoria: la censura como recurso | por hacer | — |

### Notas para el Palacio de Justicia
- Según la crónica de Blu Radio, el hombre **esparció maíz**, no migas de pan. Antes de modelar hay que verlo en fotos y videos reales.
- Nadie lo ha identificado: no ponerle nombre. La foto que circula no tiene autor claro; buscar el crédito en archivos de prensa antes de citarla.
- El juego no puede ser "divertido" con la tragedia: la única interacción es el gesto de dar de comer. Nada de disparos ni puntajes.
- El edificio, los tanques y el humo van pixelados de más, a bloques grandes, como censura. El señor y las palomas quedan nítidos.

## Dónde publicar la versión jugable

| Opción | Ventaja | Qué se necesita |
|---|---|---|
| **itch.io** | hecho para juegos HTML pequeños, trae comunidad y es gratis | cuenta suya; subir el `index.html` exportado |
| **GitHub Pages** | una dirección propia de portafolio (`usuario.github.io/colombia-en-pixeles`) | cuenta de GitHub; subir la carpeta `exportados/` |
| **Su portafolio** (`E:\Editor de video\portafolio`) | todo en un solo lugar | publicar esa carpeta en algún hosting |
| **Enlace de Claude (artifact)** | inmediato y privado, él decide cuándo compartir | nada |

Cada juego exportado es **un solo archivo** (`exportados/<pieza>/index.html`, de unos 75 KB) que funciona sin servidor.

## Qué falta construir en el Taller

1. **Rótulos editables** por proyecto: gancho, dato y cierre, con plantillas que respetan las zonas seguras y con vista previa en el lienzo.
2. **Tarjeta final** con "juega en…" y un código QR opcional.
3. **Juego del carnaval** (clic → carioca).
4. **Escena del Palacio** y el efecto de **pixelado por zonas** (censura), como efecto nuevo del editor.
5. **Exportar en lote** por pieza: video 1080×1920, video ×4 (4K), portada, 3 cuadros para carrusel y el juego.

## Skills para cada paso

- **Ganchos y textos:** `hook-writer`, `caption-writer`, `reels-script`.
- **Hashtags y búsqueda:** `hashtag-strategy`, `instagram-seo`.
- **Publicar:** `instagram-reels-publishing`, `tiktok-video-publishing`, `platform-specs-and-validation`.
- **Adaptar a otras redes:** `cross-platform-repurposing`.
- **Programar publicaciones:** `scheduling-and-queue`, que necesita conectar WoopSocial; si no, se publica a mano.

Fuentes: [Blu Radio: el hombre que alimentó palomas en plena toma](https://lakalle.bluradio.com/noticias/este-es-el-hombre-que-alimento-palomas-en-plena-toma-del-palacio-de-justicia-rs15) · [Corte Suprema: holocausto](https://cortesuprema.gov.co/holocausto-corte-suprema-de-justicia/) · [El Tiempo: línea de tiempo de la toma](https://www.eltiempo.com/justicia/conflicto-y-narcotrafico/palacio-de-justicia-linea-de-tiempo-de-la-toma-hace-36-anos-por-el-m19-625585)

## Juego del carnaval: el bebé de la carioca (idea del 2026-11-19, pendiente hasta que la carroza se vea bien)

- Dura unos 10 s (0 a 6 s solo video; entra la carroza, se demora un poquito).
- Manejas a un **bebé cargado en brazos** que tiene una carioca. Clic o toque = tira carioca: partículas blancas y beige, píxeles pequeños.
- Si tiras una o dos veces, **uno del público de abajo te responde**, al azar y a destiempo.
- Si tiras 3 o 4 s y paras, otros responden unos 3 s después.
- Si mantienes 6 o 7 s, uno te tira de una aunque sigas presionando; si paras ahí, aparecen más de los anteriores tirándote un rato.
- Dos segundos más y **todos te tiran**, y tu carioca va bajando despacio hasta quedar bajita, como que se acabó. Si sigues, sale poquito y ya nadie tira al frente.
