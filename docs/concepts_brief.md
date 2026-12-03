# Carroza del jaguar 2026 en el estilo Pixel Plays: ¿hace falta ampliar el motor?

* **Autor:** ExoDoxa
* **Fecha:** 2026-11-18

## Estado de revisores

| Revisor | Enfoque | Estado |
| --- | --- | --- |
| `egm-design` | Arquitectura y causa raíz | completed |
| `egm-codebase-details` | Precisión técnica y reutilización del código | completed |
| `egm-zoom-out` | Contrario / YAGNI (lo que sobra) | completed |
| `egm-comprehension` | Lector nuevo, claridad | completed |
| `egm-implementation-readiness` | Si está listo para construir | completed |
| `egm-structural` | Cómo se divide el trabajo | completed |
| `egm-inventive-catalyst` | Contradicciones y salidas creativas | completed |

Los siete revisores leyeron `engine.js`, `carnaval.js` y `render.mjs` (algunos completos, otros por partes). Ninguno abrió `juego-escala` y ninguno modificó archivos.

## Overview

**Qué se quiere:** un video vertical de unos 30 s para el portafolio de Instagram, hecho con el motor de pixel art Pixel Plays (MIT, Amir Mushich). Debe mostrar la carroza del jaguar del Carnaval de Negros y Blancos 2026 de forma que alguien de Pasto la reconozca y no diga que "parece hecha con IA". La carroza tiene cabeza magenta gigante, melena arcoíris, colmillos, una cara humana gritando entre las fauces, manos moradas con garras, caballos con jinetes de sombrero y las letras "2026" en la base. Alrededor va el público con ruanas, gorras, sillas Rimax, restos de talco, personal de chaleco naranja y balcones coloniales.

**Qué se propuso:** cuatro "puertas" para mejorar el motor:
1. Dibujar triángulos (rasterizador) e importar modelos 3D (.obj/.glb) de Blender o de IA que convierte una imagen en 3D (TripoSR, Hunyuan3D-mini).
2. Texturas sacadas de fotos reales y reducidas a las rampas de 5 tonos.
3. Un editor web local para organizar las referencias: subir videos, sacar cuadros, recortar y tomar paletas.
4. Render más rápido con varios hilos y cachés en el disco D:.

**Conclusión de la revisión, en corto:** los siete revisores coinciden en que **el problema principal no está en el motor**. Está en tres cosas: (a) el tamaño en pantalla, porque la carroza ocupa unos 80–130 px y la cara entre las fauces apenas 10 px; (b) la forma de modelar, porque cada esfera se sombrea por separado y por eso todo "parece círculos"; (c) que nunca se trabajó encima de una referencia real de esta carroza. De las cuatro puertas, la 1 con IA, la 3 y la 4 se descartan o se aplazan. La 2 se reduce a "sacar la paleta de las fotos". La alternativa más fuerte es un **sprite pintado a mano sobre una foto real** (una imagen plana con una capa de profundidad) que se mete al motor actual. Antes de construir cualquier cosa hay que hacer un piloto de 1 a 2 días.

### Glosario breve

* **Sprite:** imagen plana de pixel art que se pega en la escena.
* **Rampa de 5 tonos:** los 5 tonos (de sombra a luz) que el motor saca de cada color base.
* **Dither Bayer:** patrón de puntitos que mezcla dos tonos sin degradado.
* **Buffer de profundidad (zb):** una lista interna que guarda qué tan cerca está cada píxel. Sirve para que lo de adelante tape lo de atrás.
* **Rasterizador de triángulos:** código que pinta triángulos píxel a píxel. Así se dibujan los modelos 3D.
* **Malla (mesh):** un modelo 3D hecho de triángulos.
* **UV:** el mapa que dice qué parte de una foto va en qué parte de la malla.
* **Cuantizar:** reducir los colores de una imagen a una paleta fija.
* **Impostor / sprite con profundidad:** una imagen plana donde cada píxel guarda también su profundidad, de modo que se comporta como un objeto 3D ante la cámara fija.

## Analysis

### 1. Por qué se ve "como círculos" (causa raíz, Bloqueante)

Esto lo dijeron design y codebase-details, citando el código:
* En `engine.js` (líneas 73–89) cada esfera se ilumina alrededor de su propio centro. En el modo `'solid'`, que usan las figuras y las carrozas, eso produce bandas concéntricas. Cada esfera queda como un anillo.
* `shadeEdges` (líneas 142–156) dibuja un borde claro o una línea oscura donde dos esferas que se tocan tienen más de 0.28 de diferencia de profundidad. Eso le pone contorno a cada esfera.

**Consecuencia:** agregar más esferas o más números a `carnaval.js` no lo arregla. Cualquier solución tiene que dar **una sola superficie continua** o no sombrear desde 3D. Un detalle: comprehension contó unas 45 llamadas a primitivas en la v3 de `carnaval.js`, no "cientos", y esa carroza es un diablo azul, no un jaguar. Hay que confirmar qué versión se está juzgando.

### 2. El presupuesto de píxeles (Bloqueante)

Cálculos de cuatro revisores a S=15 (15 píxeles por unidad):

| Parte | Tamaño aproximado en pantalla (lienzo 360x640) |
| --- | --- |
| Carroza completa | 80–100 px de ancho, 110–130 px de alto |
| Cabeza del jaguar | 30–60 px |
| Cara humana en las fauces | 8–15 px |
| Colmillos | 1–3 px |
| Garras | 2–4 px cada una |
| Cada letra de "2026" | 4–7 px |

**Consecuencia:** ningún método (malla, IA o foto) mete más información en 10 px que una persona poniendo esos píxeles a mano. A ese tamaño, una malla de IA de 20.000 triángulos queda por debajo del píxel y "parpadea" al moverse. La salida más barata es **de edición, no técnica**: armar el video con varios planos. Un plano general (el diorama actual), uno medio de la carroza a unos 300 px de alto y un primer plano de las fauces y la cara. Cada plano se dibuja a su escala nativa. No se hace zoom en edición, porque mezclar tamaños de píxel se ve de aficionado. Esto le sirve a un portafolio de edición de video.

### 3. La contradicción central y su salida

**Contradicción:** se quiere fidelidad a la referencia, pero la herramienta propuesta (3D general) es cara y tiende al "look IA".

**Salida** (zoom-out, design, inventive-catalyst y codebase-details llegaron a ella por separado):
* La cámara es fija y ortográfica (sin perspectiva).
* La carroza solo se desliza en línea recta (`carroza1X/carroza2X`, dirección `D = [.62, .785, 0]`) y nunca gira.
* Con esa cámara, un objeto que solo se traslada **se ve idéntico en cada cuadro, solo corrido**. Una imagen plana con profundidad por píxel da el mismo resultado que un modelo 3D.

El motor ya tiene casi todo lo necesario:
* El mecanismo `capture` (línea 66) guarda píxeles con su profundidad.
* `drawLeaves` (líneas 196–204) los vuelve a dibujar desplazados, comparando profundidad.
* El mapa de caracteres `ARROW` sirve de precedente para dibujar "2026" con una fuente de píxeles.

Una función `sprite()` de 30 a 40 líneas que escriba color y profundidad en `pix`/`zb` hereda gratis varias cosas: que la carroza tape al público y el público a ella, los bordes de `shadeEdges`, el talco y el disolvido `fadeCut`. La sombra larga sale de la silueta del sprite desplazada, o de unos cuantos `castShadow`. Para convertir el PNG a datos crudos basta ffmpeg (`-f rawvideo -pix_fmt rgba`), así que no hacen falta dependencias nuevas.

**Partes que se mueven:** se cortan en capas aparte con punto de giro, a 8 fps, como animación de recortes. Son la mandíbula (ya existe `abre`), la cara, las manos, mechones de la melena y las patas de los caballos (4 a 6 dibujos). Mover píxeles enteros se ve hecho a mano y no simulado.

**Costos de esta salida:**
* Hace falta un sprite por escala y por ángulo. Si un día la carroza dobla una esquina, se necesita otro dibujo.
* La luz queda pintada en el dibujo.
* Contradice la regla original de Pixel Plays de "sin sprites ni imágenes" (README). Para el portafolio importa más el resultado. Se mantienen las reglas visuales: rampas, bordes, sombras y crédito.

### 4. Puerta por puerta

| Puerta | Problema que resuelve | Riesgo para "no parece IA" | Veredicto |
| --- | --- | --- | --- |
| 1a. Rasterizador de triángulos | Superficie continua en vez de esferas sueltas | Bajo si el modelo es hecho a mano | **Aplazada.** Solo si el piloto falla por forma, o si un plano necesita giro, cámara en movimiento o muchas escalas. |
| 1b. IA imagen→3D (TripoSR / Hunyuan3D) | Modelar rápido | **Alto.** Da mallas derretidas y simétricas, se inventa la parte de atrás y la de arriba. Lo de arriba es justo lo que más ve una cámara inclinada 30°. | **Descartada para v1.** |
| 1c. Fotogrametría | Modelo fiel | Mismo riesgo | **Descartada.** Una carroza en movimiento, filmada de un solo lado y con gente delante, no se puede reconstruir. |
| 2. Texturas de fotos | Detalle real | **Alto.** Se ve como "filtro de pixelado". Rompe la regla de patrones de al menos 3 px y trae la luz y el ángulo de la foto. | **Se reduce** a sacar de las fotos una paleta de 8–12 colores base. |
| 3. Editor web | Organizar referencias | Ninguno, pero no mejora el resultado | **Descartada por ahora.** Es un producto aparte. Ya existe `referencia-carnaval/videos/.../frames` con `meta.json`. |
| 4. Hilos y cachés | Velocidad | Ninguno | **Descartada por ahora.** 900 cuadros × 0.4 s ≈ 6 min. Los cuadros dependen de los anteriores (`rnd`, partículas, `talcoMap`, `EVENTOS`) y no hay nada que guardar en caché. |

### 5. Hallazgos técnicos que valen aunque cambie el camino

* **Caché de rampas que nunca acierta** (Mayor). `rampOf` guarda las rampas en un `WeakMap` usando el arreglo como llave (líneas 32–40). `carnaval.js` escribe colores nuevos como `[60,110,210]` dentro de `draw`, así que la rampa se recalcula en cada cuadro. Hay que sacar los colores a constantes. Con texturas de foto esto sería peor todavía.
* **Huecos en `box()` al acercar** (Menor). El paso de 0.045 (línea 111) no depende de S. Desde S≈22–25 deja agujeros. Hay que escalarlo con 15/S.
* **Fórmula de tonos copiada varias veces** (Mayor si se agregan primitivas). Las líneas 82, 88 y 89 repiten la fórmula y `box` tiene la suya. Habría que unificarla antes de agregar `tri()` o `sprite()` para que todo se sombree igual.
* **Fallos silenciosos en `render.mjs`** (Mayor). No revisa el código de salida de ffmpeg (línea 42), no maneja `error` ni EPIPE, y escribe `_eventos.json` y "listo" aunque ffmpeg falle. Tampoco mide cuánto tarda cada fase.
* **Render limitado a "desde 0"** (Menor). Hacen falta un modo "un cuadro a PNG" y un modo borrador (`-preset ultrafast`). Eso acelera más la iteración que la puerta 4.
* **Motor compartido** (Mayor). `engine.js` dice ser el renderizador "para todos los juegos". Los cambios deben ir en archivos nuevos o en funciones nuevas, sin tocar las existentes. Antes hay que guardar cuadros de referencia ("golden frames") para comprobar que las escenas actuales siguen idénticas.
* **Navegador vs. Node** (Menor). `engine.js` es código de navegador (`window`, `document`). `render.mjs` lo corre en un contexto `vm` de Node con sustitutos. Lo predeterminado es 360x280 con S=10. Los valores 360x640 con S=15 solo están en `render.mjs` (línea 11), así que la vista previa en el navegador puede no coincidir con el render.

### 6. Disco, instalaciones y GPU

* **E: (USB FAT32):** solo código, recortes pequeños, paletas y MP4 finales. No sirve para videos crudos de más de 4 GB, ni para miles de PNG sueltos, ni para entornos de Python o pesos de modelos.
* **D: (HDD externo):** una carpeta nueva, por ejemplo `D:\pixel-carnaval\`, con `refs\<evento>\{raw,frames,crops,sheet}`, `herramientas\`, `cache\` y `out\`. Sin tocar la instalación vieja de Windows ni la carpeta de respaldo. Conviene además hacer una copia de E: en D: después de cada sesión, porque hoy la USB es la única copia.
* **"Nada en C:"** se rompe sin querer. pip, Hugging Face, torch, Blender y `%TEMP%` escriben en C:\Users por defecto. Si alguna herramienta sobrevive (por ejemplo Blender portátil o un editor de píxeles), hace falta un lanzador `.cmd` que apunte `PIP_CACHE_DIR`, `HF_HOME`, `TORCH_HOME`, `TEMP/TMP` y `BLENDER_USER_*` a D:. Antes y después se revisa el espacio libre de C:.
* **GPU:** la IA imagen→3D necesitaría PyTorch con CUDA (unos 2.5–3 GB) y, según los revisores, posiblemente compilar extensiones, lo que pide herramientas que se instalan en C:. Además choca con la sesión de `juego-escala`. Es otra razón para descartarla.

### 7. Licencias y créditos

* **Pixel Plays (MIT):** el crédito ya está en `LICENSE-pixel-plays.txt`, `CREDITOS.txt` y la línea 4 de `engine.js`. En el video o el texto del post se agrega: "Motor basado en Pixel Plays de Amir Mushich (MIT)".
* **Música:** la de Pixel Plays **no** es MIT (README línea 47). No se reutiliza.
* **Hunyuan3D:** según los revisores (sin verificar contra el archivo de licencia) usa la "Tencent Hunyuan Community License", que no es libre y tiene restricciones por territorio. Otra razón para no usarlo.
* **La carroza es obra de un maestro artesano.** Hay que averiguar su nombre y el título de la carroza, y darle crédito en el post. Es lo justo y además es la señal más barata de "esto no es IA".
* **Fotos de terceros:** se usan como referencia de forma, paleta y proporción. No se copian sus píxeles. Las caras del público no se usan como textura.

### 8. Lo que falta definir (comprehension, implementation-readiness)

* **Qué es "parece IA".** Nadie anotó qué delató las dos versiones rechazadas. Pistas que dieron los revisores: generación procedural (`rnd()`, `hash()`), partes en espejo (`sd=±1`), ciclos de arcoíris y una carroza "diablo" inventada en vez de copiada de una real. Sin esa lista cada intento es adivinar.
* **Quién pinta los píxeles finales.** ¿Tú, en un editor de píxeles, o el asistente escribiendo mapas de caracteres? Si nadie es dueño de la limpieza a mano, el trabajo vuelve a lo procedural.
* **Qué referencias hay del 2026.** La carpeta actual tiene `carrozas2024`. Hacen falta de 10 a 20 cuadros de esta carroza exacta, idealmente tomados desde un balcón o un dron, porque se parecen más al ángulo de 30° de la cámara.
* **Guion por segundos** de los 30 s: qué se ve, en qué plano y si la cámara se queda quieta.

### Resultado ideal

La carroza existe como un sprite en capas terminado a mano: una capa de color con índices de la paleta y una capa de altura, a escala general y de primer plano, pintado sobre fotos reales del 2026. El motor actual lo mete en su buffer de profundidad y le da gratis lo de tapar y ser tapado, sombra, bordes, talco y viento. No hay importación de mallas, ni IA generativa, ni GPU, ni infraestructura nueva. El motor pone vida y coherencia, la persona pone el dibujo, y el post da crédito a Pixel Plays y al artesano de la carroza.

## Goals vs. Non-Goals

* **Metas dentro del alcance:**
  * Un piloto que diga en 1 a 2 días si el camino "sprite pintado sobre referencia" funciona.
  * Una lista escrita de 3 a 5 rasgos firma de la carroza: masa magenta, silueta de la melena arcoíris, colmillos blancos, cara en las fauces, "2026".
  * Una lista escrita de "señales de IA" que quedan prohibidas.
  * Una prueba de reconocimiento con fecha y con jueces definidos.
  * Una función `sprite()` nueva (color + profundidad) en un archivo aparte, sin tocar las funciones existentes de `engine.js`.
  * Paleta por carroza (8–12 colores base) sacada a mano de las fotos.
  * Video armado en varios planos (general, medio, primer plano), cada uno a escala nativa.
  * Público y detalles con las primitivas actuales, revisados contra fotos: ruanas, gorras, sillas Rimax, talco, chalecos naranja, balcones.
  * Carpetas en D: para material pesado. Nada nuevo en C:.
  * Arreglos pequeños en `render.mjs`: fallar si ffmpeg falla, modo "un cuadro a PNG", modo borrador, medición de tiempos.
* **Fuera del alcance (por ahora):**
  * IA imagen→3D para superficies visibles.
  * Fotogrametría.
  * Texturas de fotos sobre mallas.
  * El editor web de referencias.
  * Render con varios hilos y cachés en D:.
  * Importar .glb.
  * Cambiar la firma de las funciones existentes de `engine.js`.
  * Reutilizar la música de Pixel Plays.

## Alternatives Weighed

* **Más esferas y cajas a mano en `carnaval.js`:** rechazada por los revisores. El sombreado de cada esfera por separado y los bordes entre esferas hacen que siempre se vea "como círculos" (`engine.js` líneas 73–89 y 142–156).
* **Rasterizador de triángulos + .obj/.glb (puerta 1):** aplazada. Con cámara fija y una carroza que solo se traslada, una imagen con profundidad da el mismo resultado con mucho menos código. Queda como segundo intento si el piloto falla por forma: modelo de pocos polígonos hecho a mano en Blender portátil en D:, solo .obj y color por material. Se descarta .glb porque leerlo cuesta unas 150 líneas o una dependencia.
* **IA imagen→3D, TripoSR / Hunyuan3D-mini (puerta 1):** rechazada para v1. Da formas derretidas y simétricas y se inventa la parte de arriba, que es la que más muestra la cámara. Necesita CUDA y posiblemente instalaciones en C:, choca con la sesión de `juego-escala`, y la licencia de Hunyuan no es libre. Como mucho, más adelante, serviría de guía de silueta que se repinta entera.
* **Fotogrametría:** rechazada. No hay forma de tener muchas vistas superpuestas de una carroza en movimiento.
* **Texturas de fotos cuantizadas (puerta 2):** rechazada como textura porque se ve como filtro de pixelado. Se conserva solo para sacar la paleta y como calco debajo del dibujo.
* **Editor web local (puerta 3):** rechazada por ahora. Es un producto aparte. ffmpeg (`-vf fps=2`, `crop`, `tile` para hojas de contacto) y una convención de carpetas hacen lo mismo. Se reconsidera solo después de pasar 3 o más carrozas por el flujo manual y si un paso concreto resulta molesto.
* **Varios hilos + cachés en D: (puerta 4):** rechazada por ahora. Unos 6 min por render no frenan el trabajo, y los cuadros dependen del estado anterior. Si un render medido supera unos 20 min, se consideraría una simulación reproducible (correr `update()` hasta el inicio de cada tramo) y después el dibujo en paralelo.
* **Render en Blender con sombreado tipo caricatura, reducido a paleta y compuesto en la escena** (structural): no se adoptó. Exige modelar en 3D, que es justo lo que el piloto quiere evitar, y depende de la GPU.
* **three.js / WebGL con sombreado de rampas** (structural): no se adoptó. Cambia de motor y pierde la coherencia con Pixel Plays.
* **Campo de distancia esculpido (SDF) en vez de esferas sueltas** (structural): no se evaluó a fondo. Queda anotado como opción si se quiere seguir en "todo por código".

## Key Decisions & Staging for Next Steps

**Decisiones que debe tomar el usuario antes de seguir:**
1. **Qué delató el "look IA"** en las dos versiones rechazadas. Se escriben de 3 a 6 rasgos concretos y se vuelven reglas prohibidas.
2. **Si se permite IA generativa en alguna parte del proceso.** La recomendación de los revisores es no usarla para nada visible.
3. **Quién pinta los píxeles finales** y con qué herramienta. Opciones: Pixelorama o LibreSprite portátil en D:, o mapas de caracteres escritos por el asistente.
4. **Si el estilo sigue siendo "diorama pequeño flotando en blanco"** o si se permiten planos medios y primeros planos, cambiando S por plano.
5. **Qué referencias del 2026 hay**, de quién son, y el nombre del artesano y de la carroza.
6. **La prueba de éxito.** Propuesta: se muestran 3 s sin texto, en un celular, a 2 o 3 personas de Pasto. Pasa si al menos 2 dicen "Carnaval de Negros y Blancos" y nombran la carroza del jaguar sin pista, y si nadie dice "parece IA".

**Piloto propuesto (1–2 días, sin GPU, nada en C:):**
1. **Prueba de tamaño sin código (15 min):** tomar una foto real de la carroza y reducirla a 120 px y a 300 px de alto con unos 32 colores, en cualquier programa. Si a 120 px no se reconoce, se descarta el plano general como plano principal.
2. **Referencias:** elegir de 1 a 3 cuadros, idealmente desde un balcón o un dron. Sacar de 8 a 12 colores base.
3. **Dibujo:** pintar a mano sobre la foto reducida la cabeza, la melena, las fauces con la cara y la base con "2026" en fuente de píxeles, al tamaño que pasó el paso 1. Agregar un mapa de alturas aproximado en gris.
4. **Código:** escribir `sprite()` (unas 40 líneas, en un archivo nuevo) que escriba color y profundidad en `pix`/`zb`, con la sombra a partir de la silueta. Agregar a `render.mjs` el modo "un cuadro a PNG", con salida en D:.
5. **Render:** 3 a 5 s de la carroza pasando por la calle actual con público, y un cuadro fijo al lado de la versión con esferas.
6. **Examen:** la prueba de la decisión 6, más una "prueba de silueta negra".
7. **Qué hacer según el resultado:**
   * **La reconocen y no parece IA:** se gana el camino 2D. Se corta en capas (mandíbula, cara, manos, melena), se hace el guion por planos, se agrega el público con las primitivas actuales y se arma el video.
   * **Falla por forma:** se prueba un modelo de pocos polígonos hecho a mano en Blender portátil en D:, más un `tri()` mínimo. Solo cuando `juego-escala` no esté corriendo.
   * **Falla por autenticidad o porque no se reconoce:** el problema está en las referencias o en el dibujo, no en la tecnología. Ninguna de las cuatro puertas lo resolvería.

**Trabajo previo de bajo riesgo, que conviene hacer en cualquier caso:**
* Copia de `bogota-en-pixeles` en D:.
* Cuadros de referencia (por ejemplo 0, 150, 450 y 899) con huella digital, para comprobar que las escenas actuales no cambian.
* Colores de `carnaval.js` sacados a constantes.
* Fórmula de tonos unificada.
* `render.mjs` que falle si ffmpeg falla y que mida tiempos por fase.

**Para `/egm-draft`:** el documento de diseño debe empezar con el diagnóstico del "look IA" y el protocolo de aceptación, antes de cualquier arquitectura. Además debe incluir:
* Una sección de integración de `sprite()` (y de `tri()`, si llega) con profundidad, bordes, sombras, `fadeCut` y la capa estática.
* El esquema de carpetas E:/D:.
* Los créditos y licencias.
* Un plan por fases, cada una con su punto de corte.
