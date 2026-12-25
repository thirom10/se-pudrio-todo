/**
 * Entrada de Mateo (issue #43): se tira de un avión montado en un tiburón, salta antes de que se
 * clave en el piso y termina con una voltereta para atrás. Ticks de 60/s; el origen es el medio del
 * escenario y +x hacia el rival. La primera parte pasa en un set de cielo, bien arriba de todo.
 */
import { ENTRADA_X } from '../ficha';
import type { Guion } from '../ficha';

const SALE = 46;
const CAYENDO = 104;
const LLEGA = CAYENDO + 112;
const SALTO = LLEGA + 24;
const PISO = SALTO + 30;
const VOLTERETA = PISO + 20;
const ARRIBA = VOLTERETA + 14;
const PARADO = ARRIBA + 14;
const CARA = PARADO + 26;
const FIN = CARA + 92;
/** Altura del set del cielo. */
const Y = 60;
/** El avión en `SALE`, para que salga justo por la rampa. */
const AVION = { x0: -8.5, x1: 9.5, dura: 130 } as const;
const RAMPA = AVION.x0 + ((AVION.x1 - AVION.x0) * SALE) / AVION.dura - 3.6;

/** Dónde queda el tiburón solo cuando Mateo lo suelta, volcado hacia adelante como venía. */
const PICADA = 48;
const SUELTA = { x: -1.95, y: 1.6, z: -1.1 } as const;
const rad = (PICADA * Math.PI) / 180;
const TIBURON = {
  x: SUELTA.x - 0.97 * Math.sin(rad),
  y: SUELTA.y + 0.97 * (1 - Math.cos(rad)),
  z: SUELTA.z,
} as const;

export const ENTRADA: Guion = {
  duracion: FIN,
  pasos: [
    // El avión, y algo que sale por la rampa.
    { desde: 0, visible: false, pose: 'montar_tiburon' },
    { desde: 0, utileria: { id: 'cielo', tipo: 'cielo', accion: 'aparecer', en: { y: Y } } },
    {
      desde: 0,
      utileria: {
        id: 'avion',
        tipo: 'avion',
        accion: 'aparecer',
        en: { x: AVION.x0, y: Y + 2.6, z: -8 },
      },
      sonido: 'avion',
    },
    {
      desde: 0,
      duracion: AVION.dura,
      utileria: { id: 'avion', accion: 'mover', en: { x: AVION.x1, y: Y + 3, z: -8 } },
    },
    {
      desde: 0,
      duracion: CAYENDO,
      ritmo: 'suave',
      camara: {
        corte: true,
        pos: [-1.5, Y + 0.6, 5.5],
        mira: [-3.2, Y + 2.7, -8],
        hasta: { pos: [-1.8, Y + 1.2, 5], mira: [-2.6, Y - 0.6, -7.4] },
        fov: 48,
      },
    },
    {
      desde: SALE,
      visible: true,
      mover: { a: { x: RAMPA, y: Y + 0.75, z: -7.9 } },
      volcar: 0,
      utileria: { id: 'tiburon', tipo: 'tiburon', accion: 'aparecer', agarre: 'montura' },
      sonido: 'silbido',
    },
    {
      desde: SALE + 1,
      duracion: CAYENDO - SALE - 1,
      ritmo: 'acelera',
      mover: { a: { x: RAMPA + 1.7, y: Y - 5.6, z: -7 } },
    },
    { desde: SALE + 1, duracion: 40, ritmo: 'suave', volcar: 42 },

    // En picada, lo más tranquilo.
    { desde: CAYENDO, utileria: { id: 'avion', accion: 'desaparecer' } },
    { desde: CAYENDO, utileria: { id: 'nubes', tipo: 'nubes', accion: 'aparecer', en: { y: Y } } },
    { desde: CAYENDO, mover: { a: { y: Y - 0.5 } }, volcar: 20, sonido: 'viento' },
    {
      desde: CAYENDO + 1,
      duracion: 55,
      ritmo: 'suave',
      mover: { a: { x: 0.12, y: Y - 0.1 } },
      volcar: 30,
    },
    {
      desde: CAYENDO + 56,
      duracion: 56,
      ritmo: 'suave',
      mover: { a: { x: -0.05, y: Y - 0.7 } },
      volcar: 22,
    },
    {
      desde: CAYENDO + 14,
      duracion: LLEGA - CAYENDO - 22,
      linea: { texto: 'Mmmm… reksai.' },
      sonido: 'tarascon',
    },
    {
      desde: CAYENDO,
      duracion: LLEGA - CAYENDO,
      ritmo: 'suave',
      camara: {
        corte: true,
        pos: [3.5, Y + 0.7, 2.9],
        mira: [0.42, Y + 0.25, 0],
        hasta: { pos: [2.95, Y + 1.2, 3.2], mira: [0.35, Y + 0.3, 0] },
        fov: 48,
      },
    },
    { desde: CAYENDO + 58, sonido: 'viento' },

    // Llega al escenario y salta.
    { desde: LLEGA, utileria: { id: 'cielo', accion: 'desaparecer' } },
    { desde: LLEGA, utileria: { id: 'nubes', accion: 'desaparecer' } },
    { desde: LLEGA, mover: { a: { x: -4.0, y: 5.6, z: -1.5 } }, volcar: PICADA, sonido: 'silbido' },
    { desde: LLEGA + 1, duracion: SALTO - LLEGA - 1, mover: { a: SUELTA } },
    {
      desde: LLEGA,
      duracion: PISO - LLEGA,
      ritmo: 'suave',
      camara: {
        corte: true,
        pos: [-0.5, 0.4, 3.9],
        mira: [-1.8, 2.2, -0.8],
        hasta: { pos: [-0.4, 0.5, 3.8], mira: [-1.25, 1.6, -0.2] },
        fov: 56,
      },
    },
    {
      desde: SALTO,
      pose: 'caer_parado',
      utileria: { id: 'tiburon', tipo: 'tiburon', accion: 'aparecer', en: TIBURON, giro: PICADA },
    },
    {
      desde: SALTO + 1,
      duracion: 15,
      ritmo: 'acelera',
      utileria: { id: 'tiburon', accion: 'mover', en: { x: 0.6, y: -2.6, z: -1.3 }, giro: 74 },
    },
    {
      desde: SALTO + 8,
      duracion: 26,
      efectos: ['temblor'],
      impacto: {
        en: { x: -0.35, y: 0.06, z: -1.2 },
        tipo: 'tierra',
        fuerza: 1.9,
        onda: 1,
      },
      sonido: 'zambullida',
    },
    { desde: SALTO + 17, utileria: { id: 'tiburon', accion: 'desaparecer' } },
    { desde: SALTO, duracion: 14, ritmo: 'suave', volcar: 0 },
    {
      desde: SALTO,
      duracion: 12,
      ritmo: 'frena',
      // Por abajo del cielo raso de la oficina.
      mover: { a: { x: -1.5, y: 1.98, z: -0.4 } },
    },
    { desde: SALTO + 12, duracion: PISO - SALTO - 12, ritmo: 'acelera', mover: { a: { x: -1.1 } } },
    {
      desde: PISO,
      pose: 'aterrizar',
      impacto: { en: { x: -1.1, y: 0.05 }, tipo: 'polvo', fuerza: 1, onda: 0.4 },
      sonido: 'caida',
    },

    // La voltereta para atrás.
    {
      desde: PISO,
      duracion: CARA - PISO,
      ritmo: 'suave',
      camara: {
        corte: true,
        pos: [-1.45, 0.85, 4.3],
        mira: [-1.45, 1.2, 0],
        hasta: { pos: [-1.6, 0.95, 4.0], mira: [-1.7, 1.2, 0] },
        fov: 46,
      },
    },
    { desde: VOLTERETA, pose: 'bolita', sonido: 'silbido' },
    {
      desde: VOLTERETA,
      duracion: ARRIBA - VOLTERETA,
      ritmo: 'frena',
      mover: { a: { x: -1.55, y: 0.72 } },
    },
    {
      desde: ARRIBA,
      duracion: PARADO - ARRIBA,
      ritmo: 'acelera',
      mover: { a: { x: ENTRADA_X } },
    },
    { desde: VOLTERETA + 2, duracion: PARADO - VOLTERETA - 3, ritmo: 'suave', volcar: -360 },
    { desde: PARADO, volcar: 0, pose: 'aterrizar', sonido: 'caida' },
    {
      desde: PARADO,
      impacto: { en: { x: ENTRADA_X, y: 0.05 }, tipo: 'polvo', fuerza: 0.7 },
    },
    { desde: PARADO + 14, pose: 'stand' },

    // La aleta se va por atrás mientras él se acomoda los anteojos.
    {
      desde: CARA,
      duracion: FIN - CARA - 10,
      ritmo: 'suave',
      pose: 'acomodarse_anteojos',
      mirar: 'camara',
      linea: { texto: 'La típica.' },
      camara: {
        corte: true,
        pos: [-1.2, 1.35, 2.5],
        mira: [-1.72, 1.24, 0],
        hasta: { pos: [-1.35, 1.42, 2.2], mira: [-1.8, 1.32, 0] },
        fov: 46,
      },
    },
    {
      desde: CARA - 20,
      utileria: {
        id: 'aleta',
        tipo: 'aleta',
        accion: 'aparecer',
        en: { x: 1.2, z: -1.7 },
        rumbo: 180,
      },
    },
    {
      desde: CARA - 20,
      duracion: FIN - CARA + 20,
      utileria: { id: 'aleta', accion: 'mover', en: { x: -4.6, z: -1.35 } },
    },
    { desde: FIN - 8, pose: 'stand', mirar: 'adelante' },
  ],
};
