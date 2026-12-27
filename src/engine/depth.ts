/**
 * Pelea 3D: lo que se suma a la línea de siempre para moverse por todo el piso.
 *
 * La idea: cada luchador sigue peleando sobre una línea, la que lo une con el rival, y `x`, `vx` y
 * `facing` valen ahí lo mismo que en la pelea clásica. Lo nuevo es que esa línea (`Fighter.line`) puede
 * apuntar para cualquier lado. Mientras pega o está aturdido no gira, y por eso un paso al costado lo
 * deja pegando al aire. Sin `line` (clásica) todas estas funciones hacen las cuentas de antes.
 *
 * Solo sumas, productos y raíces cuadradas, que dan igual en todos los navegadores (docs/ONLINE.md).
 */

import { AXIS_MIN_DISTANCE, BODY_RADIUS, SLIDE_STEP } from './constants';
import type { DepthArena, FighterSnapshot, FloorVector, MatchState, Obstacle } from './types';

/** Lo que hace falta de un luchador para ubicarlo en el piso. */
export interface OnFloor {
  x: number;
  z: number;
  facing: -1 | 1;
  /** Hacia dónde queda para él la derecha de la pantalla, de largo 1; `null` en la pelea clásica. */
  line: FloorVector | null;
}

export const FRONT_LINE: FloorVector = Object.freeze({ x: 1, z: 0 });

/** A cuánto de la pared ya cuenta como contra la pared. */
const CORNER_GAP = 0.06;

export const length = (x: number, z: number): number => Math.sqrt(x * x + z * z);

/** Distancia entre los dos, sobre el piso. */
export const distance = (a: OnFloor, b: OnFloor): number =>
  a.line === null ? Math.abs(b.x - a.x) : length(b.x - a.x, b.z - a.z);

/** Cuánto está `b` hacia la derecha de `a`, medido sobre la línea de `a`. */
export const along = (a: OnFloor, b: FloorVector): number =>
  a.line === null ? b.x - a.x : (b.x - a.x) * a.line.x + (b.z - a.z) * a.line.z;

/** Cuánto está `b` corrido de la línea de `a`: + hacia el fondo. */
export const aside = (a: OnFloor, b: FloorVector): number =>
  a.line === null ? 0 : (b.x - a.x) * a.line.z - (b.z - a.z) * a.line.x;

/** Lo hace mirar a `other`. `axis` es la derecha de la pantalla: dice de qué lado quedó cada uno. */
export const faceTo = (f: OnFloor, other: FloorVector, axis: FloorVector): void => {
  const x = other.x - f.x;
  const z = other.z - f.z;
  const d = length(x, z);
  if (d < 1e-6) return;
  f.facing = x * axis.x + z * axis.z >= 0 ? 1 : -1;
  f.line = { x: (x / d) * f.facing, z: (z / d) * f.facing };
};

/**
 * La derecha de la pantalla para el tick que sigue: la línea que une a los dos, del lado que menos haga
 * girar la cámara. Encimados no se mueve: así, el que salta por arriba del otro cambia de lado.
 */
export const nextAxis = (axis: FloorVector, a: FloorVector, b: FloorVector): FloorVector => {
  const x = b.x - a.x;
  const z = b.z - a.z;
  const d = length(x, z);
  if (d < AXIS_MIN_DISTANCE) return axis;
  const s = x * axis.x + z * axis.z >= 0 ? 1 : -1;
  return { x: (x / d) * s, z: (z / d) * s };
};

/** Contra qué chocó y hacia dónde lo empuja. */
export interface Bump {
  /** Qué obstáculo; `null` si es el borde. */
  readonly id: string | null;
  readonly name: string | undefined;
  readonly normal: FloorVector;
}

/** El punto del obstáculo más cercano a `p`, y si `p` está adentro. */
const nearest = (o: Obstacle, p: FloorVector): { x: number; z: number } => {
  const [hx, hz] = [o.halfX ?? 0, o.halfZ ?? 0];
  return {
    x: Math.min(o.x + hx, Math.max(o.x - hx, p.x)),
    z: Math.min(o.z + hz, Math.max(o.z - hz, p.z)),
  };
};

/** Saca de `o` a un cuerpo de radio `r`; `null` si no se tocan. */
const pushOut = (o: Obstacle, p: { x: number; z: number }, r: number): FloorVector | null => {
  const reach = r + (o.radius ?? 0);
  const q = nearest(o, p);
  const x = p.x - q.x;
  const z = p.z - q.z;
  const d = length(x, z);
  if (d >= reach) return null;
  if (d > 1e-9) {
    const normal = { x: x / d, z: z / d };
    p.x = q.x + normal.x * reach;
    p.z = q.z + normal.z * reach;
    return normal;
  }
  // El centro quedó adentro: sale por la cara que tenga más cerca.
  const hx = (o.halfX ?? 0) + reach;
  const hz = (o.halfZ ?? 0) + reach;
  const outX = hx - Math.abs(p.x - o.x);
  const outZ = hz - Math.abs(p.z - o.z);
  const normal = outX < outZ ? { x: p.x >= o.x ? 1 : -1, z: 0 } : { x: 0, z: p.z >= o.z ? 1 : -1 };
  if (normal.x !== 0) p.x = o.x + normal.x * hx;
  else p.z = o.z + normal.z * hz;
  return normal;
};

/** ¿Un cuerpo de radio `r` entra ahí sin tocar nada? */
export const isFree = (arena: DepthArena, p: FloorVector, r = BODY_RADIUS): boolean => {
  const e = 1e-6;
  if (p.x < arena.xMin + r - e || p.x > arena.xMax - r + e) return false;
  if (p.z < arena.zMin + r - e || p.z > arena.zMax - r + e) return false;
  return arena.obstacles.every((o) => {
    const q = nearest(o, p);
    return length(p.x - q.x, p.z - q.z) >= r + (o.radius ?? 0) - e;
  });
};

/** Lo acomoda para que no toque nada. Si no hay cómo, vuelve a `from`, que estaba bien. */
export const settle = (
  arena: DepthArena,
  p: { x: number; z: number },
  from: FloorVector,
  r = BODY_RADIUS,
): Bump | null => {
  let bump: Bump | null = null;
  const hit = (name: string | undefined, normal: FloorVector, id: string | null = null): void => {
    bump ??= { id, name, normal };
  };
  for (let i = 0; i < 4; i++) {
    let moved = false;
    if (p.x < arena.xMin + r) {
      p.x = arena.xMin + r;
      hit(arena.edge, { x: 1, z: 0 });
    } else if (p.x > arena.xMax - r) {
      p.x = arena.xMax - r;
      hit(arena.edge, { x: -1, z: 0 });
    }
    if (p.z < arena.zMin + r) {
      p.z = arena.zMin + r;
      hit(arena.edge, { x: 0, z: 1 });
    } else if (p.z > arena.zMax - r) {
      p.z = arena.zMax - r;
      hit(arena.edge, { x: 0, z: -1 });
    }
    for (const o of arena.obstacles) {
      const normal = pushOut(o, p, r);
      if (!normal) continue;
      moved = true;
      hit(o.name, normal, o.id);
    }
    if (!moved) return bump;
  }
  if (!isFree(arena, p, r)) {
    p.x = from.x;
    p.z = from.z;
  }
  return bump;
};

/** Lo mueve de a pasos cortos, resbalando contra lo que toque. Devuelve el primer choque. */
export const slide = (
  arena: DepthArena,
  p: { x: number; z: number },
  dx: number,
  dz: number,
  r = BODY_RADIUS,
): Bump | null => {
  const steps = Math.max(1, Math.ceil(length(dx, dz) / SLIDE_STEP));
  let first: Bump | null = null;
  for (let i = 0; i < steps; i++) {
    const from = { x: p.x, z: p.z };
    p.x += dx / steps;
    p.z += dz / steps;
    const bump = settle(arena, p, from, r);
    first ??= bump;
  }
  return first;
};

/**
 * Como `slide`, para el que va a los tumbos: no resbala, se queda contra lo primero que toca. Así, al
 * que mandan contra la pared queda ahí en vez de irse por el costado.
 */
export const stagger = (
  arena: DepthArena,
  p: { x: number; z: number },
  dx: number,
  dz: number,
): Bump | null => {
  const steps = Math.max(1, Math.ceil(length(dx, dz) / SLIDE_STEP));
  for (let i = 0; i < steps; i++) {
    const from = { x: p.x, z: p.z };
    p.x += dx / steps;
    p.z += dz / steps;
    const bump = settle(arena, p, from);
    if (!bump) continue;
    // Si ya iba saliendo (justo tocaba la esquina), no lo frena.
    const { normal } = bump;
    if (dx * normal.x + dz * normal.z >= 0) continue;
    const k = (p.x - from.x) * normal.x + (p.z - from.z) * normal.z;
    const at = { x: from.x + normal.x * k, z: from.z + normal.z * k };
    const free = isFree(arena, at);
    p.x = free ? at.x : from.x;
    p.z = free ? at.z : from.z;
    return bump;
  }
  return null;
};

/** ¿Tiene algo pegado del otro lado del rival? Entonces no puede retroceder. */
export const isCornered = (arena: DepthArena, f: OnFloor, rival: FloorVector): boolean => {
  const x = f.x - rival.x;
  const z = f.z - rival.z;
  const d = length(x, z);
  if (d < 1e-6) return false;
  const k = CORNER_GAP / d;
  return !isFree(arena, { x: f.x + x * k, z: f.z + z * k });
};

/**
 * Separa a los dos hasta `gap`; si a uno lo frena algo, el resto lo pone el otro. Al acorralado no se
 * lo corre: el lugar lo hace el que se le vino encima.
 */
export const separateOnFloor = (
  a: OnFloor & { readonly cornered?: boolean },
  b: OnFloor & { readonly cornered?: boolean },
  gap: number,
  arena: DepthArena,
): void => {
  if (a.cornered !== b.cornered) {
    const [stays, moves] = a.cornered ? [a, b] : [b, a];
    const d = distance(stays, moves);
    if (d >= gap - 1e-9) return;
    if (d > 1e-6) {
      const k = (gap - d) / d;
      slide(arena, moves, (moves.x - stays.x) * k, (moves.z - stays.z) * k);
    }
  }
  for (const share of [0.5, 0.5, 1, 1]) {
    const d = distance(a, b);
    const rest = gap - d;
    if (rest <= 1e-9) return;
    // Uno exactamente arriba del otro: se abren sobre la línea de la pantalla.
    const way = d > 1e-6 ? { x: (b.x - a.x) / d, z: (b.z - a.z) / d } : (a.line ?? FRONT_LINE);
    slide(arena, b, way.x * rest * share, way.z * rest * share);
    if (share < 1) slide(arena, a, -way.x * rest * share, -way.z * rest * share);
    else {
      const left = gap - distance(a, b);
      if (left > 1e-9) slide(arena, a, -way.x * left, -way.z * left);
    }
  }
};

/** ¿Pasa por el obstáculo una franja de `width` a cada lado, que va de `from` a `to` sobre la línea? */
export const sweeps = (
  o: Obstacle,
  f: OnFloor,
  from: number,
  to: number,
  width: number,
): boolean => {
  const line = f.line ?? FRONT_LINE;
  const n = Math.max(1, Math.ceil((to - from) / SLIDE_STEP));
  for (let i = 0; i <= n; i++) {
    const d = (from + ((to - from) * i) / n) * f.facing;
    const p = { x: f.x + line.x * d, z: f.z + line.z * d };
    const q = nearest(o, p);
    if (length(p.x - q.x, p.z - q.z) < width + (o.radius ?? 0)) return true;
  }
  return false;
};

/** Qué obstáculo toca un cuerpo de radio `r`; `undefined` si ninguno. */
export const touching = (
  arena: DepthArena,
  p: FloorVector,
  r: number,
  height = 0,
): Obstacle | undefined =>
  arena.obstacles.find((o) => {
    const q = nearest(o, p);
    return o.height > height && length(p.x - q.x, p.z - q.z) < r + (o.radius ?? 0);
  });

/**
 * La pelea 3D vista de costado: los dos sobre una línea derecha, como en la clásica. Para lo que solo
 * necesita saber quién está de cada lado y a qué distancia (la CPU, las chispas, los X-ray).
 */
export const flatten = (state: MatchState): MatchState => {
  const { depth } = state;
  if (!depth) return state;
  const { axis } = depth;
  const flat = (f: FighterSnapshot): FighterSnapshot => ({
    ...f,
    x: f.x * axis.x + (f.depth?.z ?? 0) * axis.z,
  });
  return { ...state, p1: flat(state.p1), p2: flat(state.p2) };
};

/** Cuánto está corrida la línea de la pelea hacia la cámara, medida sobre el eje de `flatten`. */
export const lineOffset = (state: MatchState): number => {
  const { depth, p1, p2 } = state;
  if (!depth) return 0;
  const at = (f: FighterSnapshot) => (f.depth?.z ?? 0) * depth.axis.x - f.x * depth.axis.z;
  return (at(p1) + at(p2)) / 2;
};
