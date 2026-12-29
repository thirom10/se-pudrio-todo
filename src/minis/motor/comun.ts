/** Lo que comparten los mini juegos: el azar, los cuerpos que se mueven y se chocan, y los puestos. */
import { acotar, sortear, vueltaCorta } from '../../carreras/motor/azar';
import { QUIETO } from '../mando';
import type { Entrada } from '../mando';
import { CUENTA } from './tipos';
import type { Partida, Suceso } from './tipos';

export { acotar, sortear, vueltaCorta };

/** Un tick en segundos. */
export const DT = 1 / 60;
/** Lo que ocupa una persona (m). */
export const RADIO = 0.36;

export interface Cuerpo {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** Para dónde mira: 0 es hacia la cámara. */
  rumbo: number;
  /** Metros caminados: de acá sale el paso. */
  andado: number;
  /** Cuándo quedó afuera (tick), o `null` si sigue. */
  afuera: number | null;
}

export const cuerpo = (x: number, z: number, rumbo = 0): Cuerpo => ({
  x,
  y: 0,
  z,
  vx: 0,
  vy: 0,
  vz: 0,
  rumbo,
  andado: 0,
  afuera: null,
});

export const partida = (semilla: number, quedan: number | null = null): Partida => ({
  tick: 0,
  fase: 'cuenta',
  semilla,
  azar: semilla,
  sucesos: [],
  puestos: null,
  quedan,
});

/** Arranca el tick: limpia lo que pasó y lleva la cuenta. `false` si todavía no se juega o ya terminó. */
export function empezarTick(p: Partida): boolean {
  p.sucesos = [];
  p.tick++;
  if (p.fase === 'cuenta' && p.tick > CUENTA) p.fase = 'juego';
  if (p.fase !== 'juego') return false;
  if (p.quedan !== null) p.quedan = Math.max(0, p.quedan - 1);
  return true;
}

/** Ticks desde el "¡ya!". */
export const jugado = (p: Partida): number => Math.max(0, p.tick - CUENTA);

export const contar = (p: Partida, s: Suceso): void => void p.sucesos.push(s);

export const entre = (p: Partida, min: number, max: number): number =>
  min + sortear(p) * (max - min);

/** En ronda, mirando al centro. */
export function enRonda(n: number, radioX: number, radioZ: number): Cuerpo[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + Math.PI / 2;
    const [x, z] = [Math.cos(a) * radioX, Math.sin(a) * radioZ];
    return cuerpo(x, z, Math.atan2(-x, -z));
  });
}

/** La palanca como dirección, con el largo de 0 a 1 y sin el temblor del medio. */
export function direccion({ x, y }: Entrada): { x: number; z: number; largo: number } {
  const largo = Math.hypot(x, y);
  if (largo < 0.18) return { x: 0, z: 0, largo: 0 };
  const k = Math.min(1, largo) / largo;
  return { x: x * k, z: y * k, largo: Math.min(1, largo) };
}

/** Lleva la velocidad hacia donde apunta la palanca. `agarre` es qué tan rápido responde (1/s). */
export function caminar(c: Cuerpo, e: Entrada, velocidad: number, agarre: number): void {
  const d = direccion(e);
  const k = 1 - Math.exp(-agarre * DT);
  c.vx += (d.x * velocidad - c.vx) * k;
  c.vz += (d.z * velocidad - c.vz) * k;
  if (d.largo > 0) girar(c, Math.atan2(d.x, d.z));
}

export function girar(c: Cuerpo, hacia: number, rapidez = 14): void {
  c.rumbo += vueltaCorta(hacia - c.rumbo) * (1 - Math.exp(-rapidez * DT));
}

export function mover(c: Cuerpo): void {
  c.x += c.vx * DT;
  c.z += c.vz * DT;
  c.andado += Math.hypot(c.vx, c.vz) * DT;
}

export const GRAVEDAD = 22;

/** Sube y baja; `true` en el tick en que toca el piso. */
export function volar(c: Cuerpo, piso = 0): boolean {
  if (c.y <= piso && c.vy <= 0) return false;
  c.vy -= GRAVEDAD * DT;
  c.y += c.vy * DT;
  if (c.y > piso || c.vy > 0) return false;
  c.y = piso;
  c.vy = 0;
  return true;
}

/** Que no se atraviesen. Llama a `alChocar` con lo fuerte que se venían (m/s) y para dónde. */
export function separar(
  cuerpos: readonly Cuerpo[],
  alChocar?: (i: number, j: number, venian: number, nx: number, nz: number) => void,
): void {
  for (let i = 0; i < cuerpos.length; i++)
    for (let j = i + 1; j < cuerpos.length; j++) {
      const [a, b] = [cuerpos[i]!, cuerpos[j]!];
      if (a.afuera !== null || b.afuera !== null || Math.abs(a.y - b.y) > 1.2) continue;
      const [dx, dz] = [b.x - a.x, b.z - a.z];
      const lejos = Math.hypot(dx, dz);
      if (lejos >= RADIO * 2) continue;
      // Justo encima uno del otro: cualquier lado sirve, pero siempre el mismo.
      const [nx, nz] = lejos > 1e-4 ? [dx / lejos, dz / lejos] : [1, 0];
      const medio = (RADIO * 2 - lejos) / 2;
      a.x -= nx * medio;
      a.z -= nz * medio;
      b.x += nx * medio;
      b.z += nz * medio;
      const venian = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
      if (venian > 0) alChocar?.(i, j, venian, nx, nz);
    }
}

/** No sale de un rectángulo centrado de ese medio ancho y medio largo. */
export function encerrar(c: Cuerpo, medioX: number, medioZ: number): void {
  const [x, z] = [
    acotar(c.x, -medioX + RADIO, medioX - RADIO),
    acotar(c.z, -medioZ + RADIO, medioZ - RADIO),
  ];
  if (x !== c.x) [c.x, c.vx] = [x, 0];
  if (z !== c.z) [c.z, c.vz] = [z, 0];
}

// ---------- El aire y los empujones ----------

/** Para correr y empujar hace falta aire. Si se termina, hay que esperar a recuperarlo. */
export interface ConAire {
  /** De 0 a 1. */
  aire: number;
  agotado: boolean;
}
export const CON_AIRE: ConAire = Object.freeze({ aire: 1, agotado: false });
const AIRE = { gasta: DT / 2.4, vuelve: DT / 4.2, listo: 0.4 };

/** Un tick de aire. Devuelve si le da para correr. */
export function correr(c: ConAire, quiere: boolean): boolean {
  const corre = quiere && !c.agotado;
  c.aire = acotar(c.aire + (corre ? -AIRE.gasta : AIRE.vuelve), 0, 1);
  if (c.aire === 0) c.agotado = true;
  else if (c.aire >= AIRE.listo) c.agotado = false;
  return corre;
}
/** Un esfuerzo de golpe. `false`, no le da el aire. */
export function esforzarse(c: ConAire, cuesta: number): boolean {
  if (c.agotado || c.aire < cuesta * 0.6) return false;
  c.aire = Math.max(0, c.aire - cuesta);
  if (c.aire === 0) c.agotado = true;
  return true;
}

/** El más cercano de los que tiene adelante, o `null`. */
export function enfrente(
  cuerpos: readonly Cuerpo[],
  i: number,
  alcance: number,
  sirve: (j: number) => boolean = () => true,
): number | null {
  const c = cuerpos[i]!;
  let cual: number | null = null;
  let cerca = alcance;
  cuerpos.forEach((o, j) => {
    if (j === i || o.afuera !== null || Math.abs(o.y - c.y) > 1 || !sirve(j)) return;
    const lejos = distancia(c, o);
    // Pegados no importa tanto para dónde mira.
    const mira = Math.sin(c.rumbo) * (o.x - c.x) + Math.cos(c.rumbo) * (o.z - c.z);
    if (lejos >= cerca || (lejos > RADIO && mira < lejos * 0.25)) return;
    [cual, cerca] = [j, lejos];
  });
  return cual;
}
/** Lo despide para el lado contrario al que lo empuja. */
export function despedir(de: Cuerpo, a: Cuerpo, fuerza: number, sube = 0): void {
  const lejos = distancia(de, a);
  const [x, z] =
    lejos > 1e-3
      ? [(a.x - de.x) / lejos, (a.z - de.z) / lejos]
      : [Math.sin(de.rumbo), Math.cos(de.rumbo)];
  a.vx = x * fuerza;
  a.vz = z * fuerza;
  if (sube > 0) {
    a.vy = sube;
    a.y = Math.max(a.y, 0.01);
  }
}

export const siguen = (cuerpos: readonly Cuerpo[]): number[] =>
  cuerpos.flatMap((c, i) => (c.afuera === null ? [i] : []));

/** Puestos a partir de un puntaje: más es mejor, y con lo mismo se comparte el puesto. */
export const puestosPor = (valores: readonly number[]): number[] =>
  valores.map((v) => 1 + valores.filter((otro) => otro > v).length);

/** Gana el último que queda: los que siguen, primeros; los demás, al revés de como fueron quedando afuera. */
export const puestosPorCaida = (cuerpos: readonly Cuerpo[]): number[] =>
  puestosPor(cuerpos.map((c) => c.afuera ?? Infinity));

export function terminar(p: Partida, puestos: number[]): void {
  p.fase = 'fin';
  p.puestos = puestos;
}

/** Lo que suma cada uno: uno por cada rival que dejó atrás, y uno más el que ganó. */
export const puntosDe = (puestos: readonly number[]): number[] =>
  puestos.map((p) => puestos.filter((o) => o > p).length + (p === 1 ? 1 : 0));

// ---------- Para la CPU ----------

/** Ir hacia un punto; `fuerza` de 0 a 1. */
export function haciaPunto(c: Cuerpo, x: number, z: number, fuerza = 1): Entrada {
  const [dx, dz] = [x - c.x, z - c.z];
  const lejos = Math.hypot(dx, dz);
  if (lejos < 0.15) return QUIETO;
  return { ...QUIETO, x: (dx / lejos) * fuerza, y: (dz / lejos) * fuerza };
}

export const distancia = (a: { x: number; z: number }, b: { x: number; z: number }): number =>
  Math.hypot(a.x - b.x, a.z - b.z);

/** Un número de 0 a 1 que cambia cada `cada` ticks y es distinto para cada uno: dudas de la CPU. */
export function capricho(p: Partida, i: number, cada = 30): number {
  const semilla = { azar: Math.floor(p.tick / cada) * 7919 + i * 104729 + p.semilla };
  sortear(semilla);
  return sortear(semilla);
}
