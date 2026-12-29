/** Derivaciones puras del HUD a partir del estado del motor. */
import { NO_TIME_LIMIT } from '../engine/constants';
import { TICKS_PER_SECOND } from '../engine/types';
import type { FighterSnapshot, MatchState } from '../engine/types';

const acotar = (v: number) => Math.max(0, Math.min(100, v));

export function porcentajeVida(f: Pick<FighterSnapshot, 'health' | 'maxHealth'>): number {
  if (!(f.maxHealth > 0)) return 0;
  return acotar((f.health / f.maxHealth) * 100);
}

/** Barra de X-ray en %; `meter` puede faltar hasta que llegue la rama del motor. */
export function porcentajeBarra(f: Pick<FighterSnapshot, 'meter'>): number {
  return Math.round(acotar((f.meter ?? 0) * 100));
}

export const sinReloj = (m: MatchState): boolean => m.roundTicksLimit === NO_TIME_LIMIT;

export function segundosRestantes(m: MatchState): number {
  return Math.max(0, Math.ceil((m.roundTicksLimit - m.roundTicks) / TICKS_PER_SECOND));
}

/** Golpes seguidos que metió `jugador`: el motor los cuenta en el que los recibe. Desde 2. */
export function comboDe(m: MatchState, jugador: 1 | 2): number {
  const rival = jugador === 1 ? m.p2 : m.p1;
  return rival.comboCount > 1 ? rival.comboCount : 0;
}

/** Ticks que se ve el cartel "X-RAY" al arrancar la cinemática (~0,7 s). */
export const TICKS_CARTEL_XRAY = 42;
