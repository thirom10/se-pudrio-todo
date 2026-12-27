/**
 * Pelea 3D: de la pelea vista de costado al mundo. Las cuentas de cámara y de efectos se hacen como
 * en la clásica (X a la derecha de la pantalla, Z hacia la cámara, los dos en Z = 0) y esto las ubica.
 * En la clásica no cambia nada.
 */
import { lineOffset } from '../engine/depth';
import type { FighterSnapshot, FloorVector, MatchState } from '../engine/types';
import { altoDelPiso } from '../stages/fichaEscenario';
import type { FichaEscenario } from '../stages/fichaEscenario';

export interface Marco {
  /** La derecha de la pantalla. */
  eje: FloorVector;
  /** Cuánto está corrida la línea de la pelea hacia la cámara. */
  corrida: number;
  /** Giro en Y que lleva la X del mundo al eje. */
  giro: number;
}

export const DE_FRENTE: Marco = { eje: { x: 1, z: 0 }, corrida: 0, giro: 0 };

export const giroDe = (eje: FloorVector): number => Math.atan2(-eje.z, eje.x);

export function marcoDe(m: MatchState | undefined): Marco {
  if (!m?.depth) return DE_FRENTE;
  return { eje: m.depth.axis, corrida: lineOffset(m), giro: giroDe(m.depth.axis) };
}

/** Un punto (x a la derecha, z hacia la cámara) en el mundo. */
export function alMundo({ eje, corrida }: Marco, x: number, z = 0): FloorVector {
  const n = z + corrida;
  return { x: x * eje.x - n * eje.z, z: x * eje.z + n * eje.x };
}

/** Una velocidad, que no depende de dónde está. */
export const rumboAlMundo = ({ eje }: Marco, x: number, z: number): FloorVector => ({
  x: x * eje.x - z * eje.z,
  z: x * eje.z + z * eje.x,
});

/** Para dónde mira, como giro en Y del modelo (0 = hacia +Z). */
export const rumboDe = (f: FighterSnapshot): number | undefined =>
  f.depth && Math.atan2(f.depth.look.x, f.depth.look.z);

/** El camino más corto de un ángulo a otro. */
export function vueltaCorta(desde: number, hasta: number): number {
  const d = (hasta - desde) % (Math.PI * 2);
  return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d;
}

/** Alto del piso donde está parado alguien o algo; 0 en la clásica. */
export const pisoEn = (ficha: FichaEscenario, x: number, z: number | undefined): number =>
  z === undefined ? 0 : altoDelPiso(ficha, x, z);
