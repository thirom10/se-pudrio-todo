/**
 * X-ray de Thiago (issue #30, S8): gancho de derecha y de izquierda vistos desde su espalda, el
 * barril tomado desde abajo y el barrilazo de arriba hacia abajo, parado encima del otro. Ticks de 60/s; +x hacia el
 * rival; `lat` es a la derecha (+) o izquierda (-) de Thiago; los pesos suman 30.
 */
import type { Guion } from '../ficha';

const GANCHO_1 = 48;
const VUELVE = GANCHO_1 + 74;
const GANCHO_2 = VUELVE + 54;
const TRAGO = GANCHO_2 + 66;
/** Se le para encima con el barril en alto, lo baja con todo y pega. */
const ENCIMA = TRAGO + 132;
const BAJA = ENCIMA + 44;
const BARRILAZO = BAJA + 12;
const RESTOS = BARRILAZO + 78;
/** La cabeza del que está en el piso, medida desde sus pies. */
const CABEZA = { desde: 'rival', x: 1.46, lat: 0.78 } as const;

export const XRAY: Guion = {
  duracion: RESTOS + 62,
  pasos: [
    // Gancho de derecha: lo manda de costado hasta que casi se cae.
    {
      desde: 0,
      duracion: GANCHO_1,
      ritmo: 'suave',
      camara: {
        corte: true,
        de: 'yo',
        lateral: true,
        pos: [-1.75, 2.5, -1.25],
        mira: [0.75, 1.5, 0],
        hasta: { pos: [-1.45, 2.35, -1.15], mira: [0.75, 1.48, 0] },
      },
    },
    {
      desde: 0,
      duracion: 16,
      mover: { a: { x: -0.86, desde: 'rival' }, caminando: true },
      // Mira al rival aunque ya estén pegados y el pasito sea para atrás.
      mirar: { a: 'rival' },
    },
    { desde: 0, actor: 'rival', pose: 'mareado', mirar: { a: 'yo' } },
    { desde: 17, pose: 'gancho_der_carga' },
    { desde: GANCHO_1 - 5, pose: 'gancho_der', sonido: 'silbido' },
    {
      desde: GANCHO_1,
      duracion: 24,
      golpe: { peso: 8, hueso: 'craneo', rayos: 30 },
      efectos: ['flash', 'camara_lenta', 'temblor'],
      impacto: { en: { desde: 'rival', x: -0.08, y: 1.6, lat: 0.12 }, fuerza: 1.6, onda: 0.95 },
      sonido: 'gancho',
    },
    { desde: GANCHO_1, actor: 'rival', pose: 'volteado_der', sonido: 'estruendo' },
    {
      desde: GANCHO_1 + 2,
      duracion: 52,
      ritmo: 'frena',
      actor: 'rival',
      mover: { a: { desde: 'rival', x: 0.12, lat: -1.15 } },
    },
    {
      desde: GANCHO_1 + 2,
      duracion: 52,
      ritmo: 'suave',
      camara: {
        de: 'yo',
        lateral: true,
        pos: [-1.45, 2.35, -1.15],
        mira: [0.75, 1.48, 0],
        hasta: { pos: [-1.75, 2.15, -0.9], mira: [0.75, 0.95, -1.05] },
      },
    },
    { desde: GANCHO_1 + 20, actor: 'rival', pose: 'tambaleo', sonido: 'silbido' },
    { desde: GANCHO_1 + 36, actor: 'rival', pose: 'casi_cae' },
    {
      desde: GANCHO_1 + 46,
      impacto: { en: { desde: 'rival', x: 0, y: 0.04, lat: -0.75 }, tipo: 'polvo', fuerza: 0.5 },
      sonido: 'agarre',
    },
    { desde: GANCHO_1 + 44, duracion: 26, pose: 'gancho_izq_carga', ritmo: 'suave', girar: 34 },

    // Se repone... y ahí viene el de izquierda.
    { desde: VUELVE, actor: 'rival', pose: 'reponerse' },
    {
      desde: VUELVE + 4,
      duracion: 34,
      ritmo: 'suave',
      actor: 'rival',
      mover: { a: { desde: 'rival', lat: 0.95 } },
    },
    { desde: VUELVE + 26, actor: 'rival', pose: 'mareado' },
    {
      desde: VUELVE,
      duracion: GANCHO_2 - VUELVE - 4,
      ritmo: 'suave',
      camara: {
        de: 'yo',
        lateral: true,
        pos: [-1.75, 2.15, -0.9],
        mira: [0.75, 0.95, -1.05],
        hasta: { pos: [-1.35, 2.35, 1.25], mira: [0.85, 1.3, 0] },
      },
    },
    { desde: VUELVE + 12, duracion: 30, ritmo: 'suave', girar: 8 },
    { desde: GANCHO_2 - 5, pose: 'gancho_izq', sonido: 'silbido' },
    {
      desde: GANCHO_2,
      duracion: 26,
      golpe: { peso: 8, hueso: 'craneo', rayos: 32 },
      efectos: ['flash', 'camara_lenta', 'temblor'],
      impacto: { en: { desde: 'rival', x: -0.08, y: 1.6, lat: -0.12 }, fuerza: 1.8, onda: 1.15 },
      sonido: 'gancho',
    },
    { desde: GANCHO_2, actor: 'rival', pose: 'volteado_izq', sonido: 'estruendo' },
    {
      desde: GANCHO_2 + 2,
      duracion: 46,
      ritmo: 'frena',
      actor: 'rival',
      girar: -28,
      mover: { a: { desde: 'rival', x: 0.5, lat: 0.85 } },
    },
    {
      desde: GANCHO_2 + 2,
      duracion: 50,
      ritmo: 'suave',
      camara: {
        de: 'yo',
        lateral: true,
        pos: [-1.35, 2.35, 1.25],
        mira: [0.85, 1.3, 0],
        hasta: { pos: [-1.5, 2.2, 0.95], mira: [1.35, 0.5, 0.65] },
      },
    },
    { desde: GANCHO_2 + 20, actor: 'rival', pose: 'cayendo' },
    { desde: GANCHO_2 + 28, actor: 'rival', pose: 'ko_seco' },
    {
      desde: GANCHO_2 + 42,
      impacto: { en: { desde: 'rival', x: 0.8, y: 0.05 }, tipo: 'polvo', fuerza: 1.3 },
      efectos: ['temblor'],
      sonido: 'caida',
    },
    { desde: GANCHO_2 + 34, duracion: 20, girar: 0, pose: 'stand' },

    // Se baja el barril entero, con la cámara mirando para arriba.
    {
      desde: TRAGO,
      duracion: 60,
      ritmo: 'suave',
      pose: 'cargar_barril',
      mover: { a: { desde: 'rival', x: -2.5, lat: -0.2 } },
      camara: {
        corte: true,
        de: 'yo',
        lateral: true,
        pos: [1.95, 0.4, 1.05],
        mira: [0.1, 1.15, 0],
        hasta: { pos: [1.55, 0.62, 0.95], mira: [0.12, 1.84, 0] },
        fov: 50,
      },
    },
    {
      desde: TRAGO,
      utileria: {
        id: 'barril',
        tipo: 'barril',
        accion: 'aparecer',
        de: 'yo',
        agarre: 'ambas',
        giro: 12,
      },
      sonido: 'puf',
    },
    { desde: TRAGO + 16, pose: 'alzar_barril', sonido: 'agarre' },
    {
      desde: TRAGO + 16,
      duracion: 22,
      ritmo: 'suave',
      utileria: { id: 'barril', accion: 'ajustar', giro: 0 },
    },
    { desde: TRAGO + 42, pose: 'tomar_barril' },
    {
      desde: TRAGO + 42,
      duracion: 16,
      ritmo: 'suave',
      utileria: { id: 'barril', accion: 'ajustar', giro: -118 },
    },
    {
      desde: TRAGO + 56,
      utileria: {
        id: 'chorro',
        tipo: 'gotas_cerveza',
        accion: 'aparecer',
        en: { desde: 'yo', x: 0.09, y: 1.93 },
      },
      sonido: 'glu',
    },
    {
      desde: TRAGO + 60,
      duracion: 62,
      camara: {
        de: 'yo',
        lateral: true,
        pos: [1.55, 0.62, 0.95],
        mira: [0.12, 1.84, 0],
        hasta: { pos: [1.3, 0.66, 0.45], mira: [0.1, 1.9, 0], fov: 44 },
        fov: 50,
      },
    },
    { desde: TRAGO + 84, sonido: 'glu' },
    { desde: TRAGO + 116, utileria: { id: 'chorro', accion: 'desaparecer' } },
    { desde: TRAGO + 116, pose: 'jadear', sonido: 'eructo' },
    {
      desde: TRAGO + 116,
      duracion: 10,
      ritmo: 'suave',
      utileria: { id: 'barril', accion: 'ajustar', giro: 0 },
    },

    // Se le para encima, visto desde el piso al lado de la cabeza del otro.
    {
      desde: ENCIMA,
      duracion: 44,
      ritmo: 'suave',
      pose: 'alzar_barril',
      camara: {
        corte: true,
        de: 'rival',
        lateral: true,
        pos: [2.45, 0.2, 1.02],
        mira: [0.75, 1.35, 0.4],
        hasta: { pos: [2.3, 0.16, 0.98], mira: [0.75, 1.5, 0.4] },
        fov: 58,
      },
    },
    { desde: ENCIMA, mover: { a: { desde: 'rival', x: 0.66, lat: 0.35 } } },
    { desde: ENCIMA, girar: -28 },
    { desde: ENCIMA + 10, pose: 'martillo_carga', sonido: 'silbido' },
    {
      desde: ENCIMA + 10,
      duracion: 26,
      ritmo: 'suave',
      utileria: { id: 'barril', accion: 'ajustar', giro: -10 },
    },
    // De costado, un instante quieto con el barril arriba de todo...
    {
      desde: BAJA - 10,
      camara: {
        corte: true,
        de: 'rival',
        lateral: true,
        pos: [2.0, 1.75, -1.75],
        mira: [0.95, 1.7, 0.5],
        fov: 58,
      },
    },
    // ...y de arriba hacia abajo, con la cámara bajando con el barril.
    {
      desde: BAJA,
      duracion: BARRILAZO - BAJA,
      ritmo: 'acelera',
      pose: 'martillo',
      utileria: { id: 'barril', accion: 'ajustar', giro: 20 },
      sonido: 'silbido',
    },
    {
      desde: BAJA,
      duracion: BARRILAZO - BAJA,
      ritmo: 'suave',
      camara: {
        de: 'rival',
        lateral: true,
        pos: [2.0, 1.75, -1.75],
        mira: [0.95, 1.7, 0.5],
        hasta: { pos: [1.95, 0.8, -1.5], mira: [1.2, 0.75, 0.64] },
        fov: 58,
      },
    },
    {
      desde: BARRILAZO,
      duracion: 34,
      actor: 'rival',
      pose: 'ko_sacudido',
      golpe: { a: 'rival', peso: 14, hueso: 'craneo', rayos: 40 },
      efectos: ['flash', 'camara_lenta', 'temblor'],
      sonido: 'barrilazo',
    },
    {
      desde: BARRILAZO,
      utileria: { id: 'barril', accion: 'romper', en: { ...CABEZA, y: 0.5 } },
      sonido: 'estruendo',
    },
    { desde: BARRILAZO, impacto: { en: { ...CABEZA, y: 0.4 }, fuerza: 2, onda: 1.6 } },
    { desde: BARRILAZO + 26, actor: 'rival', pose: 'ko' },
    // La onda cruza toda la oficina.
    {
      desde: BARRILAZO + 9,
      duracion: 69,
      ritmo: 'frena',
      camara: {
        corte: true,
        de: 'rival',
        lateral: true,
        pos: [1.2, 0.45, -2.6],
        mira: [1.1, 1.0, 0.5],
        hasta: { pos: [1.25, 0.8, -2.95], mira: [1.1, 1.05, 0.5] },
        fov: 68,
      },
    },

    // Los restos: duelas y aros por el piso, y él festejando atrás.
    {
      desde: RESTOS,
      duracion: 62,
      ritmo: 'frena',
      pose: 'festejo_corto',
      camara: {
        corte: true,
        de: 'rival',
        lateral: true,
        pos: [2.95, 0.3, -0.35],
        mira: [0.75, 1.15, 0.45],
        hasta: { pos: [3.25, 0.45, -0.55], mira: [0.75, 1.1, 0.45] },
        fov: 52,
      },
    },
    { desde: RESTOS + 42, duracion: 20, efectos: ['fundido'] },
  ],
};
