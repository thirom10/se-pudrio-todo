/** Poses de las cinemáticas de Workill (entrada en moto, X-ray de la birra y final). Puro. */
import type { Pose, Rot } from './poses';
import { brazos, PIERNAS } from './posesComunes';
import type { PoseDeGuion } from './posesComunes';

/** Bien plantado, piernas abiertas: ocupa lugar. */
const PLANTADO: Pose = {
  lH: [-0.16, 0, 0.2],
  lK: [0.18],
  rH: [0.02, 0, -0.2],
  rK: [0.18],
};
/** Sentado en la moto: pies en los posapiés y los pies no tocan el piso. */
const EN_LA_MOTO: Pose = {
  suelto: true,
  hy: -0.035,
  lH: [-1.12, 0, 0.34],
  lK: [1.72],
  rH: [-1.12, 0, -0.34],
  rK: [1.72],
};
const PULGAR_EN_EL_BOLSILLO: { lS: Rot; lE: Rot } = { lS: [0.16, 0, 0.42], lE: [-0.85, 0, -0.9] };

/** Una carcajada: de 0 a 1, en ráfagas de "ja ja ja" con un respiro en el medio. */
const ja = (t: number) => {
  const s = t % 1.9;
  return s < 1.35 ? Math.abs(Math.sin(s * 11.6)) : 0;
};

export const POSES_WORKILL: Readonly<Record<string, PoseDeGuion>> = {
  // --- Entrada ---
  manejar: {
    rapidez: 14,
    pose: (t) => ({
      ...EN_LA_MOTO,
      lS: [-1.21, 0, -0.06],
      lE: [-0.04],
      // La derecha, con la lata, bien a la vista.
      rS: [-0.55, 0, -0.42],
      rE: [-2.0, 0, -0.1],
      torso: [0.28 + Math.sin(t * 40) * 0.004],
      head: [-0.24],
      gesto: 'furia',
    }),
  },
  // Pisa el freno: el cuerpo se le va para adelante y saca la pierna.
  derrapar: {
    rapidez: 12,
    pose: () => ({
      ...EN_LA_MOTO,
      lH: [-0.75, 0, 0.62],
      lK: [0.75],
      lS: [-1.35, 0, 0.02],
      lE: [-0.1],
      rS: [-0.75, 0, -0.75],
      rE: [-1.75, 0, -0.1],
      torso: [0.1, 0.18, 0.08],
      head: [-0.12, 0.1],
      gesto: 'furia',
      open: true,
    }),
  },
  lata_mostrar: {
    rapidez: 8,
    pose: (t) => ({
      ...PLANTADO,
      ...PULGAR_EN_EL_BOLSILLO,
      rS: [-0.52, 0, -0.34],
      rE: [-1.62],
      torso: [-0.05 + Math.sin(t * 2.2) * 0.014, 0.08],
      head: [0.02, -0.08],
    }),
  },
  lata_beber: {
    rapidez: 7,
    pose: (t) => ({
      ...PLANTADO,
      ...PULGAR_EN_EL_BOLSILLO,
      rS: [-1.92, 0.62, 0.22],
      rE: [-1.42, 0, 0.16],
      torso: [-0.12 + Math.sin(t * 5) * 0.012],
      head: [-0.36 + Math.sin(t * 9) * 0.03],
      gesto: 'feliz',
      open: true,
    }),
  },
  // Junta aire, con una mano en la panza...
  eructo_carga: {
    rapidez: 6,
    pose: () => ({
      ...PLANTADO,
      lS: [-0.5, 0, 0.36],
      lE: [-1.45, 0, -0.75],
      rS: [-0.3, 0, -0.5],
      rE: [-1.2],
      torso: [-0.28],
      head: [-0.3],
      gesto: 'asombro',
    }),
  },
  // ...y lo larga con todo el cuerpo.
  eructo: {
    rapidez: 26,
    pose: (t) => ({
      ...PLANTADO,
      lH: [-0.45, 0, 0.26],
      lK: [0.6],
      rH: [-0.1, 0, -0.26],
      rK: [0.55],
      ...brazos([-0.25, 0, 0.85], [-0.75]),
      torso: [0.3 + Math.sin(t * 47) * 0.02],
      head: [-0.12 + Math.sin(t * 61) * 0.035, 0, Math.sin(t * 53) * 0.03],
      gesto: 'furia',
      open: true,
    }),
  },
  // Revolea la lata vacía para atrás, sin mirar.
  lata_tirar: {
    rapidez: 20,
    pose: () => ({
      ...PLANTADO,
      ...PULGAR_EN_EL_BOLSILLO,
      rS: [-2.7, 0, -0.35],
      rE: [-0.9],
      torso: [-0.06, 0.05],
      head: [0.03],
    }),
  },
  ya_tamo: {
    rapidez: 9,
    pose: (t) => ({
      ...PLANTADO,
      ...brazos([-0.34, 0, 0.66], [-0.85, 0, 0.35]),
      torso: [-0.1, Math.sin(t * 3) * 0.05],
      head: [-0.12 + Math.sin(t * 7) * 0.05, 0, 0.06],
      gesto: 'feliz',
      open: true,
      palmas: true,
    }),
  },

  // --- X-ray ---
  /** Lo tiene de la remera con la izquierda. */
  agarrar_remera: {
    rapidez: 20,
    pose: () => ({
      ...PLANTADO,
      lH: [-0.5, 0, 0.16],
      lK: [0.5],
      rH: [0.3, 0, -0.16],
      rK: [0.35],
      lS: [-0.96, -0.08, -0.4],
      lE: [-0.12, 0, -0.1],
      rS: [-0.45, 0, -0.42],
      rE: [-1.75],
      torso: [0.1, -0.1],
      head: [0.04],
      gesto: 'furia',
    }),
  },
  volcar_lata: {
    rapidez: 8,
    pose: (t) => ({
      ...PLANTADO,
      lH: [-0.5, 0, 0.16],
      lK: [0.42],
      rH: [0.3, 0, -0.16],
      rK: [0.3],
      lS: [-0.96, -0.08, -0.4],
      lE: [-0.08, 0, -0.1],
      rS: [-2.59 + Math.sin(t * 13) * 0.03, 0.13, 0.26],
      rE: [-0.02, 0, 0.37],
      torso: [0.1, 0.12],
      head: [0.14],
      gesto: 'feliz',
    }),
  },
  /** Agarrado de la remera y tironeado para abajo, con la cabeza al alcance. */
  de_la_remera: {
    rapidez: 14,
    pose: (t) => ({
      ...brazos([-0.7, 0, 0.35], [-1.9, 0, 0.2]),
      lH: [-1.2, 0, 0.18],
      lK: [1.9],
      rH: [-0.6, 0, -0.18],
      rK: [1.75],
      torso: [0.2, Math.sin(t * 6) * 0.05],
      head: [-0.2 + Math.sin(t * 9) * 0.04, 0, Math.sin(t * 5) * 0.08],
      gesto: 'dolor',
      open: true,
    }),
  },
  /** Empapado, sin entender qué pasó. */
  empapado: {
    rapidez: 8,
    pose: (t) => ({
      ...PIERNAS,
      ...brazos([-0.12, 0, 0.42], [-0.5]),
      torso: [0.1, 0, Math.sin(t * 16) * 0.015],
      head: [0.16, Math.sin(t * 3) * 0.2],
      gesto: 'asombro',
      open: true,
    }),
  },
  pitada: {
    rapidez: 8,
    pose: (t) => ({
      ...PLANTADO,
      ...PULGAR_EN_EL_BOLSILLO,
      rS: [-1.62, 0.62, 0.36],
      rE: [-1.42, 0, 0.16],
      torso: [-0.04 + Math.sin(t * 2) * 0.01],
      head: [0.0, 0.06],
    }),
  },
  /** El codo pegado al cuerpo y el cigarrillo entre los dedos. */
  exhalar: {
    rapidez: 7,
    pose: () => ({
      ...PLANTADO,
      ...PULGAR_EN_EL_BOLSILLO,
      rS: [-0.55, 0, -0.3],
      rE: [-1.85],
      torso: [-0.1],
      head: [-0.24],
      gesto: 'feliz',
      open: true,
    }),
  },
  /** Tincazo: lo larga con el dedo. */
  tincazo: {
    rapidez: 26,
    pose: () => ({
      ...PLANTADO,
      ...PULGAR_EN_EL_BOLSILLO,
      rS: [-1.32, 0, 0.05],
      rE: [-0.28],
      torso: [0.06, 0.24],
      head: [0, -0.14],
      gesto: 'feliz',
    }),
  },
  /** Prendido fuego: corre en el lugar revoleando los brazos. */
  quemandose: {
    rapidez: 30,
    pose: (t) => {
      const [a, b] = [Math.sin(t * 19), Math.cos(t * 19)];
      return {
        lS: [-2.75 + a * 0.35, 0, 0.5 + b * 0.25],
        lE: [-0.5 + b * 0.3],
        rS: [-2.75 - a * 0.35, 0, -0.5 + b * 0.25],
        rE: [-0.5 - b * 0.3],
        lH: [-0.75 + a * 0.75, 0, 0.12],
        lK: [1.05 + b * 0.6],
        rH: [-0.75 - a * 0.75, 0, -0.12],
        rK: [1.05 - b * 0.6],
        torso: [0.05, a * 0.2],
        head: [-0.25, b * 0.3, a * 0.12],
        gesto: 'asombro',
        open: true,
      };
    },
  },
  /** Hecho carbón: duro como una estatua, con los pelos de punta. */
  carbon: {
    rapidez: 24,
    pose: (t) => ({
      ...PIERNAS,
      ...brazos([-0.1, 0, 0.78], [-0.35, 0, 0.1]),
      torso: [0, 0, Math.sin(t * 5) * 0.02],
      head: [0.02],
      gesto: 'asombro',
    }),
  },
  toser: {
    rapidez: 22,
    pose: (t) => ({
      ...PIERNAS,
      ...brazos([-0.1, 0, 0.6], [-0.5, 0, 0.1]),
      torso: [0.16 + Math.abs(Math.sin(t * 9)) * 0.1],
      head: [0.1],
      gesto: 'asombro',
      open: true,
    }),
  },
  /** Se agacha a prenderse otro con el que está en llamas. */
  pedir_fuego: {
    rapidez: 7,
    pose: () => ({
      ...PLANTADO,
      lH: [-0.45, 0, 0.18],
      lK: [0.5],
      lS: [0.2, 0, 0.42],
      lE: [-0.95, 0, -0.9],
      rS: [-0.3, 0, -0.5],
      rE: [-0.9],
      torso: [0.42],
      head: [-0.2],
      gesto: 'feliz',
    }),
  },

  // --- Final ---
  prender: {
    rapidez: 8,
    pose: (t) => ({
      ...PLANTADO,
      // La derecha con el encendedor y la izquierda tapando el viento.
      rS: [-1.12, 0.5, 0.36],
      rE: [-1.62, 0, 0.22],
      lS: [-1.1, -0.34, -0.3],
      lE: [-1.62, 0, -0.34],
      torso: [0.05 + Math.sin(t * 2) * 0.008],
      head: [0.22],
    }),
  },
  palpar: {
    rapidez: 9,
    pose: (t) => ({
      ...PLANTADO,
      ...brazos([0.05, 0, 0.22 + Math.abs(Math.sin(t * 8)) * 0.16], [-0.5, 0, -0.5]),
      torso: [0.08],
      head: [0.3, Math.sin(t * 5) * 0.25],
    }),
  },
  /** Cabeza para atrás y la panza que le sube y le baja. */
  risa: {
    rapidez: 16,
    pose: (t) => {
      const k = ja(t);
      return {
        ...PLANTADO,
        lS: [-0.52, 0, 0.34],
        lE: [-1.4, 0, -0.75],
        rS: [-0.42, 0, -0.62],
        rE: [-1.5],
        torso: [-0.2 + k * 0.13],
        head: [-0.4 + k * 0.16, 0, 0.05],
        hy: -0.02 - k * 0.03,
        gesto: 'dormido',
        open: k > 0.25,
      };
    },
  },
  /** Se ríe señalando al que quedó en el piso. */
  risa_senalar: {
    rapidez: 13,
    pose: (t) => {
      const k = ja(t);
      return {
        ...PLANTADO,
        lS: [-0.52, 0, 0.3],
        lE: [-1.4, 0, -0.8],
        rS: [-1.1 + k * 0.06, 0, 0.02],
        rE: [-0.06],
        torso: [0.02 + k * 0.14, 0.2],
        head: [-0.02 + k * 0.12, -0.1],
        hy: -0.02 - k * 0.03,
        gesto: 'dormido',
        open: k > 0.25,
      };
    },
  },
};
