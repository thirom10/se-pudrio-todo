/**
 * X-ray de Workill (issue #55): agarra al rival de la remera, le vacía una lata de birra en la cabeza,
 * pega una pitada y le tira el cigarro de un tincazo. Con las llamas se prende otro. Ticks de 60/s;
 * +x hacia el rival; `lat` es a la derecha (+) o izquierda (-) de Workill; los pesos suman 30.
 */
import type { Guion } from '../ficha';

const AGARRE = 20;
const VUELCA = AGARRE + 26;
const CHORRO = VUELCA + 16;
const VACIA = CHORRO + 88;
const PITADA = VACIA + 14;
const HUMO = PITADA + 46;
const TIRO = HUMO + 56;
const PRENDE = TIRO + 34;
const CORRE = PRENDE + 8;
const VUELVE = CORRE + 40;
const OTRO = VUELVE + 46;
const PRENDIDO = OTRO + 34;
const CARBON = PRENDIDO + 34;
const TOSE = CARBON + 34;
const CAE = TOSE + 40;
const FIN = CAE + 70;
/** Cerca, para que la lata le quede justo arriba de la cabeza. */
const CERCA = { desde: 'rival', x: -0.68 } as const;

export const XRAY: Guion = {
  duracion: FIN,
  pasos: [
    // Lo caza de la remera, con el cigarro en la boca y la lata en la otra mano.
    { desde: 0, utileria: { id: 'pucho', tipo: 'cigarrillo', accion: 'aparecer', agarre: 'boca' } },
    { desde: 0, utileria: { id: 'lata', tipo: 'lata', accion: 'aparecer', giro: 90 } },
    { desde: 0, actor: 'rival', pose: 'mareado', mirar: { a: 'yo' } },
    {
      desde: 0,
      duracion: 14,
      mover: { a: CERCA, caminando: true },
      mirar: { a: 'rival' },
    },
    {
      desde: 0,
      duracion: VUELCA + 6,
      ritmo: 'suave',
      camara: {
        corte: true,
        de: 'rival',
        lateral: true,
        pos: [-0.5, 1.2, 3.1],
        mira: [-0.35, 1.2, 0],
        hasta: { pos: [-0.4, 1.35, 2.5], mira: [-0.32, 1.4, 0] },
        fov: 48,
      },
    },
    { desde: 14, pose: 'agarrar_remera' },
    { desde: AGARRE, sonido: 'agarre' },
    { desde: AGARRE, actor: 'rival', pose: 'de_la_remera' },
    {
      desde: AGARRE,
      duracion: 8,
      efectos: ['temblor'],
    },

    // Toda la lata en la cabeza.
    { desde: VUELCA, pose: 'volcar_lata', sonido: 'lata' },
    { desde: VUELCA + 4, duracion: 18, utileria: { id: 'lata', accion: 'ajustar', giro: 290 } },
    {
      desde: CHORRO,
      duracion: VACIA - CHORRO,
      ritmo: 'suave',
      camara: {
        corte: true,
        de: 'rival',
        lateral: true,
        // Por arriba del hombro izquierdo de Workill: así se le ve la cara al otro.
        pos: [-1.5, 1.98, -1.25],
        mira: [-0.18, 1.74, 0],
        hasta: { pos: [-1.32, 1.92, -1.14], mira: [-0.16, 1.7, 0] },
        fov: 44,
      },
    },
    {
      desde: CHORRO,
      utileria: {
        id: 'chorro',
        tipo: 'chorro_lata',
        accion: 'aparecer',
        de: 'rival',
        agarre: 'cabeza',
      },
      sonido: 'chorro',
    },
    {
      desde: CHORRO + 6,
      utileria: {
        id: 'espuma',
        tipo: 'espuma',
        accion: 'aparecer',
        de: 'rival',
        agarre: 'cabeza',
      },
    },
    { desde: VACIA - 10, utileria: { id: 'chorro', accion: 'desaparecer' } },

    // Da un paso atrás, pega una pitada y le larga el humo en la cara.
    { desde: VACIA, actor: 'rival', pose: 'empapado' },
    { desde: VACIA, utileria: { id: 'lata', accion: 'desaparecer' }, sonido: 'lata_cae' },
    { desde: VACIA, mover: { a: { desde: 'rival', x: -1.35 } }, pose: 'pitada' },
    {
      desde: VACIA,
      duracion: TIRO - VACIA,
      ritmo: 'suave',
      camara: {
        corte: true,
        de: 'yo',
        lateral: true,
        pos: [1.02, 1.55, -0.8],
        mira: [0.05, 1.62, 0],
        hasta: { pos: [0.86, 1.6, -0.64], mira: [0.08, 1.67, 0] },
        fov: 40,
      },
    },
    { desde: PITADA, sonido: 'pitada' },
    { desde: HUMO, utileria: { id: 'pucho', accion: 'mano', agarre: 'derecha' }, pose: 'exhalar' },
    {
      desde: HUMO,
      duracion: TIRO - HUMO,
      linea: { texto: 'Chupame el pingo.' },
      utileria: {
        id: 'humo',
        tipo: 'bocanada',
        accion: 'aparecer',
        en: { desde: 'yo', x: 0.2, y: 1.72 },
      },
      sonido: 'exhalar',
    },

    // El tincazo, con la cámara atrás del cigarro.
    { desde: TIRO - 6, pose: 'tincazo' },
    { desde: TIRO, utileria: { id: 'humo', accion: 'desaparecer' } },
    {
      desde: TIRO,
      duracion: PRENDE - TIRO,
      sonido: 'silbido',
      efectos: ['camara_lenta'],
      utileria: {
        id: 'pucho',
        accion: 'mover',
        salida: { desde: 'yo', x: 0.62, y: 1.5 },
        en: { desde: 'rival', x: -0.18, y: 1.18 },
        arco: 0.16,
        giro: 1480,
      },
      camara: {
        corte: true,
        objeto: 'pucho',
        lateral: true,
        pos: [-0.34, 0.14, 0.42],
        mira: [0.12, 0, 0],
        fov: 46,
      },
    },

    // Y se prende todo.
    { desde: PRENDE, utileria: { id: 'pucho', accion: 'desaparecer' } },
    { desde: PRENDE, utileria: { id: 'espuma', accion: 'desaparecer' } },
    {
      desde: PRENDE,
      utileria: {
        id: 'fuego',
        tipo: 'fuego',
        accion: 'aparecer',
        de: 'rival',
        agarre: 'montura',
      },
      sonido: 'fuego',
    },
    {
      desde: PRENDE,
      duracion: 30,
      golpe: { peso: 13, hueso: 'ninguno', rayos: 42 },
      efectos: ['flash', 'temblor'],
      impacto: { en: { desde: 'rival', y: 1.1 }, fuerza: 1.9, onda: 0.8 },
    },
    { desde: PRENDE, actor: 'rival', pose: 'quemandose', sonido: 'grito' },
    { desde: PRENDE, pose: 'stand' },
    { desde: PRENDE + 10, actor: 'rival', duracion: 90, tizne: 1 },
    {
      desde: PRENDE,
      duracion: OTRO - PRENDE,
      ritmo: 'suave',
      camara: {
        corte: true,
        de: 'yo',
        lateral: true,
        pos: [0.75, 1.0, 4.2],
        mira: [1.4, 1.05, 0],
        hasta: { pos: [1.1, 0.9, 3.5], mira: [1.45, 1.05, 0] },
        fov: 50,
      },
    },
    {
      desde: CORRE,
      actor: 'rival',
      duracion: VUELVE - CORRE,
      ritmo: 'suave',
      mover: { a: { desde: 'rival', x: 0.95, lat: -0.55 } },
      mirar: 'adelante',
    },
    {
      desde: VUELVE,
      actor: 'rival',
      duracion: OTRO - VUELVE,
      ritmo: 'suave',
      mover: { a: { desde: 'rival', x: -1.05, lat: 0.55 } },
      mirar: 'atras',
    },
    {
      desde: VUELVE - 4,
      duracion: 26,
      golpe: { peso: 7, hueso: 'costillas', rayos: 34 },
      efectos: ['temblor'],
      sonido: 'grito',
    },

    // Ya que está, se prende otro.
    {
      desde: OTRO,
      utileria: { id: 'otro', tipo: 'cigarrillo_apagado', accion: 'aparecer', agarre: 'boca' },
    },
    {
      desde: OTRO,
      duracion: CARBON - OTRO,
      ritmo: 'suave',
      pose: 'pedir_fuego',
      mover: { a: { desde: 'rival', x: -0.82 } },
      camara: {
        corte: true,
        de: 'rival',
        lateral: true,
        pos: [-0.62, 1.42, 1.85],
        mira: [-0.38, 1.4, 0],
        hasta: { pos: [-0.68, 1.45, 1.55], mira: [-0.44, 1.44, 0] },
        fov: 46,
      },
    },
    { desde: OTRO, sonido: 'fuego' },
    { desde: PRENDIDO, utileria: { id: 'otro', accion: 'desaparecer' } },
    {
      desde: PRENDIDO,
      utileria: { id: 'pucho2', tipo: 'cigarrillo', accion: 'aparecer', agarre: 'boca' },
      sonido: 'pitada',
    },

    // Quedó hecho carbón: tose una nubecita y se cae duro.
    { desde: CARBON, utileria: { id: 'fuego', accion: 'desaparecer' } },
    { desde: CARBON, actor: 'rival', pose: 'carbon', tizne: 1, sonido: 'puf' },
    {
      desde: CARBON,
      utileria: {
        id: 'humareda',
        tipo: 'humareda',
        accion: 'aparecer',
        en: { desde: 'rival', y: 1.5 },
      },
    },
    { desde: CARBON, mover: { a: { desde: 'rival', x: -1.25 } }, pose: 'exhalar' },
    {
      desde: CARBON,
      duracion: CAE - 12 - CARBON,
      ritmo: 'suave',
      camara: {
        corte: true,
        de: 'rival',
        lateral: true,
        pos: [-1.05, 1.45, 1.5],
        mira: [0.02, 1.52, 0],
        hasta: { pos: [-0.92, 1.52, 1.25], mira: [0.02, 1.58, 0] },
        fov: 44,
      },
    },
    {
      desde: CAE - 12,
      duracion: FIN - CAE + 12,
      ritmo: 'suave',
      camara: {
        corte: true,
        de: 'rival',
        lateral: true,
        pos: [-0.5, 1.0, 3.5],
        mira: [0.05, 0.95, 0],
        hasta: { pos: [-0.35, 0.95, 3.7], mira: [0.1, 0.8, 0] },
        fov: 48,
      },
    },
    { desde: TOSE, actor: 'rival', pose: 'toser', sonido: 'toser' },
    {
      desde: TOSE,
      utileria: {
        id: 'tos',
        tipo: 'bocanada',
        accion: 'aparecer',
        en: { desde: 'rival', x: -0.2, y: 1.7 },
        rumbo: 180,
      },
    },
    { desde: CAE - 10, actor: 'rival', pose: 'ko_seco' },
    { desde: CAE - 10, utileria: { id: 'humareda', accion: 'desaparecer' } },
    {
      desde: CAE,
      duracion: 26,
      golpe: { peso: 10, hueso: 'craneo', rayos: 34 },
      efectos: ['flash', 'temblor'],
      impacto: { en: { desde: 'rival', x: 1.0, y: 0.08 }, tipo: 'polvo', fuerza: 1.6, onda: 0.9 },
      sonido: 'caida',
    },
    {
      desde: CAE + 8,
      utileria: {
        id: 'humareda',
        tipo: 'humareda',
        accion: 'aparecer',
        en: { desde: 'rival', x: 1.0, y: 0.3 },
      },
    },
    { desde: FIN - 20, duracion: 20, efectos: ['fundido'] },
  ],
};
