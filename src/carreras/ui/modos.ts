/** Cómo se llama cada modo en los menús. */
import type { Modo } from '../motor/tipos';

export const MODOS: readonly (readonly [Modo, string])[] = [
  ['carrera', 'Carrera'],
  ['eliminacion', 'Eliminación'],
  ['contrarreloj', 'Contra el reloj'],
];
