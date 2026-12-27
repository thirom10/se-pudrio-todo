/**
 * El volante de un tick en un número de 12 bits, que es lo único que viaja mientras se corre: seis
 * botones y el giro en 63 posiciones (sobra para un stick).
 */
import type { Volante } from '../motor/tipos';

const BOTONES = ['acelera', 'frena', 'derrapa', 'turbo', 'poder', 'atras'] as const;
const PASOS = 31;

export const SUELTO = PASOS << BOTONES.length;
/** No hay noticias de esa persona: la maneja la CPU. */
export const CPU = 0x8000;

export const aBits = (v: Volante): number =>
  BOTONES.reduce(
    (bits, b, i) => (v[b] ? bits | (1 << i) : bits),
    (Math.round(Math.max(-1, Math.min(1, v.giro || 0)) * PASOS) + PASOS) << BOTONES.length,
  );

/** Lo que llega de afuera se recorta a algo que exista. */
export const limpiar = (bits: number): number =>
  bits === CPU || (bits & 0xfff) >> BOTONES.length <= PASOS * 2 ? bits & (CPU | 0xfff) : SUELTO;

const armados = new Map<number, Volante>();

export function deBits(bits: number): Volante | 'cpu' {
  if (bits & CPU) return 'cpu';
  let v = armados.get(bits);
  if (!v) {
    const con = (i: number) => (bits & (1 << i)) !== 0;
    v = Object.freeze({
      acelera: con(0),
      frena: con(1),
      derrapa: con(2),
      turbo: con(3),
      poder: con(4),
      atras: con(5),
      giro: ((bits >> BOTONES.length) - PASOS) / PASOS,
    });
    armados.set(bits, v);
  }
  return v;
}
