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

/** Campo visual vertical de la cámara de pelea (grados), el del `Canvas` de `Arena`. */
export const FOV_PELEA = 45;
/** Alto del luchador más el pelo, desde los pies (m). */
const ALTO_LUCHADOR = 2;
const MARGEN = 0.25;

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
  // S2: si alguien salta, sube la mira y se aleja lo justo para que entre entero (pies y cabeza).
  const alto = Math.max(0, m.p1.y, m.p2.y);
  const arriba = alto + ALTO_LUCHADOR + MARGEN;
  const miraY = Math.max(1.2, arriba / 2);
  const tan = Math.tan(((FOV_PELEA / 2) * Math.PI) / 180);
  const zVertical = (Math.max(arriba - miraY, miraY + MARGEN) * 1.12) / tan;
  const z = Math.max(3.4, separacion * 0.95 + 1.2, alto > 0 ? zVertical : 0);
  const enAire = m.p1.airborne || m.p2.airborne;
  return {
    pos: [medio, miraY + 0.45, z],
    mira: [medio, miraY, 0],
    k: m.phase !== 'fighting' ? 1.5 : enAire ? 7 : 4,
  };
}

/** ¿El punto (x, y) en el plano de la pelea entra verticalmente en el cuadro del encuadre? */
export function entraEnCuadro(e: Encuadre, y: number, fov = FOV_PELEA): boolean {
  const dz = e.pos[2];
  const centro = Math.atan2(e.mira[1] - e.pos[1], e.pos[2] - e.mira[2]);
  const angulo = Math.atan2(y - e.pos[1], dz);
  return Math.abs(angulo - centro) <= ((fov / 2) * Math.PI) / 180;
}
