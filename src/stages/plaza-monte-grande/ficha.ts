/**
 * Escenario: la plaza de Monte Grande, un mediodía de sol. Está modelada en código a partir de fotos:
 * la pelea es en la calle, contra el cordón de la plaza; atrás, el tanque de agua pintado, que es el
 * símbolo de la ciudad, y enfrente la estación de tren con las garitas verdes.
 */
import { definirEscenario } from '../fichaEscenario';
import type { FichaEscenario } from '../fichaEscenario';
import { CORDON_ESTACION, CORDON_PLAZA, REBAJE, VEREDA } from './medidas';

const ficha: FichaEscenario = {
  id: 'plaza-monte-grande',
  nombre: 'Plaza de Monte Grande',
  descripcion: 'El tanque de agua, la estación y las palomas, que ya vieron cosas peores.',
  colores: {
    piso: '#a09c93',
    fondo: '#8fbbe6',
    niebla: '#c6d8e6',
  },
  luz: {
    ambiental: 1.2,
    direccional: 1.85,
    posicion: { x: 6.5, y: 9.5, z: 5 },
  },
  cordon: { z: CORDON_ESTACION, alto: VEREDA },
  spawnP1: { x: -2, y: 0, z: 0 },
  spawnP2: { x: 2, y: 0, z: 0 },
  camera: { x: 0, y: 1.65, z: 6 },
  limites: { xMin: -5, xMax: 5 },
  props: [
    { nombre: 'pelota', x: -3.3, z: -1.4 },
    { nombre: 'termo', x: 3.3, z: 1.6 },
    { nombre: 'mochila', x: 4.4, z: -0.7 },
  ],
  pelea3d: {
    limites: { xMin: -7.6, xMax: 7.6, zMin: -6.7, zMax: 5.9 },
    borde: 'el borde',
    obstaculos: [
      {
        id: 'carrito',
        nombre: 'el carrito',
        x: -7.2,
        z: -5.3,
        ancho: 1.9,
        fondo: 0.95,
        alto: 2.1,
        aguante: 5,
      },
      { id: 'platano', nombre: 'el árbol', x: 7, z: -4.75, radio: 0.43, alto: 4 },
      { id: 'poste', nombre: 'el poste', x: 2.13, z: -4.65, radio: 0.13, alto: 4 },
      {
        id: 'caballete',
        nombre: 'el caballete',
        x: 5,
        z: -5.1,
        ancho: 1.3,
        fondo: 0.7,
        alto: 1.1,
        aguante: 2,
      },
      { id: 'tacho', nombre: 'el tacho', x: -4.55, z: -6.92, radio: 0.4, alto: 1, aguante: 2 },
      { id: 'farola', nombre: 'la farola', x: -2.9, z: -6.75, radio: 0.15, alto: 4 },
      { id: 'volcada-izq', nombre: 'la mesa', x: -7.61, z: -1.25, radio: 0.6, alto: 1, aguante: 4 },
      { id: 'volcada-der', nombre: 'la mesa', x: 7.85, z: -1.07, radio: 0.6, alto: 1, aguante: 4 },
      {
        id: 'parrilla',
        nombre: 'la parrilla',
        x: 4.2,
        z: 3,
        ancho: 1.3,
        fondo: 0.7,
        alto: 1,
        aguante: 3,
        mueble: 'parrilla',
      },
      {
        id: 'banco',
        nombre: 'el banco',
        x: -4.3,
        z: 2.7,
        ancho: 1.7,
        fondo: 0.6,
        alto: 0.85,
        aguante: 3,
        mueble: 'banco',
      },
    ],
    pisos: [
      { zMax: CORDON_PLAZA, alto: VEREDA },
      { xMax: -REBAJE, zMin: CORDON_ESTACION, alto: VEREDA },
      { xMin: REBAJE, zMin: CORDON_ESTACION, alto: VEREDA },
    ],
    cinta: [
      [
        [-7.6, -6.7],
        [-7.6, 5.9],
        [7.6, 5.9],
        [7.6, -6.7],
      ],
      [
        [-7.6, -6.7],
        [7.6, -6.7],
      ],
    ],
  },
};

export default definirEscenario(ficha);
