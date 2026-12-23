/**
 * Apoyo en el piso del luchador de bloques (S1). Cinemática directa simple del mismo esqueleto
 * que arma `LuchadorBloques`: dónde queda el punto más bajo del cuerpo (zapatos, cadera, torso,
 * cabeza, manos) para una pose, y cuánto hay que subir o bajar el cuerpo para que ese punto
 * quede justo sobre el piso (y = 0).
 *
 * Causa del hundimiento: la pierna (cadera −0.04, muslo 0.45, canilla hasta la suela 0.4925)
 * mide 0.9825 y la cadera estaba a 0.97, así que parado ya se hundía 1.25 cm; además `hy` baja
 * la cadera (−0.06 en guardia, −0.46 agachado) sin compensar el doblez real de las piernas.
 * Ahora el cuerpo se apoya siempre por cálculo. Puro: sin Three.
 */
import type { Cuerpo } from './cuerpo';
import type { Articulacion, Pose, Rot } from './poses';

/** Altura base de la cadera (la misma de `LuchadorBloques`). */
export const CADERA_Y = 0.97;
/** Inclinación del cuerpo acostado (rotación en X). */
export const INCLINACION_ACOSTADO = -1.45;

type V = [number, number, number];

/** Rotación Euler XYZ de Three aplicada a un vector (primero Z, después Y, después X). */
function rotar(v: V, r: Rot | undefined): V {
  if (!r) return v;
  const [rx, ry = 0, rz = 0] = r;
  let [x, y, z] = v;
  let c = Math.cos(rz);
  let s = Math.sin(rz);
  [x, y] = [x * c - y * s, x * s + y * c];
  c = Math.cos(ry);
  s = Math.sin(ry);
  [x, z] = [x * c + z * s, -x * s + z * c];
  c = Math.cos(rx);
  s = Math.sin(rx);
  [y, z] = [y * c - z * s, y * s + z * c];
  return [x, y, z];
}

const sumar = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** Un eslabón: posición respecto del padre y rotación propia. */
interface Eslabon {
  pos: V;
  rot?: Rot;
}

/** Lleva puntos locales al marco del cuerpo atravesando la cadena (de adentro hacia afuera). */
function aCuerpo(puntos: readonly V[], cadena: readonly Eslabon[]): V[] {
  return puntos.map((p) => {
    let v = p;
    for (let i = cadena.length - 1; i >= 0; i--) {
      const e = cadena[i]!;
      v = sumar(rotar(v, e.rot), e.pos);
    }
    return v;
  });
}

/** Esquinas de una caja centrada en `c`. */
function caja(c: V, w: number, h: number, d: number): V[] {
  const out: V[] = [];
  for (const sx of [-1, 1])
    for (const sy of [-1, 1])
      for (const sz of [-1, 1])
        out.push([c[0] + (sx * w) / 2, c[1] + (sy * h) / 2, c[2] + (sz * d) / 2]);
  return out;
}

/** Estado real de las articulaciones (puede ser una pose intermedia mientras interpola). */
export interface Esqueleto {
  rot: Partial<Record<Articulacion, Rot>>;
  /** Desplazamiento de la cadera respecto de `CADERA_Y`. */
  hy: number;
  /** Rotación en X del cuerpo (acostado). */
  inclinacion: number;
  /** Rotación en Z del cuerpo (tambaleándose de costado). */
  ladeo?: number;
}

export function esqueletoDe(p: Pose): Esqueleto {
  return {
    rot: p,
    hy: p.hy ?? 0,
    inclinacion: p.lie ? INCLINACION_ACOSTADO : 0,
    ladeo: p.ladeo ?? 0,
  };
}

/** Punto más bajo del cuerpo (y en metros) con la raíz en y = 0, antes de apoyarlo. */
export function puntoMasBajo(e: Esqueleto, c: Cuerpo): number {
  const cuerpo: Eslabon = { pos: [0, 0, 0], rot: [e.inclinacion, 0, e.ladeo ?? 0] };
  const cadera: Eslabon = { pos: [0, CADERA_Y + e.hy, 0] };
  const torso: Eslabon = { pos: [0, 0.08, 0], rot: e.rot.torso };
  const puntos: V[] = [...aCuerpo(caja([0, 0, 0], c.w * 0.92, 0.2, c.d), [cuerpo, cadera])];
  puntos.push(...aCuerpo(caja([0, 0.28, 0], c.w, 0.5, c.d), [cuerpo, cadera, torso]));
  puntos.push(
    ...aCuerpo(caja([0, 0.15, 0], 0.25, 0.3, 0.27), [
      cuerpo,
      cadera,
      torso,
      { pos: [0, 0.6, 0], rot: e.rot.head },
    ]),
  );
  for (const s of [1, -1] as const) {
    const [hombro, codo] = s > 0 ? (['lS', 'lE'] as const) : (['rS', 'rE'] as const);
    puntos.push(
      ...aCuerpo(
        [[0, -0.29 - c.brazo, 0]],
        [
          cuerpo,
          cadera,
          torso,
          { pos: [s * (c.w / 2 + c.brazo * 0.9), 0.47, 0], rot: e.rot[hombro] },
          { pos: [0, -0.3, 0], rot: e.rot[codo] },
        ],
      ),
    );
    const [h, k] = s > 0 ? (['lH', 'lK'] as const) : (['rH', 'rK'] as const);
    puntos.push(
      ...aCuerpo(caja([0, -0.455, 0.05], 0.11, 0.075, 0.25), [
        cuerpo,
        cadera,
        { pos: [s * c.w * 0.24, -0.04, 0], rot: e.rot[h] },
        { pos: [0, -0.45, 0], rot: e.rot[k] },
      ]),
    );
  }
  return Math.min(...puntos.map((p) => p[1]));
}

/**
 * Cuánto subir el cuerpo para que apoye en el piso. Las poses `suelto` (colgado, agarrado)
 * no se apoyan: las sostiene otro.
 */
export function apoyo(e: Esqueleto, c: Cuerpo, suelto = false): number {
  return suelto ? 0 : -puntoMasBajo(e, c);
}
