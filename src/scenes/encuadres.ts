/** Encuadres de cámara puros (posición y punto al que mira). */
import type { MatchState } from '../engine/types';

export type V3 = [number, number, number];
export interface Encuadre {
  pos: V3;
  mira: V3;
  /** Rapidez del seguimiento. */
  k: number;
  /** Temblor pedido por el encuadre (efecto `temblor` de los guiones), 0 a 1. */
  temblor?: number;
}

const acotar = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Cámara de costado de la pelea, siguiendo el punto medio y alejándose si se separan. */
export function encuadrePelea(m: MatchState): Encuadre {
  const cin = m.cinematic;
  if (cin) {
    // X-ray: zoom sobre el que lo recibe.
    const def = cin.attacker === 1 ? m.p2 : m.p1;
    const progreso = cin.length > 0 ? cin.tick / cin.length : 0;
    const z = 2.6 - Math.min(1, progreso * 2) * 0.8;
    return { pos: [def.x - def.facing * 0.4, 1.6, z], mira: [def.x, 1.25 + def.y, 0], k: 5 };
  }
  const medio = acotar((m.p1.x + m.p2.x) / 2, -3.2, 3.2);
  const separacion = Math.abs(m.p1.x - m.p2.x) + 2.8;
  const z = Math.max(3.4, separacion * 0.95 + 1.2);
  return { pos: [medio, 1.65, z], mira: [medio, 1.2, 0], k: m.phase === 'fighting' ? 4 : 1.5 };
}
