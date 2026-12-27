/**
 * Los botones de un tick en un número de 13 bits, que es lo único que viaja en una pelea online.
 */
import type { InputFrame } from '../engine/types';

const CAMPOS = [
  'left',
  'right',
  'up',
  'down',
  'block',
  'punchLight',
  'punchHeavy',
  'kickLight',
  'kickHeavy',
  'grab',
  'tag',
  'sideIn',
  'sideOut',
] as const satisfies readonly (keyof InputFrame)[];

/** Todos los botones apretados: lo que llegue de afuera se recorta a esto. */
export const TODOS = (1 << CAMPOS.length) - 1;

export const aBits = (input: InputFrame): number =>
  CAMPOS.reduce((bits, campo, i) => (input[campo] ? bits | (1 << i) : bits), 0);

const armados = new Map<number, InputFrame>();

export function deBits(bits: number): InputFrame {
  let input = armados.get(bits);
  if (!input) {
    input = Object.freeze(
      Object.fromEntries(CAMPOS.map((campo, i) => [campo, (bits & (1 << i)) !== 0])),
    ) as unknown as InputFrame;
    armados.set(bits, input);
  }
  return input;
}
