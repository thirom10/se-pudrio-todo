/** Quién está dónde, para dónde mira y a quién le apunta. */
import { faceTo, FRONT_LINE, length } from '../../engine/depth';
import type { Fighter } from '../../engine/fighter';
import type { FloorVector, InputFrame } from '../../engine/types';
import { ALCANCE_FIJO, APEGO } from './constantes';
import type { Peleador, Pelea } from './tipos';

/** En pie o por levantarse: sigue en la pelea. */
export const vive = (p: Peleador): boolean => p.f.state !== 'ko';

export const cuantosViven = (s: Pelea): number =>
  s.peleadores.reduce((n, p) => n + (vive(p) ? 1 : 0), 0);

export const distancia = (a: FloorVector, b: FloorVector): number => length(b.x - a.x, b.z - a.z);

/** Hacia dónde mira, de largo 1. */
export const mirada = (f: Fighter): FloorVector => {
  const l = f.line ?? FRONT_LINE;
  return { x: l.x * f.facing, z: l.z * f.facing };
};

/** Lo da vuelta hacia un punto. */
export const mirarA = (f: Fighter, punto: FloorVector): void => faceTo(f, punto, FRONT_LINE);

/** Lo da vuelta hacia una dirección. */
export const mirarHacia = (f: Fighter, d: FloorVector): void =>
  faceTo(f, { x: f.x + d.x, z: f.z + d.z }, FRONT_LINE);

/** Coseno del ángulo entre `d` (de largo 1) y donde está `b` visto desde `a`. */
export const coseno = (a: FloorVector, b: FloorVector, d: FloorVector): number => {
  const l = distancia(a, b);
  return l < 1e-6 ? 1 : ((b.x - a.x) * d.x + (b.z - a.z) * d.z) / l;
};

const DIAGONAL = Math.SQRT1_2;

/** Para dónde aprieta, de largo 1: la derecha de la pantalla es +x y abajo es +z, hacia la cámara. */
export const direccionDe = (i: InputFrame): FloorVector | null => {
  const x = (i.right ? 1 : 0) - (i.left ? 1 : 0);
  const z = (i.down ? 1 : 0) - (i.up ? 1 : 0);
  if (x === 0 && z === 0) return null;
  const k = x !== 0 && z !== 0 ? DIAGONAL : 1;
  return { x: x * k, z: z * k };
};

/** Las ocho direcciones numeradas desde 1; 0 es ninguna. */
export const numeroDe = (d: FloorVector | null): number =>
  d === null ? 0 : 1 + (Math.sign(d.x) + 1) * 3 + (Math.sign(d.z) + 1);

/** Tirado, levantándose o recién levantado: no conviene apuntarle. */
const caido = (p: Peleador): boolean =>
  p.f.state === 'knockdown' || p.f.state === 'getup' || p.f.safeTicks > 0;

/**
 * A quién le apunta. El que eligió a mano, mientras siga cerca. Si no, el más cercano, y pesa más el que
 * está para donde aprieta (o para donde mira).
 */
export function apuntar(s: Pelea, yo: number, d: FloorVector | null): number | null {
  const p = s.peleadores[yo]!;
  const elegido = p.fijo && p.blanco !== null ? s.peleadores[p.blanco] : undefined;
  if (elegido && vive(elegido) && distancia(p.f, elegido.f) < ALCANCE_FIJO) return p.blanco;
  p.fijo = false;
  let mejor: number | null = null;
  let menos = Infinity;
  const hacia = d ?? mirada(p.f);
  // Con una dirección apretada manda la dirección; mirando, apenas inclina la balanza.
  const peso = d ? 1.6 : 1.25;
  s.peleadores.forEach((otro, j) => {
    if (j === yo || !vive(otro)) return;
    const cerca = distancia(p.f, otro.f) + 0.2;
    const puntos =
      cerca * (peso - (peso - 0.65) * coseno(p.f, otro.f, hacia)) +
      (caido(otro) ? 2 : 0) -
      (p.blanco === j ? APEGO : 0);
    if (puntos < menos) [mejor, menos] = [j, puntos];
  });
  return mejor;
}

/** Q: el que sigue en la lista de los que quedan. Después del último, vuelve a apuntar solo. */
export function cambiarDeBlanco(s: Pelea, yo: number): void {
  const p = s.peleadores[yo]!;
  const n = s.peleadores.length;
  const desde = p.blanco ?? yo;
  for (let k = 1; k < n; k++) {
    const j = (desde + k) % n;
    if (j === yo) {
      if (p.fijo) {
        p.fijo = false;
        return;
      }
      continue;
    }
    const otro = s.peleadores[j]!;
    if (!vive(otro) || distancia(p.f, otro.f) >= ALCANCE_FIJO) continue;
    p.blanco = j;
    p.fijo = true;
    return;
  }
  // Queda uno solo: apretar otra vez lo suelta.
  p.fijo = !p.fijo && p.blanco !== null;
}
