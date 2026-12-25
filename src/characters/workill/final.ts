/**
 * Final de Workill (issue #55): se prende un pucho, larga el humo y se le ríe al que quedó en el piso.
 * Ticks de 60/s. +x hacia el que está en el piso, +z hacia el frente.
 */
import type { Guion } from '../ficha';

const PUCHO = 44;
const PRENDE = PUCHO + 14;
const LLAMA = PRENDE + 36;
const PITA = LLAMA + 34;
const EXHALA = PITA + 46;
const RISA = EXHALA + 66;
const FRASE = RISA + 104;
const CARCAJADA = FRASE + 78;
const FIN = CARCAJADA + 170;

export const FINAL: Guion = {
  duracion: FIN,
  pasos: [
    {
      desde: 0,
      utileria: {
        id: 'moto',
        tipo: 'moto',
        accion: 'aparecer',
        en: { x: -1.35, z: -1.25 },
        rumbo: -20,
      },
    },
    // Se palpa los bolsillos hasta que aparece.
    {
      desde: 0,
      duracion: PRENDE,
      pose: 'palpar',
      mirar: 'camara',
      ritmo: 'suave',
      camara: {
        corte: true,
        pos: [0.7, 1.1, 3.0],
        mira: [0.05, 1.15, 0],
        hasta: { pos: [0.45, 1.25, 2.5], mira: [0, 1.3, 0] },
        fov: 46,
      },
    },
    {
      desde: PUCHO,
      utileria: { id: 'apagado', tipo: 'cigarrillo_apagado', accion: 'aparecer', agarre: 'boca' },
      sonido: 'agarre',
    },

    // Bien de cerca: la llamita y la primera pitada.
    {
      desde: PRENDE,
      duracion: EXHALA - PRENDE,
      ritmo: 'suave',
      pose: 'prender',
      camara: {
        corte: true,
        pos: [0.42, 1.5, 1.42],
        mira: [0, 1.6, 0.08],
        hasta: { pos: [0.28, 1.58, 1.18], mira: [0, 1.66, 0.08] },
        fov: 40,
      },
    },
    {
      desde: PRENDE + 6,
      utileria: { id: 'fuego', tipo: 'encendedor', accion: 'aparecer', giro: 90 },
      sonido: 'encendedor',
    },
    { desde: LLAMA, utileria: { id: 'apagado', accion: 'desaparecer' } },
    {
      desde: LLAMA,
      utileria: { id: 'pucho', tipo: 'cigarrillo', accion: 'aparecer', agarre: 'boca' },
      sonido: 'pitada',
    },
    { desde: LLAMA + 16, utileria: { id: 'fuego', accion: 'desaparecer' } },
    { desde: PITA, pose: 'pitada', sonido: 'pitada' },

    // Larga todo el humo para la cámara.
    {
      desde: EXHALA,
      utileria: { id: 'pucho', accion: 'mano', agarre: 'derecha' },
      pose: 'exhalar',
    },
    {
      desde: EXHALA + 4,
      utileria: {
        id: 'humo',
        tipo: 'bocanada',
        accion: 'aparecer',
        en: { x: 0, y: 1.72, z: 0.2 },
        rumbo: -52,
      },
      sonido: 'exhalar',
    },
    {
      desde: EXHALA,
      duracion: RISA - EXHALA,
      ritmo: 'suave',
      camara: {
        corte: true,
        pos: [-0.7, 1.35, 2.1],
        mira: [0.02, 1.5, 0],
        hasta: { pos: [-0.85, 1.35, 2.35], mira: [0.05, 1.48, 0] },
        fov: 44,
      },
    },

    // Mira al del piso y se le ríe.
    {
      desde: RISA,
      duracion: FRASE - RISA,
      ritmo: 'suave',
      pose: 'risa_senalar',
      mirar: 'adelante',
      sonido: 'risa',
      camara: {
        corte: true,
        pos: [3.3, 0.55, 1.45],
        mira: [0.8, 0.98, -0.25],
        hasta: { pos: [3.0, 0.6, 1.5], mira: [0.6, 1.04, -0.2] },
        fov: 48,
      },
    },
    { desde: RISA + 2, utileria: { id: 'pucho', accion: 'mano', agarre: 'boca' } },
    { desde: RISA + 88, sonido: 'risa' },
    {
      desde: FRASE,
      duracion: CARCAJADA - FRASE,
      ritmo: 'suave',
      pose: 'point',
      linea: { texto: 'Chupame el pingo.' },
      camara: {
        corte: true,
        pos: [1.45, 1.5, 1.35],
        mira: [0.1, 1.55, 0],
        hasta: { pos: [1.25, 1.55, 1.2], mira: [0.1, 1.58, 0] },
        fov: 44,
      },
    },

    // La carcajada, y la cámara se aleja con la moto y el que perdió.
    { desde: CARCAJADA, pose: 'risa', mirar: 'camara', sonido: 'risa' },
    { desde: CARCAJADA + 84, sonido: 'risa' },
    {
      desde: CARCAJADA,
      duracion: FIN - CARCAJADA,
      ritmo: 'suave',
      camara: {
        corte: true,
        pos: [-0.35, 1.05, 2.5],
        mira: [0, 1.25, 0],
        hasta: { pos: [-0.2, 1.5, 4.4], mira: [0.15, 0.95, -0.2] },
        fov: 48,
      },
    },
  ],
};
