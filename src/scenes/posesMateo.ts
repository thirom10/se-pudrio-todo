/** Poses de las cinemáticas de Mateo (entrada, X-ray y final) y de Jesús con la trompeta. Puro. */
import type { Pose } from './poses';
import { brazos, PIERNAS } from './posesComunes';
import type { PoseDeGuion } from './posesComunes';

/** Tirado de espaldas con las patas para arriba, bien abiertas. */
const PATAS_ARRIBA: Pose = {
  lie: true,
  lH: [-1.12, 0, 0.42],
  rH: [-1.12, 0, -0.42],
  lK: [0.06],
  rK: [0.06],
  head: [0.1],
};
/** Sosteniendo los dos tobillos a la altura del pecho. */
const CON_LAS_PATAS = brazos([-0.53, 0, 0.27], [-0.46, 0, -0.07]);

export const POSES_MATEO: Readonly<Record<string, PoseDeGuion>> = {
  // --- Entrada: del avión al piso, montado en un tiburón ---
  montar_tiburon: {
    rapidez: 12,
    pose: (t) => ({
      suelto: true,
      hy: -0.02,
      lH: [-0.62, 0, 0.92],
      lK: [0.95],
      rH: [-0.62, 0, -0.92],
      rK: [0.95],
      // Las dos manos en la aleta.
      lS: [-0.62, -0.1, -0.2],
      lE: [-1.12, 0, -0.3],
      rS: [-0.62, 0.1, 0.2],
      rE: [-1.12, 0, 0.3],
      torso: [0.24 + Math.sin(t * 7) * 0.02, 0, Math.sin(t * 5) * 0.04],
      head: [-0.3, Math.sin(t * 2.3) * 0.12],
      gesto: 'feliz',
      open: Math.sin(t * 2.3) > 0,
    }),
  },
  /** En el aire, con los brazos abiertos. */
  caer_parado: {
    rapidez: 14,
    pose: (t) => ({
      suelto: true,
      ...brazos([-0.5 + Math.sin(t * 14) * 0.1, 0, 1.5], [-0.35]),
      lH: [-0.85, 0, 0.18],
      lK: [1.1],
      rH: [-0.2, 0, -0.18],
      rK: [0.8],
      torso: [0.12],
      head: [0.12],
      gesto: 'furia',
      open: true,
    }),
  },
  /** Cae agachado, con una mano en el piso. */
  aterrizar: {
    rapidez: 34,
    pose: () => ({
      lS: [0.5, 0, 0.7],
      lE: [-0.5],
      rS: [-1.05, 0, -0.1],
      rE: [-0.1],
      lH: [-1.5, 0, 0.3],
      lK: [2.0],
      rH: [-0.7, 0, -0.3],
      rK: [1.95],
      torso: [0.62],
      head: [-0.5],
      gesto: 'furia',
    }),
  },
  /** Hecho una bolita, para la voltereta. */
  bolita: {
    rapidez: 26,
    pose: () => ({
      suelto: true,
      ...brazos([-1.0, 0, 0.1], [-1.35, 0, -0.2]),
      lH: [-1.95, 0, 0.1],
      lK: [2.2],
      rH: [-1.95, 0, -0.1],
      rK: [2.2],
      torso: [0.4],
      head: [0.3],
      gesto: 'furia',
    }),
  },
  acomodarse_anteojos: {
    rapidez: 9,
    pose: (t) => ({
      ...PIERNAS,
      rS: [-1.38, 0.05, 0.24],
      rE: [-1.78 + Math.sin(t * 6) * 0.02, 0, 0.47],
      lS: [0.12, 0, 0.3],
      lE: [-0.7, 0, -0.75],
      torso: [-0.02, 0.05],
      head: [0.05, 0, 0.03],
      gesto: 'feliz',
    }),
  },

  // --- X-ray: lo agarra de las piernas ---
  taclear: {
    rapidez: 20,
    pose: () => ({
      ...brazos([-1.25, 0, 0.16], [-1.0, 0, -0.1]),
      torso: [0.98],
      head: [-0.75],
      lH: [-1.35, 0, 0.12],
      lK: [1.45],
      rH: [0.3, 0, -0.12],
      rK: [0.95],
      av: 0.1,
      gesto: 'furia',
      open: true,
    }),
  },
  levantar_piernas: {
    rapidez: 13,
    pose: () => ({
      ...CON_LAS_PATAS,
      ...PIERNAS,
      lH: [-0.5, 0, 0.18],
      lK: [0.5],
      rH: [0.3, 0, -0.18],
      rK: [0.45],
      torso: [0.2],
      head: [0.18],
      gesto: 'furia',
      open: true,
    }),
  },
  patas_arriba: {
    rapidez: 15,
    caida: 13,
    pose: (t) => ({
      ...PATAS_ARRIBA,
      lS: [-0.7 + Math.sin(t * 17) * 0.3, 0, 1.25],
      rS: [-0.7 - Math.sin(t * 15) * 0.3, 0, -1.25],
      lE: [-0.3],
      rE: [-0.3],
      head: [0.35, Math.sin(t * 9) * 0.25],
      gesto: 'asombro',
      open: true,
    }),
  },
  patada_carga: {
    rapidez: 9,
    pose: () => ({
      ...CON_LAS_PATAS,
      torso: [0.02, -0.12],
      head: [0.3],
      lH: [-0.14, 0, 0.12],
      lK: [0.2],
      rH: [0.75, 0, -0.1],
      rK: [1.25],
      av: -0.05,
      gesto: 'furia',
    }),
  },
  patada_huevos: {
    rapidez: 60,
    pose: () => ({
      ...CON_LAS_PATAS,
      torso: [-0.2, 0.18],
      head: [0.42],
      lH: [0.1, 0, 0.12],
      lK: [0.12],
      rH: [-0.98, 0, 0.12],
      rK: [0.1],
      av: 0.08,
      gesto: 'furia',
      open: true,
    }),
  },
  // Se dobla al medio, junta las rodillas y se agarra ahí.
  huevos: {
    rapidez: 26,
    pose: (t) => {
      const v = Math.sin(t * 34) * 0.03;
      return {
        lie: true,
        lS: [-0.2, -0.14, 0.18],
        lE: [-0.85, 0, -1.0],
        rS: [-0.2, 0.14, -0.18],
        rE: [-0.85, 0, 1.0],
        torso: [0.62 + v],
        head: [0.34, v * 2],
        lH: [-1.05 + v, 0, -0.1],
        rH: [-1.2 - v, 0, 0.1],
        lK: [1.5],
        rK: [1.6],
        gesto: 'asombro',
        open: true,
      };
    },
  },
  retorcido: {
    rapidez: 7,
    pose: (t) => ({
      lie: true,
      lS: [-0.1, -0.14, 0.18],
      lE: [-0.8, 0, -1.0],
      rS: [-0.1, 0.14, -0.18],
      rE: [-0.8, 0, 1.0],
      torso: [0.16, Math.sin(t * 3.2) * 0.12],
      head: [0.1, Math.sin(t * 2.4) * 0.35],
      lH: [-0.75, 0, -0.08],
      rH: [-0.85, 0, 0.08],
      lK: [1.2],
      rK: [1.35],
      gesto: 'dolor',
      open: true,
    }),
  },
  // --- La Biblia, siempre entre las dos manos ---
  biblia_mostrar: {
    rapidez: 8,
    pose: (t) => ({
      ...PIERNAS,
      ...brazos([-0.19, -0.12, 0.07], [-1.41, 0, -0.27]),
      torso: [-0.05 + Math.sin(t * 2.2) * 0.012],
      head: [-0.16],
      gesto: 'feliz',
    }),
  },
  salto_carga: {
    rapidez: 12,
    pose: () => ({
      ...brazos([-0.2, 0, 0.1], [-1.1, 0, -0.2]),
      lH: [-1.15, 0, 0.16],
      lK: [1.75],
      rH: [-0.85, 0, -0.16],
      rK: [1.6],
      torso: [0.5],
      head: [-0.55],
      gesto: 'furia',
    }),
  },
  salto_biblia: {
    rapidez: 11,
    pose: () => ({
      ...brazos([-2.85, 0, -0.02], [-0.35, 0, 0]),
      lH: [-0.75, 0, 0.22],
      lK: [1.7],
      rH: [0.1, 0, -0.22],
      rK: [1.5],
      torso: [-0.28],
      head: [0.4],
      gesto: 'furia',
      open: true,
    }),
  },
  biblia_golpe: {
    rapidez: 24,
    pose: () => ({
      ...brazos([-1.55, 0, -0.02], [-0.1, 0, 0]),
      lH: [-1.0, 0, 0.42],
      lK: [1.25],
      rH: [-0.85, 0, -0.42],
      rK: [1.25],
      torso: [1.05],
      head: [-0.5],
      gesto: 'furia',
      open: true,
    }),
  },
  amen: {
    rapidez: 7,
    pose: (t) => ({
      ...brazos([-0.36, -0.24, 0.15], [-1.98, 0, -0.68]),
      lH: [-0.03, 0, 0.06],
      lK: [0.05],
      rH: [0.03, 0, -0.06],
      rK: [0.05],
      torso: [0.03],
      head: [0.24 + Math.sin(t * 1.6) * 0.03],
      gesto: 'dormido',
    }),
  },
  // --- Final: la siesta ---
  gg: {
    rapidez: 8,
    // Las palmas para arriba, encogido de hombros.
    pose: (t) => ({
      ...PIERNAS,
      ...brazos([-0.35, 0, 0.42], [-1.15 + Math.sin(t * 7) * 0.09, 0, 0.55]),
      torso: [-0.05, 0.06],
      head: [0.16 + Math.sin(t * 7) * 0.05, Math.sin(t * 3) * 0.12, 0.08],
      gesto: 'feliz',
      open: true,
      palmas: true,
    }),
  },
  bostezo: {
    rapidez: 5,
    pose: (t) => ({
      ...PIERNAS,
      lS: [-2.75, 0, 0.42],
      lE: [-0.5, 0, 0.1],
      rS: [-0.75, 0, -0.1],
      rE: [-2.05, 0, 0.35],
      torso: [-0.24, 0, Math.sin(t * 1.4) * 0.05],
      head: [-0.34],
      gesto: 'dormido',
      open: true,
    }),
  },
  chasquido: {
    rapidez: 16,
    pose: () => ({
      ...PIERNAS,
      rS: [-2.35, 0, -0.3],
      rE: [-0.75],
      lS: [0.2, 0, 0.6],
      lE: [-1.2, 0, -0.9],
      torso: [-0.04, 0.12],
      head: [-0.08, -0.15],
      gesto: 'feliz',
    }),
  },
  // Se deja caer para atrás, con los brazos abiertos.
  tirarse: {
    rapidez: 12,
    caida: 8,
    pose: () => ({
      lie: true,
      lS: [-0.5, 0, 1.35],
      rS: [-0.5, 0, -1.35],
      lE: [-0.25],
      rE: [-0.25],
      torso: [0.05],
      head: [0.1],
      lH: [-0.5, 0, 0.2],
      rH: [-0.75, 0, -0.2],
      lK: [0.6],
      rK: [0.4],
      gesto: 'feliz',
      open: true,
    }),
  },
  dormir: {
    rapidez: 5,
    pose: (t) => {
      const aire = Math.sin(t * 1.9);
      return {
        lie: true,
        lS: [-0.05, -0.19, 0.25],
        lE: [-1.72, 0, -0.84],
        rS: [-0.05, 0.19, -0.25],
        rE: [-1.66, 0, 0.84],
        torso: [0.02 + aire * 0.012],
        head: [0.2, 0.16, 0.05],
        lH: [-0.12, 0, 0.07],
        rH: [-0.12, 0, -0.07],
        lK: [0.02],
        rK: [0.02],
        gesto: 'dormido',
        open: aire > 0.25,
      };
    },
  },
  // --- Jesús ---
  /** Bajando del cielo, con los brazos abiertos y las palmas adelante. */
  bendicion: {
    rapidez: 6,
    pose: (t) => ({
      ...brazos([-0.42, 0, 0.72 + Math.sin(t * 1.8) * 0.03], [-0.42, 0, 0]),
      lH: [-0.04, 0, 0.05],
      rH: [-0.04, 0, -0.05],
      lK: [0.06],
      rK: [0.06],
      head: [0.1],
      gesto: 'feliz',
      palmas: true,
    }),
  },
  tocar_trompeta: {
    pose: (t) => {
      const v = Math.sin(t * 6.3);
      return {
        ...PIERNAS,
        ...brazos([-1.14 - v * 0.05, -0.14, -0.04], [-1.35, 0, -0.48]),
        lK: [0.24 + Math.max(0, v) * 0.16],
        rK: [0.24 + Math.max(0, -v) * 0.16],
        torso: [-0.1 - v * 0.05, Math.sin(t * 3.15) * 0.16, v * 0.04],
        head: [-0.06, 0, v * 0.04],
      };
    },
  },
};
