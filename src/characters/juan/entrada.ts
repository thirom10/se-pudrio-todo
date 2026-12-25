/**
 * Entrada de Juan: simple, para personalizar más adelante. Entra apurado con la bolsa de papas, la
 * tira y lo desafía. Ticks de 60/s; el origen es el medio del escenario.
 */
import { ENTRADA_X } from '../ficha';
import type { Guion } from '../ficha';

const LLEGA = 80;
const TIRA = LLEGA + 34;
const HABLA = TIRA + 26;
const FIN = HABLA + 100;

export const ENTRADA: Guion = {
  duracion: FIN,
  pasos: [
    { desde: 0, mover: { a: { x: ENTRADA_X - 2.2, z: -0.25 } } },
    {
      desde: 0,
      utileria: { id: 'papas', tipo: 'bolsa_papas', accion: 'aparecer', cuelga: true },
    },
    {
      desde: 1,
      duracion: LLEGA - 1,
      mover: { a: { x: ENTRADA_X }, caminando: true },
      sonido: 'pasos',
    },
    {
      desde: 0,
      duracion: LLEGA,
      camara: {
        corte: true,
        pos: [-0.35, 0.55, 1.9],
        mira: [-3.6, 1.2, -0.2],
        hasta: { pos: [-0.2, 0.75, 1.9], mira: [-2, 1.3, 0] },
        fov: 48,
      },
    },
    {
      desde: LLEGA,
      duracion: HABLA - LLEGA,
      ritmo: 'suave',
      mirar: 'camara',
      camara: {
        corte: true,
        pos: [-1.3, 1.2, 2.5],
        mira: [-1.95, 1.25, 0],
        hasta: { pos: [-1.45, 1.3, 2.2], mira: [-1.97, 1.35, 0] },
        fov: 46,
      },
    },
    { desde: TIRA - 6, pose: 'lata_tirar', sonido: 'silbido' },
    {
      desde: TIRA,
      duracion: 24,
      utileria: {
        id: 'papas',
        accion: 'mover',
        en: { x: -4.4, y: 0.2, z: -2.6 },
        arco: 1.1,
        giro: 700,
      },
    },
    { desde: TIRA + 24, utileria: { id: 'papas', accion: 'desaparecer' }, sonido: 'bolsazo' },
    {
      desde: HABLA,
      duracion: 84,
      pose: 'point',
      mirar: 'adelante',
      linea: { texto: '¡Vení, que te hago un refactor de cara!' },
      camara: {
        corte: true,
        pos: [-0.25, 1.35, 2.0],
        mira: [-1.75, 1.32, 0],
        hasta: { pos: [-0.45, 1.4, 1.75], mira: [-1.8, 1.38, 0] },
        fov: 46,
      },
    },
    { desde: FIN - 12, pose: 'stand' },
  ],
};
