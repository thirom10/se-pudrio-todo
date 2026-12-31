/** Dónde va lo que comparten el decorado, los carteles y lo que se mueve. */
import { PISO } from '../../escena/cinta';
import type { V3 } from '../../../scenes/encuadres';

/**
 * El tanque de la plaza de los Fundadores, el «plato volador»: el de las peleas a escala real, 26 m
 * de alto y 24 de diámetro.
 */
export const TANQUE = { x: 37, z: 92, escala: 2.55 };

/** La vía corre derecha al lado de la recta, y se pierde en la bruma de las dos puntas. */
export const VIA = { x: -39, separacion: 5, largo: 900 };
export const ANDEN = { x: -31.5, z: 10, largo: 96, ancho: 6 };
/** Pared de la estación que da a la calle. */
export const ESTACION = { x: -23, z: 10, largo: 58 };
/** Las garitas verdes de los colectivos, entre la calle y la estación. */
export const GARITAS = [-38, -26, 44, 56] as const;

/** Frente de cada local de Alem, y hasta dónde sube. */
export const LOCAL = { ancho: 8, alto: 4.6, lejos: 1.7 };

export const ARROYO = { x: 128, z: -94 };
export const OMBU: V3 = [328, PISO, -22];
export const MOLINO: V3 = [330, PISO, -62];
export const RANCHO: V3 = [294, PISO, -106];
export const ANTENAS: readonly V3[] = [
  [170, PISO, -44],
  [128, PISO, -42],
  [196, PISO, -128],
];
