/** Círculos y rayos contra las paredes: el tanque que se apoya, el tiro que rebota y el láser. */
import { celdaDe } from './laberinto';
import type { Laberinto, Pared } from './laberinto';
import type { Punto } from './tipos';

const acercar = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export function toca(p: Pared, x: number, z: number, radio: number): boolean {
  const dx = x - acercar(x, p.x, p.x + p.w);
  const dz = z - acercar(z, p.z, p.z + p.d);
  return dx * dx + dz * dz < radio * radio;
}

export const chocaAlgo = (lab: Laberinto, x: number, z: number, radio: number): boolean =>
  lab.cerca[celdaDe(lab, x, z)]!.some((p) => toca(p, x, z, radio));

/** Saca de las paredes a lo que se metió, resbalando por ellas. */
export function despegar(lab: Laberinto, algo: { x: number; z: number }, radio: number): void {
  const paredes = lab.cerca[celdaDe(lab, algo.x, algo.z)]!;
  for (let vuelta = 0; vuelta < 3; vuelta++) {
    let movio = false;
    for (const p of paredes) {
      const dx = algo.x - acercar(algo.x, p.x, p.x + p.w);
      const dz = algo.z - acercar(algo.z, p.z, p.z + p.d);
      const d2 = dx * dx + dz * dz;
      if (d2 >= radio * radio) continue;
      movio = true;
      if (d2 > 1e-9) {
        const d = Math.sqrt(d2);
        algo.x += (dx / d) * (radio - d);
        algo.z += (dz / d) * (radio - d);
        continue;
      }
      // El medio quedó adentro: sale por el lado más cercano.
      const lados = [algo.x - p.x, p.x + p.w - algo.x, algo.z - p.z, p.z + p.d - algo.z];
      const menos = Math.min(...lados);
      if (menos === lados[0]) algo.x = p.x - radio;
      else if (menos === lados[1]) algo.x = p.x + p.w + radio;
      else if (menos === lados[2]) algo.z = p.z - radio;
      else algo.z = p.z + p.d + radio;
    }
    if (!movio) return;
  }
}

/** Lo que avanza un tiro de a poco (m): con pasos chicos no atraviesa esquinas. */
const PASITO = 0.08;

/**
 * Avanza un tiro `segundos` rebotando. Los dos ejes van por separado: si en uno choca, se da vuelta en ese.
 * Dice cuántas veces rebotó.
 */
export function rebotar(
  lab: Laberinto,
  t: { x: number; z: number; vx: number; vz: number },
  segundos: number,
  radio: number,
): number {
  const rapidez = Math.sqrt(t.vx * t.vx + t.vz * t.vz);
  const pasos = Math.max(1, Math.ceil((rapidez * segundos) / PASITO));
  const h = segundos / pasos;
  let rebotes = 0;
  for (let i = 0; i < pasos; i++) {
    const x = t.x + t.vx * h;
    if (chocaAlgo(lab, x, t.z, radio)) {
      t.vx = -t.vx;
      rebotes++;
    } else t.x = x;
    const z = t.z + t.vz * h;
    if (chocaAlgo(lab, t.x, z, radio)) {
      t.vz = -t.vz;
      rebotes++;
    } else t.z = z;
  }
  return rebotes;
}

interface Choque {
  t: number;
  /** De qué lado es la cara que tocó. */
  eje: 'x' | 'z';
}

/** Dónde le pega un rayo a una pared agrandada `radio` para cada lado. */
function rayoPared(
  x: number,
  z: number,
  dx: number,
  dz: number,
  p: Pared,
  radio: number,
): Choque | null {
  let [entra, sale, eje] = [-Infinity, Infinity, 'x' as Choque['eje']];
  for (const [o, d, desde, hasta, cual] of [
    [x, dx, p.x - radio, p.x + p.w + radio, 'x'],
    [z, dz, p.z - radio, p.z + p.d + radio, 'z'],
  ] as const) {
    if (Math.abs(d) < 1e-9) {
      if (o < desde || o > hasta) return null;
      continue;
    }
    const [a, b] = [(desde - o) / d, (hasta - o) / d];
    const [cerca, lejos] = a < b ? [a, b] : [b, a];
    if (cerca > entra) [entra, eje] = [cerca, cual];
    sale = Math.min(sale, lejos);
  }
  return sale < entra || entra < 1e-6 ? null : { t: entra, eje };
}

/** Hasta dónde llega algo de ese radio en línea recta (dx, dz unitario). */
export function alcance(
  lab: Laberinto,
  x: number,
  z: number,
  dx: number,
  dz: number,
  largo: number,
  radio = 0,
): Choque {
  let cerca: Choque = { t: largo, eje: 'x' };
  for (const p of lab.paredes) {
    const c = rayoPared(x, z, dx, dz, p, radio);
    if (c && c.t < cerca.t) cerca = c;
  }
  return cerca;
}

/** No hay ninguna pared en el medio. */
export function seVen(
  lab: Laberinto,
  a: { x: number; z: number },
  b: { x: number; z: number },
  radio = 0,
): boolean {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const d = Math.sqrt(dx * dx + dz * dz);
  return d < 1e-6 || alcance(lab, a.x, a.z, dx / d, dz / d, d, radio).t >= d;
}

/** Distancia hasta un círculo, o `null` si el rayo no le pega. */
export function rayoCirculo(
  x: number,
  z: number,
  dx: number,
  dz: number,
  c: { x: number; z: number },
  radio: number,
): number | null {
  const [fx, fz] = [x - c.x, z - c.z];
  const b = fx * dx + fz * dz;
  const disc = b * b - (fx * fx + fz * fz - radio * radio);
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return t >= 0 ? t : null;
}

/**
 * El recorrido de un tiro con sus rebotes, hasta `largo` metros. `corta` dice en cada tramo si se lleva a
 * alguien puesto antes de la pared, y a qué distancia: ahí termina.
 */
export function trazar(
  lab: Laberinto,
  desde: { x: number; z: number },
  dx: number,
  dz: number,
  { largo, rebotes, radio = 0 }: { largo: number; rebotes: number; radio?: number },
  corta: (
    x: number,
    z: number,
    dx: number,
    dz: number,
    hasta: number,
    tramo: number,
  ) => number | null = () => null,
): Punto[] {
  let { x, z } = desde;
  let queda = largo;
  const puntos: Punto[] = [[x, z]];
  for (let tramo = 0; tramo <= rebotes && queda > 0; tramo++) {
    const c = alcance(lab, x, z, dx, dz, queda, radio);
    const antes = corta(x, z, dx, dz, c.t, tramo);
    const llega = antes ?? c.t;
    x += dx * llega;
    z += dz * llega;
    puntos.push([x, z]);
    queda -= llega;
    if (antes !== null || queda <= 1e-9) break;
    if (c.eje === 'x') dx = -dx;
    else dz = -dz;
    // Un pelito para afuera, que no vuelva a chocar la misma cara.
    x += dx * 1e-4;
    z += dz * 1e-4;
  }
  return puntos;
}
