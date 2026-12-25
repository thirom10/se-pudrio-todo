/**
 * Entrada de Thiago: simple, para personalizar más adelante. Entra caminando con la botella, se toma
 * un trago y la revolea para atrás. Ticks de 60/s; el origen es el medio del escenario.
 */
import { ENTRADA_X } from '../ficha';
import type { Guion } from '../ficha';

const LLEGA = 92;
const TRAGO = LLEGA + 8;
const HABLA = TRAGO + 82;
const TIRA = HABLA + 62;
const FIN = TIRA + 52;

export const ENTRADA: Guion = {
  duracion: FIN,
  pasos: [
    { desde: 0, mover: { a: { x: ENTRADA_X - 2.1, z: -0.25 } } },
    { desde: 0, utileria: { id: 'botella', tipo: 'botella', accion: 'aparecer', giro: 90 } },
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
        mira: [-3.5, 1.25, -0.2],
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
        pos: [-1.35, 1.35, 2.3],
        mira: [-1.95, 1.4, 0],
        hasta: { pos: [-1.5, 1.42, 2.0], mira: [-1.97, 1.48, 0] },
        fov: 46,
      },
    },
    { desde: TRAGO, pose: 'botella_beber' },
    { desde: TRAGO + 14, sonido: 'glu' },
    {
      desde: HABLA,
      duracion: TIRA - HABLA,
      pose: 'botella_brindis',
      linea: { texto: '¡Se terminó la daily!' },
    },
    { desde: TIRA - 6, pose: 'lata_tirar', sonido: 'silbido' },
    {
      desde: TIRA,
      duracion: 26,
      utileria: {
        id: 'botella',
        accion: 'mover',
        en: { x: -4.4, y: 0.2, z: -2.6 },
        arco: 1.1,
        giro: 1100,
      },
    },
    { desde: TIRA + 26, utileria: { id: 'botella', accion: 'desaparecer' }, sonido: 'botellazo' },
    { desde: TIRA + 10, pose: 'stand', mirar: 'adelante' },
  ],
};
