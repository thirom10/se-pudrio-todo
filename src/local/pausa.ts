/** Si se fue un control que se estaba usando, el juego se pausa. */
import type { EstadoMando } from '../ui/mandos';
import { sinControl } from './controles';
import { useLocal } from './estado';

/** Con uno solo alcanza con que se vaya cualquiera; de a varios, el de alguno que lo tenía. */
export function hayQuePausar(
  cuantos: number,
  ahora: readonly EstadoMando[],
  antes: readonly EstadoMando[],
): boolean {
  if (cuantos < 2) return ahora.length < antes.length;
  const controles = useLocal.getState().jugadores.map((j) => j.control);
  const faltaban = sinControl(controles, antes);
  return sinControl(controles, ahora).some((i) => !faltaban.includes(i));
}
