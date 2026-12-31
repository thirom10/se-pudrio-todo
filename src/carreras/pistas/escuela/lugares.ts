/** Dónde va lo que comparten el decorado, los carteles y lo que se mueve. */
import type { V3 } from '../../../scenes/encuadres';
import { PISO } from '../../escena/cinta';
import { Terreno } from '../../escena/terreno';
import type { Pista } from '../../motor/tipos';

/** El frente de la Técnica, al lado de la largada: el mismo de las peleas, más grande. */
export const FRENTE = { s: 26, escala: 1.35 };

export function lugarDelFrente(pista: Pista): { pos: V3; giro: number } {
  const { x, z, giro } = new Terreno(pista).costado(FRENTE.s, 1, -0.5);
  return { pos: [x, PISO, z], giro };
}

/** El fondo del frente, que da al patio: ahí está el mural. */
export const MURAL = { x: 22.4, z: 18 };

/** El patio del acto, entre el pasillo y la cancha. */
export const ACTO = { x: 104, z: 63 };
export const MASTIL: V3 = [84, PISO, 74];

/** El taller, y el playón de fútbol. */
export const TALLER = { x: 58, z: -40, ancho: 34, fondo: 18, alto: 6 };
export const PLAYON = { x: 122, z: -34 };

/** El kiosco de enfrente. */
export const KIOSCO = { s: 52, lado: -1 } as const;

/** La pared del pasillo, desde donde termina lo que ocupa la pista. */
export const PARED = 2.3;
export const TECHO = 8;
/** Largo de cada módulo del pasillo: un aula cada dos. */
export const MODULO = 4;
