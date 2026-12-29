/** Lo que se puede elegir en los renglones del menú y de la sala. */
import { personajesJugables } from '../../characters/registro';
import { CANTIDADES, METAS } from '../estado';
import type { Dificultad } from '../motor/tipos';

export const PERSONAJES = personajesJugables.map((f) => [f.id, f.nombre] as const);
/** Contra la CPU. */
export const CUANTOS = CANTIDADES.map(
  (n) => [String(n), n === 2 ? 'Uno solo' : `${n - 1} rivales`] as const,
);
export const RONDAS = METAS.map((n) => [String(n), `El primero que gana ${n} rondas`] as const);
export const DIFICULTADES: readonly (readonly [Dificultad, string])[] = [
  ['facil', 'Fácil'],
  ['normal', 'Normal'],
  ['dificil', 'Difícil'],
];
export { VELOCIDADES } from '../mirada';
/** Online: con cuántos se completa con la CPU. */
export const RELLENO = [
  ['0', 'Nadie'],
  ...[4, 6, 8].map((n) => [String(n), `CPU hasta ser ${n}`] as const),
] as const;
