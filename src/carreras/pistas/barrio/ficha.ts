import { CIELO_DE_TARDE, cielo } from '../../../stages/comun/cielo';
import type { FichaPista } from '../fichaPista';
import { BARRIO } from './datos';
import { decorarBarrio } from './decorado';
import { ExtrasBarrio } from './Extras';

const ficha: FichaPista = {
  id: 'barrio',
  nombre: 'Vuelta a la manzana',
  descripcion: 'Lomos de burro, choripanes y un bache en producción desde 2019.',
  orden: 1,
  datos: BARRIO,
  colores: {
    asfalto: '#5a5d63',
    linea: '#efece2',
    piano: ['#d8372f', '#f2efe6'],
    pared: ['#e9e4d6', '#6fb7dd'],
    banquina: '#8d9962',
    terreno: '#84955a',
    rampa: '#c98a4a',
  },
  niebla: { color: '#c9dbe4', desde: 90, hasta: 330 },
  luz: {
    cielo: '#d3e4f4',
    piso: '#a8a07c',
    ambiente: 2.2,
    sol: '#ffe6c0',
    fuerza: 3.1,
    desde: [22, 38, 16],
  },
  decorar: decorarBarrio,
  textura: () => cielo(CIELO_DE_TARDE),
  Extras: ExtrasBarrio,
};

export default ficha;
