/**
 * Loop de paso fijo a 60 Hz. `requestAnimationFrame` entrega un `dt` variable; esto lo
 * acumula y dice cuántos `step` del motor corresponden. Si el navegador se trabó (pestaña en
 * segundo plano, GC largo), corre como mucho `MAX_TICKS_POR_FRAME` y tira el resto del atraso
 * para no entrar en la espiral de muerte.
 */
import { TICKS_PER_SECOND } from '../engine/types';

/** Duración de un tick en segundos. */
export const PASO = 1 / TICKS_PER_SECOND;
/** Ticks máximos por frame antes de descartar el atraso. */
export const MAX_TICKS_POR_FRAME = 5;

export interface Avance {
  /** Cuántas veces llamar a `step` en este frame. */
  ticks: number;
  /** Tiempo sobrante para el próximo frame, en segundos. */
  acumulado: number;
}

export function avanzar(acumulado: number, dt: number): Avance {
  if (!Number.isFinite(dt) || dt <= 0) return { ticks: 0, acumulado };
  let total = acumulado + dt;
  let ticks = 0;
  while (total >= PASO && ticks < MAX_TICKS_POR_FRAME) {
    total -= PASO;
    ticks += 1;
  }
  // Atrasado de más: se descarta lo que sobra en vez de arrastrarlo.
  if (ticks === MAX_TICKS_POR_FRAME && total >= PASO) total = 0;
  return { ticks, acumulado: total };
}
