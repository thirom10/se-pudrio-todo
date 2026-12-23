/**
 * Final de Thiago (issue #31, S16): señala al que perdió, destapa una botella de cerveza, se la toma
 * (visto desde arriba), la revienta contra el piso con la cámara cayendo con ella y se va por la
 * puerta, visto desde su espalda. Ticks de 60/s. La escena se arma en el medio de la oficina: +x
 * hacia el que está en el piso, +z hacia la puerta del frente.
 */
import type { Guion } from '../ficha';

const BOTELLA = 140;
const TAPA = BOTELLA + 34;
const TRAGO = TAPA + 34;
const BRINDIS = TRAGO + 126;
const CARGA = BRINDIS + 118;
const TIRO = CARGA + 34;
const ROMPE = TIRO + 15;
const SALE = ROMPE + 58;
const FIN = SALE + 300;
const AFUERA = 6.4;
/** Dónde revienta la botella: adelante, corrida del camino a la puerta. */
const PISO = { x: 0.68, z: 0.82 } as const;

export const FINAL: Guion = {
  duracion: FIN,
  pasos: [
    // Al ras del piso, por arriba del que perdió.
    {
      desde: 0,
      duracion: BOTELLA,
      pose: 'senalar',
      mirar: 'adelante',
      ritmo: 'suave',
      camara: {
        corte: true,
        pos: [3.4, 0.56, 1.35],
        mira: [0.8, 0.96, -0.25],
        hasta: { pos: [3.1, 0.6, 1.4], mira: [0.6, 1.02, -0.2] },
        fov: 48,
      },
      linea: { texto: '¡Tomá, para que dejes de joder, asmático!' },
    },

    // La botella bien agarrada, y vuela la tapita.
    {
      desde: BOTELLA,
      duracion: TRAGO - BOTELLA,
      ritmo: 'frena',
      pose: 'botella_mostrar',
      mirar: 'camara',
      camara: {
        corte: true,
        pos: [-0.66, 1.5, 1.72],
        mira: [-0.09, 1.46, 0.36],
        hasta: { pos: [-0.52, 1.5, 1.42] },
        fov: 36,
      },
    },
    {
      desde: BOTELLA,
      utileria: { id: 'botella', tipo: 'botella', accion: 'aparecer', de: 'yo', giro: 90 },
      sonido: 'agarre',
    },
    { desde: TAPA - 12, pose: 'botella_destapar' },
    { desde: TAPA, sonido: 'chapita' },
    {
      desde: TAPA,
      utileria: {
        id: 'tapita',
        tipo: 'tapita',
        accion: 'aparecer',
        en: { x: -0.1, y: 1.6, z: 0.46 },
      },
    },
    {
      desde: TAPA,
      duracion: 30,
      utileria: {
        id: 'tapita',
        accion: 'mover',
        en: { x: 0.55, y: 0.02, z: 1.0 },
        arco: 0.75,
        giro: 900,
      },
    },
    { desde: TAPA + 6, pose: 'botella_mostrar' },

    // Se la toma, mirando de arriba hacia abajo.
    {
      desde: TRAGO,
      duracion: BRINDIS - TRAGO,
      ritmo: 'suave',
      pose: 'botella_beber',
      camara: {
        corte: true,
        pos: [0.62, 3.3, 0.95],
        mira: [-0.06, 1.72, 0.06],
        hasta: { pos: [0.12, 2.95, 0.62], mira: [-0.05, 1.78, 0.05] },
        fov: 40,
      },
    },
    { desde: TRAGO + 18, sonido: 'glu' },
    { desde: TRAGO + 70, sonido: 'glu' },

    // Ahhh.
    {
      desde: BRINDIS,
      duracion: CARGA - BRINDIS,
      ritmo: 'suave',
      pose: 'botella_brindis',
      camara: {
        corte: true,
        pos: [-1.25, 1.2, 2.7],
        mira: [0.32, 1.36, 0],
        hasta: { pos: [-1.1, 1.25, 2.5], mira: [0.28, 1.42, 0] },
        fov: 45,
      },
      linea: { texto: '¡Ahhh! Ahora voy por unas trans.' },
    },

    // La revolea contra el piso y la cámara cae con la botella.
    {
      desde: CARGA,
      duracion: 34,
      ritmo: 'suave',
      pose: 'botella_carga',
      camara: {
        corte: true,
        pos: [-2.5, 1.0, 1.15],
        mira: [0.2, 1.38, -0.05],
        hasta: { pos: [-2.15, 1.1, 1.1], mira: [0.1, 1.5, 0] },
        fov: 46,
      },
    },
    { desde: TIRO - 4, pose: 'botella_tiro', sonido: 'silbido' },
    {
      desde: TIRO,
      duracion: ROMPE - TIRO,
      ritmo: 'acelera',
      utileria: {
        id: 'botella',
        accion: 'mover',
        salida: { x: -0.36, y: 1.62, z: 0.85 },
        en: { ...PISO, y: 0.07 },
        giro: 250,
      },
    },
    {
      desde: TIRO,
      camara: {
        corte: true,
        objeto: 'botella',
        pos: [0.12, 0.78, 0.92],
        mira: [-0.02, -0.1, -0.05],
        fov: 48,
      },
    },
    { desde: TIRO, duracion: 26, efectos: ['camara_lenta'] },
    {
      desde: ROMPE,
      utileria: { id: 'botella', accion: 'romper', en: { ...PISO, y: 0.06 } },
      sonido: 'botellazo',
    },
    {
      desde: ROMPE,
      duracion: 16,
      impacto: { en: { ...PISO, y: 0.2 }, fuerza: 0.55 },
      efectos: ['temblor'],
    },
    { desde: ROMPE + 34, pose: 'stand' },

    // Y se va, visto desde su espalda.
    {
      desde: SALE,
      duracion: 236,
      ritmo: 'suave',
      camara: {
        corte: true,
        pos: [0.5, 1.5, -2.35],
        mira: [0.08, 1.2, 2.4],
        hasta: { pos: [1.25, 0.52, -1.95], mira: [0.5, 0.95, 4.5] },
        fov: 46,
      },
    },
    { desde: SALE + 6, duracion: 264, pose: 'paseo', mover: { a: { x: 0, z: AFUERA } } },
    { desde: SALE + 70, duracion: 44, ritmo: 'suave', puerta: 1, sonido: 'puerta' },
    { desde: SALE + 252, duracion: 26, ritmo: 'acelera', puerta: 0 },
    { desde: SALE + 276, puerta: 0, sonido: 'portazo' },
    { desde: SALE + 270, pose: 'stand' },
  ],
};
