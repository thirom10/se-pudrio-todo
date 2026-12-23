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
    { nombre: 'mochila', x: -3.2 },
    { nombre: 'pelota', x: 3.4 },
    { nombre: 'termo', x: 4.3 },
  ],
};

export default definirEscenario(ficha);
