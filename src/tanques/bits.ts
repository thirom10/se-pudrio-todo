/**
 * Lo que aprieta uno en un tick, en un número de 11 bits: es lo único que viaja mientras se juega. El acelerador
 * va en 15 posiciones y el giro en 63, que sobra para un stick.
 */
export interface Mando {
  /** De -1 (marcha atrás) a 1. */
  avanza: number;
  /** De -1 (derecha) a 1 (izquierda). */
  gira: number;
  dispara: boolean;
}

const AVANCE = 7;
const GIRO = 31;

const entero = (v: number, pasos: number) =>
  Math.round(Math.max(-1, Math.min(1, v || 0)) * pasos) + pasos;

export const aBits = ({ avanza, gira, dispara }: Mando): number =>
  (dispara ? 1 : 0) | (entero(avanza, AVANCE) << 1) | (entero(gira, GIRO) << 5);

export const SUELTO = aBits({ avanza: 0, gira: 0, dispara: false });
/** No hay noticias de esa persona: la maneja la CPU. */
export const CPU = 0x8000;

export function deBits(bits: number): Mando {
  return {
    avanza: (((bits >> 1) & 15) - AVANCE) / AVANCE,
    gira: ((bits >> 5) - GIRO) / GIRO,
    dispara: (bits & 1) === 1,
  };
}

/** Lo que llega de afuera se recorta a algo que exista. */
export const limpiar = (bits: number): number =>
  bits === CPU
    ? CPU
    : bits < 2048 && ((bits >> 1) & 15) <= AVANCE * 2 && bits >> 5 <= GIRO * 2
      ? bits
      : SUELTO;
