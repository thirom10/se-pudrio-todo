/**
 * Escenario: la vereda de la Escuela Técnica Nº1 "Malvinas Argentinas", de tarde. Está modelada en
 * código a partir de fotos: el frente amarillo, el ala de bloques con la rampa roja y, enfrente, el
 * kiosco de ladrillo con techo de chapa.
 */
import { definirEscenario } from '../fichaEscenario';
import type { FichaEscenario } from '../fichaEscenario';
import { CORDON } from './medidas';

const ficha: FichaEscenario = {
  id: 'escuela',
  nombre: 'La Técnica Nº1',
  descripcion: 'La vereda de la escuela el día del final. El perro es el de Redes.',
  colores: {
    piso: '#b3aa9b',
    fondo: '#a9c6dd',
    niebla: '#c3d2dc',
  },
  luz: {
    ambiental: 1.2,
    direccional: 1.75,
    posicion: { x: 5.5, y: 9, z: 6.5 },
  },
  cordon: { z: CORDON, alto: -0.15 },
  spawnP1: { x: -2, y: 0, z: 0 },
  spawnP2: { x: 2, y: 0, z: 0 },
  camera: { x: 0, y: 1.65, z: 6 },
  limites: { xMin: -5, xMax: 5 },
  props: [
    { nombre: 'mochila', x: -3.2, z: -1.4 },
    { nombre: 'pelota', x: 3.4, z: 1.6 },
    { nombre: 'termo', x: 4.3, z: -0.7 },
  ],
  pelea3d: {
    limites: { xMin: -7.6, xMax: 7.6, zMin: -6.45, zMax: 5 },
    borde: 'el borde',
    obstaculos: [
      { id: 'rampa', nombre: 'la rampa', x: -9.66, z: -4.1, ancho: 6.68, fondo: 1.6, alto: 1 },
      {
        id: 'moto-1',
        nombre: 'la moto',
        x: -7.5,
        z: -5.75,
        ancho: 0.7,
        fondo: 1.9,
        alto: 1.1,
        aguante: 4,
      },
      {
        id: 'moto-2',
        nombre: 'la moto',
        x: -5.5,
        z: -5.75,
        ancho: 0.7,
        fondo: 1.9,
        alto: 1.1,
        aguante: 4,
      },
      { id: 'columna', nombre: 'la columna', x: 4.06, z: -5.05, ancho: 0.4, fondo: 0.4, alto: 4 },
      {
        id: 'bicis',
        nombre: 'las bicis',
        x: 6.3,
        z: -6.45,
        ancho: 2,
        fondo: 0.5,
        alto: 1.5,
        aguante: 3,
      },
      // El perro duerme: frena, pero contra él no se lastima nadie.
      { id: 'perro', x: 5.3, z: -4.35, radio: 0.45, alto: 0.7 },
      {
        id: 'volcado-izq',
        nombre: 'el pupitre',
        x: -7.73,
        z: -0.98,
        radio: 0.62,
        alto: 1.1,
        aguante: 3,
      },
      {
        id: 'volcado-der',
        nombre: 'el pupitre',
        x: 7.53,
        z: -1.08,
        radio: 0.62,
        alto: 1.1,
        aguante: 3,
      },
      { id: 'parada', nombre: 'la parada', x: -5.4, z: 4.75, ancho: 3.2, fondo: 1.1, alto: 2.5 },
      { id: 'parada-izq', nombre: 'la parada', x: -6.95, z: 3.65, radio: 0.08, alto: 2.5 },
      { id: 'parada-der', nombre: 'la parada', x: -3.85, z: 3.65, radio: 0.08, alto: 2.5 },
      { id: 'cartel-parada', nombre: 'el poste', x: -3.3, z: 3.87, radio: 0.06, alto: 2.7 },
      { id: 'cartel', nombre: 'el cartel', x: 5.2, z: 4.7, radio: 0.06, alto: 2.6 },
      {
        id: 'pupitres',
        nombre: 'los pupitres',
        x: 4.2,
        z: 3,
        ancho: 1.3,
        fondo: 0.7,
        alto: 1.5,
        aguante: 3,
        mueble: 'pupitres',
      },
      {
        id: 'valla',
        nombre: 'la valla',
        x: -4.4,
        z: 1.9,
        ancho: 1.6,
        fondo: 0.4,
        alto: 1,
        aguante: 2,
        mueble: 'valla',
      },
    ],
    pisos: [
      { xMin: -5.8, xMax: 3.9, zMax: -3.42, alto: 0.14 },
      { xMin: -5.8, xMax: 3.9, zMax: -3.87, alto: 0.28 },
      { xMin: -5.8, xMax: 3.9, zMax: -4.35, alto: 0.42 },
      { xMin: 3.9, zMax: -3.9, alto: 0.42 },
    ],
    cinta: [
      [
        [-7.6, -3.2],
        [-7.6, 5],
        [7.6, 5],
        [7.6, -3.2],
      ],
    ],
  },
};

export default definirEscenario(ficha);
