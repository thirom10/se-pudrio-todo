import { cielo } from '../../../stages/comun/cielo';
import type { OpcionesCielo } from '../../../stages/comun/cielo';
import type { FichaPista } from '../fichaPista';
import { ESCUELA, PASILLO, PATIO } from './datos';
import { decorarEscuela } from './decorado';
import { ExtrasEscuela } from './Extras';

const MANIANA: OpcionesCielo = {
  tonos: ['#3d86cc', '#79b4e2', '#bfe0f0', '#f5ead0'],
  nubes: 7,
  techos: [40, 24],
  semilla: 25,
};

const ficha: FichaPista = {
  id: 'escuela',
  nombre: 'Recreo en la Técnica',
  descripcion: 'Por el pasillo de las aulas, el patio en pleno acto y el fondo del taller.',
  orden: 3,
  datos: ESCUELA,
  colores: {
    asfalto: '#666a70',
    linea: '#f3efe4',
    piano: ['#74b2e2', '#ffffff'],
    pared: ['#d79f38', '#f1e4bd'],
    banquina: '#b3aa9b',
    terreno: '#a7a08d',
    rampa: '#a4493a',
    tramos: [
      // Mosaico granítico, y el friso verde de todas las escuelas.
      {
        ...PASILLO,
        asfalto: '#c9b899',
        linea: '#8a5a44',
        banquina: '#a58f70',
        pared: ['#2f7d6b', '#3b8f7b'],
      },
      { ...PATIO, asfalto: '#a5604a', linea: '#f0dcc4', banquina: '#8f5040' },
    ],
  },
  niebla: { color: '#d5e4ea', desde: 100, hasta: 340 },
  luz: {
    cielo: '#dcecf8',
    piso: '#b8a888',
    ambiente: 2.3,
    sol: '#fff0cf',
    fuerza: 3,
    desde: [-24, 36, 12],
  },
  decorar: decorarEscuela,
  textura: () => cielo(MANIANA),
  Extras: ExtrasEscuela,
};

export default ficha;
