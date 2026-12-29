/** Lo que se lee en el tablero mientras se juega. */
import type { Participante } from '../estado';
import { NOMBRES } from '../juegos/futbol/motor';
import type { Dibujo } from '../juegos/dibujo/motor';
import type { Futbol } from '../juegos/futbol/motor';
import type { Jefe } from '../juegos/jefe/motor';
import type { Reflejos } from '../juegos/reflejos/motor';
import type { Trampas } from '../juegos/trampas/motor';
import type { Cuerpo } from '../motor/comun';
import { CUENTA, TICKS } from '../motor/tipos';
import type { Partida } from '../motor/tipos';

export const reloj = (ticks: number): string => {
  const s = Math.ceil(ticks / TICKS);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

type Con<T> = Partida & { gente?: T[] };

export function estaAfuera(mini: string, p: Partida, i: number): boolean {
  const c = (p as Con<Cuerpo>).gente?.[i];
  return c?.afuera != null || (mini === 'jefe' && (p as Jefe).gente[i]!.llego !== null);
}

/** Un dato al lado del nombre, en los que lo necesitan. */
export function dato(mini: string, p: Partida, i: number): string {
  if (mini === 'trampas') {
    const s = p as Trampas;
    return i === s.malo ? 'Las trampas' : '♥'.repeat(s.gente[i]!.vidas);
  }
  if (mini === 'futbol') return NOMBRES[(p as Futbol).gente[i]!.equipo];
  if (mini === 'dibujo') return `${(p as Dibujo).puntos[i]}`;
  if (mini === 'jefe') return (p as Jefe).gente[i]!.llego !== null ? 'Llegó' : '';
  if (mini === 'reflejos') {
    const c = (p as Reflejos).gente[i]!;
    return c.apurado
      ? 'Se apuró'
      : c.tardo !== null
        ? `${Math.round((c.tardo * 1000) / 60)} ms`
        : '';
  }
  return '';
}

export function cartelDe(
  mini: string,
  p: Partida,
  participantes: readonly Pick<Participante, 'nombre'>[],
): string {
  if (p.fase === 'cuenta') return String(Math.max(1, Math.ceil((CUENTA - p.tick) / TICKS)));
  if (p.fase === 'fin') {
    const ganan = participantes.filter((_, i) => p.puestos![i] === 1).map((x) => x.nombre);
    if (mini === 'futbol') {
      const [a, b] = (p as Futbol).goles;
      return a === b ? '¡Empate!' : `¡Ganó el ${NOMBRES[a > b ? 0 : 1]}!`;
    }
    if (mini === 'trampas' && !ganan.includes(participantes[(p as Trampas).malo]!.nombre))
      return '¡Aguantaron!';
    return ganan.length === 1 ? `¡Ganó ${ganan[0]}!` : '¡Empate!';
  }
  if (p.tick < CUENTA + 40) return '¡Ya!';
  if (mini === 'reflejos') return (p as Reflejos).cartel;
  if (mini === 'futbol') {
    const s = p as Futbol;
    if (s.festejo > 0) return `¡Gol del ${NOMBRES[s.ultimo ?? 0]}!`;
    if (s.alargue && s.quedan! > 27 * TICKS) return 'El que mete, gana';
  }
  return '';
}
