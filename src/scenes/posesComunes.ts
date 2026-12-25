/** Lo que comparten las poses propias de cada personaje (`posesMateo.ts`, `posesWorkill.ts`...). Puro. */
import type { Pose, Rot } from './poses';

export interface PoseDeGuion {
  pose: (t: number) => Pose;
  /** Qué tan rápido llega a la pose; default 10. */
  rapidez?: number;
  /** Qué tan rápido se acuesta o se para; default 6. */
  caida?: number;
}

/** Los dos brazos iguales, en espejo, a partir del izquierdo. */
export const brazos = (hombro: Rot, codo: Rot): Pose => {
  const der = ([x, y = 0, z = 0]: Rot): Rot => [x, -y, -z];
  return { lS: hombro, lE: codo, rS: der(hombro), rE: der(codo) };
};

/** Parado tranquilo, un pie apenas adelante. */
export const PIERNAS: Pose = {
  lH: [-0.2, 0, 0.14],
  lK: [0.22],
  rH: [0.06, 0, -0.14],
  rK: [0.2],
};
