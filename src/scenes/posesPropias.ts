/**
 * Poses de cinemática propias de cada personaje, por nombre. `poseDeGuion` las busca acá antes que en
 * `poses.ts`: para otro personaje, sumar su archivo a la lista. Puro.
 */
import type { PoseDeGuion } from './posesComunes';
import { POSES_MARIANO } from './posesMariano';
import { POSES_MATEO } from './posesMateo';
import { POSES_WORKILL } from './posesWorkill';

export const POSES_PROPIAS: Readonly<Record<string, PoseDeGuion>> = {
  ...POSES_MARIANO,
  ...POSES_MATEO,
  ...POSES_WORKILL,
};
