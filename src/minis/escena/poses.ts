/** Las poses que no están en las peleas. */
import type { Pose } from '../../scenes/poses';

/** La embestida del sumo: agachado, con las manos para adelante. */
export const EMBISTE: Pose = {
  lS: [-1.5, 0, 0.12],
  lE: [-0.25],
  rS: [-1.5, 0, -0.12],
  rE: [-0.25],
  torso: [0.55],
  head: [-0.4],
  lH: [-0.9, 0, 0.15],
  lK: [1],
  rH: [0.45, 0, -0.15],
  rK: [0.35],
  hy: -0.12,
  gesto: 'furia',
  open: true,
  palmas: true,
};
/** Con algo en la mano que quema. */
export const conElBug = (paso: Pose, t: number): Pose => ({
  ...paso,
  lS: [-2.7, 0, 0.35 + Math.sin(t * 20) * 0.08],
  lE: [-0.35],
  rS: [-2.7, 0, -0.35 - Math.sin(t * 20) * 0.08],
  rE: [-0.35],
  gesto: 'asombro',
  open: true,
});
export const SALTA: Pose = {
  lS: [-2.2, 0, 0.5],
  lE: [-0.4],
  rS: [-2.2, 0, -0.5],
  rE: [-0.4],
  lH: [-0.9, 0, 0.1],
  lK: [1.2],
  rH: [-0.3, 0, -0.1],
  rK: [0.9],
  torso: [-0.05],
  suelto: true,
};
/** Se cae al vacío. */
export const cae = (t: number): Pose => ({
  ...SALTA,
  lS: [-2.6 + Math.sin(t * 22) * 0.5, 0, 0.9],
  rS: [-2.6 - Math.sin(t * 22) * 0.5, 0, -0.9],
  lH: [-0.6 + Math.sin(t * 18) * 0.5, 0, 0.2],
  rH: [-0.6 - Math.sin(t * 18) * 0.5, 0, -0.2],
  gesto: 'asombro',
  open: true,
});
export const PATEA: Pose = {
  lS: [-0.7, 0, 0.8],
  lE: [-0.5],
  rS: [0.5, 0, -0.6],
  rE: [-0.5],
  torso: [-0.2],
  lH: [0.2, 0, 0.06],
  lK: [0.25],
  rH: [-1.25, 0, -0.04],
  rK: [0.1],
};
/** Congelado a mitad de paso, haciéndose el que trabaja. */
export const DISIMULA: Pose = {
  lS: [-0.9, 0, 0.12],
  lE: [-1.2],
  rS: [-0.9, 0, -0.12],
  rE: [-1.2],
  torso: [0.05],
  head: [0.1],
  gesto: 'asombro',
};
export const RETADO: Pose = {
  lS: [0.05, 0, 0.12],
  rS: [0.05, 0, -0.12],
  torso: [0.28],
  head: [0.5],
  gesto: 'dolor',
};
/** Con el dedo listo sobre el botón, y tocándolo. */
export const LISTO: Pose = {
  lS: [-0.2, 0, 0.4],
  lE: [-1.5],
  rS: [-1.1, 0, 0.1],
  rE: [-0.9],
  torso: [0.18],
  head: [0.05],
  hy: -0.05,
  gesto: 'furia',
};
export const TOCO: Pose = { ...LISTO, rS: [-0.75, 0, 0.1], rE: [-0.35], torso: [0.42], hy: -0.08 };
/** Le da con las dos manos. */
export const EMPUJA: Pose = {
  ...EMBISTE,
  lS: [-1.45, 0, 0.05],
  lE: [-0.02],
  rS: [-1.45, 0, -0.05],
  rE: [-0.02],
  torso: [0.32],
  head: [-0.2],
};
/** Lo empujaron: se va para atrás agitando los brazos. */
export const tropieza = (t: number): Pose => ({
  lS: [-1.2 + Math.sin(t * 24) * 0.7, 0, 1.1],
  lE: [-0.3],
  rS: [-1.2 - Math.sin(t * 24) * 0.7, 0, -1.1],
  rE: [-0.3],
  torso: [-0.38],
  head: [0.25],
  lH: [-0.75, 0, 0.15],
  lK: [0.4],
  rH: [0.1, 0, -0.12],
  rK: [0.5],
  gesto: 'asombro',
  open: true,
});
/** Plantado: bien abajo y con los pies separados. */
export const PLANTADO: Pose = {
  lS: [-0.7, 0, 0.55],
  lE: [-1.5],
  rS: [-0.7, 0, -0.55],
  rE: [-1.5],
  torso: [0.3],
  head: [-0.2],
  hy: -0.2,
  lH: [-0.75, 0, 0.5],
  lK: [1.05],
  rH: [-0.75, 0, -0.5],
  rK: [1.05],
  gesto: 'furia',
};
/** Con algo (o alguien) arriba de la cabeza: las piernas siguen caminando. */
export const cargando = (paso: Pose): Pose => ({
  ...paso,
  lS: [-2.85, 0, 0.22],
  lE: [-0.35],
  rS: [-2.85, 0, -0.22],
  rE: [-0.35],
  torso: [-0.06],
  head: [-0.1],
  palmas: true,
  gesto: 'furia',
});
