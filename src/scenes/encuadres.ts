/** Encuadres de cámara puros (posición y punto al que mira). */
import { flatten } from '../engine/depth';
import type { MatchState } from '../engine/types';
import { vueloKO } from '../ui/impacto';

export type V3 = [number, number, number];
export interface Encuadre {
  pos: V3;
  mira: V3;
  /** Rapidez del seguimiento. */
  k: number;
  /** Temblor pedido por el encuadre (efecto `temblor` de los guiones), 0 a 1. */
  temblor?: number;
  /** Campo visual en grados; default `FOV_PELEA`. */
  fov?: number;
  /** Inclinación en radianes. */
  inclina?: number;
}

/** Campo visual vertical de la cámara de pelea (grados), el del `Canvas` de `Arena`. */
export const FOV_PELEA = 45;
/** Alto del luchador más el pelo, desde los pies (m). */
const ALTO_LUCHADOR = 2;
const MARGEN = 0.25;

const acotar = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Cámara de costado de la pelea, siguiendo el punto medio y alejándose si se separan. */
export function encuadrePelea(m: MatchState, koDeXray = false): Encuadre {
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
  // K.O.: se acerca y baja para mirar al que quedó en el piso.
  if (m.phase !== 'fighting' && (m.p1.health <= 0 || m.p2.health <= 0)) {
    // Los dos en cuadro contando el vuelo del que cayó y que queda acostado.
    const x1 = m.p1.x + (koDeXray ? 0 : vueloKO(m, 1, 9).dx);
    const x2 = m.p2.x + (koDeXray ? 0 : vueloKO(m, 2, 9).dx);
    const x = acotar((x1 + x2) / 2, -3.2, 3.2);
    const lejos = Math.max(3.6, (Math.abs(x1 - x2) + 3.4) * 0.95);
    return { pos: [x, 1.15, lejos], mira: [x, 0.95, 0], k: 2.6 };
  }
  const enAire = m.p1.airborne || m.p2.airborne;
  return {
    pos: [medio, miraY + 0.45, z],
    mira: [medio, miraY, 0],
    k: m.phase !== 'fighting' ? 1.5 : enAire ? 7 : 4,
  };
}

/** Cuánto más arriba va la cámara en la 3D: se ve el piso y lo que hay adelante no tapa los pies. */
const ALTURA_3D = 0.75;
/** Con la pared encima sube todavía más. */
const ALTURA_CONTRA_EL_BORDE = 0.7;

/**
 * Cámara de la pelea 3D: la misma de costado pero más alta y sin topes, relativa al punto medio entre
 * los dos (`Camara` la ubica en el mundo). `borde` es de 0 a 1, qué tan pegada está la pared.
 */
export function encuadrePelea3d(m: MatchState, koDeXray = false, borde = 0): Encuadre {
  const plano = flatten(m);
  const medio = (plano.p1.x + plano.p2.x) / 2;
  const correr = (f: MatchState['p1']) => ({ ...f, x: f.x - medio });
  const e = encuadrePelea({ ...plano, p1: correr(plano.p1), p2: correr(plano.p2) }, koDeXray);
  if (m.cinematic) return e;
  const [x, y, z] = e.pos;
  const sube = (ALTURA_3D + borde * ALTURA_CONTRA_EL_BORDE) * (m.phase === 'fighting' ? 1 : 0.7);
  return { ...e, pos: [x, y + sube, z] };
}

/** ¿El punto (x, y) en el plano de la pelea entra verticalmente en el cuadro del encuadre? */
export function entraEnCuadro(e: Encuadre, y: number, fov = FOV_PELEA): boolean {
  const dz = e.pos[2];
  const centro = Math.atan2(e.mira[1] - e.pos[1], e.pos[2] - e.mira[2]);
  const angulo = Math.atan2(y - e.pos[1], dz);
  return Math.abs(angulo - centro) <= ((fov / 2) * Math.PI) / 180;
}
