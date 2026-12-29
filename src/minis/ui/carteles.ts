/** Lo que se lee en el tablero mientras se juega. */
import type { Participante } from '../estado';
import { NOMBRES } from '../juegos/futbol/motor';
import type { Cafe } from '../juegos/cafe/motor';
import { VUELTAS, vueltaDe } from '../juegos/carrera/motor';
import type { Carrera } from '../juegos/carrera/motor';
import type { Colores } from '../juegos/color/motor';
import type { Dibujo } from '../juegos/dibujo/motor';
import type { Futbol } from '../juegos/futbol/motor';
import type { Jefe } from '../juegos/jefe/motor';
import { TIRADAS, metros } from '../juegos/lanzamiento/motor';
import type { Lanzamiento } from '../juegos/lanzamiento/motor';
import type { Latas } from '../juegos/lata/motor';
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
  if (mini === 'jefe' || mini === 'cafe' || mini === 'carrera')
    return (p as Jefe | Cafe | Carrera).gente[i]!.llego !== null;
  return c?.afuera != null;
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
  if (mini === 'cafe') {
    const c = (p as Cafe).gente[i]!;
    return c.llego !== null ? 'Llegó' : c.vuelve ? 'Vuelve' : `${Math.ceil(c.cafe * 100)} %`;
  }
  if (mini === 'carrera') {
    const c = (p as Carrera).gente[i]!;
    return c.llego !== null ? 'Llegó' : `Vuelta ${vueltaDe(c)}/${VUELTAS}`;
  }
  if (mini === 'lata') return '♥'.repeat((p as Latas).gente[i]!.vidas);
  if (mini === 'lanzamiento') {
    const { mejor } = (p as Lanzamiento).gente[i]!;
    return mejor > 0 ? metros(mejor) : '';
  }
  if (mini === 'color') return `${(p as Colores).puntos[i]}`;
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
  if (mini === 'lanzamiento') {
    const s = p as Lanzamiento;
    return s.momento === 'apunta' && s.lleva < 60 ? `Tiro ${s.tirada + 1} de ${TIRADAS}` : '';
  }
  if (mini === 'futbol') {
    const s = p as Futbol;
    if (s.festejo > 0) return `¡Gol del ${NOMBRES[s.ultimo ?? 0]}!`;
    if (s.alargue && s.quedan! > 27 * TICKS) return 'El que mete, gana';
  }
  return '';
}
