/** Lo que se puede elegir en los renglones del menú y de la sala. */
import { personajesJugables } from '../../characters/registro';
import { escenarios } from '../../stages/registro';
import { CANTIDADES, TIEMPOS } from '../estado';

export const PERSONAJES = personajesJugables.map((f) => [f.id, f.nombre] as const);
export const ESCENARIOS = escenarios.map((e) => [e.id, e.nombre] as const);
export const CUANTO_DURA = TIEMPOS.map(
  (s) => [String(s), s === 0 ? 'Sin límite' : s === 60 ? '1 minuto' : `${s / 60} minutos`] as const,
);
/** Contra la CPU. */
export const CUANTOS = CANTIDADES.map(
  (n) => [String(n), n === 2 ? 'Uno solo' : `${n - 1} rivales`] as const,
);
/** Online: con cuántos se completa con la CPU. */
export const RELLENO = [
  ['0', 'Nadie'],
  ...[4, 6, 8].map((n) => [String(n), `CPU hasta ser ${n}`] as const),
] as const;
