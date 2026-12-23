/**
 * Escenario: la plaza de Monte Grande, un mediodía de sol. Está modelada en código a partir de fotos:
 * la pelea es en la calle, contra el cordón de la plaza; atrás, el tanque de agua pintado, que es el
 * símbolo de la ciudad, y enfrente la estación de tren con las garitas verdes.
 */
import { definirEscenario } from '../fichaEscenario';
import type { FichaEscenario } from '../fichaEscenario';
import { CORDON_ESTACION, VEREDA } from './medidas';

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
    { nombre: 'pelota', x: -3.3 },
    { nombre: 'termo', x: 3.3 },
    { nombre: 'mochila', x: 4.4 },
  ],
};

export default definirEscenario(ficha);
