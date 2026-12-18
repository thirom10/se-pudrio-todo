/**
 * Línea de tiempo de la fase `victoria` (issue #31): primero el cartel "¡GANA X!" con el anuncio
 * y después el `final.guion` del ganador. Puro; el reloj lo avanza `Victoria.tsx`.
 */
import type { Guion } from '../characters/ficha';

/** Ticks del cartel "¡GANA X!" antes de que arranque el guion (1,8 s, como el prototipo). */
export const TICKS_CARTEL = 108;

export interface FaseVictoria {
  /** Se ve el cartel "¡GANA X!". */
  cartel: boolean;
  /** Tick del guion del ganador que hay que mostrar. */
  tickGuion: number;
  /** Escena terminada o saltada: se ven los botones. */
  fin: boolean;
}

/** Ticks totales de la victoria: cartel más guion (sin guion, sólo el cartel). */
export function duracionVictoria(guion: Guion | null): number {
  return TICKS_CARTEL + (guion?.duracion ?? 0);
}

/** Qué mostrar en el tick `t` de la victoria; `terminada` salta al estado final del guion. */
export function faseVictoria(t: number, guion: Guion | null, terminada: boolean): FaseVictoria {
  const duracion = guion?.duracion ?? 0;
  if (terminada) return { cartel: false, tickGuion: duracion, fin: true };
  return {
    cartel: t < TICKS_CARTEL,
    tickGuion: Math.max(0, Math.min(duracion, t - TICKS_CARTEL)),
    fin: false,
  };
}
