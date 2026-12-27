import type { FichaPista } from '../fichaPista';
import { cieloDeOficina } from './cielo';
import { ESCRITORIO } from './datos';
import { decorarEscritorio } from './decorado';
import { ExtrasEscritorio } from './Extras';

const ficha: FichaPista = {
  id: 'escritorio',
  nombre: 'El escritorio',
  descripcion:
    'Del tamaño de un clip, entre el mate, el teclado y el pato que sabe cuál es el bug.',
  orden: 2,
  datos: ESCRITORIO,
  colores: {
    asfalto: '#3b414e',
    linea: '#ffd166',
    piano: ['#ff7b39', '#efeadd'],
    pared: ['#c9a06a', '#e0bd87'],
    banquina: '#6f7f95',
    terreno: '#8d6b52',
    rampa: '#4b8f8a',
  },
  niebla: { color: '#83685f', desde: 110, hasta: 380 },
  luz: {
    cielo: '#ffe9cf',
    piso: '#8a6a5a',
    ambiente: 1.9,
    sol: '#ffdca8',
    fuerza: 2.9,
    desde: [-20, 40, 14],
  },
  decorar: decorarEscritorio,
  textura: cieloDeOficina,
  Extras: ExtrasEscritorio,
};

export default ficha;
