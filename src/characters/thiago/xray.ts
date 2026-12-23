/**
 * X-ray de Thiago (issue #30, S8): gancho de derecha y de izquierda vistos desde su espalda, el
 * barril tomado desde abajo y el barrilazo con la cámara volando atrás. Ticks de 60/s; +x hacia el
 * rival; `lat` es a la derecha (+) o izquierda (-) de Thiago; los pesos suman 30.
 */
import type { Guion } from '../ficha';

const GANCHO_1 = 48;
const VUELVE = GANCHO_1 + 74;
const GANCHO_2 = VUELVE + 54;
const TRAGO = GANCHO_2 + 66;
const TIRO = TRAGO + 146;
const VUELO = 48;
const BARRILAZO = TIRO + VUELO;
const RESTOS = BARRILAZO + 34;

export const XRAY: Guion = {
  duracion: RESTOS + 92,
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
    },
    { desde: 0, actor: 'rival', pose: 'mareado', mirar: { a: 'yo' } },
    { desde: 17, pose: 'gancho_der_carga' },
    { desde: GANCHO_1 - 5, pose: 'gancho_der', sonido: 'silbido' },
    {
      desde: GANCHO_1,
      duracion: 24,
      golpe: { peso: 8, hueso: 'craneo', rayos: 30 },
      efectos: ['flash', 'camara_lenta', 'temblor'],
      impacto: { en: { desde: 'rival', x: -0.08, y: 1.6, lat: 0.12 }, fuerza: 1.4 },
      sonido: 'gancho',
    },
    { desde: GANCHO_1, actor: 'rival', pose: 'volteado_der' },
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
      impacto: { en: { desde: 'rival', x: -0.08, y: 1.6, lat: -0.12 }, fuerza: 1.6 },
      sonido: 'gancho',
    },
    { desde: GANCHO_2, actor: 'rival', pose: 'volteado_izq' },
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

    // Se lo tira: la cámara sale volando atrás del barril.
    {
      desde: TIRO - 22,
      duracion: 22,
      ritmo: 'suave',
      pose: 'lanzar_barril_carga',
      utileria: { id: 'barril', accion: 'ajustar', giro: -50 },
    },
    {
      desde: TIRO - 22,
      duracion: 24,
      camara: {
        corte: true,
        de: 'yo',
        lateral: true,
        pos: [-1.9, 2.35, -0.55],
        mira: [1.6, 0.9, 0],
        hasta: { pos: [-1.75, 2.45, -0.45], mira: [1.6, 0.9, 0] },
        fov: 50,
      },
    },
    { desde: TIRO - 3, pose: 'lanzar_barril', sonido: 'silbido' },
    {
      desde: TIRO,
      duracion: VUELO,
      utileria: {
        id: 'barril',
        accion: 'mover',
        salida: { desde: 'yo', x: 0.55, y: 1.9 },
        en: { desde: 'rival', x: 1.46, y: 0.44, lat: 0.78 },
        arco: 0.75,
        giro: 400,
      },
    },
    {
      desde: TIRO + 2,
      camara: {
        objeto: 'barril',
        lateral: true,
        pos: [-1.5, 0.62, -0.42],
        mira: [0.35, -0.12, 0.02],
        fov: 54,
        rapidez: 9,
      },
    },
    {
      desde: BARRILAZO,
      duracion: 34,
      actor: 'rival',
      pose: 'ko_sacudido',
      golpe: { a: 'rival', peso: 14, hueso: 'craneo', rayos: 34 },
      efectos: ['flash', 'camara_lenta', 'temblor'],
      sonido: 'barrilazo',
    },
    { desde: BARRILAZO, utileria: { id: 'barril', accion: 'romper' } },
    {
      desde: BARRILAZO,
      impacto: { en: { desde: 'rival', x: 1.46, y: 0.45, lat: 0.78 }, fuerza: 1.8 },
    },
    { desde: BARRILAZO + 26, actor: 'rival', pose: 'ko' },
    {
      desde: BARRILAZO + 2,
      impacto: { en: { desde: 'rival', x: 1.46, y: 0.05, lat: 0.78 }, tipo: 'polvo', fuerza: 1.4 },
    },

    // Los restos: duelas y aros por el piso, y él festejando atrás.
    {
      desde: RESTOS,
      duracion: 92,
      ritmo: 'frena',
      pose: 'festejo_corto',
      camara: {
        corte: true,
        de: 'rival',
        lateral: true,
        pos: [2.5, 0.32, -1.75],
        mira: [0.35, 0.72, 0.1],
        hasta: { pos: [2.7, 0.5, -2.05], mira: [0.1, 0.8, 0.05] },
        fov: 50,
      },
    },
    { desde: RESTOS + 72, duracion: 20, efectos: ['fundido'] },
  ],
};
