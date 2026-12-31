import { cielo } from '../../../stages/comun/cielo';
import type { OpcionesCielo } from '../../../stages/comun/cielo';
import type { FichaPista } from '../fichaPista';
import { ALEM, COLONIA, MONTE_GRANDE } from './datos';
import { decorarMonteGrande } from './decorado';
import { ExtrasMonteGrande } from './Extras';

const ATARDECER: OpcionesCielo = {
  tonos: ['#2f4a9a', '#b0769f', '#f5a47c', '#ffdca6'],
  nubes: 9,
  techos: [34, 20],
  tonosDeTechos: ['#b98a9a', '#8f6c86'],
  semilla: 1889,
};

const ficha: FichaPista = {
  id: 'monte-grande',
  nombre: 'Monte Grande',
  descripcion: 'La vuelta al tanque, Alem con las luces prendidas y la colonia de los escoceses.',
  orden: 4,
  datos: MONTE_GRANDE,
  colores: {
    asfalto: '#8b857c',
    linea: '#f6ecd2',
    piano: ['#a3202a', '#f0c14b'],
    pared: ['#d08a35', '#ece4d2'],
    banquina: '#b9b2a4',
    terreno: '#8f9455',
    rampa: '#2f7fc1',
    tramos: [
      // Adoquines, y las veredas de vainillas.
      {
        ...ALEM,
        asfalto: '#6b6470',
        linea: '#8d8592',
        banquina: '#cdc6ba',
        pared: ['#74b2e2', '#f7f7f4'],
      },
      // Tierra, pasto y tranqueras.
      {
        ...COLONIA,
        asfalto: '#a9784c',
        linea: '#93643c',
        banquina: '#8c9a4c',
        pared: ['#8a5f3a', '#a57548'],
      },
    ],
  },
  niebla: { color: '#eab394', desde: 120, hasta: 430 },
  luz: {
    cielo: '#cbc4ee',
    piso: '#a8805f',
    ambiente: 2.2,
    sol: '#ffc894',
    fuerza: 3.1,
    desde: [-34, 24, 10],
  },
  decorar: decorarMonteGrande,
  textura: () => cielo(ATARDECER),
  Extras: ExtrasMonteGrande,
};

export default ficha;
