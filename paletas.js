'use strict';
// Paletas del Pixelador: todos los colores globales del motor viven aquí, en un solo archivo.
// Se carga ANTES de engine.js. Una escena elige una con  gama: 'noche'  (en sus ajustes o en el editor).
//
// Cada paleta puede definir (lo que falte se toma de 'original'):
//   fondo    color detrás del diorama                      [r, g, b]
//   tinta    letras y contornos de la interfaz              [r, g, b]
//   gris     texto secundario de la interfaz                [r, g, b]
//   senal    flechas y avisos dentro del juego              [r, g, b]
//   papel    halo blanco alrededor de las señales           [r, g, b]
//   frio     hacia dónde se van las sombras de cada rampa   [r, g, b]
//   calido   hacia dónde se van las luces de cada rampa     [r, g, b]
//   sombra   cuánto oscurece una sombra (multiplica r, g, b)   [kr, kg, kb]
//   sombra2  sombra de contacto, más fuerte                     [kr, kg, kb]
//   borde    oscurecido de la silueta contra el suelo           [kr, kg, kb]
//   tintas   opcional: impresión a pocas tintas. El diorama se reduce a estos colores,
//            de la más oscura a la más clara, con tramado Bayer. El fondo no se toca.
//
// Para crear una nueva: copia un bloque, cámbiale el nombre y los números. El editor la muestra sola.
window.PIXELADOR_GAMAS = {
  // la de siempre: papel blanco, sombras que viran a violeta y luces cálidas
  original: {
    nombre: 'Original',
    fondo: [255, 255, 255], tinta: [28, 27, 25], gris: [139, 135, 127], senal: [255, 214, 10], papel: [255, 255, 255],
    frio: [46, 38, 84], calido: [255, 232, 180],
    sombra: [.54, .52, .72], sombra2: [.36, .34, .56], borde: [.68, .66, .76],
  },
  // fondo negro: el diorama flota como una vitrina de noche; las sombras se van a azul profundo
  noche: {
    nombre: 'Noche',
    fondo: [14, 14, 16], tinta: [236, 230, 214], gris: [120, 116, 108], senal: [255, 196, 0], papel: [14, 14, 16],
    frio: [18, 26, 70], calido: [255, 214, 150],
    sombra: [.42, .44, .66], sombra2: [.26, .28, .46], borde: [.58, .58, .7],
  },
  // tres tintas de panela sobre papel crudo: impresión de bodega, de bulto de mercado
  panela: {
    nombre: 'Panela',
    fondo: [246, 238, 222], tinta: [58, 30, 16], gris: [150, 118, 88], senal: [214, 92, 20], papel: [246, 238, 222],
    frio: [70, 40, 30], calido: [255, 220, 160],
    tintas: [[52, 26, 14], [122, 62, 28], [196, 128, 52], [236, 204, 150], [250, 244, 230]],
  },
  // risografía de dos tintas, azul y rosado fluorescente, sobre papel
  riso: {
    nombre: 'Riso',
    fondo: [247, 245, 240], tinta: [26, 32, 92], gris: [120, 124, 160], senal: [255, 72, 176], papel: [247, 245, 240],
    frio: [20, 30, 110], calido: [255, 200, 220],
    tintas: [[26, 32, 92], [0, 92, 186], [255, 72, 176], [255, 196, 226], [250, 248, 244]],
  },
  // fósforo verde sobre negro, como la terminal de exodoxa.xyz
  terminal: {
    nombre: 'Terminal',
    fondo: [6, 10, 7], tinta: [150, 255, 170], gris: [60, 130, 80], senal: [210, 255, 120], papel: [6, 10, 7],
    frio: [0, 30, 10], calido: [200, 255, 200],
    tintas: [[8, 20, 12], [18, 70, 36], [40, 140, 70], [110, 220, 130], [210, 255, 215]],
  },
};
