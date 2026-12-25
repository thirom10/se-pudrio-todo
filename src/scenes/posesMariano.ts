/** Poses de las cinemáticas de Mariano (la kata, el X-ray con la moto y el festejo). Puro. */
import type { Pose, Rot } from './poses';
import { brazos, PIERNAS } from './posesComunes';
import type { PoseDeGuion } from './posesComunes';

/** Postura de jinete: piernas bien abiertas y dobladas, los puños en la cintura. */
const JINETE: Pose = {
  lH: [-0.85, 0, 0.62],
  lK: [1.25],
  rH: [-0.85, 0, -0.62],
  rK: [1.25],
};
const [CINTURA_L, CODO_L]: [Rot, Rot] = [
  [0.55, 0, 0.18],
  [-1.95, 0, -0.1],
];
const [CINTURA_R, CODO_R]: [Rot, Rot] = [
  [0.55, 0, -0.18],
  [-1.95, 0, 0.1],
];

/** Sentado en la moto con los pies en los posapiés. */
const EN_LA_MOTO: Pose = {
  suelto: true,
  hy: -0.035,
  lH: [-1.12, 0, 0.36],
  lK: [1.72],
  rH: [-1.12, 0, -0.36],
  rK: [1.72],
};
/** La grulla: parado en la izquierda, la otra rodilla arriba y los brazos como alas. */
const ALAS = brazos([-0.12, 0, 1.92], [-0.35, 0, 0.75]);

/** Sube y baja al ritmo del festejo. */
const pulso = (t: number, v = 9.4) => Math.sin(t * v);

export const POSES_MARIANO: Readonly<Record<string, PoseDeGuion>> = {
  // --- Entrada ---
  /** Se abanica con una mano y se seca la frente con la otra. */
  calor: {
    rapidez: 9,
    pose: (t) => ({
      ...PIERNAS,
      rS: [-0.98, 0, -0.12],
      rE: [-1.92 + Math.sin(t * 17) * 0.2, 0, 0.12],
      lS: [-2.2 + Math.sin(t * 2.4) * 0.03, -0.12, -0.16],
      lE: [-1.42, 0, -0.3 + Math.sin(t * 2.4) * 0.12],
      torso: [-0.05],
      head: [-0.12, Math.sin(t * 1.5) * 0.08, 0.06],
      gesto: 'dolor',
      open: true,
      palmas: true,
    }),
  },
  kata_firme: {
    rapidez: 12,
    pose: () => ({
      ...brazos([0.04, 0, 0.12], [-0.12]),
      lH: [0, 0, 0.05],
      rH: [0, 0, -0.05],
      lK: [0.02],
      rK: [0.02],
      torso: [0],
      head: [0],
      gesto: 'furia',
    }),
  },
  kata_saludo: {
    rapidez: 9,
    pose: () => ({
      ...brazos([-0.42, 0, 0.1], [-0.1]),
      lH: [0, 0, 0.05],
      rH: [0, 0, -0.05],
      lK: [0.02],
      rK: [0.02],
      torso: [0.72],
      head: [0.14],
      gesto: 'dormido',
    }),
  },
  kata_guardia: {
    rapidez: 22,
    pose: () => ({
      ...JINETE,
      lH: [-1.05, 0, 0.4],
      lK: [1.3],
      rH: [-0.25, 0, -0.5],
      rK: [1.05],
      lS: [-1.25, 0, 0.12],
      lE: [-0.75],
      rS: [-0.35, 0, -0.45],
      rE: [-1.95],
      torso: [0.08, 0.3],
      head: [-0.04, -0.25],
      gesto: 'furia',
      palmas: true,
    }),
  },
  // Un bloqueo en círculo con la mano abierta, la otra en la cintura.
  kata_circulo_der: {
    rapidez: 16,
    pose: (t) => {
      const [c, s] = [Math.cos(t * 14), Math.sin(t * 14)];
      return {
        ...JINETE,
        lS: CINTURA_L,
        lE: CODO_L,
        rS: [-1.2 + c * 0.42, 0, -0.1 + s * 0.5],
        rE: [-0.62 - c * 0.25],
        torso: [0.04, 0.12 + s * 0.12],
        head: [0, -0.08],
        gesto: 'furia',
        palmas: true,
      };
    },
  },
  kata_circulo_izq: {
    rapidez: 16,
    pose: (t) => {
      const [c, s] = [Math.cos(t * 14), Math.sin(t * 14)];
      return {
        ...JINETE,
        rS: CINTURA_R,
        rE: CODO_R,
        lS: [-1.2 + c * 0.42, 0, 0.1 - s * 0.5],
        lE: [-0.62 - c * 0.25],
        torso: [0.04, -0.12 - s * 0.12],
        head: [0, 0.08],
        gesto: 'furia',
        palmas: true,
      };
    },
  },
  kata_puno_der: {
    rapidez: 46,
    pose: () => ({
      ...JINETE,
      lS: CINTURA_L,
      lE: CODO_L,
      rS: [-1.52, 0, 0.14],
      rE: [-0.03],
      torso: [0.08, 0.34],
      head: [-0.04, -0.28],
      gesto: 'furia',
      open: true,
    }),
  },
  kata_puno_izq: {
    rapidez: 46,
    pose: () => ({
      ...JINETE,
      rS: CINTURA_R,
      rE: CODO_R,
      lS: [-1.52, 0, -0.14],
      lE: [-0.03],
      torso: [0.08, -0.34],
      head: [-0.04, 0.28],
      gesto: 'furia',
      open: true,
    }),
  },
  kata_patada: {
    rapidez: 34,
    pose: () => ({
      lH: [0.28, 0, 0.08],
      lK: [0.12],
      rH: [-2.12, 0, -0.04],
      rK: [0.02],
      lS: [-0.6, 0, 0.5],
      lE: [-1.9],
      rS: [0.35, 0, -0.7],
      rE: [-0.7],
      torso: [-0.52, 0.12],
      head: [0.34],
      gesto: 'furia',
      open: true,
    }),
  },
  grulla: {
    rapidez: 9,
    pose: (t) => ({
      ...ALAS,
      lH: [0, 0, 0.02 + Math.sin(t * 5) * 0.006],
      lK: [0.04],
      rH: [-1.62, 0, -0.02],
      rK: [1.72],
      torso: [-0.03, 0, Math.sin(t * 5) * 0.012],
      head: [0],
      gesto: 'furia',
    }),
  },
  /** Arriba del todo: patea con la que estaba apoyada. */
  grulla_salto: {
    rapidez: 24,
    pose: () => ({
      suelto: true,
      ...brazos([-0.35, 0, 1.75], [-0.3, 0, 0.6]),
      lH: [-1.82, 0, 0.02],
      lK: [0.02],
      rH: [-0.75, 0, -0.06],
      rK: [1.95],
      torso: [-0.22],
      head: [0.14],
      gesto: 'furia',
      open: true,
    }),
  },
  ofrecer_mate: {
    rapidez: 9,
    pose: (t) => ({
      ...PIERNAS,
      rS: [-0.92 + Math.sin(t * 5) * 0.03, 0, 0.02],
      rE: [-0.72],
      lS: [0.25, 0, 0.5],
      lE: [-1.0, 0, -1.1],
      torso: [0.05, 0.14],
      head: [-0.02, -0.1, 0.1],
      gesto: 'feliz',
      open: Math.sin(t * 13) > -0.2,
    }),
  },

  // --- X-ray ---
  /** Dada vuelta en el aire, bien estirado. */
  medialuna: {
    rapidez: 24,
    pose: () => ({
      suelto: true,
      ...brazos([-2.95, 0, 0.12], [-0.12]),
      lH: [-0.55, 0, 0.28],
      lK: [0.25],
      rH: [0.4, 0, -0.28],
      rK: [0.3],
      torso: [-0.28],
      head: [-0.3],
      gesto: 'furia',
    }),
  },
  /** Manotazos de karate, uno atrás del otro. */
  watata: {
    rapidez: 34,
    pose: (t) => {
      const s = Math.sin(t * 24);
      const [d, i] = [Math.max(0, s), Math.max(0, -s)];
      return {
        ...JINETE,
        lH: [-1.0, 0, 0.42],
        rH: [-0.35, 0, -0.5],
        rS: [-0.75 - d * 0.75, 0, -0.35 + d * 0.42],
        rE: [-1.95 + d * 1.75],
        lS: [-0.75 - i * 0.75, 0, 0.35 - i * 0.42],
        lE: [-1.95 + i * 1.75],
        torso: [0.08, s * 0.3],
        head: [-0.04, -s * 0.24],
        gesto: 'furia',
        open: true,
        palmas: true,
      };
    },
  },
  voladora: {
    rapidez: 40,
    pose: () => ({
      suelto: true,
      rH: [-1.72, 0, 0.03],
      rK: [0],
      lH: [-0.95, 0, 0.1],
      lK: [2.15],
      lS: [-0.55, 0, 0.85],
      lE: [-1.4],
      rS: [0.6, 0, -0.65],
      rE: [-0.5],
      torso: [-0.42, 0.22],
      head: [0.28, -0.16],
      gesto: 'furia',
      open: true,
    }),
  },
  /** El que la recibe: la cabeza para atrás y los pies en el aire. */
  pateado: {
    rapidez: 34,
    pose: () => ({
      suelto: true,
      ...brazos([-0.95, 0, 0.75], [-0.45]),
      lH: [-0.5, 0, 0.2],
      lK: [0.5],
      rH: [-0.25, 0, -0.2],
      rK: [0.75],
      torso: [-0.5],
      head: [-0.62, 0.3],
      gesto: 'dolor',
      open: true,
    }),
  },
  /** Tirado, levanta apenas la cabeza: algo se acerca. */
  que_se_escucha: {
    rapidez: 6,
    pose: (t) => ({
      lie: true,
      lS: [-0.35, 0, 1.0],
      lE: [-0.4],
      rS: [-0.35, 0, -1.0],
      rE: [-0.4],
      lH: [-0.42, 0, 0.2],
      lK: [0.44],
      rH: [-0.2, 0, -0.2],
      rK: [0.08],
      head: [0.22, 0.45 + Math.sin(t * 5) * 0.4],
      gesto: 'asombro',
      open: true,
    }),
  },
  /** Con la goma arriba de la cara: se le van los brazos y las piernas para arriba. */
  aplastado: {
    rapidez: 30,
    caida: 20,
    pose: (t) => {
      const v = Math.sin(t * 40) * 0.12;
      return {
        lie: true,
        lS: [-1.35 + v, 0, 0.55],
        lE: [-0.45],
        rS: [-1.35 - v, 0, -0.55],
        rE: [-0.45],
        lH: [-1.0 + v, 0, 0.22],
        lK: [0.35],
        rH: [-0.85 - v, 0, -0.22],
        rK: [0.55],
        head: [0],
        gesto: 'dolor',
        open: true,
      };
    },
  },
  moto_quieta: {
    rapidez: 14,
    pose: (t) => ({
      ...EN_LA_MOTO,
      ...brazos([-0.72, 0, 0.16], [-0.92]),
      // Le pega unas aceleradas con la derecha.
      rE: [-0.92 + Math.max(0, Math.sin(t * 7)) * 0.05, 0, Math.max(0, Math.sin(t * 7)) * 0.1],
      torso: [0.32 + Math.sin(t * 40) * 0.004],
      head: [-0.22, -0.1, 0.05],
      gesto: 'feliz',
      open: Math.sin(t * 13) > -0.2,
    }),
  },
  moto_a_fondo: {
    rapidez: 16,
    pose: () => ({
      ...EN_LA_MOTO,
      ...brazos([-0.86, 0, 0.18], [-0.9]),
      torso: [0.5],
      head: [-0.42],
      gesto: 'furia',
      open: true,
    }),
  },
  moto_derrape: {
    rapidez: 14,
    pose: () => ({
      ...EN_LA_MOTO,
      ...brazos([-0.72, 0, 0.18], [-0.85]),
      lH: [-0.7, 0, 0.75],
      lK: [0.7],
      torso: [0.22, 0.2, 0.08],
      head: [-0.14, 0.2],
      gesto: 'furia',
    }),
  },
  /** Pulgar para arriba, desde la moto. */
  moto_pulgar: {
    rapidez: 10,
    pose: (t) => ({
      ...EN_LA_MOTO,
      lS: [-0.62, 0, 0.18],
      lE: [-0.95],
      rS: [-1.15 + Math.sin(t * 6) * 0.05, 0, -0.35],
      rE: [-0.75],
      torso: [0.14, 0.3],
      head: [-0.05, 0.35, 0.06],
      gesto: 'feliz',
    }),
  },

  // --- Final ---
  sacudirse: {
    rapidez: 22,
    pose: (t) => {
      const s = pulso(t, 17);
      return {
        ...PIERNAS,
        lS: [-0.62 + s * 0.14, -0.14, 0.02],
        lE: [-1.2 - s * 0.16, 0, -0.5],
        rS: [-0.62 - s * 0.14, 0.14, -0.02],
        rE: [-1.2 + s * 0.16, 0, 0.5],
        torso: [0.04],
        head: [0.12, 0, 0.04],
        gesto: 'feliz',
        palmas: true,
      };
    },
  },
  /** Las manos abiertas a los costados, sacudiéndolas, y el cuerpo que acompaña. */
  festejo_manos: {
    rapidez: 20,
    pose: (t) => {
      const [p, m] = [pulso(t), Math.sin(t * 27)];
      return {
        lH: [-0.22 - Math.max(0, p) * 0.3, 0, 0.18],
        lK: [0.35 + Math.max(0, p) * 0.45],
        rH: [-0.22 - Math.max(0, -p) * 0.3, 0, -0.18],
        rK: [0.35 + Math.max(0, -p) * 0.45],
        lS: [-0.62 - p * 0.16, 0, 0.62],
        lE: [-1.72 + m * 0.2, 0, 0.2],
        rS: [-0.62 + p * 0.16, 0, -0.62],
        rE: [-1.72 - m * 0.2, 0, -0.2],
        torso: [-0.04, p * 0.2, p * 0.05],
        head: [-0.05, -p * 0.16, p * 0.09],
        gesto: 'feliz',
        open: true,
        palmas: true,
      };
    },
  },
  /** El molinete: un antebrazo da vueltas alrededor del otro. */
  festejo_molinete: {
    rapidez: 30,
    pose: (t) => {
      const [c, s] = [Math.cos(t * 15), Math.sin(t * 15)];
      const p = pulso(t, 7.5);
      return {
        lH: [-0.25 - Math.max(0, p) * 0.2, 0, 0.18],
        lK: [0.4 + Math.max(0, p) * 0.3],
        rH: [-0.25 - Math.max(0, -p) * 0.2, 0, -0.18],
        rK: [0.4 + Math.max(0, -p) * 0.3],
        lS: [-0.85 + s * 0.22, -0.1, 0.12],
        lE: [-1.12 + c * 0.24, 0, -0.95],
        rS: [-0.85 - s * 0.22, 0.1, -0.12],
        rE: [-1.12 - c * 0.24, 0, 0.95],
        torso: [0.03, p * 0.12, p * 0.06],
        head: [0.02, 0, -p * 0.12],
        gesto: 'feliz',
        open: p > 0,
      };
    },
  },
  /** Una mano arriba y la otra abajo, y cambia. */
  festejo_arriba: {
    rapidez: 14,
    pose: (t) => {
      const p = pulso(t, 6.8);
      const [a, b] = [(1 + p) / 2, (1 - p) / 2];
      return {
        lH: [-0.2 - a * 0.25, 0, 0.18],
        lK: [0.3 + a * 0.4],
        rH: [-0.2 - b * 0.25, 0, -0.18],
        rK: [0.3 + b * 0.4],
        lS: [-0.5 - a * 2.2, 0, 0.42],
        lE: [-0.95 + a * 0.4],
        rS: [-0.5 - b * 2.2, 0, -0.42],
        rE: [-0.95 + b * 0.4],
        torso: [-0.08, 0, p * 0.08],
        head: [-0.12, p * 0.12, p * 0.06],
        gesto: 'feliz',
        open: true,
        palmas: true,
      };
    },
  },
  /** "¿Qué te pasó?": el puño para arriba, sacudiéndolo, y el cuerpo inclinado hacia el otro. */
  montoncito: {
    rapidez: 14,
    pose: (t) => {
      const s = Math.sin(t * 12);
      return {
        ...PIERNAS,
        rS: [-0.72 + s * 0.05, 0, -0.06],
        rE: [-1.55 + s * 0.2, 0, 0.16],
        lS: [0.25, 0, 0.5],
        lE: [-1.0, 0, -1.1],
        torso: [0.2, 0.12],
        head: [0.12 + s * 0.02, -0.06, 0.1],
        gesto: 'feliz',
        open: Math.sin(t * 13) > -0.2,
      };
    },
  },
  mate_tomar: {
    rapidez: 7,
    pose: (t) => ({
      ...PIERNAS,
      rS: [-0.27 + Math.sin(t * 2) * 0.01, 0.34, 0.23],
      rE: [-2.24, 0, 0.43],
      lS: [0.25, 0, 0.5],
      lE: [-1.0, 0, -1.1],
      torso: [-0.03],
      head: [0.03],
      gesto: 'dormido',
    }),
  },
  mate_suspiro: {
    rapidez: 7,
    pose: () => ({
      ...PIERNAS,
      rS: [-0.42, 0, -0.18],
      rE: [-1.62],
      lS: [0.25, 0, 0.5],
      lE: [-1.0, 0, -1.1],
      torso: [-0.08],
      head: [-0.16],
      gesto: 'feliz',
      open: true,
    }),
  },
};
