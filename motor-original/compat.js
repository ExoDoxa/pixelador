'use strict';
// Puente mínimo para correr nuestras escenas sobre el motor original de Pixel Plays, sin tocarlo.
// El original tiene lienzo fijo de 360×280 y 10 píxeles por unidad: lo que no quepa, queda fuera.
// Solo define lo que nuestras escenas y malla.js esperan y el original no trae.
var DITHER = .7;  // el original usa .7 fijo
var fadeCut = 0;  // el original no tiene desvanecido tramado: nuestras escenas lo pueden poner, pero no hace nada
