/**
 * Entrada de Workill (issue #55): llega por el frente en una moto de mucha cilindrada, sin casco, con
 * un cigarro en la boca y una lata en la mano; derrapa, se baja, se toma un trago, larga un eructo que
 * hace temblar todo y avisa que ya está. Ticks de 60/s; el origen es el medio del escenario, +x hacia
 * el rival y +z hacia el frente (la puerta de la oficina o la calle).
 */
import { ENTRADA_X } from '../ficha';
import type { Guion } from '../ficha';

const PUERTA = 34;
const DERRAPA = PUERTA + 44;
const FRENA = DERRAPA + 28;
const MOTO = FRENA + 26;
const BAJA = MOTO + 62;
const TRAGO = BAJA + 26;
const AIRE = TRAGO + 78;
const ERUCTO = AIRE + 22;
const READY = ERUCTO + 96;
const FIN = READY + 82;
/** Dónde queda estacionada: atrás de él, para no tapar la pelea. */
const PARADA = { x: -1.75, z: -1.15 } as const;

export const ENTRADA: Guion = {
  duracion: FIN,
  pasos: [
    // Se escucha venir, y entra a los pedos.
    {
      desde: 0,
      camara: {
        corte: true,
        pos: [0.95, 0.62, -1.5],
        mira: [0.1, 0.95, 5.2],
        fov: 46,
      },
      sonido: 'moto_llega',
    },
    { desde: 0, visible: false, mover: { a: { x: 0.35, z: 11 } }, girar: 90, pose: 'manejar' },
    { desde: 0, utileria: { id: 'moto', tipo: 'moto', accion: 'aparecer', agarre: 'montura' } },
    { desde: 0, utileria: { id: 'pucho', tipo: 'cigarrillo', accion: 'aparecer', agarre: 'boca' } },
    { desde: 0, utileria: { id: 'lata', tipo: 'lata', accion: 'aparecer', giro: 90 } },
    { desde: PUERTA, duracion: 7, puerta: 1, sonido: 'portazo' },
    { desde: PUERTA, duracion: 22, efectos: ['temblor'] },
    {
      desde: PUERTA + 4,
      duracion: DERRAPA - PUERTA - 4,
      visible: true,
      mover: { a: { x: 0.1, z: 1.5 } },
    },
    {
      desde: PUERTA + 4,
      duracion: DERRAPA - PUERTA - 4,
      camara: {
        pos: [0.95, 0.62, -1.5],
        mira: [0, 0.95, 0],
        miraDe: 'yo',
        hasta: { pos: [1.5, 0.5, -1.25] },
        fov: 46,
      },
    },
    // Cruza la moto y frena de costado.
    { desde: DERRAPA, pose: 'derrapar', sonido: 'derrape' },
    { desde: DERRAPA, duracion: FRENA - DERRAPA, ritmo: 'frena', mover: { a: PARADA } },
    { desde: DERRAPA, duracion: FRENA - DERRAPA + 4, ritmo: 'frena', girar: -14 },
    {
      desde: DERRAPA + 3,
      utileria: {
        id: 'humo',
        tipo: 'humo_goma',
        accion: 'aparecer',
        en: { x: -0.95, y: 0.1, z: -0.2 },
      },
    },
    {
      desde: DERRAPA,
      duracion: FRENA - DERRAPA,
      ritmo: 'frena',
      camara: {
        pos: [1.5, 0.5, -1.25],
        mira: [0, 0.95, 0],
        miraDe: 'yo',
        hasta: { pos: [1.15, 0.6, 1.65] },
        fov: 46,
      },
    },

    // Quieto arriba de la moto, regulando.
    {
      desde: MOTO,
      duracion: BAJA - MOTO,
      ritmo: 'suave',
      pose: 'manejar',
      sonido: 'moto_regula',
      camara: {
        corte: true,
        pos: [0.55, 0.62, 0.5],
        mira: [-1.55, 1.12, -1.05],
        hasta: { pos: [0.25, 0.78, 0.35], mira: [-1.6, 1.25, -1.05] },
        fov: 48,
      },
    },

    // Se bajó: trago largo, con la moto atrás.
    {
      desde: BAJA,
      pose: 'lata_mostrar',
      mirar: 'camara',
      girar: 0,
      mover: { a: { x: ENTRADA_X + 0.2, z: 0.1 } },
    },
    {
      desde: BAJA,
      utileria: { id: 'moto', tipo: 'moto', accion: 'aparecer', en: PARADA, rumbo: -14 },
    },
    // Para tomar se saca el cigarro de la boca.
    { desde: BAJA, utileria: { id: 'pucho', accion: 'desaparecer' } },
    {
      desde: BAJA,
      duracion: AIRE - BAJA,
      ritmo: 'suave',
      camara: {
        corte: true,
        pos: [-0.75, 1.12, 2.75],
        mira: [-1.7, 1.18, 0],
        hasta: { pos: [-1.1, 1.3, 2.15], mira: [-1.76, 1.4, 0] },
        fov: 46,
      },
    },
    { desde: BAJA + 6, sonido: 'lata' },
    { desde: TRAGO, pose: 'lata_beber' },
    { desde: TRAGO + 14, sonido: 'glu' },
    { desde: TRAGO + 46, sonido: 'glu' },

    // Junta aire... y tiembla todo.
    {
      desde: AIRE,
      pose: 'eructo_carga',
      camara: { corte: true, pos: [-1.42, 1.38, 1.6], mira: [-1.8, 1.6, 0.05], fov: 44 },
    },
    { desde: AIRE + 4, utileria: { id: 'lata', accion: 'desaparecer' } },
    { desde: ERUCTO, pose: 'eructo', sonido: 'eructo_fuerte' },
    {
      desde: ERUCTO,
      utileria: {
        id: 'tufo',
        tipo: 'tufo',
        accion: 'aparecer',
        en: { x: -1.78, y: 1.6, z: 0.3 },
        rumbo: -132,
      },
    },
    {
      desde: ERUCTO,
      duracion: READY - ERUCTO,
      ritmo: 'frena',
      camara: {
        pos: [-1.42, 1.38, 1.6],
        mira: [-1.8, 1.6, 0.05],
        hasta: { pos: [-1.05, 1.2, 2.7], mira: [-1.75, 1.42, 0] },
        fov: 44,
      },
    },
    ...[0, 26, 52].map((t) => ({
      desde: ERUCTO + t,
      duracion: 26,
      efectos: ['temblor'] as const,
      impacto: {
        en: { x: -1.75, y: 0.06, z: 0.75 },
        tipo: 'polvo' as const,
        fuerza: 0.7,
        onda: 1.15 - t * 0.01,
      },
    })),

    // Y ya está.
    {
      desde: READY,
      pose: 'ya_tamo',
      linea: { texto: 'Ya tamo ready.' },
      mover: { a: { x: ENTRADA_X } },
      camara: {
        corte: true,
        pos: [-0.7, 1.3, 2.5],
        mira: [-1.85, 1.28, 0],
        hasta: { pos: [-0.85, 1.35, 2.3], mira: [-1.88, 1.34, 0] },
        fov: 46,
      },
      duracion: 74,
    },
    {
      desde: READY,
      utileria: { id: 'pucho', tipo: 'cigarrillo', accion: 'aparecer', agarre: 'boca' },
    },
    { desde: FIN - 8, pose: 'stand', mirar: 'adelante' },
  ],
};
