/**
 * Final de Mariano (issue #59): se sacude las manos, festeja moviéndolas para todos lados, le dice al
 * otro que le faltó polenta y se queda tomando un mate al lado. Ticks de 60/s. +x hacia el que está en
 * el piso, +z hacia el frente.
 */
import type { Guion } from '../ficha';

const FESTEJO = 58;
const MOLINETE = FESTEJO + 96;
const ARRIBA = MOLINETE + 84;
const FRASE = ARRIBA + 80;
const MATE = FRASE + 112;
const SORBO = MATE + 26;
const FIN = SORBO + 190;

export const FINAL: Guion = {
  duracion: FIN,
  pasos: [
    {
      desde: 0,
      utileria: {
        id: 'moto',
        tipo: 'moto_mariano',
        accion: 'aparecer',
        en: { x: -1.5, z: -1.2 },
        rumbo: -24,
      },
    },
    // Trabajo terminado: se sacude las manos.
    {
      desde: 0,
      duracion: FESTEJO,
      pose: 'sacudirse',
      mirar: 'camara',
      sonido: 'sacudirse',
      ritmo: 'suave',
      camara: {
        corte: true,
        pos: [0.75, 1.2, 3.1],
        mira: [0.05, 1.28, 0],
        hasta: { pos: [0.5, 1.35, 2.5], mira: [0.02, 1.44, 0] },
        fov: 46,
      },
    },

    // Y festeja moviendo las manos.
    {
      desde: FESTEJO,
      duracion: MOLINETE - FESTEJO,
      pose: 'festejo_manos',
      sonido: 'cumbia',
      ritmo: 'suave',
      camara: {
        corte: true,
        pos: [-0.95, 0.75, 3.2],
        mira: [0.05, 1.18, 0],
        hasta: { pos: [0.2, 0.85, 3.0], mira: [0.05, 1.18, 0] },
        fov: 48,
      },
    },
    {
      desde: MOLINETE,
      duracion: ARRIBA - MOLINETE,
      pose: 'festejo_molinete',
      sonido: 'cumbia',
      ritmo: 'suave',
      camara: {
        corte: true,
        pos: [0.62, 1.4, 2.2],
        mira: [0, 1.46, 0],
        hasta: { pos: [0.2, 1.45, 2.05], mira: [0, 1.48, 0] },
        fov: 46,
      },
    },
    {
      desde: ARRIBA,
      duracion: FRASE - ARRIBA,
      pose: 'festejo_arriba',
      sonido: 'cumbia',
      ritmo: 'suave',
      camara: {
        corte: true,
        pos: [1.5, 0.5, 2.9],
        mira: [0.3, 1.05, -0.1],
        hasta: { pos: [1.1, 0.6, 3.2], mira: [0.3, 1.1, -0.1] },
        fov: 50,
      },
    },

    // La frase, bien de cerca y con la mano.
    {
      desde: FRASE,
      duracion: MATE - FRASE,
      pose: 'montoncito',
      mirar: 'adelante',
      ritmo: 'suave',
      linea: { texto: 'Te faltó polenta, querido.' },
      camara: {
        corte: true,
        pos: [1.85, 1.3, 1.35],
        mira: [0.12, 1.5, 0],
        hasta: { pos: [1.6, 1.38, 1.2], mira: [0.12, 1.54, 0] },
        fov: 46,
      },
    },

    // Y a otra cosa: un mate.
    {
      desde: MATE,
      pose: 'ofrecer_mate',
      mirar: 'camara',
      utileria: { id: 'mate', tipo: 'mate', accion: 'aparecer', cuelga: true },
    },
    { desde: SORBO, pose: 'mate_tomar' },
    { desde: SORBO + 16, sonido: 'sorbo' },
    { desde: SORBO + 96, pose: 'mate_suspiro', sonido: 'exhalar' },
    { desde: SORBO + 128, pose: 'mate_tomar' },
    { desde: SORBO + 144, sonido: 'sorbo' },
    {
      desde: MATE,
      duracion: FIN - MATE,
      ritmo: 'suave',
      camara: {
        corte: true,
        pos: [-0.35, 1.3, 2.3],
        mira: [0, 1.48, 0],
        hasta: { pos: [0.15, 1.45, 4.3], mira: [0.1, 0.95, -0.2] },
        fov: 48,
      },
    },
  ],
};
