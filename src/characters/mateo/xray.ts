/**
 * X-ray de Mateo (issue #43): lo agarra de las piernas y lo tira de espaldas, le patea donde más
 * duele y le estampa una Biblia en la cara saltando desde arriba. Ticks de 60/s; +x hacia el rival;
 * `lat` es a la derecha (+) o izquierda (-) de Mateo; los pesos suman 30.
 */
import type { Guion } from '../ficha';

const AGARRE = 26;
/** Le levanta las piernas y el otro cae de espaldas. */
const LEVANTA = AGARRE + 14;
const ESPALDAZO = LEVANTA + 15;
const CARGA = ESPALDAZO + 46;
const PATADA = CARGA + 34;
const CARA = PATADA + 46;
const BIBLIA = CARA + 62;
const SALTA = BIBLIA + 84;
const ARRIBA = SALTA + 40;
const BAJA = ARRIBA + 20;
const BIBLIAZO = BAJA + 10;
const RESTOS = BIBLIAZO + 74;
/** La cara del que está tirado, medida desde sus pies. */
const CABEZA = { desde: 'rival', x: 1.72 } as const;

export const XRAY: Guion = {
  duracion: RESTOS + 72,
  pasos: [
    // Se le tira a las piernas, con la cámara al ras del piso.
    {
      desde: 0,
      duracion: ESPALDAZO + 20,
      ritmo: 'suave',
      camara: {
        corte: true,
        de: 'rival',
        lateral: true,
        pos: [-0.75, 0.7, 3.25],
        mira: [-0.35, 1.05, 0],
        hasta: { pos: [0.4, 0.55, 3.1], mira: [0.62, 0.86, 0] },
        fov: 52,
      },
    },
    { desde: 0, actor: 'rival', pose: 'mareado', mirar: { a: 'yo' } },
    {
      desde: 0,
      duracion: 13,
      mover: { a: { x: -1.0, desde: 'rival' }, caminando: true },
      // Mira al rival aunque ya estén pegados y el pasito sea para atrás.
      mirar: { a: 'rival' },
    },
    { desde: 13, pose: 'taclear', sonido: 'silbido' },
    {
      desde: 13,
      duracion: AGARRE - 13,
      ritmo: 'frena',
      mover: { a: { x: -0.62, desde: 'rival' } },
    },
    { desde: AGARRE, sonido: 'agarre' },
    { desde: LEVANTA, pose: 'levantar_piernas', sonido: 'silbido' },
    {
      desde: LEVANTA,
      duracion: 16,
      ritmo: 'suave',
      mover: { a: { x: 0.13, desde: 'rival' } },
    },
    { desde: LEVANTA, actor: 'rival', pose: 'patas_arriba' },
    {
      desde: ESPALDAZO,
      duracion: 22,
      golpe: { peso: 6, hueso: 'costillas', rayos: 30 },
      efectos: ['flash', 'camara_lenta', 'temblor'],
      impacto: { en: { desde: 'rival', x: 1.05, y: 0.08 }, tipo: 'polvo', fuerza: 1.5, onda: 0.7 },
      sonido: 'caida',
    },
    { desde: ESPALDAZO, sonido: 'hueso' },

    // Lleva la pierna para atrás... y ahí va.
    {
      desde: CARGA,
      duracion: PATADA - CARGA,
      ritmo: 'suave',
      pose: 'patada_carga',
      camara: {
        corte: true,
        de: 'rival',
        lateral: true,
        pos: [2.75, 0.62, 0.75],
        mira: [0.55, 0.95, 0],
        hasta: { pos: [2.5, 0.5, 0.62], mira: [0.6, 0.88, 0] },
        fov: 50,
      },
    },
    {
      desde: PATADA - 6,
      camara: {
        corte: true,
        de: 'rival',
        lateral: true,
        pos: [0.85, 0.72, 2.05],
        mira: [0.72, 0.5, 0],
        fov: 52,
      },
    },
    { desde: PATADA - 4, pose: 'patada_huevos', sonido: 'silbido' },
    {
      desde: PATADA,
      duracion: 34,
      golpe: { peso: 9, hueso: 'pelvis', rayos: 44 },
      efectos: ['flash', 'camara_lenta', 'temblor'],
      impacto: { en: { desde: 'rival', x: 0.86, y: 0.32 }, fuerza: 1.5, onda: 0.8 },
      sonido: 'huevos',
    },
    { desde: PATADA, actor: 'rival', pose: 'huevos' },
    {
      desde: PATADA + 1,
      duracion: CARA - PATADA - 1,
      ritmo: 'suave',
      camara: {
        de: 'rival',
        lateral: true,
        pos: [0.85, 0.72, 2.05],
        mira: [0.72, 0.5, 0],
        hasta: { pos: [1.05, 0.62, 1.6], mira: [0.92, 0.42, 0] },
        fov: 52,
      },
    },

    // La cara del otro.
    {
      desde: CARA,
      duracion: BIBLIA - CARA,
      ritmo: 'frena',
      camara: {
        corte: true,
        de: 'rival',
        lateral: true,
        pos: [0.5, 1.4, 0.42],
        mira: [1.56, 0.7, 0],
        hasta: { pos: [0.74, 1.22, 0.24], mira: [1.56, 0.7, 0] },
        fov: 42,
      },
    },
    { desde: CARA + 4, sonido: 'campanita' },
    { desde: BIBLIA, actor: 'rival', pose: 'retorcido' },

    // Pela la Biblia, con rayos y todo.
    { desde: CARA, pose: 'stand', mover: { a: { x: -0.75, desde: 'rival' } } },
    { desde: BIBLIA, pose: 'biblia_mostrar' },
    {
      desde: BIBLIA,
      duracion: SALTA - BIBLIA,
      ritmo: 'frena',
      camara: {
        corte: true,
        de: 'yo',
        lateral: true,
        pos: [1.95, 0.72, 0.62],
        mira: [0.1, 1.32, 0],
        hasta: { pos: [1.5, 0.95, 0.42], mira: [0.12, 1.42, 0] },
        fov: 46,
      },
    },
    {
      desde: BIBLIA + 8,
      utileria: { id: 'biblia', tipo: 'biblia', accion: 'aparecer', de: 'yo', agarre: 'ambas' },
      sonido: 'puf',
    },
    {
      desde: BIBLIA + 14,
      utileria: {
        id: 'resplandor',
        tipo: 'resplandor',
        accion: 'aparecer',
        en: { desde: 'yo', x: -0.35, y: 1.5 },
      },
      sonido: 'coro',
    },

    // Toma carrera y salta. Desde la cara del otro: se le viene encima.
    { desde: SALTA, utileria: { id: 'resplandor', accion: 'desaparecer' } },
    { desde: SALTA, pose: 'salto_carga' },
    {
      desde: SALTA,
      duracion: BAJA - SALTA,
      ritmo: 'suave',
      camara: {
        corte: true,
        de: 'rival',
        lateral: true,
        pos: [2.55, 0.32, 0.5],
        mira: [0.1, 1.2, 0],
        hasta: { pos: [2.35, 0.24, 0.42], mira: [0.62, 2.0, 0] },
        fov: 62,
      },
    },
    {
      desde: SALTA + 14,
      duracion: ARRIBA - SALTA - 14,
      ritmo: 'frena',
      pose: 'salto_biblia',
      mover: { a: { x: 0.42, y: 1.12, desde: 'rival' } },
      sonido: 'silbido',
    },
    { desde: ARRIBA - 4, duracion: 22, efectos: ['camara_lenta'] },
    // Y para abajo con todo, de costado.
    {
      desde: BAJA,
      duracion: BIBLIAZO - BAJA,
      ritmo: 'acelera',
      pose: 'biblia_golpe',
      mover: { a: { x: 0.68, y: 0, desde: 'rival' } },
      sonido: 'silbido',
    },
    {
      desde: BAJA,
      duracion: BIBLIAZO - BAJA,
      utileria: { id: 'biblia', accion: 'ajustar', giro: -90 },
    },
    {
      desde: BAJA,
      duracion: BIBLIAZO - BAJA,
      ritmo: 'suave',
      camara: {
        corte: true,
        de: 'rival',
        lateral: true,
        pos: [1.75, 1.75, 2.35],
        mira: [0.95, 1.7, 0],
        hasta: { pos: [1.85, 0.75, 2.05], mira: [1.15, 0.7, 0] },
        fov: 58,
      },
    },
    {
      desde: BIBLIAZO,
      duracion: 34,
      actor: 'rival',
      pose: 'ko_sacudido',
      golpe: { a: 'rival', peso: 15, hueso: 'craneo', rayos: 42 },
      efectos: ['flash', 'camara_lenta', 'temblor'],
      sonido: 'campanada',
    },
    {
      desde: BIBLIAZO,
      utileria: { id: 'biblia', accion: 'romper', en: { ...CABEZA, y: 0.42 } },
      sonido: 'estruendo',
    },
    { desde: BIBLIAZO, impacto: { en: { ...CABEZA, y: 0.36 }, fuerza: 2, onda: 1.5 } },
    { desde: BIBLIAZO + 26, actor: 'rival', pose: 'ko' },
    {
      desde: BIBLIAZO + 10,
      duracion: RESTOS - BIBLIAZO - 10,
      ritmo: 'frena',
      camara: {
        corte: true,
        de: 'rival',
        lateral: true,
        pos: [1.35, 0.5, 2.7],
        mira: [1.0, 0.95, 0],
        hasta: { pos: [1.4, 0.85, 3.2], mira: [1.0, 1.0, 0] },
        fov: 62,
      },
    },

    // Amén: la Biblia en la cara del otro y él con la aureola puesta.
    { desde: RESTOS, pose: 'amen', mover: { a: { x: 0.3, lat: -0.62, desde: 'rival' } } },
    {
      desde: RESTOS,
      duracion: 72,
      ritmo: 'frena',
      girar: -52,
      camara: {
        corte: true,
        de: 'rival',
        lateral: true,
        pos: [2.75, 0.55, 1.35],
        mira: [0.75, 1.05, -0.32],
        hasta: { pos: [2.95, 0.72, 1.5], mira: [0.75, 1.1, -0.32] },
        fov: 52,
      },
    },
    {
      desde: RESTOS + 14,
      utileria: {
        id: 'aureola',
        tipo: 'aureola',
        accion: 'aparecer',
        en: { desde: 'yo', y: 2.2 },
      },
      sonido: 'campanita',
    },
    { desde: RESTOS + 52, duracion: 20, efectos: ['fundido'] },
  ],
};
