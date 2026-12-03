# Cómo igualar el estilo de la ilustración (investigación del 2026-11-20)

Problema: la carroza viene de una ilustración pixel art muy detallada; los edificios y la gente hechos por código se ven planos a su lado. Cuatro agentes investigaron en paralelo y se hizo un experimento propio. Nada se instaló ni se descargó.

Equipo: Windows 11, RTX 4060 Laptop de 8 GB, 235 GB libres en D:. Nada va en C:.

Marcas: **[V]** verificado en la fuente por el agente · **[I]** inferencia, sin probar. Ninguna herramienta de IA se probó todavía con nuestra ilustración.

## 0. Lo que ya funcionó (hecho, sin IA)

**Textura cosechada de la propia ilustración** → `sprites/edificios_v16.py`.
La fachada del bloque de vidrio de `referencias/contra-viento/escena-grande.webp` se endereza a una textura plana, se saca un módulo limpio (remate, un piso de vidrio con baranda, repisa, zócalo con pendón) y con él se arma una fila de edificios en la misma vista isométrica. Resultado: versión **v16** del tablero. El estilo queda idéntico porque son los mismos píxeles.

Límite: todos los edificios son parientes del mismo bloque. Sirve para cualquier superficie que se repita (fachadas, calle, vallas), no para personas.

## 1. Un "PixelLab" propio en local

Receta recomendada para 8 GB:

1. **ComfyUI portable** en `D:\taller-pixeles`, con `HF_HOME` y temporales en D:.
2. **FLUX.2 klein 4B** destilado (Apache 2.0, GGUF Q4 2,6 GB · Q5 3,1 GB · Q8 4,3 GB) [V]. Genera y edita con varias imágenes de referencia: se le pasa la carroza y se pide "edificio isométrico, mismo estilo, fondo liso". Que quepa holgado en 8 GB es [I].
3. LoRA `Limbicnation/pixel-art-lora` (Apache 2.0, 4 pasos) [V]; orientado a sprites, no a isométrico.
4. Ángulo isométrico: un render de profundidad de una caja en Blender como segunda referencia [I], o Z-Image-Turbo con ControlNet Union [V].
5. Fondo transparente: generar sobre fondo liso y recortar con BiRefNet o rembg [I].
6. Rejilla limpia: **unfake.py** (detecta escala, ajusta rejilla, cuantiza paleta) o **Pixel Snapper** (MIT, acepta nuestra paleta en hex) [V].
7. Automatizar: ComfyUI tiene API local y servidores MCP (`Comfy-Org/comfy-mcp`) [V], así que se puede manejar desde aquí.

Descarga total: 10 a 12 GB [I].

- **Plan B:** SDXL + `nerijs/pixel-art-xl` + IPAdapter en modo estilo + LayerDiffuse para transparencia nativa [V]. Más probado en 8 GB, menos fiel al "pixel pintado".
- **No vale la pena:** Retro Diffusion (de pago, cerrado) [V]; entrenar un LoRA propio con 8 GB y una sola imagen [V]; Qwen-Image-Edit en local (demasiado justo) [V].

## 2. Sacar capas de la ilustración que ya existe

- **Qwen-Image-Layered** (Apache 2.0): descompone en capas RGBA, pero trabaja a unos 640 px y deja parches grises [V]. Sirve de boceto, no de capa final [I].
- **Editores por instrucción** (Qwen-Image-Edit-2511, Nano Banana, FLUX Kontext): los mejores para "quita la carroza y muestra el edificio completo" [V]. Hay demos web gratis con cuota diaria corta [V].
- **Regla de oro [I]:** los píxeles visibles originales nunca se regeneran; lo generado se cuantiza a la paleta original y se pega solo dentro del hueco.

Prompts listos:

- Edificio solo: `Remove the carnival float, the crowd and the barriers. Show the complete glass building facade, reconstructing the hidden parts by continuing the existing window grid and reflections. Keep the exact isometric angle, the same pixel art style, hard 1-pixel edges, no anti-aliasing, no gradients, same limited color palette. Do not change anything else.`
- Calle vacía: `Remove all people, the float and the barriers. Show only the empty cobblestone street, continuing the same cobblestone pattern, isometric perspective and lighting. Same pixel art style, hard pixel edges, no blur, same color palette.`
- Fila extendida: `Extend the scene to the left and right: continue the cobblestone street and add more buildings in the same architectural style, same isometric angle, same scale and pixel density, same palette, crisp pixel art with no anti-aliasing. Keep the original central area unchanged.`

## 3. Subir el nivel de lo que se dibuja por código

1. **Pase de contornos tipo t3ssel8r** en nuestro motor: guardar normal e id de objeto por píxel junto al z-buffer; salto de profundidad = contorno oscuro, salto de normal = arista clara. Unas 60 líneas, sin dependencias. Referencia: `RenderPixelatedPass.js` de three.js (MIT) [V].
2. **Vóxel → sprite** para gente y piezas: MagicaVoxel + SpotVox/IsoVoxel, o leer el `.vox` desde JS [I].
3. **Blender → PixelOE** (Apache 2.0, sin GPU) con modelos CC0 de Kenney (Mini Characters trae 32 animaciones) [V].

Técnicas de un día para que una fachada deje de verse plana: textura por cara (ladrillo, teja, vidrio con reflejo), vanos hundidos con 1 px de sombra y 1 px de luz, oclusión barata junto a aristas, contorno con el tono oscuro del propio material, sombras hacia violeta y luces hacia amarillo, tramado solo en las transiciones, variedad por semilla.

## 4. Ideas nuevas para el movimiento

| # | Idea | Qué resuelve | Herramienta | Corre aquí |
|---|---|---|---|---|
| 1 | Normalizador de rejilla y paleta | que todo empate | Pixel Snapper (MIT, web y WASM) | sí, sin GPU |
| 2 | Cabeza en 5 a 7 vistas generadas, intercambiadas en el títere | giro real de la cabeza | LoRA Multiple-Angles para Qwen-Image-Edit-2511 | solo demo web |
| 3 | Carroza en 3D y vuelta a pixel art | giro de toda la figura | Hunyuan3D-2mini portable + shader de three.js | malla sí, textura lenta |
| 4 | Video corto de una pieza, re-pixelado | mano, tela, plumas | Wan 2.2 + LoRA pixel, o FramePack (6 GB) | justo |
| 5 | Profundidad y normales | luz que cambia, parallax real | Depth Anything V2 Small en el navegador, Laigter | sí |

Riesgos señalados [I]: la 2 y la 3 pueden "des-pixelar"; por eso la 1 es paso obligado después de cualquier IA.

## Camino recomendado

1. **Ya:** seguir con la textura cosechada (v16) y aplicarla a calle y vallas.
2. **Sin instalar:** probar en una demo web el edificio solo y la cabeza en varias vistas, y pasar el resultado por Pixel Snapper con nuestra paleta.
3. **Si convence:** montar ComfyUI portable + FLUX.2 klein en D: (10 a 12 GB) y manejarlo desde aquí.
4. **En el motor:** añadir el pase de contornos y las texturas por cara para lo que siga siendo código.

## Enlaces

- https://huggingface.co/unsloth/FLUX.2-klein-4B-GGUF · https://blog.comfy.org/p/flux2-klein-4b-fast-local-image-editing
- https://huggingface.co/Limbicnation/pixel-art-lora · https://huggingface.co/nerijs/pixel-art-xl
- https://github.com/Hugo-Dz/spritefusion-pixel-snapper · https://github.com/painebenjamin/unfake.py · https://github.com/KohakuBlueleaf/PixelOE
- https://github.com/Comfy-Org/comfy-mcp
- https://huggingface.co/spaces/Qwen/Qwen-Image-Edit-2511 · https://huggingface.co/spaces/Qwen/Qwen-Image-Layered
- https://huggingface.co/fal/Qwen-Image-Edit-2511-Multiple-Angles-LoRA
- https://github.com/YanWenKun/Hunyuan3D-2-WinPortable · https://github.com/lllyasviel/FramePack
- https://huggingface.co/onnx-community/depth-anything-v2-small · https://github.com/azagaya/laigter
- https://github.com/mrdoob/three.js/blob/dev/examples/jsm/postprocessing/RenderPixelatedPass.js
- https://kenney.nl/assets/mini-characters · https://kenney.nl/assets/isometric-tiles-city
