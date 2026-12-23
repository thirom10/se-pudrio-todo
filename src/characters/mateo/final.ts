/**
 * Final de Mateo (issue #43): se encoge de hombros, bosteza, chasquea los dedos y le cae una cama del
 * cielo; se tira de espaldas a dormir la siesta y baja Jesús a tocarle un tema de jazz en trompeta.
 * Ticks de 60/s. +x hacia el que está en el piso, +z hacia la puerta del frente.
 */
import { TICKS_JAZZ } from '../../audio/jazz';
import type { Guion } from '../ficha';

const BOSTEZO = 172;
const CHASQUIDO = BOSTEZO + 84;
const CAE = CHASQUIDO + 16;
const TOCA_PISO = CAE + 22;
const SE_TIRA = TOCA_PISO + 52;
const COLCHONAZO = SE_TIRA + 26;
const MANTA = COLCHONAZO + 30;
const DUERME = MANTA + 30;
const LUZ = DUERME + 84;
const PISA = LUZ + 84;
const SACA = PISA + 20;
const TOCA = SACA + 24;
const FIN = TOCA + TICKS_JAZZ * 2 + 30;
/** Centro de la cama, con la cabecera para el lado contrario al que perdió. */
const CAMA = { x: -1.6, z: -0.1 } as const;
/** Dónde quedan los pies al acostarse, a la altura del colchón. */
const ACOSTADO = { x: CAMA.x + 0.93, y: 0.54, z: CAMA.z } as const;
const JESUS = { x: -1.15, z: -1.35 } as const;
const BAJA = { ...JESUS, y: 1.65 } as const;

export const FINAL: Guion = {
  duracion: FIN,
  invitados: ['jesus'],
  // La radio se calla para que se escuche la trompeta.
  callaMusicaDesde: LUZ,
  pasos: [
    // Al ras del piso, por arriba del que perdió.
    {
      desde: 0,
      duracion: BOSTEZO,
      pose: 'gg',
      mirar: 'adelante',
      ritmo: 'suave',
      camara: {
        corte: true,
        pos: [3.4, 0.56, 1.35],
        mira: [0.8, 0.96, -0.25],
        hasta: { pos: [3.1, 0.6, 1.4], mira: [0.6, 1.02, -0.2] },
        fov: 48,
      },
      linea: { texto: 'gg ez, ahora puedo dormir la siesta en paz.' },
    },
    { desde: 0, actor: 'jesus', mover: { a: JESUS }, mirar: 'camara' },

    // Se estira y bosteza.
    {
      desde: BOSTEZO,
      duracion: CHASQUIDO - BOSTEZO,
      ritmo: 'frena',
      pose: 'bostezo',
      mirar: 'camara',
      sonido: 'bostezo',
      camara: {
        corte: true,
        pos: [0.45, 1.45, 2.3],
        mira: [0, 1.52, 0],
        hasta: { pos: [0.35, 1.5, 2.0], mira: [0, 1.56, 0] },
        fov: 44,
      },
    },
    // Chasquea los dedos y le cae la cama.
    {
      desde: CHASQUIDO,
      duracion: SE_TIRA - CHASQUIDO,
      ritmo: 'suave',
      pose: 'chasquido',
      camara: {
        corte: true,
        pos: [-0.35, 1.35, 4.05],
        mira: [-0.75, 1.15, -0.1],
        hasta: { pos: [-0.5, 1.3, 3.8], mira: [-0.85, 1.0, -0.1] },
        fov: 52,
      },
    },
    { desde: CHASQUIDO + 7, sonido: 'chasquido' },
    {
      desde: CAE,
      utileria: { id: 'cama', tipo: 'cama', accion: 'aparecer', en: { ...CAMA, y: 3.6 } },
      sonido: 'silbido',
    },
    {
      desde: CAE,
      duracion: TOCA_PISO - CAE,
      ritmo: 'acelera',
      utileria: { id: 'cama', accion: 'mover', en: { ...CAMA, y: 0 } },
    },
    {
      desde: TOCA_PISO,
      impacto: { en: { ...CAMA, y: 0.06 }, tipo: 'polvo', fuerza: 1.5, onda: 0.6 },
      sonido: 'caida',
    },
    { desde: TOCA_PISO, sonido: 'madera' },
    {
      desde: TOCA_PISO,
      duracion: 14,
      utileria: { id: 'cama', accion: 'mover', en: { ...CAMA, y: 0 }, arco: 0.13 },
    },
    { desde: TOCA_PISO + 14, duracion: 14, efectos: ['temblor'] },
    { desde: TOCA_PISO + 18, pose: 'stand', mirar: 'adelante' },

    // Se deja caer de espaldas en el colchón y rebota.
    { desde: SE_TIRA - 12, pose: 'salto_carga' },
    {
      desde: SE_TIRA,
      duracion: COLCHONAZO - SE_TIRA,
      pose: 'tirarse',
      mover: { a: { ...ACOSTADO, y: 0.95 } },
      ritmo: 'frena',
      sonido: 'silbido',
    },
    {
      desde: SE_TIRA,
      duracion: DUERME - SE_TIRA,
      ritmo: 'suave',
      camara: {
        corte: true,
        pos: [0.35, 1.5, 2.75],
        mira: [-1.15, 0.85, -0.1],
        hasta: { pos: [-0.55, 1.6, 2.45], mira: [-1.6, 0.68, -0.1] },
        fov: 50,
      },
    },
    { desde: COLCHONAZO, duracion: 7, ritmo: 'acelera', mover: { a: ACOSTADO } },
    { desde: COLCHONAZO + 7, sonido: 'resorte' },
    {
      desde: COLCHONAZO + 7,
      duracion: 8,
      ritmo: 'frena',
      mover: { a: { ...ACOSTADO, y: ACOSTADO.y + 0.13 } },
    },
    { desde: COLCHONAZO + 15, duracion: 7, ritmo: 'acelera', mover: { a: ACOSTADO } },
    { desde: COLCHONAZO + 20, pose: 'dormir' },
    // La manta cae sola.
    {
      desde: MANTA,
      utileria: { id: 'manta', tipo: 'manta', accion: 'aparecer', en: { ...CAMA, y: 1.5 } },
    },
    {
      desde: MANTA,
      duracion: 18,
      ritmo: 'suave',
      utileria: { id: 'manta', accion: 'mover', en: { ...CAMA, y: 0 } },
    },
    { desde: MANTA + 14, sonido: 'puf' },

    // Dormidísimo.
    {
      desde: DUERME,
      duracion: LUZ - DUERME,
      ritmo: 'suave',
      camara: {
        corte: true,
        pos: [-1.5, 1.75, 1.0],
        mira: [-2.3, 0.72, -0.1],
        hasta: { pos: [-1.75, 1.6, 0.8], mira: [-2.32, 0.8, -0.1] },
        fov: 44,
      },
    },
    {
      desde: DUERME + 6,
      utileria: {
        id: 'zetas',
        tipo: 'zetas',
        accion: 'aparecer',
        en: { x: -2.32, y: 0.98, z: -0.05 },
      },
      sonido: 'ronquido',
    },

    // Se abre el cielo y baja Jesús con los brazos abiertos.
    {
      desde: LUZ,
      utileria: { id: 'luz', tipo: 'luz_cielo', accion: 'aparecer', en: JESUS },
      sonido: 'coro',
    },
    { desde: LUZ, actor: 'jesus', visible: true, pose: 'bendicion', mover: { a: BAJA } },
    {
      desde: LUZ + 1,
      duracion: PISA - LUZ - 1,
      actor: 'jesus',
      ritmo: 'frena',
      mover: { a: { ...JESUS, y: 0 } },
    },
    {
      desde: LUZ,
      duracion: PISA - LUZ,
      ritmo: 'suave',
      camara: {
        corte: true,
        pos: [-0.35, 1.0, 1.85],
        mira: [-1.35, 1.75, -1.2],
        hasta: { pos: [-0.35, 1.15, 1.75], mira: [-1.35, 1.3, -1.2] },
        fov: 48,
      },
    },
    // Aterriza, un segundo de paz... y pela la trompeta.
    {
      desde: SACA,
      actor: 'jesus',
      pose: 'tocar_trompeta',
      utileria: {
        id: 'trompeta',
        tipo: 'trompeta',
        accion: 'aparecer',
        de: 'jesus',
        agarre: 'ambas',
      },
      sonido: 'campanita',
    },
    {
      desde: SACA,
      duracion: TOCA + TICKS_JAZZ - SACA,
      ritmo: 'suave',
      camara: {
        pos: [-0.35, 1.15, 1.75],
        mira: [-1.35, 1.3, -1.2],
        hasta: { pos: [-0.75, 1.25, 1.55], mira: [-1.4, 1.28, -1.2] },
        fov: 48,
      },
    },
    { desde: TOCA, sonido: 'jazz_1' },
    {
      desde: TOCA + 14,
      utileria: {
        id: 'notas',
        tipo: 'notas',
        accion: 'aparecer',
        en: { x: -1.1, y: 1.85, z: -0.75 },
      },
    },
    // Y todos juntos: el que duerme, el que toca y el que perdió.
    { desde: TOCA + TICKS_JAZZ, sonido: 'jazz_2' },
    {
      desde: TOCA + TICKS_JAZZ,
      duracion: FIN - TOCA - TICKS_JAZZ,
      ritmo: 'suave',
      camara: {
        corte: true,
        pos: [-0.1, 1.3, 3.5],
        mira: [-0.35, 0.95, -0.4],
        hasta: { pos: [0.05, 1.75, 4.2], mira: [-0.25, 0.9, -0.4] },
        fov: 50,
      },
    },
  ],
};
