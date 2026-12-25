/**
 * Poses del selector de personajes: cada uno espera a su manera y festeja cuando lo eligen. Puro.
 * Un personaje sin entrada propia queda en guardia y festeja con los brazos arriba.
 */
import { mezclar, poseEscena } from './poses';
import type { Pose } from './poses';

/** Bien plantado, piernas abiertas. */
const PLANTADO: Pose = {
  lH: [-0.12, 0, 0.2],
  lK: [0.16],
  rH: [0.02, 0, -0.2],
  rK: [0.16],
};

/** Vaso a la altura del pecho y la otra mano en la cintura. */
const CON_VASO: Pose = {
  ...PLANTADO,
  rS: [-0.62, 0, -0.42],
  rE: [-1.5],
  lS: [0.32, 0, 0.78],
  lE: [-0.5, 0, -1.5],
  torso: [-0.04, 0.08],
  head: [0.02, -0.08],
  gesto: 'furia',
};
const TOMANDO: Pose = {
  ...CON_VASO,
  rS: [-1.3, 0, -0.42],
  rE: [-2.05, 0, 0.3],
  torso: [-0.12, 0.05],
  head: [-0.22, -0.28],
  gesto: 'feliz',
  open: true,
};
const SALUD: Pose = {
  ...PLANTADO,
  rS: [-2.2, 0, -0.04],
  rE: [-0.62],
  lS: [-0.5, 0, 0.75],
  lE: [-2.0],
  torso: [-0.14, 0.18],
  head: [-0.2],
  gesto: 'feliz',
  open: true,
};

/** Paf en la mano, cerca de la cara, y la otra en el bolsillo del buzo. */
const CON_PAF: Pose = {
  ...PLANTADO,
  lH: [-0.2, 0, 0.12],
  rH: [0.1, 0, -0.12],
  rS: [-0.55, 0, -0.34],
  rE: [-1.95],
  lS: [0.08, 0, 0.3],
  lE: [-1.0, 0, -1.0],
  torso: [0.08, -0.06],
  head: [0.02, 0.1],
  gesto: 'furia',
};
const PUFF: Pose = {
  ...CON_PAF,
  rS: [-1.12, 0, -0.08],
  rE: [-2.05, 0, 0.72],
  torso: [-0.06, 0],
  head: [-0.1, -0.16],
  gesto: undefined,
  open: true,
};
const VAMOS: Pose = {
  ...CON_PAF,
  rS: [-1.95, 0, -0.2],
  rE: [-0.95],
  lS: [-0.9, 0, 0.5],
  lE: [-2.2],
  torso: [-0.1, 0.1],
  head: [-0.12],
  open: true,
};

/** Helado en la mano y la otra en el bolsillo, tranquilo. */
const CON_HELADO: Pose = {
  ...PLANTADO,
  rS: [-0.5, 0, -0.34],
  rE: [-1.62],
  lS: [0.14, 0, 0.3],
  lE: [-0.75, 0, -0.75],
  torso: [-0.03, 0.05],
  head: [0.04, -0.06, 0.04],
  gesto: 'feliz',
};
const LENGUETAZO: Pose = {
  ...CON_HELADO,
  rS: [-1.02, 0, -0.16],
  rE: [-1.78, 0, 0.42],
  torso: [0.03, 0.02],
  head: [0.14, -0.14, 0.06],
  gesto: 'dormido',
  open: true,
};
/** La mano adelante como frenando a uno: su palmazo de sumo. */
const PALMAZO: Pose = {
  ...CON_HELADO,
  lH: [-0.85, 0, 0.36],
  lK: [1.05],
  rH: [-0.5, 0, -0.36],
  rK: [1.0],
  lS: [-1.5, 0, -0.06],
  lE: [-0.12],
  rS: [-0.62, 0, -0.62],
  rE: [-1.9],
  torso: [0.1, -0.3],
  head: [-0.06, 0.26],
  gesto: 'furia',
  open: true,
  palmas: true,
};

/** La lata en la mano y el pulgar en el bolsillo, con el cigarro en la boca. */
const CON_LATA: Pose = {
  ...PLANTADO,
  rS: [-0.5, 0, -0.38],
  rE: [-1.55],
  lS: [0.16, 0, 0.42],
  lE: [-0.85, 0, -0.9],
  torso: [-0.07, 0.06],
  head: [-0.03, -0.08, 0.03],
};
/** Brindis corto, sin sacarse el cigarro. */
const BRINDANDO: Pose = {
  ...CON_LATA,
  rS: [-1.45, 0, -0.16],
  rE: [-1.0],
  torso: [-0.1, 0.12],
  head: [-0.12, -0.1],
  gesto: 'feliz',
};
/** La panza adelante de todo. */
const PANZAZO: Pose = {
  ...CON_LATA,
  lH: [-0.5, 0, 0.24],
  lK: [0.75],
  rH: [0.35, 0, -0.24],
  rK: [0.45],
  rS: [-2.35, 0, -0.35],
  rE: [-0.5],
  lS: [0.3, 0, 1.0],
  lE: [-1.2],
  torso: [-0.34, 0.1],
  head: [0.16],
  gesto: 'furia',
  open: true,
};

/** La llave fija en la mano, derecha, y la otra en la cintura. */
const CON_LLAVE: Pose = {
  ...PLANTADO,
  rS: [-0.42, 0, -0.32],
  rE: [-1.45],
  lS: [0.32, 0, 0.72],
  lE: [-0.55, 0, -1.5],
  torso: [-0.03, 0.06],
  head: [0.02, -0.06],
};
/** La hace girar y la vuelve a agarrar, siguiéndola con la mirada. */
const MALABAR: Pose = {
  ...CON_LLAVE,
  rS: [-0.72, 0, -0.3],
  rE: [-1.35],
  torso: [-0.08, 0.08],
  head: [-0.28, -0.12],
  gesto: 'feliz',
};
/** La grulla. */
const GRULLA: Pose = {
  lH: [0, 0, 0.02],
  lK: [0.04],
  rH: [-1.6, 0, -0.02],
  rK: [1.7],
  lS: [-0.12, 0, 1.92],
  lE: [-0.35, 0, 0.75],
  rS: [-0.12, 0, -1.92],
  rE: [-0.35, 0, -0.75],
  torso: [-0.03],
  gesto: 'furia',
  open: true,
};

interface Estilo {
  espera: Pose;
  /** Lo que hace cada tanto mientras espera (tomar, darse un puff). */
  cada: Pose;
  festejo: Pose;
  /** Segundos entre un gesto y el otro, y cuánto dura. */
  ciclo: number;
  dura: number;
}

const ESTILOS: Readonly<Record<string, Estilo>> = {
  thiago: { espera: CON_VASO, cada: TOMANDO, festejo: SALUD, ciclo: 5.5, dura: 1.7 },
  juan: { espera: CON_PAF, cada: PUFF, festejo: VAMOS, ciclo: 4.4, dura: 1.2 },
  mariano: { espera: CON_LLAVE, cada: MALABAR, festejo: GRULLA, ciclo: 4.6, dura: 1.5 },
  mateo: { espera: CON_HELADO, cada: LENGUETAZO, festejo: PALMAZO, ciclo: 4.8, dura: 1.5 },
  workill: { espera: CON_LATA, cada: BRINDANDO, festejo: PANZAZO, ciclo: 5.2, dura: 1.6 },
};

/** Cuánto lleva haciendo su gesto, de 0 (nada) a 1 (de lleno). `t`: segundos desde que apareció. */
export function gestoDe(id: string, t: number): number {
  const e = ESTILOS[id];
  if (!e) return 0;
  // Arranca un segundo y medio después de aparecer, así el gesto se ve sin esperar todo el ciclo.
  const s = ((((t - 1.5) % e.ciclo) + e.ciclo) % e.ciclo) / e.dura;
  if (t < 1.5 || s >= 1) return 0;
  const k = Math.min(1, Math.sin(s * Math.PI) * 1.7);
  return k * k * (3 - 2 * k);
}

export function poseDeSeleccion(id: string, t: number, festeja: boolean): Pose {
  const e = ESTILOS[id];
  const respira = Math.sin(t * 2.4);
  const base = festeja
    ? (e?.festejo ?? poseEscena('win', t))
    : e
      ? mezclar(e.espera, e.cada, gestoDe(id, t))
      : { ...PLANTADO, ...poseEscena('stand', t) };
  const [x = 0, y = 0, z = 0] = base.torso ?? [];
  return {
    ...base,
    torso: [x + respira * 0.018, y + Math.sin(t * 0.9) * 0.04, z],
    hy: (base.hy ?? 0) - 0.02 + respira * 0.006,
  };
}
